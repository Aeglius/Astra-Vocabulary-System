/**
 * Astra Integrated Lexicon (v7.1) - Archetypes, Zones, 24 Tactical Protocol Relics & Events
 */

import type { GameArchetypeId, GameZone } from '../types';

export type RelicRarity = 'common' | 'rare' | 'core';

export interface RelicDef {
  id: string;
  code: string;
  name: string;
  rarity: RelicRarity;
  category: 'intel' | 'offense' | 'defense' | 'economy';
  desc: string;
  price: number;
}

export interface ArchetypeDef {
  id: GameArchetypeId;
  code: string;
  name: string;
  en: string;
  tagline: string;
  maxHp: number;
  startShield: number;
  maxShield: number;
  baseCombo: number;
  startCredits: number;
  startRelics: string[];
  accent: string;
}

export interface ZoneDef {
  id: GameZone;
  code: string;
  name: string;
  en: string;
  desc: string;
  scoreMult: number;
  threat: string;
}

export const GAME_ZONES: ZoneDef[] = [
  {
    id: 'active_book',
    code: 'ZONE-01',
    name: '当前考纲词域',
    en: 'ACTIVE SYLLABUS',
    desc: '优先抽取你当前在学词书的待复习与生词词条，稳步推图同时强化日常进度。',
    scoreMult: 1.0,
    threat: 'LV.1 标准',
  },
  {
    id: 'wrongbook',
    code: 'ZONE-02',
    name: '错词高压清剿',
    en: 'WRONGBOOK PURGE',
    desc: '直面个人错词本顽固词条，高风险高回报，行动积分与金币收益 ×1.4。',
    scoreMult: 1.4,
    threat: 'LV.3 高危',
  },
  {
    id: 'confusable',
    code: 'ZONE-03',
    name: '形近混淆雷区',
    en: 'CONFUSABLE MINEFIELD',
    desc: '调动 23.8 万边知识图谱，专打 adapt/adopt/adept 级高危形近干扰词。',
    scoreMult: 1.25,
    threat: 'LV.2 精密',
  },
  {
    id: 'all_books',
    code: 'ZONE-04',
    name: '全考纲混战信号',
    en: 'CROSS-EXAM SIGNAL',
    desc: '跨越 16 套内置考纲词库随机遭遇，测试你的真实全局词汇深度。',
    scoreMult: 1.15,
    threat: 'LV.2 未知',
  },
];

export const GAME_ARCHETYPES: ArchetypeDef[] = [
  {
    id: 'decoder',
    code: 'OP-01',
    name: '破译者 · DECODER',
    en: 'BALANCED RECON',
    tagline: '高容错稳健推进 · 自带「音节切分雷达」与初始护盾',
    maxHp: 5,
    startShield: 1,
    maxShield: 4,
    baseCombo: 1.0,
    startCredits: 25,
    startRelics: ['syllable_radar'],
    accent: '#0082d6',
  },
  {
    id: 'overclock',
    code: 'OP-02',
    name: '超频连携 · OVERCLOCK',
    en: 'HIGH-RISK BURST',
    tagline: '低血高爆速射流 · 连击起步 ×1.4 + 自带「超频时钟」',
    maxHp: 3,
    startShield: 0,
    maxShield: 3,
    baseCombo: 1.4,
    startCredits: 35,
    startRelics: ['overclock_clock'],
    accent: '#e03c28',
  },
  {
    id: 'acoustic',
    code: 'OP-03',
    name: '深潜声呐 · ACOUSTIC',
    en: 'AUDIO & SPELLING',
    tagline: '听说拼写专精 · 听写/默写爆发增伤 + 自带「声呐降速」',
    maxHp: 4,
    startShield: 1,
    maxShield: 4,
    baseCombo: 1.1,
    startCredits: 30,
    startRelics: ['sonar_slowmo'],
    accent: '#0d8a61',
  },
];

export const PROTOCOL_RELICS: RelicDef[] = [
  // ---- INTEL / KNOWLEDGE GRAPH & MEMORY AIDS (8) ----
  {
    id: 'etymology_lens',
    code: 'PR-01',
    name: '词源透视镜',
    rarity: 'rare',
    category: 'intel',
    desc: '答题时自动解析目标词的词根词缀助记拆解（离线 10,305 条词源库）。',
    price: 45,
  },
  {
    id: 'graph_resonator',
    code: 'PR-02',
    name: '星图共振器',
    rarity: 'rare',
    category: 'intel',
    desc: '从词汇知识图谱提取 2 条近义/搭配关联作为战术线索。',
    price: 45,
  },
  {
    id: 'anchor_letters',
    code: 'PR-03',
    name: '首尾锚定协议',
    rarity: 'common',
    category: 'intel',
    desc: '听写与默写时自动免费显示首尾字母与准确词长骨架。',
    price: 34,
  },
  {
    id: 'syllable_radar',
    code: 'PR-04',
    name: '音节切分雷达',
    rarity: 'common',
    category: 'intel',
    desc: '认词时高亮音节切分点，默写时标注音节段数辅助拼写。',
    price: 30,
  },
  {
    id: 'sonar_slowmo',
    code: 'PR-05',
    name: '0.75× 声呐降速',
    rarity: 'common',
    category: 'intel',
    desc: '听写模式提供零惩罚 0.75× 慢速精听并小幅提升听写伤害 (+20%)。',
    price: 32,
  },
  {
    id: 'eliminate_decoy',
    code: 'PR-06',
    name: '干扰排除协议',
    rarity: 'core',
    category: 'intel',
    desc: '所有 4 选 1 认词战中自动标记并划除 1 个错误干扰项！',
    price: 68,
  },
  {
    id: 'confusable_scanner',
    code: 'PR-07',
    name: '形近预警雷达',
    rarity: 'common',
    category: 'intel',
    desc: '精英战中自动标红提示知识图谱注入的高危形近词干扰选项。',
    price: 34,
  },
  {
    id: 'time_dilator',
    code: 'PR-08',
    name: '战术时间膨胀',
    rarity: 'common',
    category: 'intel',
    desc: '速射暴击判定窗口从 3.2 秒延长至 5.5 秒，从容思考也能触发暴击。',
    price: 34,
  },

  // ---- OFFENSE / COMBO MULTIPLIERS (8) ----
  {
    id: 'overclock_clock',
    code: 'PR-09',
    name: '超频时钟',
    rarity: 'rare',
    category: 'offense',
    desc: '速射窗口内答对伤害 +45%，并额外叠加 +0.2× 连击倍率。',
    price: 48,
  },
  {
    id: 'longword_piercer',
    code: 'PR-10',
    name: '长词破甲弹',
    rarity: 'rare',
    category: 'offense',
    desc: '击败 8 字母以上长难词时伤害 +60%，且直接贯穿敌人 1 层护盾。',
    price: 46,
  },
  {
    id: 'dictation_amp',
    code: 'PR-11',
    name: '听觉共振放大器',
    rarity: 'rare',
    category: 'offense',
    desc: '所有听写题型的基础校准伤害直接翻倍（×1.85）。',
    price: 50,
  },
  {
    id: 'spelling_amp',
    code: 'PR-12',
    name: '盲拼超载核心',
    rarity: 'rare',
    category: 'offense',
    desc: '所有默写题型的基础校准伤害直接翻倍（×1.85）。',
    price: 50,
  },
  {
    id: 'combo_amplifier',
    code: 'PR-13',
    name: '连携倍增器',
    rarity: 'core',
    category: 'offense',
    desc: '每次连对的连击倍率成长翻倍（+0.15× → +0.30×），滚雪球极快。',
    price: 64,
  },
  {
    id: 'boss_slayer',
    code: 'PR-14',
    name: '终局斩首弹头',
    rarity: 'rare',
    category: 'offense',
    desc: '对所有扇区 Boss 造成 +50% 额外校准伤害。',
    price: 52,
  },
  {
    id: 'desperation_core',
    code: 'PR-15',
    name: '背水协议 · GLASS',
    rarity: 'core',
    category: 'offense',
    desc: '极高风险：护盾上限降为 0，但全部伤害与积分直接 ×2.1！',
    price: 62,
  },
  {
    id: 'entropy_siphon',
    code: 'PR-16',
    name: '熵增虹吸阵列',
    rarity: 'core',
    category: 'offense',
    desc: '你当前携带的每 1 张战术协议，都会使全部伤害额外 +8%。',
    price: 66,
  },

  // ---- DEFENSE / RECOVERY / LCS TOLERANCE (5) ----
  {
    id: 'lcs_deflector',
    code: 'PR-17',
    name: 'LCS 误差偏导盾',
    rarity: 'core',
    category: 'defense',
    desc: '每场战斗首次听写/默写仅差 1 字母时自动格挡扣血，亮出逐字母 Diff 并允许重拼 1 次！',
    price: 68,
  },
  {
    id: 'aegis_capacitor',
    code: 'PR-18',
    name: '源石电容盾',
    rarity: 'common',
    category: 'defense',
    desc: '每次进入新战斗节点自动充能 +1 层战术护盾。',
    price: 36,
  },
  {
    id: 'shield_battery',
    code: 'PR-19',
    name: '重装护盾电池',
    rarity: 'rare',
    category: 'defense',
    desc: '战术护盾上限 +2，获得时立刻补充 2 层护盾。',
    price: 46,
  },
  {
    id: 'med_nanobots',
    code: 'PR-20',
    name: '纳米修复舱',
    rarity: 'rare',
    category: 'defense',
    desc: '每赢得 1 场战斗后自动恢复 1 点生命值（HP）。',
    price: 54,
  },
  {
    id: 'second_wind',
    code: 'PR-21',
    name: '应急除颤协议',
    rarity: 'core',
    category: 'defense',
    desc: '单局触发 1 次濒死保底：HP 归零时立刻恢复 2 HP 并击碎当前敌人全部护盾。',
    price: 65,
  },

  // ---- ECONOMY / REWARDS (3) ----
  {
    id: 'wrongbook_hunter',
    code: 'PR-22',
    name: '错词猎手',
    rarity: 'rare',
    category: 'economy',
    desc: '每击败 1 个来自个人错词本的词条，立刻回复 1 层护盾并获双倍源石锭。',
    price: 44,
  },
  {
    id: 'perfect_calibration',
    code: 'PR-23',
    name: '完美校准奖章',
    rarity: 'common',
    category: 'economy',
    desc: '无伤通关任意战斗节点后，额外奖励 +35 源石锭与 +1 层护盾。',
    price: 36,
  },
  {
    id: 'credit_harvester',
    code: 'PR-24',
    name: '战术萃取器',
    rarity: 'common',
    category: 'economy',
    desc: '每次答对额外萃取 +8 源石锭，商店自由采购核心协议。',
    price: 32,
  },
];

export const RELIC_BY_ID: Record<string, RelicDef> = Object.fromEntries(
  PROTOCOL_RELICS.map((r) => [r.id, r])
);

export function rollRelicDraft(
  ownedIds: string[],
  count = 3,
  preferRareOrCore = false
): RelicDef[] {
  const owned = new Set(ownedIds);
  const avail = PROTOCOL_RELICS.filter((r) => !owned.has(r.id));
  if (avail.length <= count) return avail;

  const picked: RelicDef[] = [];
  const used = new Set<string>();
  const pickWeighted = () => {
    const cands = avail.filter((r) => !used.has(r.id));
    if (cands.length === 0) return null;
    const weights = cands.map((r) => {
      if (preferRareOrCore) return r.rarity === 'core' ? 4.5 : r.rarity === 'rare' ? 3.5 : 1.0;
      return r.rarity === 'common' ? 4.0 : r.rarity === 'rare' ? 2.8 : 1.5;
    });
    const sum = weights.reduce((a, b) => a + b, 0);
    let roll = Math.random() * sum;
    for (let i = 0; i < cands.length; i++) {
      roll -= weights[i];
      if (roll <= 0) return cands[i];
    }
    return cands[cands.length - 1];
  };

  for (let i = 0; i < count; i++) {
    const item = pickWeighted();
    if (item) {
      picked.push(item);
      used.add(item.id);
    }
  }
  return picked;
}

export interface SignalEventDef {
  id: string;
  code: string;
  title: string;
  narrative: string;
  options: {
    id: string;
    label: string;
    detail: string;
    kind: 'spell_gamble' | 'heal_for_credits' | 'hp_for_relic' | 'free_credits';
  }[];
}

export const SIGNAL_EVENTS: SignalEventDef[] = [
  {
    id: 'evt-blackbox',
    code: 'SIG-01 // ENCRYPTED BLACKBOX',
    title: '遗落的黑匣子词汇终端',
    narrative: '在废墟信号塔旁发现一台未销毁的帝江号加密词库黑匣子。强行暴力破译需要精准盲拼 1 个高阶词条，成功即可提取核心协议。',
    options: [
      {
        id: 'gamble',
        label: '启动盲拼破译（高收益）',
        detail: '看中文释义盲拼 1 个词条：拼对获得 1 张随机核心/精密协议 + 45 源石锭；拼错承受 1 点反噬伤害。',
        kind: 'spell_gamble',
      },
      {
        id: 'salvage',
        label: '安全拆解外围电容',
        detail: '无风险获得 +35 源石锭并补充 1 层战术护盾。',
        kind: 'free_credits',
      },
    ],
  },
  {
    id: 'evt-field-clinic',
    code: 'SIG-02 // FIELD MEDICAL POD',
    title: '自动化战地维生舱',
    narrative: '一具仍在低功耗待机的洁净室维生舱向你发来握手信号。你可以用源石锭激活完整修复，或抽取超频样本换取稀有协议。',
    options: [
      {
        id: 'repair',
        label: '激活全面修复（消耗 25 源石锭）',
        detail: '回复 2 点 HP 并补满 2 层战术护盾（源石锭不足时免费回复 1 HP）。',
        kind: 'heal_for_credits',
      },
      {
        id: 'overdrive',
        label: '超频提取协议样本（消耗 1 HP）',
        detail: '立刻触发 1 次高稀有度 3 选 1 协议抽卡（HP 仅剩 1 时不可选）。',
        kind: 'hp_for_relic',
      },
      {
        id: 'loot',
        label: '顺手回收备用电池',
        detail: '安全获得 +30 源石锭。',
        kind: 'free_credits',
      },
    ],
  },
];
