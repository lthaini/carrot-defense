/**
 * 7 座防御塔完整数据表（4 基础克制塔永不锁广告 + 3 番外进阶塔按关卡门槛+星/广告解锁）
 * 严格遵循《怪物炮塔解锁与广告方案.md》与豆丁 2026-12-26 复核定版：
 * - 4 基础塔：箭(1) / 炮(4) / 冰(6) / 电(10)
 * - 3 番外塔：毒(14 门槛，叠3层) / 狙击(18 门槛，满级DPS≈115) / 火(25 门槛，溅射燃烧清群)
 */
export const TOWER_DATA_VERSION = "3.1.0";

export const BASE_TOWER_ORDER = ["arrow", "cannon", "ice", "tesla"];
export const EXTRA_TOWER_ORDER = ["poison", "sniper", "fire"];
export const TOWER_ORDER = [...BASE_TOWER_ORDER, ...EXTRA_TOWER_ORDER];

export const TOWERS = {
  arrow: {
    id: "arrow",
    name: "箭塔",
    short: "箭",
    role: "全能速射 · 可对空",
    isExtra: false,
    unlockLevel: 1,
    starUnlock: 0,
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
    role: "溅射破甲 · 仅地面",
    isExtra: false,
    unlockLevel: 4,
    starUnlock: 0,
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
    isExtra: false,
    unlockLevel: 6,
    starUnlock: 0,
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
    role: "连锁清群 · 强对空",
    isExtra: false,
    unlockLevel: 10,
    starUnlock: 0,
    canHitAir: true,
    color: "#D99B2B",
    accent: "#7CFFE8",
    hotkey: "4",
    levels: [
      { cost: 120, damage: 22, range: 156, cooldown: 1.05, chainCount: 3, chainRange: 108, airBonus: 1.35 },
      { cost: 140, damage: 38, range: 172, cooldown: 0.96, chainCount: 4, chainRange: 122, airBonus: 1.45 },
      { cost: 185, damage: 62, range: 188, cooldown: 0.88, chainCount: 5, chainRange: 136, airBonus: 1.55 },
    ],
  },
  // ===== 番外进阶 3 塔（达到关卡门槛后攒星或自愿看广告解锁） =====
  poison: {
    id: "poison",
    name: "毒塔",
    short: "毒",
    role: "叠毒3层 · 克高血",
    isExtra: true,
    unlockLevel: 14,
    starUnlock: 24,
    canHitAir: false,
    color: "#8E5AA8",
    accent: "#D8E86A",
    hotkey: "5",
    levels: [
      { cost: 105, damage: 8, range: 150, cooldown: 1.20, projSpeed: 460, poisonDps: 8, poisonDuration: 4.0, maxStacks: 3 },
      { cost: 125, damage: 14, range: 166, cooldown: 1.15, projSpeed: 490, poisonDps: 14, poisonDuration: 4.0, maxStacks: 3 },
      { cost: 170, damage: 22, range: 182, cooldown: 1.10, projSpeed: 520, poisonDps: 22, poisonDuration: 4.0, maxStacks: 3 },
    ],
  },
  sniper: {
    id: "sniper",
    name: "狙击塔",
    short: "狙",
    role: "超远点杀 · 优先高血",
    isExtra: true,
    unlockLevel: 18,
    starUnlock: 36,
    canHitAir: true,
    targetPriority: "max_hp",
    color: "#3E6B4F",
    accent: "#FFE074",
    hotkey: "6",
    levels: [
      // 豆丁复核定版：满级 DPS 控制在 110-120 (270 / 2.35 = 114.9)，不碾压箭塔
      { cost: 150, damage: 110, range: 280, cooldown: 2.55, projSpeed: 880, armorPierce: 0.35 },
      { cost: 180, damage: 180, range: 310, cooldown: 2.45, projSpeed: 920, armorPierce: 0.45 },
      { cost: 240, damage: 270, range: 340, cooldown: 2.35, projSpeed: 960, armorPierce: 0.55 },
    ],
  },
  fire: {
    id: "fire",
    name: "火塔",
    short: "火",
    role: "溅射燃烧 · 专精清群",
    isExtra: true,
    unlockLevel: 25,
    starUnlock: 54,
    canHitAir: false,
    color: "#E84A2A",
    accent: "#FFC93C",
    hotkey: "7",
    levels: [
      { cost: 125, damage: 36, range: 144, cooldown: 1.40, projSpeed: 420, splash: 60, burnDps: 6, burnDuration: 3.0 },
      { cost: 150, damage: 62, range: 158, cooldown: 1.30, projSpeed: 450, splash: 72, burnDps: 10, burnDuration: 3.0 },
      { cost: 205, damage: 100, range: 172, cooldown: 1.20, projSpeed: 480, splash: 86, burnDps: 16, burnDuration: 3.0 },
    ],
  },
};
