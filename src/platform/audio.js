/**
 * 程序化像素音效与主题背景音乐引擎（零音频文件包体开销）
 * - 支持 6 种事件音效：fire（开火）、hit（命中）、kill（死亡）、leak（漏怪）、boss_spawn（Boss出场）、won（过关）
 * - 支持主题氛围循环背景音乐（复古温和方波/三角波分解和弦）
 * - 独立控制音效开关与音乐开关，静音绝不影响玩法
 * - 预留微信小游戏 wx.createInnerAudioContext 适配判断
 */
const THEME_SCALES = {
  spring: [261.6, 329.6, 392.0, 523.3, 392.0, 329.6], // C 大调明快
  summer: [293.7, 370.0, 440.0, 587.3, 440.0, 370.0], // D 大调明亮
  autumn: [220.0, 261.6, 329.6, 440.0, 329.6, 261.6], // A 小调暖秋
  winter: [246.9, 293.7, 370.0, 493.9, 370.0, 293.7], // B 小调清冷
  mountain: [196.0, 246.9, 293.7, 392.0, 293.7, 246.9],
  swamp: [185.0, 220.0, 277.2, 330.0, 277.2, 220.0],
  lava: [164.8, 196.0, 246.9, 329.6, 246.9, 196.0],
  deepsea: [174.6, 220.0, 261.6, 349.2, 261.6, 220.0],
};

export function createAudioEngine({ soundEnabled = true, musicEnabled = true } = {}) {
  let sfxOn = Boolean(soundEnabled);
  let bgmOn = Boolean(musicEnabled);
  let ctx = null;
  let bgmTimer = null;
  let stepIdx = 0;
  let currentTheme = "spring";
  let lastSfxTime = 0;

  const isWechatMiniGame = typeof wx !== "undefined" && typeof wx.createInnerAudioContext === "function";

  function ensureContext() {
    if (isWechatMiniGame) return null; // 微信端交由 wx.createInnerAudioContext 承载短循环音频
    if (!ctx && typeof window !== "undefined") {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, duration, { type = "square", gain = 0.06, slideTo = null } = {}) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playSfx(eventType, detail = {}) {
    if (!sfxOn) return;
    const nowMs = Date.now();
    // 对高频开火/命中做 55ms 节流，防止密集交战爆音
    if ((eventType === "fire" || eventType === "hit") && nowMs - lastSfxTime < 55) return;
    lastSfxTime = nowMs;

    switch (eventType) {
      case "fire":
        if (detail.towerType === "cannon" || detail.towerType === "fire") {
          playTone(170, 0.12, { type: "sawtooth", gain: 0.06, slideTo: 65 });
        } else if (detail.towerType === "tesla") {
          playTone(760, 0.09, { type: "square", gain: 0.045, slideTo: 1120 });
        } else if (detail.towerType === "ice") {
          playTone(540, 0.08, { type: "triangle", gain: 0.05, slideTo: 360 });
        } else {
          playTone(480, 0.06, { type: "square", gain: 0.04, slideTo: 320 });
        }
        break;
      case "hit":
        playTone(260, 0.04, { type: "triangle", gain: 0.035, slideTo: 180 });
        break;
      case "kill":
        playTone(520, 0.09, { type: "square", gain: 0.05, slideTo: 780 });
        break;
      case "leak":
        playTone(220, 0.18, { type: "sawtooth", gain: 0.07, slideTo: 110 });
        break;
      case "boss_spawn":
        playTone(130, 0.32, { type: "sawtooth", gain: 0.08, slideTo: 95 });
        setTimeout(() => playTone(165, 0.35, { type: "sawtooth", gain: 0.08, slideTo: 110 }), 180);
        break;
      case "won":
        [523.3, 659.3, 784.0, 1046.5].forEach((f, idx) => {
          setTimeout(() => playTone(f, 0.16, { type: "square", gain: 0.055 }), idx * 110);
        });
        break;
      default:
        break;
    }
  }

  function startMusic(theme = currentTheme) {
    currentTheme = theme || "spring";
    if (!bgmOn || bgmTimer || isWechatMiniGame) return;
    bgmTimer = setInterval(() => {
      if (!bgmOn) return;
      const scale = THEME_SCALES[currentTheme] || THEME_SCALES.spring;
      const note = scale[stepIdx % scale.length];
      stepIdx++;
      playTone(note, 0.24, { type: "triangle", gain: 0.028 });
    }, 360);
  }

  function stopMusic() {
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
  }

  function setSoundEnabled(flag) {
    sfxOn = Boolean(flag);
    return sfxOn;
  }

  function setMusicEnabled(flag) {
    bgmOn = Boolean(flag);
    if (bgmOn) startMusic(currentTheme);
    else stopMusic();
    return bgmOn;
  }

  function setTheme(theme) {
    currentTheme = theme || "spring";
  }

  function unlock() {
    ensureContext();
    if (bgmOn && !bgmTimer) startMusic(currentTheme);
  }

  return {
    playSfx,
    startMusic,
    stopMusic,
    setSoundEnabled,
    setMusicEnabled,
    setTheme,
    unlock,
    getState: () => ({ soundEnabled: sfxOn, musicEnabled: bgmOn }),
  };
}
