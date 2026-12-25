// 保卫萝卜 V2 · UI 层
// 负责 DOM、输入、循环；不含任何玩法规则（规则在 game.js）。

import {
  TILE, COLS, ROWS, WIDTH, HEIGHT, TOWERS, TOWER_ORDER, MAX_LEVEL, SPEEDS, CARROT_HP, ECONOMY, isBuildableTile,
  WAVES, ENEMIES, WAVE_COUNT,
} from "./data.js";
import {
  createGame, update, placeTower, upgradeTower, sellTower, startWave, togglePause,
  cycleSpeed, upgradeCostOf, towerAt, snapshot, PHASE,
} from "./game.js";
import { statsAt, investedOf } from "./rules.js";
import { buildBackground, drawScene, drawBody } from "./render.js";
import { hudViewModel, applyHudViewModel } from "./hudvm.js";

const $ = (id) => document.getElementById(id);

// ---------------- 音频（WebAudio 现场合成，零素材） ----------------
// 不用任何 .mp3/.wav：全部用振荡器与噪声算出来，所以体积是 0 字节。
const Sfx = (() => {
  let ac = null;
  // 存储可能被禁用（沙盒 iframe、部分隐私模式）。这里一旦抛异常，整个模块加载失败、整站白屏。
  const store = {
    get() { try { return localStorage.getItem("carrot-muted"); } catch (e) { return null; } },
    set(v) { try { localStorage.setItem("carrot-muted", v); } catch (e) { /* 存不了就算了 */ } },
  };
  let muted = store.get() === "1";
  const acx = () => {
    if (!ac) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ac = new C();
    }
    if (ac.state === "suspended") ac.resume();
    return ac;
  };
  function tone(freq, dur = 0.12, type = "square", gain = 0.05, delay = 0, slide = 0) {
    if (muted) return;
    const a = acx();
    if (!a) return;
    const t0 = a.currentTime + delay;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(a.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.03);
  }
  function noise(dur = 0.12, gain = 0.03, delay = 0) {
    if (muted) return;
    const a = acx();
    if (!a) return;
    const len = Math.floor(a.sampleRate * dur);
    const buf = a.createBuffer(1, len, a.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = a.createBufferSource();
    const g = a.createGain();
    const t0 = a.currentTime + delay;
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.buffer = buf;
    src.connect(g).connect(a.destination);
    src.start(t0);
  }
  return {
    shoot() { tone(300, 0.05, "square", 0.022, 0, -140); noise(0.04, 0.012); },
    build() { tone(523, 0.08, "triangle", 0.05); tone(784, 0.09, "triangle", 0.04, 0.06); },
    upgrade() { [523, 659, 784].forEach((f, i) => tone(f, 0.1, "triangle", 0.045, i * 0.055)); },
    sell() { tone(400, 0.1, "triangle", 0.035, 0, -170); },
    wave() { tone(392, 0.13, "sine", 0.05); tone(523, 0.16, "sine", 0.05, 0.11); },
    clear() { [659, 880].forEach((f, i) => tone(f, 0.12, "sine", 0.04, i * 0.08)); },
    leak() { tone(170, 0.32, "sawtooth", 0.07, 0, -70); noise(0.2, 0.035); },
    win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.24, "triangle", 0.05, i * 0.11)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, "sine", 0.055, i * 0.15)); },
    toggle() {
      muted = !muted;
      store.set(muted ? "1" : "0");
      if (!muted) tone(660, 0.1, "triangle", 0.04);
      return muted;
    },
    get muted() { return muted; },
  };
})();

let state = createGame(Date.now() & 0xffff);
let background = null;
let ctx = null;
let canvas = null;
let selectedType = null;
let selectedTowerId = null;
let hover = null;
let hoverOk = false;
let lastTs = 0;
let toastTimer = 0;

// ---------------- 初始化 ----------------
function mount() {
  canvas = $("board");
  canvas.width = WIDTH * (window.devicePixelRatio || 1);
  canvas.height = HEIGHT * (window.devicePixelRatio || 1);
  ctx = canvas.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  background = buildBackground();

  buildShop();
  bindEvents();
  window.__game = {
    get state() { return state; },
    snapshot: () => snapshot(state),
    place: (c, r, t) => placeTower(state, c, r, t),
    upgrade: (id) => upgradeTower(state, id),
    sell: (id) => sellTower(state, id),
    startWave: () => startWave(state),
    togglePause: () => togglePause(state),
    cycleSpeed: () => cycleSpeed(state),
    restart,
    selectType,
    get selectedType() { return selectedType; },
    get selectedTowerId() { return selectedTowerId; },
    setSelectedTower: (id) => { selectedTowerId = id; syncInspect(); },
    refresh: renderHud,
    get muted() { return Sfx.muted; },
    toggleMute: () => Sfx.toggle(),
  };
  renderHud();
  requestAnimationFrame(loop);
}

function buildShop() {
  const shop = $("shop");
  shop.innerHTML = "";
  for (const type of TOWER_ORDER) {
    const def = TOWERS[type];
    const card = document.createElement("button");
    card.className = "card";
    card.dataset.type = type;
    card.innerHTML = `
      <canvas class="icon" width="120" height="120"></canvas>
      <span class="name">${def.name}</span>
      <span class="price">${def.cost}</span>
    `;
    const icon = card.querySelector("canvas");
    const ictx = icon.getContext("2d");
    ictx.setTransform(2, 0, 0, 2, 0, 0);
    ictx.translate(30, 34);
    drawBody(ictx, 0, 0, type, 1, -Math.PI / 2, 0);
    card.addEventListener("click", () => selectType(type));
    shop.appendChild(card);
  }
}

function selectType(type) {
  selectedType = type;
  selectedTowerId = null;
  syncShop();
  syncInspect();
}

function syncShop() {
  document.querySelectorAll(".card").forEach((c) => {
    c.classList.toggle("active", c.dataset.type === selectedType);
  });
}

// ---------------- 输入 ----------------
function bindEvents() {
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerleave", () => { hover = null; });
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    selectedTowerId = null;
    selectedType = null;
    hover = null;
    syncShop();
    syncInspect();
  });

  $("startBtn").addEventListener("click", () => {
    const r = startWave(state);
    if (!r.ok) toast(r.reason);
    else renderHud();
  });
  $("pauseBtn").addEventListener("click", () => {
    const r = togglePause(state);
    if (!r.ok) return;
    // 立即刷新：同步暂停态与塔卡/开波按钮置灰状态
    renderHud();
  });
  $("speedBtn").addEventListener("click", () => {
    const r = cycleSpeed(state);
    if (!r.ok) toast(r.reason);
    else renderHud();
  });
  $("restartBtn").addEventListener("click", () => restart());
  const muteBtn = $("muteBtn");
  if (muteBtn) {
    const paint = () => {
      muteBtn.textContent = Sfx.muted ? "🔇" : "🔊";
      muteBtn.classList.toggle("off", Sfx.muted);
      muteBtn.setAttribute("aria-pressed", Sfx.muted ? "true" : "false");
    };
    paint();
    muteBtn.addEventListener("click", () => { Sfx.toggle(); paint(); });
  }
  $("againBtn").addEventListener("click", () => restart());

  // 切后台/锁屏自动暂停，防止玩家回来时漏怪
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && !state.paused && state.phase === PHASE.WAVE) {
      if (togglePause(state).ok) renderHud();
    }
  });

  // 碰窗口外任意别处自动收起选塔浮层（点棋盘由 onPointerDown 细分处理）
  document.addEventListener("pointerdown", (e) => {
    if (selectedTowerId === null) return;
    const box = $("inspect");
    if (box && box.contains(e.target)) return;
    if (e.target === canvas) return;
    selectedTowerId = null;
    syncInspect();
  });

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("resize", resizeCanvas);
}

function onKeyDown(ev) {
  const over = state.phase === PHASE.WON || state.phase === PHASE.LOST;
  if (ev.key === "r" || ev.key === "R") { restart(); return; }
  if (over) return; // 结束后所有游戏快捷键失效
  const idx = "12345".indexOf(ev.key);
  if (idx >= 0) { selectType(TOWER_ORDER[idx]); return; }
  if (ev.code === "Space") {
    ev.preventDefault();
    if (!state.paused) startWave(state);
    return;
  }
  if (ev.key === "p" || ev.key === "P") {
    if (togglePause(state).ok) renderHud();
    return;
  }
  if (ev.key === "Escape") {
    if (state.paused) {
      togglePause(state);
      renderHud();
    }
    selectedTowerId = null;
    selectedType = null;
    hover = null;
    syncShop();
    syncInspect();
  }
}

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = WIDTH * dpr;
  canvas.height = HEIGHT * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function toLogical(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - rect.left) / rect.width) * WIDTH,
    y: ((ev.clientY - rect.top) / rect.height) * HEIGHT,
  };
}

function cellAt(ev) {
  const p = toLogical(ev);
  const col = Math.floor(p.x / TILE);
  const row = Math.floor(p.y / TILE);
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
  return { col, row };
}

function onPointerMove(ev) {
  const cell = cellAt(ev);
  if (!cell || !selectedType) { hover = null; return; }
  const occupied = towerAt(state, cell.col, cell.row);
  hover = { ...cell, type: occupied ? occupied.type : selectedType };
  hoverOk = Boolean(occupied) || isPlaceable(cell.col, cell.row);
}

function isPlaceable(col, row) {
  // 只做悬停提示，真正的判定在 placeTower 里
  if (towerAt(state, col, row)) return false;
  return canBuild(col, row);
}

const canBuild = isBuildableTile;

function onPointerDown(ev) {
  ev.preventDefault();
  const cell = cellAt(ev);
  if (!cell) return;
  const existing = towerAt(state, cell.col, cell.row);
  if (existing) {
    // 再次点击当前已选中的同一座塔时收起浮层，点其他塔则切换
    if (selectedTowerId === existing.id) {
      selectedTowerId = null;
      syncInspect();
      return;
    }
    selectedTowerId = existing.id;
    selectedType = null;
    syncShop();
    syncInspect();
    return;
  }
  if (!selectedType) {
    // 已有选中塔时碰棋盘别处直接自动收起浮层
    if (selectedTowerId !== null) {
      selectedTowerId = null;
      syncInspect();
      return;
    }
    toast("先在下方选一种塔");
    return;
  }
  const r = placeTower(state, cell.col, cell.row, selectedType);
  if (!r.ok) {
    toast(r.reason);
    return;
  }
  selectedTowerId = r.tower.id;
  // 一次只放一座：放完自动松开，想再建就再点一次塔卡
  selectedType = null;
  hover = null;
  syncShop();
  syncInspect();
}

// ---------------- HUD ----------------
let hudAcc = 0;
const hudPrev = {};

// 写入器集合：把纯视图模型落到真实 DOM。差量由 applyHudViewModel 负责。
const hudWriters = {
  coins: (v) => { $("coins").textContent = v; },
  wave: (v) => { $("wave").textContent = v; },
  hpText: (v) => { $("hpText").textContent = v; },
  hpWidth: (v) => { $("hpFill").style.width = v; },
  hpClass: (v) => { $("hpFill").className = v; },
  speedText: (v) => { $("speedBtn").textContent = v; },
  pauseText: (v) => { $("pauseBtn").textContent = v; },
  speedPressed: (v) => { $("speedBtn").setAttribute("aria-pressed", v); },
  pausePressed: (v) => { $("pauseBtn").setAttribute("aria-pressed", v); },
  startText: (v) => { $("startBtn").textContent = v; },
  startDisabled: (v) => { $("startBtn").disabled = v; },
  pauseDisabled: (v) => { $("pauseBtn").disabled = v; },
  speedDisabled: (v) => { $("speedBtn").disabled = v; },
  banner: (v) => { $("banner").textContent = v; },
  bannerClass: (v) => { $("banner").className = v; },
  nextWave: (v) => { $("nextWave").textContent = v; },
  nextWaveShow: (v) => { $("nextWave").style.display = v; },
  card: (id, item) => {
    const card = document.querySelector(`.card[data-type="${id}"]`);
    if (!card) return;
    card.disabled = item.disabled;
    card.classList.toggle("poor", item.poor);
  },
};

function renderHud() {
  const vm = hudViewModel(state, {
    WAVE_COUNT,
    CARROT_HP,
    nextWave: nextWaveText(),
    banner: bannerText(),
    cardIds: TOWER_ORDER,
    cardCost: (id) => TOWERS[id].cost,
  });
  applyHudViewModel(vm, hudPrev, hudWriters);
  syncInspect();
  renderOverlay();
}

function nextWaveText() {
  if (state.phase !== PHASE.BUILD || state.wave >= WAVES.length) return "";
  // 布防阶段先把下一波告诉玩家：这波是"该攒钱升级"还是"该补一座冰塔"
  const groups = WAVES[state.wave] || [];
  const parts = groups.map((g) => `${ENEMIES[g.type].name} ×${g.count}`);
  const boss = groups.some((g) => g.type === "boss");
  return `下一波 第 ${state.wave + 1} 波　${parts.join(" ＋ ")}${boss ? "　⚠ 首领" : ""}`;
}

function bannerText() {
  if (state.paused) return "已暂停";
  if (state.phase === PHASE.BUILD) return state.wave === 0 ? "布防阶段 · 点塔卡，再点草地建造" : `第 ${state.wave} 波已清空 · 准备下一波`;
  if (state.phase === PHASE.WAVE) return `第 ${state.wave} 波进行中`;
  return "";
}

let inspectKey = null;

function syncInspect() {
  const box = $("inspect");
  const over = state.phase === PHASE.WON || state.phase === PHASE.LOST;
  const tower = state.towers.find((t) => t.id === selectedTowerId);

  if (!tower) {
    if (inspectKey !== "none") {
      inspectKey = "none";
      box.hidden = true;
      box.classList.remove("active");
      $("inspectBody").innerHTML = "";
    }
    return;
  }

  // 仅当选中塔或等级变更时重建浮层 DOM，避免 10Hz 刷新导致按钮闪烁
  const key = tower.id + ":" + tower.level;
  if (inspectKey !== key) {
    inspectKey = key;
    box.hidden = false;
    box.classList.add("active");
    const st = statsAt(tower);
    const upCost = tower.level >= MAX_LEVEL ? null : upgradeCostOf(tower);
    const refund = Math.floor(investedOf(tower) * ECONOMY.sellRefund);
    const parts = ["<b>" + tower.def.name + "</b>", "<span class=\"lv\">Lv." + tower.level + "</span>"];
    if (tower.def.damage) {
      parts.push("伤 " + st.damage.toFixed(0), "程 " + Math.round(st.range), "速 " + st.interval.toFixed(2) + "s");
    } else {
      parts.push("每 " + tower.def.interval + "s +" + st.income + "金");
    }
    if (tower.def.slow) parts.push("减速 " + Math.round(tower.def.slow.factor * 100) + "%");
    if (tower.def.splash) parts.push("溅射 " + tower.def.splash);
    if (tower.def.burn) parts.push("灼烧 " + tower.def.burn.dps + "/s");

    $("inspectBody").innerHTML =
      '<div class="inspect-head">' +
        '<div class="stats">' + parts.map((x) => "<span>" + x + "</span>").join("") + "</div>" +
        '<button id="closeInspectBtn" class="ghost inspect-close" title="关闭">×</button>' +
      "</div>" +
      '<div class="acts">' +
        '<button id="upBtn" class="primary"' + (upCost === null ? " disabled" : "") + ">" + (upCost === null ? "已满级" : "升级 · " + upCost + "金") + "</button>" +
        '<button id="sellBtn" class="ghost">拆除 +' + refund + "金</button>" +
      "</div>";

    const closeBtn = $("closeInspectBtn");
    if (closeBtn) {
      closeBtn.addEventListener("click", () => {
        selectedTowerId = null;
        syncInspect();
      });
    }
    const up = $("upBtn");
    if (up) {
      up.addEventListener("click", () => {
        const r = upgradeTower(state, tower.id);
        if (!r.ok) toast(r.reason);
        renderHud();
      });
    }
    $("sellBtn").addEventListener("click", () => {
      const r = sellTower(state, tower.id);
      if (!r.ok) toast(r.reason);
      else selectedTowerId = null;
      renderHud();
    });
  }

  // 暂停或对局结束时同步置灰升级/拆除按钮
  const up = $("upBtn");
  if (up && tower.level < MAX_LEVEL) up.disabled = over || state.paused || state.coins < upgradeCostOf(tower);
  const sell = $("sellBtn");
  if (sell) sell.disabled = over || state.paused;
}

let overlayKey = null;

function renderOverlay() {
  const ov = $("overlay");
  const over = state.phase === PHASE.WON || state.phase === PHASE.LOST;
  if (!over) {
    ov.hidden = true;
    overlayKey = null;
    return;
  }
  ov.hidden = false;
  // 结算面板显示期间同样是 10Hz 刷新；内容没变就不重写 DOM
  const key = state.phase + ":" + state.hp + ":" + state.stats.kills + ":" + state.wave;
  if (overlayKey === key) return;
  overlayKey = key;
  const won = state.phase === PHASE.WON;
  $("overlayTitle").textContent = won ? "守住了！" : "萝卜被啃了";
  $("overlayText").innerHTML = won
    ? "你顶住了全部 " + WAVE_COUNT + " 波，剩 <b>" + state.hp + "</b> 点生命，击杀 <b>" + state.stats.kills + "</b> 只。"
    : "坚持到第 <b>" + state.wave + "</b> 波，击杀 <b>" + state.stats.kills + "</b> 只。再试一次？";
}

function toast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 1600);
}

function restart() {
  const seed = Date.now() & 0xffff;
  state = createGame(seed);
  inspectKey = null;
  overlayKey = null;
  selectedTowerId = null;
  selectedType = null;
  syncShop();
  $("overlay").hidden = true;
  renderHud();
}

// ---------------- 主循环 ----------------
function loop(ts) {
  const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.1) : 0;
  lastTs = ts;

  const events = update(state, dt);
  for (const ev of events) {
    switch (ev.type) {
      case "build": Sfx.build(); break;
      case "upgrade": Sfx.upgrade(); break;
      case "sell": Sfx.sell(); break;
      case "wave-start": Sfx.wave(); break;
      case "leak": Sfx.leak(); break;
      case "wave-clear":
        Sfx.clear();
        toast(`第 ${ev.wave} 波清空　+${ev.bonus} 金币`);
        break;
      case "won": Sfx.win(); break;
      case "lost":
        Sfx.lose();
        toast("生命归零");
        break;
      default: break;
    }
  }

  drawScene(ctx, state, {
    background,
    hover,
    hoverOk,
    selectedTower: state.towers.find((t) => t.id === selectedTowerId) || null,
  });

  hudAcc += dt;
  if (hudAcc > 0.1) { hudAcc = 0; renderHud(); }

  requestAnimationFrame(loop);
}

// 启动：模块脚本是 defer 执行的，DOMContentLoaded 可能已经过了，两种时机都要覆盖
function boot() {
  if (window.__booted) return;
  window.__booted = true;
  try {
    mount();
  } catch (err) {
    window.__bootError = String((err && err.stack) || err);
    throw err;
  }
}

window.addEventListener("error", (e) => {
  window.__bootError = String((e.error && e.error.stack) || e.message);
});
window.addEventListener("unhandledrejection", (e) => {
  window.__bootError = String((e.reason && e.reason.stack) || e.reason);
});

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
