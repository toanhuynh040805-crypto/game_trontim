import {
  action,
  duration,
  send,
  all,
  lobby,
  begin,
  tick,
  end,
} from "./engine.js";
import { icon } from "./icons.js";
const icons = { "/icon192.png": icon(192), "/icon512.png": icon(512) };
import http from "node:http";
import { readFile } from "node:fs/promises";
import { mkdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { randomUUID, randomInt } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { WebSocketServer } from "ws";
import { world } from "./world.js";
const demo = process.argv.includes("--demo"),
  client = process.env.GOOGLE_CLIENT_ID,
  google = new OAuth2Client();
mkdirSync("data", { recursive: true });
const db = new DatabaseSync(demo ? ":memory:" : "data/users.sqlite");
db.exec(
  "CREATE TABLE IF NOT EXISTS profiles(uid TEXT PRIMARY KEY, profile TEXT)",
);
const server = http.createServer(async (req, res) => {
  const path = req.url.split("?")[0];
  if (Object.hasOwn(icons, path)) {
    res.setHeader("Content-Type", "image/png");
    return res.end(icons[path]);
  }
  if (path === "/manifest.webmanifest") {
    res.setHeader("Content-Type", "application/manifest+json");
    return res.end(await readFile("manifest.webmanifest"));
  }
  if (path === "/config")
    return res.end(
      JSON.stringify({ demo, client, guest: process.env.ALLOW_GUEST === "1" }),
    );
  const file = {
    "/": "index.html",
    "/engine.js": "engine.js",
    "/local.js": "local.js",
    "/sw.js": "sw.js",
    "/style.css": "style.css",
    "/app.js": "app.js",
    "/world.js": "world.js",
    "/three.module.js": "node_modules/three/build/three.module.js",
    "/three.core.js": "node_modules/three/build/three.core.js",
  }[path];
  if (typeof file === "string") {
    res.setHeader(
      "Content-Type",
      (file.endsWith("html")
        ? "text/html"
        : file.endsWith("css")
          ? "text/css"
          : "text/javascript") + ";charset=utf-8",
    );
    return res.end(await readFile(file));
  }
  res.writeHead(404);
  res.end();
});
const rooms = new Map(),
  users = new Map(),
  wss = new WebSocketServer({ server, maxPayload: 8192 });
function leave(p) {
  let r = p.room;
  if (!r) return;
  p.room = null;
  r.players = r.players.filter((q) => q !== p);
  let next = r.players.find((q) => q.ws);
  if (!next) rooms.delete(r.code);
  else {
    if (p.id === r.host) r.host = next.id;
    if (r.phase === "wait") lobby(r);
    else if (p.seek) end(r, "Người tìm đã rời phòng");
  }
  send(p, { home: true });
}
function join(r, p) {
  p.room = r;
  r.players.push(p);
  lobby(r);
}
setInterval(() => {
  for (let r of rooms.values()) tick(r, Date.now());
}, 50);
wss.on("connection", (ws) => {
  let p = { ws, id: randomUUID() },
    busy = false,
    quota = 0;
  let timer = setInterval(() => {
    quota = 0;
    if (p.dead) ws.terminate();
    else {
      p.dead = true;
      ws.ping();
    }
  }, 10000);
  ws.on("pong", () => (p.dead = false));
  ws.on("close", () => {
    clearInterval(timer);
    leave(p);
    if (users.get(p.uid) === p) users.delete(p.uid);
  });
  ws.on("message", async (raw) => {
    if (++quota > 450) return ws.close();
    try {
      let d = JSON.parse(raw),
        r = p.room;
      if (d.cmd === "login" && !busy && !p.uid) {
        busy = true;
        try {
          if (d.guest === true && process.env.ALLOW_GUEST === "1") {
            p.guest = true;
            p.uid = p.id;
            p.profile = {
              name: "Khách " + randomInt(1000, 10000),
              hat: randomInt(4),
              color: randomInt(6),
            };
            return send(p, { id: p.id, profile: p.profile, guest: true });
          }
          if (demo) p.uid = p.id;
          else {
            if (!client) throw Error();
            const ticket = await google.verifyIdToken({
              idToken: d.token,
              audience: client,
            });
            if (ws.readyState !== 1) return;
            p.uid = ticket.getPayload().sub;
          }
          if (users.has(p.uid)) {
            p.uid = null;
            return send(p, { error: "Tài khoản đang chơi trên máy khác" });
          }
          users.set(p.uid, p);
          p.profile = JSON.parse(
            db.prepare("SELECT profile FROM profiles WHERE uid=?").get(p.uid)
              ?.profile || "null",
          );
          send(p, { id: p.id, profile: p.profile });
        } finally {
          busy = false;
        }
      }
      if (!p.uid) return;
      if (!r && !p.guest && d.cmd === "profile") {
        let name = String(d.name || "").trim();
        if (!/^[\p{L}\p{M}\p{N} _.-]{1,18}$/u.test(name))
          return send(p, { error: "Tên cần 1–18 ký tự chữ hoặc số" });
        p.profile = {
          name,
          color: [0, 1, 2, 3, 4, 5].includes(d.color) ? d.color : 0,
          hat: [0, 1, 2, 3].includes(d.hat) ? d.hat : 0,
        };
        db.prepare("INSERT OR REPLACE INTO profiles VALUES(?,?)").run(
          p.uid,
          JSON.stringify(p.profile),
        );
        send(p, { id: p.id, profile: p.profile });
      }
      if (!p.profile) return;
      if (!r) {
        if (d.cmd === "join" || d.cmd === "quick") {
          let room =
            d.cmd === "quick"
              ? [...rooms.values()].find(
                  (q) => q.pub && q.phase === "wait" && q.players.length < 12,
                )
              : rooms.get(d.code);
          if (room && room.phase === "wait" && room.players.length < 12)
            return join(room, p);
          if (d.cmd === "join")
            return send(p, {
              error: "Phòng không tồn tại, đã đầy hoặc đang chơi",
            });
        }
        if (["create", "solo", "quick"].includes(d.cmd)) {
          if (rooms.size >= 50) return send(p, { error: "Máy chủ đang đầy" });
          let code;
          do {
            code = String(randomInt(100000, 1000000));
          } while (rooms.has(code));
          let room = {
            code,
            host: p.id,
            players: [],
            m: world(d),
            phase: "wait",
            pub: d.cmd === "quick" || (d.cmd === "create" && !!d.pub),
            role: d.role,
            duration: duration(d.duration),
          };
          rooms.set(code, room);
          join(room, p);
          let bots = Number.isInteger(d.bots) ? Math.min(11, d.bots) : 0;
          for (let j = 0; j < Math.max(d.cmd === "solo" ? 1 : 0, bots); j++)
            room.players.push({
              id: "bot" + j,
              profile: { name: "Máy " + (j + 1), color: j % 6, hat: j % 4 },
            });
          if (d.cmd === "solo") begin(room);
          else lobby(room);
        }
      } else if (d.cmd === "pick" || d.cmd === "use") action(r, p, d);
      else if (d.cmd === "leave") leave(p);
      else if (d.cmd === "start" && p.id === r.host && r.phase === "wait")
        begin(r);
      else if (
        d.cmd === "move" &&
        [d.x, d.z, d.yaw].every(
          (v) => Number.isFinite(v) && Math.abs(v) < 10000,
        )
      ) {
        p.dx = d.x;
        p.dz = d.z;
        p.yaw = d.yaw;
      }
    } catch {
      send(p, { error: "Yêu cầu không hợp lệ hoặc xác thực Google thất bại" });
    }
  });
});
server.listen(process.env.PORT || 3000, demo ? "127.0.0.1" : "0.0.0.0", () =>
  console.log("http://localhost:" + server.address().port),
);
