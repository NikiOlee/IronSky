export const CONCUSSION_CHANCE = 0.25;
export const CONCUSSION_GUN_MOVE_SEC = 5;
export const CONCUSSION_TURRET_SEC = 3;

export type TankDiagramZone =
  | 'hullFront'
  | 'hullLeft'
  | 'hullRight'
  | 'hullRear'
  | 'turret'
  | 'barrel'
  | 'trackLeft'
  | 'trackRight'
  | 'engine';

export const TANK_DIAGRAM_ZONES: readonly TankDiagramZone[] = [
  'hullFront',
  'hullLeft',
  'hullRight',
  'hullRear',
  'turret',
  'barrel',
  'trackLeft',
  'trackRight',
  'engine',
] as const;

export type TankZoneSeverity = 0 | 1 | 2;

export type TankDiagramState = Record<TankDiagramZone, TankZoneSeverity>;

export function createTankDiagramState(): TankDiagramState {
  return {
    hullFront: 0,
    hullLeft: 0,
    hullRight: 0,
    hullRear: 0,
    turret: 0,
    barrel: 0,
    trackLeft: 0,
    trackRight: 0,
    engine: 0,
  };
}

export function resetTankDiagramState(state: TankDiagramState): void {
  for (const z of TANK_DIAGRAM_ZONES) state[z] = 0;
}

/**
 * Returns true if a hit should inflict crew concussion (25% chance on non-MG penetrating hits).
 * Injecting rng makes this deterministic for unit testing.
 */
export function shouldTriggerConcussion(
  result: string,
  isMg: boolean,
  destroyed: boolean,
  rng: () => number = Math.random,
): boolean {
  if (isMg || destroyed) return false;
  if (result !== 'pen' && result !== 'crit') return false;
  return rng() < CONCUSSION_CHANCE;
}

/**
 * Maps a tank hit event's part and tank-local position (where +Z is forward, +X is left)
 * to one of the zones on the top-left paper-doll tank status diagram.
 */
export function resolveTankDiagramZone(
  part: string,
  lp: { x: number; y: number; z: number },
  side?: 'L' | 'R',
): TankDiagramZone {
  if (part === 'barrel') return 'barrel';
  if (part === 'trackL') return 'trackLeft';
  if (part === 'trackR') return 'trackRight';
  if (part === 'turret') return 'turret';

  // Hull hit: distinguish front, rear/engine, left, right
  const ax = Math.abs(lp.x);
  const az = Math.abs(lp.z);
  if (lp.z < -1.15 && ax < 1.3) {
    return lp.z < -1.65 || lp.y > 1.0 ? 'engine' : 'hullRear';
  }
  if (az >= ax * 0.92) {
    if (lp.z >= 0) return 'hullFront';
    return 'hullRear';
  }
  if (side === 'L') return 'hullLeft';
  if (side === 'R') return 'hullRight';
  return lp.x >= 0 ? 'hullLeft' : 'hullRight';
}
