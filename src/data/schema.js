/**
 * 数据表启动全量校验器（拦截缺字段、越界、路径不连通、非法塔/怪引用）
 * 任何校验不通过直接抛出错误，绝不让坏数据进入对局。
 */
export const SCHEMA_VERSION = "2.0.0";

const ALLOWED_GRID_CHARS = new Set([".", "P", "S", "E", "X", "C"]);

/**
 * 校验单条网格路径是否严格 4 方向相邻连通，且起终点与网格字符一致
 */
export function validatePathOnGrid(grid, pathTiles, cols, rows, levelId) {
  const errors = [];
  if (!Array.isArray(grid) || grid.length !== rows) {
    errors.push(`关卡 ${levelId}: grid 行数必须为 ${rows}`);
    return errors;
  }
  for (let r = 0; r < rows; r++) {
    if (typeof grid[r] !== "string" || grid[r].length !== cols) {
      errors.push(`关卡 ${levelId}: grid 第 ${r} 行长度必须为 ${cols}`);
      continue;
    }
    for (let c = 0; c < cols; c++) {
      if (!ALLOWED_GRID_CHARS.has(grid[r][c])) {
        errors.push(`关卡 ${levelId}: grid(${c},${r}) 存在非法字符 '${grid[r][c]}'`);
      }
    }
  }
  if (!Array.isArray(pathTiles) || pathTiles.length < 2) {
    errors.push(`关卡 ${levelId}: pathTiles 至少需要 2 个格子`);
    return errors;
  }

  const visited = new Set();
  for (let i = 0; i < pathTiles.length; i++) {
    const [c, r] = pathTiles[i];
    if (!Number.isInteger(c) || !Number.isInteger(r) || c < 0 || c >= cols || r < 0 || r >= rows) {
      errors.push(`关卡 ${levelId}: pathTiles[${i}] (${c},${r}) 越界`);
      continue;
    }
    const key = `${c},${r}`;
    if (visited.has(key)) {
      errors.push(`关卡 ${levelId}: pathTiles 在 (${c},${r}) 存在自交重复`);
    }
    visited.add(key);

    const ch = grid[r][c];
    if (i === 0 && ch !== "S") {
      errors.push(`关卡 ${levelId}: 路径起点 (${c},${r}) 网格字符应为 'S'，实际为 '${ch}'`);
    } else if (i === pathTiles.length - 1 && ch !== "E") {
      errors.push(`关卡 ${levelId}: 路径终点 (${c},${r}) 网格字符应为 'E'，实际为 '${ch}'`);
    } else if (i > 0 && i < pathTiles.length - 1 && ch !== "P" && ch !== "C") {
      errors.push(`关卡 ${levelId}: 路径中段 (${c},${r}) 网格字符应为 'P' 或 'C'，实际为 '${ch}'`);
    }

    if (i > 0) {
      const [pc, pr] = pathTiles[i - 1];
      const manhattan = Math.abs(c - pc) + Math.abs(r - pr);
      if (manhattan !== 1) {
        errors.push(`关卡 ${levelId}: pathTiles[${i - 1}]->[${i}] 不相邻 (曼哈顿距离=${manhattan})`);
      }
    }
  }
  return errors;
}

/**
 * 全量校验塔表、敌人表、关卡表
 */
export function validateGameData({ towers, enemies, levels, cols = 10, rows = 16 }) {
  const errors = [];

  if (!towers || typeof towers !== "object") {
    errors.push("towers 数据表缺失");
  } else {
    for (const [id, spec] of Object.entries(towers)) {
      if (spec.id !== id) errors.push(`塔 ${id}: id 字段不一致`);
      if (!Array.isArray(spec.levels) || spec.levels.length < 1) {
        errors.push(`塔 ${id}: levels 必须为非空数组`);
        continue;
      }
      spec.levels.forEach((lv, idx) => {
        if (!(lv.cost > 0)) errors.push(`塔 ${id} Lv${idx + 1}: cost 必须 > 0`);
        if (!(lv.damage >= 0)) errors.push(`塔 ${id} Lv${idx + 1}: damage 不能为负`);
        if (!(lv.range > 0)) errors.push(`塔 ${id} Lv${idx + 1}: range 必须 > 0`);
        if (!(lv.cooldown > 0)) errors.push(`塔 ${id} Lv${idx + 1}: cooldown 必须 > 0`);
      });
    }
  }

  if (!enemies || typeof enemies !== "object") {
    errors.push("enemies 数据表缺失");
  } else {
    for (const [id, spec] of Object.entries(enemies)) {
      if (spec.id !== id) errors.push(`敌人 ${id}: id 字段不一致`);
      if (!(spec.hp > 0)) errors.push(`敌人 ${id}: hp 必须 > 0`);
      if (!(spec.speed > 0)) errors.push(`敌人 ${id}: speed 必须 > 0`);
      if (!(spec.armor >= 0)) errors.push(`敌人 ${id}: armor 不能为负`);
      if (!(spec.reward >= 0)) errors.push(`敌人 ${id}: reward 不能为负`);
      if (!(spec.leak >= 1)) errors.push(`敌人 ${id}: leak 必须 >= 1`);
    }
  }

  if (!Array.isArray(levels) || levels.length === 0) {
    errors.push("levels 关卡表必须为非空数组");
  } else {
    const seenIds = new Set();
    for (const lv of levels) {
      if (!lv.version) errors.push(`关卡 ${lv.id}: 缺少 version 版本号`);
      if (seenIds.has(lv.id)) errors.push(`关卡 ${lv.id}: ID 重复`);
      seenIds.add(lv.id);
      if (!(lv.startCoins > 0)) errors.push(`关卡 ${lv.id}: startCoins 必须 > 0`);
      if (!(lv.maxLives > 0)) errors.push(`关卡 ${lv.id}: maxLives 必须 > 0`);
      if (!(lv.hpScale > 0)) errors.push(`关卡 ${lv.id}: hpScale 必须 > 0`);

      errors.push(...validatePathOnGrid(lv.grid, lv.pathTiles, cols, rows, lv.id));

      if (!Array.isArray(lv.allowedTowers) || lv.allowedTowers.length === 0) {
        errors.push(`关卡 ${lv.id}: allowedTowers 不能为空`);
      } else {
        for (const tid of lv.allowedTowers) {
          if (!towers[tid]) errors.push(`关卡 ${lv.id}: 引用了不存在的塔 '${tid}'`);
        }
      }

      if (!Array.isArray(lv.waves) || lv.waves.length === 0) {
        errors.push(`关卡 ${lv.id}: waves 不能为空`);
      } else {
        lv.waves.forEach((wave, wi) => {
          if (!Array.isArray(wave.groups) || wave.groups.length === 0) {
            errors.push(`关卡 ${lv.id} 第 ${wi + 1} 波: groups 不能为空`);
            return;
          }
          for (const g of wave.groups) {
            if (!enemies[g.type]) {
              errors.push(`关卡 ${lv.id} 第 ${wi + 1} 波: 引用了不存在的敌人 '${g.type}'`);
            }
            if (!Number.isInteger(g.count) || g.count <= 0) {
              errors.push(`关卡 ${lv.id} 第 ${wi + 1} 波: count 必须为正整数`);
            }
            if (!(g.interval > 0)) {
              errors.push(`关卡 ${lv.id} 第 ${wi + 1} 波: interval 必须 > 0`);
            }
          }
        });
      }
    }
  }

  return { ok: errors.length === 0, errors };
}

export function assertValidGameData(payload) {
  const res = validateGameData(payload);
  if (!res.ok) {
    throw new Error(`数据表校验失败:\n- ${res.errors.join("\n- ")}`);
  }
  return res;
}
