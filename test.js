import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { world, free, clear } from "./world.js";
import { once } from "node:events";
test("13 preset maps and 100 random layouts have usable spawns", () => {
  for (let i = 0; i < 113; i++) {
    let m = world(
      i < 13
        ? { map: i }
        : { map: 13, size: i % 3, houses: i % 21, items: [i % 7] },
    );
    if (i < 13) assert.deepEqual(m, world({ map: i }));
    else assert.equal(m.houses.length, i % 21);
    assert(free(m, 0, 0));
    for (let s of m.spots) assert(free(m, s.x, s.z));
    for (let h of m.houses) {
      assert(clear(m, h, { x: h.x, z: h.z + 3 }, 0.36));
      assert(!clear(m, h, { x: h.x, z: h.z - 3 }));
    }
  }
});
async function boot(t, demo, guest = false) {
  let proc = spawn(
    process.execPath,
    ["server.js", ...(demo ? ["--demo"] : [])],
    {
      env: {
        ...process.env,
        PORT: "0",
        ALLOW_GUEST: guest ? "1" : "0",
        GOOGLE_CLIENT_ID: "",
      },
    },
  );
  t.after(() => proc.kill());
  let [out] = await once(proc.stdout, "data");
  return "ws://127.0.0.1:" + String(out).trim().split(":").pop();
}
async function peer(url, guest = false) {
  let ws = new WebSocket(url),
    queue = [];
  ws.onmessage = (e) => queue.push(JSON.parse(e.data));
  await once(ws, "open");
  function send(cmd, data = {}) {
    ws.send(JSON.stringify({ cmd, ...data }));
  }
  async function get(key) {
    for (let i = 0; i < 300; i++) {
      let j = queue.findIndex((d) => key in d);
      if (j >= 0) return queue.splice(j, 1)[0];
      await new Promise((r) => setTimeout(r, 10));
    }
    throw Error(key);
  }
  send("login", { guest });
  return { send, get, ws };
}
test("normal server denies login without Google", async (t) => {
  let a = await peer(await boot(t, false));
  assert((await a.get("error")).error);
});
test("two clients join by code, share map, move, leave and quick match", async (t) => {
  let url = await boot(t, true),
    a = await peer(url),
    b = await peer(url);
  for (let p of [a, b]) {
    p.id = (await p.get("id")).id;
    p.send("profile", { name: "Toàn" });
    await p.get("profile");
  }
  a.send("create", { role: 1, map: 13, bots: 2 });
  let { lobby } = await a.get("lobby");
  b.send("join", { code: lobby.code });
  assert.equal((await b.get("lobby")).lobby.players.length, 4);
  a.send("start");
  assert.deepEqual((await a.get("start")).start, (await b.get("start")).start);
  assert.equal((await a.get("state")).state.length, 1);
  const frame = await b.get("state");
  let state = frame.state.find((v) => v[0] === b.id);
  b.send("move", { x: 0, z: 1, yaw: 0 });
  await new Promise((r) => setTimeout(r, 300));
  let moved = false;
  for (let j = 0; j < 6; j++)
    if ((await b.get("state")).state.find((v) => v[0] === b.id)[2] !== state[2])
      moved = true;
  assert(moved);
  a.send("leave");
  await b.get("result");
  b.send("leave");
  for (let p of [a, b]) await p.get("home");
  a.send("quick");
  b.send("quick");
  async function match(p) {
    while (true) {
      let { lobby } = await p.get("lobby");
      if (lobby.pub && lobby.players.length === 2) return lobby.code;
    }
  }
  assert.equal(await match(a), await match(b));
});
test("bot seeker round enters search after countdown", async (t) => {
  let a = await peer(await boot(t, true));
  await a.get("id");
  a.send("profile", { name: "Kumo" });
  await a.get("profile");
  a.send("solo", { role: 2, bots: 1, map: 0 });
  await a.get("start");
  assert.equal((await a.get("state")).phase, "hide");
  await new Promise((r) => setTimeout(r, 15600));
  let msg;
  do {
    msg = await a.get("state");
  } while (msg.phase !== "seek");
  assert.equal(msg.phase, "seek");
  assert.equal(msg.alive, 1);
});
test("guest cannot register or rename an account", async (t) => {
  let a = await peer(await boot(t, false, true), true);
  const { profile } = await a.get("guest");
  a.send("profile", { name: "Changed" });
  a.send("create");
  assert.equal((await a.get("lobby")).lobby.players[0].name, profile.name);
});
test("mobile manifest, icons and offline game modules are served", async (t) => {
  let url = (await boot(t, false)).replace("ws:", "http:");
  const manifest = await (await fetch(url + "/manifest.webmanifest")).json();
  assert.equal(manifest.orientation, "landscape");
  for (let path of [
    ...manifest.icons.map((i) => i.src),
    "/sw.js",
    "/local.js",
    "/engine.js",
    "/three.module.js",
    "/three.core.js",
  ]) {
    assert.equal((await fetch(url + path)).status, 200);
  }
});
import { begin, tick, route } from "./engine.js";
test("vehicles block motion and sight, bot can reach every preset spawn", () => {
  for (let map = 0; map < 13; map++) {
    const m = world({ map }),
      r = { m };
    if (map >= 10) assert(m.blocks.some((b) => b.k >= 6));
    for (const b of m.blocks.filter((b) => b.k >= 6)) {
      assert(!free(m, b.x, b.z));
      assert(!clear(m, { x: b.x - 1.5, z: b.z }, { x: b.x + 1.5, z: b.z }));
    }
    for (const spot of m.spots)
      assert(
        route(r, { x: 0, z: 0 }, spot).length > 0,
        JSON.stringify({ map, spot }),
      );
  }
});
test("classic round goes straight to hiding with no skills", () => {
  const frames = [];
  const r = {
    m: world({ map: 10 }),
    duration: 45,
    role: 1,
    players: [0, 1].map((id) => ({
      id,
      ws: { readyState: 1, send: (s) => (frames[id] = JSON.parse(s)) },
    })),
  };
  begin(r);
  const t = r.until;
  tick(r, t - 14999);
  assert.equal(frames[0].phase, "hide");
  assert.equal(frames[0].left, 15);
  assert.deepEqual(frames[0].dots, []);
  assert(!("charges" in frames[1]));
  tick(r, t);
  assert.equal(r.until, t + 45000);
  Object.assign(r.players[1], { x: 1, z: 0 });
  tick(r, t + 60);
  assert(r.players[1].out);
});
test("minimap hides opponents in both directions without hiding visible 3D actors", () => {
  const frames = [];
  const room = {
    role: 1,
    m: {
      r: 20,
      sky: 0,
      blocks: [],
      spots: [
        { x: 3, z: 0 },
        { x: 4, z: 0 },
      ],
    },
    players: [0, 1, 2].map((id) => ({
      id,
      ws: { readyState: 1, send: (data) => (frames[id] = JSON.parse(data)) },
    })),
  };
  begin(room);
  for (const t of [room.until - 10000, room.until]) {
    tick(room, t);
    assert.deepEqual(frames[0].dots, []);
    for (const id of [1, 2]) {
      const mate = room.players[3 - id];
      assert.deepEqual(frames[id].dots, [[mate.x, mate.z, 0]]);
    }
  }
  assert(frames[0].state.some(([id]) => id === 1));
  assert(frames[1].state.some(([id]) => id === 0));
  room.players[1].x = 1;
  tick(room, room.until - 500);
  assert.deepEqual(frames[2].dots, []);
  assert.deepEqual(frames[1].dots, []);
});
