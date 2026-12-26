/**
 * 版本化本地存档层（损坏/旧版自动安全回退默认档，绝不崩溃）
 * 规则：单关星级只记历史最高（普通 1-3 星，看广告双倍后峰值 6 星），不许重刷累加
 */
export const SAVE_VERSION = 1;
export const SAVE_KEY = "pixel_td_save_v1";

export function createDefaultSave() {
  return {
    version: SAVE_VERSION,
    unlockedLevelIds: Array.from({ length: 40 }, (_, i) => i + 1), // 全 40 关开放试玩
    levelStars: {}, // { [levelId]: number (0..6) }
    lastLevelId: 1,
    soundEnabled: true, // 默认开启音效
    musicEnabled: true, // 默认开启背景音乐
  };
}

export function sanitizeSave(raw) {
  const fallback = createDefaultSave();
  if (!raw || typeof raw !== "object") return fallback;
  if (raw.version !== SAVE_VERSION) return fallback;

  const levelStars = {};
  if (raw.levelStars && typeof raw.levelStars === "object") {
    for (const [k, v] of Object.entries(raw.levelStars)) {
      const id = Number(k);
      const stars = Number(v);
      if (Number.isInteger(id) && Number.isFinite(stars) && stars >= 0 && stars <= 6) {
        levelStars[id] = Math.floor(stars);
      }
    }
  }

  const lastLevelId = Number.isInteger(raw.lastLevelId) ? raw.lastLevelId : fallback.lastLevelId;
  return {
    version: SAVE_VERSION,
    unlockedLevelIds: fallback.unlockedLevelIds.slice(),
    levelStars,
    lastLevelId,
    soundEnabled: typeof raw.soundEnabled === "boolean" ? raw.soundEnabled : true,
    musicEnabled: typeof raw.musicEnabled === "boolean" ? raw.musicEnabled : true,
  };
}

export function loadSave(storage) {
  if (!storage || typeof storage.getItem !== "function") {
    return { save: createDefaultSave(), recovered: false };
  }
  try {
    const text = storage.getItem(SAVE_KEY);
    if (!text) return { save: createDefaultSave(), recovered: false };
    const parsed = JSON.parse(text);
    const clean = sanitizeSave(parsed);
    const recovered = !parsed || parsed.version !== SAVE_VERSION;
    return { save: clean, recovered };
  } catch {
    return { save: createDefaultSave(), recovered: true };
  }
}

export function writeSave(storage, save) {
  if (!storage || typeof storage.setItem !== "function") return false;
  try {
    const clean = sanitizeSave(save);
    storage.setItem(SAVE_KEY, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}

/**
 * 记录单关最高星级（不累加，只取较大值，上限 6 星）
 */
export function recordLevelStars(save, levelId, earnedStars) {
  const clamped = Math.max(0, Math.min(6, Math.floor(Number(earnedStars) || 0)));
  const prev = save.levelStars[levelId] || 0;
  const next = Math.max(prev, clamped);
  save.levelStars[levelId] = next;
  return { prev, next, improved: next > prev };
}

export function getTotalStars(save) {
  return Object.values(save.levelStars || {}).reduce((acc, v) => acc + (Number(v) || 0), 0);
}
