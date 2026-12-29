import http from "node:http";
import { readFile } from "node:fs/promises";
import { mkdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { randomUUID, randomInt } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { WebSocketServer } from "ws";
import { world, free, clear } from "./world.js";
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
  if (path === "/config") return res.end(JSON.stringify({ demo, client }));
  const file = {
    "/": "index.html",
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
const send = (p, msg) => {
  if (p?.ws?.readyState === 1) p.ws.send(JSON.stringify(msg));
};
const all = (r, msg) => r.players.forEach((p) => send(p, msg));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const pick = (a) => a[randomInt(a.length)];
const info = (p) => ({ id: p.id, ...p.profile, bot: !p.ws });
function lobby(r) {
  all(r, {
    lobby: {
      code: r.code,
      title: r.m.title,
      host: r.host,
      players: r.players.map(info),
      pub: r.pub,
      role: r.role,
    },
  });
}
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
function begin(r) {
  let a = r.players;
  if (a.length < 2)
    return send(a[0], { error: "Cần thêm người chơi hoặc bot" });
  let seeker = r.role === 1 ? a[0] : r.role === 2 ? pick(a.slice(1)) : pick(a);
  r.phase = "hide";
  r.until = Date.now() + 15000;
  let spots = r.m.spots.slice();
  for (let p of a) {
    let pos =
      p === seeker
        ? { x: 0, z: 0 }
        : spots.splice(randomInt(spots.length), 1)[0];
    Object.assign(p, pos, {
      seek: p === seeker,
      out: false,
      dx: 0,
      dz: 0,
      yaw: 0,
      path: [],
      goal: null,
      brain: 0,
    });
  }
  all(r, { start: { map: r.m, seek: seeker.id, players: a.map(info) } });
}
function end(r, result) {
  r.phase = "wait";
  all(r, { result });
  lobby(r);
}
// Grid search with a per-map cache for walkable cells.
function route(r, p, t) {
  let grid = (r.grid ??= new Map());
  function open(x, z) {
    let k = x * 1000 + z;
    if (!grid.has(k)) grid.set(k, free(r.m, x, z, 0.41));
    return grid.get(k);
  }
  let queue = [{ x: Math.round(p.x), z: Math.round(p.z) }],
    seen = new Set();
  for (let i = 0; i < queue.length; i++) {
    let a = queue[i];
    if (dist(a, t) < 1.1 && clear(r.m, a, t, 0.36)) {
      let path = [t];
      while (a.prev) {
        path.push(a);
        a = a.prev;
      }
      return path.reverse();
    }
    for (let [x, z] of [
      [a.x - 1, a.z],
      [a.x + 1, a.z],
      [a.x, a.z + 1],
      [a.x, a.z - 1],
    ]) {
      let k = x * 1000 + z;
      if (!seen.has(k) && open(x, z)) {
        seen.add(k);
        queue.push({ x, z, prev: a });
      }
    }
  }
  return [];
}
function bot(r, p, now, seek) {
  if (p.brain < now) {
    p.brain = now + 450;
    let targets = r.players
      .filter(
        (q) =>
          !q.out &&
          !q.seek &&
          dist(p, q) < (r.m.sky === 2 ? 10 : 19) &&
          clear(r.m, p, q),
      )
      .sort((a, b) => dist(p, a) - dist(p, b));
    let chase = p.seek && targets[0];
    if (chase) {
      p.goal = { x: chase.x, z: chase.z };
      p.path = route(r, p, p.goal);
    } else if (p.seek && (!p.path.length || !p.goal)) {
      p.goal = pick(r.m.spots);
      p.path = route(r, p, p.goal);
    } else if (
      !p.seek &&
      r.phase === "seek" &&
      dist(p, seek) < 8 &&
      clear(r.m, p, seek) &&
      (!p.path.length || dist(p.goal, seek) < 6)
    ) {
      p.goal = pick(r.m.spots.filter((s) => dist(s, seek) > 10));
      p.path = route(r, p, p.goal);
    }
  }
  while (p.path.length && dist(p, p.path[0]) < 0.21) p.path.shift();
  let a = p.path[0];
  p.dx = a ? a.x - p.x : 0;
  p.dz = a ? a.z - p.z : 0;
  if (a) p.yaw = Math.atan2(-p.dx, -p.dz);
}
function tick(r, now) {
  if (r.phase === "wait") return;
  if (r.phase === "hide" && now >= r.until) {
    r.phase = "seek";
    r.until = now + 150000;
  }
  let seeker = r.players.find((p) => p.seek);
  for (let p of r.players) {
    if (p.out || (p.seek && r.phase === "hide")) continue;
    if (!p.ws) bot(r, p, now, seeker);
    let f =
      ((p.seek ? 5.8 : 4.6) * (p.ws ? 1 : 0.85)) /
      20 /
      (Math.hypot(p.dx, p.dz) || 1);
    let x = p.x + p.dx * f,
      z = p.z + p.dz * f;
    if (free(r.m, x, p.z)) p.x = x;
    if (free(r.m, p.x, z)) p.z = z;
  }
  if (r.phase === "seek")
    for (let p of r.players)
      if (!p.seek && dist(p, seeker) < 1.65 && clear(r.m, p, seeker))
        p.out = true;
  if (r.players.every((p) => p.seek || p.out)) return end(r, "Phe tìm thắng!");
  if (now >= r.until) return end(r, "Phe trốn thắng!");
  for (let p of r.players)
    if (p.ws)
      send(p, {
        state: r.players
          .filter(
            (q) =>
              q === p ||
              (!q.out &&
                !(p.seek && r.phase === "hide") &&
                dist(p, q) < (r.m.sky === 2 ? 12 : 27) &&
                clear(r.m, p, q)),
          )
          .map((q) => [q.id, q.x, q.z, q.yaw, q.out]),
        phase: r.phase,
        left: Math.ceil((r.until - now) / 1000),
        alive: r.players.filter((q) => !q.out && !q.seek).length,
      });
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
      if (!r && d.cmd === "profile") {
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
      } else if (d.cmd === "leave") leave(p);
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
