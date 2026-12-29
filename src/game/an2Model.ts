import * as THREE from 'three';
import type { AviationTeam } from './aviationPhysics';

export interface An2ModelRig {
  root: THREE.Group;
  body: THREE.Group;
  propeller: THREE.Group;
  muzzleLeft: THREE.Object3D;
  muzzleRight: THREE.Object3D;
  muzzleFlashL: THREE.Mesh;
  muzzleFlashR: THREE.Mesh;
  dispose: () => void;
}

const _tmpV = new THREE.Vector3();

function trackMaterial<T extends THREE.Material>(m: T, list: THREE.Material[]): T {
  list.push(m);
  return m;
}

function trackGeo<T extends THREE.BufferGeometry>(g: T, list: THREE.BufferGeometry[]): T {
  list.push(g);
  return g;
}

export function createAn2Model(team: AviationTeam = 'ally'): An2ModelRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const isAlly = team === 'ally';
  const hullColor = isAlly ? 0x5c7344 : 0x555e68;
  const wingColor = isAlly ? 0x6f8752 : 0x68727d;
  const stripeColor = isAlly ? 0xe08e26 : 0xc94238;
  const undersideColor = isAlly ? 0x8ea6a8 : 0x7f8b94;
  const darkMetal = 0x24282e;

  const hullMat = trackMaterial(
    new THREE.MeshStandardMaterial({ color: hullColor, roughness: 0.62, metalness: 0.14 }),
    mats,
  );
  const wingMat = trackMaterial(
    new THREE.MeshStandardMaterial({ color: wingColor, roughness: 0.68, metalness: 0.08 }),
    mats,
  );
  const underMat = trackMaterial(
    new THREE.MeshStandardMaterial({ color: undersideColor, roughness: 0.72, metalness: 0.05 }),
    mats,
  );
  const stripeMat = trackMaterial(
    new THREE.MeshStandardMaterial({ color: stripeColor, roughness: 0.5, metalness: 0.15 }),
    mats,
  );
  const metalMat = trackMaterial(
    new THREE.MeshStandardMaterial({ color: darkMetal, roughness: 0.45, metalness: 0.68 }),
    mats,
  );
  const glassMat = trackMaterial(
    new THREE.MeshStandardMaterial({ color: 0x223846, roughness: 0.18, metalness: 0.72 }),
    mats,
  );
  const strutMat = trackMaterial(
    new THREE.MeshStandardMaterial({ color: 0x3b4045, roughness: 0.55, metalness: 0.45 }),
    mats,
  );
  const tireMat = trackMaterial(
    new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.92, metalness: 0.04 }),
    mats,
  );
  const flashMat = trackMaterial(
    new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.95 }),
    mats,
  );

  // Forward faces -Z to match Three.js aircraft heading convention.
  // Main cabin fuselage
  const cabin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.65, 1.85, 4.4), geos), hullMat);
  cabin.position.set(0, 0.25, -0.4);
  cabin.castShadow = true;
  cabin.receiveShadow = true;
  body.add(cabin);

  // Tail boom tapering backward (+Z)
  const tailGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.92, 5.2, 8), geos);
  tailGeo.rotateX(Math.PI / 2);
  const tailBoom = new THREE.Mesh(tailGeo, hullMat);
  tailBoom.position.set(0, 0.28, 3.8);
  tailBoom.castShadow = true;
  body.add(tailBoom);

  // High-visibility identification band on tail boom
  const bandGeo = trackGeo(new THREE.CylinderGeometry(0.62, 0.7, 0.85, 8), geos);
  bandGeo.rotateX(Math.PI / 2);
  const tailBand = new THREE.Mesh(bandGeo, stripeMat);
  tailBand.position.set(0, 0.28, 4.1);
  body.add(tailBand);

  // Radial engine cowling (nose at -Z)
  const cowlGeo = trackGeo(new THREE.CylinderGeometry(0.86, 0.94, 1.35, 14), geos);
  cowlGeo.rotateX(Math.PI / 2);
  const cowl = new THREE.Mesh(cowlGeo, hullMat);
  cowl.position.set(0, 0.2, -3.15);
  cowl.castShadow = true;
  body.add(cowl);

  const cowlRingGeo = trackGeo(new THREE.TorusGeometry(0.76, 0.12, 8, 16), geos);
  const cowlRing = new THREE.Mesh(cowlRingGeo, metalMat);
  cowlRing.position.set(0, 0.2, -3.82);
  body.add(cowlRing);

  const exhaust = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.75, 8), geos), metalMat);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(0.72, -0.35, -3.0);
  body.add(exhaust);

  // Cockpit glazing windshield
  const windshield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.52, 0.72, 1.15), geos), glassMat);
  windshield.position.set(0, 1.28, -1.65);
  windshield.rotation.x = -0.35;
  body.add(windshield);

  const cockpitRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.56, 0.2, 1.9), geos), hullMat);
  cockpitRoof.position.set(0, 1.56, -0.5);
  body.add(cockpitRoof);

  // Side cabin windows (iconic An-2 round/square row)
  const winGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.34, 0.38), geos);
  for (let i = 0; i < 4; i++) {
    const wz = -0.35 + i * 0.65;
    const wl = new THREE.Mesh(winGeo, glassMat);
    wl.position.set(-0.84, 0.58, wz);
    body.add(wl);
    const wr = new THREE.Mesh(winGeo, glassMat);
    wr.position.set(0.84, 0.58, wz);
    body.add(wr);
  }

  // Upper biplane wing (wide, iconic An-2 silhouette)
  const upperWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14.6, 0.24, 2.05), geos), wingMat);
  upperWing.position.set(0, 1.68, -0.75);
  upperWing.castShadow = true;
  upperWing.receiveShadow = true;
  body.add(upperWing);

  const upperStripeGeo = trackGeo(new THREE.BoxGeometry(0.85, 0.26, 2.08), geos);
  for (const side of [-1, 1]) {
    const st = new THREE.Mesh(upperStripeGeo, stripeMat);
    st.position.set(side * 5.2, 1.68, -0.75);
    body.add(st);
  }

  // Lower biplane wing (slightly shorter chord and span)
  const lowerWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.6, 0.2, 1.62), geos), underMat);
  lowerWing.position.set(0, -0.35, -0.38);
  lowerWing.castShadow = true;
  lowerWing.receiveShadow = true;
  body.add(lowerWing);

  // Interplane struts (connecting upper & lower wings)
  const strutGeo = trackGeo(new THREE.BoxGeometry(0.11, 2.1, 0.22), geos);
  for (const side of [-1, 1]) {
    const sOuter = new THREE.Mesh(strutGeo, strutMat);
    sOuter.position.set(side * 4.35, 0.67, -0.58);
    sOuter.rotation.x = 0.17;
    body.add(sOuter);

    const sInner = new THREE.Mesh(strutGeo, strutMat);
    sInner.position.set(side * 1.45, 0.9, -0.82);
    sInner.rotation.z = side * -0.22;
    body.add(sInner);
  }

  // Tail fin & horizontal stabilizer
  const vFin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 2.45, 1.95), geos), hullMat);
  vFin.position.set(0, 1.65, 5.75);
  vFin.castShadow = true;
  body.add(vFin);

  const rudderTip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.55, 1.1), geos), stripeMat);
  rudderTip.position.set(0, 2.65, 6.05);
  body.add(rudderTip);

  const hStab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.1, 0.16, 1.35), geos), wingMat);
  hStab.position.set(0, 0.62, 5.55);
  hStab.castShadow = true;
  body.add(hStab);

  // Fixed taildragger landing gear
  const legGeo = trackGeo(new THREE.BoxGeometry(0.14, 1.25, 0.2), geos);
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12), geos);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(legGeo, strutMat);
    leg.position.set(side * 1.32, -0.88, -1.55);
    leg.rotation.z = side * 0.36;
    body.add(leg);

    const wheel = new THREE.Mesh(wheelGeo, tireMat);
    wheel.position.set(side * 1.56, -1.42, -1.55);
    body.add(wheel);
  }
  const tailWheelGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 8), geos);
  tailWheelGeo.rotateZ(Math.PI / 2);
  const tailWheel = new THREE.Mesh(tailWheelGeo, tireMat);
  tailWheel.position.set(0, -0.35, 5.6);
  body.add(tailWheel);

  // Twin wing-mounted machine guns under the lower wings
  const mgPodGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.26, 0.85), geos);
  const mgBarrelGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 1.35, 8), geos);
  mgBarrelGeo.rotateX(Math.PI / 2);
  const flashGeo = trackGeo(new THREE.ConeGeometry(0.24, 0.85, 6), geos);
  flashGeo.rotateX(-Math.PI / 2);

  const muzzleLeft = new THREE.Object3D();
  const muzzleRight = new THREE.Object3D();
  const muzzleFlashL = new THREE.Mesh(flashGeo, flashMat);
  const muzzleFlashR = new THREE.Mesh(flashGeo, flashMat);
  muzzleFlashL.visible = false;
  muzzleFlashR.visible = false;

  for (const side of [-1, 1]) {
    const gx = side * 2.9;
    const pod = new THREE.Mesh(mgPodGeo, metalMat);
    pod.position.set(gx, -0.56, -0.78);
    body.add(pod);

    const barrel = new THREE.Mesh(mgBarrelGeo, metalMat);
    barrel.position.set(gx, -0.56, -1.78);
    body.add(barrel);

    if (side === -1) {
      muzzleLeft.position.set(gx, -0.56, -2.52);
      body.add(muzzleLeft);
      muzzleFlashL.position.set(gx, -0.56, -2.85);
      body.add(muzzleFlashL);
    } else {
      muzzleRight.position.set(gx, -0.56, -2.52);
      body.add(muzzleRight);
      muzzleFlashR.position.set(gx, -0.56, -2.85);
      body.add(muzzleFlashR);
    }
  }

  // Spinning propeller group
  const propeller = new THREE.Group();
  propeller.position.set(0, 0.2, -3.98);
  body.add(propeller);

  const spinner = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.28, 0.58, 10), geos), metalMat);
  spinner.rotation.x = -Math.PI / 2;
  spinner.position.set(0, 0, -0.18);
  propeller.add(spinner);

  const bladeGeo = trackGeo(new THREE.BoxGeometry(0.22, 3.05, 0.06), geos);
  const blade = new THREE.Mesh(bladeGeo, metalMat);
  propeller.add(blade);

  const tipGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.34, 0.07), geos);
  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(tipGeo, stripeMat);
    tip.position.set(0, side * 1.4, 0);
    propeller.add(tip);
  }

  return {
    root,
    body,
    propeller,
    muzzleLeft,
    muzzleRight,
    muzzleFlashL,
    muzzleFlashR,
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

export function getWingMuzzleWorldPositions(rig: An2ModelRig): [THREE.Vector3, THREE.Vector3] {
  const left = rig.muzzleLeft.getWorldPosition(_tmpV.clone());
  const right = rig.muzzleRight.getWorldPosition(new THREE.Vector3());
  return [left, right];
}
