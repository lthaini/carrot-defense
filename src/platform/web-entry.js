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

// ==================== 微信小游戏首页合规与规则弹窗 ====================
const INFO_DOCS = {
  rules: {
    title: "游戏规则与玩法说明",
    html: `
      <h4>1. 核心目标</h4>
      <p>在 10×16 竖屏棋盘的可建空地上建造并升级防御塔，拦截沿路径行进的怪物，守卫终点大萝卜（初始 20 点生命）。</p>
      <h4>2. 四大基础克制塔（全免费、永不锁定）</h4>
      <ul>
        <li><strong>箭塔</strong>：攻速快、性价比高，可攻击地面与飞行单位。</li>
        <li><strong>炮塔</strong>：范围溅射高伤害，专克重甲与密集怪潮（仅对地）。</li>
        <li><strong>冰塔</strong>：减速控场，延缓高速怪与 Boss 推进（仅对地）。</li>
        <li><strong>电塔</strong>：连锁闪电，对空主力，克制海鸥/乌鸦等飞行怪。</li>
      </ul>
      <h4>3. 漏怪与星级判定</h4>
      <p>普通怪漏过扣 1 血，精英怪扣 3 血，每 10 关 Boss 扣 10 血；满血过关 3 星、剩 ≥15 血 2 星、过关即 1 星。</p>
      <h4>4. 绿色免费承诺</h4>
      <p>纯单机策略体验，仅凭基础 4 塔即可通关全部 40 关，无强制弹窗广告、无充值氪金项目，进度仅保存在本地设备。</p>
    `,
  },
  age: {
    title: "CADPA 适龄提示说明（8+）",
    html: `
      <h4>适用年龄：8 周岁及以上</h4>
      <p>1. 本游戏为卡通像素风格策略塔防休闲游戏，画面明亮简洁，不涉及血腥、暴力、恐怖或不良诱导内容。</p>
      <p>2. 游戏核心为防御塔布局与资源规划，有助于锻炼逻辑思维与空间规划能力，不包含陌生人社交、语音聊天及实时对抗功能。</p>
      <p>3. 本游戏不设游戏内付费充值，所有基础玩法免费开放；请未成年人在家长监护下合理安排游戏时间，注意用眼健康。</p>
    `,
  },
  terms: {
    title: "用户服务协议",
    html: `
      <h4>1. 服务说明</h4>
      <p>欢迎体验《像素塔防 · 四季守卫》。本产品为单机休闲策略小游戏，面向用户提供免费关卡挑战服务。</p>
      <h4>2. 使用规范</h4>
      <p>请合理安排娱乐时间，抵制不良与盗版游戏；请勿对游戏程序进行恶意反编译、篡改或用于未经授权的商业用途。</p>
      <h4>3. 知识产权</h4>
      <p>游戏内原创代码、关卡设计及自绘像素资源归开发者所有；引用的开源素材均遵循 CC0 1.0 公共领域协议。</p>
    `,
  },
  privacy: {
    title: "隐私保护指引",
    html: `
      <h4>1. 信息收集说明</h4>
      <p>本游戏为纯单机运行，<strong>不收集、不上传</strong>您的手机号、通讯录、地理位置、相册等任何个人敏感信息。</p>
      <h4>2. 本地数据存储</h4>
      <p>游戏仅在您的本地设备存储空间中保存关卡星级、上次游玩进度以及「音效/音乐」开关偏好，卸载或清除缓存后即随设备清除。</p>
      <h4>3. 第三方能力</h4>
      <p>如后续在微信小游戏平台接入自愿观看的激励视频广告，将严格遵循微信平台隐私规范，并仅在您主动点击触发时调用。</p>
    `,
  },
};

function openInfoModal(docKey) {
  const doc = INFO_DOCS[docKey];
  if (!doc) return;
  $("infoModalTitle").textContent = doc.title;
  $("infoModalBody").innerHTML = doc.html;
  $("infoModalBody").scrollTop = 0;
  $("infoModal").hidden = false;
}

function closeInfoModal() {
  $("infoModal").hidden = true;
}

$("homeRulesBtn").addEventListener("click", () => openInfoModal("rules"));
$("homeAgeBtn").addEventListener("click", () => openInfoModal("age"));
$("openAgeLink").addEventListener("click", () => openInfoModal("age"));
$("openTermsLink").addEventListener("click", () => openInfoModal("terms"));
$("openPrivacyLink").addEventListener("click", () => openInfoModal("privacy"));
$("closeInfoModalBtn").addEventListener("click", closeInfoModal);
$("okInfoModalBtn").addEventListener("click", closeInfoModal);
$("infoModal").addEventListener("click", (e) => {
  if (e.target === $("infoModal")) closeInfoModal();
});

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
