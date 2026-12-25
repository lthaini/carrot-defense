/**
 * 纯函数战斗与经济规则（零 DOM / 零 wx / 零副作用）
 */
export const SELL_RATE = 0.75;

/**
 * 计算波内血量倍率：跨关 flat106 * 波内线性增长
 */
export function waveHpMultiplier(levelHpScale, waveIndex) {
  const w = Math.max(0, Number(waveIndex) || 0);
  return levelHpScale * (1 + 0.14 * w);
}

/**
 * 单次伤害结算（含护甲减伤、破甲比例、对空加成，最低造成 1 点伤害）
 */
export function calcDamage(rawDamage, enemy, { armorPierce = 0, airBonus = 1 } = {}) {
  const effectiveArmor = Math.max(0, (enemy.armor || 0) * (1 - Math.max(0, Math.min(1, armorPierce))));
  const bonus = enemy.flying ? airBonus : 1;
  return Math.max(1, Math.round(rawDamage * bonus - effectiveArmor));
}

/**
 * 施加减速（不叠加，取更强的减速系数与更长剩余时间；飞行怪免疫地面减速）
 */
export function applySlow(enemy, factor, duration) {
  if (!enemy || enemy.flying) return;
  if (factor < enemy.slowFactor || enemy.slowTimer <= 0) {
    enemy.slowFactor = Math.min(enemy.slowFactor, factor);
  }
  enemy.slowTimer = Math.max(enemy.slowTimer, duration);
}

/**
 * 索敌：选择射程内进度最靠前的存活目标
 * 严格红线：绝不索敌 dead / leaked / hp <= 0；炮/冰不打飞行怪
 */
export function pickTarget(tower, towerSpec, range, enemies) {
  const r2 = range * range;
  let best = null;
  let bestDist = -1;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.dead || e.leaked || e.hp <= 0) continue;
    if (e.flying && !towerSpec.canHitAir) continue;
    const dx = e.x - tower.x;
    const dy = e.y - tower.y;
    if (dx * dx + dy * dy <= r2 && e.dist > bestDist) {
      bestDist = e.dist;
      best = e;
    }
  }
  return best;
}

/**
 * 电塔连锁目标选择（从主目标开始，逐跳寻找未命中、射程内、存活的最近敌人）
 */
export function pickChainTargets(primary, maxCount, chainRange, enemies) {
  if (!primary || primary.dead || primary.leaked || primary.hp <= 0) return [];
  const chosen = [primary];
  const seen = new Set([primary.id]);
  const r2 = chainRange * chainRange;
  let cur = primary;

  while (chosen.length < maxCount) {
    let next = null;
    let bestD2 = Infinity;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead || e.leaked || e.hp <= 0 || seen.has(e.id)) continue;
      const dx = e.x - cur.x;
      const dy = e.y - cur.y;
      const d2 = dx * dx + dy * dy;
      if (d2 <= r2 && d2 < bestD2) {
        bestD2 = d2;
        next = e;
      }
    }
    if (!next) break;
    chosen.push(next);
    seen.add(next.id);
    cur = next;
  }
  return chosen;
}

/**
 * 计算拆除塔返还金币
 */
export function calcSellValue(invested) {
  return Math.max(0, Math.round((Number(invested) || 0) * SELL_RATE));
}

/**
 * 过关星级评定（1-3 星：无漏或剩血>=18 为 3 星；>=12 为 2 星；通关 1 星）
 */
export function calcClearStars(lives, maxLives) {
  if (lives <= 0) return 0;
  if (lives >= Math.max(18, maxLives - 2)) return 3;
  if (lives >= Math.ceil(maxLives * 0.6)) return 2;
  return 1;
}
