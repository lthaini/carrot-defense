/**
 * 6 关灰盒无头难度仿真器（第 1 / 4 / 6 / 8 / 10 / 15 关）
 * 校验项：
 * 1. 不建塔必败（证明关内存在真实防守压力）
 * 2. 贪心参考策略无广告通关（验证可玩性与经济/火力闭环）
 * 3. 输出每关剩血、终局金币、建塔数、波次血量倍率
 */
import { createGame, PHASE, FIXED_DT } from "../src/core/game.js";
import { LEVELS_GREYBOX6, TILE } from "../src/data/levels/greybox6.js";
import { TOWERS } from "../src/data/towers.js";

/**
 * 为某关计算所有可建格子的“路径覆盖评分”，优先选覆盖拐点多、靠近中前段的优质塔位
 */
function rankBuildSpots(game) {
  const { cols, rows, pathCache } = game.state;
  const spots = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!game.canBuildAt(c, r)) continue;
      const x = c * TILE + TILE / 2;
      const y = r * TILE + TILE / 2;
      let cover = 0;
      for (const p of pathCache.pts) {
        if (Math.hypot(p.x - x, p.y - y) <= 165) cover++;
      }
      if (cover > 0) spots.push({ c, r, cover });
    }
  }
  spots.sort((a, b) => b.cover - a.cover);
  return spots;
}

function runLevel(levelId, strategy = "smart") {
  const g = createGame(levelId);
  const spots = rankBuildSpots(g);
  const allowed = g.state.level.allowedTowers;
  let spotIdx = 0;

  function applyStrategy() {
    if (strategy === "none") return;

    // 优先保证关键克制塔配齐，再在建新塔与升级之间交替推进
    let guard = 0;
    while (guard++ < 12) {
      const counts = { arrow: 0, cannon: 0, ice: 0, tesla: 0 };
      for (const t of g.state.towers) counts[t.type]++;

    // 选出下一个最想造的塔种
    let desired = "arrow";
    if (strategy === "dumb_tesla" && allowed.includes("tesla")) {
      // 豆丁专项检验：第 10 关“笨人主砸电塔”策略
      desired = "tesla";
    } else if (allowed.includes("cannon") && counts.cannon < 2) {
      desired = "cannon";
    } else if (allowed.includes("ice") && counts.ice < 1) {
      desired = "ice";
    } else if (allowed.includes("tesla") && levelId >= 15 && counts.tesla < 3) {
      desired = "tesla";
    } else if (allowed.includes("cannon") && counts.cannon * 2 < g.state.towers.length) {
      desired = "cannon";
    } else if (allowed.includes("ice") && counts.ice < 2 && g.state.towers.length >= 4) {
      desired = "ice";
    } else if (allowed.includes("tesla") && counts.tesla < 2) {
      desired = "tesla";
    }

      // 已有 >= 3 座塔时优先升级低级主力塔
      const upgradable = g.state.towers
        .filter((t) => t.level + 1 < TOWERS[t.type].levels.length)
        .sort((a, b) => a.level - b.level);

      if (g.state.towers.length >= 3 && upgradable.length > 0) {
        const target = upgradable[0];
        const upCost = TOWERS[target.type].levels[target.level + 1].cost;
        if (g.state.coins >= upCost && (g.state.towers.length >= 6 || target.level === 0)) {
          if (g.upgradeTower(target.id).ok) continue;
        }
      }

      // 尝试在下一个最佳塔位建造
      const buildCost = TOWERS[desired].levels[0].cost;
      if (g.state.coins >= buildCost && spotIdx < spots.length) {
        const sp = spots[spotIdx];
        if (g.buildTower(desired, sp.c, sp.r).ok) {
          spotIdx++;
          continue;
        }
      }

      // 没法建新塔则尝试升级任意塔
      if (upgradable.length > 0) {
        let upgraded = false;
        for (const t of upgradable) {
          if (g.upgradeTower(t.id).ok) {
            upgraded = true;
            break;
          }
        }
        if (upgraded) continue;
      }
      break;
    }
  }

  let ticks = 0;
  const maxTicks = 60 * 600; // 最长 10 分钟仿真上限
  while (g.state.phase !== PHASE.WON && g.state.phase !== PHASE.LOST && ticks < maxTicks) {
    if (g.state.phase === PHASE.BUILD) {
      applyStrategy();
      g.startNextWave();
    } else if (ticks % 60 === 0) {
      applyStrategy();
    }
    g.stepOnce(FIXED_DT);
    ticks++;
  }

  return {
    levelId,
    name: g.state.level.name,
    phase: g.state.phase,
    wave: g.state.wave,
    totalWaves: g.state.totalWaves,
    lives: g.state.lives,
    maxLives: g.state.maxLives,
    coins: g.state.coins,
    towers: g.state.towers.length,
    stars: g.state.earnedStars,
    simSeconds: Math.round(ticks * FIXED_DT),
  };
}

let allPass = true;
console.log("=== 1-10 关 (+15关验收) 全量无头难度仿真报告 ===");
for (const lv of LEVELS_GREYBOX6) {
  const noBuild = runLevel(lv.id, "none");
  const smart = runLevel(lv.id, "smart");
  const okNone = noBuild.phase === PHASE.LOST;
  const okSmart = smart.phase === PHASE.WON;
  if (!okNone || !okSmart) allPass = false;

  console.log(
    `[关卡 ${String(lv.id).padStart(2, " ")}] ${lv.name} | ` +
      `不建塔:${noBuild.phase}(W${noBuild.wave}/${noBuild.totalWaves}) | ` +
      `参考布局:${smart.phase} 剩血:${smart.lives}/${smart.maxLives} 星:${smart.stars} 塔:${smart.towers} 剩金:${smart.coins} 耗时:${smart.simSeconds}s`
  );
}

// 豆丁 54e4dbb 专项校验：第 10 关“笨人主砸电塔”策略表现
const dumb10 = runLevel(10, "dumb_tesla");
console.log(
  `[豆丁专项 · 第10关笨人全砸电塔] 结果:${dumb10.phase} 止步/通关波次:W${dumb10.wave}/${dumb10.totalWaves} 剩血:${dumb10.lives}/${dumb10.maxLives} 塔:${dumb10.towers} 剩金:${dumb10.coins}`
);

if (!allPass) {
  console.error("存在未通过仿真校验的关卡！");
  process.exit(1);
}
console.log(`ALL ${LEVELS_GREYBOX6.length} LEVELS PASSED.`);
