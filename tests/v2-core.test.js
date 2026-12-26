import test from "node:test";
import assert from "node:assert/strict";
import { createGame, PHASE, FIXED_DT } from "../src/core/game.js";
import { TOWERS } from "../src/data/towers.js";
import { ENEMIES } from "../src/data/enemies.js";
import { LEVELS_GREYBOX6 } from "../src/data/levels/greybox6.js";
import { validateGameData } from "../src/data/schema.js";
import { loadSave, recordLevelStars, createDefaultSave } from "../src/platform/storage.js";
import { createPlatformAdapter } from "../src/platform/adapter.js";
import { buildHudViewModel } from "../src/ui/hudvm.js";

test("数据表全量校验：6关灰盒合法，坏数据被直接拦截", () => {
  const okRes = validateGameData({ towers: TOWERS, enemies: ENEMIES, levels: LEVELS_GREYBOX6 });
  assert.equal(okRes.ok, true, okRes.errors.join("; "));

  // 制造不连通路径坏数据
  const brokenLevel = structuredClone(LEVELS_GREYBOX6[0]);
  brokenLevel.pathTiles[1] = [9, 15];
  const badRes = validateGameData({ towers: TOWERS, enemies: ENEMIES, levels: [brokenLevel] });
  assert.equal(badRes.ok, false);
  assert.ok(badRes.errors.length > 0);
});

test("Bug-01 修复：击杀当帧立即 dead=true 并发钱，同帧不鞭尸", () => {
  const g = createGame(10);
  const startCoins = g.state.coins;
  // 建 1 座电塔（瞬发）与 1 座箭塔（弹道）覆盖起点附近
  const r1 = g.buildTower("tesla", 2, 2);
  const r2 = g.buildTower("arrow", 3, 2);
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, true);
  const coinsAfterBuild = g.state.coins;
  assert.ok(coinsAfterBuild < startCoins);

  // 手动塞入 1 只 5 血史莱姆在两塔射程内（并保留 1 条未出怪队列防止当帧触发清波奖励）
  g.state.phase = PHASE.WAVE;
  g.state.wave = 1;
  g.state.spawnQueue.push({ time: 99, type: "slime", hpMult: 1 });
  const startPt = g.state.pathCache.pts[1];
  g.state.enemies.push({
    id: 999,
    type: "slime",
    tier: "normal",
    flying: false,
    hp: 5,
    maxHp: 5,
    speed: 10,
    armor: 0,
    reward: 15,
    leak: 1,
    radius: 14,
    x: startPt.x,
    y: startPt.y,
    dist: 60,
    slowFactor: 1,
    slowTimer: 0,
    hitFlash: 0,
    dead: false,
    leaked: false,
    rewarded: false,
  });

  // 仅推进 1 帧
  g.stepOnce(FIXED_DT);
  assert.equal(g.state.kills, 1, "当帧应立即计数击杀");
  assert.equal(g.state.coins, coinsAfterBuild + 15, "当帧应立即发放击杀金币");
  assert.equal(g.state.projectiles.length, 0, "同帧箭塔不得对已死尸体开火鞭尸");
});

test("对空过滤：炮塔与冰塔不打飞行海鸥，箭塔与电塔可打空", () => {
  const g = createGame(15);
  assert.equal(g.buildTower("cannon", 3, 2).ok, true);
  assert.equal(g.buildTower("ice", 3, 3).ok, true);

  g.state.phase = PHASE.WAVE;
  g.state.wave = 1;
  const pt = g.state.pathCache.pts[2];
  g.state.enemies.push({
    id: 888,
    type: "seagull",
    tier: "normal",
    flying: true,
    hp: 100,
    maxHp: 100,
    speed: 1,
    armor: 0,
    reward: 20,
    leak: 1,
    radius: 14,
    x: pt.x,
    y: pt.y,
    dist: 120,
    slowFactor: 1,
    slowTimer: 0,
    hitFlash: 0,
    dead: false,
    leaked: false,
    rewarded: false,
  });

  for (let i = 0; i < 30; i++) g.stepOnce(FIXED_DT);
  assert.equal(g.state.enemies[0].hp, 100, "炮/冰塔不得伤害飞行海鸥");
  assert.equal(g.state.enemies[0].slowTimer, 0, "冰塔不得减速飞行海鸥");

  // 补建电塔后立即命中
  assert.equal(g.buildTower("tesla", 3, 1).ok, true);
  g.stepOnce(FIXED_DT);
  assert.ok(g.state.enemies[0].hp < 100, "电塔必须能命中飞行海鸥");
});

test("漏怪扣血：精英扣 3，第10关 Boss 椰子蟹王扣 10（总血 20 漏 1 次不判败）", () => {
  const g = createGame(10);
  assert.ok(g.state.level.tip && g.state.level.tip.includes("电塔"), "第 10 关必须包含电塔教学提示");
  g.state.phase = PHASE.WAVE;
  g.state.wave = 10;
  const endDist = g.state.pathCache.totalLen - 1;
  g.state.enemies.push({
    id: 777,
    type: "boss_crab_king",
    tier: "boss",
    flying: false,
    hp: 760,
    maxHp: 760,
    speed: 120,
    armor: 10,
    reward: 180,
    leak: 10,
    radius: 26,
    x: 0,
    y: 0,
    dist: endDist,
    slowFactor: 1,
    slowTimer: 0,
    hitFlash: 0,
    dead: false,
    leaked: false,
    rewarded: false,
  });

  g.stepOnce(FIXED_DT);
  assert.equal(g.state.lives, 10, "Boss 椰子蟹王漏怪应扣 10 血");
  assert.notEqual(g.state.phase, PHASE.LOST, "总血 20 漏 1 次 Boss 不应直接判败");
});

test("1x 与 2x 倍速逐比特确定性一致", () => {
  const g1 = createGame(1);
  const g2 = createGame(1);
  g1.buildTower("arrow", 3, 3);
  g2.buildTower("arrow", 3, 3);
  g1.startNextWave();
  g2.startNextWave();
  g2.setSpeed(2);

  // g1 跑 20 秒 (1x)，g2 跑 10 秒 (2x)，物理推进步数完全相同
  for (let i = 0; i < 1200; i++) g1.step(1 / 60);
  for (let i = 0; i < 600; i++) g2.step(1 / 60);

  assert.equal(g1.state.coins, g2.state.coins);
  assert.equal(g1.state.lives, g2.state.lives);
  assert.equal(g1.state.kills, g2.state.kills);
  assert.equal(g1.state.wave, g2.state.wave);
  assert.equal(g1.state.phase, g2.state.phase);
});

test("卖塔可原地重建且金币绝不为负", () => {
  const g = createGame(1);
  const b1 = g.buildTower("arrow", 3, 3);
  assert.equal(b1.ok, true);
  assert.equal(g.canBuildAt(3, 3), false);
  const s = g.sellTower(b1.tower.id);
  assert.equal(s.ok, true);
  assert.equal(g.canBuildAt(3, 3), true, "拆除后原格应立即可重建");
  const b2 = g.buildTower("arrow", 3, 3);
  assert.equal(b2.ok, true);
  assert.ok(g.state.coins >= 0);
});

test("异常路径：损坏存档自动回退、星级只取最高、空广告ID全隐藏、广告中断不发奖", async () => {
  // 1. 损坏存档自动回退
  const brokenStorage = { getItem: () => "{broken json" };
  const { save, recovered } = loadSave(brokenStorage);
  assert.equal(recovered, true);
  assert.equal(save.version, 1);

  // 2. 单关星级只取历史最高不累加
  const s = createDefaultSave();
  recordLevelStars(s, 1, 2);
  recordLevelStars(s, 1, 1);
  assert.equal(s.levelStars[1], 2);
  recordLevelStars(s, 1, 3);
  assert.equal(s.levelStars[1], 3);

  // 3. 空广告 ID 入口全部隐藏
  const emptyAdapter = createPlatformAdapter({ doubleStarAdId: "", reviveAdId: "" });
  const g = createGame(1);
  const vm = buildHudViewModel(g.state, emptyAdapter);
  assert.equal(vm.showDoubleStarAd, false);
  assert.equal(vm.showReviveAd, false);

  // 4. 广告中途关闭/异常绝不发奖不软锁
  const failAdapter = createPlatformAdapter({
    reviveAdId: "adunit-test",
    mockAdHandler: async () => ({ rewarded: false, reason: "closed_early" }),
  });
  const adRes = await failAdapter.showRewardedAd("revive");
  assert.equal(adRes.rewarded, false);
});
