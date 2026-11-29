// Renders the app icon (split coin on teal) as PNGs and SVG. No dependencies.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const OUT = new URL('../public/icons/', import.meta.url);
const TOP = [32, 168, 148];
const BOTTOM = [12, 104, 92];

function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(size) {
  const ss = 4; // supersampling
  const rows = [];
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 3);
    for (let x = 0; x < size; x++) {
      let acc = [0, 0, 0];
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = (x + (sx + 0.5) / ss) / size;
          const v = (y + (sy + 0.5) / ss) / size;
          const bg = TOP.map((t, i) => t + (BOTTOM[i] - t) * v);
          const dx = u - 0.5;
          const dy = v - 0.5;
          const inCoin = Math.hypot(dx, dy) < 0.27;
          const inGap = Math.abs(dx + dy * 0.35) < 0.022;
          let px = bg;
          if (inCoin && !inGap) {
            const a = dx + dy * 0.35 < 0 ? 1 : 0.62;
            px = bg.map((c) => c + (255 - c) * a);
          }
          acc = acc.map((s, i) => s + px[i]);
        }
      }
      acc.forEach((s, i) => (row[1 + x * 3 + i] = Math.round(s / (ss * ss))));
    }
    rows.push(row);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const [name, size] of [['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]]) {
  writeFileSync(new URL(name, OUT), png(size));
}

const rgb = (c) => `rgb(${c.join(',')})`;
writeFileSync(
  new URL('icon.svg', OUT),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<defs><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="${rgb(TOP)}"/><stop offset="1" stop-color="${rgb(BOTTOM)}"/></linearGradient>
<clipPath id="l"><path d="M0 0H50.9L46.4 100H0Z" transform="rotate(0)"/></clipPath><clipPath id="r"><path d="M55.3 0H100V100H50.8Z"/></clipPath></defs>
<rect width="100" height="100" rx="22" fill="url(#g)"/>
<circle cx="50" cy="50" r="27" fill="#fff" clip-path="url(#l)" transform="rotate(-19.3 50 50)"/>
<circle cx="50" cy="50" r="27" fill="#fff" fill-opacity=".62" clip-path="url(#r)" transform="rotate(-19.3 50 50)"/>
</svg>
`,
);
console.log('icons written');
