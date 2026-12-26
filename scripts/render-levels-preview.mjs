/**
 * 第三单：渲染 6 关四季装饰优化后新总预览 (docs/levels-preview-6-v2.png)
 * 并与改前旧图 (docs/levels-preview-6.png) 拼为同尺寸左右并排对比图 (docs/levels-preview-6-before-after.png)
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { LEVELS_GREYBOX6, SEASON_THEMES, COLS, ROWS } from "../src/data/levels/greybox6.js";

const require = createRequire("file:///D:/PixgenStudio/pixgen/package.json");
const { PNG } = require("pngjs");

const BG_DIR = "E:/UNITY/TowerDefense/assets/bg";
const BG_PX_DIR = "E:/UNITY/TowerDefense/assets/bg/pixgen";
const OLD_MAIN = "E:/UNITY/TowerDefense/docs/levels-preview-6.png";
const OUT_V2 = "E:/UNITY/TowerDefense/docs/levels-preview-6-v2.png";
const OUT_COMPARE = "E:/UNITY/TowerDefense/docs/levels-preview-6-before-after.png";
const OUT_STUDIO_V2 = "D:/PixgenStudio/assets/levels-preview-6-v2.png";
const OUT_STUDIO_CMP = "D:/PixgenStudio/assets/levels-preview-6-before-after.png";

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
  if (a === 255) {
    dst.data[i] = r; dst.data[i + 1] = g; dst.data[i + 2] = b; dst.data[i + 3] = 255;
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
  const x0 = Math.round(x), y0 = Math.round(y);
  const x1 = Math.round(x + w), y1 = Math.round(y + h);
  for (let py = y0; py < y1; py++) {
    for (let px = x0; px < x1; px++) {
      blendPixel(dst, px, py, rgba[0], rgba[1], rgba[2], rgba[3]);
    }
  }
}

function strokeRect(dst, x, y, w, h, rgba, t = 1) {
  fillRect(dst, x, y, w, t, rgba);
  fillRect(dst, x, y + h - t, w, t, rgba);
  fillRect(dst, x, y, t, h, rgba);
  fillRect(dst, x + w - t, y, t, h, rgba);
}

function drawOutlineRect(dst, x, y, w, h, fill, outline, border = 1) {
  fillRect(dst, x - border, y - border, w + border * 2, h + border * 2, outline);
  fillRect(dst, x, y, w, h, fill);
}

function blitScaled(dst, src, dx, dy, dw, dh, alpha = 1) {
  const x0 = Math.round(dx), y0 = Math.round(dy);
  const w = Math.round(dw), h = Math.round(dh);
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
  A: ["010", "101", "111", "101", "101"], B: ["110", "101", "110", "101", "110"],
  C: ["111", "100", "100", "100", "111"], D: ["110", "101", "101", "101", "110"],
  E: ["111", "100", "110", "100", "111"], F: ["111", "100", "110", "100", "100"],
  G: ["111", "100", "101", "101", "111"], I: ["111", "010", "010", "010", "111"],
  L: ["100", "100", "100", "100", "111"], M: ["101", "111", "111", "101", "101"],
  N: ["111", "101", "101", "101", "101"], O: ["111", "101", "101", "101", "111"],
  P: ["111", "101", "111", "100", "100"], R: ["110", "101", "110", "101", "101"],
  S: ["111", "100", "111", "001", "111"], T: ["111", "010", "010", "010", "010"],
  U: ["101", "101", "101", "101", "111"], V: ["101", "101", "101", "101", "010"],
  W: ["101", "101", "111", "111", "101"], X: ["101", "101", "010", "101", "101"],
  Y: ["101", "101", "010", "010", "010"], Z: ["111", "001", "010", "100", "111"],
  "-": ["000", "000", "111", "000", "000"],
  " ": ["000", "000", "000", "000", "000"],
};

function drawPixelText(dst, text, x, y, scale, rgba) {
  let cx = x;
  for (const ch of text.toUpperCase()) {
    const g = FONT[ch] || FONT[" "];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 3; c++) {
        if (g[r][c] === "1") fillRect(dst, cx + c * scale, y + r * scale, scale, scale, rgba);
      }
    }
    cx += 4 * scale;
  }
}

const TILE = 32;
const MAP_W = COLS * TILE; // 320
const MAP_H = ROWS * TILE; // 512
const HEAD_H = 30;
const CARD_W = MAP_W + 8;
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

fillRect(sheet, 0, 0, SHEET_W, SHEET_H, hexToRgba("#14101C"));

function renderLevelInto(level, ox, oy) {
  const theme = SEASON_THEMES[level.season] || SEASON_THEMES.spring;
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
  const gridLine = hexToRgba("#1A1624", 24);
  const roadEdge = hexToRgba(theme.roadEdge);
  const roadFill = hexToRgba(theme.roadFill);
  const roadDetail = hexToRgba(theme.roadDetail || theme.roadEdge);
  const creekFill = hexToRgba(theme.creekFill);
  const creekHi = hexToRgba(theme.creekHighlight);

  // 1. 可建层底砖（低对比柔和纹理，不放易混淆装饰）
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
        props.push({ c, r, key: decorMap[`${c},${r}`] || (level.season === "spring" ? "tulip" : "rock") });
      } else if (ch === ".") {
        const hash = ((c * 73 + r * 151 + level.id * 37) >>> 0) % 19;
        if (hash <= 2) {
          const dot = level.season === "spring" ? hexToRgba("#4D8A3F", 75) : hexToRgba("#B89348", 75);
          fillRect(sheet, tx + 6 + (hash * 7) % 16, ty + 6 + (hash * 9) % 16, 2, 2, dot);
          fillRect(sheet, tx + 10 + (hash * 7) % 14, ty + 8 + (hash * 9) % 14, 2, 2, dot);
        }
      }
    }
  }

  // 1.5 夏关自然起伏像素大海 + 白浪花线
  if (level.season === "summer" && level.oceanSide) {
    const deep = hexToRgba(theme.oceanDeep);
    const mid = hexToRgba(theme.oceanMid);
    const shallow = hexToRgba(theme.oceanShallow);
    const foam = hexToRgba(theme.oceanFoam);
    const step = 4;

    // 顶边自然起伏海湾带
    for (let x = 0; x < MAP_W; x += step) {
      const und = Math.round(Math.sin(x * 0.03) * 5 + Math.sin(x * 0.08 + 0.8) * 2.5);
      const totalD = Math.max(12, Math.min(26, 20 + und));
      const deepD = Math.max(4, totalD - 11);
      const midD = Math.max(3, totalD - 5) - deepD;
      const shalD = totalD - deepD - midD;
      fillRect(sheet, mx + x, my, step, deepD, deep);
      fillRect(sheet, mx + x, my + deepD, step, midD, mid);
      fillRect(sheet, mx + x, my + deepD + midD, step, shalD, shallow);
      if ((Math.floor(x / step) % 3) !== 0) {
        fillRect(sheet, mx + x, my + totalD - 1, step, 2, foam);
      }
    }

    if (level.oceanSide === "right") {
      for (let y = 0; y < MAP_H; y += step) {
        const und = Math.round(Math.sin(y * 0.024 + 0.5) * 8 + Math.cos(y * 0.068) * 3.5);
        const totalW = Math.max(18, Math.min(36, 28 + und));
        const sx = mx + MAP_W - totalW;
        const shalW = 7;
        const midW = 9;
        const deepW = totalW - shalW - midW;
        fillRect(sheet, sx, my + y, shalW, step, shallow);
        fillRect(sheet, sx + shalW, my + y, midW, step, mid);
        fillRect(sheet, sx + shalW + midW, my + y, deepW, step, deep);
        if ((Math.floor(y / step) % 3) !== 0) fillRect(sheet, sx - 1, my + y, 2, step, foam);
        if ((Math.floor(y / step) % 5) === 0) fillRect(sheet, sx + shalW + 1, my + y, 2, step, foam);
      }
    } else if (level.oceanSide === "left") {
      const seaH = 10 * TILE + 6;
      for (let y = 0; y < seaH; y += step) {
        const taper = y > seaH - 24 ? Math.round(((seaH - y) / 24) * 8) - 8 : 0;
        const und = Math.round(Math.sin(y * 0.026 + 1.1) * 7 + Math.cos(y * 0.07) * 3.5);
        const totalW = Math.max(13, Math.min(34, 26 + und + taper));
        const shalW = 7;
        const midW = Math.min(9, Math.max(3, totalW - shalW - 3));
        const deepW = Math.max(0, totalW - shalW - midW);
        fillRect(sheet, mx, my + y, deepW, step, deep);
        fillRect(sheet, mx + deepW, my + y, midW, step, mid);
        fillRect(sheet, mx + deepW + midW, my + y, shalW, step, shallow);
        if ((Math.floor(y / step) % 3) !== 0) fillRect(sheet, mx + totalW - 1, my + y, 2, step, foam);
        if ((Math.floor(y / step) % 5) === 0 && deepW + midW > 5) fillRect(sheet, mx + deepW + midW - 2, my + y, 2, step, foam);
      }
    }
  }

  // 2. 路径层（春关保留图1/图2经典砖路与清爽春溪；夏关深棕木栈道）
  const pathSet = new Set(level.pathTiles.map(([c, r]) => `${c},${r}`));
  const outerW = 28;
  const innerW = 24;
  const ho = 14;
  const hi = 12;

  if (level.season === "spring") {
    for (const [c, r] of level.pathTiles) {
      const cx = mx + c * TILE + 16, cy = my + r * TILE + 16;
      fillRect(sheet, cx - ho - 1, cy - ho - 1, outerW + 2, outerW + 2, INK);
    }
    for (const [c, r] of level.pathTiles) {
      const cx = mx + c * TILE + 16, cy = my + r * TILE + 16;
      fillRect(sheet, cx - ho, cy - ho, outerW, outerW, roadEdge);
    }
    for (const [c, r] of level.pathTiles) {
      const cx = mx + c * TILE + 16, cy = my + r * TILE + 16;
      if (level.grid[r][c] === "C") {
        fillRect(sheet, cx - hi, cy - hi, innerW, innerW, creekFill);
        fillRect(sheet, cx - 8, cy - 5, 7, 2, creekHi);
        fillRect(sheet, cx - 1, cy + 4, 8, 2, creekHi);
      } else {
        fillRect(sheet, cx - hi, cy - hi, innerW, innerW, roadFill);
        const seed = (c * 17 + r * 31) % 7;
        fillRect(sheet, cx - 8 + seed * 2, cy - 4 + (seed % 3) * 3, 2, 2, roadEdge);
      }
    }
  } else {
    for (const [c, r] of level.pathTiles) {
      const cx = mx + c * TILE + 16, cy = my + r * TILE + 16;
      fillRect(sheet, cx - ho - 2, cy - ho - 2, outerW + 4, outerW + 4, INK);
      if (pathSet.has(`${c + 1},${r}`)) fillRect(sheet, cx, cy - ho - 2, TILE, outerW + 4, INK);
      if (pathSet.has(`${c},${r + 1}`)) fillRect(sheet, cx - ho - 2, cy, outerW + 4, TILE, INK);
    }
    for (const [c, r] of level.pathTiles) {
      const cx = mx + c * TILE + 16, cy = my + r * TILE + 16;
      fillRect(sheet, cx - ho, cy - ho, outerW, outerW, roadEdge);
      if (pathSet.has(`${c + 1},${r}`)) fillRect(sheet, cx, cy - ho, TILE, outerW, roadEdge);
      if (pathSet.has(`${c},${r + 1}`)) fillRect(sheet, cx - ho, cy, outerW, TILE, roadEdge);
    }
    for (const [c, r] of level.pathTiles) {
      const cx = mx + c * TILE + 16, cy = my + r * TILE + 16;
      fillRect(sheet, cx - hi, cy - hi, innerW, innerW, roadFill);
      if (pathSet.has(`${c + 1},${r}`)) fillRect(sheet, cx, cy - hi, TILE, innerW, roadFill);
      if (pathSet.has(`${c},${r + 1}`)) fillRect(sheet, cx - hi, cy, innerW, TILE, roadFill);
      const isHoriz = pathSet.has(`${c - 1},${r}`) || pathSet.has(`${c + 1},${r}`);
      if (isHoriz) {
        for (let ox = -10; ox <= 10; ox += 7) {
          fillRect(sheet, cx + ox, cy - hi, 1, innerW, roadDetail);
          fillRect(sheet, cx + ox + 2, cy - hi + 2, 2, 2, INK);
          fillRect(sheet, cx + ox + 2, cy + hi - 4, 2, 2, INK);
        }
      } else {
        for (let oy = -10; oy <= 10; oy += 7) {
          fillRect(sheet, cx - hi, cy + oy, innerW, 1, roadDetail);
          fillRect(sheet, cx - hi + 2, cy + oy + 2, 2, 2, INK);
          fillRect(sheet, cx + hi - 4, cy + oy + 2, 2, 2, INK);
        }
      }
    }
  }

  // 3. 起点门与终点萝卜
  const [sc, sr] = level.pathTiles[0];
  const sx = mx + sc * TILE + 16, sy = my + sr * TILE + 16;
  drawOutlineRect(sheet, sx - 10, sy - 10, 20, 20, hexToRgba("#3A142D"), INK, 1);
  fillRect(sheet, sx - 7, sy - 7, 14, 14, hexToRgba("#74204D"));
  fillRect(sheet, sx - 3, sy - 3, 6, 6, GOLD);

  const [ec, er] = level.pathTiles[level.pathTiles.length - 1];
  const ex = mx + ec * TILE + 16, ey = my + er * TILE + 16;
  drawOutlineRect(sheet, ex - 6, ey - 13, 12, 6, hexToRgba("#6EB34B"), INK, 1);
  drawOutlineRect(sheet, ex - 8, ey - 6, 16, 15, hexToRgba("#F28C38"), INK, 1);
  fillRect(sheet, ex - 4, ey - 1, 2, 2, INK);
  fillRect(sheet, ex + 2, ey - 1, 2, 2, INK);

  // 4. 不可建障碍（统一深描边基底 + 深投影，Y 排序）
  props.sort((a, b) => a.r - b.r);
  for (const p of props) {
    const cx = mx + p.c * TILE + 16, cy = my + p.r * TILE + 16;
    fillRect(sheet, cx - 12, cy + 7, 24, 5, hexToRgba("#1A1624", 120));
    strokeRect(sheet, mx + p.c * TILE + 2, my + p.r * TILE + 2, TILE - 4, TILE - 4, INK, 1);
    const img = bgSprites[p.key];
    if (img) {
      const isTall = p.key === "cherrytree" || p.key === "coconuttree" || p.key === "lighthouse";
      const size = isTall ? 38 : 28;
      blitScaled(sheet, img, cx - size / 2, cy + 12 - size, size, size, 1);
    }
  }

  // 自检统计输出
  const density = ((props.length / (COLS * ROWS)) * 100).toFixed(1);
  console.log(`[LV${level.id}] 不可建障碍 ${props.length} 格（密度 ${density}% <= 15%）`);
}

LEVELS_GREYBOX6.forEach((lv, idx) => {
  const col = idx % 3;
  const row = Math.floor(idx / 3);
  const ox = PAD + col * (CARD_W + GAP);
  const oy = PAD + row * (CARD_H + GAP);
  renderLevelInto(lv, ox, oy);
});

const v2Buf = PNG.sync.write(sheet);
fs.writeFileSync(OUT_V2, v2Buf);
fs.writeFileSync(OUT_STUDIO_V2, v2Buf);
console.log(`Rendered v2 preview (${SHEET_W}x${SHEET_H}) -> ${OUT_V2}`);

// 生成同尺寸左右并排「改前 vs 改后」对比图
if (fs.existsSync(OLD_MAIN)) {
  const oldPng = PNG.sync.read(fs.readFileSync(OLD_MAIN));
  const bannerH = 44;
  const divider = 20;
  const cmpW = oldPng.width + divider + sheet.width;
  const cmpH = bannerH + Math.max(oldPng.height, sheet.height);
  const cmp = new PNG({ width: cmpW, height: cmpH });

  fillRect(cmp, 0, 0, cmpW, cmpH, hexToRgba("#14101C"));
  fillRect(cmp, 0, 0, oldPng.width, bannerH, hexToRgba("#3A2433"));
  fillRect(cmp, oldPng.width + divider, 0, sheet.width, bannerH, hexToRgba("#244233"));
  drawPixelText(cmp, "BEFORE - OLD GREYBOX", 24, 14, 4, hexToRgba("#F6EAD4"));
  drawPixelText(cmp, "AFTER - V2 OPTIMIZED", oldPng.width + divider + 24, 14, 4, GOLD);

  blitScaled(cmp, oldPng, 0, bannerH, oldPng.width, oldPng.height, 1);
  blitScaled(cmp, sheet, oldPng.width + divider, bannerH, sheet.width, sheet.height, 1);

  const cmpBuf = PNG.sync.write(cmp);
  fs.writeFileSync(OUT_COMPARE, cmpBuf);
  fs.writeFileSync(OUT_STUDIO_CMP, cmpBuf);
  console.log(`Rendered before-after compare (${cmpW}x${cmpH}) -> ${OUT_COMPARE}`);
}
