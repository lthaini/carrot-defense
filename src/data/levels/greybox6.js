/**
 * 1-10 关完整试玩段（+ 保留 15 关飞行潮验收关，共 11 关）
 * 严格遵循《像素塔防总纲 v2》、30/40 关定版与 54e4dbb Boss 节奏：
 * - 10x16 竖屏单路线，TILE = 60
 * - flat106 跨关血量倍率：1.00 / 1.06 / 1.12 / 1.19 / 1.26 / 1.34 / 1.42 / 1.50 / 1.59 / 1.69 / 2.26
 * - 起始金严格不倒挂：5关 320 / 6关 374 / 7关 430 / 10关 345 / 15关 520
 * - 10 关落地首个 Boss 椰子蟹王（地面高防，漏扣 10）+ 电塔教学提示
 * - 三层分区硬约束：所有不可建障碍距路径 > 1 格，密度 <= 15%
 */
export const LEVEL_DATA_VERSION = "2.1.0";
export const COLS = 10;
export const ROWS = 16;
export const TILE = 60;
export const CREEK_SPEED_MOD = 0.8; // 春溪段减速 20%

function buildLevelGeometry(waypoints, { creekTiles = [], blockedTiles = [] } = {}) {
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

  for (const [c, r] of blockedTiles) {
    if (gridArr[r] && gridArr[r][c] === "." && !isNearPath(c, r)) {
      gridArr[r][c] = "X";
    }
  }

  return {
    pathTiles,
    grid: gridArr.map((row) => row.join("")),
  };
}

export const SEASON_THEMES = {
  spring: {
    id: "spring",
    name: "春 · 嫩芽草原",
    grassA: "#6EB34B",
    grassB: "#63A644",
    grassGrid: "#4D8A3F",
    roadEdge: "#AD814F",
    roadFill: "#D4AA72",
    roadDetail: "#AD814F",
    creekFill: "#4FA8D9",
    creekHighlight: "#D7FAFF",
    blockedColor: "#E07EA1",
    blockedAccent: "#FFC2D9",
  },
  summer: {
    id: "summer",
    name: "夏 · 沙滩椰林",
    grassA: "#E2C374",
    grassB: "#D6B564",
    grassGrid: "#B89348",
    roadEdge: "#9E703B",
    roadFill: "#C79658",
    roadDetail: "#9E703B",
    creekFill: "#3B97C9",
    creekHighlight: "#E8FAFF",
    oceanDeep: "#1E6DA3",
    oceanShallow: "#4CB3DB",
    oceanFoam: "#F4FCFF",
    blockedColor: "#5C687A",
    blockedAccent: "#9BA7B8",
  },
};

// ===== 春 1-8 关几何与装饰 =====
const L1_GEO = buildLevelGeometry(
  [[2, 1], [2, 5], [7, 5], [7, 10], [4, 10], [4, 14]],
  { blockedTiles: [[0, 1], [5, 0], [8, 1], [9, 2], [0, 8], [9, 8], [0, 13], [9, 13], [1, 14], [7, 14]] }
);
L1_GEO.decorMap = {
  "9,2": "cherrytree", "0,1": "spring_lantern", "5,0": "bush", "8,1": "tulip",
  "0,8": "rock", "9,8": "tulip", "0,13": "cherrytree", "9,13": "fence", "1,14": "bush", "7,14": "spring_lantern",
};

const L2_GEO = buildLevelGeometry(
  [[2, 1], [2, 8], [7, 8], [7, 14], [4, 14]],
  { blockedTiles: [[6, 2], [7, 2], [6, 3], [0, 4], [9, 5], [1, 12], [2, 12], [9, 12], [0, 15]] }
);
L2_GEO.decorMap = {
  "6,2": "cherrytree", "7,2": "tulip", "6,3": "fence", "0,4": "bush",
  "9,5": "cherrytree", "1,12": "tulip", "2,12": "spring_lantern", "9,12": "rock", "0,15": "bush",
};

const L3_GEO = buildLevelGeometry(
  [[1, 1], [1, 5], [8, 5], [8, 10], [2, 10], [2, 14], [5, 14]],
  {
    creekTiles: [[4, 5], [5, 5], [6, 5]], // 首次出现春溪减速段
    blockedTiles: [[5, 1], [6, 1], [8, 1], [4, 7], [5, 8], [0, 8], [7, 12], [9, 14], [0, 15]],
  }
);
L3_GEO.decorMap = {
  "5,1": "cherrytree", "6,1": "tulip", "8,1": "bush", "4,7": "spring_lantern",
  "5,8": "rock", "0,8": "fence", "7,12": "sunflower", "9,14": "cherrytree", "0,15": "bush",
};

const L4_GEO = buildLevelGeometry(
  [[1, 1], [1, 4], [8, 4], [8, 8], [2, 8], [2, 12], [5, 12], [5, 14]],
  {
    creekTiles: [[4, 8], [5, 8], [6, 8]],
    blockedTiles: [[4, 0], [5, 1], [8, 1], [4, 6], [5, 6], [0, 10], [9, 12], [8, 14], [0, 15]],
  }
);
L4_GEO.decorMap = {
  "5,1": "beehive", "4,0": "sunflower", "8,1": "cherrytree", "4,6": "spring_lantern",
  "5,6": "tulip", "0,10": "rock", "9,12": "beehive", "8,14": "cherrytree", "0,15": "bush",
};

const L5_GEO = buildLevelGeometry(
  [[7, 1], [2, 1], [2, 6], [8, 6], [8, 11], [2, 11], [2, 14], [5, 14]],
  { blockedTiles: [[9, 1], [5, 3], [6, 3], [0, 4], [4, 8], [5, 9], [0, 9], [7, 13], [9, 15]] }
);
L5_GEO.decorMap = {
  "5,3": "cherrytree", "6,3": "sunflower", "9,1": "fence", "0,4": "bush",
  "4,8": "tulip", "5,9": "spring_lantern", "0,9": "rock", "7,13": "sunflower", "9,15": "cherrytree",
};

const L6_GEO = buildLevelGeometry(
  [[1, 1], [8, 1], [8, 5], [1, 5], [1, 9], [8, 9], [8, 13], [4, 13], [4, 14]],
  { blockedTiles: [[4, 3], [5, 3], [4, 7], [5, 7], [4, 11], [5, 11], [0, 13], [1, 14], [9, 15]] }
);
L6_GEO.decorMap = {
  "4,3": "cherrytree", "5,3": "tulip", "4,7": "sunflower", "5,7": "tulip",
  "4,11": "tulip", "5,11": "spring_lantern", "0,13": "bush", "1,14": "rock", "9,15": "cherrytree",
};

const L7_GEO = buildLevelGeometry(
  [[2, 1], [8, 1], [8, 5], [1, 5], [1, 10], [8, 10], [8, 14], [4, 14]],
  {
    creekTiles: [[3, 5], [4, 5], [5, 5], [6, 5], [4, 10], [5, 10]], // 加长春溪减速段
    blockedTiles: [[0, 1], [4, 3], [5, 3], [4, 7], [5, 8], [4, 12], [1, 13], [0, 15]],
  }
);
L7_GEO.decorMap = {
  "4,3": "cherrytree", "5,3": "tulip", "0,1": "bush", "4,7": "spring_lantern",
  "5,8": "rock", "4,12": "sunflower", "1,13": "fence", "0,15": "cherrytree",
};

const L8_GEO = buildLevelGeometry(
  [[4, 1], [8, 1], [8, 6], [1, 6], [1, 11], [8, 11], [8, 14], [4, 14]],
  {
    creekTiles: [[3, 6], [4, 6], [5, 6], [6, 6]],
    blockedTiles: [[0, 1], [1, 2], [4, 3], [5, 3], [4, 8], [5, 8], [0, 14], [1, 14]],
  }
);
L8_GEO.decorMap = {
  "4,3": "cherrytree", "0,1": "cherrytree", "1,2": "fence", "5,3": "spring_lantern",
  "4,8": "tulip", "5,8": "rock", "0,14": "bush", "1,14": "sunflower",
};

// ===== 夏 9-10 关 + 保留 15 关 =====
const L9_GEO = buildLevelGeometry(
  [[2, 2], [2, 7], [7, 7], [7, 13], [4, 13], [4, 14]],
  { blockedTiles: [[5, 3], [6, 3], [5, 4], [0, 5], [1, 10], [2, 11], [0, 14], [7, 15]] }
);
L9_GEO.oceanSide = "right";
L9_GEO.decorMap = {
  "5,3": "coconuttree", "6,3": "beach_parasol", "5,4": "starfish", "0,5": "rock",
  "1,10": "coconuttree", "2,11": "seashell", "0,14": "beach_parasol", "7,15": "starfish",
};

const L10_GEO = buildLevelGeometry(
  [[1, 1], [8, 1], [8, 6], [2, 6], [2, 10], [8, 10], [8, 13], [4, 13], [4, 14]],
  { blockedTiles: [[4, 3], [5, 3], [4, 4], [5, 8], [0, 13], [1, 14], [0, 15]] }
);
L10_GEO.oceanSide = "right";
L10_GEO.decorMap = {
  "4,3": "coconuttree", "5,3": "beach_parasol", "4,4": "starfish", "5,8": "rock",
  "0,13": "coconuttree", "1,14": "beach_parasol", "0,15": "seashell",
};

const L15_GEO = buildLevelGeometry(
  [[2, 1], [2, 6], [7, 6], [7, 2], [9, 2], [9, 11], [1, 11], [1, 14], [5, 14]],
  { blockedTiles: [[4, 2], [5, 2], [4, 3], [4, 8], [5, 8], [5, 9], [8, 14], [9, 15]] }
);
L15_GEO.oceanSide = "left";
L15_GEO.decorMap = {
  "4,2": "lighthouse", "5,2": "rock", "4,3": "beach_parasol", "4,8": "coconuttree",
  "5,8": "starfish", "5,9": "seashell", "8,14": "coconuttree", "9,15": "beach_parasol",
};

export const LEVELS_GREYBOX6 = [
  {
    id: 1,
    version: LEVEL_DATA_VERSION,
    season: "spring",
    name: "第1关 · 嫩芽小路",
    subtitle: "教学：建造箭塔守卫萝卜",
    hpScale: 1.0,
    startCoins: 240,
    maxLives: 20,
    allowedTowers: ["arrow"],
    ...L1_GEO,
    waves: [
      { groups: [{ type: "slime", count: 5, interval: 1.25 }], bonus: 25 },
      { groups: [{ type: "slime", count: 7, interval: 1.1 }], bonus: 30 },
      { groups: [{ type: "slime", count: 9, interval: 0.98 }], bonus: 35 },
      { groups: [{ type: "slime", count: 11, interval: 0.88 }], bonus: 40 },
      { groups: [{ type: "slime", count: 13, interval: 0.78 }], bonus: 55 },
    ],
  },
  {
    id: 2,
    version: LEVEL_DATA_VERSION,
    season: "spring",
    name: "第2关 · 樱花弯道",
    subtitle: "引入疾行兔 · 升级箭塔提攻速",
    hpScale: 1.06,
    startCoins: 260,
    maxLives: 20,
    allowedTowers: ["arrow"],
    ...L2_GEO,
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
    id: 3,
    version: LEVEL_DATA_VERSION,
    season: "spring",
    name: "第3关 · 小溪桥头",
    subtitle: "解锁炮塔溅射 · 春溪减速 20%",
    hpScale: 1.12,
    startCoins: 280,
    maxLives: 20,
    allowedTowers: ["arrow", "cannon"],
    ...L3_GEO,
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
    id: 4,
    version: LEVEL_DATA_VERSION,
    season: "spring",
    name: "第4关 · 蜂箱草甸",
    subtitle: "炮塔溅射破甲 · 春溪减速 20%",
    hpScale: 1.19,
    startCoins: 300,
    maxLives: 20,
    allowedTowers: ["arrow", "cannon"],
    ...L4_GEO,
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
    id: 5,
    version: LEVEL_DATA_VERSION,
    season: "spring",
    name: "第5关 · 风车坡",
    subtitle: "长弯攒金币 · 火力升级热身",
    hpScale: 1.26,
    startCoins: 320, // 与第 6 关 374、第 7 关 430 严格不倒挂
    maxLives: 20,
    allowedTowers: ["arrow", "cannon"],
    ...L5_GEO,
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
    id: 6,
    version: LEVEL_DATA_VERSION,
    season: "spring",
    name: "第6关 · 花丛迷阵",
    subtitle: "解锁冰塔减速 · 花丛不可建",
    hpScale: 1.34,
    startCoins: 374, // 总纲 v2 锁定起始金
    maxLives: 20,
    allowedTowers: ["arrow", "cannon", "ice"],
    ...L6_GEO,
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
    id: 7,
    version: LEVEL_DATA_VERSION,
    season: "spring",
    name: "第7关 · 春雨小径",
    subtitle: "加长春溪减速 · 抵御疾行兔群",
    hpScale: 1.42,
    startCoins: 430, // 总纲 v2 锁定起始金（与 5/6 关 320/374 递增）
    maxLives: 20,
    allowedTowers: ["arrow", "cannon", "ice"],
    ...L7_GEO,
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
    id: 8,
    version: LEVEL_DATA_VERSION,
    season: "spring",
    name: "第8关 · 大史莱姆来啦",
    subtitle: "春末精英登场（漏扣 3 血）",
    hpScale: 1.5,
    startCoins: 390,
    maxLives: 20,
    allowedTowers: ["arrow", "cannon", "ice"],
    ...L8_GEO,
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
    id: 9,
    version: LEVEL_DATA_VERSION,
    season: "summer",
    name: "第9关 · 金沙滩",
    subtitle: "换季喘气 · 碧海金沙初体验",
    hpScale: 1.59,
    startCoins: 340,
    maxLives: 20,
    allowedTowers: ["arrow", "cannon", "ice"],
    ...L9_GEO,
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
    id: 10,
    version: LEVEL_DATA_VERSION,
    season: "summer",
    name: "第10关 · 椰子蟹王",
    subtitle: "解锁电塔 · 首个 Boss 椰子蟹王（漏扣 10）",
    tip: "战术提示：电塔为 11 关飞行怪准备，本关高防 Boss 椰子蟹王请主用炮塔破甲 + 箭塔/冰塔！",
    hpScale: 1.69,
    startCoins: 345, // 总纲 v2 锁定起始金
    maxLives: 20,
    allowedTowers: ["arrow", "cannon", "ice", "tesla"],
    ...L10_GEO,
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
  {
    id: 15,
    version: LEVEL_DATA_VERSION,
    season: "summer",
    name: "第15关 · 灯塔守望",
    subtitle: "飞行海鸥潮 + 精英大章鱼（对空验收关）",
    hpScale: 2.26,
    startCoins: 520, // 总纲 v2 锁定起始金
    maxLives: 20,
    allowedTowers: ["arrow", "cannon", "ice", "tesla"],
    ...L15_GEO,
    waves: [
      { groups: [{ type: "slime", count: 10, interval: 0.85 }], bonus: 42 },
      { groups: [{ type: "seagull", count: 7, interval: 0.82 }], bonus: 46 },
      { groups: [{ type: "rabbit", count: 12, interval: 0.62 }, { type: "beetle", count: 4, interval: 1.1, delay: 1.0 }], bonus: 50 },
      { groups: [{ type: "seagull", count: 10, interval: 0.72 }, { type: "slime", count: 8, interval: 0.75, delay: 1.2 }], bonus: 54 },
      { groups: [{ type: "beetle", count: 8, interval: 0.95 }, { type: "seagull", count: 7, interval: 0.75, delay: 1.2 }], bonus: 58 },
      { groups: [{ type: "rabbit", count: 14, interval: 0.54 }, { type: "seagull", count: 8, interval: 0.7, delay: 1.0 }], bonus: 62 },
      { groups: [{ type: "elite_slime", count: 1, interval: 2.0 }, { type: "beetle", count: 6, interval: 0.95, delay: 1.4 }], bonus: 68 },
      { groups: [{ type: "seagull", count: 14, interval: 0.62 }, { type: "rabbit", count: 10, interval: 0.58, delay: 1.2 }], bonus: 72 },
      { groups: [{ type: "beetle", count: 10, interval: 0.88 }, { type: "seagull", count: 10, interval: 0.65, delay: 1.2 }], bonus: 76 },
      { groups: [{ type: "elite_slime", count: 2, interval: 2.5 }, { type: "seagull", count: 12, interval: 0.62, delay: 1.4 }], bonus: 84 },
      { groups: [{ type: "elite_octopus", count: 1, interval: 2.0 }, { type: "seagull", count: 10, interval: 0.7, delay: 2.0 }], bonus: 120 },
    ],
  },
];

export function getLevelById(id) {
  return LEVELS_GREYBOX6.find((l) => l.id === Number(id)) || LEVELS_GREYBOX6[0];
}
