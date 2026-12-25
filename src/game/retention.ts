import { addSilver } from './economy';

export const RETENTION_STORAGE_KEY = 'ironsky.retention.v1';

export type TankCamoId = 'default' | 'forest' | 'winter' | 'desert' | 'elite';

export interface TankCamoDef {
  id: TankCamoId;
  requiredKills: number;
  tint: [number, number, number];
  swatchHex: string;
  nameKey: string;
}

export const TANK_CAMOS: ReadonlyArray<TankCamoDef> = [
  { id: 'default', requiredKills: 0, tint: [1, 1, 1], swatchHex: '#636c58', nameKey: 'camoDefault' },
  { id: 'forest', requiredKills: 3, tint: [0.74, 0.90, 0.68], swatchHex: '#4f7344', nameKey: 'camoForest' },
  { id: 'winter', requiredKills: 8, tint: [1.14, 1.20, 1.26], swatchHex: '#bccad6', nameKey: 'camoWinter' },
  { id: 'desert', requiredKills: 15, tint: [1.16, 0.98, 0.72], swatchHex: '#b39562', nameKey: 'camoDesert' },
  { id: 'elite', requiredKills: 30, tint: [0.72, 0.62, 0.42], swatchHex: '#c48f36', nameKey: 'camoElite' },
];

export const LOGIN_STREAK_REWARDS: ReadonlyArray<number> = [75, 125, 200, 300, 400, 550, 1000];
export const ALL_QUESTS_BONUS_SILVER = 250;

export type QuestKind =
  | 'kills'
  | 'matches'
  | 'wins'
  | 'fuel_kill'
  | 'sniper_kill'
  | 'bombardment'
  | 'dead'
  | 'damage';

export interface DailyQuestDef {
  id: string;
  kind: QuestKind;
  target: number;
  rewardSilver: number;
  titleKey: string;
  descKey: string;
}

export const DAILY_QUEST_POOL: ReadonlyArray<DailyQuestDef> = [
  { id: 'q_kills_5', kind: 'kills', target: 5, rewardSilver: 180, titleKey: 'qKills5Title', descKey: 'qKills5Desc' },
  { id: 'q_matches_2', kind: 'matches', target: 2, rewardSilver: 140, titleKey: 'qMatches2Title', descKey: 'qMatches2Desc' },
  { id: 'q_win_1', kind: 'wins', target: 1, rewardSilver: 160, titleKey: 'qWin1Title', descKey: 'qWin1Desc' },
  { id: 'q_fuel_1', kind: 'fuel_kill', target: 1, rewardSilver: 200, titleKey: 'qFuel1Title', descKey: 'qFuel1Desc' },
  { id: 'q_sniper_1', kind: 'sniper_kill', target: 1, rewardSilver: 220, titleKey: 'qSniper1Title', descKey: 'qSniper1Desc' },
  { id: 'q_bombard_1', kind: 'bombardment', target: 1, rewardSilver: 170, titleKey: 'qBombard1Title', descKey: 'qBombard1Desc' },
  { id: 'q_dead_1', kind: 'dead', target: 1, rewardSilver: 170, titleKey: 'qDead1Title', descKey: 'qDead1Desc' },
  { id: 'q_damage_400', kind: 'damage', target: 400, rewardSilver: 190, titleKey: 'qDamage400Title', descKey: 'qDamage400Desc' },
];

export type MedalId =
  | 'first_blood'
  | 'tank_hunter'
  | 'fuel_oneshot'
  | 'sniper_300'
  | 'dead_survivor'
  | 'bombardment_hero'
  | 'streak_master'
  | 'bee_hunter';

export interface MedalDef {
  id: MedalId;
  rewardSilver: number;
  titleKey: string;
  descKey: string;
  secret?: boolean;
}

export const MEDALS: ReadonlyArray<MedalDef> = [
  { id: 'first_blood', rewardSilver: 100, titleKey: 'medalFirstBloodTitle', descKey: 'medalFirstBloodDesc' },
  { id: 'tank_hunter', rewardSilver: 300, titleKey: 'medalTankHunterTitle', descKey: 'medalTankHunterDesc' },
  { id: 'fuel_oneshot', rewardSilver: 200, titleKey: 'medalFuelOneshotTitle', descKey: 'medalFuelOneshotDesc' },
  { id: 'sniper_300', rewardSilver: 250, titleKey: 'medalSniper300Title', descKey: 'medalSniper300Desc' },
  { id: 'dead_survivor', rewardSilver: 300, titleKey: 'medalDeadSurvivorTitle', descKey: 'medalDeadSurvivorDesc' },
  { id: 'bombardment_hero', rewardSilver: 300, titleKey: 'medalBombardmentHeroTitle', descKey: 'medalBombardmentHeroDesc' },
  { id: 'streak_master', rewardSilver: 350, titleKey: 'medalStreakMasterTitle', descKey: 'medalStreakMasterDesc' },
  { id: 'bee_hunter', rewardSilver: 250, titleKey: 'medalBeeHunterTitle', descKey: 'medalBeeHunterDesc', secret: true },
];

export interface DailyQuestState {
  id: string;
  progress: number;
  claimed: boolean;
}

export interface RetentionState {
  version: 1;
  loginStreak: number;
  lastLoginClaimDay: string | null;
  firstWinDay: string | null;
  firstWinTankIds: string[];
  questDay: string | null;
  quests: DailyQuestState[];
  allQuestsBonusClaimed: boolean;
  killsByTank: Record<string, number>;
  equippedCamoByTank: Record<string, TankCamoId>;
  totalKills: number;
  totalWins: number;
  fuelKills: number;
  sniperKills: number;
  bestSurvivalSec: number;
  unlockedMedals: MedalId[];
}

export interface DailyQuestView extends DailyQuestDef {
  progress: number;
  completed: boolean;
  claimed: boolean;
}

export interface LoginStreakStatus {
  streak: number;
  nextDayIndex: number; // 0..6
  canClaimToday: boolean;
  todayRewardSilver: number;
  rewards: ReadonlyArray<number>;
}

export interface TankMasteryView {
  tankId: string;
  kills: number;
  equippedCamo: TankCamoId;
  unlockedCamos: TankCamoId[];
  nextCamo: TankCamoDef | null;
  killsToNextCamo: number;
}

type RetentionListener = () => void;
const listeners = new Set<RetentionListener>();
let memoryState: RetentionState | null = null;

function createDefaultState(): RetentionState {
  return {
    version: 1,
    loginStreak: 0,
    lastLoginClaimDay: null,
    firstWinDay: null,
    firstWinTankIds: [],
    questDay: null,
    quests: [],
    allQuestsBonusClaimed: false,
    killsByTank: {},
    equippedCamoByTank: {},
    totalKills: 0,
    totalWins: 0,
    fuelKills: 0,
    sniperKills: 0,
    bestSurvivalSec: 0,
    unlockedMedals: [],
  };
}

export function getDayKey(now: Date = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getPrevDayKey(dayKey: string): string {
  const [y, m, d] = dayKey.split('-').map((n) => Number(n));
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) - 1));
  return getDayKey(dt);
}

/** ISO 8601 week key e.g. "2026-W52" */
export function getIsoWeekId(now: Date = new Date()): string {
  const tmp = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((tmp.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function pickDailyQuests(dayKey: string): DailyQuestDef[] {
  const pool = [...DAILY_QUEST_POOL];
  let seed = hashString(`ironsky-quests:${dayKey}`);
  const picked: DailyQuestDef[] = [];
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const idx = seed % pool.length;
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked;
}

function safeReadStorage(): RetentionState {
  if (memoryState) return memoryState;
  const fallback = createDefaultState();
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(RETENTION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<RetentionState>;
        if (parsed && typeof parsed === 'object') {
          memoryState = {
            ...fallback,
            ...parsed,
            version: 1,
            firstWinTankIds: Array.isArray(parsed.firstWinTankIds)
              ? parsed.firstWinTankIds.filter((x): x is string => typeof x === 'string')
              : [],
            quests: Array.isArray(parsed.quests)
              ? parsed.quests.filter(
                  (q): q is DailyQuestState =>
                    Boolean(q) &&
                    typeof q.id === 'string' &&
                    typeof q.progress === 'number' &&
                    typeof q.claimed === 'boolean',
                )
              : [],
            killsByTank:
              parsed.killsByTank && typeof parsed.killsByTank === 'object' ? { ...parsed.killsByTank } : {},
            equippedCamoByTank:
              parsed.equippedCamoByTank && typeof parsed.equippedCamoByTank === 'object'
                ? { ...parsed.equippedCamoByTank }
                : {},
            unlockedMedals: Array.isArray(parsed.unlockedMedals)
              ? parsed.unlockedMedals.filter((m): m is MedalId =>
                  MEDALS.some((def) => def.id === m),
                )
              : [],
          };
          return memoryState;
        }
      }
    }
  } catch {
    // Ignore storage read errors
  }
  memoryState = fallback;
  return memoryState;
}

function saveStorageSilent(state: RetentionState): void {
  memoryState = state;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(RETENTION_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignore quota / privacy errors
  }
}

function persistState(state: RetentionState): void {
  saveStorageSilent(state);
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Ignore subscriber errors
    }
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ironsky:retention-changed'));
  }
}

export function subscribeRetention(fn: RetentionListener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function resetRetentionForTest(): void {
  memoryState = createDefaultState();
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(RETENTION_STORAGE_KEY);
    }
  } catch {
    // Ignore
  }
}

function ensureDailyBuckets(state: RetentionState, now: Date): { dayKey: string; changed: boolean } {
  const dayKey = getDayKey(now);
  let changed = false;
  if (state.firstWinDay !== dayKey) {
    state.firstWinDay = dayKey;
    state.firstWinTankIds = [];
    changed = true;
  }
  if (state.questDay !== dayKey || state.quests.length !== 3) {
    state.questDay = dayKey;
    state.quests = pickDailyQuests(dayKey).map((q) => ({ id: q.id, progress: 0, claimed: false }));
    state.allQuestsBonusClaimed = false;
    changed = true;
  }
  return { dayKey, changed };
}

export function getRetentionSnapshot(now: Date = new Date()): RetentionState {
  const s = safeReadStorage();
  const { changed } = ensureDailyBuckets(s, now);
  if (changed) saveStorageSilent(s);
  return {
    ...s,
    firstWinTankIds: [...s.firstWinTankIds],
    quests: s.quests.map((q) => ({ ...q })),
    killsByTank: { ...s.killsByTank },
    equippedCamoByTank: { ...s.equippedCamoByTank },
    unlockedMedals: [...s.unlockedMedals],
  };
}

// ── 1. First Victory of the Day ×2 Silver ──

export function isFirstWinEligible(tankId: string, now: Date = new Date()): boolean {
  const s = safeReadStorage();
  const dayKey = getDayKey(now);
  if (s.firstWinDay !== dayKey) return true;
  return !s.firstWinTankIds.includes(tankId);
}

export function consumeFirstWinBonus(
  tankId: string,
  baseVictorySilver: number,
  now: Date = new Date(),
): number {
  if (baseVictorySilver <= 0) return 0;
  const s = safeReadStorage();
  ensureDailyBuckets(s, now);
  if (s.firstWinTankIds.includes(tankId)) return 0;
  s.firstWinTankIds.push(tankId);
  persistState(s);
  return baseVictorySilver; // +100% extra = ×2 total victory reward
}

// ── 2. Daily Quests ──

export function getDailyQuests(now: Date = new Date()): {
  quests: DailyQuestView[];
  allCompleted: boolean;
  allClaimed: boolean;
  bonusClaimed: boolean;
  bonusSilver: number;
} {
  const s = safeReadStorage();
  const { dayKey, changed } = ensureDailyBuckets(s, now);
  if (changed) saveStorageSilent(s);
  const defs = pickDailyQuests(dayKey);
  const quests: DailyQuestView[] = defs.map((def) => {
    const qState = s.quests.find((q) => q.id === def.id);
    const progress = Math.min(def.target, qState?.progress ?? 0);
    const completed = progress >= def.target;
    const claimed = Boolean(qState?.claimed);
    return { ...def, progress, completed, claimed };
  });
  const allCompleted = quests.length > 0 && quests.every((q) => q.completed);
  const allClaimed = quests.length > 0 && quests.every((q) => q.claimed);
  return {
    quests,
    allCompleted,
    allClaimed,
    bonusClaimed: s.allQuestsBonusClaimed,
    bonusSilver: ALL_QUESTS_BONUS_SILVER,
  };
}

function advanceQuestKind(s: RetentionState, kind: QuestKind, amount: number): boolean {
  if (amount <= 0) return false;
  let dirty = false;
  for (const qState of s.quests) {
    if (qState.claimed) continue;
    const def = DAILY_QUEST_POOL.find((d) => d.id === qState.id);
    if (!def || def.kind !== kind) continue;
    const next = Math.min(def.target, qState.progress + amount);
    if (next !== qState.progress) {
      qState.progress = next;
      dirty = true;
    }
  }
  return dirty;
}

export function claimQuestReward(questId: string, now: Date = new Date()): number {
  const s = safeReadStorage();
  ensureDailyBuckets(s, now);
  const qState = s.quests.find((q) => q.id === questId);
  const def = DAILY_QUEST_POOL.find((d) => d.id === questId);
  if (!qState || !def || qState.claimed || qState.progress < def.target) return 0;
  qState.claimed = true;
  addSilver(def.rewardSilver);
  persistState(s);
  return def.rewardSilver;
}

export function claimAllQuestsBonus(now: Date = new Date()): number {
  const s = safeReadStorage();
  ensureDailyBuckets(s, now);
  if (s.allQuestsBonusClaimed) return 0;
  const allClaimed = s.quests.length === 3 && s.quests.every((q) => q.claimed);
  if (!allClaimed) return 0;
  s.allQuestsBonusClaimed = true;
  addSilver(ALL_QUESTS_BONUS_SILVER);
  persistState(s);
  return ALL_QUESTS_BONUS_SILVER;
}

// ── 3. 7-Day Login Streak ──

export function getLoginStreakStatus(now: Date = new Date()): LoginStreakStatus {
  const s = safeReadStorage();
  const dayKey = getDayKey(now);
  const prevDayKey = getPrevDayKey(dayKey);
  const claimedToday = s.lastLoginClaimDay === dayKey;
  let effectiveStreak = s.loginStreak;
  if (!claimedToday && s.lastLoginClaimDay !== prevDayKey) {
    effectiveStreak = 0;
  }
  const nextDayIndex = claimedToday
    ? Math.max(0, (s.loginStreak - 1) % LOGIN_STREAK_REWARDS.length)
    : effectiveStreak % LOGIN_STREAK_REWARDS.length;
  return {
    streak: effectiveStreak,
    nextDayIndex,
    canClaimToday: !claimedToday,
    todayRewardSilver: LOGIN_STREAK_REWARDS[nextDayIndex],
    rewards: LOGIN_STREAK_REWARDS,
  };
}

export function claimDailyLoginReward(now: Date = new Date()): {
  claimed: boolean;
  rewardSilver: number;
  streak: number;
} {
  const s = safeReadStorage();
  const dayKey = getDayKey(now);
  if (s.lastLoginClaimDay === dayKey) {
    return { claimed: false, rewardSilver: 0, streak: s.loginStreak };
  }
  const prevDayKey = getPrevDayKey(dayKey);
  const nextStreak = s.lastLoginClaimDay === prevDayKey ? s.loginStreak + 1 : 1;
  const rewardIdx = (nextStreak - 1) % LOGIN_STREAK_REWARDS.length;
  const rewardSilver = LOGIN_STREAK_REWARDS[rewardIdx];
  s.loginStreak = nextStreak;
  s.lastLoginClaimDay = dayKey;
  addSilver(rewardSilver);
  persistState(s);
  return { claimed: true, rewardSilver, streak: nextStreak };
}

// ── 4. Tank Mastery & Unlockable Camos ──

export function getCamoDef(camoId: TankCamoId): TankCamoDef {
  return TANK_CAMOS.find((c) => c.id === camoId) ?? TANK_CAMOS[0];
}

export function getCamoTint(camoId: TankCamoId): [number, number, number] {
  return [...getCamoDef(camoId).tint] as [number, number, number];
}

export function getEquippedCamoForTank(tankId: string): TankCamoId {
  const s = safeReadStorage();
  const kills = s.killsByTank[tankId] ?? 0;
  const saved = s.equippedCamoByTank[tankId];
  if (saved) {
    const def = getCamoDef(saved);
    if (kills >= def.requiredKills) return def.id;
  }
  return 'default';
}

export function getTankMastery(tankId: string): TankMasteryView {
  const s = safeReadStorage();
  const kills = s.killsByTank[tankId] ?? 0;
  const unlockedCamos = TANK_CAMOS.filter((c) => kills >= c.requiredKills).map((c) => c.id);
  const nextCamo = TANK_CAMOS.find((c) => kills < c.requiredKills) ?? null;
  return {
    tankId,
    kills,
    equippedCamo: getEquippedCamoForTank(tankId),
    unlockedCamos,
    nextCamo,
    killsToNextCamo: nextCamo ? Math.max(0, nextCamo.requiredKills - kills) : 0,
  };
}

export function setEquippedCamo(tankId: string, camoId: TankCamoId): boolean {
  const s = safeReadStorage();
  const kills = s.killsByTank[tankId] ?? 0;
  const def = getCamoDef(camoId);
  if (kills < def.requiredKills) return false;
  s.equippedCamoByTank[tankId] = def.id;
  persistState(s);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ironsky:camo-changed', { detail: { tankId, camoId: def.id } }));
  }
  return true;
}

// ── 5. Medals & Combat Progression Hooks ──

function unlockMedalIfEligible(s: RetentionState, id: MedalId, unlockedOut: MedalDef[]): void {
  if (s.unlockedMedals.includes(id)) return;
  const def = MEDALS.find((m) => m.id === id);
  if (!def) return;
  s.unlockedMedals.push(id);
  addSilver(def.rewardSilver);
  unlockedOut.push(def);
}

export function recordRetentionKill(input: {
  tankId: string;
  isFuelKill?: boolean;
  distanceMeters?: number;
  matchKills?: number;
  now?: Date;
}): { unlockedMedals: MedalDef[] } {
  const now = input.now ?? new Date();
  const s = safeReadStorage();
  ensureDailyBuckets(s, now);

  s.totalKills += 1;
  s.killsByTank[input.tankId] = (s.killsByTank[input.tankId] ?? 0) + 1;
  advanceQuestKind(s, 'kills', 1);

  const unlocked: MedalDef[] = [];
  if (s.totalKills >= 1) unlockMedalIfEligible(s, 'first_blood', unlocked);
  if (s.totalKills >= 25) unlockMedalIfEligible(s, 'tank_hunter', unlocked);

  if (input.isFuelKill) {
    s.fuelKills += 1;
    advanceQuestKind(s, 'fuel_kill', 1);
    unlockMedalIfEligible(s, 'fuel_oneshot', unlocked);
  }
  if ((input.distanceMeters ?? 0) >= 300) {
    s.sniperKills += 1;
    advanceQuestKind(s, 'sniper_kill', 1);
    unlockMedalIfEligible(s, 'sniper_300', unlocked);
  }
  if ((input.matchKills ?? 0) >= 10) {
    unlockMedalIfEligible(s, 'streak_master', unlocked);
  }

  persistState(s);
  return { unlockedMedals: unlocked };
}

export function recordRetentionMatchEnd(input: {
  modeId: string;
  won: boolean;
  damageDealt: number;
  survivedSeconds?: number;
  now?: Date;
}): { unlockedMedals: MedalDef[] } {
  const now = input.now ?? new Date();
  const s = safeReadStorage();
  ensureDailyBuckets(s, now);

  advanceQuestKind(s, 'matches', 1);
  if (input.damageDealt > 0) {
    advanceQuestKind(s, 'damage', Math.round(input.damageDealt));
  }
  if (input.won) {
    s.totalWins += 1;
    advanceQuestKind(s, 'wins', 1);
  }
  if (input.modeId === 'bombardment') {
    advanceQuestKind(s, 'bombardment', 1);
  }
  if (input.modeId === 'dead') {
    advanceQuestKind(s, 'dead', 1);
  }
  const survSec = Math.max(0, Math.round(input.survivedSeconds ?? 0));
  if (survSec > s.bestSurvivalSec) {
    s.bestSurvivalSec = survSec;
  }

  const unlocked: MedalDef[] = [];
  if (input.modeId === 'dead' && survSec >= 180) {
    unlockMedalIfEligible(s, 'dead_survivor', unlocked);
  }
  if (input.modeId === 'bombardment' && input.won) {
    unlockMedalIfEligible(s, 'bombardment_hero', unlocked);
  }

  persistState(s);
  return { unlockedMedals: unlocked };
}

export function unlockSecretBeeMedal(now: Date = new Date()): MedalDef | null {
  const s = safeReadStorage();
  ensureDailyBuckets(s, now);
  const unlocked: MedalDef[] = [];
  unlockMedalIfEligible(s, 'bee_hunter', unlocked);
  if (unlocked.length === 0) return null;
  persistState(s);
  return unlocked[0];
}

export function getUnclaimedRewardCount(now: Date = new Date()): number {
  const login = getLoginStreakStatus(now);
  const daily = getDailyQuests(now);
  let count = login.canClaimToday ? 1 : 0;
  for (const q of daily.quests) {
    if (q.completed && !q.claimed) count += 1;
  }
  if (daily.allClaimed && !daily.bonusClaimed) count += 1;
  return count;
}
