import * as THREE from 'three';

export interface MapPropPalette {
  charred: THREE.MeshStandardMaterial;
  rust: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  sandbag: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  rubble: THREE.MeshStandardMaterial;
  rubbleDark: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  coats: THREE.MeshStandardMaterial[];
  pants: THREE.MeshStandardMaterial[];
}

export function createMapPropPalette(): MapPropPalette {
  return {
    charred: new THREE.MeshStandardMaterial({ color: 0x262422, roughness: 0.96, metalness: 0.25, flatShading: true }),
    rust: new THREE.MeshStandardMaterial({ color: 0x4b3123, roughness: 0.92, metalness: 0.35, flatShading: true }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.8, metalness: 0.5, flatShading: true }),
    sandbag: new THREE.MeshStandardMaterial({ color: 0x9b8c6b, roughness: 0.98, flatShading: true }),
    wood: new THREE.MeshStandardMaterial({ color: 0x6f5133, roughness: 0.92, flatShading: true }),
    woodDark: new THREE.MeshStandardMaterial({ color: 0x453221, roughness: 0.95, flatShading: true }),
    rubble: new THREE.MeshStandardMaterial({ color: 0x7e7b74, roughness: 0.96, flatShading: true }),
    rubbleDark: new THREE.MeshStandardMaterial({ color: 0x58554f, roughness: 0.96, flatShading: true }),
    skin: new THREE.MeshStandardMaterial({ color: 0xd4b092, roughness: 0.88, flatShading: true }),
    coats: [
      new THREE.MeshStandardMaterial({ color: 0x3b4d5f, roughness: 0.9, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x6d3b38, roughness: 0.9, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x4c5844, roughness: 0.9, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x8b7b65, roughness: 0.9, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x35373b, roughness: 0.9, flatShading: true }),
    ],
    pants: [
      new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.92, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x3c4654, roughness: 0.92, flatShading: true }),
      new THREE.MeshStandardMaterial({ color: 0x433b33, roughness: 0.92, flatShading: true }),
    ],
  };
}

function hash01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Procedural destroyed tank hulk for battlefield storytelling.
 * Ground origin at y = 0; faces +Z before yaw rotation.
 */
export function buildWreckedTankHulk(seed: number, pal: MapPropPalette): THREE.Group {
  const g = new THREE.Group();
  const r1 = hash01(seed);
  const r2 = hash01(seed + 11.3);
  const r3 = hash01(seed + 23.7);
  const bodyMat = r1 > 0.45 ? pal.charred : pal.rust;

  // Lower hull + sloped front glacis
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.95, 5.6), bodyMat);
  hull.position.set(0, 0.85, 0);
  hull.castShadow = true;
  hull.receiveShadow = true;
  g.add(hull);

  const glacis = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.45, 1.35), pal.rust);
  glacis.position.set(0, 0.92, 2.55);
  glacis.rotation.x = 0.48;
  g.add(glacis);

  // Rear engine deck vents
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 1.5), pal.darkSteel);
  deck.position.set(0, 1.38, -1.75);
  g.add(deck);

  // Left and right tracks
  for (const sx of [-1.42, 1.42]) {
    const trk = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.78, 5.45), pal.darkSteel);
    trk.position.set(sx, 0.42, 0);
    trk.castShadow = true;
    trk.receiveShadow = true;
    g.add(trk);

    const fender = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 5.65), bodyMat);
    fender.position.set(sx, 0.92, 0);
    g.add(fender);

    // Roadwheels
    for (let wz = -2.1; wz <= 2.11; wz += 1.05) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.42, 7), pal.rust);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx + (sx > 0 ? 0.12 : -0.12), 0.34, wz);
      g.add(wheel);
    }
  }

  // Slightly twisted / blown-off turret
  const turret = new THREE.Group();
  turret.position.set((r2 - 0.5) * 0.45, 1.42 + r3 * 0.1, 0.18 + (r1 - 0.5) * 0.35);
  turret.rotation.y = (r2 - 0.5) * 2.2;
  turret.rotation.z = (r3 - 0.5) * 0.34;
  turret.rotation.x = (r1 - 0.5) * 0.16;

  const tMain = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.78, 2.55), bodyMat);
  tMain.position.set(0, 0.39, -0.1);
  tMain.castShadow = true;
  tMain.receiveShadow = true;
  turret.add(tMain);

  const cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.22, 8), pal.darkSteel);
  cupola.position.set(0.45, 0.86, -0.35);
  turret.add(cupola);

  // Broken / drooped barrel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 3.6 + r2 * 0.8, 7), pal.darkSteel);
  barrel.rotation.x = Math.PI / 2 + 0.14 + r3 * 0.2;
  barrel.position.set(0, 0.38, 2.4);
  barrel.castShadow = true;
  turret.add(barrel);

  // Scorched rubble right next to hull
  const scorch = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.1, 0.08, 9), pal.darkSteel);
  scorch.position.set(0, 0.04, 0);
  g.add(scorch);

  g.add(turret);
  return g;
}

/** Stacked sandbag fortification row (width along X). */
export function buildSandbagWall(length: number, pal: MapPropPalette): THREE.Group {
  const g = new THREE.Group();
  const bagGeo = new THREE.BoxGeometry(0.88, 0.28, 0.44);
  const cols = Math.max(2, Math.round(length / 0.86));
  for (let row = 0; row < 3; row++) {
    const offset = row % 2 === 0 ? 0 : 0.42;
    const count = row % 2 === 0 ? cols : Math.max(1, cols - 1);
    for (let i = 0; i < count; i++) {
      const bag = new THREE.Mesh(bagGeo, pal.sandbag);
      const x = -((cols - 1) * 0.86) * 0.5 + i * 0.86 + offset;
      const jitter = (hash01(row * 31 + i * 17) - 0.5) * 0.06;
      bag.position.set(x, 0.14 + row * 0.25, jitter);
      bag.rotation.y = (hash01(row * 13 + i * 7) - 0.5) * 0.12;
      bag.castShadow = true;
      bag.receiveShadow = true;
      g.add(bag);
    }
  }
  return g;
}

/** Military supply crates cluster. */
export function buildCrateCluster(seed: number, pal: MapPropPalette): THREE.Group {
  const g = new THREE.Group();
  const count = 2 + Math.floor(hash01(seed) * 3);
  for (let i = 0; i < count; i++) {
    const w = 0.85 + hash01(seed + i * 3) * 0.6;
    const h = 0.62 + hash01(seed + i * 5) * 0.45;
    const d = 0.72 + hash01(seed + i * 7) * 0.4;
    const crate = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), i % 2 === 0 ? pal.wood : pal.woodDark);
    if (i < 2) {
      crate.position.set((i === 0 ? -0.52 : 0.58) + (hash01(seed + i) - 0.5) * 0.15, h * 0.5, (hash01(seed + i * 9) - 0.5) * 0.4);
    } else {
      crate.position.set((hash01(seed + i * 2) - 0.5) * 0.55, 0.7 + h * 0.5, (hash01(seed + i * 4) - 0.5) * 0.35);
    }
    crate.rotation.y = (hash01(seed + i * 11) - 0.5) * 0.65;
    crate.castShadow = true;
    crate.receiveShadow = true;
    g.add(crate);
  }
  return g;
}

/** Concrete and brick rubble mound for war-torn urban/village ambience. */
export function buildRubblePile(seed: number, pal: MapPropPalette): THREE.Group {
  const g = new THREE.Group();
  const pieces = 5 + Math.floor(hash01(seed) * 4);
  for (let i = 0; i < pieces; i++) {
    const s = 0.35 + hash01(seed + i * 5.7) * 0.85;
    const mesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(s, 0),
      i % 2 === 0 ? pal.rubble : pal.rubbleDark,
    );
    const a = hash01(seed + i * 9.1) * Math.PI * 2;
    const dist = hash01(seed + i * 3.3) * 1.45;
    mesh.scale.set(1.2, 0.55 + hash01(seed + i) * 0.4, 0.9);
    mesh.position.set(Math.cos(a) * dist, s * 0.32, Math.sin(a) * dist);
    mesh.rotation.set(hash01(seed + i * 2) * 1.2, a, hash01(seed + i * 4) * 1.2);
    mesh.receiveShadow = true;
    g.add(mesh);
  }
  return g;
}

/** Park/sidewalk wooden bench with dark steel legs. */
export function buildBench(pal: MapPropPalette): THREE.Group {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.52), pal.wood);
  seat.position.set(0, 0.48, 0);
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.44, 0.08), pal.wood);
  back.position.set(0, 0.78, -0.24);
  back.rotation.x = -0.14;
  back.castShadow = true;
  g.add(back);

  for (const sx of [-0.76, 0.76]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.46), pal.darkSteel);
    leg.position.set(sx, 0.24, 0);
    g.add(leg);
  }
  return g;
}

/**
 * Low-poly decorative civilian pedestrian silhouette for sidewalks & parks.
 * Strictly visual (no hitbox, non-targetable).
 */
export function buildPedestrian(seed: number, pal: MapPropPalette): THREE.Group {
  const g = new THREE.Group();
  const coatMat = pal.coats[Math.floor(hash01(seed) * pal.coats.length)];
  const pantsMat = pal.pants[Math.floor(hash01(seed + 4.1) * pal.pants.length)];
  const stride = (hash01(seed + 8.3) - 0.5) * 0.35;
  const hScale = 0.92 + hash01(seed + 15.2) * 0.16;

  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.78, 0.18), pantsMat);
  legL.position.set(-0.1, 0.39, stride * 0.5);
  legL.rotation.x = stride * 0.5;
  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.78, 0.18), pantsMat);
  legR.position.set(0.1, 0.39, -stride * 0.5);
  legR.rotation.x = -stride * 0.5;

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.62, 0.25), coatMat);
  torso.position.set(0, 1.07, 0);
  torso.castShadow = true;

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.56, 0.14), coatMat);
  armL.position.set(-0.29, 1.04, -stride * 0.3);
  armL.rotation.x = -stride * 0.4;
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.56, 0.14), coatMat);
  armR.position.set(0.29, 1.04, stride * 0.3);
  armR.rotation.x = stride * 0.4;

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.24), pal.skin);
  head.position.set(0, 1.54, 0);
  head.castShadow = true;

  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 0.26), pal.darkSteel);
  hair.position.set(0, 1.66, -0.01);

  g.add(legL, legR, torso, armL, armR, head, hair);
  g.scale.setScalar(hScale);
  return g;
}
