import * as THREE from 'three';

export interface AviationWorld {
  scene: THREE.Scene;
  groundYAt: (x: number, z: number) => number;
  windsock: THREE.Mesh;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function createLushFieldTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#4c9436';
  ctx.fillRect(0, 0, 512, 512);

  // Broad bright meadow patches so the valley looks lush and vibrant from the air
  for (let i = 0; i < 48; i++) {
    const x = (Math.imul(i * 19349663, 73856093) >>> 0) % 512;
    const y = (Math.imul(i * 83492791, 2971215073) >>> 0) % 512;
    const r = 36 + (i % 5) * 18;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    if (i % 2 === 0) {
      g.addColorStop(0, 'rgba(116, 184, 72, 0.35)');
      g.addColorStop(1, 'rgba(116, 184, 72, 0)');
    } else {
      g.addColorStop(0, 'rgba(54, 118, 38, 0.28)');
      g.addColorStop(1, 'rgba(54, 118, 38, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 7000; i++) {
    const x = (Math.imul(i * 2654435761, 1597334677) >>> 0) % 512;
    const y = (Math.imul(i * 40503, 2971215073) >>> 0) % 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(136, 204, 82, 0.32)' : 'rgba(42, 102, 28, 0.24)';
    ctx.fillRect(x, y, 2, 4);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(32, 48);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  return tex;
}

export function getAviationGroundY(x: number, z: number): number {
  // Keep central runway corridor flat for a super clean long green field.
  const distRunway = Math.abs(x);
  const edgeBlend = Math.min(1, Math.max(0, (distRunway - 240) / 380));
  const lenBlend = Math.min(1, Math.max(0, (Math.abs(z) - 1150) / 480));
  const weight = Math.max(edgeBlend * edgeBlend, lenBlend * lenBlend);
  const hills =
    Math.sin(x * 0.0038 + 0.5) * Math.cos(z * 0.0029) * 34 +
    Math.sin(x * 0.009 + z * 0.006) * 12 +
    Math.max(0, (Math.hypot(x * 0.85, z * 0.52) - 820) * 0.085);
  return Math.max(0, hills * weight);
}

export function createAviationWorld(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): AviationWorld {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x7ec2ee);
  scene.fog = new THREE.Fog(0xa3d6f2, 520, 2100);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => (geos.push(g), g);
  const trackMat = <T extends THREE.Material>(m: T): T => (mats.push(m), m);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // Warm sunny sky lights
  const hemi = new THREE.HemisphereLight(0xdaf2ff, 0x4b8f36, 1.25);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff3d4, 2.1);
  sun.position.set(280, 420, 180);
  if (!isSoftwareGl) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -220;
    sun.shadow.camera.right = 220;
    sun.shadow.camera.top = 220;
    sun.shadow.camera.bottom = -220;
    sun.shadow.camera.far = 1100;
  }
  scene.add(sun);

  // Very long, lush green scenic terrain (2800m wide × 4200m long)
  const w = 2800;
  const l = 4200;
  const segX = 70;
  const segZ = 96;
  const terrainGeo = trackGeo(new THREE.PlaneGeometry(w, l, segX, segZ));
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const col = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const vy = getAviationGroundY(vx, vz);
    pos.setY(i, vy);
    // Rich green meadows on flat valley, slightly warmer olive/jade on higher distant slopes
    const hNorm = Math.min(1, vy / 95);
    col.setRGB(
      0.34 + hNorm * 0.08 + Math.sin(vx * 0.005 + vz * 0.004) * 0.03,
      0.64 - hNorm * 0.08 + Math.cos(vx * 0.004 - vz * 0.003) * 0.04,
      0.24 + hNorm * 0.06,
    );
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const fieldTex = createLushFieldTexture(maxAniso);
  texs.push(fieldTex);
  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: fieldTex,
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
    }),
  );
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // Very long central grass/asphalt airstrip running down the green valley
  const runway = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(34, 2400)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4147, roughness: 0.9, metalness: 0.04 })),
  );
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(0, 0.28, 0);
  runway.receiveShadow = true;
  scene.add(runway);

  const stripeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf1f3f5 }));
  const stripeGeo = trackGeo(new THREE.PlaneGeometry(1.2, 20));
  for (let z = -1140; z <= 1140; z += 50) {
    const s = new THREE.Mesh(stripeGeo, stripeMat);
    s.rotation.x = -Math.PI / 2;
    s.position.set(0, 0.34, z);
    scene.add(s);
  }

  // Windsock near runway midpoint
  const pole = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 10, 8)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4046 })),
  );
  pole.position.set(28, 5, 0);
  scene.add(pole);
  const sockGeo = trackGeo(new THREE.ConeGeometry(0.85, 4.2, 8));
  sockGeo.rotateZ(Math.PI / 2);
  sockGeo.translate(2.1, 0, 0);
  const windsock = new THREE.Mesh(
    sockGeo,
    trackMat(new THREE.MeshStandardMaterial({ color: 0xe08e26, roughness: 0.7 })),
  );
  windsock.position.set(28, 9.6, 0);
  scene.add(windsock);

  // Scenic winding ribbon lake/river east of the airstrip
  const river = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(68, 3600)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x3a89b8, roughness: 0.22, metalness: 0.32 })),
  );
  river.rotation.x = -Math.PI / 2;
  river.position.set(215, 0.35, 0);
  scene.add(river);

  // Instanced pine trees lining the green valley edges (away from runway)
  const treeCount = 260;
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.55, 0.75, 5.5, 6));
  const crownGeo = trackGeo(new THREE.ConeGeometry(4.2, 14, 7));
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.95 }));
  const crownMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2e6f2b, roughness: 0.88 }));

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < treeCount; i++) {
    const h1 = (Math.imul(i * 73856093 + 11, 19349663) >>> 0) / 4294967295;
    const h2 = (Math.imul(i * 83492791 + 29, 2971215073) >>> 0) / 4294967295;
    const h3 = (Math.imul(i * 2654435761, 1597334677) >>> 0) / 4294967295;
    const side = i % 2 === 0 ? -1 : 1;
    let tx = side * (95 + h1 * 760);
    if (side === 1 && Math.abs(tx - 215) < 58) tx += 80;
    const tz = (h2 - 0.5) * 3200;
    const ty = getAviationGroundY(tx, tz);
    const scale = 0.85 + h3 * 0.95;

    dummy.position.set(tx, ty + 2.75 * scale, tz);
    dummy.scale.setScalar(scale);
    dummy.rotation.y = h3 * Math.PI * 2;
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, ty + 10.2 * scale, tz);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);
  }
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  scene.add(trunks, crowns);

  // Airfield hangar + control tower markers along the strip
  const hangMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x454d54, roughness: 0.72, metalness: 0.3 }));
  const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe08e26, roughness: 0.55, metalness: 0.2 }));
  for (const hz of [660, -660]) {
    const h = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 11, 20)), hangMat);
    h.position.set(-48, 5.5, hz);
    scene.add(h);
    const s = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(29, 0.9, 21)), roofMat);
    s.position.set(-48, 11.2, hz);
    scene.add(s);
  }

  // Fluffy drifting clouds high above the green field
  const cloudMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1.0, metalness: 0.0 }));
  const cloudGeo = trackGeo(new THREE.DodecahedronGeometry(26, 1));
  for (let i = 0; i < 24; i++) {
    const cl = new THREE.Mesh(cloudGeo, cloudMat);
    const a = (Math.imul(i * 19349663, 73856093) >>> 0) / 4294967295;
    const b = (Math.imul(i * 83492791, 2971215073) >>> 0) / 4294967295;
    cl.position.set((a - 0.5) * 2000, 170 + (i % 4) * 32, (b - 0.5) * 2900);
    cl.scale.set(2.8, 0.55, 1.5);
    scene.add(cl);
  }

  return {
    scene,
    groundYAt: getAviationGroundY,
    windsock,
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of texs) t.dispose();
    },
  };
}
