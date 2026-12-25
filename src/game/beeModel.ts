import * as THREE from 'three';

export interface BeeModelRig {
  hullGroup: THREE.Group;
  turretGroup: THREE.Group;
  wingL: THREE.Group;
  wingR: THREE.Group;
  antL: THREE.Group;
  antR: THREE.Group;
  dispose: () => void;
}

function createWingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 128);

  const grad = ctx.createLinearGradient(0, 64, 256, 64);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.55, 'rgba(215, 240, 255, 0.62)');
  grad.addColorStop(1, 'rgba(185, 228, 255, 0.35)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(128, 64, 122, 54, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(110, 155, 195, 0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(128, 64, 118, 50, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Delicate bee wing veins
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(95, 138, 178, 0.45)';
  ctx.beginPath();
  ctx.moveTo(14, 64);
  ctx.quadraticCurveTo(95, 42, 232, 52);
  ctx.moveTo(28, 66);
  ctx.quadraticCurveTo(110, 74, 224, 78);
  ctx.moveTo(86, 52);
  ctx.lineTo(114, 20);
  ctx.moveTo(128, 50);
  ctx.lineTo(165, 18);
  ctx.moveTo(142, 72);
  ctx.lineTo(176, 102);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBeeBodyStripeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Base warm golden-yellow fur gradient
  const baseGrad = ctx.createLinearGradient(0, 0, 0, 512);
  baseGrad.addColorStop(0, '#ffe44d');
  baseGrad.addColorStop(0.5, '#f7c91e');
  baseGrad.addColorStop(1, '#d99e08');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Rich dark-brown / charcoal cartoon bumblebee bands running along latitude (V)
  const bands: Array<[number, number]> = [
    [0.14, 0.28],
    [0.42, 0.58],
    [0.72, 0.90],
  ];
  for (const [v0, v1] of bands) {
    const y0 = v0 * 512;
    const h = (v1 - v0) * 512;
    const g = ctx.createLinearGradient(0, y0, 0, y0 + h);
    g.addColorStop(0, '#3a2915');
    g.addColorStop(0.18, '#23190f');
    g.addColorStop(0.82, '#23190f');
    g.addColorStop(1, '#3a2915');
    ctx.fillStyle = g;
    ctx.fillRect(0, y0, 512, h);
  }

  // Subtle fuzzy velvet grain
  for (let i = 0; i < 4200; i++) {
    const x = (i * 197) % 512;
    const y = (i * 353) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(x, y, 2, 4);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function buildBeeModelRig(): BeeModelRig {
  const hullGroup = new THREE.Group();
  hullGroup.name = 'beeHullRig';
  const turretGroup = new THREE.Group();
  turretGroup.name = 'beeTurretRig';

  const bodyTex = createBeeBodyStripeTexture();
  const wingTex = createWingTexture();

  const bodyMat = new THREE.MeshStandardMaterial({
    map: bodyTex,
    roughness: 0.48,
    metalness: 0.08,
  });
  const yellowMat = new THREE.MeshStandardMaterial({
    color: 0xffd62e,
    roughness: 0.42,
    metalness: 0.08,
  });
  const brownMat = new THREE.MeshStandardMaterial({
    color: 0x3b2814,
    roughness: 0.56,
    metalness: 0.12,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf7fbff,
    roughness: 0.18,
    metalness: 0.05,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: 0x1b120c,
    roughness: 0.12,
    metalness: 0.18,
  });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mouthDarkMat = new THREE.MeshStandardMaterial({
    color: 0x2a0c0c,
    roughness: 0.65,
  });
  const tongueMat = new THREE.MeshStandardMaterial({
    color: 0xe34b3b,
    roughness: 0.35,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    map: wingTex,
    transparent: true,
    opacity: 0.78,
    roughness: 0.15,
    metalness: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // 1) Plump bumblebee abdomen positioned behind the head (no brown collar)
  const abdomenGeo = new THREE.SphereGeometry(1.0, 28, 20);
  const abdomen = new THREE.Mesh(abdomenGeo, bodyMat);
  // Orient stripes along Z (front-to-back) with slight upward tilt toward the head
  abdomen.rotation.x = Math.PI / 2 - 0.1;
  abdomen.scale.set(1.52, 2.05, 1.24);
  abdomen.position.set(0, 1.38, -0.95);
  abdomen.castShadow = true;
  abdomen.receiveShadow = true;
  hullGroup.add(abdomen);

  // Curved stinger poking out the back of the abdomen
  const stinger = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.9, 12), brownMat);
  stinger.rotation.x = -Math.PI * 0.54;
  stinger.position.set(0, 1.15, -3.16);
  stinger.castShadow = true;
  hullGroup.add(stinger);

  // 6 cute curved bee legs along left and right sides of the abdomen
  const legRootX = [1.22, 1.44, 1.28];
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const zOff = 0.05 - i * 0.95;
      const rootX = legRootX[i];
      const legCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * rootX, 0.98, zOff),
        new THREE.Vector3(sx * (rootX + 0.52), 0.62, zOff + 0.08),
        new THREE.Vector3(sx * (rootX + 0.42), 0.18, zOff - 0.12),
      ]);
      const legGeo = new THREE.TubeGeometry(legCurve, 10, 0.125, 8, false);
      const leg = new THREE.Mesh(legGeo, brownMat);
      leg.castShadow = true;
      hullGroup.add(leg);

      // Little foot paw
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), brownMat);
      foot.scale.set(1.1, 0.6, 1.4);
      foot.position.set(sx * (rootX + 0.42), 0.15, zOff - 0.12);
      hullGroup.add(foot);
    }
  }

  // 2) Flapping translucent gossamer wings mounted on the upper back
  const buildWing = (sx: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.62, 2.46, -0.52);
    pivot.rotation.y = sx * -0.45;

    const mainWing = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.65), wingMat);
    mainWing.rotation.x = -Math.PI / 2;
    mainWing.position.set(sx * 1.55, 0.05, -0.35);
    pivot.add(mainWing);

    const subWing = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.08), wingMat);
    subWing.rotation.x = -Math.PI / 2;
    subWing.rotation.z = sx * -0.28;
    subWing.position.set(sx * 1.08, -0.06, -0.82);
    pivot.add(subWing);

    return pivot;
  };
  const wingL = buildWing(-1);
  const wingR = buildWing(1);
  hullGroup.add(wingL, wingR);

  // 3) Cartoon golden-yellow bee HEAD positioned so the cannon barrel acts as the bee's nose
  const headRoot = new THREE.Group();
  headRoot.name = 'beeHeadRoot';
  headRoot.position.set(0, 0.5, 0.94);
  turretGroup.add(headRoot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(1.06, 26, 20), yellowMat);
  head.scale.set(1.05, 0.96, 0.98);
  head.castShadow = true;
  head.receiveShadow = true;
  headRoot.add(head);

  // Cute round yellow bee cheeks framing the mouth
  for (const sx of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), yellowMat);
    cheek.position.set(sx * 0.56, -0.22, 0.72);
    headRoot.add(cheek);
  }

  // Huge glossy expressive eyes framing the barrel nose
  for (const sx of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(sx * 0.54, 0.26, 0.78);

    const eyeball = new THREE.Mesh(new THREE.SphereGeometry(0.46, 20, 16), eyeWhiteMat);
    eyeball.scale.set(0.95, 1.02, 0.76);
    eyeGroup.add(eyeball);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), pupilMat);
    pupil.scale.set(1, 1.06, 0.45);
    pupil.position.set(sx * -0.05, -0.02, 0.29);
    eyeGroup.add(pupil);

    const shineBig = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), catchlightMat);
    shineBig.position.set(sx * -0.12, 0.09, 0.38);
    eyeGroup.add(shineBig);

    const shineSmall = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), catchlightMat);
    shineSmall.position.set(sx * 0.04, -0.09, 0.38);
    eyeGroup.add(shineSmall);

    // Cute half-closed lower golden eyelid for that signature surprised/sleepy look
    const lidGeo = new THREE.SphereGeometry(0.482, 16, 12, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44);
    const lowerLid = new THREE.Mesh(lidGeo, yellowMat);
    lowerLid.scale.set(0.97, 1.02, 0.8);
    eyeGroup.add(lowerLid);

    headRoot.add(eyeGroup);
  }

  // Little surprised "O" mouth + tiny red tongue sitting cleanly below the barrel nose
  const mouthRim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.048, 10, 18), brownMat);
  mouthRim.position.set(0, -0.34, 1.01);
  mouthRim.scale.set(0.9, 1.12, 0.75);
  headRoot.add(mouthRim);

  const mouthInner = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), mouthDarkMat);
  mouthInner.position.set(0, -0.34, 0.97);
  mouthInner.scale.set(0.88, 1.08, 0.48);
  headRoot.add(mouthInner);

  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), tongueMat);
  tongue.position.set(0, -0.42, 1.015);
  tongue.scale.set(1.1, 0.58, 0.55);
  headRoot.add(tongue);

  // Two curved dark-brown antennae with bobble tips!
  const buildAntenna = (sx: number): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(sx * 0.36, 0.88, 0.22);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(sx * 0.14, 0.46, 0.12),
      new THREE.Vector3(sx * 0.44, 0.76, 0.32),
      new THREE.Vector3(sx * 0.68, 0.8, 0.42),
    ]);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.072, 8, false), brownMat);
    stem.castShadow = true;
    g.add(stem);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), brownMat);
    tip.position.set(sx * 0.68, 0.8, 0.42);
    tip.castShadow = true;
    g.add(tip);
    return g;
  };
  const antL = buildAntenna(-1);
  const antR = buildAntenna(1);
  headRoot.add(antL, antR);

  const dispose = () => {
    const disposeGroup = (grp: THREE.Group) => {
      grp.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.isMesh) m.geometry?.dispose();
      });
    };
    disposeGroup(hullGroup);
    disposeGroup(turretGroup);
    bodyTex.dispose();
    wingTex.dispose();
    bodyMat.dispose();
    yellowMat.dispose();
    brownMat.dispose();
    eyeWhiteMat.dispose();
    pupilMat.dispose();
    catchlightMat.dispose();
    mouthDarkMat.dispose();
    tongueMat.dispose();
    wingMat.dispose();
  };

  return {
    hullGroup,
    turretGroup,
    wingL,
    wingR,
    antL,
    antR,
    dispose,
  };
}

export function animateBeeModelRig(rig: BeeModelRig, timeSec: number): void {
  const flap = Math.sin(timeSec * 38.0) * 0.36;
  const flutter = Math.cos(timeSec * 76.0) * 0.04;
  rig.wingL.rotation.z = 0.24 + flap + flutter;
  rig.wingR.rotation.z = -(0.24 + flap + flutter);

  const bob = Math.sin(timeSec * 4.2) * 0.06;
  rig.antL.rotation.x = bob;
  rig.antR.rotation.x = -bob * 0.8;
  rig.antL.rotation.z = Math.cos(timeSec * 3.1) * 0.04;
  rig.antR.rotation.z = -Math.cos(timeSec * 3.1) * 0.04;
}
