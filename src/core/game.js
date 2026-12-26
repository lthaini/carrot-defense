/**
 * 纯逻辑游戏状态机（零 DOM / 零 wx / 支持 Node 无头仿真）
 * 核心保障：
 * - 启动时全量校验数据表，坏数据直接拦截
 * - 严格固定步长累加器（FIXED = 1/60s，1x/2x 逐比特确定性）
 * - 修复 Bug-01：hitEnemy 击杀当帧立即置 dead=true 并发放击杀金币，杜绝同帧鞭尸与延迟发钱
 * - 漏怪扣血：普通 1 / 精英 3 / Boss 10（总血 20，漏 1 次 Boss 不直接判败）
 */
import { compactBy } from "../../js/fastpath.js";
import { TOWERS } from "../data/towers.js";
import { ENEMIES } from "../data/enemies.js";
import {
  COLS,
  ROWS,
  TILE,
  CREEK_SPEED_MOD,
  LEVELS_GREYBOX6,
  getLevelById,
} from "../data/levels/greybox6.js";
import { assertValidGameData } from "../data/schema.js";
import {
  waveHpMultiplier,
  calcDamage,
  applySlow,
  applyPoison,
  applyBurn,
  pickTarget,
  pickChainTargets,
  calcSellValue,
  calcClearStars,
} from "./rules.js";

export const FIXED_DT = 1 / 60;
export const PHASE = Object.freeze({
  BUILD: "build",
  WAVE: "wave",
  WON: "won",
  LOST: "lost",
});

// 模块加载即做全量数据校验，坏数据不进游戏
assertValidGameData({ towers: TOWERS, enemies: ENEMIES, levels: LEVELS_GREYBOX6, cols: COLS, rows: ROWS });

/**
 * 将路径格子编译为像素坐标点与累加距离
 */
function buildPathCache(pathTiles, grid) {
  const pts = pathTiles.map(([c, r]) => ({
    c,
    r,
    x: c * TILE + TILE / 2,
    y: r * TILE + TILE / 2,
    isCreek: grid[r][c] === "C",
  }));
  const segLen = [];
  let totalLen = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
    segLen.push(len);
    totalLen += len;
  }
  return { pts, segLen, totalLen };
}

function samplePath(pathCache, dist) {
  const { pts, segLen, totalLen } = pathCache;
  if (dist <= 0) return { x: pts[0].x, y: pts[0].y, isCreek: pts[0].isCreek, done: false };
  if (dist >= totalLen) {
    const last = pts[pts.length - 1];
    return { x: last.x, y: last.y, isCreek: last.isCreek, done: true };
  }
  let acc = 0;
  for (let i = 0; i < segLen.length; i++) {
    const len = segLen[i];
    if (acc + len >= dist) {
      const t = (dist - acc) / len;
      const a = pts[i];
      const b = pts[i + 1];
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        isCreek: t < 0.5 ? a.isCreek : b.isCreek,
        done: false,
      };
    }
    acc += len;
  }
  const last = pts[pts.length - 1];
  return { x: last.x, y: last.y, isCreek: last.isCreek, done: true };
}

export function createGame(levelId = 1, { customLevel = null } = {}) {
  const level = customLevel || getLevelById(levelId);
  const pathCache = buildPathCache(level.pathTiles, level.grid);

  const state = {
    levelId: level.id,
    level,
    pathCache,
    cols: COLS,
    rows: ROWS,
    tile: TILE,
    phase: PHASE.BUILD,
    paused: false,
    speed: 1, // 严格锁定 1 | 2
    acc: 0,
    time: 0,
    wave: 0, // 1-based 当前波次；0 表示尚未开波
    totalWaves: level.waves.length,
    coins: level.startCoins,
    lives: level.maxLives,
    maxLives: level.maxLives,
    kills: 0,
    leaks: 0,
    earnedStars: 0,
    reviveCount: 0,
    nextId: 1,
    towers: [],
    enemies: [],
    projectiles: [],
    arcs: [], // 电塔连锁光弧视觉（仅表现，不影响判定）
    floats: [],
    spawnQueue: [],
    waveClock: 0,
    buildTimer: 5.0,
    events: [],
  };

  const occupied = new Set();

  function tileKey(c, r) {
    return `${c},${r}`;
  }

  function canBuildAt(c, r) {
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return false;
    if (level.grid[r][c] !== ".") return false;
    if (occupied.has(tileKey(c, r))) return false;
    return true;
  }

  function isTowerAllowed(type) {
    return level.allowedTowers.includes(type) && Boolean(TOWERS[type]);
  }

  function buildTower(type, c, r) {
    if (state.paused || state.phase === PHASE.WON || state.phase === PHASE.LOST) {
      return { ok: false, reason: "game_inactive" };
    }
    if (!isTowerAllowed(type)) return { ok: false, reason: "tower_locked" };
    if (!canBuildAt(c, r)) return { ok: false, reason: "tile_blocked" };
    const spec = TOWERS[type];
    const cost = spec.levels[0].cost;
    if (state.coins < cost) return { ok: false, reason: "no_coins" };

    state.coins -= cost;
    const tower = {
      id: state.nextId++,
      type,
      c,
      r,
      x: c * TILE + TILE / 2,
      y: r * TILE + TILE / 2,
      level: 0, // 0, 1, 2 对应 Lv1..Lv3
      invested: cost,
      cooldown: 0,
      angle: 0,
      recoil: 0,
      totalDamage: 0,
    };
    state.towers.push(tower);
    occupied.add(tileKey(c, r));
    state.events.push({ type: "build", towerId: tower.id, towerType: type, c, r });
    return { ok: true, tower };
  }

  function upgradeTower(towerId) {
    if (state.paused || state.phase === PHASE.WON || state.phase === PHASE.LOST) {
      return { ok: false, reason: "game_inactive" };
    }
    const tower = state.towers.find((t) => t.id === towerId);
    if (!tower) return { ok: false, reason: "not_found" };
    const spec = TOWERS[tower.type];
    if (tower.level + 1 >= spec.levels.length) return { ok: false, reason: "max_level" };
    const cost = spec.levels[tower.level + 1].cost;
    if (state.coins < cost) return { ok: false, reason: "no_coins" };

    state.coins -= cost;
    tower.level += 1;
    tower.invested += cost;
    state.events.push({ type: "upgrade", towerId: tower.id, level: tower.level + 1 });
    return { ok: true, tower };
  }

  function sellTower(towerId) {
    if (state.paused || state.phase === PHASE.WON || state.phase === PHASE.LOST) {
      return { ok: false, reason: "game_inactive" };
    }
    const idx = state.towers.findIndex((t) => t.id === towerId);
    if (idx === -1) return { ok: false, reason: "not_found" };
    const tower = state.towers[idx];
    const refund = calcSellValue(tower.invested);
    state.coins += refund;
    state.towers.splice(idx, 1);
    occupied.delete(tileKey(tower.c, tower.r));
    state.events.push({ type: "sell", towerId: tower.id, refund, c: tower.c, r: tower.r });
    return { ok: true, refund };
  }

  function startNextWave() {
    if (state.paused || state.phase !== PHASE.BUILD) return { ok: false, reason: "not_build_phase" };
    if (state.wave >= state.totalWaves) return { ok: false, reason: "no_more_waves" };

    const waveDef = level.waves[state.wave];
    const mult = waveHpMultiplier(level.hpScale, state.wave);
    state.wave += 1;
    state.phase = PHASE.WAVE;
    state.waveClock = 0;
    state.spawnQueue = [];

    let cursor = 0;
    for (const g of waveDef.groups) {
      cursor += g.delay || 0;
      for (let i = 0; i < g.count; i++) {
        state.spawnQueue.push({
          time: cursor + i * g.interval,
          type: g.type,
          hpMult: mult,
        });
      }
      cursor += Math.max(0, (g.count - 1) * g.interval) + 0.6;
    }
    state.spawnQueue.sort((a, b) => a.time - b.time);
    state.events.push({ type: "wave_start", wave: state.wave });
    return { ok: true, wave: state.wave };
  }

  function setSpeed(nextSpeed) {
    state.speed = nextSpeed === 2 ? 2 : 1;
    return state.speed;
  }

  function setPaused(flag) {
    if (state.phase === PHASE.WON || state.phase === PHASE.LOST) return state.paused;
    state.paused = Boolean(flag);
    return state.paused;
  }

  /**
   * 局中复活（纯逻辑接口：豆丁复核定版限每局 1 次、复活金币上限 150）
   */
  function revive(bonusCoins = 120, restoreLives = 10) {
    if (state.phase !== PHASE.LOST) return { ok: false, reason: "not_lost" };
    if (state.reviveCount >= 1) return { ok: false, reason: "revive_limit_reached" };
    state.lives = Math.min(state.maxLives, Math.max(1, restoreLives));
    state.coins += Math.min(150, Math.max(0, bonusCoins));
    state.enemies.length = 0;
    state.projectiles.length = 0;
    state.spawnQueue.length = 0;
    state.phase = PHASE.BUILD;
    state.paused = false;
    state.buildTimer = 4.0;
    state.reviveCount += 1;
    state.wave = Math.max(0, state.wave - 1);
    state.events.push({ type: "revive", lives: state.lives, coins: state.coins });
    return { ok: true };
  }

  /**
   * 命中敌人结算（核心修复 Bug-01：血量 <= 0 当帧立即置 dead = true 并发钱）
   */
  function hitEnemy(enemy, rawDamage, opts = {}) {
    if (!enemy || enemy.dead || enemy.leaked || enemy.hp <= 0) return 0;
    const dmg = calcDamage(rawDamage, enemy, opts);
    enemy.hp -= dmg;
    enemy.hitFlash = 0.12;
    if (opts.tower) opts.tower.totalDamage += dmg;

    if (opts.slowFactor && opts.slowDuration) {
      applySlow(enemy, opts.slowFactor, opts.slowDuration);
    }
    if (opts.poisonDps && opts.poisonDuration) {
      applyPoison(enemy, opts.poisonDps, opts.poisonDuration, opts.maxStacks || 3);
    }
    if (opts.burnDps && opts.burnDuration) {
      applyBurn(enemy, opts.burnDps, opts.burnDuration);
    }
    if (!opts.silentHit) {
      state.events.push({ type: "hit", enemyId: enemy.id, dmg });
    }

    if (enemy.hp <= 0) {
      enemy.hp = 0;
      enemy.dead = true;
      if (!enemy.rewarded) {
        enemy.rewarded = true;
        state.coins += enemy.reward;
        state.kills += 1;
        state.floats.push({
          x: enemy.x,
          y: enemy.y - 12,
          text: `+${enemy.reward}`,
          color: "#FFE074",
          life: 0.7,
        });
        state.events.push({ type: "kill", enemyId: enemy.id, reward: enemy.reward });
      }
    }
    return dmg;
  }

  function spawnEnemy(type, hpMult) {
    const spec = ENEMIES[type];
    const start = pathCache.pts[0];
    const maxHp = Math.max(1, Math.round(spec.hp * hpMult));
    state.enemies.push({
      id: state.nextId++,
      type,
      tier: spec.tier,
      flying: spec.flying,
      hp: maxHp,
      maxHp,
      speed: spec.speed,
      armor: spec.armor,
      reward: spec.reward,
      leak: spec.leak,
      radius: spec.radius,
      x: start.x,
      y: start.y,
      dist: 0,
      slowFactor: 1,
      slowTimer: 0,
      poisonStacks: 0,
      poisonDpsPerStack: 0,
      poisonTimer: 0,
      burnDps: 0,
      burnTimer: 0,
      dotCarry: 0,
      poisonResist: state.level.season === "swamp",
      hitFlash: 0,
      dead: false,
      leaked: false,
      rewarded: false,
    });
    if (spec.tier === "boss") {
      state.events.push({ type: "boss_spawn", enemyType: type });
    }
  }

  function stepOnce(dt) {
    if (state.paused || state.phase === PHASE.WON || state.phase === PHASE.LOST) return;
    state.time += dt;

    // 1. 表现特效衰减（不影响逻辑判定）
    for (let i = 0; i < state.arcs.length; i++) state.arcs[i].life -= dt;
    compactBy(state.arcs, (a) => a.life > 0);
    for (let i = 0; i < state.floats.length; i++) {
      state.floats[i].life -= dt;
      state.floats[i].y -= 24 * dt;
    }
    compactBy(state.floats, (f) => f.life > 0);

    // 2. 刷怪队列
    if (state.phase === PHASE.WAVE) {
      state.waveClock += dt;
      let idx = 0;
      while (idx < state.spawnQueue.length && state.spawnQueue[idx].time <= state.waveClock) {
        const item = state.spawnQueue[idx];
        spawnEnemy(item.type, item.hpMult);
        idx++;
      }
      if (idx > 0) state.spawnQueue.splice(0, idx);
    } else if (state.phase === PHASE.BUILD && state.wave > 0) {
      // 第 1 波前由玩家点击开战；第 2 波起自动倒计时（也可随时提前点开波）
      state.buildTimer -= dt;
      if (state.buildTimer <= 0) {
        startNextWave();
      }
    }

    // 3. 敌人沿路径移动（含减速与春溪段 20% 减速）
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (e.dead || e.leaked) continue;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        if (e.slowTimer <= 0) {
          e.slowTimer = 0;
          e.slowFactor = 1;
        }
      }
      // 持续伤害结算（毒叠层 + 燃烧，无视护甲，累积满 1 点立即结算）
      let dotDps = 0;
      if (e.poisonTimer > 0 && e.poisonStacks > 0) {
        dotDps += e.poisonStacks * e.poisonDpsPerStack;
        e.poisonTimer = Math.max(0, e.poisonTimer - dt);
        if (e.poisonTimer <= 0) {
          e.poisonStacks = 0;
          e.poisonDpsPerStack = 0;
        }
      }
      if (e.burnTimer > 0 && e.burnDps > 0) {
        dotDps += e.burnDps;
        e.burnTimer = Math.max(0, e.burnTimer - dt);
        if (e.burnTimer <= 0) e.burnDps = 0;
      }
      if (dotDps > 0) {
        e.dotCarry += dotDps * dt;
        if (e.dotCarry >= 1) {
          const tickDmg = Math.floor(e.dotCarry);
          e.dotCarry -= tickDmg;
          hitEnemy(e, tickDmg, { ignoreArmor: true, silentHit: true });
          if (e.dead) continue;
        }
      }

      const curPos = samplePath(pathCache, e.dist);
      const terrainMod = !e.flying && curPos.isCreek ? CREEK_SPEED_MOD : 1;
      const moveSpeed = e.speed * e.slowFactor * terrainMod;
      e.dist += moveSpeed * dt;

      const nextPos = samplePath(pathCache, e.dist);
      e.x = nextPos.x;
      e.y = nextPos.y;

      if (nextPos.done) {
        e.leaked = true;
        state.leaks += 1;
        state.lives = Math.max(0, state.lives - e.leak);
        state.events.push({ type: "leak", enemyId: e.id, leak: e.leak, lives: state.lives });
        if (state.lives <= 0) {
          state.phase = PHASE.LOST;
          state.events.push({ type: "lost", wave: state.wave });
          return;
        }
      }
    }

    // 4. 塔索敌与开火
    for (let i = 0; i < state.towers.length; i++) {
      const t = state.towers[i];
      if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 5);
      if (t.cooldown > 0) t.cooldown = Math.max(0, t.cooldown - dt);
      if (t.cooldown > 0) continue;

      const spec = TOWERS[t.type];
      const lv = spec.levels[t.level];
      const target = pickTarget(t, spec, lv.range, state.enemies);
      if (!target) continue;

      t.angle = Math.atan2(target.y - t.y, target.x - t.x);
      t.cooldown = lv.cooldown;
      t.recoil = 1;
      state.events.push({ type: "fire", towerType: t.type });

      if (t.type === "tesla") {
        // 电塔：瞬发连锁电击（支持对空 + 对空加成）
        const chain = pickChainTargets(target, lv.chainCount, lv.chainRange, state.enemies);
        let prevX = t.x;
        let prevY = t.y - 10;
        for (let k = 0; k < chain.length; k++) {
          const victim = chain[k];
          const falloff = k === 0 ? 1 : Math.pow(0.7, k);
          hitEnemy(victim, lv.damage * falloff, { airBonus: lv.airBonus, tower: t });
          state.arcs.push({ x1: prevX, y1: prevY, x2: victim.x, y2: victim.y, life: 0.16 });
          prevX = victim.x;
          prevY = victim.y;
        }
      } else {
        // 箭 / 炮 / 冰 / 毒 / 狙击 / 火：发射弹道
        state.projectiles.push({
          id: state.nextId++,
          towerId: t.id,
          towerType: t.type,
          x: t.x,
          y: t.y - 8,
          tx: target.x,
          ty: target.y,
          targetId: target.id,
          speed: lv.projSpeed,
          damage: lv.damage,
          splash: lv.splash || 0,
          armorPierce: lv.armorPierce || 0,
          slowFactor: lv.slowFactor || 0,
          slowDuration: lv.slowDuration || 0,
          poisonDps: lv.poisonDps || 0,
          poisonDuration: lv.poisonDuration || 0,
          maxStacks: lv.maxStacks || 3,
          burnDps: lv.burnDps || 0,
          burnDuration: lv.burnDuration || 0,
          canHitAir: spec.canHitAir,
          done: false,
        });
      }
    }

    // 5. 弹道飞行与命中结算
    for (let i = 0; i < state.projectiles.length; i++) {
      const p = state.projectiles[i];
      if (p.done) continue;
      const target = state.enemies.find((e) => e.id === p.targetId && !e.dead && !e.leaked);
      if (target) {
        p.tx = target.x;
        p.ty = target.y;
      }
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const dist = Math.hypot(dx, dy);
      const stepDist = p.speed * dt;
      if (dist <= stepDist + 4) {
        p.done = true;
        const ownerTower = state.towers.find((t) => t.id === p.towerId);
        if (p.splash > 0) {
          const r2 = p.splash * p.splash;
          for (let j = 0; j < state.enemies.length; j++) {
            const e = state.enemies[j];
            if (e.dead || e.leaked) continue;
            if (e.flying && !p.canHitAir) continue;
            const ex = e.x - p.tx;
            const ey = e.y - p.ty;
            if (ex * ex + ey * ey <= r2) {
              hitEnemy(e, p.damage, {
                armorPierce: p.armorPierce,
                slowFactor: p.slowFactor,
                slowDuration: p.slowDuration,
                poisonDps: p.poisonDps,
                poisonDuration: p.poisonDuration,
                maxStacks: p.maxStacks,
                burnDps: p.burnDps,
                burnDuration: p.burnDuration,
                tower: ownerTower,
              });
            }
          }
        } else if (target) {
          hitEnemy(target, p.damage, {
            armorPierce: p.armorPierce,
            slowFactor: p.slowFactor,
            slowDuration: p.slowDuration,
            poisonDps: p.poisonDps,
            poisonDuration: p.poisonDuration,
            maxStacks: p.maxStacks,
            burnDps: p.burnDps,
            burnDuration: p.burnDuration,
            tower: ownerTower,
          });
        }
      } else {
        p.x += (dx / dist) * stepDist;
        p.y += (dy / dist) * stepDist;
      }
    }

    // 6. 原地清理尸体、已漏怪与已结算弹道
    compactBy(state.enemies, (e) => !e.dead && !e.leaked);
    compactBy(state.projectiles, (p) => !p.done);

    // 7. 波次结算与胜负判定
    if (state.phase === PHASE.WAVE && state.spawnQueue.length === 0 && state.enemies.length === 0) {
      const bonus = level.waves[state.wave - 1]?.bonus || 0;
      if (bonus > 0) state.coins += bonus;
      state.events.push({ type: "wave_clear", wave: state.wave, bonus });

      if (state.wave >= state.totalWaves) {
        state.phase = PHASE.WON;
        state.earnedStars = calcClearStars(state.lives, state.maxLives);
        state.events.push({ type: "won", stars: state.earnedStars, lives: state.lives });
      } else {
        state.phase = PHASE.BUILD;
        state.buildTimer = 4.5;
      }
    }
  }

  /**
   * 严格固定步长累加器：任意 realDt 与 1x/2x 倍速下保证完全相同的 FIXED_DT 步进序列
   */
  function step(realDt) {
    if (state.paused || state.phase === PHASE.WON || state.phase === PHASE.LOST) return 0;
    const clamped = Math.max(0, Math.min(0.1, Number(realDt) || 0));
    state.acc += clamped * state.speed;
    let steps = 0;
    while (state.acc >= FIXED_DT) {
      stepOnce(FIXED_DT);
      state.acc -= FIXED_DT;
      steps++;
      if (state.phase === PHASE.WON || state.phase === PHASE.LOST) {
        state.acc = 0;
        break;
      }
    }
    return steps;
  }

  function flushEvents() {
    const out = state.events.slice();
    state.events.length = 0;
    return out;
  }

  return {
    state,
    canBuildAt,
    isTowerAllowed,
    buildTower,
    upgradeTower,
    sellTower,
    startNextWave,
    setSpeed,
    setPaused,
    revive,
    hitEnemy,
    stepOnce,
    step,
    flushEvents,
  };
}
