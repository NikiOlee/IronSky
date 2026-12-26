import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addSilver,
  computeDefeatConsolationSilver,
  computeKillReward,
  computeNextTankGoal,
  getSilver,
  hasClaimedTutorialReward,
  isTankOwned,
  markTutorialRewardClaimed,
  purchaseTank,
  resetTutorialRewardFlagForTest,
  setEconomyPersistence,
  setSilver,
  TUTORIAL_REWARD_SILVER_AMOUNT,
  TUTORIAL_REWARD_STORAGE_KEY,
} from './economy';
import { evaluateMatchState, evaluateRoundState, getAllModes, getModeDef, sortScoreboardRows } from './modes';
import { getSelectedTankId, getTankSpec, setSelectedTankId } from './tanks';

test('T-55 is free (0 silver) and owned by default, while paid tanks scale up to KF51 Panther (450000 silver)', () => {
  const t55 = getTankSpec('t55');
  assert.equal(t55.priceSilver, 0);
  assert.equal(isTankOwned('t55'), true);

  const checkBuy = (id: string, expectedPrice: number) => {
    const spec = getTankSpec(id);
    assert.equal(spec.priceSilver, expectedPrice);
    assert.equal(isTankOwned(id), false);

    setSilver(expectedPrice - 100);
    const failed = purchaseTank(id);
    assert.equal(failed.ok, false);
    assert.equal(failed.reason, 'insufficient');
    assert.equal(isTankOwned(id), false);

    addSilver(200); // expectedPrice + 100
    const bought = purchaseTank(id);
    assert.equal(bought.ok, true);
    assert.equal(bought.balance, 100);
    assert.equal(getSilver(), 100);
    assert.equal(isTankOwned(id), true);

    assert.equal(setSelectedTankId(id), id);
    assert.equal(getSelectedTankId(), id);
  };

  checkBuy('wiesel1a4', 550);
  checkBuy('m50ontos', 750);
  checkBuy('m60a3', 1500);
  checkBuy('t62m', 2300);
  checkBuy('t72b3', 4500);
  checkBuy('leopard2a4', 11500);
  checkBuy('ztz96a', 12300);
  checkBuy('m1a1', 12500);
  checkBuy('t90m', 16800);
  checkBuy('challenger2', 19000);
  checkBuy('t14armata', 27000);
  checkBuy('strv103c', 38000);
  checkBuy('merkava4', 65600);
  checkBuy('leclerc', 69300);
  checkBuy('leopard2a7v', 76200);
  checkBuy('k2', 105900);
  checkBuy('m1a2sep', 120000);
  checkBuy('bmpt_terminator', 165000);
  checkBuy('type10', 240000);
  checkBuy('vt1_2', 315000);
  checkBuy('m1a2sepv3', 390000);
  checkBuy('kf51panther', 450000);

  setSelectedTankId('t55');
  setSilver(0);
  assert.equal(getSilver(), 0);
  assert.equal(addSilver(50), 50);
  assert.equal(addSilver(150), 200);
  assert.equal(getSilver(), 200);
});

test('Kill rewards give +50 per kill and +150 / +300 streak bonuses at 10 and 20 kills', () => {
  const k1 = computeKillReward(1);
  assert.equal(k1.baseSilver, 50);
  assert.equal(k1.streakBonus, 0);
  assert.equal(k1.totalSilver, 50);
  assert.equal(k1.bonusLabel, null);

  const k10 = computeKillReward(10);
  assert.equal(k10.baseSilver, 50);
  assert.equal(k10.streakBonus, 150);
  assert.equal(k10.totalSilver, 200);
  assert.ok(k10.bonusLabel);

  const k11 = computeKillReward(11);
  assert.equal(k11.streakBonus, 0);
  assert.equal(k11.totalSilver, 50);

  const k20 = computeKillReward(20);
  assert.equal(k20.baseSilver, 50);
  assert.equal(k20.streakBonus, 300);
  assert.equal(k20.totalSilver, 350);
  assert.ok(k20.bonusLabel);

  const k21 = computeKillReward(21);
  assert.equal(k21.streakBonus, 0);
  assert.equal(k21.totalSilver, 50);
});

test('Mode tdm100 (Бой до 100 киллов) finishes at 100 kills and locks cheats & bot accuracy', () => {
  const mode = getModeDef('tdm100');
  assert.equal(mode.name, 'Бой до 100 киллов');
  assert.equal(mode.teamSize, 4);
  assert.equal(mode.targetKills, 100);
  assert.equal(mode.victoryRewardSilver, 500);
  assert.equal(mode.allowConsole, true);
  assert.equal(mode.allowCheats, false);
  assert.equal(mode.allowBotAccuracy, false);

  const ongoing = evaluateMatchState(mode, 99, 99);
  assert.equal(ongoing.finished, false);
  assert.equal(ongoing.winner, null);
  assert.equal(ongoing.victorySilver, 0);

  const winA = evaluateMatchState(mode, 100, 74);
  assert.equal(winA.finished, true);
  assert.equal(winA.winner, 'A');
  assert.equal(winA.victorySilver, 500);

  const winB = evaluateMatchState(mode, 88, 100);
  assert.equal(winB.finished, true);
  assert.equal(winB.winner, 'B');
  assert.equal(winB.victorySilver, 0);
});

test('Training mode unlocks cheats and bot accuracy, while 5v5 rounds mode enables spectator and round wins', () => {
  const all = getAllModes();
  assert.equal(all.length, 9);

  const tutRange = getModeDef('tutorial_range');
  assert.equal(tutRange.mapOnly, 'firing_range');
  assert.equal(tutRange.silverRewards, false);
  assert.equal(tutRange.recordHistory, false);
  assert.equal(tutRange.allowCheats, false);

  const netPvp = getModeDef('netpvp');
  assert.equal(netPvp.silverRewards, false);
  assert.equal(netPvp.respawns, true);
  assert.equal(netPvp.allowCheats, false);
  assert.equal(netPvp.targetKills, 20);

  const netCoop = getModeDef('netcoop');
  assert.equal(netCoop.silverRewards, false);
  assert.equal(netCoop.respawns, true);
  assert.equal(netCoop.allowCheats, false);
  assert.equal(netCoop.targetKills, 30);

  const bomb = getModeDef('bombardment');
  assert.equal(bomb.teamSize, 1);
  assert.equal(bomb.enemyCount, 0);
  assert.equal(bomb.survivalSeconds, 300);
  assert.equal(bomb.victoryRewardSilver, 1000);
  assert.equal(bomb.mapOnly, 'london');

  const training = getModeDef('training');
  assert.equal(training.name, 'Тренировка');
  assert.equal(training.allowConsole, true);
  assert.equal(training.allowCheats, true);
  assert.equal(training.allowBotAccuracy, true);
  assert.equal(training.silverRewards, false);
  assert.equal(evaluateMatchState(training, 500, 500).finished, false);

  const rounds = getModeDef('rounds5v5');
  assert.equal(rounds.teamSize, 5);
  assert.equal(rounds.respawns, false);
  assert.equal(rounds.spectatorOnDeath, true);
  assert.equal(rounds.allowConsole, true);
  assert.equal(rounds.allowCheats, false);
  assert.equal(rounds.allowBotAccuracy, false);
  assert.equal(rounds.roundsToWin, 3);

  // Mid-round: both sides alive
  const rMid = evaluateRoundState(3, 2, 1, 1, rounds.roundsToWin, rounds.victoryRewardSilver);
  assert.equal(rMid.roundEnded, false);

  // Round win (all enemies destroyed)
  const rWin = evaluateRoundState(2, 0, 1, 1, rounds.roundsToWin, rounds.victoryRewardSilver);
  assert.equal(rWin.roundEnded, true);
  assert.equal(rWin.roundWinner, 'A');
  assert.equal(rWin.teamARounds, 2);
  assert.equal(rWin.matchFinished, false);

  // Match victory on 3rd round win
  const mWin = evaluateRoundState(1, 0, 2, 1, rounds.roundsToWin, rounds.victoryRewardSilver);
  assert.equal(mWin.roundEnded, true);
  assert.equal(mWin.matchFinished, true);
  assert.equal(mWin.matchWinner, 'A');
  assert.equal(mWin.victorySilver, 500);
});

test('Scoreboard sorting orders by highest kills, then fewest deaths, then player first', () => {
  const sorted = sortScoreboardRows([
    { name: 'Т-55 A2', team: 'A', tankName: 'Т-55', kills: 5, deaths: 1, isPlayer: false, alive: true },
    { name: 'ВЫ (Т-55)', team: 'A', tankName: 'Т-55', kills: 5, deaths: 1, isPlayer: true, alive: true },
    { name: 'Т-55 A3', team: 'A', tankName: 'Т-55', kills: 8, deaths: 2, isPlayer: false, alive: true },
  ]);
  assert.equal(sorted[0].name, 'Т-55 A3');
  assert.equal(sorted[1].name, 'ВЫ (Т-55)');
  assert.equal(sorted[2].name, 'Т-55 A2');
});

test('Джагернаут: 6 охотников против босса, респавн включён, награда 1500', () => {
  const m = getModeDef('juggernaut');
  assert.equal(m.name, 'Джагернаут');
  assert.equal(m.teamSize, 6);
  assert.equal(m.boss, true);
  assert.equal(m.respawns, true);
  assert.equal(m.victoryRewardSilver, 1500);
  assert.equal(m.allowCheats, false);
});

test('Guest mode economy persistence flag disables localStorage reads and writes', () => {
  const store = new Map<string, string>();
  const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;
  (globalThis as { localStorage?: Partial<Storage> }).localStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };
  try {
    setEconomyPersistence(true);
    setSilver(500);
    assert.equal(store.get('ironsky.silver.v1'), '500');

    setEconomyPersistence(false);
    setSilver(12345);
    addSilver(100);
    assert.equal(getSilver(), 12445);
    assert.equal(store.get('ironsky.silver.v1'), '500');
  } finally {
    setEconomyPersistence(true);
    (globalThis as { localStorage?: Storage }).localStorage = prevStorage;
  }
});

test('computeDefeatConsolationSilver grants +30% kill bonus, survival step bonus, caps at victory reward, and obeys silverRewards=false', () => {
  assert.equal(
    computeDefeatConsolationSilver({
      silverRewards: true,
      victoryRewardSilver: 500,
      killSilverEarned: 200,
      isSurvivalMode: false,
      survivedSeconds: 120,
    }),
    60,
  );

  assert.equal(
    computeDefeatConsolationSilver({
      silverRewards: true,
      victoryRewardSilver: 1500,
      killSilverEarned: 150,
      isSurvivalMode: true,
      survivedSeconds: 125,
    }),
    85, // floor(150 * 0.3) = 45 + floor(125 / 30) * 10 = 40
  );

  assert.equal(
    computeDefeatConsolationSilver({
      silverRewards: true,
      victoryRewardSilver: 500,
      killSilverEarned: 5000,
      isSurvivalMode: true,
      survivedSeconds: 300,
    }),
    500, // capped at victoryRewardSilver
  );

  assert.equal(
    computeDefeatConsolationSilver({
      silverRewards: false,
      victoryRewardSilver: 1500,
      killSilverEarned: 500,
      isSurvivalMode: true,
      survivedSeconds: 300,
    }),
    0,
  );
});

test('computeNextTankGoal picks cheapest unowned tank and computes estimated battles from history', () => {
  const goalNoHistory = computeNextTankGoal(
    500,
    { total: 0, totalSilver: 0 },
    (id) => id === 't55',
  );
  assert.ok(goalNoHistory);
  assert.equal(goalNoHistory.nextTankId, 'wiesel1a4');
  assert.equal(goalNoHistory.remainingSilver, 50);
  assert.equal(goalNoHistory.estimatedBattles, null);

  const goalWithHistory = computeNextTankGoal(
    500,
    { total: 4, totalSilver: 1000 }, // avg 250/battle
    (id) => id === 't55',
  );
  assert.ok(goalWithHistory);
  assert.equal(goalWithHistory.nextTankId, 'wiesel1a4');
  assert.equal(goalWithHistory.remainingSilver, 50);
  assert.equal(goalWithHistory.estimatedBattles, 1);

  const goalAffordable = computeNextTankGoal(
    2000,
    { total: 2, totalSilver: 500 },
    (id) => id === 't55',
  );
  assert.ok(goalAffordable);
  assert.equal(goalAffordable.remainingSilver, 0);
  assert.equal(goalAffordable.estimatedBattles, 0);

  const goalAllOwned = computeNextTankGoal(5000, { total: 5, totalSilver: 1000 }, () => true);
  assert.equal(goalAllOwned, null);
});

test('Tutorial reward constant is 300 silver and flag persists safely under ironsky.tutorialReward.v1', () => {
  assert.equal(TUTORIAL_REWARD_SILVER_AMOUNT, 300);
  assert.equal(TUTORIAL_REWARD_STORAGE_KEY, 'ironsky.tutorialReward.v1');

  const store = new Map<string, string>();
  const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;
  (globalThis as { localStorage?: Partial<Storage> }).localStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };
  try {
    setEconomyPersistence(true);
    resetTutorialRewardFlagForTest();
    assert.equal(hasClaimedTutorialReward(), false);

    markTutorialRewardClaimed();
    assert.equal(store.get('ironsky.tutorialReward.v1'), '1');
    assert.equal(hasClaimedTutorialReward(), true);

    resetTutorialRewardFlagForTest();
    assert.equal(hasClaimedTutorialReward(), true); // reloaded from localStorage
  } finally {
    resetTutorialRewardFlagForTest();
    (globalThis as { localStorage?: Storage }).localStorage = prevStorage;
  }
});

