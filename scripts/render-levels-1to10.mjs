/**
 * 渲染 1-10 关完整试玩段 5x2 高清全景总览图
 * 输出：docs/levels-preview-1to10.png 及 D:\PixgenStudio\assets\levels-preview-1to10.png
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { LEVELS_GREYBOX6, SEASON_THEMES, COLS, ROWS } from "../src/data/levels/greybox6.js";

const require = createRequire("file:///D:/PixgenStudio/pixgen/package.json");
const { PNG } = require("pngjs");

const BG_DIR = "E:/UNITY/TowerDefense/assets/bg";
const BG_PX_DIR = "E:/UNITY/TowerDefense/assets/bg/pixgen";
const OUT_MAIN = "E:/UNITY/TowerDefense/docs/levels-preview-1to10.png";
const OUT_STUDIO = "D:/PixgenStudio/assets/levels-preview-1to10.png";

const bgSprites = {};
for (const dir of [BG_DIR, BG_PX_DIR]) {
  if (!fs.existsSync(dir)) continue;
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith(".png")) continue;
    bgSprites[file.replace(/\.png$/i, "")] = PNG.sync.read(fs.readFileSync(path.join(dir, file)));
  }
}

function hexToRgba(hex, alpha = 255) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16), alpha];
}
function blendPixel(dst, x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= dst.width || y >= dst.height || a <= 0) return;
  const i = (y * dst.width + x) * 4;
  if (a === 255) { dst.data[i] = r; dst.data[i + 1] = g; dst.data[i + 2] = b; dst.data[i + 3] = 255; return; }
  const sa = a / 255, da = dst.data[i + 3] / 255, oa = sa + da * (1 - sa);
  if (oa <= 0) return;
  dst.data[i] = Math.round((r * sa + dst.data[i] * da * (1 - sa)) / oa);
  dst.data[i + 1] = Math.round((g * sa + dst.data[i + 1] * da * (1 - sa)) / oa);
  dst.data[i + 2] = Math.round((b * sa + dst.data[i + 2] * da * (1 - sa)) / oa);
  dst.data[i + 3] = Math.round(oa * 255);
}
function fillRect(dst, x, y, w, h, rgba) {
  const x0 = Math.round(x), y0 = Math.round(y), x1 = Math.round(x + w), y1 = Math.round(y + h);
  for (let py = y0; py < y1; py++) for (let px = x0; px < x1; px++) blendPixel(dst, px, py, rgba[0], rgba[1], rgba[2], rgba[3]);
}
function strokeRect(dst, x, y, w, h, rgba, t = 1) {
  fillRect(dst, x, y, w, t, rgba); fillRect(dst, x, y + h - t, w, t, rgba);
  fillRect(dst, x, y, t, h, rgba); fillRect(dst, x + w - t, y, t, h, rgba);
}
function drawOutlineRect(dst, x, y, w, h, fill, outline, border = 1) {
  fillRect(dst, x - border, y - border, w + border * 2, h + border * 2, outline);
  fillRect(dst, x, y, w, h, fill);
}
function blitScaled(dst, src, dx, dy, dw, dh, alpha = 1) {
  const x0 = Math.round(dx), y0 = Math.round(dy), w = Math.round(dw), h = Math.round(dh);
  for (let py = 0; py < h; py++) {
    const sy = Math.min(src.height - 1, Math.floor((py * src.height) / h));
    for (let px = 0; px < w; px++) {
      const sx = Math.min(src.width - 1, Math.floor((px * src.width) / w));
      const si = (sy * src.width + sx) * 4;
      const a = Math.round(src.data[si + 3] * alpha);
      if (a === 0) continue;
      blendPixel(dst, x0 + px, y0 + py, src.data[si], src.data[si + 1], src.data[si + 2], a);
    }
  }
}

const FONT = {
  "0": ["111", "101", "101", "101", "111"], "1": ["010", "110", "010", "010", "111"],
  "2": ["111", "001", "111", "100", "111"], "3": ["111", "001", "111", "001", "111"],
  "4": ["101", "101", "111", "001", "001"], "5": ["111", "100", "111", "001", "111"],
  "6": ["111", "100", "111", "101", "111"], "7": ["111", "001", "001", "010", "010"],
  "8": ["111", "101", "111", "101", "111"], "9": ["111", "101", "111", "001", "111"],
  B: ["110", "101", "110", "101", "110"], E: ["111", "100", "110", "100", "111"],
  G: ["111", "100", "101", "101", "111"], I: ["111", "010", "010", "010", "111"],
  L: ["100", "100", "100", "100", "111"], M: ["101", "111", "111", "101", "101"],
  N: ["111", "101", "101", "101", "101"], O: ["111", "101", "101", "101", "111"],
  P: ["111", "101", "111", "100", "100"], R: ["110", "101", "110", "101", "101"],
  S: ["111", "100", "111", "001", "111"], U: ["101", "101", "101", "101", "111"],
  V: ["101", "101", "101", "101", "010"], W: ["101", "101", "111", "111", "101"],
  "-": ["000", "000", "111", "000", "000"], " ": ["000", "000", "000", "000", "000"],
};
function drawText(dst, text, x, y, scale, rgba) {
  let cx = x;
  for (const ch of text.toUpperCase()) {
    const g = FONT[ch] || FONT[" "];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (g[r][c] === "1") fillRect(dst, cx + c * scale, y + r * scale, scale, scale, rgba);
    cx += 4 * scale;
  }
}

const TEN = LEVELS_GREYBOX6.filter((l) => l.id <= 10);
const TILE = 24;
const MAP_W = COLS * TILE; // 240
const MAP_H = ROWS * TILE; // 384
const HEAD_H = 26;
const CARD_W = MAP_W + 6;
const CARD_H = HEAD_H + MAP_H + 6;
const PAD = 20;
const GAP = 16;

const SHEET_W = PAD * 2 + CARD_W * 5 + GAP * 4;
const SHEET_H = PAD * 2 + CARD_H * 2 + GAP;
const sheet = new PNG({ width: SHEET_W, height: SHEET_H });

const INK = hexToRgba("#1A1624");
const WOOD = hexToRgba("#6B3E26");
const WOOD_HI = hexToRgba("#C98A4E");
const GOLD = hexToRgba("#FFE074");
const RED = hexToRgba("#F24B59");

fillRect(sheet, 0, 0, SHEET_W, SHEET_H, hexToRgba("#14101C"));

TEN.forEach((level, idx) => {
  const col = idx % 5;
  const row = Math.floor(idx / 5);
  const ox = PAD + col * (CARD_W + GAP);
  const oy = PAD + row * (CARD_H + GAP);
  const theme = SEASON_THEMES[level.season] || SEASON_THEMES.spring;

  fillRect(sheet, ox, oy, CARD_W, CARD_H, INK);
  fillRect(sheet, ox + 3, oy + 3, MAP_W, HEAD_H, level.id === 10 ? hexToRgba("#5E1B2B") : WOOD);
  fillRect(sheet, ox + 3, oy + 3, MAP_W, 2, level.id === 10 ? RED : WOOD_HI);

  const tag = level.id === 10 ? `LV10 BOSS - 10W` : `LV${level.id} ${level.season === "spring" ? "SPR" : "SUM"} - ${level.waves.length}W`;
  drawText(sheet, tag, ox + 11, oy + 10, 2, INK);
  drawText(sheet, tag, ox + 10, oy + 9, 2, GOLD);

  const mx = ox + 3, my = oy + 3 + HEAD_H;
  const grassA = hexToRgba(theme.grassA), grassB = hexToRgba(theme.grassB);
  const gridLine = hexToRgba("#1A1624", 24);
  const roadEdge = hexToRgba(theme.roadEdge), roadFill = hexToRgba(theme.roadFill);
  const creekFill = hexToRgba(theme.creekFill), creekHi = hexToRgba(theme.creekHighlight);

  const props = [];
  const decorMap = level.decorMap || {};
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const tx = mx + c * TILE, ty = my + r * TILE;
      fillRect(sheet, tx, ty, TILE, TILE, (r + c) % 2 === 0 ? grassA : grassB);
      fillRect(sheet, tx, ty, TILE, 1, gridLine);
      fillRect(sheet, tx, ty, 1, TILE, gridLine);
      if (level.grid[r][c] === "X") props.push({ c, r, key: decorMap[`${c},${r}`] || "rock" });
    }
  }

  if (level.season === "summer" && level.oceanSide) {
    const deep = hexToRgba(theme.oceanDeep), shallow = hexToRgba(theme.oceanShallow), foam = hexToRgba(theme.oceanFoam);
    const step = 3;
    for (let y = 0; y < MAP_H; y += step) {
      const cy = y + 1.5;
      const undSide = Math.sin(cy * 0.032 + 0.5) * 5 + Math.cos(cy * 0.09) * 2.2;
      for (let x = 0; x < MAP_W; x += step) {
        const cx = x + 1.5;
        if (cy > 26 && cx < MAP_W - 36) continue;
        const dTop = (14 + Math.sin(cx * 0.04) * 3 + Math.sin(cx * 0.1 + 0.8) * 1.5) - cy;
        const dSide = cx - (MAP_W - (20 + undSide));
        const depth = Math.max(dTop, dSide);
        if (depth <= 0) continue;
        if (depth <= 2.4) fillRect(sheet, mx + x, my + y, step, step, (Math.floor((x + y) / step) % 3) !== 0 ? foam : shallow);
        else if (depth <= 7.5) fillRect(sheet, mx + x, my + y, step, step, shallow);
        else fillRect(sheet, mx + x, my + y, step, step, deep);
      }
    }
  }

  const outerW = 20, innerW = 18, ho = 10, hi = 9;
  for (const [c, r] of level.pathTiles) fillRect(sheet, mx + c * TILE + 12 - ho - 1, my + r * TILE + 12 - ho - 1, outerW + 2, outerW + 2, INK);
  for (const [c, r] of level.pathTiles) fillRect(sheet, mx + c * TILE + 12 - ho, my + r * TILE + 12 - ho, outerW, outerW, roadEdge);
  for (const [c, r] of level.pathTiles) {
    const cx = mx + c * TILE + 12, cy = my + r * TILE + 12;
    if (level.grid[r][c] === "C") {
      fillRect(sheet, cx - hi, cy - hi, innerW, innerW, creekFill);
      fillRect(sheet, cx - 6, cy - 4, 5, 2, creekHi);
      fillRect(sheet, cx - 1, cy + 3, 6, 2, creekHi);
    } else {
      fillRect(sheet, cx - hi, cy - hi, innerW, innerW, roadFill);
      const seed = (c * 17 + r * 31) % 7;
      fillRect(sheet, cx - 6 + seed, cy - 3 + (seed % 3) * 2, 2, 2, roadEdge);
    }
  }

  const [sc, sr] = level.pathTiles[0];
  drawOutlineRect(sheet, mx + sc * TILE + 5, my + sr * TILE + 5, 14, 14, hexToRgba("#74204D"), INK, 1);
  fillRect(sheet, mx + sc * TILE + 9, my + sr * TILE + 9, 6, 6, GOLD);

  const [ec, er] = level.pathTiles[level.pathTiles.length - 1];
  drawOutlineRect(sheet, mx + ec * TILE + 7, my + er * TILE + 2, 10, 5, hexToRgba("#6EB34B"), INK, 1);
  drawOutlineRect(sheet, mx + ec * TILE + 5, my + er * TILE + 7, 14, 13, hexToRgba("#F28C38"), INK, 1);

  props.sort((a, b) => a.r - b.r);
  for (const p of props) {
    const cx = mx + p.c * TILE + 12, cy = my + p.r * TILE + 12;
    fillRect(sheet, cx - 9, cy + 5, 18, 4, hexToRgba("#1A1624", 120));
    strokeRect(sheet, mx + p.c * TILE + 2, my + p.r * TILE + 2, TILE - 4, TILE - 4, INK, 1);
    const img = bgSprites[p.key];
    if (img) {
      const size = (p.key === "cherrytree" || p.key === "coconuttree" || p.key === "lighthouse") ? 28 : 20;
      blitScaled(sheet, img, cx - size / 2, cy + 9 - size, size, size, 1);
    }
  }
});

const buf = PNG.sync.write(sheet);
fs.writeFileSync(OUT_MAIN, buf);
fs.writeFileSync(OUT_STUDIO, buf);
console.log(`Rendered 1-10 levels preview (${SHEET_W}x${SHEET_H}) -> ${OUT_MAIN}`);
