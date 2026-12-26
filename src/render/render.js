/**
 * 10x16 竖屏像素风棋盘渲染器（imageSmoothingEnabled = false 最近邻整数倍清晰渲染）
 * 优先使用 Pixgen 自绘精灵图，其余实体采用统一 32 色板像素方块风绘制，按 Y 轴排序。
 */
import { TOWERS } from "../data/towers.js";
import { ENEMIES } from "../data/enemies.js";
import { SEASON_THEMES, TILE, COLS, ROWS } from "../data/levels/greybox6.js";

const SPRITE_FILES = {
  arrow: "assets/sprites/tower_arrow_lv1.png",
  cannon: "assets/sprites/tower_cannon_lv1.png",
  ice: "assets/sprites/tower_ice_lv1.png",
  tesla: "assets/sprites/tower_tesla_lv1.png",
  arrowBase: "assets/sprites/tower_arrow_base.png",
  arrowHead8: "assets/sprites/tower_arrow_head_8dir.png",
  cannonBase: "assets/sprites/tower_cannon_base.png",
  cannonHead8: "assets/sprites/tower_cannon_head_8dir.png",
  iceBase: "assets/sprites/tower_ice_base.png",
  iceHead8: "assets/sprites/tower_ice_head_8dir.png",
  slime: "assets/sprites/enemy_slime.png",
  boss_crab_king: "assets/sprites/enemy_boss_crab_king.png",
  // Pixel Grove CC0 1.0 背景装饰层
  bg_cherrytree: "assets/bg/cherrytree.png",
  bg_bush: "assets/bg/bush.png",
  bg_grass: "assets/bg/grass.png",
  bg_rock: "assets/bg/rock.png",
  bg_fence: "assets/bg/fence.png",
  bg_tulip: "assets/bg/tulip.png",
  bg_sunflower: "assets/bg/sunflower.png",
  bg_beehive: "assets/bg/beehive.png",
  bg_mushroom: "assets/bg/mushroom.png",
  bg_coconuttree: "assets/bg/coconuttree.png",
  bg_lighthouse: "assets/bg/lighthouse.png",
  bg_seashell: "assets/bg/seashell.png",
  // 第三单 Pixgen 自制 32px 补齐装饰
  bg_beach_parasol: "assets/bg/pixgen/beach_parasol.png",
  bg_starfish: "assets/bg/pixgen/starfish.png",
  bg_wood_bridge: "assets/bg/pixgen/wood_bridge.png",
  bg_spring_lantern: "assets/bg/pixgen/spring_lantern.png",
  // 秋 / 冬 CC0 1.0 背景装饰
  bg_maple: "assets/bg/maple.png",
  bg_campfire: "assets/bg/campfire.png",
  bg_pinetree: "assets/bg/pinetree.png",
  bg_firtree: "assets/bg/firtree.png",
  bg_icicle: "assets/bg/icicle.png",
  bg_snowbridge: "assets/bg/snowbridge.png",
  // 31-40 关新增四主题（山地 / 沼泽 / 岩浆 / 深海）CC0 + Pixgen 实图
  bg_mtn_cliff_rock: "assets/themes40/pixgen/mtn_cliff_rock.png",
  bg_mtn_stone_lantern: "assets/themes40/pixgen/mtn_stone_lantern.png",
  bg_mtn_banner: "assets/themes40/pixgen/mtn_banner.png",
  bg_swamp_poison_pool: "assets/themes40/pixgen/swamp_poison_pool.png",
  bg_swamp_poison_shroom: "assets/themes40/pixgen/swamp_poison_shroom.png",
  bg_swamp_reed: "assets/themes40/pixgen/swamp_reed.png",
  bg_swamp_deadtree: "assets/themes40/cc0/swamp_1612_deadtree.png",
  bg_swamp_lotus: "assets/themes40/cc0/swamp_0068_lotus.png",
  bg_lava_river_tile: "assets/themes40/pixgen/lava_river_tile.png",
  bg_lava_obsidian_pillar: "assets/themes40/pixgen/lava_obsidian_pillar.png",
  bg_lava_fire_crystal: "assets/themes40/pixgen/lava_fire_crystal.png",
  bg_lava_volcano: "assets/themes40/cc0/lava_0117_volcano.png",
  bg_sea_coral_reef: "assets/themes40/pixgen/sea_coral_reef.png",
  bg_sea_shipwreck: "assets/themes40/pixgen/sea_shipwreck.png",
  bg_sea_pearl_clam: "assets/themes40/pixgen/sea_pearl_clam.png",
  bg_sea_coral: "assets/themes40/cc0/deepsea_0247_coral.png",
  bg_sea_seaweed: "assets/themes40/cc0/deepsea_1819_seaweed.png",
  bg_sea_chest: "assets/themes40/cc0/deepsea_0837_treasurechest.png",
};

export function loadPixelSprites() {
  const map = {};
  if (typeof Image === "undefined") return map;
  for (const [key, src] of Object.entries(SPRITE_FILES)) {
    const img = new Image();
    img.src = src;
    map[key] = img;
  }
  return map;
}

function drawPixelRect(ctx, x, y, w, h, fill, outline = null) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  if (outline) {
    ctx.fillStyle = outline;
    ctx.fillRect(rx - 2, ry - 2, rw + 4, rh + 4);
  }
  ctx.fillStyle = fill;
  ctx.fillRect(rx, ry, rw, rh);
}

/**
 * 绘制像素风小鱼（支持 left/right/up/down 四个朝向 + 水下暗影 + 尾鳍摆动 + 气泡）
 */
function drawPixelFish(ctx, x, y, dir, bodyColor, stripeColor, time, phase) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const wag = Math.sin(time * 6 + phase) > 0 ? 1 : -1;

  ctx.save();
  ctx.translate(rx, ry);
  if (dir === "left") ctx.scale(-1, 1);
  else if (dir === "up") ctx.rotate(-Math.PI / 2);
  else if (dir === "down") ctx.rotate(Math.PI / 2);

  // 水下微弱投影
  ctx.fillStyle = "rgba(10, 32, 58, 0.35)";
  ctx.fillRect(-7, 5, 14, 3);

  // 鱼尾（随时间摆动）
  ctx.fillStyle = stripeColor;
  ctx.fillRect(-11, -3 + wag, 4, 6);
  ctx.fillRect(-13, -4 + wag, 2, 2);
  ctx.fillRect(-13, 2 + wag, 2, 2);

  // 鱼身
  ctx.fillStyle = bodyColor;
  ctx.fillRect(-7, -4, 14, 8);
  ctx.fillRect(7, -2, 3, 4);

  // 背鳍与条纹
  ctx.fillStyle = stripeColor;
  ctx.fillRect(-3, -6, 6, 2);
  ctx.fillRect(-2, -3, 3, 6);

  // 像素眼睛
  ctx.fillStyle = "#1A1624";
  ctx.fillRect(4, -2, 2, 2);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(5, -2, 1, 1);

  ctx.restore();

  // 偶尔冒出的像素小气泡
  const bubbleCycle = (time * 0.7 + phase) % 3.2;
  if (bubbleCycle < 1.2) {
    const by = Math.round(ry - 8 - bubbleCycle * 14);
    const bx = Math.round(rx + Math.sin(bubbleCycle * 5 + phase) * 3);
    ctx.fillStyle = "rgba(232, 251, 255, 0.72)";
    ctx.fillRect(bx, by, 3, 3);
  }
}

/**
 * 夏季海域生物装饰层：海底贝壳/海星/珊瑚/海草 + 缓慢左右/上下游动的小鱼（纯视觉层）
 */
function drawSummerMarineLife(ctx, state, sprites) {
  const side = state.level.oceanSide;
  if (!side) return;
  const W = COLS * TILE;
  const t = state.time || 0;
  const lid = state.levelId || 9;
  const seaMinX = side === "right" ? W - 88 : 18;
  const seaMaxX = side === "right" ? W - 20 : 86;
  const seaMidX = (seaMinX + seaMaxX) / 2;

  // 1. 海底静态生物（贝壳、海星、珊瑚、海草），按关卡号确定性分布于安全水域内
  const staticItems = [
    { key: "seashell", x: seaMinX + 10 + ((lid * 11) % 24), y: 150 + ((lid * 29) % 70) },
    { key: "starfish", x: seaMaxX - 28 - ((lid * 7) % 20), y: 340 + ((lid * 31) % 80) },
    { key: "sea_seaweed", x: seaMinX + 8 + ((lid * 13) % 26), y: 540 + ((lid * 23) % 90) },
    { key: "sea_coral", x: seaMaxX - 30 - ((lid * 17) % 18), y: 740 + ((lid * 19) % 80) },
    { key: "seashell", x: seaMinX + 16 + ((lid * 5) % 22), y: 865 + ((lid * 13) % 35) },
  ];

  ctx.save();
  ctx.globalAlpha = 0.84;
  for (const item of staticItems) {
    const img = sprites[`bg_${item.key}`];
    if (img && img.complete && img.naturalWidth > 0) {
      // 水下轻柔暗影
      ctx.fillStyle = "rgba(10, 32, 58, 0.30)";
      ctx.fillRect(Math.round(item.x + 3), Math.round(item.y + 20), 22, 6);
      ctx.drawImage(img, Math.round(item.x), Math.round(item.y), 28, 28);
    }
  }
  ctx.restore();

  // 2. 缓慢移动的像素小鱼（1 条顶部左右巡游 + 1 条侧海左右巡游 + 2 条侧海上下巡游）
  const topPhase = lid * 1.1;
  const topProgress = Math.sin(t * 0.22 + topPhase);
  const topDir = Math.cos(t * 0.22 + topPhase) >= 0 ? "right" : "left";
  const topX = W / 2 + topProgress * 210;
  const topY = 18 + Math.sin(t * 0.9 + topPhase) * 3;
  drawPixelFish(ctx, topX, topY, topDir, "#FF8A4C", "#FFE074", t, topPhase);

  // 侧边海左右缓慢游动小鱼
  const sideHPhase = lid * 1.7 + 0.8;
  const sideHProg = Math.sin(t * 0.35 + sideHPhase);
  const sideHDir = Math.cos(t * 0.35 + sideHPhase) >= 0 ? "right" : "left";
  const sideHX = seaMidX + sideHProg * 20;
  const sideHY = 460 + ((lid * 37) % 90) + Math.sin(t * 1.1 + sideHPhase) * 6;
  drawPixelFish(ctx, sideHX, sideHY, sideHDir, "#FFD154", "#FFF4B8", t, sideHPhase);

  // 侧边海上下缓慢游动小鱼 #1（偏上海域）
  const v1Phase = lid * 0.9 + 2.1;
  const v1Prog = Math.sin(t * 0.25 + v1Phase);
  const v1Dir = Math.cos(t * 0.25 + v1Phase) >= 0 ? "down" : "up";
  const v1X = seaMidX + (side === "right" ? 8 : -8) + Math.sin(t * 0.8 + v1Phase) * 6;
  const v1Y = 260 + v1Prog * 110;
  drawPixelFish(ctx, v1X, v1Y, v1Dir, "#7CF0E6", "#E8FBFF", t, v1Phase);

  // 侧边海上下缓慢游动小鱼 #2（偏下海域）
  const v2Phase = lid * 1.3 + 4.2;
  const v2Prog = Math.sin(t * 0.2 + v2Phase);
  const v2Dir = Math.cos(t * 0.2 + v2Phase) >= 0 ? "down" : "up";
  const v2X = seaMidX + (side === "right" ? -6 : 6) + Math.sin(t * 0.7 + v2Phase) * 6;
  const v2Y = 710 + v2Prog * 120;
  drawPixelFish(ctx, v2X, v2Y, v2Dir, "#FF758F", "#FFD6DF", t, v2Phase);
}

/**
 * 夏季海滩：统一距离场像素阶梯海湾（>=2 列宽 120px+ 整片海 + 自然起伏白浪花线 + 海洋生物）
 */
function drawSummerOcean(ctx, state, theme, sprites) {
  const side = state.level.oceanSide;
  if (!side || theme.id !== "summer") return;
  const W = COLS * TILE;
  const H = ROWS * TILE;
  const waveFrame = Math.floor(state.time * 2.5) % 2;
  const step = 6;

  for (let y = 0; y < H; y += step) {
    const cy = y + step / 2;
    const undSide = Math.sin(cy * 0.012 + 0.5) * 16 + Math.cos(cy * 0.032) * 7;
    for (let x = 0; x < W; x += step) {
      const cx = x + step / 2;
      // 仅在顶边或 >=2 列海域附近计算
      if (cy > 80 && ((side === "right" && cx < W - 160) || (side === "left" && cx > 160))) continue;

      const topBound = 46 + Math.sin(cx * 0.015) * 9 + Math.sin(cx * 0.04 + 0.8) * 4;
      const dTop = topBound - cy;

      let dSide = -999;
      if (side === "right") {
        // 至少 2 列宽（120px 左右自然起伏）
        const rightBound = W - (124 + undSide);
        dSide = cx - rightBound;
      } else if (side === "left") {
        const leftBound = 124 + undSide;
        dSide = leftBound - cx;
      }

      const depth = Math.max(dTop, dSide);
      if (depth <= 0) continue;

      if (depth <= 6) {
        const phase = (Math.floor((x + y) / step) + waveFrame) % 3;
        ctx.fillStyle = phase !== 0 ? theme.oceanFoam : theme.oceanShallow;
      } else if (depth <= 34) {
        ctx.fillStyle = theme.oceanShallow;
      } else {
        ctx.fillStyle = theme.oceanDeep;
      }
      ctx.fillRect(x, y, step, step);
    }
  }

  // 海底贝壳/海星/珊瑚与缓慢巡游小鱼
  drawSummerMarineLife(ctx, state, sprites);
}

/**
 * 绘制道路（春夏统一采用最开始的经典独立深墨边框像素砖路 + 碎石点 + 清爽蓝水白波纹春溪）
 */
function drawPath(ctx, state, theme) {
  const { pathCache } = state;
  const pts = pathCache.pts;
  const outerW = Math.round(TILE * 0.9);
  const innerW = Math.round(TILE * 0.78);
  const halfOuter = Math.round(outerW / 2);
  const halfInner = Math.round(innerW / 2);

  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    ctx.fillStyle = "#1A1624";
    ctx.fillRect(Math.round(p.x - halfOuter - 2), Math.round(p.y - halfOuter - 2), outerW + 4, outerW + 4);
  }
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    ctx.fillStyle = theme.roadEdge;
    ctx.fillRect(Math.round(p.x - halfOuter), Math.round(p.y - halfOuter), outerW, outerW);
  }
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (p.isCreek) {
      ctx.fillStyle = theme.creekFill;
      ctx.fillRect(Math.round(p.x - halfInner), Math.round(p.y - halfInner), innerW, innerW);
      const waveOff = Math.floor(state.time * 8) % 10;
      ctx.fillStyle = theme.creekHighlight;
      ctx.fillRect(Math.round(p.x - 16 + waveOff), Math.round(p.y - 10), 12, 4);
      ctx.fillRect(Math.round(p.x - 4 - waveOff / 2), Math.round(p.y + 8), 14, 4);
    } else {
      ctx.fillStyle = theme.roadFill;
      ctx.fillRect(Math.round(p.x - halfInner), Math.round(p.y - halfInner), innerW, innerW);
      const seed = (p.c * 17 + p.r * 31) % 7;
      ctx.fillStyle = theme.roadEdge;
      ctx.fillRect(Math.round(p.x - 14 + seed * 3), Math.round(p.y - 8 + (seed % 3) * 6), 4, 4);
      ctx.fillRect(Math.round(p.x + 10 - seed * 2), Math.round(p.y + 10 - (seed % 2) * 5), 3, 3);
    }
  }

  // 起点刷怪传送石门（像素风）
  const start = pts[0];
  drawPixelRect(ctx, start.x - 20, start.y - 20, 40, 40, "#3A142D", "#1A1624");
  drawPixelRect(ctx, start.x - 14, start.y - 14, 28, 28, "#74204D");
  drawPixelRect(ctx, start.x - 6, start.y - 6, 12, 12, "#FFF05A");

  // 终点守卫大萝卜（像素风）
  const end = pts[pts.length - 1];
  drawPixelRect(ctx, end.x - 10, end.y - 24, 20, 10, "#6EB34B", "#1A1624");
  drawPixelRect(ctx, end.x - 4, end.y - 28, 8, 6, "#98D463");
  drawPixelRect(ctx, end.x - 14, end.y - 12, 28, 28, "#F28C38", "#1A1624");
  drawPixelRect(ctx, end.x - 10, end.y - 8, 8, 12, "#FFE074");
  ctx.fillStyle = "#1A1624";
  ctx.fillRect(Math.round(end.x - 7), Math.round(end.y - 2), 4, 4);
  ctx.fillRect(Math.round(end.x + 3), Math.round(end.y - 2), 4, 4);
}

/**
 * 可建层极淡底纹（严格遵守三层分区：无高对比装饰，绝不与不可建障碍混淆）
 */
function drawGroundAccent(ctx, c, r, levelId, season) {
  const hash = ((c * 73 + r * 151 + levelId * 37) >>> 0) % 19;
  if (hash > 2) return;
  const x = c * TILE + 12 + (hash * 13) % 28;
  const y = r * TILE + 12 + (hash * 17) % 28;
  ctx.fillStyle = season === "spring" ? "rgba(77, 138, 63, 0.32)" : "rgba(184, 147, 72, 0.30)";
  ctx.fillRect(x, y, 4, 4);
  ctx.fillRect(x + 6, y + 3, 3, 3);
}

/**
 * 绘制单格不可建障碍装饰（严格限制在单格 TILE×TILE 内，绝不跨格越界）
 */
function drawBlockedProp(ctx, c, r, decorKey, theme, sprites) {
  const cx = c * TILE + TILE / 2;
  const cy = r * TILE + TILE / 2;
  const img = sprites[`bg_${decorKey}`];
  const isFlatTile = decorKey === "swamp_poison_pool" || decorKey === "lava_river_tile";

  if (isFlatTile) {
    ctx.fillStyle = "#1A1624";
    ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, c * TILE + 2, r * TILE + 2, TILE - 4, TILE - 4);
    }
    return;
  }

  // 统一单格不可建障碍标识：底部深墨投影 + 单格深描边框
  ctx.fillStyle = "rgba(26, 22, 36, 0.45)";
  ctx.fillRect(Math.round(cx - 20), Math.round(cy + 14), 40, 8);
  ctx.strokeStyle = "#1A1624";
  ctx.lineWidth = 2;
  ctx.strokeRect(Math.round(c * TILE + 3), Math.round(r * TILE + 3), TILE - 6, TILE - 6);

  if (img && img.complete && img.naturalWidth > 0) {
    // 统一单格内绘制尺寸（<= TILE - 8 = 52px），严丝合缝只占 1 格
    const drawSize = TILE - 8;
    const dx = Math.round(c * TILE + 4);
    const dy = Math.round(r * TILE + 4);
    ctx.drawImage(img, dx, dy, drawSize, drawSize);
    return;
  }

  drawPixelRect(ctx, cx - 18, cy - 12, 36, 26, theme.blockedColor, "#1A1624");
}

function drawTower(ctx, tower, sprites, isSelected) {
  const spec = TOWERS[tower.type];
  const lv = spec.levels[tower.level];
  const img = sprites[tower.type];

  if (isSelected) {
    // 像素化射程圈（虚线方块感）
    ctx.save();
    ctx.strokeStyle = "#FFE074";
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(tower.x, tower.y, lv.range, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 选中格子高亮框
    drawPixelRect(ctx, tower.c * TILE + 3, tower.r * TILE + 3, TILE - 6, TILE - 6, "rgba(255, 224, 116, 0.2)");
    ctx.strokeStyle = "#FFE074";
    ctx.lineWidth = 3;
    ctx.strokeRect(tower.c * TILE + 3, tower.r * TILE + 3, TILE - 6, TILE - 6);
  }

  // 底部接触像素影
  ctx.fillStyle = "rgba(26, 22, 36, 0.35)";
  ctx.fillRect(Math.round(tower.x - 20), Math.round(tower.y + 14), 40, 8);

  const drawW = 54;
  const drawH = 81;
  const baseX = Math.round(tower.x - drawW / 2);
  const baseY = Math.round(tower.y + 22 - drawH);

  // 优先使用「固定底座 + 8 方向预绘塔头 + 反方向开火后坐」
  const baseImg = sprites[`${tower.type}Base`];
  const headImg = sprites[`${tower.type}Head8`];
  if (
    baseImg &&
    headImg &&
    baseImg.complete &&
    baseImg.naturalWidth > 0 &&
    headImg.complete &&
    headImg.naturalWidth > 0
  ) {
    // 1. 底座不动
    ctx.drawImage(baseImg, baseX, baseY, drawW, drawH);

    // 2. 将 tower.angle 量化为 8 方向索引 (0=E, 1=SE, 2=S, 3=SW, 4=W, 5=NW, 6=N, 7=NE)
    const dir = ((Math.round(tower.angle / (Math.PI / 4)) % 8) + 8) % 8;
    // 3. 沿发弹反方向产生像素后坐力
    const kick = tower.recoil * 4;
    const kickX = Math.round(-Math.cos(tower.angle) * kick);
    const kickY = Math.round(-Math.sin(tower.angle) * kick * 0.78);
    ctx.drawImage(headImg, dir * 32, 0, 32, 48, baseX + kickX, baseY + kickY, drawW, drawH);
  } else if (img && img.complete && img.naturalWidth > 0) {
    // 电塔等全向对称塔：垂直微振 + 发弹顶部电球亮闪
    const kickY = Math.round(tower.recoil * 3);
    ctx.drawImage(img, baseX, baseY + kickY, drawW, drawH);
    if (tower.type === "tesla" && tower.recoil > 0.25) {
      drawPixelRect(ctx, tower.x - 7, baseY + 6 + kickY, 14, 14, "#D7FAFF");
    }
  } else {
    const kickY = Math.round(tower.recoil * 3);
    drawPixelRect(ctx, tower.x - 18, tower.y - 22 + kickY, 36, 42, spec.color, "#1A1624");
    drawPixelRect(ctx, tower.x - 10, tower.y - 14 + kickY, 20, 12, spec.accent, "#1A1624");
  }

  // 等级像素黄铜星标（Lv1=1颗，Lv2=2颗，Lv3=3颗）
  const starCount = tower.level + 1;
  const totalW = starCount * 10 - 2;
  const startX = Math.round(tower.x - totalW / 2);
  for (let s = 0; s < starCount; s++) {
    drawPixelRect(ctx, startX + s * 10, tower.y + 16, 6, 6, "#FFE074", "#1A1624");
  }
}

function drawEnemy(ctx, enemy, sprites, time) {
  const spec = ENEMIES[enemy.type];
  const bob = Math.round(Math.sin(time * 9 + enemy.id) * 2);
  const floatY = enemy.flying ? -14 + bob : bob;

  // 地面接触影（飞行怪影子更靠下）
  ctx.fillStyle = "rgba(26, 22, 36, 0.38)";
  ctx.fillRect(
    Math.round(enemy.x - enemy.radius),
    Math.round(enemy.y + (enemy.flying ? 12 : 8)),
    enemy.radius * 2,
    6
  );

  const img = enemy.type === "slime" ? sprites.slime : enemy.type === "boss_crab_king" ? sprites.boss_crab_king : null;
  if (img && img.complete && img.naturalWidth > 0 && enemy.hitFlash <= 0) {
    const size = enemy.type === "boss_crab_king" ? 72 : 44;
    ctx.drawImage(img, Math.round(enemy.x - size / 2), Math.round(enemy.y - size / 2 - (enemy.type === "boss_crab_king" ? 8 : 4) + floatY), size, size);
  } else {
    const fill = enemy.hitFlash > 0 ? "#FFFFFF" : spec.color;
    const r = enemy.radius;
    drawPixelRect(ctx, enemy.x - r, enemy.y - r + floatY, r * 2, r * 2, fill, "#1A1624");
    // 敌方专属尖角/翅膀/甲片特征
    if (enemy.flying) {
      drawPixelRect(ctx, enemy.x - r - 8, enemy.y - 4 + floatY, 8, 8, spec.accent, "#1A1624");
      drawPixelRect(ctx, enemy.x + r, enemy.y - 4 + floatY, 8, 8, spec.accent, "#1A1624");
    } else {
      drawPixelRect(ctx, enemy.x - 4, enemy.y - r - 6 + floatY, 8, 6, spec.accent, "#1A1624");
    }
    // 凶恶黄眼
    ctx.fillStyle = "#FFF05A";
    ctx.fillRect(Math.round(enemy.x - 6), Math.round(enemy.y - 4 + floatY), 4, 4);
    ctx.fillRect(Math.round(enemy.x + 2), Math.round(enemy.y - 4 + floatY), 4, 4);
  }

  // 冰霜减速视觉外框
  if (enemy.slowTimer > 0) {
    ctx.strokeStyle = "#5DC2ED";
    ctx.lineWidth = 2;
    ctx.strokeRect(
      Math.round(enemy.x - enemy.radius - 2),
      Math.round(enemy.y - enemy.radius - 2 + floatY),
      enemy.radius * 2 + 4,
      enemy.radius * 2 + 4
    );
  }

  // 像素血条
  const barW = Math.max(28, enemy.radius * 2 + 4);
  const barX = Math.round(enemy.x - barW / 2);
  const barY = Math.round(enemy.y - enemy.radius - 14 + floatY);
  const ratio = Math.max(0, Math.min(1, enemy.hp / enemy.maxHp));
  ctx.fillStyle = "#1A1624";
  ctx.fillRect(barX - 1, barY - 1, barW + 2, 7);
  ctx.fillStyle = "#3A142D";
  ctx.fillRect(barX, barY, barW, 5);
  ctx.fillStyle = enemy.tier === "boss" ? "#F24B59" : enemy.tier === "elite" ? "#FFE074" : "#7CFFE8";
  ctx.fillRect(barX, barY, Math.round(barW * ratio), 5);
}

export function renderGame(ctx, state, uiState, sprites) {
  const width = COLS * TILE;
  const height = ROWS * TILE;
  const theme = SEASON_THEMES[state.level.season] || SEASON_THEMES.spring;

  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, width, height);

  const occupiedSet = new Set(state.towers.map((t) => `${t.c},${t.r}`));
  const blockedProps = [];
  const decorMap = state.level.decorMap || {};

  // 1. 像素棋盘草地 / 沙地底砖 + 主题特征微纹（山地苔绿/沼泽毒紫点缀）
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? theme.grassA : theme.grassB;
      ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
      ctx.strokeStyle = "rgba(26, 22, 36, 0.12)";
      ctx.lineWidth = 1;
      ctx.strokeRect(c * TILE + 0.5, r * TILE + 0.5, TILE - 1, TILE - 1);

      const ch = state.level.grid[r][c];
      if (ch === "X") {
        const defaultDecor = theme.id === "spring" ? "tulip" : "rock";
        blockedProps.push({
          c,
          r,
          y: r * TILE + TILE / 2,
          decorKey: decorMap[`${c},${r}`] || defaultDecor,
        });
      } else if (ch === "." && !occupiedSet.has(`${c},${r}`)) {
        drawGroundAccent(ctx, c, r, state.levelId, state.level.season);
        // 山地苔绿石点 / 沼泽毒紫菌斑，拉开两主题质感
        const h2 = ((c * 41 + r * 89 + state.levelId * 17) >>> 0) % 13;
        if (theme.mossAccent && h2 === 0) {
          ctx.fillStyle = theme.mossAccent;
          ctx.fillRect(c * TILE + 10, r * TILE + 40, 8, 5);
        } else if (theme.poisonAccent && h2 === 0) {
          ctx.fillStyle = theme.poisonAccent;
          ctx.fillRect(c * TILE + 12, r * TILE + 38, 6, 6);
        }
      }
    }
  }

  // 1.5 夏季整片海 + 浪花线 + 海底生物与游动小鱼
  drawSummerOcean(ctx, state, theme, sprites);

  // 2. 路径层（春关经典暖土砖与清爽春溪；夏关深棕木栈道）
  drawPath(ctx, state, theme);

  // 3. 建造悬停预览（像素框 + 射程圈）
  if (uiState.selectedType && uiState.hover) {
    const { c, r } = uiState.hover;
    const ok = uiState.canBuildHover;
    const spec = TOWERS[uiState.selectedType];
    if (spec && c >= 0 && c < COLS && r >= 0 && r < ROWS) {
      const cx = c * TILE + TILE / 2;
      const cy = r * TILE + TILE / 2;
      ctx.fillStyle = ok ? "rgba(124, 255, 232, 0.28)" : "rgba(242, 75, 89, 0.35)";
      ctx.fillRect(c * TILE + 2, r * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = ok ? "#7CFFE8" : "#F24B59";
      ctx.lineWidth = 3;
      ctx.strokeRect(c * TILE + 2, r * TILE + 2, TILE - 4, TILE - 4);
      if (ok) {
        ctx.save();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(cx, cy, spec.levels[0].range, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // 4. 场景单格障碍、塔与敌人按 Y 轴混合排序
  const drawables = [];
  for (const p of blockedProps) drawables.push({ kind: "prop", y: p.y, item: p });
  for (const t of state.towers) drawables.push({ kind: "tower", y: t.y, item: t });
  for (const e of state.enemies) drawables.push({ kind: "enemy", y: e.y + (e.flying ? 30 : 0), item: e });
  drawables.sort((a, b) => a.y - b.y);

  for (const d of drawables) {
    if (d.kind === "prop") {
      drawBlockedProp(ctx, d.item.c, d.item.r, d.item.decorKey, theme, sprites);
    } else if (d.kind === "tower") {
      drawTower(ctx, d.item, sprites, d.item.id === uiState.selectedTowerId);
    } else {
      drawEnemy(ctx, d.item, sprites, state.time);
    }
  }

  // 5. 弹道（像素方块弹）
  for (const p of state.projectiles) {
    if (p.towerType === "cannon") {
      drawPixelRect(ctx, p.x - 6, p.y - 6, 12, 12, "#2A2438", "#1A1624");
      drawPixelRect(ctx, p.x - 3, p.y - 3, 4, 4, "#FFE074");
    } else if (p.towerType === "ice") {
      drawPixelRect(ctx, p.x - 5, p.y - 5, 10, 10, "#5DC2ED", "#1A1624");
      drawPixelRect(ctx, p.x - 2, p.y - 2, 4, 4, "#D7FAFF");
    } else {
      drawPixelRect(ctx, p.x - 4, p.y - 4, 8, 8, "#FFE074", "#1A1624");
    }
  }

  // 6. 电塔连锁折线电弧
  for (const arc of state.arcs) {
    ctx.strokeStyle = "#1A1624";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(arc.x1, arc.y1);
    const mx = (arc.x1 + arc.x2) / 2 + ((Math.round(arc.x1) % 2 === 0 ? 1 : -1) * 8);
    const my = (arc.y1 + arc.y2) / 2 - 6;
    ctx.lineTo(mx, my);
    ctx.lineTo(arc.x2, arc.y2);
    ctx.stroke();

    ctx.strokeStyle = "#7CFFE8";
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // 7. 像素飘字（击杀金币）
  ctx.font = 'bold 16px "Courier New", monospace';
  ctx.textAlign = "center";
  for (const f of state.floats) {
    ctx.fillStyle = "#1A1624";
    ctx.fillText(f.text, Math.round(f.x) + 2, Math.round(f.y) + 2);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
  }
}
