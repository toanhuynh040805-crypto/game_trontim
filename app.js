import { free } from "./world.js";
import * as T from "./three.module.js";
import { maps, weather, props, colors, hats, world } from "./world.js";
const $ = (id) => document.getElementById(id),
  one = (s) => document.querySelector(s);
const renderer = new T.WebGLRenderer({ canvas: $("scene"), antialias: true });
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(66, 1, 0.05, 180);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
resize();
window.onresize = resize;
const cube = new T.BoxGeometry(),
  ball = new T.DodecahedronGeometry(0.58),
  round = new T.SphereGeometry(0.5, 18, 14),
  cone = new T.CylinderGeometry(0, 0.72, 1, 4),
  disc = new T.CylinderGeometry(0.5, 0.5, 1, 28);
const materials = new Map();
function part(g, c, x, y, z, w, h, d, geo = cube) {
  if (!materials.has(c))
    materials.set(
      c,
      new T.MeshStandardMaterial({ color: c, flatShading: true }),
    );
  const obj = new T.Mesh(geo, materials.get(c));
  obj.position.set(x, y, z);
  obj.scale.set(w, h, d);
  g.add(obj);
  return obj;
}
const ink = 0x192a42;
function avatar(p) {
  let g = new T.Group(),
    c = colors[p.color];
  g.userData.limbs = [];
  part(g, c, 0, 0.74, 0, 0.87, 0.92, 0.76, round);
  part(g, c, 0, 1.35, 0, 1.24, 1.06, 1.12, round);
  part(g, 0xffeed4, 0, 1.32, 0.24, 1.06, 0.82, 0.74, round);
  for (let s of [-1, 1]) {
    part(g, ink, s * 0.19, 1.36, 0.58, 0.086, 0.16, 0.075, round);
    part(g, 0xff937e, s * 0.31, 1.25, 0.534, 0.12, 0.055, 0.049, round);
    const foot = part(g, ink, s * 0.204, 0.21, 0.05, 0.32, 0.39, 0.44, round);
    const arm = part(g, c, s * 0.42, 0.7, 0, 0.26, 0.55, 0.32, round);
    arm.rotation.z = s * 0.25;
    g.userData.limbs.push({ s, foot, arm });
    if (p.hat === 1)
      part(g, c, s * 0.38, 1.8, 0, 0.4, 0.52, 0.4, cone).rotation.z = -s * 0.28;
  }
  part(g, ink, 0, 1.26, 0.611, 0.095, 0.032, 0.028, round);
  part(g, 0xffce38, 0, 0.915, 0.02, 0.91, 0.18, 0.84, disc);
  if (p.hat === 0) {
    part(g, ink, 0, 1.76, 0, 1.08, 0.46, 0.99, round);
    part(g, ink, 0, 1.72, 0.45, 0.99, 0.06, 0.67, disc);
  }
  if (p.hat === 2) {
    part(g, 0x30785b, 0, 1.97, 0, 0.05, 0.3, 0.05);
    for (let s of [-1, 1])
      part(g, 0x82db42, s * 0.16, 2.12, 0, 0.44, 0.19, 0.23, round).rotation.z =
        s * 0.46;
  }
  return g;
}
let hero,
  game = false,
  actors = {},
  me,
  profile = { hat: 1, color: 0 },
  seeker,
  yaw = 0,
  pitch = 0,
  locked = false;
function preview() {
  scene.remove(hero);
  hero = avatar(profile);
  scene.add(hero);
}
function build(m, menu = false) {
  scene.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
  });
  scene.clear();
  const night = m.sky === 1,
    snow = m.sky === 4,
    fog = m.sky === 2,
    rain = m.sky === 3;
  scene.background = new T.Color(
    night ? 0x222d59 : fog ? 0xd9e7e5 : rain ? 0x95acbe : 0x8bd9ff,
  );
  scene.fog = new T.Fog(scene.background, fog ? 3 : 12, fog ? 14 : 55);
  scene.add(new T.HemisphereLight(0xfffaff, 0xb4b6b9, night ? 1.1 : 2));
  let sun = new T.DirectionalLight(
    night ? 0xaaaaff : 0xfff2da,
    night ? 1.5 : 2.25,
  );
  sun.position.set(7, 12, 6);
  scene.add(sun);
  let g = new T.Group(),
    r = m.r,
    ground = [
      0x8ccc64, 0x927e91, 0x579668, 0xa6a69e, 0xedfaff, 0xbac854, 0x7e969c,
      0xe4b673, 0x97ce79, 0xffdf9f, 0x78818a, 0x9fc475, 0x938a7a,
    ][m.i];
  part(g, ground, 0, -0.12, 0, r * 2, 0.24, r * 2);
  for (let s of [-1, 1]) {
    part(g, 0x635243, s * r, 0.7, 0, 0.24, 1.4, r * 2);
    part(g, 0x635243, 0, 0.7, s * r, r * 2, 1.4, 0.24);
  }
  for (let j = 0; j < 40; j++) {
    let a = j * 2.4;
    part(
      g,
      0x558c80,
      Math.sin(a) * (r + 12),
      0,
      Math.cos(a) * (r + 12),
      18,
      8 + (j % 7) * 2,
      18,
      ball,
    );
    part(
      g,
      0xffffff,
      Math.sin(a) * 29,
      10 + (j % 5),
      Math.cos(a) * 29,
      11,
      3,
      6,
      ball,
    );
  }
  for (let j = 1; j < r * 15; j++)
    part(
      g,
      j % 2 ? 0xffffff : 0xffdc57,
      Math.sin(j * 45) * (r - 1),
      0.06,
      Math.cos(j * 21) * (r - 1),
      0.12,
      0.13,
      0.12,
      ball,
    );
  if ([6, 10, 11, 12].includes(m.i)) {
    for (let lane = -r + 7; lane < r; lane += 7) {
      part(g, 0x47505b, 0, 0.006, lane, r * 2, 0.01, 1.96);
      for (let x = -r + 1; x < r; x += 3)
        part(g, 0xffe7a5, x, 0.014, lane, 1.42, 0.008, 0.075);
    }
  }
  for (let { x, z, w, d, k } of m.blocks) {
    if (k === 6 || k === 7) {
      const truck = k === 7,
        paint = [0xf7b93d, 0xe95049, 0x388bc9, 0x32ad99, 0xf5ede2][
          Math.abs(Math.floor(x * 4 + z * 2)) % 5
        ];
      part(g, paint, x, 0.76, z, 1.87, 0.83, d);
      part(
        g,
        0x24475e,
        x,
        1.43,
        z + (truck ? 1.29 : -0.14),
        1.66,
        0.63,
        truck ? 1.55 : 2.37,
      );
      part(
        g,
        paint,
        x,
        1.78,
        z + (truck ? 1.29 : -0.14),
        1.73,
        0.13,
        truck ? 1.62 : 2.45,
      );
      if (truck) {
        part(g, 0xe1dfce, x, 1.57, z - 0.94, 1.9, 1.9, 2.72);
        part(g, paint, x, 1.62, z - 0.94, 1.93, 0.28, 2.74);
      }
      for (let side of [-1, 1]) {
        part(
          g,
          paint,
          x + side * 0.83,
          1.44,
          z + (truck ? 1.15 : 0),
          0.09,
          0.64,
          0.135,
        );
        part(g, 0xfff6c3, x + side * 0.62, 0.86, z + d / 2, 0.41, 0.24, 0.045);
        part(g, 0x9d2326, x + side * 0.62, 0.86, z - d / 2, 0.35, 0.26, 0.05);
        for (let end of [-1, 1]) {
          let center = z + end * (d / 2 - 0.67);
          part(
            g,
            ink,
            x + side * 0.86,
            0.42,
            center,
            0.83,
            0.26,
            0.83,
            disc,
          ).rotation.z = Math.PI / 2;
          part(
            g,
            0xbecdd2,
            x + side * 1,
            0.42,
            center,
            0.44,
            0.05,
            0.44,
            disc,
          ).rotation.z = Math.PI / 2;
        }
      }
      part(g, ink, x, 0.68, z + d / 2, 0.75, 0.24, 0.055);
      part(g, 0xb2c0c3, x, 0.42, z + d / 2, 1.8, 0.15, 0.1);
      if (m.i === 10)
        for (let side of [-1, 1])
          part(g, 0xf7ebbf, x + side * 1.28, 0.022, z, 0.07, 0.02, 4.9);
    }

    part(g, 0x506649, x, 0.009, z, w * 1.3, 0.01, d * 1.3, disc);
    if (k === 5) {
      part(g, 0xffe3b8, x, 1.5, z, w, 3, d);
      part(g, 0x905d45, x, 0.19, z, w + 0.03, 0.38, d + 0.03);
    }
    if (k === 0) {
      part(g, 0x765442, x, 1, z, 1.44, 2, 1.55);
      for (let l = 0; l < 3; l++)
        part(
          g,
          snow
            ? 0xf9feff
            : m.i === 8
              ? 0xff94bd
              : [0x248264, 0x48a455, 0x85d454][l],
          x,
          2 + l * 0.81,
          z,
          2.85 - l * 0.52,
          2.25,
          2.85 - l * 0.52,
          ball,
        );
    }
    if (k === 2 || k === 3)
      part(g, k === 2 ? 0x82909f : 0x39965c, x, 0.87, z, 1.95, 2.26, 2.1, ball);
    if (k === 1 || k === 4) {
      part(g, k === 4 ? 0x418daa : 0xc88042, x, 1, z, w, 2, d);
      for (let s of [-1, 1]) {
        part(
          g,
          k === 4 ? ink : 0x92512d,
          x,
          1 + s * 0.82,
          z,
          w + 0.04,
          0.2,
          d + 0.04,
        );
        part(
          g,
          k === 4 ? ink : 0x92512d,
          x + s * (w / 2 - 0.12),
          1,
          z,
          0.2,
          2,
          d + 0.05,
        );
      }
    }
  }
  for (const { x, z, style } of m.houses) {
    const tint = [0xb65238, 0x368080, 0x405c79][style];
    part(g, 0xc79a72, x, 0.025, z, 4.06, 0.04, 4.05);
    part(g, 0xffe2b2, x, 2.94, z, 4.55, 0.12, 4.35);
    if (style === 0) {
      part(g, tint, x, 3.68, z, 5.2, 1.6, 5.2, cone).rotation.y = Math.PI / 4;
      part(g, 0x89584a, x + 1.38, 3.99, z - 0.6, 0.62, 1.43, 0.64);
    } else if (style === 1) {
      part(g, tint, x, 3, z, 4.95, 0.25, 4.8);
      for (let j = -4; j <= 4; j++)
        part(
          g,
          j % 2 ? 0xfff1ce : 0xe5654e,
          x + j * 0.5,
          2.52,
          z + 2.51,
          0.5,
          0.15,
          0.94,
        ).rotation.x = 0.31;
      part(g, 0xf3c776, x, 3.38, z + 1.7, 2.2, 0.68, 0.17);
      for (let side of [-1, 1])
        part(g, ink, x + side * 0.65, 3.3, z + 1.7, 0.1, 0.65, 0.2);
    } else {
      for (let side of [-1, 1])
        part(g, tint, x + side * 1.2, 3.42, z, 2.65, 0.21, 4.9).rotation.z =
          -side * 0.32;
      part(g, 0x99b1c3, x + 2.16, 2.6, z, 0.33, 0.8, 2.1);
    }
    for (let side of [-1, 1]) {
      const sx = x + side * 1.55;
      part(g, tint, sx, 1.57, z + 2.18, 1.1, 1.11, 0.1);
      part(
        g,
        night ? 0xffdc82 : 0x90cee1,
        sx,
        1.57,
        z + 2.24,
        0.9,
        0.93,
        0.055,
      );
      part(g, tint, sx, 1.57, z + 2.28, 0.065, 1, 0.04);
      part(g, tint, x + side * 0.96, 1.16, z + 2.17, 0.12, 2.32, 0.16);
    }
    part(g, tint, x, 2.66, z + 2, 4.6, 0.68, 0.38);
    part(g, 0xffce50, x, 2.61, z + 2.22, 0.49, 0.2, 0.12);
  }
  if (menu) {
    part(g, 0x579849, 0, 0.12, 0, 3.65, 0.25, 3.65, disc);
    part(g, 0xa6df59, 0, 0.28, 0, 3.65, 0.12, 3.65, disc);
    part(g, 0x649c46, 0, 0.35, 0, 1.46, 0.02, 0.84, disc);
  }
  let batches = new Map();
  for (let o of g.children) {
    let key = o.geometry.id + "-" + o.material.id;
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(o);
  }
  for (let a of batches.values()) {
    let b = new T.InstancedMesh(a[0].geometry, a[0].material, a.length);
    a.forEach((o, i) => {
      o.updateMatrix();
      b.setMatrixAt(i, o.matrix);
    });
    scene.add(b);
  }
  if (snow || rain) {
    let drops = new T.InstancedMesh(cube, materials.get(0xffffff), 1800),
      dummy = new T.Object3D();
    for (let j = 0; j < 1800; j++) {
      dummy.position.set(
        (Math.random() - 0.5) * r * 2,
        Math.random() * 15,
        (Math.random() - 0.5) * r * 2,
      );
      dummy.scale.set(0.045, rain ? 0.39 : 0.05, 0.045);
      dummy.updateMatrix();
      drops.setMatrixAt(j, dummy.matrix);
    }
    drops.name = "drops";
    drops.userData.rate = rain ? 10 : 2;
    scene.add(drops);
  }
}
function menu() {
  game = false;
  build(world({ map: 0 }), true);
  preview();
}
menu();
let prevTime = 0;
function gait(a, t, dt) {
  const data = a.userData,
    moving = t < data.walkUntil;
  data.stride =
    (data.stride || 0) +
    ((moving ? 1 : 0) - (data.stride || 0)) * Math.min(dt * 13, 1);
  data.step = (data.step || 0) + dt * 14 * data.stride;
  const swing = Math.sin(data.step) * data.stride;
  for (let { s, foot, arm } of data.limbs) {
    foot.position.z = 0.05 + s * swing * 0.27;
    foot.position.y =
      0.21 + Math.max(0, s * Math.cos(data.step)) * 0.15 * data.stride;
    foot.rotation.x = -s * swing * 0.54;
    arm.position.z = -s * swing * 0.24;
    arm.rotation.x = s * swing * 0.95;
  }
  a.position.y = Math.abs(swing) * 0.068;
  a.rotation.z = swing * 0.045;
  a.rotation.x = 0.1 * data.stride;
}
function draw(t) {
  const dt = Math.min(0.09, (t - prevTime) / 1000);
  prevTime = t;

  requestAnimationFrame(draw);
  if (!game) {
    let mobile = camera.aspect <= 1;
    camera.fov = mobile ? 62 : 47;
    camera.updateProjectionMatrix();
    camera.position.set(0, 1.94, mobile ? 4.9 : 4.25);
    camera.lookAt(
      mobile ? 0 : -Math.min(1.78, camera.aspect * 0.98),
      mobile ? -0.21 : 1.36,
      0,
    );
    hero.position.y = 0.35 + 0.026 * Math.sin(t * 0.003);
    hero.rotation.y = -0.26 + 0.22 * Math.sin(t * 0.001);
  } else {
    for (let a of Object.values(actors))
      if (a.visible) a.position.lerp(a.userData.target, 0.42);
    camera.rotation.set(pitch, yaw, 0, "YXZ");
    cameraFollow();
    for (let a of Object.values(actors)) if (a.visible) gait(a, t, dt);
    if (!third && !locked && actors[me]?.userData.walkUntil > t)
      camera.position.y += Math.sin(t * 0.019) * 0.024;
    let drops = scene.getObjectByName("drops");
    if (drops) drops.position.y = -((t * 0.001 * drops.userData.rate) % 7);
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(draw);
import { localGame } from "./local.js";
const native = location.protocol === "file:";
let spawnHouses;
let local,
  guest = false;
const ws = native ? {} : new WebSocket(location.origin.replace(/^http/, "ws"));
function send(cmd, data = {}) {
  if (local) return local({ ...data, cmd });
  if (ws.readyState === 1) ws.send(JSON.stringify({ ...data, cmd }));
}
function screen(id) {
  one("main").hidden = !id;
  one("aside").hidden = !!id;
  document.querySelectorAll("section").forEach((s) => (s.hidden = s.id !== id));
  one("article").scrollTop = 0;
}
let toastTimer;
function toast(t) {
  let o = one("output");
  o.textContent = t;
  o.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (o.hidden = true), 3800);
}
ws.onclose = () => {
  if (local) return;
  toast("Mất kết nối. Tải lại trang để vào lại.");
  $("login").textContent = "Mất kết nối";
};
ws.onopen = async () => {
  let cfg = await (await fetch("/config")).json();
  $("login").textContent = "";
  if (cfg.guest) {
    const button = document.createElement("button");
    button.className = "primary";
    button.textContent = "Chơi online · Khách";
    button.onclick = () => send("login", { guest: true });
    $("login").append(button);
  }
  if (cfg.demo) {
    let b = document.createElement("button");
    b.className = "primary";
    b.textContent = "Thử trên máy này";
    b.onclick = () => send("login");
    $("login").append(b);
  } else if (cfg.client) {
    let s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.onload = () => {
      google.accounts.id.initialize({
        client_id: cfg.client,
        callback: (r) => send("login", { token: r.credential }),
      });
      google.accounts.id.renderButton($("login"), {
        theme: "outline",
        size: "large",
        locale: "vi",
      });
    };
    s.onerror = () =>
      ($("login").textContent = "Không tải được đăng nhập Google");
    document.head.append(s);
  } else if (!cfg.guest)
    $("login").textContent = "Máy chủ cần cấu hình GOOGLE_CLIENT_ID.";
};
function options(id, arr) {
  arr.forEach((v, i) => $(id).add(new Option(v, i)));
}
options("hat", hats);
options("map", [...maps, "Tự tạo ngẫu nhiên"]);
options("theme", maps);
options("size", ["35 × 35 m", "49 × 49 m", "63 × 63 m"]);
$("size").value = 1;
options("sky", weather);
options("role", ["Ngẫu nhiên", "Đi tìm", "Đi trốn"]);
props.forEach((v, i) =>
  $("items").insertAdjacentHTML(
    "beforeend",
    '<label><input checked type="checkbox" value="' +
      i +
      '"> ' +
      v +
      "</label>",
  ),
);
colors.forEach((c, i) => {
  let b = document.createElement("button");
  b.style.background = c;
  b.ariaLabel = "Màu " + (i + 1);
  b.onclick = () => {
    profile.color = i;
    preview();
    for (let a of $("colors").children) a.classList.toggle("on", a === b);
  };
  $("colors").append(b);
});
$("hat").onchange = () => {
  profile.hat = +$("hat").value;
  preview();
};
$("user").onclick = () => {
  if (!$("home").hidden) edit();
};
function edit() {
  $("user").hidden = true;
  screen("edit");
  $("nickname").value = profile.name || "";
  $("hat").value = profile.hat;
  $("colors").children[profile.color].click();
}
$("save").onclick = () =>
  send("profile", { ...profile, name: $("nickname").value });
$("quick").onclick = () =>
  send("quick", { map: Math.floor(Math.random() * maps.length) });
$("join").onclick = () => send("join", { code: $("code").value.trim() });
let mode;
for (let id of ["solo", "create"])
  $(id).onclick = () => {
    mode = id;
    $("user").hidden = true;
    screen("setup");
    $("heading").textContent = $(id).textContent;
    $("publicLabel").hidden = id === "solo";
    $("bots").value = id === "solo" ? 5 : 0;
    $("bots").min = id === "solo" ? 1 : 0;
  };
$("map").onchange = () =>
  ($("custom").hidden = +$("map").value !== maps.length);
$("back").onclick = () => {
  if (local) return screen("auth");
  $("user").hidden = guest;
  screen("home");
};
$("go").onclick = () => {
  let data = {
    duration: +$("duration").value,
    pub: $("pub").checked,
    items: Array.from(
      document.querySelectorAll("#items :checked"),
      (b) => +b.value,
    ),
  };
  for (let k of ["map", "sky", "theme", "size", "houses", "role", "bots"])
    data[k] = +$(k).value;
  if (!$("duration").checkValidity()) return toast("Chọn từ 30 đến 900 giây");
  if (
    (data.map === maps.length &&
      (!data.items.length || !$("houses").checkValidity())) ||
    !$("bots").checkValidity()
  )
    return toast("Kiểm tra số nhà, số máy và chọn ít nhất một vật");
  send(mode, data);
};
$("start").onclick = () => send("start");
$("exit").onclick = $("leave").onclick = () => send("leave");
ws.onmessage = (e) => {
  let d = JSON.parse(e.data);
  if (d.error) return toast(d.error);
  if (d.id) {
    me = d.id;
    guest = !!d.guest;
    if (!d.profile) return edit();
    profile = d.profile;
    preview();
    $("user").hidden = guest;
    $("user").textContent = profile.name + " ✎";
    screen("home");
  }
  if (d.home) {
    $("user").hidden = guest;
    if (game) menu();
    screen(local ? "auth" : "home");
    $("result").textContent = "";
  }
  if (d.result) {
    menu();
    $("result").textContent = d.result;
  }
  if (d.lobby) {
    keys = {};
    jx = jz = 0;
    $("user").hidden = true;
    screen("room");
    let l = d.lobby;
    $("roomTitle").textContent =
      l.title +
      " · " +
      l.duration +
      "s" +
      (l.pub ? " · Công khai" : " · Riêng tư");
    $("roomCode").textContent = "Phòng " + l.code;
    $("roster").innerText = l.players
      .map(
        (p) =>
          (p.id === l.host ? "★ " : "") +
          p.name +
          (p.id === me ? " (bạn)" : ""),
      )
      .join("\n");
    $("start").hidden = l.host !== me;
    if (l.pub && l.players.length === 1)
      $("roster").innerText += "\nĐang chờ người ghép nhanh…";
  }
  if (d.start) {
    keys = {};
    jx = jz = 0;
    game = true;
    screen(null);
    build(d.start.map);
    seeker = d.start.seek;
    $("legend").textContent = seeker === me ? "🟡 Bạn" : "🟡 Bạn　🔵 Đồng đội";
    arena = d.start.map;
    actors = {};
    yaw = pitch = 0;
    spawnHouses = d.start.map.houses;
    camera.fov = 76;
    camera.updateProjectionMatrix();
    camera.position.set(0, 1.48, 0);
    for (let p of d.start.players) {
      let a = avatar(p);
      actors[p.id] = a;
      a.visible = false;
      a.userData.target = new T.Vector3();
      if (p.id === seeker)
        part(a, 0xff3122, 0, 2.52, 0, 0.45, 0.45, 0.45, cone).rotation.x =
          Math.PI;
      scene.add(a);
    }
  }
  if (d.state) {
    let self = d.state.find((a) => a[0] === me);
    if (spawnHouses) {
      const house = spawnHouses.find(
        (h) => Math.abs(h.x - self[1]) < 2 && Math.abs(h.z - self[2]) < 2,
      );
      if (house) yaw = Math.atan2(self[1] - house.x, self[2] - house.z - 2);
      spawnHouses = null;
    }
    locked = seeker === me && d.phase === "hide";
    $("mini").hidden = locked || self[4];
    $("pad").hidden = locked || self[4];
    if (!$("mini").hidden) paintRadar(d, self);
    $("scene").style.visibility = locked ? "hidden" : "visible";
    $("status").textContent =
      (self[4]
        ? "Đã bị bắt"
        : locked
          ? "Chờ mọi người trốn"
          : seeker === me
            ? "Đi tìm"
            : d.phase === "hide"
              ? "Tìm chỗ nấp"
              : "Đang trốn") +
      " · " +
      d.left +
      "s · Còn " +
      d.alive;
    let visible = new Set();
    for (let [id, x, z, angle] of d.state) {
      const info = actors[id].userData;
      if (
        info.lastX !== undefined &&
        Math.hypot(info.lastX - x, info.lastZ - z) > 0.01
      )
        info.walkUntil = performance.now() + 105;
      info.lastX = x;
      info.lastZ = z;
      if (id === me) {
        bodyPos.set(x, 1.48, z);
        continue;
      }
      let a = actors[id];
      visible.add(id);
      a.userData.target.set(x, 0, z);
      if (!a.visible) a.position.copy(a.userData.target);
      a.visible = true;
      a.rotation.y = angle + Math.PI;
    }
    for (let [id, a] of Object.entries(actors))
      if (!visible.has(id)) a.visible = false;
  }
  if (!game) $("scene").style.visibility = "visible";
};
let keys = {},
  jx = 0,
  jz = 0,
  drag,
  lastX,
  lastY;
window.onkeydown = (e) => (keys[e.code] = true);
window.onkeyup = (e) => (keys[e.code] = false);
window.onblur = () => {
  keys = {};
  jx = jz = 0;
};
$("scene").onpointerdown = (e) => {
  if (game) {
    drag = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
    $("scene").setPointerCapture(drag);
  }
};
$("scene").onpointermove = (e) => {
  if (game && drag === e.pointerId) {
    yaw -= (e.clientX - lastX) * 0.006;
    pitch = Math.max(-1, Math.min(1, pitch - (e.clientY - lastY) * 0.005));
    lastX = e.clientX;
    lastY = e.clientY;
  }
};
$("scene").onlostpointercapture = () => (drag = null);
const pad = $("pad");
function stick(e) {
  let b = pad.getBoundingClientRect(),
    x = e.clientX - b.left - 58,
    z = e.clientY - b.top - 58,
    f = Math.max(40, Math.hypot(x, z));
  jx = x / f;
  jz = z / f;
  one("i").style.transform = "translate(" + jx * 40 + "px," + jz * 40 + "px)";
}
pad.onpointerdown = (e) => {
  pad.setPointerCapture(e.pointerId);
  stick(e);
};
pad.onpointermove = (e) => {
  if (pad.hasPointerCapture(e.pointerId)) stick(e);
};
pad.onlostpointercapture = () => {
  jx = jz = 0;
  one("i").style.transform = "";
};
setInterval(() => {
  if (!game) return;
  const k = (s) => (keys[s] ? 1 : 0);
  yaw += (k("ArrowLeft") - k("ArrowRight")) * 0.12;
  let x = k("KeyD") - k("KeyA") + jx,
    z = k("KeyS") - k("KeyW") + jz;
  send("move", {
    x: x * Math.cos(yaw) + z * Math.sin(yaw),
    z: z * Math.cos(yaw) - x * Math.sin(yaw),
    yaw,
  });
}, 50);
if (native) {
  $("login").textContent = "";
  $("online").hidden = false;
  $("online").onclick = () => (location.href = window.gameURL);
  $("wide").hidden = true;
} else if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(() => {});
$("offline").onclick = () => {
  if (!local) {
    local = localGame((e) => ws.onmessage(e));
    me = "local";
    guest = true;
    if (!native) {
      ws.close();
      $("login").replaceChildren();
      $("online").hidden = false;
      $("online").onclick = () => location.reload();
    }
  }
  $("solo").click();
};
const root = document.documentElement;
const installed = () =>
  navigator.standalone ||
  matchMedia("(display-mode: fullscreen)").matches ||
  matchMedia("(display-mode: standalone)").matches;
async function fullscreen() {
  try {
    if (!document.fullscreenElement && !installed()) {
      const enter = root.requestFullscreen || root.webkitRequestFullscreen;
      if (!enter) throw Error();
      await enter.call(root);
    }
    await window.screen.orientation?.lock?.("landscape").catch(() => {});
  } catch {
    toast("Mở trong Safari → Chia sẻ → Thêm vào MH chính, rồi xoay ngang.");
  }
}
$("wide").onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : fullscreen();
if (installed()) $("wide").hidden = true;
for (const id of ["go", "start", "quick", "join"])
  $(id).addEventListener("click", () => {
    if (
      !native &&
      matchMedia("(any-pointer: coarse)").matches &&
      (root.requestFullscreen || root.webkitRequestFullscreen)
    )
      fullscreen();
  });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    keys = {};
    jx = jz = 0;
    send("move", { x: 0, z: 0, yaw });
  }
});
window.visualViewport?.addEventListener("resize", resize);
const bodyPos = new T.Vector3(),
  ctx = $("radar").getContext("2d");
let third = false,
  arena;
function toggleView() {
  third = !third;
  $("view").textContent = third ? "Góc 1" : "Góc 3";
}
$("view").onclick = toggleView;
window.addEventListener("keydown", (e) => {
  if (!game || e.repeat) return;
  if (e.code === "KeyV") toggleView();
});
function cameraFollow() {
  const self = actors[me];
  if (!self) return;
  camera.position.copy(bodyPos);
  self.visible = false;
  if (!third || locked) return;
  self.position.set(bodyPos.x, 0, bodyPos.z);
  self.rotation.y = yaw + Math.PI;
  const angle = Math.max(-0.78, Math.min(0.19, pitch - 0.22));
  camera.rotation.set(angle, yaw, 0, "YXZ");
  const back = camera.getWorldDirection(new T.Vector3()).negate();
  for (let step = 1; step <= 40; step++) {
    const at = bodyPos.clone().addScaledVector(back, step * 0.1);
    if (
      !free(arena, at.x, at.z, 0.23) ||
      (at.y > 2.75 &&
        arena.houses.some(
          (h) => Math.abs(at.x - h.x) < 2.7 && Math.abs(at.z - h.z) < 2.7,
        ))
    )
      break;
    camera.position.copy(at);
    self.visible = step >= 11;
  }
}
function paintRadar(d, self) {
  const c = ctx,
    k = 146 / arena.r;
  c.setTransform(1, 0, 0, 1, 150, 150);
  c.fillStyle = "#132f43";
  c.fillRect(-150, -150, 300, 300);
  c.fillStyle = "#658591";
  for (let b of arena.blocks)
    c.fillRect((b.x - b.w / 2) * k, (b.z - b.d / 2) * k, b.w * k, b.d * k);
  function dot(x, z, col, size) {
    c.beginPath();
    c.arc(x * k, z * k, size, 0, Math.PI * 2);
    c.fillStyle = col;
    c.fill();
    c.strokeStyle = "#fff";
    c.lineWidth = 2;
    c.stroke();
  }
  if (seeker !== me)
    for (const [x, z, s] of d.dots) if (!s) dot(x, z, "#1695ff", 7);
  c.save();
  c.translate(self[1] * k, self[2] * k);
  c.rotate(-yaw);
  c.fillStyle = "#ffe35688";
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(-20, -35);
  c.lineTo(20, -35);
  c.fill();
  c.restore();
  dot(self[1], self[2], "#ffcf18", 9);
}
