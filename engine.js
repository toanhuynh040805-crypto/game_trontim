import { free, clear } from "./world.js";
const randomInt = (n) => Math.floor(Math.random() * n);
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
      duration: r.duration || 150,
    },
  });
}
function begin(r) {
  let a = r.players;
  if (a.length < 2)
    return send(a[0], { error: "Cần thêm người chơi hoặc bot" });
  let seeker = r.role === 1 ? a[0] : r.role === 2 ? pick(a.slice(1)) : pick(a);
  r.phase = "hide";
  r.until = Date.now() + 15000;
  r.duration = duration(r.duration);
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
export function route(r, p, t) {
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
    r.until = now + r.duration * 1000;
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
        dots:
          p.out || (p.seek && r.phase === "hide")
            ? []
            : r.players
                .filter(
                  (q) => q !== p && !q.out && (!p.seek || dist(p, q) <= 11),
                )
                .map((q) => [q.x, q.z, q.seek ? 1 : 0]),
        left: Math.ceil((r.until - now) / 1000),
        alive: r.players.filter((q) => !q.out && !q.seek).length,
      });
}
export { send, all, lobby, begin, tick, end };

export function duration(v) {
  return Number.isInteger(v) && v >= 30 && v <= 900 ? v : 150;
}
