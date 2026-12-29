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
  r.phase = "pick";
  r.until = Date.now() + 10000;
  r.clouds = [];
  r.lures = [];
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
      charges: [0, 0, 0, 0, 0],
      fx: {},
      last: 0,
      ready: false,
      auto: 0,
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
    let chase =
      p.seek &&
      !blind(r, p, now) &&
      (targets[0] ||
        r.lures[0] ||
        (p.fx.scan > now &&
          r.players.find((q) => !q.seek && !q.out && !(q.fx.hide > now))));
    if (r.phase === "seek" && now >= p.auto && (p.seek || dist(p, seek) < 10)) {
      const candidates = p.charges
        .map((n, i) => (n ? i : -1))
        .filter((i) => i >= 0);
      if (candidates.length)
        action(r, p, { cmd: "use", skill: pick(candidates) }, now);
      p.auto = now + 8000;
    }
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
  if (r.phase === "pick" && now >= r.until) {
    for (const p of r.players) {
      fill(p);
      p.ready = true;
    }
    r.phase = "hide";
    r.until = now + 15000;
  }
  r.clouds = r.clouds.filter((c) => c.end > now);
  r.lures = r.lures.filter((c) => c.end > now);
  if (r.phase === "hide" && now >= r.until) {
    r.phase = "seek";
    r.until = now + r.duration * 1000;
  }
  let seeker = r.players.find((p) => p.seek);
  for (let p of r.players) {
    if (r.phase === "pick" || p.out || (p.seek && r.phase === "hide")) continue;
    if (!p.ws) bot(r, p, now, seeker);
    let f =
      ((p.seek ? 5.8 : 4.6) * (p.ws ? 1 : 0.85)) /
      20 /
      (Math.hypot(p.dx, p.dz) || 1);
    if (p.fx.run > now) f *= 1.55;
    if (p.fx.slow > now) f *= 0.45;
    let x = p.x + p.dx * f,
      z = p.z + p.dz * f;
    if (free(r.m, x, p.z)) p.x = x;
    if (free(r.m, p.x, z)) p.z = z;
  }
  if (r.phase === "seek")
    for (let p of r.players)
      if (
        !p.seek &&
        !(p.fx.shield > now) &&
        dist(p, seeker) < (seeker.fx.reach > now ? 3.2 : 1.65) &&
        clear(r.m, p, seeker)
      )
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
                r.phase !== "pick" &&
                !blind(r, p, now) &&
                !(p.seek && r.phase === "hide") &&
                dist(p, q) < (r.m.sky === 2 ? 12 : 27) &&
                clear(r.m, p, q)),
          )
          .map((q) => [q.id, q.x, q.z, q.yaw, q.out]),
        phase: r.phase,
        charges: p.charges,
        ready: p.ready,
        fx: Object.keys(p.fx).filter((k) => p.fx[k] > now),
        blind: blind(r, p, now),
        dots: radar(r, p, now),
        clouds: r.clouds.map((c) => [c.x, c.z, c.start - now, c.ox, c.oz]),
        left: Math.ceil((r.until - now) / 1000),
        alive: r.players.filter((q) => !q.out && !q.seek).length,
      });
}
export { send, all, lobby, begin, tick, end };

export function duration(v) {
  return Number.isInteger(v) && v >= 30 && v <= 900 ? v : 150;
}
export const abilities = [
  [
    ["Khói", "Ném bom mù 9 m về trước · 6s"],
    ["Ẩn dấu", "Ẩn khỏi bản đồ · 12s"],
    ["Mồi giả", "Tạo chấm giả phía trước · 9s"],
    ["Bứt tốc", "Chạy nhanh hơn · 4s"],
    ["Khiên", "Miễn bị bắt · 3s"],
  ],
  [
    ["Radar", "Quét toàn bản đồ · 6s"],
    ["Hãm tốc", "Làm chậm người trốn gần 9 m · 4s"],
    ["Truy đuổi", "Chạy nhanh hơn · 5s"],
    ["Tầm xa", "Bắt trong phạm vi 3,2 m · 5s"],
    ["Phá khói", "Xóa khói và mồi giả, miễn mù · 8s"],
  ],
];
const sum = (a) => a.reduce((x, y) => x + y, 0);
function fill(p) {
  for (let i = 0; sum(p.charges) < 5; i++) p.charges[i]++;
}
function blind(r, p, t) {
  return (
    !p.out &&
    !(p.fx.immune > t) &&
    r.clouds.some((c) => c.start <= t && dist(c, p) < 4)
  );
}
function radar(r, p, t) {
  if (
    p.out ||
    r.phase === "pick" ||
    (r.phase === "hide" && p.seek) ||
    blind(r, p, t)
  )
    return [];
  let seen = r.players
    .filter(
      (q) =>
        q !== p &&
        !q.out &&
        (!p.seek || (!(q.fx.hide > t) && (dist(p, q) <= 11 || p.fx.scan > t))),
    )
    .map((q) => [q.x, q.z, q.seek ? 1 : 0]);
  if (p.seek)
    for (const c of r.lures)
      if (dist(p, c) <= 11 || p.fx.scan > t) seen.push([c.x, c.z, 0]);
  return seen;
}
export function action(r, p, d, t = Date.now()) {
  if (!r || p.out) return;
  if (r.phase === "pick" && t < r.until && !p.ready && d.cmd === "pick") {
    const a = d.charges;
    if (
      !Array.isArray(a) ||
      a.length !== 5 ||
      !a.every((n) => Number.isInteger(n) && n >= 0) ||
      sum(a) > 5
    )
      return;
    p.charges = a.slice();
    p.ready = d.ready === true && sum(a) === 5;
    return;
  }
  if (d.cmd !== "use" || r.phase !== "seek" || t >= r.until || t - p.last < 450)
    return;
  const i = d.skill;
  if (!Number.isInteger(i) || i < 0 || i > 4 || !p.charges[i]) return;
  const [key, seconds] = (
    p.seek
      ? [
          ["scan", 6],
          ["pulse", 4],
          ["run", 5],
          ["reach", 5],
          ["immune", 8],
        ]
      : [
          ["smoke", 0],
          ["hide", 12],
          ["fake", 0],
          ["run", 4],
          ["shield", 3],
        ]
  )[i];
  if (p.fx[key] > t) return send(p, { error: "Kỹ năng đang hoạt động" });
  if (key === "smoke" || key === "fake") {
    let x = p.x,
      z = p.z;
    for (let j = 1; j <= 36; j++) {
      const nx = p.x - (Math.sin(p.yaw) * j) / 4,
        nz = p.z - (Math.cos(p.yaw) * j) / 4;
      if (!free(r.m, nx, nz, 0.12)) break;
      x = nx;
      z = nz;
    }
    if (Math.hypot(x - p.x, z - p.z) < 1)
      return send(p, { error: "Hãy nhắm về chỗ trống" });
    if (key === "smoke")
      r.clouds.push({ x, z, ox: p.x, oz: p.z, start: t + 550, end: t + 6550 });
    else r.lures.push({ x, z, end: t + 9000 });
  }
  if (key === "pulse") {
    let hit = r.players.filter((q) => !q.out && !q.seek && dist(p, q) <= 9);
    if (!hit.length) return send(p, { error: "Không có mục tiêu trong 9 m" });
    for (const q of hit) q.fx.slow = t + 4000;
  }
  if (key === "immune") {
    r.clouds = [];
    r.lures = [];
  }
  p.fx[key] = t + seconds * 1000;
  p.last = t;
  p.charges[i]--;
}
