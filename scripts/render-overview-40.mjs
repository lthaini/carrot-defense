/**
 * 一次性生成两张高清总览大图：
 * 1. docs/levels-preview-40.png  — 全部 40 关（8列 x 5行）八大主题全景地图总览
 * 2. docs/assets-overview-all.png — 全套像素防御塔、8方向塔头、敌怪/Boss 与八大主题装饰图鉴
 * 并同步一份到 D:\PixgenStudio\assets\
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { LEVELS_40, SEASON_THEMES, COLS, ROWS } from "../src/data/levels/greybox6.js";

const require = createRequire("file:///D:/PixgenStudio/pixgen/package.json");
const { PNG } = require("pngjs");

const ROOT = "E:/UNITY/TowerDefense";
const DOCS_DIR = `${ROOT}/docs`;
const STUDIO_DIR = "D:/PixgenStudio/assets";

// 加载全套场景装饰 PNG（与 src/render/render.js 100% 对齐）
const DECOR_FILES = {
  cherrytree: "assets/bg/cherrytree.png",
  bush: "assets/bg/bush.png",
  grass: "assets/bg/grass.png",
  rock: "assets/bg/rock.png",
  fence: "assets/bg/fence.png",
  tulip: "assets/bg/tulip.png",
  sunflower: "assets/bg/sunflower.png",
  beehive: "assets/bg/beehive.png",
  mushroom: "assets/bg/mushroom.png",
  coconuttree: "assets/bg/coconuttree.png",
  lighthouse: "assets/bg/lighthouse.png",
  seashell: "assets/bg/seashell.png",
  beach_parasol: "assets/bg/pixgen/beach_parasol.png",
  starfish: "assets/bg/pixgen/starfish.png",
  wood_bridge: "assets/bg/pixgen/wood_bridge.png",
  spring_lantern: "assets/bg/pixgen/spring_lantern.png",
  maple: "assets/bg/maple.png",
  campfire: "assets/bg/campfire.png",
  pinetree: "assets/bg/pinetree.png",
  firtree: "assets/bg/firtree.png",
  icicle: "assets/bg/icicle.png",
  snowbridge: "assets/bg/snowbridge.png",
  mtn_cliff_rock: "assets/themes40/pixgen/mtn_cliff_rock.png",
  mtn_stone_lantern: "assets/themes40/pixgen/mtn_stone_lantern.png",
  mtn_banner: "assets/themes40/pixgen/mtn_banner.png",
  swamp_poison_pool: "assets/themes40/pixgen/swamp_poison_pool.png",
  swamp_poison_shroom: "assets/themes40/pixgen/swamp_poison_shroom.png",
  swamp_reed: "assets/themes40/pixgen/swamp_reed.png",
  swamp_deadtree: "assets/themes40/cc0/swamp_1612_deadtree.png",
  swamp_lotus: "assets/themes40/cc0/swamp_0068_lotus.png",
  lava_river_tile: "assets/themes40/pixgen/lava_river_tile.png",
  lava_obsidian_pillar: "assets/themes40/pixgen/lava_obsidian_pillar.png",
  lava_fire_crystal: "assets/themes40/pixgen/lava_fire_crystal.png",
  lava_volcano: "assets/themes40/cc0/lava_0117_volcano.png",
  sea_coral_reef: "assets/themes40/pixgen/sea_coral_reef.png",
  sea_shipwreck: "assets/themes40/pixgen/sea_shipwreck.png",
  sea_pearl_clam: "assets/themes40/pixgen/sea_pearl_clam.png",
  sea_coral: "assets/themes40/cc0/deepsea_0247_coral.png",
  sea_seaweed: "assets/themes40/cc0/deepsea_1819_seaweed.png",
  sea_chest: "assets/themes40/cc0/deepsea_0837_treasurechest.png",
};

const bgSprites = {};
for (const [k, rel] of Object.entries(DECOR_FILES)) {
  const abs = path.join(ROOT, rel);
  if (fs.existsSync(abs)) bgSprites[k] = PNG.sync.read(fs.readFileSync(abs));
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
  A: ["010", "101", "111", "101", "101"], B: ["110", "101", "110", "101", "110"],
  C: ["111", "100", "100", "100", "111"], D: ["110", "101", "101", "101", "110"],
  E: ["111", "100", "110", "100", "111"], F: ["111", "100", "110", "100", "100"],
  G: ["111", "100", "101", "101", "111"], H: ["101", "101", "111", "101", "101"],
  I: ["111", "010", "010", "010", "111"], K: ["101", "110", "100", "110", "101"],
  L: ["100", "100", "100", "100", "111"], M: ["101", "111", "111", "101", "101"],
  N: ["111", "101", "101", "101", "101"], O: ["111", "101", "101", "101", "111"],
  P: ["111", "101", "111", "100", "100"], R: ["110", "101", "110", "101", "101"],
  S: ["111", "100", "111", "001", "111"], T: ["111", "010", "010", "010", "010"],
  U: ["101", "101", "101", "101", "111"], V: ["101", "101", "101", "101", "010"],
  W: ["101", "101", "111", "111", "101"], X: ["101", "101", "010", "101", "101"],
  Y: ["101", "101", "010", "010", "010"], Z: ["111", "001", "010", "100", "111"],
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

const INK = hexToRgba("#1A1624");
const GOLD = hexToRgba("#FFE074");
const RED = hexToRgba("#F24B59");
const BOSS_IDS = new Set([10, 20, 30, 40]);

const SHORT_SEASON = {
  spring: "SPR", summer: "SUM", autumn: "AUT", winter: "WIN",
  mountain: "MTN", swamp: "SWP", lava: "LAV", deepsea: "SEA",
};

// ==================== 1. 生成全部 40 关 8x5 全景总览图 ====================
function renderAll40Levels() {
  const TILE = 16;
  const MAP_W = COLS * TILE; // 160
  const MAP_H = ROWS * TILE; // 256
  const HEAD_H = 22;
  const CARD_W = MAP_W + 4;
  const CARD_H = HEAD_H + MAP_H + 4;
  const PAD = 20;
  const GAP = 12;
  const TOP_BANNER = 44;

  const W = PAD * 2 + CARD_W * 8 + GAP * 7;
  const H = TOP_BANNER + PAD * 2 + CARD_H * 5 + GAP * 4;
  const sheet = new PNG({ width: W, height: H });
  fillRect(sheet, 0, 0, W, H, hexToRgba("#14101C"));
  fillRect(sheet, 0, 0, W, TOP_BANNER, hexToRgba("#2B2233"));
  fillRect(sheet, 0, TOP_BANNER - 3, W, 3, INK);
  drawText(sheet, "PIXEL TOWER DEFENSE - ALL 40 LEVELS OVERVIEW - 8 THEMES - 4 BOSSES", 22, 14, 3, GOLD);

  LEVELS_40.forEach((level, idx) => {
    const col = idx % 8;
    const row = Math.floor(idx / 8);
    const ox = PAD + col * (CARD_W + GAP);
    const oy = TOP_BANNER + PAD + row * (CARD_H + GAP);
    const theme = SEASON_THEMES[level.season] || SEASON_THEMES.spring;
    const isBoss = BOSS_IDS.has(level.id);

    fillRect(sheet, ox, oy, CARD_W, CARD_H, isBoss ? RED : INK);
    fillRect(sheet, ox + 2, oy + 2, MAP_W, HEAD_H, isBoss ? hexToRgba("#6E1B2B") : hexToRgba("#3B2B45"));
    const tag = isBoss ? `L${level.id} BOSS` : `L${level.id} ${SHORT_SEASON[level.season]} ${level.waves.length}W`;
    drawText(sheet, tag, ox + 8, oy + 8, 2, isBoss ? GOLD : hexToRgba("#F6EAD4"));

    const mx = ox + 2, my = oy + 2 + HEAD_H;
    const grassA = hexToRgba(theme.grassA), grassB = hexToRgba(theme.grassB);
    const roadEdge = hexToRgba(theme.roadEdge), roadFill = hexToRgba(theme.roadFill);
    const creekFill = hexToRgba(theme.creekFill), creekHi = hexToRgba(theme.creekHighlight);

    const props = [];
    const decorMap = level.decorMap || {};
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        fillRect(sheet, mx + c * TILE, my + r * TILE, TILE, TILE, (r + c) % 2 === 0 ? grassA : grassB);
        if (level.grid[r][c] === "X") props.push({ c, r, key: decorMap[`${c},${r}`] || "rock" });
      }
    }

    // 夏季 >=2 列宽无缝起伏海湾
    if (level.season === "summer" && level.oceanSide) {
      const deep = hexToRgba(theme.oceanDeep), shallow = hexToRgba(theme.oceanShallow), foam = hexToRgba(theme.oceanFoam);
      const step = 2;
      for (let y = 0; y < MAP_H; y += step) {
        const cy = y + 1;
        const und = Math.sin(cy * 0.045 + 0.5) * 4.5 + Math.cos(cy * 0.12) * 2;
        for (let x = 0; x < MAP_W; x += step) {
          const cx = x + 1;
          if (cy > 22 && ((level.oceanSide === "right" && cx < MAP_W - 44) || (level.oceanSide === "left" && cx > 44))) continue;
          const dTop = (12 + Math.sin(cx * 0.05) * 2.5) - cy;
          let dSide = -999;
          if (level.oceanSide === "right") dSide = cx - (MAP_W - (33 + und));
          else if (level.oceanSide === "left") dSide = (33 + und) - cx;
          const depth = Math.max(dTop, dSide);
          if (depth <= 0) continue;
          if (depth <= 2) fillRect(sheet, mx + x, my + y, step, step, foam);
          else if (depth <= 9) fillRect(sheet, mx + x, my + y, step, step, shallow);
          else fillRect(sheet, mx + x, my + y, step, step, deep);
        }
      }

      // 同步绘制海域海底生物（贝壳/海星/海草）与像素小鱼点缀
      const sMinX = level.oceanSide === "right" ? MAP_W - 24 : 5;
      const marinePts = [
        { key: "seashell", x: sMinX + 2, y: 42 + ((level.id * 7) % 18) },
        { key: "starfish", x: sMinX + 8, y: 102 + ((level.id * 9) % 20) },
        { key: "sea_seaweed", x: sMinX + 3, y: 168 + ((level.id * 11) % 22) },
      ];
      for (const mp of marinePts) {
        const mImg = bgSprites[mp.key];
        if (mImg) blitScaled(sheet, mImg, mx + mp.x, my + mp.y, 10, 10, 1);
      }
      // 像素小鱼（顶部水平鱼 + 侧边深海竖向鱼）
      fillRect(sheet, mx + 72 + ((level.id * 13) % 30), my + 4, 6, 3, hexToRgba("#FF8A4C"));
      fillRect(sheet, mx + sMinX + 7, my + 74, 3, 6, hexToRgba("#7CF0E6"));
      fillRect(sheet, mx + sMinX + 5, my + 206, 3, 6, hexToRgba("#FFD154"));
    }

    // 路径砖
    for (const [c, r] of level.pathTiles) {
      const x = mx + c * TILE, y = my + r * TILE;
      fillRect(sheet, x, y, TILE, TILE, INK);
      fillRect(sheet, x + 1, y + 1, TILE - 2, TILE - 2, roadEdge);
      if (level.grid[r][c] === "C") {
        fillRect(sheet, x + 2, y + 2, TILE - 4, TILE - 4, creekFill);
        fillRect(sheet, x + 4, y + 5, 5, 2, creekHi);
      } else {
        fillRect(sheet, x + 2, y + 2, TILE - 4, TILE - 4, roadFill);
      }
    }

    // 起点与终点萝卜
    const [sc, sr] = level.pathTiles[0];
    fillRect(sheet, mx + sc * TILE + 3, my + sr * TILE + 3, 10, 10, hexToRgba("#74204D"));
    fillRect(sheet, mx + sc * TILE + 6, my + sr * TILE + 6, 4, 4, GOLD);
    const [ec, er] = level.pathTiles[level.pathTiles.length - 1];
    fillRect(sheet, mx + ec * TILE + 5, my + er * TILE + 2, 6, 3, hexToRgba("#6EB34B"));
    fillRect(sheet, mx + ec * TILE + 3, my + er * TILE + 5, 10, 9, hexToRgba("#F28C38"));

    // 单格障碍装饰（所有装饰品统一占 1 格）
    props.sort((a, b) => a.r - b.r);
    for (const p of props) {
      const tx = mx + p.c * TILE, ty = my + p.r * TILE;
      strokeRect(sheet, tx + 1, ty + 1, TILE - 2, TILE - 2, INK, 1);
      const img = bgSprites[p.key];
      if (img) blitScaled(sheet, img, tx + 1, ty + 1, TILE - 2, TILE - 2, 1);
    }
  });

  const buf = PNG.sync.write(sheet);
  fs.writeFileSync(path.join(DOCS_DIR, "levels-preview-40.png"), buf);
  fs.writeFileSync(path.join(STUDIO_DIR, "levels-preview-40.png"), buf);
  console.log(`Rendered 40-level overview (${W}x${H}) -> docs/levels-preview-40.png`);
}

// ==================== 2. 生成全套像素图案与装饰总览图 ====================
function renderAllAssetsOverview() {
  const spritesList = [
    ["ARROW", "assets/sprites/tower_arrow_lv1.png"],
    ["CANNON", "assets/sprites/tower_cannon_lv1.png"],
    ["ICE", "assets/sprites/tower_ice_lv1.png"],
    ["TESLA", "assets/sprites/tower_tesla_lv1.png"],
    ["SLIME", "assets/sprites/enemy_slime.png"],
    ["CRAB BOSS", "assets/sprites/enemy_boss_crab_king.png"],
  ];
  const decorKeys = Object.keys(bgSprites);

  const COLS_GRID = 10;
  const CELL = 88;
  const PAD = 24;
  const GAP = 10;
  const topSectionH = 180;
  const decorRows = Math.ceil(decorKeys.length / COLS_GRID);
  const W = PAD * 2 + COLS_GRID * CELL + (COLS_GRID - 1) * GAP;
  const H = PAD * 2 + topSectionH + 40 + decorRows * (CELL + GAP);

  const img = new PNG({ width: W, height: H });
  fillRect(img, 0, 0, W, H, hexToRgba("#1A1624"));

  // 顶部标题与核心精灵区
  drawText(img, "CORE TOWERS - ENEMIES - 8-DIR TURRETS", PAD, PAD, 3, GOLD);
  spritesList.forEach(([label, rel], i) => {
    const x = PAD + i * (CELL + 24);
    const y = PAD + 28;
    fillRect(img, x, y, CELL + 14, CELL + 34, hexToRgba("#2B2233"));
    strokeRect(img, x, y, CELL + 14, CELL + 34, hexToRgba("#6B3E26"), 2);
    const spr = PNG.sync.read(fs.readFileSync(path.join(ROOT, rel)));
    const scale = spr.height > 40 ? 1.6 : 2;
    const dw = Math.round(spr.width * scale);
    const dh = Math.round(spr.height * scale);
    blitScaled(img, spr, x + Math.floor((CELL + 14 - dw) / 2), y + Math.floor((CELL + 10 - dh) / 2), dw, dh, 1);
    drawText(img, label, x + 8, y + CELL + 14, 2, hexToRgba("#F6EAD4"));
  });

  // 装饰图鉴区（全部 40 个四季 + 终局四主题装饰图案）
  const dy0 = PAD + topSectionH + 14;
  drawText(img, "ALL 8 THEMES SCENE DECORATIONS - CC0 AND PIXGEN", PAD, dy0, 3, hexToRgba("#7CFFE8"));

  decorKeys.forEach((key, idx) => {
    const col = idx % COLS_GRID;
    const row = Math.floor(idx / COLS_GRID);
    const x = PAD + col * (CELL + GAP);
    const y = dy0 + 28 + row * (CELL + GAP);
    fillRect(img, x, y, CELL, CELL, hexToRgba("#2B2233"));
    strokeRect(img, x, y, CELL, CELL, hexToRgba("#4B5263"), 2);
    const spr = bgSprites[key];
    blitScaled(img, spr, x + 12, y + 8, 64, 64, 1);
  });

  const buf = PNG.sync.write(img);
  fs.writeFileSync(path.join(DOCS_DIR, "assets-overview-all.png"), buf);
  fs.writeFileSync(path.join(STUDIO_DIR, "assets-overview-all.png"), buf);
  console.log(`Rendered all assets overview (${W}x${H}) -> docs/assets-overview-all.png`);
}

renderAll40Levels();
renderAllAssetsOverview();
