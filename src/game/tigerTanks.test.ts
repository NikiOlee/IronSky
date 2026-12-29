import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getTankSpec } from './tanks';
import { resolveHit } from './damage';
import { canActivateAbility, consumePrimedShot, createAbilityState, activateAbility } from './abilities';

describe('Tiger I & Tiger II specifications', () => {
  it('matches requested Tiger I stats and price', () => {
    const t1 = getTankSpec('tiger1');
    assert.equal(t1.name, 'Tiger I');
    assert.equal(t1.priceSilver, 2600);
    assert.equal(t1.fixedPrice, true);
    assert.equal(t1.maxHp, 135);
    assert.equal(t1.gunDamage, 50);
    assert.equal(t1.reload, 4.2);
    assert.ok(Math.abs(t1.maxSpeed * 3.6 - 38) < 0.2, `Expected ~38 km/h, got ${t1.maxSpeed * 3.6}`);
    assert.equal(t1.anglingPassive, true);
    assert.equal(t1.ability?.type, 'tiger1_apcr');
    assert.equal(t1.ability?.cooldown, 15);
  });

  it('matches requested Tiger II stats and price', () => {
    const t2 = getTankSpec('tiger2');
    assert.equal(t2.name, 'Tiger II');
    assert.equal(t2.priceSilver, 3700);
    assert.equal(t2.fixedPrice, true);
    assert.equal(t2.maxHp, 160);
    assert.equal(t2.gunDamage, 60);
    assert.equal(t2.reload, 4.8);
    assert.ok(Math.abs(t2.maxSpeed * 3.6 - 32) < 0.2, `Expected ~32 km/h, got ${t2.maxSpeed * 3.6}`);
    assert.equal(t2.kruppSteelPassive, true);
    assert.equal(t2.ability?.type, 'tiger2_suppress_he');
    assert.equal(t2.ability?.cooldown, 20);
  });
});

describe('Tiger I passive «Ромбование» and active «Подкалиберный снаряд»', () => {
  it('reduces incoming hull damage by 15% when stationary or moving slowly', () => {
    const t1 = getTankSpec('tiger1');
    const shell = { muzzleVelocity: 900, penetrationMm: 350, gunDamage: 60 };
    const sideNormal = { x: 1, y: 0, z: 0 };
    const sideDir = { x: -1, y: 0, z: 0 };

    const slowHit = resolveHit('hull', sideNormal, sideDir, shell, 900, undefined, t1, 0);
    assert.equal(slowHit.result, 'pen');
    assert.equal(slowHit.damage, Math.round(60 * 0.85));

    const movingFastHit = resolveHit('hull', sideNormal, sideDir, shell, 900, undefined, t1, 8.0);
    assert.equal(movingFastHit.damage, 60);

    // Turret is not covered by hull angling reduction
    const turretSlowHit = resolveHit('turret', sideNormal, sideDir, shell, 900, undefined, t1, 0);
    assert.equal(turretSlowHit.damage, 60);
  });

  it('primes faster +25% APCR shot that ignores target passive protection', () => {
    const t1 = getTankSpec('tiger1');
    const t2 = getTankSpec('tiger2');
    const state = createAbilityState();
    assert.equal(canActivateAbility(state, t1.ability), true);

    const res = activateAbility(state, t1.ability);
    assert.equal(res.activated, true);
    assert.equal(res.primed, true);

    const primed = consumePrimedShot(state, t1.ability, t1.muzzleVelocity);
    assert.equal(primed.active, true);
    assert.equal(state.cooldownRemaining, 15);
    assert.equal(primed.shellType, 'TIGER1_APCR');
    assert.equal(primed.damage, 63);
    assert.ok(primed.muzzleVelocity > t1.muzzleVelocity);
    assert.equal(primed.ignorePassiveProtection, true);

    const apcrShell = {
      muzzleVelocity: primed.muzzleVelocity,
      penetrationMm: Math.round(t1.penetrationMm * primed.penMult),
      gunDamage: primed.damage,
      ignorePassiveProtection: primed.ignorePassiveProtection,
    };

    // Ignores Tiger I angling passive
    const vsT1Side = resolveHit('hull', { x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 }, apcrShell, primed.muzzleVelocity, undefined, t1, 0);
    assert.equal(vsT1Side.damage, 63);

    // Ignores Tiger II Krupp steel front hull reduction
    const vsT2Front = resolveHit('hull', { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }, apcrShell, primed.muzzleVelocity, undefined, t2, 0);
    assert.equal(vsT2Front.damage, 63);
  });
});

describe('Tiger II passive «Лоб из Крупповской стали» and active «Подавляющий залп»', () => {
  it('takes -25% damage strictly on front hull hits and +15% on rear hits', () => {
    const t2 = getTankSpec('tiger2');
    const shell = { muzzleVelocity: 1000, penetrationMm: 450, gunDamage: 60 };

    const frontHull = resolveHit('hull', { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }, shell, 1000, undefined, t2, 0);
    const sideHull = resolveHit('hull', { x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 }, shell, 1000, undefined, t2, 0);
    const rearHull = resolveHit('hull', { x: 0, y: 0, z: -1 }, { x: 0, y: 0, z: 1 }, shell, 1000, undefined, t2, 0);

    assert.equal(frontHull.result, 'pen');
    assert.equal(frontHull.damage, Math.round(60 * 0.75));
    assert.equal(sideHull.damage, 60);
    assert.equal(rearHull.damage, Math.round(60 * 1.15));

    // Rear vulnerability stays intact even against armor-passive-ignoring APCR
    const apcrRear = resolveHit(
      'hull',
      { x: 0, y: 0, z: -1 },
      { x: 0, y: 0, z: 1 },
      { muzzleVelocity: 1120, penetrationMm: 450, gunDamage: 63, ignorePassiveProtection: true },
      1120,
      undefined,
      t2,
      0,
    );
    assert.equal(apcrRear.damage, Math.round(63 * 1.15));
  });

  it('primes suppressing HE salvo with normal 60 dmg and 40% slow for 3 s', () => {
    const t2 = getTankSpec('tiger2');
    const state = createAbilityState();
    const res = activateAbility(state, t2.ability);
    assert.equal(res.activated, true);
    assert.equal(res.primed, true);

    const primed = consumePrimedShot(state, t2.ability, t2.muzzleVelocity);
    assert.equal(primed.active, true);
    assert.equal(state.cooldownRemaining, 20);
    assert.equal(primed.shellType, 'TIGER2_SUPPRESS_HE');
    assert.equal(primed.damage, 60);
    assert.equal(primed.slowDuration, 3.0);
    assert.equal(primed.slowFactor, 0.6);
  });
});
