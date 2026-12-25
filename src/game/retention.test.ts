import test from 'node:test';
import assert from 'node:assert/strict';
import { getSilver, setSilver } from './economy';
import {
  ALL_QUESTS_BONUS_SILVER,
  LOGIN_STREAK_REWARDS,
  claimAllQuestsBonus,
  claimDailyLoginReward,
  claimQuestReward,
  consumeFirstWinBonus,
  getDailyQuests,
  getEquippedCamoForTank,
  getIsoWeekId,
  getLoginStreakStatus,
  getTankMastery,
  getUnclaimedRewardCount,
  isFirstWinEligible,
  recordRetentionKill,
  recordRetentionMatchEnd,
  resetRetentionForTest,
  setEquippedCamo,
  unlockSecretBeeMedal,
} from './retention';

test('First victory of the day grants x2 bonus once per tank per day', () => {
  resetRetentionForTest();
  const day1 = new Date('2026-12-21T10:00:00Z');
  const day2 = new Date('2026-12-22T10:00:00Z');

  assert.equal(isFirstWinEligible('t55', day1), true);
  assert.equal(consumeFirstWinBonus('t55', 150, day1), 150);
  assert.equal(isFirstWinEligible('t55', day1), false);
  assert.equal(consumeFirstWinBonus('t55', 150, day1), 0);

  // Another tank is still eligible on the same day
  assert.equal(isFirstWinEligible('maus', day1), true);
  assert.equal(consumeFirstWinBonus('maus', 200, day1), 200);

  // Next day resets eligibility
  assert.equal(isFirstWinEligible('t55', day2), true);
});

test('7-day login streak escalates rewards and resets if a day is missed', () => {
  resetRetentionForTest();
  setSilver(0);
  const d1 = new Date('2026-12-20T08:00:00Z');
  const d2 = new Date('2026-12-21T08:00:00Z');
  const d4 = new Date('2026-12-23T08:00:00Z');

  assert.equal(getLoginStreakStatus(d1).canClaimToday, true);
  const c1 = claimDailyLoginReward(d1);
  assert.equal(c1.claimed, true);
  assert.equal(c1.streak, 1);
  assert.equal(c1.rewardSilver, LOGIN_STREAK_REWARDS[0]);
  assert.equal(claimDailyLoginReward(d1).claimed, false);

  const c2 = claimDailyLoginReward(d2);
  assert.equal(c2.streak, 2);
  assert.equal(c2.rewardSilver, LOGIN_STREAK_REWARDS[1]);

  // Skip d3 -> streak resets to 1
  const c4 = claimDailyLoginReward(d4);
  assert.equal(c4.streak, 1);
  assert.equal(c4.rewardSilver, LOGIN_STREAK_REWARDS[0]);
  assert.equal(getSilver(), LOGIN_STREAK_REWARDS[0] + LOGIN_STREAK_REWARDS[1] + LOGIN_STREAK_REWARDS[0]);
});

test('Daily quests advance, prevent double claim, and grant 3/3 chest bonus', () => {
  resetRetentionForTest();
  setSilver(0);
  const day = new Date('2026-12-21T12:00:00Z');

  const initial = getDailyQuests(day);
  assert.equal(initial.quests.length, 3);

  // Satisfy all possible quest kinds cleanly
  for (let i = 0; i < 6; i++) {
    recordRetentionKill({ tankId: 't55', isFuelKill: i === 0, distanceMeters: i === 1 ? 350 : 80, matchKills: i + 1, now: day });
  }
  recordRetentionMatchEnd({ modeId: 'bombardment', won: true, damageDealt: 500, survivedSeconds: 180, now: day });
  recordRetentionMatchEnd({ modeId: 'dead', won: true, damageDealt: 200, survivedSeconds: 200, now: day });

  const after = getDailyQuests(day);
  assert.equal(after.allCompleted, true);
  let expectedQuestSilver = 0;
  for (const q of after.quests) {
    assert.equal(claimQuestReward(q.id, day), q.rewardSilver);
    assert.equal(claimQuestReward(q.id, day), 0);
    expectedQuestSilver += q.rewardSilver;
  }

  assert.equal(claimAllQuestsBonus(day), ALL_QUESTS_BONUS_SILVER);
  assert.equal(claimAllQuestsBonus(day), 0);
  assert.ok(getSilver() >= expectedQuestSilver + ALL_QUESTS_BONUS_SILVER);
});

test('Tank mastery unlocks camos progressively and guards locked equips', () => {
  resetRetentionForTest();
  assert.equal(setEquippedCamo('t55', 'forest'), false);
  assert.equal(getEquippedCamoForTank('t55'), 'default');

  for (let i = 0; i < 3; i++) {
    recordRetentionKill({ tankId: 't55' });
  }
  const m = getTankMastery('t55');
  assert.equal(m.kills, 3);
  assert.ok(m.unlockedCamos.includes('forest'));
  assert.equal(m.unlockedCamos.includes('winter'), false);
  assert.equal(setEquippedCamo('t55', 'forest'), true);
  assert.equal(getEquippedCamoForTank('t55'), 'forest');
});

test('Secret bee medal unlocks only once and awards unclaimed counter properly', () => {
  resetRetentionForTest();
  setSilver(0);
  const day = new Date('2026-12-21T09:00:00Z');
  assert.equal(getUnclaimedRewardCount(day), 1); // login reward
  const medal = unlockSecretBeeMedal(day);
  assert.ok(medal);
  assert.equal(medal?.id, 'bee_hunter');
  assert.equal(getSilver(), 250);
  assert.equal(unlockSecretBeeMedal(day), null);
  assert.equal(getIsoWeekId(new Date('2026-12-21T00:00:00Z')), '2026-W52');
});
