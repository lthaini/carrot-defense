/**
 * v1 极简四塔数据表（箭塔 / 炮塔 / 冰塔 / 电塔，每塔 3 级）
 * 严格遵循《像素塔防总纲 v2》：
 * - 箭塔、电塔可对空；炮塔、冰塔仅打地面
 * - 4 基础克制塔绝不锁进星级或广告
 */
export const TOWER_DATA_VERSION = "2.0.0";

export const TOWER_ORDER = ["arrow", "cannon", "ice", "tesla"];

export const TOWERS = {
  arrow: {
    id: "arrow",
    name: "箭塔",
    short: "箭",
    role: "全能速射 · 可对空",
    unlockLevel: 1,
    canHitAir: true,
    color: "#D69657",
    accent: "#F24B59",
    hotkey: "1",
    levels: [
      { cost: 80, damage: 16, range: 158, cooldown: 0.56, projSpeed: 540 },
      { cost: 95, damage: 28, range: 176, cooldown: 0.48, projSpeed: 580 },
      { cost: 135, damage: 46, range: 196, cooldown: 0.40, projSpeed: 620 },
    ],
  },
  cannon: {
    id: "cannon",
    name: "炮塔",
    short: "炮",
    role: "范围溅射 · 破甲",
    unlockLevel: 4,
    canHitAir: false,
    color: "#7C8599",
    accent: "#D99B2B",
    hotkey: "2",
    levels: [
      { cost: 110, damage: 30, range: 146, cooldown: 1.32, projSpeed: 390, splash: 68, armorPierce: 0.5 },
      { cost: 125, damage: 52, range: 160, cooldown: 1.18, projSpeed: 420, splash: 80, armorPierce: 0.6 },
      { cost: 165, damage: 84, range: 174, cooldown: 1.04, projSpeed: 450, splash: 94, armorPierce: 0.7 },
    ],
  },
  ice: {
    id: "ice",
    name: "冰塔",
    short: "冰",
    role: "寒霜减速 · 仅地面",
    unlockLevel: 6,
    canHitAir: false,
    color: "#5DC2ED",
    accent: "#D7FAFF",
    hotkey: "3",
    levels: [
      { cost: 95, damage: 10, range: 150, cooldown: 1.05, projSpeed: 460, slowFactor: 0.58, slowDuration: 2.3, splash: 42 },
      { cost: 110, damage: 18, range: 166, cooldown: 0.92, projSpeed: 490, slowFactor: 0.48, slowDuration: 2.7, splash: 54 },
      { cost: 150, damage: 28, range: 182, cooldown: 0.80, projSpeed: 520, slowFactor: 0.38, slowDuration: 3.1, splash: 66 },
    ],
  },
  tesla: {
    id: "tesla",
    name: "电塔",
    short: "电",
    role: "连锁电击 · 强对空",
    unlockLevel: 10,
    canHitAir: true,
    color: "#D99B2B",
    accent: "#7CFFE8",
    hotkey: "4",
    levels: [
      { cost: 135, damage: 22, range: 162, cooldown: 0.86, chainCount: 2, chainRange: 105, airBonus: 1.35 },
      { cost: 145, damage: 36, range: 178, cooldown: 0.76, chainCount: 3, chainRange: 120, airBonus: 1.45 },
      { cost: 190, damage: 56, range: 194, cooldown: 0.68, chainCount: 4, chainRange: 135, airBonus: 1.55 },
    ],
  },
};
