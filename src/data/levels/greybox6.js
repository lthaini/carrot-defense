/**
 * 完整 40 关八大主题数据表（第四单精修版）
 * 精修亮点：
 * 1. 每关至少 1 个 2x2 大地标（占 4 格，距路径 >1 格，总障碍密度 <= 15%）
 * 2. 夏关（9-16）海面扩至 >= 2 列宽自然起伏整片海，路线避让海域，沙滩与海比例自然
 * 3. 夏/秋/冬路径与地面拉开明度差（灰度下清晰可读）
 * 4. 山地（冷岩灰+云白）与沼泽（深墨绿+毒紫+亮木道）一眼区分
 * 5. 12 种多样路线形态（U形、双U、大环、折角、葫芦、螺旋、之字、S弯等）
 */
export const LEVEL_DATA_VERSION = "3.1.0";
export const COLS = 10;
export const ROWS = 16;
export const TILE = 60;
export const CREEK_SPEED_MOD = 0.8; // 春溪段减速 20%

const LANDMARK_BY_SEASON = {
  spring: "cherrytree",
  summer: "lighthouse",
  autumn: "maple",
  winter: "snowbridge",
  mountain: "mtn_stone_lantern",
  swamp: "swamp_deadtree",
  lava: "lava_volcano",
  deepsea: "sea_shipwreck",
};

function buildLevelGeometry(waypoints, { creekTiles = [], blockedTiles = [], landmarkKey = null, oceanSide = null } = {}) {
  const pathTiles = [];
  for (let i = 0; i < waypoints.length; i++) {
    const [tc, tr] = waypoints[i];
    if (i === 0) {
      pathTiles.push([tc, tr]);
      continue;
    }
    let [c, r] = pathTiles[pathTiles.length - 1];
    while (c !== tc || r !== tr) {
      if (c !== tc) c += Math.sign(tc - c);
      else if (r !== tr) r += Math.sign(tr - r);
      pathTiles.push([c, r]);
    }
  }

  const gridArr = Array.from({ length: ROWS }, () => Array(COLS).fill("."));
  const creekSet = new Set(creekTiles.map(([c, r]) => `${c},${r}`));

  for (let i = 0; i < pathTiles.length; i++) {
    const [c, r] = pathTiles[i];
    if (i === 0) gridArr[r][c] = "S";
    else if (i === pathTiles.length - 1) gridArr[r][c] = "E";
    else gridArr[r][c] = creekSet.has(`${c},${r}`) ? "C" : "P";
  }

  const isNearPath = (c, r) => {
    for (let i = 0; i < pathTiles.length; i++) {
      const [pc, pr] = pathTiles[i];
      if (Math.max(Math.abs(c - pc), Math.abs(r - pr)) <= 1) return true;
    }
    return false;
  };

  // 夏关 2 列海域边界保护：不把陆地障碍放进 2 列海里
  const isInOcean = (c, r) => {
    if (!oceanSide) return false;
    if (r === 0) return true;
    if (oceanSide === "right" && c >= 8) return true;
    if (oceanSide === "left" && c <= 1) return true;
    return false;
  };

  // 1. 优先在合法空地上自动寻找最佳 2x2 大地标位置（先严格切比雪夫>1，若无则允许对角不相邻即曼哈顿>1）
  const isOrthNearPath = (c, r) => {
    for (let i = 0; i < pathTiles.length; i++) {
      const [pc, pr] = pathTiles[i];
      if (Math.abs(c - pc) + Math.abs(r - pr) <= 1) return true;
    }
    return false;
  };
  let landmark = null;
  if (landmarkKey) {
    const tryFind = (nearCheck) => {
      let bestSpot = null;
      let bestScore = -1;
      for (let r = 0; r < ROWS - 1; r++) {
        for (let c = 0; c < COLS - 1; c++) {
          const cells = [[c, r], [c + 1, r], [c, r + 1], [c + 1, r + 1]];
          const valid = cells.every(
            ([cc, rr]) => gridArr[rr][cc] === "." && !nearCheck(cc, rr) && !isInOcean(cc, rr)
          );
          if (!valid) continue;
          const distCenter = Math.hypot(c + 0.5 - 4.5, r + 0.5 - 7.5);
          const score = 20 - distCenter;
          if (score > bestScore) {
            bestScore = score;
            bestSpot = { c, r, w: 2, h: 2, key: landmarkKey };
          }
        }
      }
      return bestSpot;
    };
    const found = tryFind(isNearPath) || tryFind(isOrthNearPath);
    if (found) {
      landmark = found;
      for (let dr = 0; dr < 2; dr++) {
        for (let dc = 0; dc < 2; dc++) {
          gridArr[found.r + dr][found.c + dc] = "X";
        }
      }
    }
  }

  // 2. 放置其余单格障碍（上限保证总 X 格 <= 18，即密度 <= 11.3% < 15%）
  let xCount = landmark ? 4 : 0;
  for (const [c, r] of blockedTiles) {
    if (xCount >= 14) break;
    if (gridArr[r] && gridArr[r][c] === "." && !isNearPath(c, r) && !isInOcean(c, r)) {
      gridArr[r][c] = "X";
      xCount++;
    }
  }

  return {
    pathTiles,
    grid: gridArr.map((row) => row.join("")),
    landmark,
    oceanSide,
  };
}

// 八大主题像素配色表（强化夏/秋/冬路径明度对比 + 山地岩灰 vs 沼泽深墨绿区分）
export const SEASON_THEMES = {
  spring: {
    id: "spring",
    name: "春 · 嫩芽草原",
    grassA: "#6EB34B",
    grassB: "#63A644",
    roadEdge: "#AD814F",
    roadFill: "#D4AA72",
    creekFill: "#4FA8D9",
    creekHighlight: "#D7FAFF",
    blockedColor: "#E07EA1",
  },
  summer: {
    id: "summer",
    name: "夏 · 沙滩椰林",
    grassA: "#E2C374", // 暖金沙滩
    grassB: "#D6B564",
    roadEdge: "#5C3518", // 加深夏路描边与路沿，灰度下拉开强明度差
    roadFill: "#9C6736",
    creekFill: "#3B97C9",
    creekHighlight: "#E8FAFF",
    oceanDeep: "#1B6396",
    oceanShallow: "#4CB3DB",
    oceanFoam: "#F4FCFF",
    blockedColor: "#5C687A",
  },
  autumn: {
    id: "autumn",
    name: "秋 · 枫林丰收",
    grassA: "#B57830", // 深暖麦褐
    grassB: "#A86D28",
    roadEdge: "#6B3A24",
    roadFill: "#F3E2C3", // 浅米石板路径，强明度对比
    creekFill: "#4FA8D9",
    creekHighlight: "#D7FAFF",
    blockedColor: "#B8472A",
  },
  winter: {
    id: "winter",
    name: "冬 · 雪原冰窟",
    grassA: "#DCEAF4", // 明亮雪白
    grassB: "#CFE2EE",
    roadEdge: "#35495E",
    roadFill: "#64809E", // 深岩蓝石径，在雪地上灰度强可读
    creekFill: "#5DC2ED",
    creekHighlight: "#FFFFFF",
    blockedColor: "#4A7299",
  },
  mountain: {
    id: "mountain",
    name: "山地 · 云端石径",
    grassA: "#7D858C", // 冷岩灰（彻底与沼泽深墨绿分开）
    grassB: "#727A82",
    mossAccent: "#6FA05A",
    roadEdge: "#4A4F54",
    roadFill: "#EFF3F5", // 明亮云白石径
    creekFill: "#9FC7E8",
    creekHighlight: "#FFFFFF",
    blockedColor: "#8A8D91",
  },
  swamp: {
    id: "swamp",
    name: "沼泽 · 雾沼毒潭",
    grassA: "#1F3629", // 压暗深墨绿（与山地冷岩灰一眼区分）
    grassB: "#192E22",
    poisonAccent: "#8E5AA8",
    roadEdge: "#4A311E",
    roadFill: "#D6A672", // 提亮暖褐木道
    creekFill: "#3A7A7A",
    creekHighlight: "#D8E86A",
    blockedColor: "#8E5AA8",
  },
  lava: {
    id: "lava",
    name: "岩浆 · 熔火地心",
    grassA: "#2B2320",
    grassB: "#251E1B",
    roadEdge: "#4A3F3A",
    roadFill: "#C4BAB2", // 亮灰石板，与焦黑地心和熔岩强对比
    creekFill: "#F07A2A",
    creekHighlight: "#FFC93C",
    blockedColor: "#E84A2A",
  },
  deepsea: {
    id: "deepsea",
    name: "深海 · 幽蓝海沟",
    grassA: "#16324F",
    grassB: "#193A5B",
    roadEdge: "#8F7E58",
    roadFill: "#EFE2B8", // 明亮海底沙径
    creekFill: "#3AA8A0",
    creekHighlight: "#F5EFE0",
    blockedColor: "#F28A8A",
  },
};

export const CHAPTERS_40 = [
  { id: "spring", title: "春 · 嫩芽草原（1–8 关）", range: [1, 8] },
  { id: "summer", title: "夏 · 沙滩椰林（9–16 关）", range: [9, 16] },
  { id: "autumn", title: "秋 · 枫林丰收（17–23 关）", range: [17, 23] },
  { id: "winter", title: "冬 · 雪原冰窟（24–30 关）", range: [24, 30] },
  { id: "mountain", title: "山地 · 云端石径（31–32 关）", range: [31, 32] },
  { id: "swamp", title: "沼泽 · 雾沼毒潭（33–34 关）", range: [33, 34] },
  { id: "lava", title: "岩浆 · 熔火地心（35–37 关）", range: [35, 37] },
  { id: "deepsea", title: "深海 · 幽蓝海沟（38–40 关）", range: [38, 40] },
];

// 12 种多样 10x16 竖屏路线模板（U形、双U、大环、折角、葫芦、螺旋、之字、S弯 + 夏关8列海滩专用路线）
const PATH_TEMPLATES = {
  doubleBend: [[1, 1], [1, 5], [8, 5], [8, 9], [1, 9], [1, 13], [5, 13], [5, 14]],
  zigzag: [[1, 1], [8, 1], [8, 5], [1, 5], [1, 9], [8, 9], [8, 13], [4, 13], [4, 14]],
  sCurve: [[2, 1], [8, 1], [8, 4], [2, 4], [2, 8], [8, 8], [8, 12], [2, 12], [2, 14], [5, 14]],
  uTurn: [[1, 1], [1, 13], [8, 13], [8, 3], [5, 3], [5, 10]], // 大 U 形折返（中间留大片 2x2 地标区）
  doubleU: [[1, 1], [1, 7], [4, 7], [4, 2], [8, 2], [8, 13], [3, 13], [3, 10]], // 双 U 形态
  bigRing: [[4, 1], [8, 1], [8, 13], [1, 13], [1, 3], [5, 3], [5, 11]], // 大环形绕中岛
  chevron: [[4, 1], [4, 4], [1, 4], [1, 9], [8, 9], [8, 13], [3, 13], [3, 14]], // 对称折角
  gourd: [[2, 1], [7, 1], [7, 6], [2, 6], [2, 13], [8, 13], [8, 9], [5, 9]], // 葫芦双区
  spiral: [[0, 1], [9, 1], [9, 14], [0, 14], [0, 4], [7, 4], [7, 11], [2, 11], [2, 6]],
  magmaSide: [[2, 1], [2, 13], [8, 13], [8, 3], [5, 3], [5, 1]],
  coralPath: [[2, 1], [7, 1], [7, 6], [2, 6], [2, 11], [7, 11], [7, 14], [4, 14]],
  // 夏关右侧 2 列整片海（c=8..9 为海，路线在 c=1..6 内畅行，留足海岸与 2x2 地标）
  summerRightA: [[1, 2], [6, 2], [6, 7], [1, 7], [1, 12], [6, 12], [6, 14], [3, 14]],
  summerRightB: [[1, 2], [1, 11], [6, 11], [6, 3], [4, 3], [4, 8]],
  // 夏关左侧 2 列整片海（c=0..1 为海，路线在 c=3..8 内畅行）
  summerLeftA: [[8, 2], [3, 2], [3, 7], [8, 7], [8, 12], [3, 12], [3, 14], [6, 14]],
  summerLeftB: [[3, 2], [8, 2], [8, 11], [3, 11], [3, 5], [6, 5], [6, 8]],
};

const THEME_DECOR_POOLS = {
  spring: ["cherrytree", "tulip", "sunflower", "spring_lantern", "bush", "rock", "fence", "beehive"],
  summer: ["coconuttree", "beach_parasol", "starfish", "seashell", "rock", "lighthouse"],
  autumn: ["maple", "campfire", "mushroom", "fence", "rock", "sunflower"],
  winter: ["firtree", "pinetree", "icicle", "snowbridge", "rock"],
  mountain: ["mtn_cliff_rock", "pinetree", "firtree", "mtn_stone_lantern", "mtn_banner", "rock"],
  swamp: ["swamp_poison_pool", "swamp_deadtree", "swamp_poison_shroom", "swamp_reed", "swamp_lotus"],
  lava: ["lava_river_tile", "lava_obsidian_pillar", "lava_fire_crystal", "lava_volcano"],
  deepsea: ["sea_coral_reef", "sea_shipwreck", "sea_pearl_clam", "sea_coral", "sea_seaweed", "sea_chest"],
};

function buildAutoGeo(templateKey, season, seed, { mirror = false, oceanSide = null, creekTiles = [], landmarkKey = null } = {}) {
  const rawWp = PATH_TEMPLATES[templateKey] || PATH_TEMPLATES.zigzag;
  const waypoints = mirror ? rawWp.map(([c, r]) => [COLS - 1 - c, r]) : rawWp;
  const lmKey = landmarkKey || LANDMARK_BY_SEASON[season] || "rock";

  // 先放 2x2 大地标，再在其余远离路径空地挑选 5~7 个单格装饰（总障碍格约 9~11 格，密度 5.6%~6.9% <= 15%）
  const first = buildLevelGeometry(waypoints, { creekTiles, landmarkKey: lmKey, oceanSide });
  const isNearPath = (c, r) => {
    for (const [pc, pr] of first.pathTiles) {
      if (Math.max(Math.abs(c - pc), Math.abs(r - pr)) <= 1) return true;
    }
    return false;
  };
  const isInOcean = (c, r) => {
    if (!oceanSide) return false;
    if (r === 0) return true;
    if (oceanSide === "right" && c >= 8) return true;
    if (oceanSide === "left" && c <= 1) return true;
    return false;
  };

  const candidates = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (first.grid[r][c] === "." && !isNearPath(c, r) && !isInOcean(c, r)) {
        candidates.push([c, r]);
      }
    }
  }

  const pool = THEME_DECOR_POOLS[season] || ["rock"];
  const picked = [];
  const decorMap = {};
  const targetSingle = Math.min(candidates.length, 5 + (seed % 3));
  const stride = Math.max(1, Math.floor(candidates.length / Math.max(1, targetSingle)));

  for (let i = 0; i < candidates.length && picked.length < targetSingle; i += stride) {
    const idx = (i + seed) % candidates.length;
    const [c, r] = candidates[idx];
    const key = `${c},${r}`;
    if (decorMap[key]) continue;
    picked.push([c, r]);
    decorMap[key] = pool[(picked.length - 1 + seed) % pool.length];
  }

  const geo = buildLevelGeometry(waypoints, { creekTiles, blockedTiles: picked, landmarkKey: lmKey, oceanSide });
  geo.decorMap = decorMap;
  return geo;
}

function buildWaves({ waveCount, flying = false, eliteType = null, eliteCount = 1, bossType = null, bonusBase = 48 }) {
  const waves = [];
  for (let w = 1; w <= waveCount; w++) {
    const isLast = w === waveCount;
    const isMid = w === Math.ceil(waveCount * 0.6);
    const bonus = Math.round(bonusBase + w * 8 + (isLast ? 55 : 0));
    const groups = [];

    if (isLast && bossType) {
      groups.push({ type: bossType, count: 1, interval: 2.0 });
      groups.push({ type: flying ? "seagull" : "beetle", count: 5, interval: 1.0, delay: 2.0 });
    } else if (isLast && eliteType) {
      groups.push({ type: eliteType, count: eliteCount, interval: 2.4 });
      groups.push({ type: flying ? "seagull" : "rabbit", count: 6, interval: 0.72, delay: 1.5 });
    } else if (isMid && eliteType) {
      groups.push({ type: eliteType, count: 1, interval: 2.0 });
      groups.push({ type: "slime", count: 6, interval: 0.8, delay: 1.4 });
    } else if (flying && w % 2 === 0) {
      groups.push({ type: "seagull", count: 5 + Math.min(7, w), interval: 0.72 });
      groups.push({ type: w % 4 === 0 ? "beetle" : "rabbit", count: 5 + Math.min(5, Math.floor(w / 2)), interval: 0.8, delay: 1.2 });
    } else if (w % 3 === 0) {
      groups.push({ type: "beetle", count: 4 + Math.min(5, Math.floor(w / 2)), interval: 1.05 });
      groups.push({ type: "slime", count: 6 + Math.min(5, Math.floor(w / 2)), interval: 0.78, delay: 1.0 });
    } else if (w % 2 === 0) {
      groups.push({ type: "rabbit", count: 7 + Math.min(6, Math.floor(w / 2)), interval: 0.65 });
      groups.push({ type: "slime", count: 5, interval: 0.82, delay: 1.0 });
    } else {
      groups.push({ type: "slime", count: 7 + Math.min(6, Math.floor(w / 2)), interval: 0.82 });
      if (w >= 4) groups.push({ type: "beetle", count: 3 + Math.min(4, Math.floor(w / 3)), interval: 1.08, delay: 1.2 });
    }
    waves.push({ groups, bonus });
  }
  return waves;
}

const BASE_4_TOWERS = ["arrow", "cannon", "ice", "tesla"];

// ===== 1–10 关（含 2x2 大地标与夏关 >=2 列整片海） =====
const FIRST_10 = [
  {
    id: 1, version: LEVEL_DATA_VERSION, season: "spring", name: "第1关 · 嫩芽小路", subtitle: "教学：建造箭塔守卫萝卜",
    hpScale: 1.0, startCoins: 240, maxLives: 20, allowedTowers: ["arrow"],
    ...buildAutoGeo("doubleBend", "spring", 1, { landmarkKey: "cherrytree" }),
    waves: [
      { groups: [{ type: "slime", count: 5, interval: 1.25 }], bonus: 25 },
      { groups: [{ type: "slime", count: 7, interval: 1.1 }], bonus: 30 },
      { groups: [{ type: "slime", count: 9, interval: 0.98 }], bonus: 35 },
      { groups: [{ type: "slime", count: 11, interval: 0.88 }], bonus: 40 },
      { groups: [{ type: "slime", count: 13, interval: 0.78 }], bonus: 55 },
    ],
  },
  {
    id: 2, version: LEVEL_DATA_VERSION, season: "spring", name: "第2关 · 樱花弯道", subtitle: "引入疾行兔 · 升级箭塔提攻速",
    hpScale: 1.06, startCoins: 260, maxLives: 20, allowedTowers: ["arrow"],
    ...buildAutoGeo("uTurn", "spring", 2, { landmarkKey: "cherrytree" }),
    waves: [
      { groups: [{ type: "slime", count: 6, interval: 1.15 }], bonus: 26 },
      { groups: [{ type: "rabbit", count: 5, interval: 0.95 }], bonus: 28 },
      { groups: [{ type: "slime", count: 8, interval: 0.95 }], bonus: 32 },
      { groups: [{ type: "rabbit", count: 7, interval: 0.85 }, { type: "slime", count: 4, interval: 1.0, delay: 1.2 }], bonus: 36 },
      { groups: [{ type: "slime", count: 9, interval: 0.85 }, { type: "rabbit", count: 6, interval: 0.8, delay: 1.0 }], bonus: 42 },
      { groups: [{ type: "rabbit", count: 10, interval: 0.72 }, { type: "slime", count: 6, interval: 0.85, delay: 1.0 }], bonus: 55 },
    ],
  },
  {
    id: 3, version: LEVEL_DATA_VERSION, season: "spring", name: "第3关 · 小溪桥头", subtitle: "解锁炮塔溅射 · 春溪减速 20%",
    hpScale: 1.12, startCoins: 280, maxLives: 20, allowedTowers: ["arrow", "cannon"],
    ...buildAutoGeo("doubleBend", "spring", 3, { creekTiles: [[4, 5], [5, 5], [6, 5]], landmarkKey: "cherrytree" }),
    waves: [
      { groups: [{ type: "slime", count: 7, interval: 1.05 }], bonus: 28 },
      { groups: [{ type: "rabbit", count: 6, interval: 0.85 }], bonus: 30 },
      { groups: [{ type: "slime", count: 10, interval: 0.82 }], bonus: 34 },
      { groups: [{ type: "rabbit", count: 8, interval: 0.75 }, { type: "slime", count: 6, interval: 0.85, delay: 1.0 }], bonus: 38 },
      { groups: [{ type: "slime", count: 12, interval: 0.72 }], bonus: 42 },
      { groups: [{ type: "rabbit", count: 10, interval: 0.68 }, { type: "slime", count: 8, interval: 0.78, delay: 1.0 }], bonus: 46 },
      { groups: [{ type: "slime", count: 14, interval: 0.65 }, { type: "rabbit", count: 8, interval: 0.68, delay: 1.0 }], bonus: 60 },
    ],
  },
  {
    id: 4, version: LEVEL_DATA_VERSION, season: "spring", name: "第4关 · 蜂箱草甸", subtitle: "炮塔溅射破甲 · 春溪减速 20%",
    hpScale: 1.19, startCoins: 300, maxLives: 20, allowedTowers: ["arrow", "cannon"],
    ...buildAutoGeo("gourd", "spring", 4, { creekTiles: [[4, 6], [5, 6]], landmarkKey: "beehive" }),
    waves: [
      { groups: [{ type: "slime", count: 7, interval: 1.05 }], bonus: 28 },
      { groups: [{ type: "rabbit", count: 7, interval: 0.82 }], bonus: 30 },
      { groups: [{ type: "slime", count: 6, interval: 0.9 }, { type: "beetle", count: 2, interval: 1.4, delay: 1.5 }], bonus: 36 },
      { groups: [{ type: "rabbit", count: 8, interval: 0.72 }, { type: "slime", count: 5, interval: 0.9, delay: 1.0 }], bonus: 40 },
      { groups: [{ type: "beetle", count: 5, interval: 1.25 }, { type: "slime", count: 6, interval: 0.85, delay: 1.2 }], bonus: 44 },
      { groups: [{ type: "rabbit", count: 10, interval: 0.68 }, { type: "beetle", count: 4, interval: 1.2, delay: 1.2 }], bonus: 48 },
      { groups: [{ type: "beetle", count: 6, interval: 1.1 }, { type: "slime", count: 8, interval: 0.75, delay: 1.0 }], bonus: 52 },
      { groups: [{ type: "beetle", count: 7, interval: 1.05 }, { type: "rabbit", count: 9, interval: 0.65, delay: 1.0 }], bonus: 65 },
    ],
  },
  {
    id: 5, version: LEVEL_DATA_VERSION, season: "spring", name: "第5关 · 风车坡", subtitle: "长弯攒金币 · 火力升级热身",
    hpScale: 1.26, startCoins: 320, maxLives: 20, allowedTowers: ["arrow", "cannon"],
    ...buildAutoGeo("doubleU", "spring", 5, { landmarkKey: "cherrytree" }),
    waves: [
      { groups: [{ type: "slime", count: 8, interval: 0.98 }], bonus: 30 },
      { groups: [{ type: "rabbit", count: 8, interval: 0.78 }], bonus: 32 },
      { groups: [{ type: "beetle", count: 4, interval: 1.3 }, { type: "slime", count: 6, interval: 0.88, delay: 1.2 }], bonus: 38 },
      { groups: [{ type: "rabbit", count: 10, interval: 0.7 }, { type: "slime", count: 6, interval: 0.82, delay: 1.0 }], bonus: 42 },
      { groups: [{ type: "beetle", count: 6, interval: 1.18 }, { type: "rabbit", count: 6, interval: 0.75, delay: 1.0 }], bonus: 46 },
      { groups: [{ type: "slime", count: 12, interval: 0.7 }, { type: "beetle", count: 5, interval: 1.15, delay: 1.0 }], bonus: 50 },
      { groups: [{ type: "rabbit", count: 12, interval: 0.62 }, { type: "beetle", count: 6, interval: 1.05, delay: 1.0 }], bonus: 56 },
      { groups: [{ type: "beetle", count: 8, interval: 1.0 }, { type: "rabbit", count: 10, interval: 0.62, delay: 1.0 }], bonus: 70 },
    ],
  },
  {
    id: 6, version: LEVEL_DATA_VERSION, season: "spring", name: "第6关 · 花丛迷阵", subtitle: "解锁冰塔减速 · 花丛不可建",
    hpScale: 1.34, startCoins: 374, maxLives: 20, allowedTowers: ["arrow", "cannon", "ice"],
    ...buildAutoGeo("zigzag", "spring", 6, { landmarkKey: "cherrytree" }),
    waves: [
      { groups: [{ type: "slime", count: 8, interval: 0.95 }], bonus: 30 },
      { groups: [{ type: "rabbit", count: 9, interval: 0.72 }], bonus: 34 },
      { groups: [{ type: "beetle", count: 4, interval: 1.25 }, { type: "slime", count: 6, interval: 0.85, delay: 1.2 }], bonus: 38 },
      { groups: [{ type: "rabbit", count: 11, interval: 0.65 }, { type: "slime", count: 6, interval: 0.8, delay: 1.0 }], bonus: 42 },
      { groups: [{ type: "beetle", count: 6, interval: 1.15 }, { type: "rabbit", count: 8, interval: 0.68, delay: 1.0 }], bonus: 46 },
      { groups: [{ type: "slime", count: 10, interval: 0.72 }, { type: "beetle", count: 6, interval: 1.05, delay: 1.2 }], bonus: 50 },
      { groups: [{ type: "rabbit", count: 14, interval: 0.58 }, { type: "beetle", count: 5, interval: 1.1, delay: 1.0 }], bonus: 55 },
      { groups: [{ type: "beetle", count: 8, interval: 1.0 }, { type: "rabbit", count: 10, interval: 0.6, delay: 1.0 }], bonus: 60 },
      { groups: [{ type: "beetle", count: 9, interval: 0.95 }, { type: "rabbit", count: 12, interval: 0.55, delay: 1.0 }], bonus: 75 },
    ],
  },
  {
    id: 7, version: LEVEL_DATA_VERSION, season: "spring", name: "第7关 · 春雨小径", subtitle: "加长春溪减速 · 抵御疾行兔群",
    hpScale: 1.42, startCoins: 430, maxLives: 20, allowedTowers: ["arrow", "cannon", "ice"],
    ...buildAutoGeo("chevron", "spring", 7, { creekTiles: [[3, 9], [4, 9], [5, 9]], landmarkKey: "cherrytree" }),
    waves: [
      { groups: [{ type: "rabbit", count: 9, interval: 0.72 }], bonus: 32 },
      { groups: [{ type: "slime", count: 10, interval: 0.85 }], bonus: 35 },
      { groups: [{ type: "beetle", count: 5, interval: 1.2 }, { type: "rabbit", count: 8, interval: 0.68, delay: 1.0 }], bonus: 40 },
      { groups: [{ type: "rabbit", count: 14, interval: 0.56 }], bonus: 44 },
      { groups: [{ type: "beetle", count: 7, interval: 1.08 }, { type: "slime", count: 8, interval: 0.75, delay: 1.0 }], bonus: 48 },
      { groups: [{ type: "rabbit", count: 14, interval: 0.54 }, { type: "beetle", count: 5, interval: 1.08, delay: 1.0 }], bonus: 52 },
      { groups: [{ type: "slime", count: 12, interval: 0.66 }, { type: "rabbit", count: 10, interval: 0.58, delay: 1.0 }], bonus: 56 },
      { groups: [{ type: "beetle", count: 9, interval: 0.95 }, { type: "rabbit", count: 10, interval: 0.58, delay: 1.0 }], bonus: 62 },
      { groups: [{ type: "rabbit", count: 16, interval: 0.5 }, { type: "beetle", count: 6, interval: 1.0, delay: 1.2 }], bonus: 68 },
      { groups: [{ type: "beetle", count: 10, interval: 0.9 }, { type: "rabbit", count: 14, interval: 0.52, delay: 1.0 }], bonus: 80 },
    ],
  },
  {
    id: 8, version: LEVEL_DATA_VERSION, season: "spring", name: "第8关 · 大史莱姆来啦", subtitle: "春末精英登场（漏扣 3 血）",
    hpScale: 1.5, startCoins: 390, maxLives: 20, allowedTowers: ["arrow", "cannon", "ice"],
    ...buildAutoGeo("bigRing", "spring", 8, { creekTiles: [[3, 13], [4, 13], [5, 13]], landmarkKey: "cherrytree" }),
    waves: [
      { groups: [{ type: "slime", count: 9, interval: 0.9 }], bonus: 32 },
      { groups: [{ type: "rabbit", count: 10, interval: 0.7 }], bonus: 35 },
      { groups: [{ type: "beetle", count: 5, interval: 1.2 }, { type: "slime", count: 6, interval: 0.8, delay: 1.0 }], bonus: 40 },
      { groups: [{ type: "rabbit", count: 12, interval: 0.62 }, { type: "beetle", count: 4, interval: 1.15, delay: 1.0 }], bonus: 44 },
      { groups: [{ type: "elite_slime", count: 1, interval: 2.0 }, { type: "slime", count: 8, interval: 0.75, delay: 1.5 }], bonus: 55 },
      { groups: [{ type: "beetle", count: 7, interval: 1.05 }, { type: "rabbit", count: 10, interval: 0.6, delay: 1.0 }], bonus: 52 },
      { groups: [{ type: "slime", count: 12, interval: 0.65 }, { type: "beetle", count: 6, interval: 1.0, delay: 1.0 }], bonus: 56 },
      { groups: [{ type: "elite_slime", count: 1, interval: 2.0 }, { type: "rabbit", count: 12, interval: 0.58, delay: 1.2 }], bonus: 64 },
      { groups: [{ type: "beetle", count: 9, interval: 0.95 }, { type: "slime", count: 10, interval: 0.65, delay: 1.0 }], bonus: 68 },
      { groups: [{ type: "elite_slime", count: 2, interval: 2.8 }, { type: "beetle", count: 6, interval: 1.0, delay: 1.5 }], bonus: 85 },
    ],
  },
  {
    id: 9, version: LEVEL_DATA_VERSION, season: "summer", name: "第9关 · 金沙滩", subtitle: "换季喘气 · 碧海金沙初体验",
    hpScale: 1.59, startCoins: 340, maxLives: 20, allowedTowers: ["arrow", "cannon", "ice"],
    ...buildAutoGeo("summerRightB", "summer", 9, { oceanSide: "right", landmarkKey: "coconuttree" }),
    waves: [
      { groups: [{ type: "slime", count: 8, interval: 0.92 }], bonus: 34 },
      { groups: [{ type: "rabbit", count: 9, interval: 0.72 }], bonus: 38 },
      { groups: [{ type: "beetle", count: 5, interval: 1.15 }, { type: "slime", count: 6, interval: 0.85, delay: 1.0 }], bonus: 42 },
      { groups: [{ type: "rabbit", count: 11, interval: 0.64 }, { type: "slime", count: 6, interval: 0.8, delay: 1.0 }], bonus: 46 },
      { groups: [{ type: "beetle", count: 7, interval: 1.05 }, { type: "rabbit", count: 7, interval: 0.68, delay: 1.0 }], bonus: 50 },
      { groups: [{ type: "slime", count: 12, interval: 0.68 }, { type: "beetle", count: 6, interval: 1.0, delay: 1.0 }], bonus: 54 },
      { groups: [{ type: "rabbit", count: 13, interval: 0.58 }, { type: "beetle", count: 6, interval: 1.0, delay: 1.0 }], bonus: 60 },
      { groups: [{ type: "beetle", count: 9, interval: 0.92 }, { type: "rabbit", count: 10, interval: 0.58, delay: 1.0 }], bonus: 75 },
    ],
  },
  {
    id: 10, version: LEVEL_DATA_VERSION, season: "summer", name: "第10关 · 椰子蟹王",
    subtitle: "解锁电塔 · 首个 Boss 椰子蟹王（漏扣 10）",
    tip: "战术提示：电塔为 11 关飞行怪准备，本关高防 Boss 椰子蟹王请主用炮塔破甲 + 箭塔/冰塔！",
    hpScale: 1.69, startCoins: 345, maxLives: 20, allowedTowers: BASE_4_TOWERS,
    ...buildAutoGeo("summerRightA", "summer", 10, { oceanSide: "right", landmarkKey: "coconuttree" }),
    waves: [
      { groups: [{ type: "slime", count: 9, interval: 0.88 }], bonus: 36 },
      { groups: [{ type: "rabbit", count: 10, interval: 0.68 }], bonus: 40 },
      { groups: [{ type: "beetle", count: 5, interval: 1.15 }, { type: "slime", count: 7, interval: 0.78, delay: 1.0 }], bonus: 44 },
      { groups: [{ type: "rabbit", count: 12, interval: 0.6 }, { type: "beetle", count: 4, interval: 1.1, delay: 1.0 }], bonus: 48 },
      { groups: [{ type: "beetle", count: 7, interval: 1.02 }, { type: "slime", count: 8, interval: 0.75, delay: 1.0 }], bonus: 52 },
      { groups: [{ type: "rabbit", count: 13, interval: 0.58 }, { type: "beetle", count: 6, interval: 1.0, delay: 1.0 }], bonus: 56 },
      { groups: [{ type: "beetle", count: 9, interval: 0.95 }, { type: "slime", count: 8, interval: 0.7, delay: 1.0 }], bonus: 62 },
      { groups: [{ type: "elite_slime", count: 1, interval: 2.0 }, { type: "beetle", count: 6, interval: 0.98, delay: 1.2 }], bonus: 68 },
      { groups: [{ type: "beetle", count: 10, interval: 0.88 }, { type: "rabbit", count: 12, interval: 0.56, delay: 1.0 }], bonus: 76 },
      { groups: [{ type: "boss_crab_king", count: 1, interval: 2.0 }, { type: "beetle", count: 5, interval: 1.1, delay: 2.0 }], bonus: 120 },
    ],
  },
];

// ===== 11–40 关元数据定义表（多样形态 + 2x2 地标 + 夏关 2 列海面） =====
const EXTRA_SPECS = [
  // 夏 11-16（全部 >=2 列宽海面 + 8 列海岸路线）
  { id: 11, season: "summer", name: "第11关 · 海鸥天空", subtitle: "对空教学：电塔 + 箭塔打飞行海鸥", tip: "飞行提示：海鸥免疫炮塔与冰塔，请用「电塔 + 箭塔」防空！", hpScale: 1.79, startCoins: 420, waves: 9, tpl: "summerLeftA", oceanSide: "left", flying: true, lm: "coconuttree" },
  { id: 12, season: "summer", name: "第12关 · 烫脚沙地", subtitle: "冰塔控速 · 压制沙滩快怪潮", hpScale: 1.9, startCoins: 450, waves: 10, tpl: "summerRightB", oceanSide: "right", flying: true, lm: "beach_parasol" },
  { id: 13, season: "summer", name: "第13关 · 浅滩汇合", subtitle: "长海岸防线 · 重甲与飞行混编", hpScale: 2.01, startCoins: 480, waves: 10, tpl: "summerLeftB", oceanSide: "left", flying: true, lm: "coconuttree" },
  { id: 14, season: "summer", name: "第14关 · 冲浪海湾", subtitle: "海湾折返 · 开放番外毒塔门槛", hpScale: 2.13, startCoins: 500, waves: 11, tpl: "summerRightA", oceanSide: "right", flying: true, lm: "lighthouse" },
  { id: 15, season: "summer", name: "第15关 · 灯塔守望", subtitle: "飞行海鸥潮 · 电塔连锁考验", hpScale: 2.26, startCoins: 520, waves: 11, tpl: "summerLeftA", oceanSide: "left", flying: true, eliteType: "elite_slime", lm: "lighthouse" },
  { id: 16, season: "summer", name: "第16关 · 大章鱼上岸", subtitle: "夏末精英大章鱼（漏扣 3）", hpScale: 2.4, startCoins: 580, waves: 12, tpl: "summerRightB", oceanSide: "right", flying: true, eliteType: "elite_octopus", lm: "lighthouse" },
  // 秋 17-23
  { id: 17, season: "autumn", name: "第17关 · 枫叶小径", subtitle: "换季喘气 · 金秋枫林开篇", hpScale: 2.54, startCoins: 620, waves: 9, tpl: "uTurn", lm: "maple" },
  { id: 18, season: "autumn", name: "第18关 · 麦田之字", subtitle: "之字穿麦田 · 开放番外狙击塔门槛", hpScale: 2.69, startCoins: 660, waves: 10, tpl: "zigzag", lm: "maple" },
  { id: 19, season: "autumn", name: "第19关 · 乌鸦麦浪", subtitle: "飞行乌鸦潮 · 电塔箭塔防空", hpScale: 2.85, startCoins: 710, waves: 10, tpl: "chevron", flying: true, lm: "campfire" },
  { id: 20, season: "autumn", name: "第20关 · 南瓜魔像王", subtitle: "每 10 关 Boss：南瓜魔像王（漏扣 10）", tip: "Boss 提示：第 20 关南瓜魔像王血厚群杂，建议炮塔溅射 + 冰塔减速配合！", hpScale: 3.03, startCoins: 780, waves: 12, tpl: "bigRing", flying: true, bossType: "boss_pumpkin_king", lm: "maple" },
  { id: 21, season: "autumn", name: "第21关 · 野猪冲锋", subtitle: "冰塔控速 · 迎击高速冲锋波", hpScale: 3.21, startCoins: 820, waves: 11, tpl: "gourd", mirror: true, lm: "campfire" },
  { id: 22, season: "autumn", name: "第22关 · 篝火夜话", subtitle: "夜色双U · 综合混合潮考验", hpScale: 3.4, startCoins: 880, waves: 12, tpl: "doubleU", mirror: true, flying: true, lm: "campfire" },
  { id: 23, season: "autumn", name: "第23关 · 稻草人王", subtitle: "秋末精英稻草人王（漏扣 3）", hpScale: 3.6, startCoins: 940, waves: 12, tpl: "bigRing", mirror: true, flying: true, eliteType: "elite_scarecrow", lm: "maple" },
  // 冬 24-30
  { id: 24, season: "winter", name: "第24关 · 初雪松林", subtitle: "换季喘气 · 雪原冰窟开篇", hpScale: 3.82, startCoins: 980, waves: 10, tpl: "doubleBend", lm: "firtree" },
  { id: 25, season: "winter", name: "第25关 · 冰湖滑道", subtitle: "长冰道攻防 · 开放番外火塔门槛", hpScale: 4.05, startCoins: 1050, waves: 11, tpl: "uTurn", mirror: true, lm: "snowbridge" },
  { id: 26, season: "winter", name: "第26关 · 深雪陷阱", subtitle: "冰蝠飞行潮 · 电箭对空防线", hpScale: 4.29, startCoins: 1120, waves: 11, tpl: "chevron", mirror: true, flying: true, lm: "firtree" },
  { id: 27, season: "winter", name: "第27关 · 雪橇狼群", subtitle: "螺旋雪路 · 冰塔减速克快怪", hpScale: 4.55, startCoins: 1200, waves: 12, tpl: "spiral", lm: "pinetree" },
  { id: 28, season: "winter", name: "第28关 · 极光之下", subtitle: "极光雪夜 · 全怪种混合潮", hpScale: 4.82, startCoins: 1280, waves: 12, tpl: "gourd", flying: true, lm: "snowbridge" },
  { id: 29, season: "winter", name: "第29关 · 双子雪怪", subtitle: "Boss 前哨 · 双精英雪怪（漏扣 3）", hpScale: 5.11, startCoins: 1380, waves: 13, tpl: "bigRing", flying: true, eliteType: "elite_yeti", eliteCount: 2, lm: "firtree" },
  { id: 30, season: "winter", name: "第30关 · 冰霜巨人", subtitle: "每 10 关 Boss：冰霜巨人（漏扣 10）", tip: "Boss 提示：第 30 关冰霜巨人高甲高血，请分散布阵并用满级炮塔/箭塔集中集火！", hpScale: 5.42, startCoins: 1500, waves: 14, tpl: "spiral", flying: true, bossType: "boss_frost_giant", lm: "snowbridge" },
  // 山地 31-32
  { id: 31, season: "mountain", name: "第31关 · 云端石径", subtitle: "终局新篇：山地之字盘山路", hpScale: 5.74, startCoins: 1620, waves: 12, tpl: "zigzag", flying: true, lm: "mtn_stone_lantern" },
  { id: 32, season: "mountain", name: "第32关 · 索桥绝壁", subtitle: "山地精英石甲兽王（漏扣 3）", hpScale: 6.09, startCoins: 1750, waves: 13, tpl: "doubleU", flying: true, eliteType: "elite_golem", lm: "mtn_cliff_rock" },
  // 沼泽 33-34
  { id: 33, season: "swamp", name: "第33关 · 雾沼木道", subtitle: "终局新篇：提亮木板路穿毒潭", hpScale: 6.45, startCoins: 1880, waves: 12, tpl: "uTurn", flying: true, lm: "swamp_deadtree" },
  { id: 34, season: "swamp", name: "第34关 · 毒潭巨蛙", subtitle: "沼泽精英毒潭巨蛙（漏扣 3）", hpScale: 6.84, startCoins: 2020, waves: 13, tpl: "gourd", mirror: true, flying: true, eliteType: "elite_toad", lm: "swamp_deadtree" },
  // 岩浆 35-37
  { id: 35, season: "lava", name: "第35关 · 熔河石板", subtitle: "终局新篇：熔岩河两侧石板路", hpScale: 7.25, startCoins: 2180, waves: 13, tpl: "magmaSide", flying: true, lm: "lava_volcano" },
  { id: 36, season: "lava", name: "第36关 · 熔洞之字", subtitle: "炽热熔洞 · 高压混合潮", hpScale: 7.68, startCoins: 2320, waves: 13, tpl: "chevron", flying: true, lm: "lava_obsidian_pillar" },
  { id: 37, season: "lava", name: "第37关 · 火山口", subtitle: "岩浆精英熔岩巨像（漏扣 3）", hpScale: 8.14, startCoins: 2480, waves: 14, tpl: "bigRing", flying: true, eliteType: "elite_magma", lm: "lava_volcano" },
  // 深海 38-40
  { id: 38, season: "deepsea", name: "第38关 · 珊瑚沙径", subtitle: "终局新篇：海底沙径穿珊瑚林", hpScale: 8.63, startCoins: 2650, waves: 13, tpl: "coralPath", flying: true, lm: "sea_shipwreck" },
  { id: 39, season: "deepsea", name: "第39关 · 沉船守卫", subtitle: "终局前哨 · 双精英深海守卫", hpScale: 9.15, startCoins: 2850, waves: 14, tpl: "doubleU", mirror: true, flying: true, eliteType: "elite_deepguard", eliteCount: 2, lm: "sea_shipwreck" },
  { id: 40, season: "deepsea", name: "第40关 · 海沟利维坦", subtitle: "全游戏终局 Boss：深海利维坦（漏扣 10）", tip: "终局决战：第 40 关终局 Boss 深海利维坦登场！请铺满 3 级炮/箭/冰/电四塔迎战！", hpScale: 7.55, startCoins: 3200, waves: 15, tpl: "spiral", mirror: true, flying: true, bossType: "boss_leviathan", lm: "sea_shipwreck" },
];

const LEVELS_11_TO_40 = EXTRA_SPECS.map((s) => ({
  id: s.id,
  version: LEVEL_DATA_VERSION,
  season: s.season,
  name: s.name,
  subtitle: s.subtitle,
  tip: s.tip || null,
  hpScale: s.hpScale,
  startCoins: s.startCoins,
  maxLives: 20,
  allowedTowers: BASE_4_TOWERS,
  ...buildAutoGeo(s.tpl, s.season, s.id, { mirror: s.mirror, oceanSide: s.oceanSide, landmarkKey: s.lm }),
  waves: buildWaves({
    waveCount: s.waves,
    flying: Boolean(s.flying),
    eliteType: s.eliteType || null,
    eliteCount: s.eliteCount || 1,
    bossType: s.bossType || null,
    bonusBase: Math.round(45 + s.id * 4),
  }),
}));

export const LEVELS_40 = [...FIRST_10, ...LEVELS_11_TO_40];
export const LEVELS_GREYBOX6 = LEVELS_40;

export function getLevelById(id) {
  return LEVELS_40.find((l) => l.id === Number(id)) || LEVELS_40[0];
}
