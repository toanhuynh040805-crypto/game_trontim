export const maps = [
  "Làng ven đồi",
  "Chợ đêm",
  "Rừng thông",
  "Bến cảng",
  "Xóm tuyết",
  "Trang trại",
  "Phố mưa",
  "Trại sa mạc",
  "Vườn đào",
  "Đảo sương",
  "Bãi đỗ xe",
  "Khu phố sân vườn",
  "Kho vận ven đô",
];
export const weather = ["Nắng", "Đêm", "Sương", "Mưa", "Tuyết"];
export const props = [
  "Cây",
  "Thùng",
  "Đá",
  "Bụi rậm",
  "Kiện hàng",
  "Ô tô",
  "Xe tải",
];
export const colors = [
  "#ff6849",
  "#29c9a6",
  "#ffc441",
  "#9982ff",
  "#48acff",
  "#ed76bc",
];
export const hats = ["Mũ lưỡi trai", "Tai mèo", "Mầm cây", "Không đội"];
export function world(o = {}) {
  const idx = (n, max, d = 0) =>
    Number.isInteger(n) && n >= 0 && n < max ? n : d;
  const custom = o.map === maps.length,
    i = custom ? idx(o.theme, maps.length) : idx(o.map, maps.length);
  let seed = custom ? Math.floor(Math.random() * 2147483647) : 147 + i * 801;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const n = custom
    ? [5, 7, 9][idx(o.size, 3, 1)]
    : [7, 5, 9, 7, 7, 9, 7, 5, 7, 9, 5, 7, 7][i];
  const sky = custom
    ? idx(o.sky, 5)
    : [0, 1, 2, 0, 4, 0, 3, 0, 0, 2, 0, 0, 1][i];
  const types = custom
    ? props.map((_, j) => j).filter((j) => o.items?.includes?.(j))
    : [
        [0, 1, 3],
        [1, 4, 3],
        [0, 0, 2, 3],
        [4, 1, 6],
        [0, 2, 1],
        [0, 3, 1],
        [4, 3, 1, 5],
        [2, 1],
        [0, 0, 3],
        [0, 4, 2],
        [5, 5, 5, 6],
        [0, 3, 5],
        [6, 4, 1, 6],
      ][i];
  if (!types.length) types.push(0);
  const blocks = [],
    spots = [],
    houses = [];
  function add(x, z, w, d, k) {
    blocks.push({ x, z, w, d, k });
  }
  let count = custom
    ? idx(o.houses, 21, 5)
    : [9, 4, 3, 5, 7, 4, 13, 2, 6, 5, 2, 17, 7][i];
  const cells = [];
  for (let a = 0; a < n * n; a++) {
    let x = ((a % n) - (n - 1) / 2) * 7,
      z = (Math.floor(a / n) - (n - 1) / 2) * 7;
    if (x || z) cells.push({ x, z, order: rand() });
  }
  for (let { x, z } of cells.sort((a, b) => a.order - b.order)) {
    if (count-- > 0) {
      const style = i === 12 ? 2 : i === 10 ? 1 : (houses.length + i) % 3;
      houses.push({ x, z, style });
      add(x, z - 2, 4.6, 0.32, 5);
      for (let s of [-1, 1]) {
        if (style === 2 && s === 1) {
          for (let end of [-1, 1]) add(x + 2.15, z + 1.45 * end, 0.3, 1.1, 5);
        } else add(x + s * 2.15, z, 0.3, 4, 5);
        add(x + s * 1.6, z + 2, 1.4, 0.32, 5);
      }
      spots.push({ x: x + 1, z: z - 1 });
    } else {
      for (let s of [-1, 1]) {
        let k = types[Math.floor(rand() * types.length)],
          w = k === 4 ? 2 : 1.65;
        if (k >= 5) {
          add(x + s * 1.52, z, 1.94, k === 5 ? 3.9 : 4.6, k + 1);
          continue;
        }
        add(
          x + s * (k === 4 ? 1.48 : 1.32),
          z + s * (rand() * 2 - 0.5),
          w,
          k === 4 ? 3 : 1.8,
          k,
        );
      }
      spots.push({ x, z });
    }
  }
  return {
    blocks,
    houses,
    spots,
    i,
    sky,
    r: n * 3.5,
    title: (custom ? "Tự tạo · " : "") + maps[i],
  };
}
export function free(m, x, z, p = 0.36) {
  return (
    Math.max(Math.abs(x), Math.abs(z)) < m.r - p &&
    !m.blocks.some(
      (b) => Math.abs(x - b.x) < b.w / 2 + p && Math.abs(z - b.z) < b.d / 2 + p,
    )
  );
}
export function clear(m, a, b, p = 0) {
  let steps = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) / 0.18);
  for (let j = 1; j < steps; j++)
    if (
      !free(
        m,
        a.x + ((b.x - a.x) * j) / steps,
        a.z + ((b.z - a.z) * j) / steps,
        p,
      )
    )
      return false;
  return true;
}
