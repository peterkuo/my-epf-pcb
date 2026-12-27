// Clean geometric payslip & split-bar app icon for MY EPF & PCB Net Salary.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function isSlipPixel(nx, ny) {
  // Centered document frame with 3 clean horizontal salary breakdown bars.
  const inCard = nx >= 0.24 && nx <= 0.76 && ny >= 0.18 && ny <= 0.82;
  if (!inCard) return 0;
  const border = nx < 0.29 || nx > 0.71 || ny < 0.23 || ny > 0.77;
  if (border) return 1;
  const bar1 = ny >= 0.33 && ny <= 0.40 && nx >= 0.35 && nx <= 0.65;
  const bar2 = ny >= 0.47 && ny <= 0.54 && nx >= 0.35 && nx <= 0.57;
  const bar3 = ny >= 0.61 && ny <= 0.68 && nx >= 0.35 && nx <= 0.61;
  return bar1 || bar2 || bar3 ? 2 : 0;
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const part = isSlipPixel((x + 0.5) / n, (y + 0.5) / n);
      const color = part === 1 ? 0xf5f3ec : part === 2 ? 0xd9a84e : 0x2f5746;
      data.writeUIntBE(color, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
