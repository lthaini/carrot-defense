/**
 * 6 关灰盒数据表（第 1 / 4 / 6 / 8 / 10 / 15 关）
 * 严格遵循《像素塔防总纲 v2》：
 * - 10x16 竖屏单路线，TILE = 60（逻辑 600x960，渲染整数倍像素对齐）
 * - flat106 跨关血量倍率：1.00 / 1.19 / 1.34 / 1.50 / 1.69 / 2.26
 * - 第 6 关起始金 374、第 10 关 345、第 15 关 520
 * - 地形修正 v1 仅保留春溪段（字符 'C'，地面敌人减速 20%）
 */
export const LEVEL_DATA_VERSION = "2.0.0";
export const COLS = 10;
export const ROWS = 16;
export const TILE = 60;
export const CREEK_SPEED_MOD = 0.8; // 春溪段减速 20%

/**
 * 由关键拐点生成逐格 4 方向连通路径与 10x16 网格字符串
 */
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

  // 严格执行三层分区红线：不可建装饰格严禁落入路径两侧 1 格（切比雪夫距离 <= 1）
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

// 春季与夏季主题配色（强化路径与可建层明度对比）
export const SEASON_THEMES = {
  spring: {
    id: "spring",
    name: "春 · 嫩芽草原",
    grassA: "#6EB34B",
    grassB: "#63A644",
    grassGrid: "#4D8A3F",
    roadEdge: "#AD814F", // 保留图1原版暖棕路沿
    roadFill: "#D4AA72", // 保留图1原版暖黄土面
    roadDetail: "#AD814F",
    creekFill: "#4FA8D9", // 保留图2原版清爽蓝水
    creekHighlight: "#D7FAFF",
    blockedColor: "#E07EA1",
    blockedAccent: "#FFC2D9",
  },
  summer: {
    id: "summer",
    name: "夏 · 沙滩椰林",
    grassA: "#E2C374", // 还原图3暖金沙滩色
    grassB: "#D6B564",
    grassGrid: "#B89348",
    roadEdge: "#3E2414",
    roadFill: "#8F5A32", // 深棕木栈道，与暖金沙滩保持强对比
    roadDetail: "#5C351B",
    creekFill: "#3B97C9",
    creekHighlight: "#E8FAFF",
    oceanDeep: "#144B78",
    oceanMid: "#2176AD",
    oceanShallow: "#4CB3DB",
    oceanFoam: "#F4FCFF",
    blockedColor: "#5C687A",
    blockedAccent: "#9BA7B8",
  },
};

// 全部障碍格均严格距路径 > 1 格，每关 1 个标志性地标，密度 <= 15%
const L1_GEO = buildLevelGeometry(
  [[2, 1], [2, 5], [7, 5], [7, 10], [4, 10], [4, 14]],
  {
    blockedTiles: [[0, 1], [5, 0], [8, 1], [9, 2], [0, 8], [9, 8], [0, 13], [9, 13], [1, 14], [7, 14]],
  }
);
L1_GEO.decorMap = {
  "9,2": "cherrytree",     // 地标：大樱花树
  "0,1": "spring_lantern",
  "5,0": "bush",
  "8,1": "tulip",
  "0,8": "rock",
  "9,8": "tulip",
  "0,13": "cherrytree",
  "9,13": "fence",
  "1,14": "bush",
  "7,14": "spring_lantern",
};

const L4_GEO = buildLevelGeometry(
  [[1, 1], [1, 4], [8, 4], [8, 8], [2, 8], [2, 12], [5, 12], [5, 14]],
  {
    creekTiles: [[4, 8], [5, 8], [6, 8]], // 春溪段减速 20%（中段加木桥）
    blockedTiles: [[4, 0], [5, 1], [8, 1], [4, 6], [5, 6], [0, 10], [9, 12], [8, 14], [0, 15]],
  }
);
L4_GEO.decorMap = {
  "5,1": "beehive",        // 地标：蜂箱
  "4,0": "sunflower",
  "8,1": "cherrytree",
  "4,6": "spring_lantern",
  "5,6": "tulip",
  "0,10": "rock",
  "9,12": "beehive",
  "8,14": "cherrytree",
  "0,15": "bush",
};

const L6_GEO = buildLevelGeometry(
  [[1, 1], [8, 1], [8, 5], [1, 5], [1, 9], [8, 9], [8, 13], [4, 13], [4, 14]],
  {
    // 花丛迷阵：远离路径 >1 格的花丛与大樱花树
    blockedTiles: [[4, 3], [5, 3], [4, 7], [5, 7], [4, 11], [5, 11], [0, 13], [1, 14], [9, 15]],
  }
);
L6_GEO.decorMap = {
  "4,3": "cherrytree",     // 地标：中央樱花树
  "5,3": "tulip",
  "4,7": "sunflower",
  "5,7": "tulip",
  "4,11": "tulip",
  "5,11": "spring_lantern",
  "0,13": "bush",
  "1,14": "rock",
  "9,15": "cherrytree",
};

const L8_GEO = buildLevelGeometry(
  [[4, 1], [8, 1], [8, 6], [1, 6], [1, 11], [8, 11], [8, 14], [4, 14]],
  {
    creekTiles: [[3, 6], [4, 6], [5, 6], [6, 6]], // 春溪段减速 20%（加木桥）
    blockedTiles: [[0, 1], [1, 2], [4, 3], [5, 3], [4, 8], [5, 8], [0, 14], [1, 14]],
  }
);
L8_GEO.decorMap = {
  "4,3": "cherrytree",     // 地标：巨樱花树
  "0,1": "cherrytree",
  "1,2": "fence",
  "5,3": "spring_lantern",
  "4,8": "tulip",
  "5,8": "rock",
  "0,14": "bush",
  "1,14": "sunflower",
};

const L10_GEO = buildLevelGeometry(
  [[1, 1], [8, 1], [8, 6], [2, 6], [2, 10], [8, 10], [8, 13], [4, 13], [4, 14]],
  {
    blockedTiles: [[4, 3], [5, 3], [4, 4], [5, 8], [0, 13], [1, 14], [0, 15]],
  }
);
L10_GEO.oceanSide = "right"; // 右侧 + 顶边整片像素大海 + 浪花
L10_GEO.decorMap = {
  "4,3": "coconuttree",    // 地标：椰林大椰树
  "5,3": "beach_parasol",
  "4,4": "starfish",
  "5,8": "rock",
  "0,13": "coconuttree",
  "1,14": "beach_parasol",
  "0,15": "seashell",
};

const L15_GEO = buildLevelGeometry(
  [[2, 1], [2, 6], [7, 6], [7, 2], [9, 2], [9, 11], [1, 11], [1, 14], [5, 14]],
  {
    blockedTiles: [[4, 2], [5, 2], [4, 3], [4, 8], [5, 8], [5, 9], [8, 14], [9, 15]],
  }
);
L15_GEO.oceanSide = "left"; // 左侧 + 顶边整片像素大海 + 浪花
L15_GEO.decorMap = {
  "4,2": "lighthouse",     // 地标：岬角灯塔
  "5,2": "rock",
  "4,3": "beach_parasol",
  "4,8": "coconuttree",
  "5,8": "starfish",
  "5,9": "seashell",
  "8,14": "coconuttree",
  "9,15": "beach_parasol",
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
    id: 10,
    version: LEVEL_DATA_VERSION,
    season: "summer",
    name: "第10关 · 椰林环道",
    subtitle: "解锁电塔连锁 · 迎战夏季潮",
    hpScale: 1.69,
    startCoins: 345, // 总纲 v2 锁定起始金
    maxLives: 20,
    allowedTowers: ["arrow", "cannon", "ice", "tesla"],
    ...L10_GEO,
    waves: [
      { groups: [{ type: "slime", count: 9, interval: 0.88 }], bonus: 36 },
      { groups: [{ type: "rabbit", count: 11, interval: 0.66 }], bonus: 40 },
      { groups: [{ type: "beetle", count: 5, interval: 1.15 }, { type: "slime", count: 7, interval: 0.78, delay: 1.0 }], bonus: 44 },
      { groups: [{ type: "rabbit", count: 13, interval: 0.58 }, { type: "beetle", count: 4, interval: 1.1, delay: 1.0 }], bonus: 48 },
      { groups: [{ type: "seagull", count: 6, interval: 0.85 }, { type: "slime", count: 6, interval: 0.8, delay: 1.2 }], bonus: 52 },
      { groups: [{ type: "beetle", count: 8, interval: 0.98 }, { type: "rabbit", count: 9, interval: 0.6, delay: 1.0 }], bonus: 56 },
      { groups: [{ type: "seagull", count: 9, interval: 0.75 }, { type: "beetle", count: 5, interval: 1.05, delay: 1.2 }], bonus: 62 },
      { groups: [{ type: "elite_slime", count: 1, interval: 2.0 }, { type: "rabbit", count: 12, interval: 0.55, delay: 1.2 }], bonus: 68 },
      { groups: [{ type: "elite_slime", count: 2, interval: 2.6 }, { type: "seagull", count: 8, interval: 0.72, delay: 1.4 }], bonus: 85 },
    ],
  },
  {
    id: 15,
    version: LEVEL_DATA_VERSION,
    season: "summer",
    name: "第15关 · 灯塔守望",
    subtitle: "飞行海鸥潮 + 首领大章鱼（漏扣 10）",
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
      { groups: [{ type: "boss_octopus", count: 1, interval: 2.0 }, { type: "seagull", count: 10, interval: 0.7, delay: 2.0 }], bonus: 120 },
    ],
  },
];

export function getLevelById(id) {
  return LEVELS_GREYBOX6.find((l) => l.id === Number(id)) || LEVELS_GREYBOX6[0];
}
