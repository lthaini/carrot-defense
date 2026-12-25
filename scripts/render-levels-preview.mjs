/**
 * 将当前全部 6 关灰盒（第 1 / 4 / 6 / 8 / 10 / 15 关）10x16 地图渲染并拼为 3x2 高清预览大图
 * 输出至：
 *   - E:\UNITY\TowerDefense\docs\levels-preview-6.png
 *   - D:\PixgenStudio\assets\levels-preview-6.png
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { LEVELS_GREYBOX6, SEASON_THEMES, COLS, ROWS } from "../src/data/levels/greybox6.js";

const require = createRequire("file:///D:/PixgenStudio/pixgen/package.json");
const { PNG } = require("pngjs");

const BG_DIR = "E:/UNITY/TowerDefense/assets/bg";
const OUT_MAIN = "E:/UNITY/TowerDefense/docs/levels-preview-6.png";
const OUT_STUDIO = "D:/PixgenStudio/assets/levels-preview-6.png";

// 加载 12 张 CC0 背景装饰 PNG
const bgSprites = {};
for (const file of fs.readdirSync(BG_DIR)) {
  if (!file.endsWith(".png")) continue;
  const key = file.replace(/\.png$/i, "");
  bgSprites[key] = PNG.sync.read(fs.readFileSync(path.join(BG_DIR, file)));
}

function hexToRgba(hex, alpha = 255) {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
    alpha,
  ];
}

function blendPixel(dst, x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= dst.width || y >= dst.height || a <= 0) return;
  const i = (y * dst.width + x) * 4;
  if (a === 255) {
    dst.data[i] = r;
    dst.data[i + 1] = g;
    dst.data[i + 2] = b;
    dst.data[i + 3] = 255;
    return;
  }
  const sa = a / 255;
  const da = dst.data[i + 3] / 255;
  const oa = sa + da * (1 - sa);
  if (oa <= 0) return;
  dst.data[i] = Math.round((r * sa + dst.data[i] * da * (1 - sa)) / oa);
  dst.data[i + 1] = Math.round((g * sa + dst.data[i + 1] * da * (1 - sa)) / oa);
  dst.data[i + 2] = Math.round((b * sa + dst.data[i + 2] * da * (1 - sa)) / oa);
  dst.data[i + 3] = Math.round(oa * 255);
}

function fillRect(dst, x, y, w, h, rgba) {
  const x0 = Math.round(x);
  const y0 = Math.round(y);
  const x1 = Math.round(x + w);
  const y1 = Math.round(y + h);
  for (let py = y0; py < y1; py++) {
    for (let px = x0; px < x1; px++) {
      blendPixel(dst, px, py, rgba[0], rgba[1], rgba[2], rgba[3]);
    }
  }
}

function drawOutlineRect(dst, x, y, w, h, fill, outline, border = 1) {
  fillRect(dst, x - border, y - border, w + border * 2, h + border * 2, outline);
  fillRect(dst, x, y, w, h, fill);
}

// 最近邻缩放贴图
function blitScaled(dst, src, dx, dy, dw, dh, alpha = 1) {
  const x0 = Math.round(dx);
  const y0 = Math.round(dy);
  const w = Math.round(dw);
  const h = Math.round(dh);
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

// 极简 5x5 像素点阵字（用于每关标题条，零字体依赖）
const FONT = {
  "0": ["111", "101", "101", "101", "111"],
  "1": ["010", "110", "010", "010", "111"],
  "2": ["111", "001", "111", "100", "111"],
  "3": ["111", "001", "111", "001", "111"],
  "4": ["101", "101", "111", "001", "001"],
  "5": ["111", "100", "111", "001", "111"],
  "6": ["111", "100", "111", "101", "111"],
  "7": ["111", "001", "001", "010", "010"],
  "8": ["111", "101", "111", "101", "111"],
  "9": ["111", "101", "111", "001", "111"],
  L: ["100", "100", "100", "100", "111"],
  V: ["101", "101", "101", "101", "010"],
  W: ["101", "101", "111", "111", "101"],
  S: ["111", "100", "111", "001", "111"],
  P: ["111", "101", "111", "100", "100"],
  R: ["110", "101", "110", "101", "101"],
  I: ["111", "010", "010", "010", "111"],
  N: ["111", "101", "101", "101", "101"],
  G: ["111", "100", "101", "101", "111"],
  U: ["101", "101", "101", "101", "111"],
  M: ["101", "111", "111", "101", "101"],
  E: ["111", "100", "110", "100", "111"],
  "-": ["000", "000", "111", "000", "000"],
  " ": ["000", "000", "000", "000", "000"],
};

function drawPixelText(dst, text, x, y, scale, rgba) {
  let cx = x;
  for (const ch of text.toUpperCase()) {
    const g = FONT[ch] || FONT[" "];
    for (let r = 0; r < g.length; r++) {
      for (let c = 0; c < g[r].length; c++) {
        if (g[r][c] === "1") {
          fillRect(dst, cx + c * scale, y + r * scale, scale, scale, rgba);
        }
      }
    }
    cx += 4 * scale;
  }
}

const TILE = 32;
const MAP_W = COLS * TILE; // 320
const MAP_H = ROWS * TILE; // 512
const HEAD_H = 30;
const CARD_W = MAP_W + 8; // 含 4px 像素框
const CARD_H = HEAD_H + MAP_H + 8;
const PAD = 24;
const GAP = 22;

const SHEET_W = PAD * 2 + CARD_W * 3 + GAP * 2;
const SHEET_H = PAD * 2 + CARD_H * 2 + GAP;
const sheet = new PNG({ width: SHEET_W, height: SHEET_H });

const INK = hexToRgba("#1A1624");
const WOOD = hexToRgba("#6B3E26");
const WOOD_HI = hexToRgba("#C98A4E");
const GOLD = hexToRgba("#FFE074");
const CREAM = hexToRgba("#F6EAD4");

// 深暗像素背景板
fillRect(sheet, 0, 0, SHEET_W, SHEET_H, hexToRgba("#14101C"));

function renderLevelInto(level, ox, oy) {
  const theme = SEASON_THEMES[level.season] || SEASON_THEMES.spring;
  // 卡片像素外框与顶部木质标题栏
  fillRect(sheet, ox, oy, CARD_W, CARD_H, INK);
  fillRect(sheet, ox + 4, oy + 4, MAP_W, HEAD_H, WOOD);
  fillRect(sheet, ox + 4, oy + 4, MAP_W, 3, WOOD_HI);

  const seasonLabel = level.season === "spring" ? "SPRING" : "SUMMER";
  const label = `LV${level.id} - ${seasonLabel} - ${level.waves.length}W`;
  drawPixelText(sheet, label, ox + 14, oy + 12, 3, INK);
  drawPixelText(sheet, label, ox + 12, oy + 10, 3, GOLD);

  const mx = ox + 4;
  const my = oy + 4 + HEAD_H;

  const grassA = hexToRgba(theme.grassA);
  const grassB = hexToRgba(theme.grassB);
  const gridLine = hexToRgba("#1A1624", 26);
  const roadEdge = hexToRgba(theme.roadEdge);
  const roadFill = hexToRgba(theme.roadFill);
  const creekFill = hexToRgba(theme.creekFill);
  const creekHi = hexToRgba(theme.creekHighlight);

  // 1. 底砖 + 空地小蘑菇/小石头/嫩草/海贝壳
  const props = [];
  const decorMap = level.decorMap || {};
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const tx = mx + c * TILE;
      const ty = my + r * TILE;
      fillRect(sheet, tx, ty, TILE, TILE, (r + c) % 2 === 0 ? grassA : grassB);
      fillRect(sheet, tx, ty, TILE, 1, gridLine);
      fillRect(sheet, tx, ty, 1, TILE, gridLine);

      const ch = level.grid[r][c];
      if (ch === "X") {
        props.push({
          c,
          r,
          key: decorMap[`${c},${r}`] || (level.season === "spring" ? "tulip" : "rock"),
        });
      } else if (ch === ".") {
        const hash = ((c * 73 + r * 151 + level.id * 37) >>> 0) % 29;
        if (hash <= 6) {
          let key = null;
          if (level.season === "spring") {
            if (hash === 0 || hash === 1) key = "mushroom";
            else if (hash === 2) key = "rock";
            else key = "grass";
          } else {
            if (hash === 0 || hash === 1) key = "seashell";
            else if (hash === 2) key = "rock";
          }
          if (key && bgSprites[key]) {
            const ax = (hash % 2 === 0 ? 2 : 15) + (hash % 2);
            const ay = hash % 3 === 0 ? 2 : 15;
            blitScaled(sheet, bgSprites[key], tx + ax, ty + ay, 13, 13, 0.9);
          }
        }
      }
    }
  }

  // 2. 加宽像素道路与春溪减速段
  const outerW = Math.round(TILE * 0.9);
  const innerW = Math.round(TILE * 0.78);
  const halfO = Math.round(outerW / 2);
  const halfI = Math.round(innerW / 2);

  for (const [c, r] of level.pathTiles) {
    const cx = mx + c * TILE + TILE / 2;
    const cy = my + r * TILE + TILE / 2;
    fillRect(sheet, cx - halfO - 1, cy - halfO - 1, outerW + 2, outerW + 2, INK);
  }
  for (const [c, r] of level.pathTiles) {
    const cx = mx + c * TILE + TILE / 2;
    const cy = my + r * TILE + TILE / 2;
    fillRect(sheet, cx - halfO, cy - halfO, outerW, outerW, roadEdge);
  }
  for (const [c, r] of level.pathTiles) {
    const cx = mx + c * TILE + TILE / 2;
    const cy = my + r * TILE + TILE / 2;
    if (level.grid[r][c] === "C") {
      fillRect(sheet, cx - halfI, cy - halfI, innerW, innerW, creekFill);
      fillRect(sheet, cx - 8, cy - 5, 7, 2, creekHi);
      fillRect(sheet, cx - 1, cy + 4, 8, 2, creekHi);
    } else {
      fillRect(sheet, cx - halfI, cy - halfI, innerW, innerW, roadFill);
      const seed = (c * 17 + r * 31) % 7;
      fillRect(sheet, cx - 8 + seed * 2, cy - 4 + (seed % 3) * 3, 2, 2, roadEdge);
    }
  }

  // 3. 起点门与终点萝卜
  const [sc, sr] = level.pathTiles[0];
  const sx = mx + sc * TILE + TILE / 2;
  const sy = my + sr * TILE + TILE / 2;
  drawOutlineRect(sheet, sx - 10, sy - 10, 20, 20, hexToRgba("#3A142D"), INK, 1);
  fillRect(sheet, sx - 7, sy - 7, 14, 14, hexToRgba("#74204D"));
  fillRect(sheet, sx - 3, sy - 3, 6, 6, GOLD);

  const [ec, er] = level.pathTiles[level.pathTiles.length - 1];
  const ex = mx + ec * TILE + TILE / 2;
  const ey = my + er * TILE + TILE / 2;
  drawOutlineRect(sheet, ex - 6, ey - 13, 12, 6, hexToRgba("#6EB34B"), INK, 1);
  drawOutlineRect(sheet, ex - 8, ey - 6, 16, 15, hexToRgba("#F28C38"), INK, 1);
  fillRect(sheet, ex - 4, ey - 1, 2, 2, INK);
  fillRect(sheet, ex + 2, ey - 1, 2, 2, INK);

  // 4. 大件地标装饰（按 Y 排序：樱花树、椰子树、灯塔、蜂箱、郁金香、向日葵、石块、灌木、篱笆）
  props.sort((a, b) => a.r - b.r);
  for (const p of props) {
    const cx = mx + p.c * TILE + TILE / 2;
    const cy = my + p.r * TILE + TILE / 2;
    fillRect(sheet, cx - 10, cy + 7, 20, 4, hexToRgba("#1A1624", 80));
    const img = bgSprites[p.key];
    if (img) {
      const isTall = p.key === "cherrytree" || p.key === "coconuttree" || p.key === "lighthouse";
      const size = isTall ? 38 : 28;
      blitScaled(sheet, img, cx - size / 2, cy + 13 - size, size, size, 1);
    }
  }
}

LEVELS_GREYBOX6.forEach((lv, idx) => {
  const col = idx % 3;
  const row = Math.floor(idx / 3);
  const ox = PAD + col * (CARD_W + GAP);
  const oy = PAD + row * (CARD_H + GAP);
  renderLevelInto(lv, ox, oy);
});

const buf = PNG.sync.write(sheet);
fs.writeFileSync(OUT_MAIN, buf);
fs.writeFileSync(OUT_STUDIO, buf);
console.log(`Rendered 6-level preview (${SHEET_W}x${SHEET_H}) -> ${OUT_MAIN} (${buf.length} bytes)`);
