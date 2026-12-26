/**
 * 纯函数战斗与经济规则（零 DOM / 零 wx / 零副作用）
 * 支持：对空过滤、护甲破甲、减速、电塔连锁、毒塔叠层（上限3层）、火塔燃烧、狙击优先高血
 */
export const SELL_RATE = 0.75;

export function waveHpMultiplier(levelHpScale, waveIndex) {
  const w = Math.max(0, Number(waveIndex) || 0);
  return levelHpScale * (1 + 0.14 * w);
}

export function calcDamage(rawDamage, enemy, { armorPierce = 0, airBonus = 1, ignoreArmor = false } = {}) {
  const effectiveArmor = ignoreArmor
    ? 0
    : Math.max(0, (enemy.armor || 0) * (1 - Math.max(0, Math.min(1, armorPierce))));
  const bonus = enemy.flying ? airBonus : 1;
  return Math.max(1, Math.round(rawDamage * bonus - effectiveArmor));
}

export function applySlow(enemy, factor, duration) {
  if (!enemy || enemy.flying) return;
  if (factor < enemy.slowFactor || enemy.slowTimer <= 0) {
    enemy.slowFactor = Math.min(enemy.slowFactor, factor);
  }
  enemy.slowTimer = Math.max(enemy.slowTimer, duration);
}

/**
 * 施加毒伤叠层（最多叠 maxStacks=3 层，刷新持续时间，毒抗怪减半）
 */
export function applyPoison(enemy, dps, duration, maxStacks = 3) {
  if (!enemy || enemy.flying) return;
  const resist = enemy.poisonResist ? 0.5 : 1;
  enemy.poisonStacks = Math.min(maxStacks, (enemy.poisonStacks || 0) + 1);
  enemy.poisonDpsPerStack = Math.max(enemy.poisonDpsPerStack || 0, dps * resist);
  enemy.poisonTimer = Math.max(enemy.poisonTimer || 0, duration);
}

/**
 * 施加燃烧 DOT（取高 DPS，刷新持续时间，无视护甲）
 */
export function applyBurn(enemy, dps, duration) {
  if (!enemy || enemy.flying) return;
  enemy.burnDps = Math.max(enemy.burnDps || 0, dps);
  enemy.burnTimer = Math.max(enemy.burnTimer || 0, duration);
}

/**
 * 索敌：默认选射程内进度最靠前的存活目标；狙击塔优先选最高血量/Boss/精英
 * 严格红线：绝不索敌 dead / leaked / hp <= 0；炮/冰/毒/火不打飞行怪
 */
export function pickTarget(tower, towerSpec, range, enemies) {
  const r2 = range * range;
  let best = null;
  let bestScore = -1;
  const preferMaxHp = towerSpec.targetPriority === "max_hp";

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.dead || e.leaked || e.hp <= 0) continue;
    if (e.flying && !towerSpec.canHitAir) continue;
    const dx = e.x - tower.x;
    const dy = e.y - tower.y;
    if (dx * dx + dy * dy > r2) continue;

    const score = preferMaxHp
      ? e.hp + (e.tier === "boss" ? 100000 : e.tier === "elite" ? 20000 : 0)
      : e.dist;
    if (score > bestScore) {
      bestScore = score;
      best = e;
    }
  }
  return best;
}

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

export function calcSellValue(invested) {
  return Math.max(0, Math.round((Number(invested) || 0) * SELL_RATE));
}

export function calcClearStars(lives, maxLives) {
  if (lives <= 0) return 0;
  if (lives >= Math.max(18, maxLives - 2)) return 3;
  if (lives >= Math.ceil(maxLives * 0.6)) return 2;
  return 1;
}
