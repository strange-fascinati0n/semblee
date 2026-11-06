/** Generates the app icons: a white assembly-point mark on emergency red. No licensed art. */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const out = join(import.meta.dirname, '../../mobile/assets/images');
const RED: Rgba = [211, 47, 47, 255];
const WHITE: Rgba = [255, 255, 255, 255];
const CLEAR: Rgba = [0, 0, 0, 0];

type Rgba = [number, number, number, number];

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc(data: Buffer): number {
  let c = 0xffffffff;
  for (const byte of data) c = crcTable[(c ^ byte) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const check = Buffer.alloc(4);
  check.writeUInt32BE(crc(body));
  return Buffer.concat([length, body, check]);
}

function png(size: number, pixel: (x: number, y: number) => Rgba): Buffer {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1);
    for (let x = 0; x < size; x++) {
      raw.set(pixel(x / size, y / size), row + 1 + x * 4);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Two rings and a center dot, the symbol for a meet-up point. `scale` shrinks it to fit safe areas. */
function mark(x: number, y: number, scale: number): boolean {
  const r = Math.hypot(x - 0.5, y - 0.5) / scale;
  return r < 0.09 || (r > 0.17 && r < 0.24) || (r > 0.32 && r < 0.39);
}

const write = (name: string, size: number, pixel: (x: number, y: number) => Rgba) =>
  writeFileSync(join(out, name), png(size, pixel));

write('icon.png', 1024, (x, y) => (mark(x, y, 1) ? WHITE : RED));
write('android-icon-background.png', 432, () => RED);
write('android-icon-foreground.png', 1024, (x, y) => (mark(x, y, 0.62) ? WHITE : CLEAR));
write('android-icon-monochrome.png', 1024, (x, y) => (mark(x, y, 0.62) ? WHITE : CLEAR));
write('splash-icon.png', 512, (x, y) => (mark(x, y, 1) ? WHITE : CLEAR));
console.log(`Wrote 5 icons to ${out}`);
