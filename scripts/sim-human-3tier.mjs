/**
 * 第四单：真人三档无头仿真（高手 / 普通 / 笨人，每档 200 局，基础 4 塔无广告）
 * 覆盖：10 / 20 / 30 / 40 Boss 关 + 31 / 34 / 37 新主题关
 * 模拟真实人为误差：选格偏差、忘花钱概率、升级迟钝、配塔误差
 */
import { createGame, PHASE, FIXED_DT } from "../src/core/game.js";
import { TILE } from "../src/data/levels/greybox6.js";
import { TOWERS } from "../src/data/towers.js";

// 轻量确定性 PRNG（Mulberry32）
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rankSpots(game) {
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

const TIERS = {
  pro: {
    name: "高手",
    forgetRate: 0.05,      // 极少忘花钱
    spotJitter: 2,         // 选排名前 2 的黄金塔位
    upgradeChance: 0.85,   // 积极升级核心塔
    wrongTowerRate: 0.05,
    checkInterval: 45,     // 每 0.75 秒决策一次
  },
  normal: {
    name: "普通",
    forgetRate: 0.34,      // 中等忘花钱/反应延迟
    spotJitter: 10,        // 经常选次优靠路格
    upgradeChance: 0.50,
    wrongTowerRate: 0.28,
    checkInterval: 90,     // 每 1.5 秒决策一次
  },
  dumb: {
    name: "笨人",
    forgetRate: 0.62,      // 经常攒着钱忘花
    spotJitter: 26,        // 几乎随机挑靠路格
    upgradeChance: 0.22,
    wrongTowerRate: 0.52,
    checkInterval: 150,    // 每 2.5 秒才想起操作
  },
};

function runOneTrial(levelId, tierKey, seed) {
  const cfg = TIERS[tierKey];
  const rng = makeRng(seed);
  const g = createGame(levelId);
  const spots = rankSpots(g);
  const usedSpots = new Set();
  const allowed = g.state.level.allowedTowers;

  function pickSpot() {
    const avail = spots.filter((s) => !usedSpots.has(`${s.c},${s.r}`));
    if (avail.length === 0) return null;
    const range = Math.min(avail.length, cfg.spotJitter);
    return avail[Math.floor(rng() * range)];
  }

  function decide() {
    if (rng() < cfg.forgetRate) return; // 模拟忘花钱
    const maxActions = tierKey === "pro" ? 6 : tierKey === "normal" ? 3 : 2;
    for (let step = 0; step < maxActions; step++) {
      if (step > 0 && rng() < cfg.forgetRate) break;

      const counts = { arrow: 0, cannon: 0, ice: 0, tesla: 0 };
      for (const t of g.state.towers) counts[t.type]++;

      let desired = "arrow";
      if (rng() < cfg.wrongTowerRate) {
        desired = allowed[Math.floor(rng() * allowed.length)];
      } else if (allowed.includes("cannon") && counts.cannon < 2) {
        desired = "cannon";
      } else if (allowed.includes("ice") && counts.ice < 1) {
        desired = "ice";
      } else if (allowed.includes("tesla") && levelId >= 11 && counts.tesla < 3) {
        desired = "tesla";
      } else if (allowed.includes("cannon") && counts.cannon * 2 < g.state.towers.length) {
        desired = "cannon";
      } else if (allowed.includes("ice") && counts.ice < 2 && g.state.towers.length >= 4) {
        desired = "ice";
      } else if (allowed.includes("tesla") && counts.tesla < 2) {
        desired = "tesla";
      }

      const upgradable = g.state.towers
        .filter((t) => t.level + 1 < TOWERS[t.type].levels.length)
        .sort((a, b) => a.level - b.level);

      if (g.state.towers.length >= 3 && upgradable.length > 0 && rng() < cfg.upgradeChance) {
        const pick = upgradable[Math.floor(rng() * Math.min(3, upgradable.length))];
        if (g.upgradeTower(pick.id).ok) continue;
      }

      const sp = pickSpot();
      if (sp && g.buildTower(desired, sp.c, sp.r).ok) {
        usedSpots.add(`${sp.c},${sp.r}`);
        continue;
      }

      if (upgradable.length > 0 && g.upgradeTower(upgradable[0].id).ok) continue;
      break;
    }
  }

  let ticks = 0;
  const maxTicks = 60 * 600;
  while (g.state.phase !== PHASE.WON && g.state.phase !== PHASE.LOST && ticks < maxTicks) {
    if (g.state.phase === PHASE.BUILD) {
      decide();
      g.startNextWave();
    } else if (ticks % cfg.checkInterval === 0) {
      decide();
    }
    g.stepOnce(FIXED_DT);
    ticks++;
  }
  return { won: g.state.phase === PHASE.WON, lives: g.state.lives, wave: g.state.wave };
}

const cliLevels = process.argv.slice(2).map(Number).filter((n) => Number.isFinite(n) && n >= 1 && n <= 40);
const TARGET_LEVELS = cliLevels.length > 0 ? cliLevels : [10, 20, 30, 31, 34, 37, 40];
const RUNS_PER_TIER = 200;

console.log(`=== 真人三档仿真（每档 ${RUNS_PER_TIER} 局，基础 4 塔无广告）===`);
const summary = [];
for (const lid of TARGET_LEVELS) {
  const row = { levelId: lid };
  for (const tk of ["pro", "normal", "dumb"]) {
    let wins = 0;
    let livesSum = 0;
    for (let i = 0; i < RUNS_PER_TIER; i++) {
      const r = runOneTrial(lid, tk, lid * 10000 + i * 31 + (tk === "pro" ? 1 : tk === "normal" ? 2 : 3));
      if (r.won) {
        wins++;
        livesSum += r.lives;
      }
    }
    row[tk] = {
      rate: Number(((wins / RUNS_PER_TIER) * 100).toFixed(1)),
      avgLives: wins > 0 ? Number((livesSum / wins).toFixed(1)) : 0,
    };
  }
  summary.push(row);
  console.log(
    `[关卡 ${String(lid).padStart(2, " ")}] ` +
      `高手:${String(row.pro.rate).padStart(5, " ")}%(均血${row.pro.avgLives}) | ` +
      `普通:${String(row.normal.rate).padStart(5, " ")}%(均血${row.normal.avgLives}) | ` +
      `笨人:${String(row.dumb.rate).padStart(5, " ")}%(均血${row.dumb.avgLives})`
  );
}
