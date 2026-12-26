import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CONCUSSION_CHANCE,
  CONCUSSION_GUN_MOVE_SEC,
  CONCUSSION_TURRET_SEC,
  createTankDiagramState,
  resetTankDiagramState,
  resolveTankDiagramZone,
  shouldTriggerConcussion,
} from './combatEffects';

test('shouldTriggerConcussion triggers at 25% on penetrating non-MG hits only', () => {
  assert.equal(CONCUSSION_CHANCE, 0.25);
  assert.equal(CONCUSSION_GUN_MOVE_SEC, 5);
  assert.equal(CONCUSSION_TURRET_SEC, 3);

  assert.equal(shouldTriggerConcussion('pen', false, false, () => 0.1), true);
  assert.equal(shouldTriggerConcussion('crit', false, false, () => 0.249), true);
  assert.equal(shouldTriggerConcussion('pen', false, false, () => 0.25), false);
  assert.equal(shouldTriggerConcussion('pen', false, false, () => 0.9), false);

  // Blocked for MG, destroyed target, ricochet, nopen, track, barrel
  assert.equal(shouldTriggerConcussion('pen', true, false, () => 0.01), false);
  assert.equal(shouldTriggerConcussion('pen', false, true, () => 0.01), false);
  assert.equal(shouldTriggerConcussion('ricochet', false, false, () => 0.01), false);
  assert.equal(shouldTriggerConcussion('nopen', false, false, () => 0.01), false);
  assert.equal(shouldTriggerConcussion('track', false, false, () => 0.01), false);
  assert.equal(shouldTriggerConcussion('barrel', false, false, () => 0.01), false);
});

test('resolveTankDiagramZone maps hit parts and local coords accurately', () => {
  assert.equal(resolveTankDiagramZone('barrel', { x: 0, y: 1.5, z: 3.5 }), 'barrel');
  assert.equal(resolveTankDiagramZone('trackL', { x: 1.5, y: 0.4, z: 0 }), 'trackLeft');
  assert.equal(resolveTankDiagramZone('trackR', { x: -1.5, y: 0.4, z: 0 }), 'trackRight');
  assert.equal(resolveTankDiagramZone('turret', { x: 0, y: 2.1, z: 0.2 }), 'turret');
  assert.equal(resolveTankDiagramZone('hull', { x: 0.2, y: 1.0, z: 2.2 }), 'hullFront');
  assert.equal(resolveTankDiagramZone('hull', { x: 0.1, y: 0.6, z: -1.4 }), 'hullRear');
  assert.equal(resolveTankDiagramZone('hull', { x: 0.1, y: 1.2, z: -2.0 }), 'engine');
  assert.equal(resolveTankDiagramZone('hull', { x: 1.5, y: 1.0, z: 0.1 }, 'L'), 'hullLeft');
  assert.equal(resolveTankDiagramZone('hull', { x: -1.5, y: 1.0, z: 0.1 }, 'R'), 'hullRight');
});

test('tank diagram state resets all zones to intact', () => {
  const s = createTankDiagramState();
  s.hullFront = 2;
  s.trackLeft = 1;
  s.barrel = 2;
  s.engine = 2;
  resetTankDiagramState(s);
  assert.deepEqual(s, createTankDiagramState());
});
