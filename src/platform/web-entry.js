/**
 * Web 入口与交互绑定（像素风主菜单 + 独立全屏选关界面 + 10x16 战斗界面）
 */
import { createGame, PHASE } from "../core/game.js";
import { TOWERS } from "../data/towers.js";
import { LEVELS_40 as LEVELS_GREYBOX6, CHAPTERS_40, COLS, ROWS, TILE } from "../data/levels/greybox6.js";
import { buildHudViewModel } from "../ui/hudvm.js";
import { renderGame, loadPixelSprites } from "../render/render.js";
import { loadSave, writeSave, recordLevelStars, getTotalStars } from "../platform/storage.js";
import { createPlatformAdapter } from "../platform/adapter.js";
import { createAudioEngine } from "../platform/audio.js";
import { calcSellValue } from "../core/rules.js";

const $ = (id) => document.getElementById(id);

const adapter = createPlatformAdapter({
  doubleStarAdId: "", // 广告 ID 为空时所有广告入口自动隐藏
  reviveAdId: "",
});

const { save } = loadSave(window.localStorage);
const sprites = loadPixelSprites();
const audio = createAudioEngine({
  soundEnabled: save.soundEnabled,
  musicEnabled: save.musicEnabled,
});

let currentScreen = "home"; // "home" | "levels" | "game"
let game = createGame(save.lastLevelId || 1);

const uiState = {
  selectedType: null,
  selectedTowerId: null,
  hover: null,
  canBuildHover: false,
  toastTimer: 0,
};

const canvas = $("board");
const ctx = canvas.getContext("2d");
canvas.width = COLS * TILE;
canvas.height = ROWS * TILE;

function showToast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(uiState.toastTimer);
  uiState.toastTimer = setTimeout(() => el.classList.remove("show"), 1800);
}

function clearSelection() {
  uiState.selectedType = null;
  uiState.selectedTowerId = null;
  uiState.hover = null;
  syncInspect();
  syncHud();
}

function syncHomeScreen() {
  const totalStars = getTotalStars(save);
  $("homeTotalStars").textContent = String(totalStars);
  const resumeId = save.lastLevelId || 1;
  const lv = LEVELS_GREYBOX6.find((l) => l.id === resumeId) || LEVELS_GREYBOX6[0];
  $("homeStartBtn").textContent = totalStars > 0 ? `继续 第${lv.id}关` : "开始游戏";
}

function renderLevelsScreen() {
  $("levelsTotalStars").textContent = String(getTotalStars(save));
  const container = $("levelChapters");
  container.innerHTML = "";

  const BOSS_IDS = new Set([10, 20, 30, 40]);
  const ELITE_IDS = new Set([8, 16, 23, 29, 32, 34, 37, 39]);

  for (const ch of CHAPTERS_40) {
    const levels = LEVELS_GREYBOX6.filter((l) => l.id >= ch.range[0] && l.id <= ch.range[1]);
    const block = document.createElement("div");
    block.className = "chapter-block";
    block.innerHTML = `<div class="chapter-head ${ch.id}"><span>${ch.title}</span><span>${levels.length} 关</span></div>`;

    const grid = document.createElement("div");
    grid.className = "chapter-grid";

    for (const lv of levels) {
      const stars = save.levelStars[lv.id] || 0;
      const isBoss = BOSS_IDS.has(lv.id);
      const isElite = ELITE_IDS.has(lv.id);
      const shortName = lv.name.replace(/^第\d+关\s*·\s*/, "");

      const card = document.createElement("button");
      card.type = "button";
      card.className =
        "level-tile-card" +
        (isBoss ? " is-boss" : "") +
        (lv.id === save.lastLevelId ? " is-current" : "");

      const badgeHtml = isBoss
        ? `<span class="tile-badge boss">BOSS</span>`
        : isElite
        ? `<span class="tile-badge elite">精英</span>`
        : "";

      card.innerHTML = `
        <div class="tile-top">
          <span class="tile-num">第 ${lv.id} 关</span>
          ${badgeHtml}
        </div>
        <div class="tile-name">${shortName}</div>
        <div class="tile-foot">
          <span class="tile-stars">${"★".repeat(Math.min(3, stars))}${"☆".repeat(Math.max(0, 3 - Math.min(3, stars)))}</span>
          <span>${lv.waves.length}波</span>
        </div>
      `;
      card.addEventListener("click", () => startLevel(lv.id));
      grid.appendChild(card);
    }

    block.appendChild(grid);
    container.appendChild(block);
  }
}

function showScreen(name) {
  currentScreen = name;
  $("screenHome").hidden = name !== "home";
  $("screenLevels").hidden = name !== "levels";
  $("screenGame").hidden = name !== "game";

  if (name === "home") {
    if (game.state.phase === PHASE.WAVE) game.setPaused(true);
    syncHomeScreen();
  } else if (name === "levels") {
    if (game.state.phase === PHASE.WAVE) game.setPaused(true);
    renderLevelsScreen();
  } else if (name === "game") {
    syncHud();
    syncInspect();
    syncLevelTip();
  }
}

function syncLevelTip() {
  const bar = $("levelTip");
  const text = $("levelTipText");
  if (!bar || !text) return;
  if (game.state.level.tip) {
    text.textContent = game.state.level.tip;
    bar.hidden = false;
  } else {
    bar.hidden = true;
  }
}

function syncSettingsUi() {
  const sBtn = $("toggleSoundBtn");
  const mBtn = $("toggleMusicBtn");
  if (sBtn) {
    sBtn.textContent = save.soundEnabled ? "开启" : "关闭";
    sBtn.className = save.soundEnabled ? "px-btn px-btn-primary" : "px-btn";
  }
  if (mBtn) {
    mBtn.textContent = save.musicEnabled ? "开启" : "关闭";
    mBtn.className = save.musicEnabled ? "px-btn px-btn-primary" : "px-btn";
  }
}

function openSettings() {
  syncSettingsUi();
  $("restartBtn").hidden = currentScreen !== "game";
  $("settingsModal").hidden = false;
}

function startLevel(levelId) {
  game = createGame(levelId);
  save.lastLevelId = game.state.levelId;
  writeSave(window.localStorage, save);
  audio.setTheme(game.state.level.season);
  audio.unlock();
  $("resultModal").hidden = true;
  $("settingsModal").hidden = true;
  clearSelection();
  showScreen("game");
  showToast(`已进入 ${game.state.level.name}`);
}

function buildTowerCards() {
  const wrap = $("towerCards");
  wrap.innerHTML = "";
  const vm = buildHudViewModel(game.state, adapter);
  for (const card of vm.cards) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "px-card";
    btn.dataset.towerId = card.id;
    btn.innerHTML = `
      <span class="px-card-icon"><img src="assets/sprites/tower_${card.id}_lv1.png" alt="${card.name}" /></span>
      <span class="px-card-name">${card.name}</span>
      <span class="px-card-cost"><i class="px-coin"></i>${card.unlocked ? card.cost : "未解锁"}</span>
    `;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (btn.disabled) return;
      uiState.selectedTowerId = null;
      uiState.selectedType = uiState.selectedType === card.id ? null : card.id;
      syncInspect();
      syncHud();
    });
    wrap.appendChild(btn);
  }
}

function syncHud() {
  const vm = buildHudViewModel(game.state, adapter);
  $("levelTitle").textContent = vm.levelName;
  $("livesVal").textContent = `${vm.lives}/${vm.maxLives}`;
  $("coinsVal").textContent = String(vm.coins);
  $("waveVal").textContent = vm.waveText;
  $("totalStarsVal").textContent = String(getTotalStars(save));

  const waveBtn = $("waveBtn");
  waveBtn.textContent = vm.waveBtnText;
  waveBtn.disabled = vm.waveBtnDisabled;

  const speedBtn = $("speedBtn");
  speedBtn.textContent = `倍速 ${vm.speedText}`;
  speedBtn.disabled = vm.over;

  const pauseBtn = $("pauseBtn");
  pauseBtn.textContent = vm.pauseText;
  pauseBtn.setAttribute("aria-pressed", String(vm.paused));
  pauseBtn.disabled = vm.over;

  const buttons = $("towerCards").querySelectorAll(".px-card");
  buttons.forEach((btn, idx) => {
    const c = vm.cards[idx];
    if (!c) return;
    btn.disabled = c.disabled;
    btn.classList.toggle("active", uiState.selectedType === c.id);
    btn.classList.toggle("locked", !c.unlocked);
    const costEl = btn.querySelector(".px-card-cost");
    if (costEl) {
      costEl.innerHTML = c.unlocked ? `<i class="px-coin"></i>${c.cost}` : "未解锁";
    }
  });
}

function syncInspect() {
  const pop = $("inspectPop");
  const over = game.state.phase === PHASE.WON || game.state.phase === PHASE.LOST;
  const tower = game.state.towers.find((t) => t.id === uiState.selectedTowerId);
  if (!tower) {
    pop.hidden = true;
    return;
  }
  const spec = TOWERS[tower.type];
  const lv = spec.levels[tower.level];
  const nextLv = spec.levels[tower.level + 1] || null;
  const refund = calcSellValue(tower.invested);

  $("insName").textContent = spec.name;
  $("insLv").textContent = `Lv.${tower.level + 1}`;
  $("insDmg").textContent = `伤 ${lv.damage}`;
  $("insRange").textContent = `程 ${lv.range}`;
  $("insTag").textContent = spec.canHitAir ? "对空" : "仅地面";

  const upBtn = $("upBtn");
  if (nextLv) {
    upBtn.innerHTML = `升级 <i class="px-coin"></i>${nextLv.cost}`;
    upBtn.disabled = over || game.state.paused || game.state.coins < nextLv.cost;
  } else {
    upBtn.textContent = "已满级";
    upBtn.disabled = true;
  }

  const sellBtn = $("sellBtn");
  sellBtn.innerHTML = `拆除 +${refund}`;
  sellBtn.disabled = over || game.state.paused;

  pop.hidden = false;
}

function showResultModal(won) {
  const modal = $("resultModal");
  const title = $("resultTitle");
  const desc = $("resultDesc");
  const starsEl = $("resultStars");

  if (won) {
    const stars = game.state.earnedStars;
    recordLevelStars(save, game.state.levelId, stars);
    writeSave(window.localStorage, save);
    title.textContent = "防线告捷！";
    starsEl.textContent = "★".repeat(stars) + "☆".repeat(Math.max(0, 3 - stars));
    desc.textContent = `剩余萝卜血量 ${game.state.lives}/${game.state.maxLives} · 击杀 ${game.state.kills} · 剩余金币 ${game.state.coins}`;
  } else {
    title.textContent = "防线失守";
    starsEl.textContent = "☆☆☆";
    desc.textContent = `坚守至第 ${game.state.wave}/${game.state.totalWaves} 波 · 击杀 ${game.state.kills}`;
  }

  const idx = LEVELS_GREYBOX6.findIndex((l) => l.id === game.state.levelId);
  const nextLv = LEVELS_GREYBOX6[idx + 1];
  const nextBtn = $("nextLevelBtn");
  nextBtn.hidden = !won || !nextLv;
  if (nextLv) {
    nextBtn.onclick = () => startLevel(nextLv.id);
  }

  modal.hidden = false;
  syncHud();
  syncInspect();
}

function getTileFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
  const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
  return { c: Math.floor(x / TILE), r: Math.floor(y / TILE) };
}

// ===== 主菜单、设置 & 选关按钮事件 =====
$("homeStartBtn").addEventListener("click", () => { audio.unlock(); startLevel(save.lastLevelId || 1); });
$("homeLevelsBtn").addEventListener("click", () => { audio.unlock(); showScreen("levels"); });
$("homeSettingsBtn").addEventListener("click", openSettings);
$("gameSettingsBtn").addEventListener("click", openSettings);
$("closeSettingsBtn").addEventListener("click", () => { $("settingsModal").hidden = true; });
$("toggleSoundBtn").addEventListener("click", () => {
  save.soundEnabled = audio.setSoundEnabled(!save.soundEnabled);
  writeSave(window.localStorage, save);
  syncSettingsUi();
});
$("toggleMusicBtn").addEventListener("click", () => {
  save.musicEnabled = audio.setMusicEnabled(!save.musicEnabled);
  writeSave(window.localStorage, save);
  syncSettingsUi();
});
$("levelsBackHomeBtn").addEventListener("click", () => showScreen("home"));
$("levelBtn").addEventListener("click", () => showScreen("levels"));
$("resultLevelsBtn").addEventListener("click", () => {
  $("resultModal").hidden = true;
  showScreen("levels");
});

// ===== 战斗画布交互 =====
canvas.addEventListener("pointermove", (e) => {
  if (!uiState.selectedType) {
    uiState.hover = null;
    return;
  }
  const pos = getTileFromEvent(e);
  uiState.hover = pos;
  uiState.canBuildHover = game.canBuildAt(pos.c, pos.r);
});

canvas.addEventListener("pointerleave", () => {
  uiState.hover = null;
});

canvas.addEventListener("click", (e) => {
  e.stopPropagation();
  const { c, r } = getTileFromEvent(e);
  const existing = game.state.towers.find((t) => t.c === c && t.r === r);

  if (existing) {
    uiState.selectedType = null;
    uiState.selectedTowerId = uiState.selectedTowerId === existing.id ? null : existing.id;
    syncInspect();
    syncHud();
    return;
  }

  if (uiState.selectedType) {
    const res = game.buildTower(uiState.selectedType, c, r);
    if (res.ok) {
      uiState.selectedType = null;
      uiState.hover = null;
      syncHud();
    } else if (res.reason === "no_coins") {
      showToast("金币不足");
    } else if (res.reason === "tile_blocked") {
      showToast("该格不可建造");
    }
    return;
  }

  if (uiState.selectedTowerId !== null) {
    uiState.selectedTowerId = null;
    syncInspect();
  }
});

canvas.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  clearSelection();
});

// 碰窗口外任意位置自动收起选中塔浮层
document.addEventListener("pointerdown", (e) => {
  const pop = $("inspectPop");
  if (!pop.hidden && !pop.contains(e.target) && e.target !== canvas) {
    uiState.selectedTowerId = null;
    syncInspect();
  }
});

$("closeTipBtn").addEventListener("click", () => {
  $("levelTip").hidden = true;
});

$("closeInspectBtn").addEventListener("click", () => {
  uiState.selectedTowerId = null;
  syncInspect();
});

$("upBtn").addEventListener("click", () => {
  if (uiState.selectedTowerId === null) return;
  const res = game.upgradeTower(uiState.selectedTowerId);
  if (res.ok) {
    showToast(`升级成功 Lv.${res.tower.level + 1}`);
    syncInspect();
    syncHud();
  } else if (res.reason === "no_coins") {
    showToast("金币不足");
  }
});

$("sellBtn").addEventListener("click", () => {
  if (uiState.selectedTowerId === null) return;
  const res = game.sellTower(uiState.selectedTowerId);
  if (res.ok) {
    showToast(`已拆除，返还 +${res.refund} 金`);
    uiState.selectedTowerId = null;
    syncInspect();
    syncHud();
  }
});

$("waveBtn").addEventListener("click", () => {
  const res = game.startNextWave();
  if (res.ok) syncHud();
});

$("speedBtn").addEventListener("click", () => {
  game.setSpeed(game.state.speed === 1 ? 2 : 1);
  syncHud();
});

$("pauseBtn").addEventListener("click", () => {
  game.setPaused(!game.state.paused);
  syncHud();
  syncInspect();
});

$("retryBtn").addEventListener("click", () => startLevel(game.state.levelId));
$("restartBtn").addEventListener("click", () => startLevel(game.state.levelId));

window.addEventListener("keydown", (e) => {
  if (currentScreen !== "game") return;
  if (e.key === "Escape") {
    if (uiState.selectedType || uiState.selectedTowerId !== null) {
      clearSelection();
    } else if (game.state.paused) {
      game.setPaused(false);
      syncHud();
      syncInspect();
    }
  } else if (e.key === "p" || e.key === "P") {
    game.setPaused(!game.state.paused);
    syncHud();
    syncInspect();
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && currentScreen === "game" && game.state.phase === PHASE.WAVE && !game.state.paused) {
    game.setPaused(true);
    syncHud();
    syncInspect();
  }
});

buildTowerCards();
showScreen("home");

let lastTs = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - lastTs) / 1000);
  lastTs = now;

  if (currentScreen === "game") {
    game.step(dt);
    const events = game.flushEvents();
    if (events.length > 0) {
      syncHud();
      if (uiState.selectedTowerId !== null) syncInspect();
      for (const ev of events) {
        if (ev.type === "fire" || ev.type === "hit" || ev.type === "kill" || ev.type === "leak" || ev.type === "boss_spawn" || ev.type === "won") {
          audio.playSfx(ev.type, ev);
        }
        if (ev.type === "won") showResultModal(true);
        if (ev.type === "lost") showResultModal(false);
      }
    }
    renderGame(ctx, game.state, uiState, sprites);
  }

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
