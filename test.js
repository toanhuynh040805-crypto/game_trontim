import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { world, free, clear } from "./world.js";
import { once } from "node:events";
test("10 preset maps and 100 random layouts have usable spawns", () => {
  for (let i = 0; i < 110; i++) {
    let m = world(
      i < 10
        ? { map: i }
        : { map: 10, size: i % 3, houses: i % 21, items: [i % 5] },
    );
    if (i < 10) assert.deepEqual(m, world({ map: i }));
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
  a.send("create", { role: 1, map: 10, bots: 2 });
  let { lobby } = await a.get("lobby");
  b.send("join", { code: lobby.code });
  assert.equal((await b.get("lobby")).lobby.players.length, 4);
  a.send("start");
  assert.deepEqual((await a.get("start")).start, (await b.get("start")).start);
  assert.equal((await a.get("state")).state.length, 1);
  let frame;
  do {
    frame = await b.get("state");
  } while (frame.phase === "pick");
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
  assert.equal((await a.get("state")).phase, "pick");
  await new Promise((r) => setTimeout(r, 25600));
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
import { begin, tick, action, duration } from "./engine.js";
function round() {
  let frames = [];
  let r = {
    role: 1,
    duration: 90,
    m: world({ map: 0 }),
    players: [0, 1].map((id) => ({
      id,
      profile: {},
      ws: { readyState: 1, send: (s) => (frames[id] = JSON.parse(s)) },
    })),
  };
  begin(r);
  return { r, frames, a: r.players[0], b: r.players[1], t: r.until };
}
test("five charges per role, no over-allocation, time limits and replay", () => {
  for (let counts of [
    [5, 0, 0, 0, 0],
    [2, 3, 0, 0, 0],
    [1, 1, 1, 1, 1],
  ]) {
    let { r, a, b, t } = round();
    action(r, a, { cmd: "pick", charges: [6, 0, 0, 0, 0] }, t - 50);
    assert.equal(a.charges[0], 0);
    action(r, a, { cmd: "pick", charges: counts, ready: true }, t - 10);
    tick(r, t);
    assert.deepEqual(a.charges, counts);
    assert.deepEqual(b.charges, [1, 1, 1, 1, 1]);
    tick(r, t + 15000);
    assert.equal(r.until, t + 105000);
    action(r, a, { cmd: "pick", charges: [0, 0, 0, 0, 5] }, t + 15500);
    assert.deepEqual(a.charges, counts);
    begin(r);
    assert.deepEqual(a.charges, [0, 0, 0, 0, 0]);
  }
  assert.equal(duration(-1), 150);
  assert.equal(duration(900), 900);
});
test("radar, stealth, smoke, cleanse and catch immunity", () => {
  let { r, a, b, t, frames } = round();
  tick(r, t);
  t += 15000;
  Object.assign(b, { x: 0, z: 2.5 });
  tick(r, t);
  action(r, b, { cmd: "use", skill: 1 }, t);
  action(r, a, { cmd: "use", skill: 0 }, t);
  tick(r, t + 10);
  assert.deepEqual(frames[0].dots, []);
  action(r, b, { cmd: "use", skill: 0 }, t + 500);
  assert.equal(r.clouds.length, 1);
  action(r, a, { cmd: "use", skill: 4 }, t + 600);
  assert.equal(r.clouds.length, 0);
  action(r, b, { cmd: "use", skill: 4 }, t + 1100);
  action(r, a, { cmd: "use", skill: 3 }, t + 1100);
  tick(r, t + 1200);
  assert.equal(b.out, false);
  tick(r, t + 4200);
  assert.equal(b.out, true);
});
