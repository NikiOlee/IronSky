import { getTankSpec, type TankSpec } from './tanks';

const DEG = Math.PI / 180;

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface ShellInfo {
  muzzleVelocity: number;
  caliber?: number;
  penetrationMm?: number;
  maxRange?: number;
  gunDamage?: number;
  ignoreArmor?: boolean;
  fixedDamage?: number;
  ignoreAps?: boolean;
  isHe?: boolean;
  heavyCaliber130?: boolean;
  ignorePassiveProtection?: boolean;
  slowDuration?: number;
  slowFactor?: number;
}

export type HitPart = 'hull' | 'turret' | 'trackL' | 'trackR' | 'barrel' | 'fuel';
export type HitResultType = 'pen' | 'crit' | 'nopen' | 'ricochet' | 'track' | 'barrel' | 'fuel';

export interface HitResolution {
  result: HitResultType;
  damage: number;
  base: number;
  effective?: number;
  pen?: number;
  angleDeg: number;
  side?: 'L' | 'R';
  zone?: string;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

// Gun-pivot local bounds expanded so the zone around the barrel & muzzle counts as barrel
export const BARREL_HITBOX_BOUNDS = {
  min: { x: -0.42, y: -0.42, z: -0.35 },
  max: { x: 0.42, y: 0.42, z: 5.65 },
} as const;

export function isPointInBarrelZone(x: number, y: number, z: number): boolean {
  const { min, max } = BARREL_HITBOX_BOUNDS;
  return x >= min.x && x <= max.x && y >= min.y && y <= max.y && z >= min.z && z <= max.z;
}

export function computeFrontDamage(baseGunDamage: number, maxPen: number, target: TankSpec): number {
  if (target.frontDamageRange) {
    const [minDmg, maxDmg] = target.frontDamageRange;
    const t = clamp((baseGunDamage - 55) / 25, 0, 1);
    return Math.round(minDmg + t * (maxDmg - minDmg));
  }
  if (target.frontDamageReduction >= 30) {
    const t = clamp((baseGunDamage - 55) / 15, 0, 1);
    return Math.round(30 + t * 5);
  }
  const smoothboreBonus =
    target.frontDamageReduction >= 20 && target.frontDamageReduction < 25 && maxPen >= 280 && baseGunDamage <= 60 ? 4 : 0;
  return Math.max(15, Math.round(baseGunDamage - target.frontDamageReduction + smoothboreBonus));
}

/**
 * Directional armor & damage calculation for T-55 and future vehicles.
 * Local coordinates: +Z forward, -Z rear, +X left, -X right, +Y up.
 */
export function resolveHit(
  part: HitPart,
  n: Vec3Like,
  vdir: Vec3Like,
  shell: ShellInfo,
  speed: number,
  zone?: string,
  spec: TankSpec = getTankSpec('t55'),
  targetSpeed = 0,
): HitResolution {
  const muzzleV = shell.muzzleVelocity || spec.muzzleVelocity;
  const maxPen = shell.penetrationMm ?? spec.penetrationMm;
  const pen = maxPen * Math.pow(Math.max(0, speed) / muzzleV, 1.2);

  // Fuel tank weakspot (rear/side hull): instant lethal detonation on accurate hit
  if (part === 'fuel' || zone === 'fuel') {
    const cos = clamp(-(vdir.x * n.x + vdir.y * n.y + vdir.z * n.z), 0, 1);
    const angle = Math.acos(cos);
    const dmg = shell.ignoreArmor ? Math.max(spec.damage.fuel, Math.round(shell.fixedDamage ?? 525)) : spec.damage.fuel;
    return {
      result: 'fuel',
      damage: dmg,
      base: spec.armor.hullRear,
      effective: spec.armor.hullRear,
      pen,
      angleDeg: angle / DEG,
      zone: 'fuel',
    };
  }

  // Armor-ignoring special kinetic sabot (e.g. Leopard 2A7V DM63/DM73): bypasses slope, ricochet & frontal cap
  if (shell.ignoreArmor) {
    const cos = clamp(-(vdir.x * n.x + vdir.y * n.y + vdir.z * n.z), 0, 1);
    const angle = Math.acos(cos);
    const dmg = Math.round(shell.fixedDamage ?? shell.gunDamage ?? 525);
    return {
      result: 'crit',
      damage: dmg,
      base: spec.armor.turretFront,
      effective: 0,
      pen: Math.max(pen, 9999),
      angleDeg: angle / DEG,
      zone: part === 'barrel' || part === 'trackL' || part === 'trackR' ? part : 'dm63',
    };
  }

  // Tracks & gun barrel (expanded barrel/muzzle zone rarely ricochets)
  if (part === 'trackL' || part === 'trackR' || part === 'barrel') {
    const cos = clamp(-(vdir.x * n.x + vdir.y * n.y + vdir.z * n.z), 0, 1);
    const ang = Math.acos(cos);
    const limit = part === 'barrel' ? 84 * DEG : 72 * DEG;
    if (ang > limit) {
      return { result: 'ricochet', damage: 0, base: 0, angleDeg: ang / DEG };
    }
    return part === 'barrel'
      ? { result: 'barrel', damage: 6, base: 0, angleDeg: ang / DEG }
      : { result: 'track', damage: 4, base: 0, angleDeg: ang / DEG, side: part === 'trackL' ? 'L' : 'R' };
  }

  const A = spec.armor;
  const isFront = n.z > 0.5;
  const isRear = n.z < -0.5;
  const isTop = Math.abs(n.y) > 0.5;

  let base: number;
  if (isTop) base = part === 'turret' ? A.turretTop : A.deck;
  else if (isFront) base = part === 'turret' ? A.turretFront : A.hullFront;
  else if (isRear) base = part === 'turret' ? A.turretRear : A.hullRear;
  else base = part === 'turret' ? A.turretSide : A.hullSide;

  // Apply realistic frontal glacis slope (sloped ~25° from vertical, extreme wedge on Strv 103C)
  let nx = n.x;
  let ny = n.y;
  let nz = n.z;
  const isWedge = Boolean(spec.wedgeArmor);
  if (isFront && part === 'hull') {
    ny += isWedge ? 0.65 : 0.42;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
  } else if (isFront && part === 'turret') {
    ny += isWedge ? 0.62 : spec.turretless ? 0.42 : spec.id === 'leopard2a4' ? 0.05 : 0.25;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
  }

  const cos = clamp(-(vdir.x * nx + vdir.y * ny + vdir.z * nz), 0, 1);
  const angle = Math.acos(cos);
  const ricochetLimit = isFront ? (isWedge ? 68 * DEG : 60 * DEG) : 72 * DEG;
  if (angle > ricochetLimit) {
    return { result: 'ricochet', damage: 0, base, angleDeg: angle / DEG };
  }

  const isHeavy130 = Boolean(shell.heavyCaliber130);
  const effective = (base / Math.max(cos, 0.05)) * (isHeavy130 ? 0.85 : 1);
  if (pen < effective) {
    return { result: 'nopen', damage: 0, base, effective, pen, angleDeg: angle / DEG };
  }

  const baseGunDamage = shell.gunDamage ?? 60;
  const turretMult =
    part === 'turret' && spec.turretDamageMult !== undefined && spec.turretDamageMult < 1
      ? spec.turretDamageMult
      : 1;
  const heOpenTopMult = shell.isHe && spec.openTopHeMult ? spec.openTopHeMult : 1;
  const heavyCritMult = isHeavy130 ? 1.12 : 1;

  const bypassPassive = Boolean(shell.ignorePassiveProtection);
  const anglingMult =
    !bypassPassive && spec.anglingPassive && part === 'hull' && Math.abs(targetSpeed) <= 2.8 ? 0.85 : 1;
  const kruppFrontMult = !bypassPassive && spec.kruppSteelPassive && part === 'hull' && isFront ? 0.75 : 1;
  const kruppRearMult = spec.kruppSteelPassive && isRear ? 1.15 : 1;

  // Frontal penetration: reduced by target's frontal armor protection
  if (isFront) {
    const rawFrontDmg = bypassPassive ? Math.round(baseGunDamage) : computeFrontDamage(baseGunDamage, maxPen, spec);
    const scaledFront = Math.round(rawFrontDmg * heOpenTopMult * heavyCritMult * anglingMult * kruppFrontMult);
    const frontDmg = turretMult < 1 ? Math.max(8, Math.round(scaledFront * turretMult)) : scaledFront;
    return {
      result: isHeavy130 || bypassPassive ? 'crit' : 'pen',
      damage: frontDmg,
      base,
      effective,
      pen,
      angleDeg: angle / DEG,
      zone: part === 'turret' ? 'turretFront' : 'hullFront',
    };
  }

  // Side / rear / roof penetration: full base damage from the attacker's gun (boosted on fragile SPG flanks & open-top HE, reduced on unmanned turrets)
  const flankMult = !isTop || isRear ? (spec.sideRearDamageMult ?? 1) : 1;
  const rawSideDmg = Math.round(baseGunDamage * flankMult * heOpenTopMult * heavyCritMult * anglingMult * kruppRearMult);
  const finalDmg = turretMult < 1 ? Math.max(10, Math.round(rawSideDmg * turretMult)) : rawSideDmg;
  return {
    result: isHeavy130 || bypassPassive ? 'crit' : 'pen',
    damage: finalDmg,
    base,
    effective,
    pen,
    angleDeg: angle / DEG,
    zone: isRear ? 'rear' : isTop ? 'deck' : 'side',
  };
}

/**
 * Machine gun bullet resolution: deals tiny chip damage (< 1 HP, scaled by attacker tank price)
 * without triggering cannon-grade fuel tank instant kills or track/barrel 1-shot breaks.
 */
export function resolveMgHit(part: HitPart, mgDamage: number): HitResolution {
  const safeDmg = clamp(mgDamage, 0.05, 0.99);
  return {
    result: 'pen',
    damage: safeDmg,
    base: 0,
    angleDeg: 0,
    zone: part,
  };
}

export const SKY_EASTER_MSG = 'Ты что дуралей!? Богов не трогай!';

export function isShotIntoSky(dirY: number, aimRange: number | null, hasWorldHit: boolean): boolean {
  if (hasWorldHit) return false;
  if (aimRange === null && dirY > 0.08) return true;
  return dirY > 0.18;
}
