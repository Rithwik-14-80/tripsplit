import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const idat = zlib.deflateSync(raw, { level: 9 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

function distToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const c1 = vx * wx + vy * wy;
  if (c1 <= 0) return Math.hypot(px - ax, py - ay);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(px - bx, py - by);
  const t = c1 / c2;
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

function roundedRectSDF(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function renderIcon(size, maskable) {
  const buf = Buffer.alloc(size * size * 4);
  const scale = size / 512;
  const pinScale = maskable ? 0.8 : 0.96;

  // Center pin coordinates in 512 space
  const toIcon = (x, y) => [
    (256 + (x - 256) * pinScale) * scale,
    (256 + (y - 256) * pinScale) * scale,
  ];

  // Rupee glyph segments inside pin
  const rTop = [toIcon(204, 198), toIcon(308, 198)];
  const rMid = [toIcon(204, 236), toIcon(292, 236)];
  const rStem = [toIcon(226, 274), toIcon(288, 344)];
  const arcCenter = toIcon(242, 236);
  const strokeW = (maskable ? 22 : 25) * pinScale * scale * 0.52;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const nx = x / size;
      const ny = y / size;

      // Smooth teal gradient background
      const t = Math.min(1, Math.max(0, (nx + ny) * 0.5));
      let r = 13 * (1 - t) + 15 * t;
      let g = 148 * (1 - t) + 118 * t;
      let b = 136 * (1 - t) + 110 * t;
      let a = 255;

      // Rounded corners for non-maskable icons
      if (!maskable) {
        const d = roundedRectSDF(x + 0.5, y + 0.5, size / 2, size / 2, size / 2, size / 2, size * 0.22);
        if (d > 1) {
          buf[idx + 3] = 0;
          continue;
        }
        if (d > 0) a = Math.round(255 * (1 - d));
      }

      // Soft inner pin halo
      const px = (x + 0.5 - size / 2) / (pinScale * scale);
      const py = (y + 0.5 - (242 * scale + (size / 2 - 256 * scale))) / (pinScale * scale);
      const circleDist = Math.hypot(px, py + 24) - 118;
      if (circleDist < 0 && py < 120) {
        r = r * 0.85 + 255 * 0.15;
        g = g * 0.85 + 255 * 0.15;
        b = b * 0.85 + 255 * 0.15;
      }

      // Pin ring outline (upper circle + lower V point)
      let glyphDist = Math.abs(circleDist);
      const leftTip = toIcon(156, 286);
      const rightTip = toIcon(356, 286);
      const bottomTip = toIcon(256, 404);
      const pinStrokeW = strokeW * 0.9;
      if (py >= 30) {
        const dL = distToSegment(x + 0.5, y + 0.5, leftTip[0], leftTip[1], bottomTip[0], bottomTip[1]);
        const dR = distToSegment(x + 0.5, y + 0.5, rightTip[0], rightTip[1], bottomTip[0], bottomTip[1]);
        glyphDist = Math.min(glyphDist, dL, dR);
      } else {
        glyphDist = Math.abs(Math.hypot(x + 0.5 - toIcon(256, 218)[0], y + 0.5 - toIcon(256, 218)[1]) - 112 * pinScale * scale);
      }

      // Rupee symbol strokes
      const dTop = distToSegment(x + 0.5, y + 0.5, rTop[0][0], rTop[0][1], rTop[1][0], rTop[1][1]);
      const dMid = distToSegment(x + 0.5, y + 0.5, rMid[0][0], rMid[0][1], rMid[1][0], rMid[1][1]);
      const dStem = distToSegment(x + 0.5, y + 0.5, rStem[0][0], rStem[0][1], rStem[1][0], rStem[1][1]);

      const dxA = x + 0.5 - arcCenter[0];
      const dyA = y + 0.5 - arcCenter[1];
      let dArc = 9999;
      if (dxA >= -6 * scale && Math.abs(dyA) <= 42 * pinScale * scale) {
        dArc = Math.abs(Math.hypot(dxA, dyA) - 38 * pinScale * scale);
      }

      const dRupee = Math.min(dTop, dMid, dStem, dArc);
      const covPin = Math.max(0, Math.min(1, 1 - (glyphDist - pinStrokeW) / 1.5));
      const covRupee = Math.max(0, Math.min(1, 1 - (dRupee - strokeW) / 1.5));
      const cov = Math.max(covPin * 0.92, covRupee);

      r = r * (1 - cov) + 255 * cov;
      g = g * (1 - cov) + 255 * cov;
      b = b * (1 - cov) + 255 * cov;

      buf[idx] = Math.round(r);
      buf[idx + 1] = Math.round(g);
      buf[idx + 2] = Math.round(b);
      buf[idx + 3] = a;
    }
  }

  return encodePng(size, size, buf);
}

const outDir = path.resolve('public');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'pwa-192x192.png'), renderIcon(192, false));
fs.writeFileSync(path.join(outDir, 'pwa-512x512.png'), renderIcon(512, false));
fs.writeFileSync(path.join(outDir, 'pwa-maskable-512x512.png'), renderIcon(512, true));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), renderIcon(180, true));
console.log('Generated PWA PNG icons in public/');
