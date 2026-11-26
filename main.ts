// news-image-20261125: deterministic world-news front page for 25 November 2026.
// Node standard library only. No network, no external fonts, no Date/random.
// Renders a 1024x1024 RGB PNG with a hand-written 5x7 bitmap font and a
// hand-written PNG encoder (zlib from node:zlib, CRC32 implemented here).
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { dirname, join } from "node:path";

const W = 1024;
const H = 1024;

// ---- palette ----
const PAPER: RGB = [246, 241, 227];
const WHITE: RGB = [255, 255, 255];
const NAVY: RGB = [20, 33, 61];
const NAVY2: RGB = [31, 48, 84];
const RED: RGB = [178, 34, 34];
const GOLD: RGB = [212, 175, 55];
const INK: RGB = [24, 24, 24];
const GREY: RGB = [90, 90, 90];
const LIGHT: RGB = [232, 226, 210];
const WHITE_RGB: RGB = [255, 255, 255];

type RGB = [number, number, number];

// ---- 5x7 bitmap font: each glyph is 7 rows of 5 bits ("#" = on) ----
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  "*": ["00000", "10101", "01110", "10101", "00000", "00000", "00000"],
};

// ---- canvas ----
const px = new Uint8Array(W * H * 3);
function setPixel(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) setPixel(xx, yy, c);
}
function fillCircle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++) {
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy <= r * r) setPixel(x, y, c);
    }
}
function drawChar(ch: string, x: number, y: number, s: number, c: RGB): void {
  const g = FONT[ch] ?? FONT[" "];
  for (let r = 0; r < 7; r++)
    for (let col = 0; col < 5; col++)
      if (g[r][col] === "1") fillRect(x + col * s, y + r * s, s, s, c);
}
function textWidth(t: string, s: number): number {
  return t.length * 6 * s - s; // 5px glyph + 1px gap, no trailing gap
}
function drawText(t: string, x: number, y: number, s: number, c: RGB): void {
  const up = t.toUpperCase();
  for (let i = 0; i < up.length; i++) drawChar(up[i], x + i * 6 * s, y, s, c);
}
function drawTextCentered(t: string, cx: number, y: number, s: number, c: RGB): void {
  drawText(t, cx - Math.floor(textWidth(t, s) / 2), y, s, c);
}
function wrapText(t: string, maxW: number, s: number): string[] {
  const words = t.toUpperCase().split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const cand = cur ? cur + " " + w : w;
    if (textWidth(cand, s) <= maxW) cur = cand;
    else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}
function drawWrapped(t: string, x: number, y: number, maxW: number, s: number, c: RGB, lineH: number): number {
  const lines = wrapText(t, maxW, s);
  for (let i = 0; i < lines.length; i++) drawText(lines[i], x, y + i * lineH, s, c);
  return y + lines.length * lineH;
}

// ---- PNG encoder (deterministic: fixed level, no ancillary chunks) ----
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}
function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---- content: 7 stories from 25 November 2026 ----
interface Story { num: string; kicker: string; color: RGB; headline: string; body: string; }
const STORIES: Story[] = [
  { num: "02", kicker: "SAUDI ARABIA  -  MIDDLE EAST", color: RED,
    headline: "HOUTHI STRIKES HIT OIL PLANT AND RIYADH TOWER",
    body: "A HOUTHI ATTACK SET THE RAS TANURA REFINERY ON FIRE. A SEPARATE STRIKE ON A RIYADH SKYSCRAPER INJURED 11 PEOPLE, THE SECOND ATTACK ON THE LANDMARK IN UNDER A WEEK." },
  { num: "03", kicker: "GAZA  -  MIDDLE EAST", color: RED,
    headline: "ISRAELI STRIKE KILLS HAMAS SECURITY CHIEF IN GAZA",
    body: "MOHAMMAD ABUELOUF WAS KILLED WITH HIS WIFE AND CHILDREN IN AN ISRAELI AIR STRIKE ON GAZA." },
  { num: "04", kicker: "UKRAINE  -  EUROPE", color: NAVY2,
    headline: "RUSSIAN STRIKES HIT ODESA AND KYIV AS WAR TOLL MOUNTS",
    body: "TWO DEAD, INCLUDING A CHILD, IN ODESA; THREE HURT. TWO HURT IN A KYIV FLAT FIRE. LEAKED DATA PUT RUSSIAN DEATHS AT AT LEAST 490,334." },
  { num: "05", kicker: "SUDAN  -  AFRICA", color: NAVY2,
    headline: "DRONE STRIKES KILL 19 CIVILIANS IN SUDAN",
    body: "THE RAPID SUPPORT FORCES HIT TWO CITIES WITH DRONES, KILLING 19 CIVILIANS AND WOUNDING 20 MORE." },
  { num: "06", kicker: "CLIMATE  -  COP31", color: NAVY2,
    headline: "COP31 CLIMATE TALKS END WITHOUT A DEAL",
    body: "THE UNITED NATIONS CLIMATE TALKS CLOSED WITH NO AGREEMENT. POPE LEO XIV SAID HE WAS CONCERNED ABOUT THE OUTCOME." },
  { num: "07", kicker: "CHINA  -  SPACE", color: NAVY2,
    headline: "CHINA LAUNCHES SHENZHOU-24 WITH PAKISTANI ASTRONAUT",
    body: "THE FIRST FOREIGN ASTRONAUT ON A CHINESE MISSION, A PAKISTANI, FLIES ABOARD SHENZHOU-24." },
];

function drawCard(x: number, y: number, w: number, h: number, s: Story): void {
  fillRect(x, y, w, h, WHITE);
  fillRect(x, y, w, 6, s.color);
  fillRect(x, y, 1, h, LIGHT); fillRect(x + w - 1, y, 1, h, LIGHT);
  fillRect(x, y + h - 1, w, 1, LIGHT);
  // number badge
  fillCircle(x + w - 28, y + 28, 17, s.color);
  drawTextCentered(s.num, x + w - 28, y + 20, 2, WHITE_RGB);
  let cy = y + 18;
  drawText(s.kicker, x + 16, cy, 2, s.color);
  cy += 24;
  cy = drawWrapped(s.headline, x + 16, cy, w - 32, 3, INK, 25);
  cy += 6;
  drawWrapped(s.body, x + 16, cy, w - 32, 2, GREY, 18);
}

function main(): void {
  fillRect(0, 0, W, H, PAPER);

  // ---- masthead ----
  fillRect(0, 0, W, 120, NAVY);
  fillRect(0, 120, W, 4, GOLD);
  drawTextCentered("THE WORLD TODAY", W / 2, 14, 6, WHITE_RGB);
  drawTextCentered("WEDNESDAY  -  25 NOVEMBER 2026", W / 2, 72, 4, GOLD);

  // ---- lead story ----
  const lx = 16, ly = 126, lw = 992, lh = 180;
  fillRect(lx, ly, lw, lh, WHITE);
  fillRect(lx, ly, lw, 8, RED);
  fillRect(lx, ly, 10, lh, RED);
  let cy = ly + 20;
  drawText("LEAD STORY  -  STRAIT OF HORMUZ", lx + 28, cy, 3, RED);
  cy += 30;
  cy = drawWrapped("TWO TANKERS EXPLODE AFTER HITTING MINES IN THE STRAIT OF HORMUZ", lx + 28, cy, lw - 56, 4, INK, 34);
  cy += 8;
  drawWrapped("IRAN'S REVOLUTIONARY GUARD SAYS THE SHIPS STRUCK MINES, EXPLODED AND CAUGHT FIRE.", lx + 28, cy, lw - 56, 3, GREY, 26);

  // ---- six more stories, 2 x 3 grid ----
  const cw = 488, ch = 212, gx = 16, gy = 318;
  for (let i = 0; i < STORIES.length; i++) {
    const col = i % 2, row = Math.floor(i / 2);
    drawCard(gx + col * (cw + 16), gy + row * (ch + 12), cw, ch, STORIES[i]);
  }

  // ---- footer: date again, plain ----
  fillRect(0, 984, W, 40, NAVY);
  drawTextCentered("25 NOVEMBER 2026  -  SEVEN STORIES FROM AROUND THE WORLD", W / 2, 997, 2, WHITE_RGB);

  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output/entry.png";
  // MAKEFUN_OUTPUT_DIR is a directory; default above is a full path only when unset.
  const outPath = outDir.endsWith(".png") ? outDir : join(outDir, "entry.png");
  mkdirSync(dirname(outPath) || ".", { recursive: true });
  writeFileSync(outPath, encodePNG());
  console.log("wrote " + outPath);
}

main();
