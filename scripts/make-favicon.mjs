import fs from 'node:fs';
import zlib from 'node:zlib';

function createPng(width, height) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  const s = Math.min(width, height);
  const ox = (width - s) / 2;
  const oy = (height - s) / 2;

  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const px = rowStart + 1 + x * 4;
      const nx = (x - ox) / s;
      const ny = (y - oy) / s;

      // Slate-950 background (#0F172A)
      let r = 15, g = 23, b = 42, a = 255;

      const inBasket =
        nx >= 0.28 && nx <= 0.78 && ny >= 0.36 && ny <= 0.64 &&
        nx - 0.28 >= (ny - 0.36) * 0.25;
      const inHandle = nx >= 0.18 && nx <= 0.31 && ny >= 0.27 && ny <= 0.33;
      const dWheel1 = Math.hypot(nx - 0.42, ny - 0.76);
      const dWheel2 = Math.hypot(nx - 0.68, ny - 0.76);
      const inWheel =
        (dWheel1 >= 0.04 && dWheel1 <= 0.085) ||
        (dWheel2 >= 0.04 && dWheel2 <= 0.085);
      const inShield = Math.hypot(nx - 0.60, ny - 0.44) <= 0.15;

      if (inBasket || inHandle || inWheel || inShield) {
        r = 132; g = 204; b = 22;
      }
      if (
        nx >= 0.36 &&
        nx <= 0.72 &&
        (Math.abs(ny - 0.46) < 0.018 || Math.abs(ny - 0.55) < 0.018)
      ) {
        r = 15; g = 23; b = 42;
      }
      if (Math.abs(Math.hypot(nx - 0.60, ny - 0.44) - 0.145) < 0.018) {
        r = 248; g = 250; b = 252;
      }
      if (Math.hypot(nx - 0.60, ny - 0.43) < 0.032) {
        r = 255; g = 255; b = 255;
      }

      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = a;
    }
  }

  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c;
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const t = Buffer.from(type);
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
    return Buffer.concat([len, t, data, crc]);
  };

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;

  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

fs.mkdirSync('public', { recursive: true });
fs.writeFileSync('public/favicon-48x48.png', createPng(48, 48));
fs.writeFileSync('public/favicon-96x96.png', createPng(96, 96));
fs.writeFileSync('public/favicon-192x192.png', createPng(192, 192));
fs.writeFileSync('public/favicon-512x512.png', createPng(512, 512));
fs.writeFileSync('public/screenshot-mobile.png', createPng(540, 960));
fs.writeFileSync('public/screenshot-desktop.png', createPng(1280, 720));
console.log('Generated 48, 96, 192, 512 PNG icons + mobile/desktop screenshots!');