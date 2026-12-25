import assert from 'node:assert/strict';
import test from 'node:test';
import { setSilver } from './economy.ts';
import {
  ACCESSORY_CATALOG,
  DECAL_CATALOG,
  DEFAULT_ACCESSORY_ID,
  DEFAULT_DECAL_ID,
  equipAccessoryForTank,
  equipDecalForTank,
  getDecalPlacementForTank,
  getEquippedAccessoryForTank,
  getEquippedDecalForTank,
  isSameDecalPlacement,
  isValidAccessoryId,
  isValidDecalId,
  purchaseAccessory,
  purchaseDecal,
  resetCosmeticsForTests,
  sanitizeDecalPlacement,
  setDecalPlacementForTank,
} from './cosmetics.ts';

test('cosmetics catalog includes festive and non-festive accessories & decals with valid defaults', () => {
  assert.ok(ACCESSORY_CATALOG.length >= 9);
  assert.ok(DECAL_CATALOG.length >= 10);
  assert.equal(isValidAccessoryId('santa_hat'), true);
  assert.equal(isValidAccessoryId('deer_antlers'), true);
  assert.equal(isValidAccessoryId('elf_hat'), true);
  assert.equal(isValidAccessoryId('viking_horns'), true);
  assert.equal(isValidAccessoryId('royal_crown'), true);
  assert.equal(isValidDecalId('shark_teeth'), true);
  assert.equal(isValidDecalId('bee_badge'), true);
  assert.equal(isValidAccessoryId('unknown_hat'), false);
  assert.equal(isValidDecalId('unknown_decal'), false);
});

test('purchasing and equipping accessories and decals deducts silver and isolates per tank', () => {
  resetCosmeticsForTests();
  setSilver(200);
  assert.equal(purchaseAccessory('santa_hat').ok, false);
  assert.equal(getEquippedAccessoryForTank('t72b3'), DEFAULT_ACCESSORY_ID);

  setSilver(1000);
  const accBuy = purchaseAccessory('santa_hat');
  assert.equal(accBuy.ok, true);
  assert.equal(accBuy.balance, 700);
  assert.equal(equipAccessoryForTank('t72b3', 'santa_hat'), true);
  assert.equal(getEquippedAccessoryForTank('t72b3'), 'santa_hat');
  assert.equal(getEquippedAccessoryForTank('m1a2sepv3'), DEFAULT_ACCESSORY_ID);

  const decBuy = purchaseDecal('star_red');
  assert.equal(decBuy.ok, true);
  assert.equal(decBuy.balance, 520);
  assert.equal(equipDecalForTank('t72b3', 'star_red'), true);
  assert.equal(getEquippedDecalForTank('t72b3'), 'star_red');
  assert.equal(getEquippedDecalForTank('m1a2sepv3'), DEFAULT_DECAL_ID);

  // Reject equipping unowned item
  assert.equal(equipAccessoryForTank('t72b3', 'royal_crown'), false);
});

test('decal placements sanitize normals, clamp dimensions, and persist independently per tank', () => {
  resetCosmeticsForTests();
  assert.equal(sanitizeDecalPlacement({ part: 'hull', px: 0, py: 0, pz: 0, nx: 0, ny: 0, nz: 0, size: 1, roll: 0 }), null);
  assert.equal(sanitizeDecalPlacement(null), null);

  const clean = sanitizeDecalPlacement({
    part: 'hull',
    px: 0.5,
    py: 1.2,
    pz: 12.0,
    nx: 0,
    ny: 3,
    nz: 4,
    size: 5.0,
    roll: 0.4,
    mirror: true,
  });
  assert.ok(clean);
  assert.equal(clean.part, 'hull');
  assert.equal(clean.pz, 8);
  assert.equal(clean.size, 2.2);
  assert.equal(clean.ny, 0.6);
  assert.equal(clean.nz, 0.8);
  assert.equal(clean.mirror, true);

  setDecalPlacementForTank('t72b3', clean);
  assert.equal(isSameDecalPlacement(getDecalPlacementForTank('t72b3'), clean), true);
  assert.equal(getDecalPlacementForTank('m1a2sepv3'), null);

  setDecalPlacementForTank('t72b3', null);
  assert.equal(getDecalPlacementForTank('t72b3'), null);
});
