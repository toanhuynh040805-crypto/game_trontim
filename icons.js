import { deflateSync } from "node:zlib";
import { crc32 } from "node:zlib";
function num(n) {
  let b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(name, data) {
  const body = Buffer.concat([Buffer.from(name), data]);
  return Buffer.concat([num(data.length), body, num(crc32(body))]);
}
export function icon(n) {
  const pixels = Buffer.alloc((1 + 3 * n) * n);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      let x = Math.abs(j / n - 0.5),
        y = i / n - 0.54;
      let c = 0x14364a;
      if (
        (x / 0.35) ** 2 + (y / 0.3) ** 2 < 1 ||
        (x < 0.3 && y > -0.39 + (0.3 - x) * 1.08 && y < 0)
      )
        c = 0xff6648;
      if ((x / 0.286) ** 2 + ((y - 0.02) / 0.209) ** 2 < 1) c = 0xffedcf;
      if (
        ((x - 0.11) / 0.028) ** 2 + (y / 0.05) ** 2 < 1 ||
        (x < 0.029 && Math.abs(y - 0.068) < 0.012)
      )
        c = 0x152f43;
      if (((x - 0.175) / 0.04) ** 2 + ((y - 0.064) / 0.02) ** 2 < 1)
        c = 0xff9479;
      pixels.writeUIntBE(c, i * (1 + n * 3) + 1 + j * 3, 3);
    }
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk(
      "IHDR",
      Buffer.concat([num(n), num(n), Buffer.from([8, 2, 0, 0, 0])]),
    ),
    chunk("IDAT", deflateSync(pixels)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
