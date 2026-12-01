import zlib from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const outDir = join(process.cwd(), "public", "icons");
mkdirSync(outDir, { recursive: true });

const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function insidePolygon(x, y, points) {
  let hit = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

function render(size, maskable = false) {
  const px = Buffer.alloc(size * size * 4);
  for (let i = 0; i < px.length; i += 4) {
    px[i] = 0; px[i + 1] = 0; px[i + 2] = 0; px[i + 3] = 255;
  }
  const scale = maskable ? 0.62 : 0.86;
  const offset = (1 - scale) / 2;
  const tx = (v) => offset + v * scale;
  const shapes = [
    {
      points: [[0.08, 0.60], [0.50, 0.06], [0.92, 0.60], [0.74, 0.60], [0.50, 0.27], [0.26, 0.60]]
        .map(([x, y]) => [tx(x), tx(y)]),
      color: [255, 0, 0, 255],
    },
    {
      points: [[0.37, 0.64], [0.63, 0.64], [0.50, 0.95]].map(([x, y]) => [tx(x), tx(y)]),
      color: [255, 255, 255, 255],
    },
    {
      points: [[0.455, 0.44], [0.545, 0.44], [0.50, 0.52]].map(([x, y]) => [tx(x), tx(y)]),
      color: [255, 255, 255, 255],
    },
  ];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size;
      const ny = (y + 0.5) / size;
      for (const shape of shapes) {
        if (insidePolygon(nx, ny, shape.points)) {
          const idx = (y * size + x) * 4;
          for (let c = 0; c < 4; c++) px[idx + c] = shape.color[c];
        }
      }
    }
  }

  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const icons = [
  ["icon-192.png", 192, false],
  ["icon-512.png", 512, false],
  ["icon-maskable-192.png", 192, true],
  ["icon-maskable-512.png", 512, true],
  ["apple-touch-icon.png", 180, false],
];
for (const [name, size, maskable] of icons) {
  writeFileSync(join(outDir, name), render(size, maskable));
  console.log("generado", name);
}
