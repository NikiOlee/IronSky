import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './client';
import { getAccountSnapshot, isEmailVerificationSatisfied } from './accountStore';
import { getIsoWeekId } from '../game/retention';

export type LeaderboardMetric = 'kills' | 'wins' | 'bestSurvivalSec';

export interface WeeklyLeaderboardEntry {
  uid: string;
  nickname: string;
  weekId: string;
  kills: number;
  wins: number;
  bestSurvivalSec: number;
}

const WEEK_ID_RE = /^[0-9]{4}-W[0-9]{2}$/;

export async function submitWeeklyLeaderboardMatch(input: {
  kills: number;
  won: boolean;
  survivedSeconds: number;
  now?: Date;
}): Promise<void> {
  const user = auth.currentUser;
  const snap = getAccountSnapshot();
  if (!user || !isEmailVerificationSatisfied(user, snap.profile) || !snap.profile?.nickname) return;

  const weekId = getIsoWeekId(input.now ?? new Date());
  if (!WEEK_ID_RE.test(weekId)) return;

  const entryPath = `weeklyLeaderboards/${weekId}/entries/${user.uid}`;
  const ref = doc(db, 'weeklyLeaderboards', weekId, 'entries', user.uid);
  const addKills = Math.max(0, Math.min(500, Math.round(input.kills)));
  const addWins = input.won ? 1 : 0;
  const surv = Math.max(0, Math.min(86400, Math.round(input.survivedSeconds)));

  try {
    const existing = await getDoc(ref);
    const prev = existing.exists() ? (existing.data() as Partial<WeeklyLeaderboardEntry>) : {};
    const prevKills = typeof prev.kills === 'number' ? Math.max(0, Math.floor(prev.kills)) : 0;
    const prevWins = typeof prev.wins === 'number' ? Math.max(0, Math.floor(prev.wins)) : 0;
    const prevSurv = typeof prev.bestSurvivalSec === 'number' ? Math.max(0, Math.floor(prev.bestSurvivalSec)) : 0;

    await setDoc(ref, {
      uid: user.uid,
      nickname: snap.profile.nickname.slice(0, 20),
      weekId,
      kills: Math.min(100000, prevKills + addKills),
      wins: Math.min(100000, prevWins + addWins),
      bestSurvivalSec: Math.max(prevSurv, surv),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    // Non-blocking in gameplay: log rich context without crashing battle end screen
    try {
      handleFirestoreError(error, OperationType.WRITE, entryPath);
    } catch {
      // Swallow after structured console error log
    }
  }
}

export async function fetchWeeklyLeaderboard(
  metric: LeaderboardMetric,
  weekId: string = getIsoWeekId(),
  maxRows = 25,
): Promise<WeeklyLeaderboardEntry[]> {
  if (!auth.currentUser || !WEEK_ID_RE.test(weekId)) return [];
  const colPath = `weeklyLeaderboards/${weekId}/entries`;
  try {
    const q = query(
      collection(db, 'weeklyLeaderboards', weekId, 'entries'),
      orderBy(metric, 'desc'),
      limit(Math.max(1, Math.min(50, maxRows))),
    );
    const snap = await getDocs(q);
    const out: WeeklyLeaderboardEntry[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Partial<WeeklyLeaderboardEntry>;
      if (typeof d.uid !== 'string' || typeof d.nickname !== 'string') return;
      out.push({
        uid: d.uid,
        nickname: d.nickname,
        weekId: typeof d.weekId === 'string' ? d.weekId : weekId,
        kills: typeof d.kills === 'number' ? d.kills : 0,
        wins: typeof d.wins === 'number' ? d.wins : 0,
        bestSurvivalSec: typeof d.bestSurvivalSec === 'number' ? d.bestSurvivalSec : 0,
      });
    });
    return out;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}
