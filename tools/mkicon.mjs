/* 生成应用图标 PNG（无第三方依赖）：蓝底圆角 + 白色 NB
   输出：
     app/android/res/mipmap-xxxhdpi/ic_launcher.png
     app/harmony/AppScope/resources/base/media/app_icon.png
     app/harmony/entry/src/main/resources/base/media/{icon,startIcon}.png
*/
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const root = path.resolve(import.meta.dirname, '..');

/* ---------- 极简 PNG 编码器 ---------- */
const CRC = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function encodePNG(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

/* ---------- 画图 ---------- */
const GLYPH = {
  N: ['10001', '11001', '10101', '10101', '10011', '10011', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110']
};

function draw(size) {
  const buf = Buffer.alloc(size * size * 4);
  const s = size / 512;
  const radius = 110 * s;
  const cx1 = radius, cy1 = radius;
  const w = size, h = size;
  const inRound = (x, y) => {
    const dx = Math.min(x, w - 1 - x), dy = Math.min(y, h - 1 - y);
    if (dx >= radius || dy >= radius) return true;
    const ex = radius - dx, ey = radius - dy;
    return ex * ex + ey * ey <= radius * radius;
  };
  const put = (x, y, r, g, b, a = 255) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = (y * w + x) * 4;
    buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; buf[i + 3] = a;
  };
  // 背景：竖向渐变 #4C8BF5 -> #1A56DB
  for (let y = 0; y < h; y++) {
    const t = y / (h - 1);
    const r = Math.round(0x4c + (0x1a - 0x4c) * t);
    const g = Math.round(0x8b + (0x56 - 0x8b) * t);
    const b = Math.round(0xf5 + (0xdb - 0xf5) * t);
    for (let x = 0; x < w; x++) {
      if (inRound(x, y)) put(x, y, r, g, b, 255);
      else put(x, y, 0, 0, 0, 0);
    }
  }
  // 白色 NB
  const cell = Math.round(34 * s);
  const gap = Math.round(20 * s);
  const letters = ['N', 'B'];
  const totalW = letters.length * 5 * cell + (letters.length - 1) * gap;
  const x0 = Math.round((w - totalW) / 2);
  const y0 = Math.round((h - 7 * cell) / 2) + Math.round(4 * s);
  letters.forEach((ch, li) => {
    const gx = x0 + li * (5 * cell + gap);
    GLYPH[ch].forEach((row, ry) => {
      for (let rx = 0; rx < 5; rx++) {
        if (row[rx] !== '1') continue;
        for (let py = 0; py < cell; py++) {
          for (let px = 0; px < cell; px++) {
            put(gx + rx * cell + px, y0 + ry * cell + py, 255, 255, 255, 255);
          }
        }
      }
    });
  });
  return encodePNG(w, h, buf);
}

const jobs = [
  ['app/android/res/mipmap-mdpi/ic_launcher.png', 48],
  ['app/android/res/mipmap-hdpi/ic_launcher.png', 72],
  ['app/android/res/mipmap-xhdpi/ic_launcher.png', 96],
  ['app/android/res/mipmap-xxhdpi/ic_launcher.png', 144],
  ['app/android/res/mipmap-xxxhdpi/ic_launcher.png', 192],
  ['app/harmony/AppScope/resources/base/media/app_icon.png', 512],
  ['app/harmony/entry/src/main/resources/base/media/icon.png', 512],
  ['app/harmony/entry/src/main/resources/base/media/startIcon.png', 512]
];

for (const [rel, size] of jobs) {
  const abs = path.join(root, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, draw(size));
  console.log('icon ' + size + 'px -> ' + rel);
}
