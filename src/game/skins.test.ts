import test from 'node:test';
import assert from 'node:assert/strict';
import { getAllTanks } from './tanks';
import {
  BEE_BAN_DURATION_MS,
  BEE_MUTE_DURATION_MS,
  BEE_SKIN_ID,
  DEFAULT_SKIN_ID,
  SKIN_CATALOG,
  applyLocalBeeAnswer,
  getEquippedSkinForTank,
  getSkinsForTank,
  hasAnsweredBeeQuestion,
  hydrateSkinsFromAccount,
  isSkinAllowedForTank,
  purchaseSkinLocal,
  setEquippedSkinLocal,
  setSkinsPersistence,
} from './skins';
import { setSilver } from './economy';

function resetSkinTestState(): void {
  setSkinsPersistence(false);
  hydrateSkinsFromAccount([DEFAULT_SKIN_ID], {}, false);
  setSilver(5000);
}

test('gives every tank multiple skins with partial overlap and no identical full sets', () => {
  resetSkinTestState();
  const tanks = getAllTanks();
  assert.ok(tanks.length >= 24);
  const signatures = new Set<string>();
  let sharedCount = 0;

  for (const s of SKIN_CATALOG) {
    if (!s.isDefault && !s.secret && s.tanks.length > 1) {
      sharedCount++;
    }
  }
  assert.ok(sharedCount > 5);

  for (const tk of tanks) {
    const list = getSkinsForTank(tk.id);
    assert.ok(list.length >= 4, `Tank ${tk.id} should have >= 4 skins, got ${list.length}`);
    assert.equal(
      list.some((s) => s.id === BEE_SKIN_ID),
      false,
      `Secret bee skin must be hidden on ${tk.id}`,
    );
    const sig = list.map((s) => s.id).sort().join('|');
    assert.equal(signatures.has(sig), false, `Duplicate full skin set found for ${tk.id}`);
    signatures.add(sig);
  }
});

test('buys regular skins with silver only and blocks secret skin purchase', () => {
  resetSkinTestState();
  const secretTry = purchaseSkinLocal(BEE_SKIN_ID);
  assert.equal(secretTry.ok, false);
  assert.equal(secretTry.reason, 'secret');

  const buyOk = purchaseSkinLocal('fam_taiga_moss');
  assert.equal(buyOk.ok, true);
  assert.equal(buyOk.balance, 5000 - 350);
  assert.equal(isSkinAllowedForTank('fam_taiga_moss', 't55'), true);
  assert.equal(isSkinAllowedForTank('fam_taiga_moss', 't72b3'), true);
  assert.equal(isSkinAllowedForTank('fam_taiga_moss', 'm1a2sepv3'), false);
  assert.equal(setEquippedSkinLocal('t55', 'fam_taiga_moss'), true);
  assert.equal(setEquippedSkinLocal('m1a2sepv3', 'fam_taiga_moss'), false);
  assert.equal(getEquippedSkinForTank('t55'), 'fam_taiga_moss');
});

test('unlocks secret bee skin on ALL tanks when answering Yes once', () => {
  resetSkinTestState();
  assert.equal(hasAnsweredBeeQuestion(), false);
  const res = applyLocalBeeAnswer(true, 1_000_000);
  assert.equal(res.alreadyAnswered, false);
  assert.equal(res.unlockedBee, true);
  assert.equal(hasAnsweredBeeQuestion(), true);

  for (const tk of getAllTanks()) {
    const list = getSkinsForTank(tk.id);
    assert.equal(
      list.some((s) => s.id === BEE_SKIN_ID),
      true,
      `Bee skin must unlock on ${tk.id}`,
    );
  }
  const second = applyLocalBeeAnswer(false, 2_000_000);
  assert.equal(second.alreadyAnswered, true);
  assert.equal(second.unlockedBee, true);
});

test('applies 5-minute ban and 10-minute mute when answering No once', () => {
  resetSkinTestState();
  const now = 5_000_000;
  const res = applyLocalBeeAnswer(false, now);
  assert.equal(res.alreadyAnswered, false);
  assert.equal(res.unlockedBee, false);
  assert.equal(res.tempBannedUntilMs, now + BEE_BAN_DURATION_MS);
  assert.equal(res.tempMutedUntilMs, now + BEE_MUTE_DURATION_MS);
  assert.equal(hasAnsweredBeeQuestion(), true);

  const retry = applyLocalBeeAnswer(true, now + 1000);
  assert.equal(retry.alreadyAnswered, true);
  assert.equal(retry.unlockedBee, false);
});
