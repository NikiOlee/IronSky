import * as THREE from 'three';
import type { TankSpec } from './tanks';
import type { GameWorld } from './world';

const DEG = Math.PI / 180;

export const DORA_TANK_ID = 'schwerer_gustav';

export type DoraAccessMode = 'none' | 'temporary' | 'permanent';

export type DoraGrantDurationId = '15m' | '1h' | '24h' | '7d' | 'perm';

export const DORA_GRANT_DURATIONS: Array<{ id: DoraGrantDurationId; ms: number | null; labelRu: string }> = [
  { id: '15m', ms: 15 * 60 * 1000, labelRu: '15 мин' },
  { id: '1h', ms: 60 * 60 * 1000, labelRu: '1 час' },
  { id: '24h', ms: 24 * 60 * 60 * 1000, labelRu: '24 часа' },
  { id: '7d', ms: 7 * 24 * 60 * 60 * 1000, labelRu: '7 дней' },
  { id: 'perm', ms: null, labelRu: 'Навсегда' },
];

export const DORA_SPEC: TankSpec = {
  id: DORA_TANK_ID,
  name: 'Schwerer Gustav «Дора»',
  role: 'Секретная ж/д артиллерия',
  country: 'Германия',
  gunName: '800-мм ж/д орудие K(E)',
  description:
    'Секретное сверхтяжёлое железнодорожное орудие Владельца. Передвигается только по скрытым рельсам на картах. 10 000 HP, 5 000 урона прямым попаданием, 1 500 сплэш-урона в огромном радиусе.',
  category: 'artillery',
  priceSilver: 0,
  fixedPrice: true,
  maxSpeedKmh: 12,
  maxSpeed: 12 / 3.6,
  maxReverse: 2.5,
  traverseRate: 7 * DEG,
  elevRate: 6 * DEG,
  elevMin: -2 * DEG,
  elevMax: 53 * DEG,
  reload: 15.0,
  muzzleVelocity: 580,
  maxRange: 1100,
  caliber: 0.8,
  penetrationMm: 9999,
  maxHp: 10000,
  gunDamage: 5000,
  frontDamageReduction: 55,
  bossDamageCoef: 100.0,
  armor: {
    hullFront: 650,
    hullSide: 450,
    hullRear: 300,
    deck: 220,
    turretFront: 650,
    turretSide: 450,
    turretRear: 300,
    turretTop: 220,
  },
  damage: {
    front: 5000,
    sideRear: 5000,
    fuel: 9999,
  },
  mg: {
    name: 'Нет пулемёта',
    damage: 0,
    fireRate: 1,
    magSize: 0,
    totalAmmo: 0,
    reloadTime: 1,
    muzzleVelocity: 100,
    maxRange: 10,
    spread: 0,
  },
  noMg: true,
  artillerySight: true,
  artilleryHeightRange: [75, 250],
  artillerySpread: 6,
  splashDamage: 1500,
  splashRadius: 32,
  paintScheme: 'germany_grey',
};

export interface DoraAccessCheckInput {
  uid?: string | null;
  role?: string | null;
  doraAccess?: DoraAccessMode | null;
  doraExpiresAtMs?: number | null;
  ownerUid: string;
  nowMs?: number;
}

export function isDoraAccessActive(input: DoraAccessCheckInput): boolean {
  if (!input.uid) return false;
  if (input.ownerUid && input.uid === input.ownerUid && input.role === 'owner') {
    return true;
  }
  if (input.role === 'owner') {
    return true;
  }
  if (input.doraAccess === 'permanent') {
    return true;
  }
  if (input.doraAccess === 'temporary') {
    const now = input.nowMs ?? Date.now();
    return Number(input.doraExpiresAtMs || 0) > now;
  }
  return false;
}

export function formatDoraStatusRu(
  access: DoraAccessMode | undefined | null,
  expiresAtMs: number | undefined | null,
  nowMs = Date.now(),
): string {
  if (access === 'permanent') return 'Постоянный доступ';
  if (access === 'temporary') {
    const exp = Number(expiresAtMs || 0);
    if (exp > nowMs) {
      return `Временный до ${new Date(exp).toLocaleString('ru-RU')}`;
    }
    return 'Временный доступ истёк';
  }
  return 'Нет доступа';
}

export interface DoraRailLine {
  mapId: string;
  /** World X center of the track line */
  x: number;
  /** World Z start of the track line */
  zStart: number;
  /** World Z end of the track line */
  zEnd: number;
  /** Direction vector in XZ plane (0 or PI/2 oriented) */
  axis: 'x' | 'z';
  /** Fixed coordinate on the perpendicular axis */
  fixedCoord: number;
  /** Start coord along the movement axis */
  minCoord: number;
  /** End coord along the movement axis */
  maxCoord: number;
  /** Initial spawn coordinate along the movement axis */
  spawnCoord: number;
  /** Facing heading in radians when sitting on the track (0 = +Z, PI = -Z, PI/2 = +X) */
  heading: number;
  /** Gauge half-width between twin parallel rails (Schwerer Gustav uses twin double tracks) */
  gaugeHalf: number;
}

/**
 * Stealth railway tracks placed along rear/flank embankments of every playable map.
 * Normal tanks drive straight over the low-profile sleepers without colliding;
 * Schwerer Gustav spawns directly on these rails and moves only along them.
 */
export const DORA_RAILS_BY_MAP: Record<string, DoraRailLine> = {
  hills: {
    mapId: 'hills',
    x: 0,
    zStart: -456,
    zEnd: -456,
    axis: 'x',
    fixedCoord: -456,
    minCoord: -320,
    maxCoord: 320,
    spawnCoord: 0,
    heading: Math.PI * 0.5,
    gaugeHalf: 3.1,
  },
  city: {
    mapId: 'city',
    x: 0,
    zStart: -458,
    zEnd: -458,
    axis: 'x',
    fixedCoord: -458,
    minCoord: -310,
    maxCoord: 310,
    spawnCoord: 0,
    heading: Math.PI * 0.5,
    gaugeHalf: 3.1,
  },
  london: {
    mapId: 'london',
    x: 0,
    zStart: -456,
    zEnd: -456,
    axis: 'x',
    fixedCoord: -456,
    minCoord: -300,
    maxCoord: 300,
    spawnCoord: 0,
    heading: Math.PI * 0.5,
    gaugeHalf: 3.1,
  },
  paris: {
    mapId: 'paris',
    x: 0,
    zStart: -458,
    zEnd: -458,
    axis: 'x',
    fixedCoord: -458,
    minCoord: -300,
    maxCoord: 300,
    spawnCoord: 0,
    heading: Math.PI * 0.5,
    gaugeHalf: 3.1,
  },
  moscow: {
    mapId: 'moscow',
    x: 0,
    zStart: -458,
    zEnd: -458,
    axis: 'x',
    fixedCoord: -458,
    minCoord: -300,
    maxCoord: 300,
    spawnCoord: 0,
    heading: Math.PI * 0.5,
    gaugeHalf: 3.1,
  },
  firing_range: {
    mapId: 'firing_range',
    x: -180,
    zStart: -410,
    zEnd: -410,
    axis: 'x',
    fixedCoord: -410,
    minCoord: -280,
    maxCoord: 280,
    spawnCoord: -90,
    heading: Math.PI * 0.5,
    gaugeHalf: 3.1,
  },
};

export function getDoraRailForMap(mapId: string): DoraRailLine {
  return DORA_RAILS_BY_MAP[mapId] || DORA_RAILS_BY_MAP.hills;
}

export function getDoraSpawnForMap(mapId: string): { x: number; z: number; heading: number } {
  const rail = getDoraRailForMap(mapId);
  if (rail.axis === 'x') {
    return { x: rail.spawnCoord, z: rail.fixedCoord, heading: rail.heading };
  }
  return { x: rail.fixedCoord, z: rail.spawnCoord, heading: rail.heading };
}

export function clampDoraPositionToRail(
  x: number,
  z: number,
  mapId: string,
): { x: number; z: number; heading: number; atLimit: boolean } {
  const rail = getDoraRailForMap(mapId);
  const margin = 13.5;
  if (rail.axis === 'x') {
    const lo = rail.minCoord + margin;
    const hi = rail.maxCoord - margin;
    const clampedX = Math.max(lo, Math.min(hi, x));
    return {
      x: clampedX,
      z: rail.fixedCoord,
      heading: rail.heading,
      atLimit: clampedX !== x,
    };
  }
  const lo = rail.minCoord + margin;
  const hi = rail.maxCoord - margin;
  const clampedZ = Math.max(lo, Math.min(hi, z));
  return {
    x: rail.fixedCoord,
    z: clampedZ,
    heading: rail.heading,
    atLimit: clampedZ !== z,
  };
}

/**
 * Builds stealth low-profile twin double-gauge railway tracks on any map.
 * Weathered steel rails and muted ballast/sleepers blend naturally into the rear terrain.
 */
export function buildDoraRailTrack(world: GameWorld, mapId: string): THREE.Group {
  const rail = getDoraRailForMap(mapId);
  const group = new THREE.Group();
  group.name = `dora_stealth_rails_${mapId}`;

  const length = Math.abs(rail.maxCoord - rail.minCoord);
  const midCoord = (rail.minCoord + rail.maxCoord) * 0.5;
  const segLen = 16;
  const segCount = Math.ceil(length / segLen);

  // Subtle weathered gravel ballast bed
  const ballastMat = new THREE.MeshStandardMaterial({
    color: 0x45433e,
    roughness: 0.96,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // Dark weathered creosote sleepers
  const sleeperMat = new THREE.MeshStandardMaterial({
    color: 0x2f251e,
    roughness: 0.92,
    metalness: 0.05,
  });

  // Aged dark steel rails with slight metallic top sheen
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x5c6066,
    roughness: 0.42,
    metalness: 0.85,
  });

  const endStopMat = new THREE.MeshStandardMaterial({
    color: 0x3b3d40,
    roughness: 0.68,
    metalness: 0.55,
  });

  const sleeperGeo = new THREE.BoxGeometry(0.32, 0.08, rail.gaugeHalf * 2 + 1.5);
  const sleeperCount = Math.floor(length / 1.85);
  const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
  sleepers.receiveShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < sleeperCount; i++) {
    const c = rail.minCoord + i * 1.85 + 0.9;
    const wx = rail.axis === 'x' ? c : rail.fixedCoord;
    const wz = rail.axis === 'x' ? rail.fixedCoord : c;
    const wy = world.heightAt(wx, wz);
    dummy.position.set(wx, wy + 0.035, wz);
    dummy.rotation.set(0, rail.axis === 'x' ? 0 : Math.PI * 0.5, 0);
    dummy.updateMatrix();
    sleepers.setMatrixAt(i, dummy.matrix);
  }
  sleepers.instanceMatrix.needsUpdate = true;
  sleepers.computeBoundingSphere();
  group.add(sleepers);

  // Twin parallel double-track rails (4 rails total, iconic for Schwerer Gustav)
  const railOffsets = [-rail.gaugeHalf, -rail.gaugeHalf + 1.435, rail.gaugeHalf - 1.435, rail.gaugeHalf];
  const ballastGeo = new THREE.BoxGeometry(segLen + 0.4, 0.06, rail.gaugeHalf * 2 + 2.6);
  const railSegGeo = new THREE.BoxGeometry(segLen + 0.25, 0.14, 0.13);

  for (let i = 0; i < segCount; i++) {
    const c0 = rail.minCoord + i * segLen;
    const c1 = Math.min(rail.maxCoord, c0 + segLen);
    const cm = (c0 + c1) * 0.5;
    const wx0 = rail.axis === 'x' ? c0 : rail.fixedCoord;
    const wz0 = rail.axis === 'x' ? rail.fixedCoord : c0;
    const wx1 = rail.axis === 'x' ? c1 : rail.fixedCoord;
    const wz1 = rail.axis === 'x' ? rail.fixedCoord : c1;
    const y0 = world.heightAt(wx0, wz0);
    const y1 = world.heightAt(wx1, wz1);
    const ym = (y0 + y1) * 0.5;
    const slope = Math.atan2(y1 - y0, Math.max(0.1, c1 - c0));

    const bMesh = new THREE.Mesh(ballastGeo, ballastMat);
    bMesh.receiveShadow = true;
    const wxm = rail.axis === 'x' ? cm : rail.fixedCoord;
    const wzm = rail.axis === 'x' ? rail.fixedCoord : cm;
    bMesh.position.set(wxm, ym + 0.015, wzm);
    if (rail.axis === 'x') {
      bMesh.rotation.set(0, 0, slope);
    } else {
      bMesh.rotation.set(-slope, Math.PI * 0.5, 0);
    }
    group.add(bMesh);

    for (const ro of railOffsets) {
      const rMesh = new THREE.Mesh(railSegGeo, steelMat);
      rMesh.castShadow = false;
      rMesh.receiveShadow = true;
      if (rail.axis === 'x') {
        rMesh.position.set(cm, ym + 0.11, rail.fixedCoord + ro);
        rMesh.rotation.set(0, 0, slope);
      } else {
        rMesh.position.set(rail.fixedCoord + ro, ym + 0.11, cm);
        rMesh.rotation.set(-slope, Math.PI * 0.5, 0);
      }
      group.add(rMesh);
    }
  }

  // Discreet dark buffer stops at both ends of the rail line
  const stopGeo = new THREE.BoxGeometry(0.9, 1.35, rail.gaugeHalf * 2 + 1.4);
  for (const endC of [rail.minCoord, rail.maxCoord]) {
    const wx = rail.axis === 'x' ? endC : rail.fixedCoord;
    const wz = rail.axis === 'x' ? rail.fixedCoord : endC;
    const wy = world.heightAt(wx, wz);
    const stop = new THREE.Mesh(stopGeo, endStopMat);
    stop.position.set(wx, wy + 0.65, wz);
    stop.rotation.y = rail.axis === 'x' ? 0 : Math.PI * 0.5;
    stop.castShadow = true;
    stop.receiveShadow = true;
    group.add(stop);
  }

  // Keep reference metadata clean
  group.userData = { mapId, midCoord, isDoraRails: true };
  return group;
}

export function disposeDoraRailTrack(group: THREE.Group): void {
  const mats = new Set<THREE.Material>();
  const geos = new Set<THREE.BufferGeometry>();
  group.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.geometry) geos.add(m.geometry);
    if (m.material) {
      if (Array.isArray(m.material)) m.material.forEach((x) => mats.add(x));
      else mats.add(m.material);
    }
  });
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
}

/**
 * Builds the colossal composite 3D Schwerer Gustav (Dora) 800mm railway gun model
 * attached directly into a Tank's hull/turret/gunPivot/barrelGroup/muzzle hierarchy.
 */
export function buildDoraModelRig(params: {
  hullGroup: THREE.Group;
  turretGroup: THREE.Group;
  gunPivot: THREE.Group;
  barrelGroup: THREE.Group;
  muzzle: THREE.Object3D;
  shadowMeshes: THREE.Object3D[];
}): void {
  const { hullGroup, turretGroup, gunPivot, barrelGroup, muzzle, shadowMeshes } = params;

  const panzerDark = new THREE.MeshStandardMaterial({
    color: 0x3b4046,
    roughness: 0.62,
    metalness: 0.35,
  });
  const panzerSteel = new THREE.MeshStandardMaterial({
    color: 0x26292e,
    roughness: 0.38,
    metalness: 0.78,
  });
  const gunSteel = new THREE.MeshStandardMaterial({
    color: 0x4b5058,
    roughness: 0.32,
    metalness: 0.86,
  });
  const brassAccent = new THREE.MeshStandardMaterial({
    color: 0xa6894d,
    roughness: 0.34,
    metalness: 0.82,
  });
  const hazardStripe = new THREE.MeshStandardMaterial({
    color: 0xc97b28,
    roughness: 0.72,
    metalness: 0.12,
  });
  const railWheelMat = new THREE.MeshStandardMaterial({
    color: 0x202226,
    roughness: 0.45,
    metalness: 0.84,
  });

  const addShadow = (obj: THREE.Mesh) => {
    obj.castShadow = true;
    obj.receiveShadow = true;
    shadowMeshes.push(obj);
    return obj;
  };

  // === 1. Twin massive railway bogie carriages (40 wheelsets simulated via composite bogies) ===
  const wheelGeo = new THREE.CylinderGeometry(0.68, 0.68, 0.28, 12);
  wheelGeo.rotateZ(Math.PI * 0.5);

  const trackOffsetsX = [-2.95, 2.95];
  for (const tx of trackOffsetsX) {
    // Long twin steel carriage beam per side (24 m long!)
    const carriageBeam = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.95, 24.4), panzerSteel));
    carriageBeam.position.set(tx, 1.35, 0);
    hullGroup.add(carriageBeam);

    // Side armored skirts along bogies
    const skirt = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 23.2), panzerDark));
    skirt.position.set(tx + (tx > 0 ? 1.12 : -1.12), 1.3, 0);
    hullGroup.add(skirt);

    // 10 heavy steel rail wheels per side (20 wheels visible total)
    for (let wi = 0; wi < 10; wi++) {
      const wz = -10.8 + wi * 2.4;
      const wOuter = addShadow(new THREE.Mesh(wheelGeo, railWheelMat));
      wOuter.position.set(tx + 0.72, 0.68, wz);
      hullGroup.add(wOuter);
      const wInner = addShadow(new THREE.Mesh(wheelGeo, railWheelMat));
      wInner.position.set(tx - 0.72, 0.68, wz);
      hullGroup.add(wInner);
    }

    // End buffer plates with amber markings
    for (const endZ of [-12.45, 12.45]) {
      const buf = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.85, 0.55), hazardStripe));
      buf.position.set(tx, 1.3, endZ);
      hullGroup.add(buf);
    }
  }

  // Cross-bracing steel deck connecting the twin rail carriages
  const mainDeck = addShadow(new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.75, 20.6), panzerDark));
  mainDeck.position.set(0, 2.05, 0);
  hullGroup.add(mainDeck);

  // Rear heavy counterweight & ammunition loading gantry platform
  const rearDeck = addShadow(new THREE.Mesh(new THREE.BoxGeometry(7.9, 1.45, 6.2), panzerDark));
  rearDeck.position.set(0, 3.05, -7.1);
  hullGroup.add(rearDeck);

  // Side observation catwalks & twin armored control cabs
  for (const sx of [-4.45, 4.45]) {
    const walk = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 18.0), panzerSteel));
    walk.position.set(sx, 2.52, -0.5);
    hullGroup.add(walk);

    const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 18.0), gunSteel);
    railTop.position.set(sx + (sx > 0 ? 0.42 : -0.42), 3.45, -0.5);
    hullGroup.add(railTop);
  }

  // Twin armored command / hydraulic power cabs
  for (const cx of [-3.35, 3.35]) {
    const cab = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.15, 3.9), panzerDark));
    cab.position.set(cx, 3.55, 6.2);
    hullGroup.add(cab);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.35, 0.16), brassAccent);
    visor.position.set(cx, 4.05, 8.2);
    hullGroup.add(visor);
  }

  // Iconic twin high steel girder cheeks supporting the trunnions
  for (const gx of [-2.4, 2.4]) {
    const girder = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.05, 4.8, 16.4), panzerSteel));
    girder.position.set(gx, 4.55, -0.6);
    hullGroup.add(girder);

    const trunnionCap = addShadow(
      new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.35, 16).rotateZ(Math.PI * 0.5), gunSteel),
    );
    trunnionCap.position.set(gx, 6.15, -0.8);
    hullGroup.add(trunnionCap);
  }

  // Cross-arch bridge behind the breech
  const archTop = addShadow(new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.85, 2.1), panzerDark));
  archTop.position.set(0, 6.95, -7.8);
  hullGroup.add(archTop);

  // Turret / gun carriage cradle (positioned cleanly inside _applyPose height)
  turretGroup.position.set(0, 5.85, -0.8);
  const cradleBlock = addShadow(new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.25, 8.8), panzerDark));
  cradleBlock.position.set(0, 0.25, -0.4);
  turretGroup.add(cradleBlock);

  // Twin curved elevation gear arcs
  for (const ax of [-2.02, 2.02]) {
    const arc = addShadow(new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.18, 8, 18, Math.PI * 0.65), brassAccent));
    arc.rotation.y = Math.PI * 0.5;
    arc.rotation.z = -Math.PI * 0.15;
    arc.position.set(ax, -0.5, 0.2);
    turretGroup.add(arc);
  }

  // Gun pivot & monumental 800mm barrel assembly (nearly 24 m barrel length!)
  gunPivot.position.set(0, 0.35, 0.2);
  barrelGroup.position.set(0, 0, 0);

  // Heavy breech block & recuperator sled
  const breech = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.25, 4.4), panzerSteel));
  breech.position.set(0, 0.05, -4.6);
  barrelGroup.add(breech);

  //twin hydraulic recoil cylinders
  for (const rx of [-1.25, 1.25]) {
    const cyl = addShadow(
      new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 9.2, 12).rotateX(Math.PI * 0.5), brassAccent),
    );
    cyl.position.set(rx, -0.78, 1.8);
    barrelGroup.add(cyl);
  }

  // Stepped 800mm siege gun barrel (3 tapered sections)
  const bRear = addShadow(
    new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.08, 7.6, 18).rotateX(Math.PI * 0.5), gunSteel),
  );
  bRear.position.set(0, 0, 1.6);
  barrelGroup.add(bRear);

  const bMid = addShadow(
    new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.94, 7.8, 18).rotateX(Math.PI * 0.5), gunSteel),
  );
  bMid.position.set(0, 0, 9.2);
  barrelGroup.add(bMid);

  const bFront = addShadow(
    new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.74, 7.2, 18).rotateX(Math.PI * 0.5), panzerSteel),
  );
  bFront.position.set(0, 0, 16.5);
  barrelGroup.add(bFront);

  // Reinforced 800mm muzzle ring
  const muzzleRing = addShadow(
    new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.78, 1.05, 18).rotateX(Math.PI * 0.5), brassAccent),
  );
  muzzleRing.position.set(0, 0, 20.1);
  barrelGroup.add(muzzleRing);

  // Muzzle bore opening
  const bore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.44, 0.44, 0.35, 14).rotateX(Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.95, metalness: 0.1 }),
  );
  bore.position.set(0, 0, 20.52);
  barrelGroup.add(bore);

  // Place muzzle reference at the tip of the 800mm barrel
  muzzle.position.set(0, 0, 20.85);
}
