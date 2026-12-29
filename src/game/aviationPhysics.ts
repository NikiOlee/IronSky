export type AviationTeam = 'ally' | 'enemy';

export interface AviationBounds {
  halfWidth: number;
  halfLength: number;
  minAlt: number;
  maxAlt: number;
}

export const AN2_SPEC = {
  id: 'an2',
  maxSpeedKmh: 70,
  minSpeedKmh: 28,
  cruiseSpeedKmh: 54,
  maxSpeed: 70 / 3.6,
  minSpeed: 28 / 3.6,
  cruiseSpeed: 54 / 3.6,
  accelRate: 11.5,
  decelRate: 10.5,
  yawRate: 1.05,
  pitchRate: 1.15,
  maxPitch: 0.62,
  minPitch: -0.58,
  maxRoll: 0.56,
  mousePitchSensitivity: 0.0038,
  mgDamage: 8,
  mgFireInterval: 0.4, // Slow MG cadence (400 ms between shots while holding LMB)
  mgSpeed: 240,
  mgRange: 640,
  maxHp: 120,
  hitRadius: 5.8,
  respawnSeconds: 3.0,
  teamSize: 10, // 10v10 including the player (player + 9 allies vs 10 enemies)
  cameraMode: 'third_person_only' as const,
} as const;

export const AVIATION_MAP_BOUNDS: AviationBounds = {
  halfWidth: 920,
  halfLength: 1450,
  minAlt: 7,
  maxAlt: 260,
};

export interface AircraftState {
  id: string;
  name: string;
  team: AviationTeam;
  isPlayer: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number; // 0 faces -Z; positive yaw turns LEFT (CCW from top)
  pitch: number; // positive pitches NOSE UP
  roll: number; // positive rolls RIGHT wing down (visual banking)
  speed: number; // m/s
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnT: number;
  fireCd: number;
  propAngle: number;
  kills: number;
  deaths: number;
  aiPhase: number;
  aiTargetId: string | null;
  aiWantFire: boolean;
  aiStrafeSign: number;
  aiChangeT: number;
}

export interface AircraftInput {
  throttleUp: boolean; // W: increase speed
  throttleDown: boolean; // S: decrease speed
  turnLeft: boolean; // A: turn left
  turnRight: boolean; // D: turn right
  pitchDelta: number; // Mouse Y delta: positive (mouse back/down) => pitch UP; negative (mouse forward/up) => pitch DOWN
  fire: boolean; // LMB held
}

export interface AviationBullet {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  team: AviationTeam;
  ownerId: string;
  damage: number;
  life: number;
  maxLife: number;
}

const ALLY_CALLSIGNS = [
  'Сокол-1',
  'Беркут-2',
  'Стриж-3',
  'Грач-4',
  'Ястреб-5',
  'Чайка-6',
  'Журавль-7',
  'Кедр-8',
  'Север-9',
];

const ENEMY_CALLSIGNS = [
  'Коршун-1',
  'Ворон-2',
  'Фантом-3',
  'Вектор-4',
  'Шторм-5',
  'Кобра-6',
  'Гром-7',
  'Акула-8',
  'Вихрь-9',
  'Зенит-10',
];

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function wrapAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

/** Forward unit vector matching Three.js YXZ convention where yaw=0 faces -Z. */
export function getAircraftForward(yaw: number, pitch: number): { x: number; y: number; z: number } {
  const cp = Math.cos(pitch);
  return {
    x: -Math.sin(yaw) * cp,
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * cp,
  };
}

export function spawnAircraftAtBase(plane: AircraftState, slotIndex: number): void {
  const isAlly = plane.team === 'ally';
  const row = Math.floor(slotIndex / 5);
  const col = (slotIndex % 5) - 2;
  const sideZ = isAlly ? 720 + row * 72 : -720 - row * 72;
  const laneX = col * 86 + (isAlly ? 0 : 12);
  plane.x = laneX;
  plane.y = 48 + (slotIndex % 3) * 14 + (plane.isPlayer ? 6 : 0);
  plane.z = sideZ;
  plane.yaw = isAlly ? 0 : Math.PI;
  plane.pitch = 0.02;
  plane.roll = 0;
  plane.speed = AN2_SPEC.cruiseSpeed;
  plane.hp = plane.maxHp;
  plane.alive = true;
  plane.respawnT = 0;
  plane.fireCd = 0;
  plane.aiWantFire = false;
  plane.aiTargetId = null;
}

export function createAviationRoster(playerName = 'Пилот'): AircraftState[] {
  const units: AircraftState[] = [];
  const teamSize = AN2_SPEC.teamSize;

  // Player counts as 1 of the 10 allied aircraft.
  const player: AircraftState = {
    id: 'player',
    name: playerName,
    team: 'ally',
    isPlayer: true,
    x: 0,
    y: 54,
    z: 720,
    yaw: 0,
    pitch: 0,
    roll: 0,
    speed: AN2_SPEC.cruiseSpeed,
    hp: AN2_SPEC.maxHp,
    maxHp: AN2_SPEC.maxHp,
    alive: true,
    respawnT: 0,
    fireCd: 0,
    propAngle: 0,
    kills: 0,
    deaths: 0,
    aiPhase: 0,
    aiTargetId: null,
    aiWantFire: false,
    aiStrafeSign: 1,
    aiChangeT: 2,
  };
  spawnAircraftAtBase(player, 2);
  units.push(player);

  for (let i = 0; i < teamSize - 1; i++) {
    const slot = i < 2 ? i : i + 1;
    const ally: AircraftState = {
      id: `ally-${i + 1}`,
      name: ALLY_CALLSIGNS[i] ?? `Союз-${i + 1}`,
      team: 'ally',
      isPlayer: false,
      x: 0,
      y: 50,
      z: 720,
      yaw: 0,
      pitch: 0,
      roll: 0,
      speed: AN2_SPEC.cruiseSpeed,
      hp: AN2_SPEC.maxHp,
      maxHp: AN2_SPEC.maxHp,
      alive: true,
      respawnT: 0,
      fireCd: Math.random() * AN2_SPEC.mgFireInterval,
      propAngle: Math.random() * Math.PI * 2,
      kills: 0,
      deaths: 0,
      aiPhase: i * 0.87,
      aiTargetId: null,
      aiWantFire: false,
      aiStrafeSign: i % 2 === 0 ? 1 : -1,
      aiChangeT: 1.5 + (i % 4) * 0.7,
    };
    spawnAircraftAtBase(ally, slot);
    units.push(ally);
  }

  for (let i = 0; i < teamSize; i++) {
    const enemy: AircraftState = {
      id: `enemy-${i + 1}`,
      name: ENEMY_CALLSIGNS[i] ?? `Враг-${i + 1}`,
      team: 'enemy',
      isPlayer: false,
      x: 0,
      y: 52,
      z: -720,
      yaw: Math.PI,
      pitch: 0,
      roll: 0,
      speed: AN2_SPEC.cruiseSpeed,
      hp: AN2_SPEC.maxHp,
      maxHp: AN2_SPEC.maxHp,
      alive: true,
      respawnT: 0,
      fireCd: Math.random() * AN2_SPEC.mgFireInterval,
      propAngle: Math.random() * Math.PI * 2,
      kills: 0,
      deaths: 0,
      aiPhase: i * 1.13 + 0.5,
      aiTargetId: null,
      aiWantFire: false,
      aiStrafeSign: i % 2 === 0 ? -1 : 1,
      aiChangeT: 1.2 + (i % 5) * 0.65,
    };
    spawnAircraftAtBase(enemy, i);
    units.push(enemy);
  }

  return units;
}

export function stepAn2Flight(
  plane: AircraftState,
  input: AircraftInput,
  dt: number,
  bounds: AviationBounds = AVIATION_MAP_BOUNDS,
  groundYAt?: (x: number, z: number) => number,
  slotIndex = 0,
): { respawned: boolean } {
  if (!plane.alive) {
    plane.respawnT -= dt;
    if (plane.respawnT <= 0) {
      spawnAircraftAtBase(plane, slotIndex);
      return { respawned: true };
    }
    return { respawned: false };
  }

  // Throttle control: W increases speed up to 70 km/h, S decreases speed.
  if (input.throttleUp && !input.throttleDown) {
    plane.speed = Math.min(AN2_SPEC.maxSpeed, plane.speed + AN2_SPEC.accelRate * dt);
  } else if (input.throttleDown && !input.throttleUp) {
    plane.speed = Math.max(AN2_SPEC.minSpeed, plane.speed - AN2_SPEC.decelRate * dt);
  } else {
    plane.speed = clamp(plane.speed, AN2_SPEC.minSpeed, AN2_SPEC.maxSpeed);
  }

  // Yaw control: A turns left (+yaw), D turns right (-yaw).
  const turnInput = (input.turnLeft ? 1 : 0) - (input.turnRight ? 1 : 0);
  plane.yaw = wrapAngle(plane.yaw + turnInput * AN2_SPEC.yawRate * dt);

  // Mouse pitch control:
  // mouse back/down (positive pitchDelta) => plane climbs (positive pitch)
  // mouse forward/up (negative pitchDelta) => plane descends (negative pitch)
  if (Math.abs(input.pitchDelta) > 1e-6) {
    plane.pitch = clamp(
      plane.pitch + input.pitchDelta * AN2_SPEC.mousePitchSensitivity,
      AN2_SPEC.minPitch,
      AN2_SPEC.maxPitch,
    );
  }

  // Visual banking roll into turns (D banks right wing down => negative roll Z in Three.js or positive roll helper).
  const targetRoll = turnInput * -AN2_SPEC.maxRoll;
  const rollLerp = 1 - Math.exp(-5.5 * dt);
  plane.roll += (targetRoll - plane.roll) * rollLerp;

  // Cooldown & propeller rotation (scales with airspeed).
  plane.fireCd = Math.max(0, plane.fireCd - dt);
  const speedRatio = clamp(plane.speed / AN2_SPEC.maxSpeed, 0.35, 1.0);
  plane.propAngle = (plane.propAngle + dt * (22 + speedRatio * 34)) % (Math.PI * 2);

  // Integrate velocity along aircraft forward vector.
  const fwd = getAircraftForward(plane.yaw, plane.pitch);
  plane.x += fwd.x * plane.speed * dt;
  plane.y += fwd.y * plane.speed * dt;
  plane.z += fwd.z * plane.speed * dt;

  // Soft keep-in-bounds turnback so aircraft stay over the lush green valley.
  if (Math.abs(plane.x) > bounds.halfWidth) {
    plane.x = clamp(plane.x, -bounds.halfWidth, bounds.halfWidth);
    const toCenterYaw = Math.atan2(plane.x, plane.z);
    plane.yaw = wrapAngle(plane.yaw + wrapAngle(toCenterYaw - plane.yaw) * Math.min(1, dt * 1.4));
  }
  if (Math.abs(plane.z) > bounds.halfLength) {
    plane.z = clamp(plane.z, -bounds.halfLength, bounds.halfLength);
    const toCenterYaw = Math.atan2(plane.x, plane.z);
    plane.yaw = wrapAngle(plane.yaw + wrapAngle(toCenterYaw - plane.yaw) * Math.min(1, dt * 1.4));
  }

  const terrainH = groundYAt ? groundYAt(plane.x, plane.z) : 0;
  const minY = Math.max(bounds.minAlt, terrainH + 6);
  if (plane.y < minY) {
    plane.y = minY;
    if (plane.pitch < 0.04) plane.pitch = Math.min(0.14, plane.pitch + dt * 1.2);
  } else if (plane.y > bounds.maxAlt) {
    plane.y = bounds.maxAlt;
    if (plane.pitch > -0.02) plane.pitch = Math.max(-0.1, plane.pitch - dt * 1.0);
  }

  return { respawned: false };
}

export function stepAn2Bot(
  plane: AircraftState,
  allUnits: readonly AircraftState[],
  dt: number,
  bounds: AviationBounds = AVIATION_MAP_BOUNDS,
  groundYAt?: (x: number, z: number) => number,
  slotIndex = 0,
): { respawned: boolean } {
  if (!plane.alive) {
    return stepAn2Flight(
      plane,
      { throttleUp: false, throttleDown: false, turnLeft: false, turnRight: false, pitchDelta: 0, fire: false },
      dt,
      bounds,
      groundYAt,
      slotIndex,
    );
  }

  plane.aiPhase += dt;
  plane.aiChangeT -= dt;

  // Pick nearest living enemy aircraft.
  let target: AircraftState | null = null;
  let bestDistSq = Infinity;
  for (let i = 0; i < allUnits.length; i++) {
    const u = allUnits[i];
    if (!u.alive || u.team === plane.team) continue;
    const dx = u.x - plane.x;
    const dy = u.y - plane.y;
    const dz = u.z - plane.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      target = u;
    }
  }

  let wantX = Math.sin(plane.aiPhase * 0.25) * 420;
  let wantY = 62 + Math.sin(plane.aiPhase * 0.4) * 18;
  let wantZ = Math.cos(plane.aiPhase * 0.2) * 520;
  let dist = Math.hypot(wantX - plane.x, wantZ - plane.z);

  if (target) {
    plane.aiTargetId = target.id;
    const tdx = target.x - plane.x;
    const tdy = target.y - plane.y;
    const tdz = target.z - plane.z;
    dist = Math.hypot(tdx, tdy, tdz);
    // Lead slightly ahead of target, break away briefly if too close.
    if (dist < 110) {
      if (plane.aiChangeT <= 0) {
        plane.aiStrafeSign *= -1;
        plane.aiChangeT = 2.4;
      }
      wantX = plane.x + plane.aiStrafeSign * 260;
      wantZ = target.z + (plane.team === 'ally' ? 180 : -180);
      wantY = clamp(target.y + 18, 38, 165);
    } else {
      const tFwd = getAircraftForward(target.yaw, target.pitch);
      const lead = Math.min(1.4, dist / AN2_SPEC.mgSpeed);
      wantX = target.x + tFwd.x * target.speed * lead;
      wantY = clamp(target.y + tFwd.y * target.speed * lead, 28, 180);
      wantZ = target.z + tFwd.z * target.speed * lead;
    }
  }

  const dx = wantX - plane.x;
  const dy = wantY - plane.y;
  const dz = wantZ - plane.z;
  const horiz = Math.max(1, Math.hypot(dx, dz));
  // With yaw=0 facing -Z, atan2(-dx, -dz) gives desired yaw.
  const desiredYaw = Math.atan2(-dx, -dz);
  const yawErr = wrapAngle(desiredYaw - plane.yaw);
  const desiredPitch = clamp(Math.atan2(dy, horiz), -0.36, 0.36);
  const pitchErr = desiredPitch - plane.pitch;

  // Convert pitch error into synthetic mouse pitchDelta for shared flight stepper.
  const maxStepPitch = AN2_SPEC.pitchRate * 0.72 * dt;
  const appliedPitch = clamp(pitchErr, -maxStepPitch, maxStepPitch);

  const turnLeft = yawErr > 0.06;
  const turnRight = yawErr < -0.06;
  const throttleUp = dist > 260;
  const throttleDown = dist < 130;

  plane.aiWantFire = Boolean(
    target && dist > 35 && dist < AN2_SPEC.mgRange * 0.78 && Math.abs(yawErr) < 0.24 && Math.abs(pitchErr) < 0.22,
  );

  return stepAn2Flight(
    plane,
    {
      throttleUp,
      throttleDown,
      turnLeft,
      turnRight,
      pitchDelta: appliedPitch / AN2_SPEC.mousePitchSensitivity,
      fire: plane.aiWantFire,
    },
    dt,
    bounds,
    groundYAt,
    slotIndex,
  );
}

export function canFireAn2Mg(plane: AircraftState): boolean {
  return plane.alive && plane.fireCd <= 0;
}

export function markAn2MgFired(plane: AircraftState): void {
  plane.fireCd = AN2_SPEC.mgFireInterval;
}

export function applyAviationDamage(
  target: AircraftState,
  damage: number,
  attacker: AircraftState | undefined,
): { killed: boolean } {
  if (!target.alive) return { killed: false };
  target.hp -= damage;
  if (target.hp <= 0) {
    target.hp = 0;
    target.alive = false;
    target.respawnT = AN2_SPEC.respawnSeconds;
    target.deaths += 1;
    if (attacker && attacker.id !== target.id && attacker.team !== target.team) {
      attacker.kills += 1;
    }
    return { killed: true };
  }
  return { killed: false };
}

export function stepAviationBullet(
  b: AviationBullet,
  units: readonly AircraftState[],
  dt: number,
): { expired: boolean; hitTarget: AircraftState | null; killed: boolean } {
  b.life += dt;
  if (b.life >= b.maxLife) {
    return { expired: true, hitTarget: null, killed: false };
  }

  const prevX = b.x;
  const prevY = b.y;
  const prevZ = b.z;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;

  const segX = b.x - prevX;
  const segY = b.y - prevY;
  const segZ = b.z - prevZ;
  const segLenSq = segX * segX + segY * segY + segZ * segZ;
  const rSq = AN2_SPEC.hitRadius * AN2_SPEC.hitRadius;

  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    if (!u.alive || u.team === b.team) continue;
    let t = 0;
    if (segLenSq > 1e-6) {
      t = clamp(((u.x - prevX) * segX + (u.y - prevY) * segY + (u.z - prevZ) * segZ) / segLenSq, 0, 1);
    }
    const cx = prevX + segX * t - u.x;
    const cy = prevY + segY * t - u.y;
    const cz = prevZ + segZ * t - u.z;
    if (cx * cx + cy * cy + cz * cz <= rSq) {
      const attacker = units.find((a) => a.id === b.ownerId);
      const { killed } = applyAviationDamage(u, b.damage, attacker);
      return { expired: true, hitTarget: u, killed };
    }
  }

  return { expired: false, hitTarget: null, killed: false };
}

export function getAviationTeamCounts(units: readonly AircraftState[]): {
  allyTotal: number;
  enemyTotal: number;
  allyAlive: number;
  enemyAlive: number;
  allyKills: number;
  enemyKills: number;
} {
  let allyTotal = 0;
  let enemyTotal = 0;
  let allyAlive = 0;
  let enemyAlive = 0;
  let allyKills = 0;
  let enemyKills = 0;
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    if (u.team === 'ally') {
      allyTotal++;
      if (u.alive) allyAlive++;
      allyKills += u.kills;
    } else {
      enemyTotal++;
      if (u.alive) enemyAlive++;
      enemyKills += u.kills;
    }
  }
  return { allyTotal, enemyTotal, allyAlive, enemyAlive, allyKills, enemyKills };
}
