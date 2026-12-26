/**
 * 纯函数 HUD ViewModel（零 DOM 引用，方便 Web 与微信小游戏共用）
 */
import { BASE_TOWER_ORDER as TOWER_ORDER, TOWERS } from "../data/towers.js";
import { PHASE } from "../core/game.js";

export function buildHudViewModel(state, adapter) {
  const over = state.phase === PHASE.WON || state.phase === PHASE.LOST;
  const paused = state.paused;

  const waveBtnDisabled = over || paused || state.phase !== PHASE.BUILD;
  let waveBtnText = "立即开战";
  if (state.phase === PHASE.WAVE) {
    waveBtnText = `第 ${state.wave} 波交战中`;
  } else if (state.phase === PHASE.BUILD && state.wave > 0) {
    waveBtnText = `提前开波 (${Math.ceil(state.buildTimer)}s)`;
  } else if (state.phase === PHASE.WON) {
    waveBtnText = "本关胜利";
  } else if (state.phase === PHASE.LOST) {
    waveBtnText = "防线失守";
  }

  const cards = TOWER_ORDER.map((id) => {
    const spec = TOWERS[id];
    const unlocked = state.level.allowedTowers.includes(id);
    const cost = spec.levels[0].cost;
    const disabled = over || paused || !unlocked || state.coins < cost;
    return {
      id,
      name: spec.name,
      short: spec.short,
      role: spec.role,
      cost,
      unlocked,
      disabled,
      canHitAir: spec.canHitAir,
      color: spec.color,
      accent: spec.accent,
      hotkey: spec.hotkey,
    };
  });

  return {
    levelId: state.levelId,
    levelName: state.level.name,
    lives: state.lives,
    maxLives: state.maxLives,
    coins: state.coins,
    waveText: `${state.wave}/${state.totalWaves}`,
    speedText: `${state.speed}×`,
    pauseText: paused ? "继续" : "暂停",
    over,
    paused,
    waveBtnDisabled,
    waveBtnText,
    cards,
    showDoubleStarAd: Boolean(adapter && adapter.isAdAvailable("doubleStar")),
    showReviveAd: Boolean(adapter && adapter.isAdAvailable("revive")),
  };
}
