import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AN2_SPEC,
  applyAviationDamage,
  canFireAn2Mg,
  createAviationRoster,
  getAviationTeamCounts,
  markAn2MgFired,
  stepAn2Flight,
  stepAviationBullet,
} from './aviationPhysics';

describe('An-2 aviation physics and beta 10v10 mode', () => {
  it('matches An-2 specs: 70 km/h max speed, 8 dmg wing MG, slow 0.4 s fire cadence, 3rd-person only', () => {
    assert.equal(AN2_SPEC.maxSpeedKmh, 70);
    assert.ok(Math.abs(AN2_SPEC.maxSpeed - 70 / 3.6) < 0.001);
    assert.equal(AN2_SPEC.mgDamage, 8);
    assert.equal(AN2_SPEC.mgFireInterval, 0.4);
    assert.equal(AN2_SPEC.teamSize, 10);
    assert.equal(AN2_SPEC.cameraMode, 'third_person_only');
  });

  it('spawns 10 vs 10 including the player on the allied side', () => {
    const roster = createAviationRoster('TestPilot');
    const counts = getAviationTeamCounts(roster);
    assert.equal(counts.allyTotal, 10);
    assert.equal(counts.enemyTotal, 10);
    assert.equal(roster.filter((u) => u.isPlayer && u.team === 'ally').length, 1);
  });

  it('mouse back/down pitches UP, mouse forward/up pitches DOWN', () => {
    const [player] = createAviationRoster('TestPilot');
    const p0 = player.pitch;
    stepAn2Flight(
      player,
      { throttleUp: false, throttleDown: false, turnLeft: false, turnRight: false, pitchDelta: 50, fire: false },
      0.1,
    );
    assert.ok(player.pitch > p0, 'mouse back (positive delta) must climb / pitch up');

    const p1 = player.pitch;
    stepAn2Flight(
      player,
      { throttleUp: false, throttleDown: false, turnLeft: false, turnRight: false, pitchDelta: -90, fire: false },
      0.1,
    );
    assert.ok(player.pitch < p1, 'mouse forward (negative delta) must descend / pitch down');
  });

  it('W increases speed up to 70 km/h cap, S decreases speed, D turns right, A turns left', () => {
    const [player] = createAviationRoster('TestPilot');
    const v0 = player.speed;
    for (let i = 0; i < 40; i++) {
      stepAn2Flight(
        player,
        { throttleUp: true, throttleDown: false, turnLeft: false, turnRight: false, pitchDelta: 0, fire: false },
        0.1,
      );
    }
    assert.ok(player.speed > v0);
    assert.ok(player.speed <= AN2_SPEC.maxSpeed + 1e-6);

    const vHigh = player.speed;
    stepAn2Flight(
      player,
      { throttleUp: false, throttleDown: true, turnLeft: false, turnRight: false, pitchDelta: 0, fire: false },
      0.3,
    );
    assert.ok(player.speed < vHigh);

    const yaw0 = player.yaw;
    stepAn2Flight(
      player,
      { throttleUp: false, throttleDown: false, turnLeft: false, turnRight: true, pitchDelta: 0, fire: false },
      0.2,
    );
    assert.ok(player.yaw < yaw0, 'D must turn right (negative yaw in -Z forward coords)');

    const yaw1 = player.yaw;
    stepAn2Flight(
      player,
      { throttleUp: false, throttleDown: false, turnLeft: true, turnRight: false, pitchDelta: 0, fire: false },
      0.2,
    );
    assert.ok(player.yaw > yaw1, 'A must turn left (positive yaw in -Z forward coords)');
  });

  it('wing MG enforces 0.4 s cooldown and deals 8 HP damage; destroyed aircraft respawns', () => {
    const roster = createAviationRoster('TestPilot');
    const player = roster[0];
    const enemy = roster.find((u) => u.team === 'enemy')!;

    assert.equal(canFireAn2Mg(player), true);
    markAn2MgFired(player);
    assert.equal(canFireAn2Mg(player), false);
    stepAn2Flight(
      player,
      { throttleUp: false, throttleDown: false, turnLeft: false, turnRight: false, pitchDelta: 0, fire: true },
      0.2,
    );
    assert.equal(canFireAn2Mg(player), false);
    stepAn2Flight(
      player,
      { throttleUp: false, throttleDown: false, turnLeft: false, turnRight: false, pitchDelta: 0, fire: true },
      0.21,
    );
    assert.equal(canFireAn2Mg(player), true);

    const hp0 = enemy.hp;
    const hit = stepAviationBullet(
      {
        x: enemy.x,
        y: enemy.y,
        z: enemy.z + 2,
        vx: 0,
        vy: 0,
        vz: -200,
        team: 'ally',
        ownerId: player.id,
        damage: AN2_SPEC.mgDamage,
        life: 0,
        maxLife: 2,
      },
      roster,
      0.05,
    );
    assert.equal(hit.hitTarget?.id, enemy.id);
    assert.equal(enemy.hp, hp0 - 8);

    const res = applyAviationDamage(enemy, 999, player);
    assert.equal(res.killed, true);
    assert.equal(enemy.alive, false);
    assert.equal(player.kills, 1);
    assert.equal(enemy.deaths, 1);

    const resp = stepAn2Flight(
      enemy,
      { throttleUp: false, throttleDown: false, turnLeft: false, turnRight: false, pitchDelta: 0, fire: false },
      AN2_SPEC.respawnSeconds + 0.1,
    );
    assert.equal(resp.respawned, true);
    assert.equal(enemy.alive, true);
    assert.equal(enemy.hp, AN2_SPEC.maxHp);
  });
});
