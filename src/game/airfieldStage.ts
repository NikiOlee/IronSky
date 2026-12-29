import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createAn2Model, type An2ModelRig } from './an2Model';

export interface AirfieldShowcase {
  scene: THREE.Scene;
  aircraft: An2ModelRig;
  windsock: THREE.Mesh;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function createApronTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#60666c';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6000; i++) {
    const x = (Math.imul(i * 73856093, 19349663) >>> 0) % 512;
    const y = (Math.imul(i * 83492791, 2971215073) >>> 0) % 512;
    const v = 86 + (i % 30);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.strokeStyle = 'rgba(28, 32, 36, 0.45)';
  ctx.lineWidth = 3;
  for (let k = 0; k <= 512; k += 128) {
    ctx.beginPath();
    ctx.moveTo(k, 0);
    ctx.lineTo(k, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, k);
    ctx.lineTo(512, k);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  return tex;
}

function createGrassTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#4e8a3b';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const x = (Math.imul(i * 2654435761, 1597334677) >>> 0) % 512;
    const y = (Math.imul(i * 19349663, 83492791) >>> 0) % 512;
    const r = 64 + (i % 28);
    const g = 122 + (i % 44);
    const b = 46 + (i % 24);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x, y, 3, 5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 36);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAniso));
  return tex;
}

export function createAirfieldShowcase(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): AirfieldShowcase {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8ec5e8);
  scene.fog = new THREE.Fog(0x9fd0ea, 90, 360);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => (geos.push(g), g);
  const trackMat = <T extends THREE.Material>(m: T): T => (mats.push(m), m);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  let pmrem: THREE.PMREMGenerator | null = null;
  let envRT: THREE.WebGLRenderTarget | null = null;
  if (!isSoftwareGl) {
    pmrem = new THREE.PMREMGenerator(renderer);
    envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
  }

  // Lighting: crisp daylight airfield
  const hemi = new THREE.HemisphereLight(0xdaf0ff, 0x4c7c3e, 1.15);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1d6, 2.35);
  sun.position.set(42, 62, 34);
  if (!isSoftwareGl) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -28;
    sun.shadow.camera.right = 28;
    sun.shadow.camera.top = 28;
    sun.shadow.camera.bottom = -28;
  }
  scene.add(sun);

  const fill = new THREE.DirectionalLight(0xb8dcf5, 0.55);
  fill.position.set(-28, 18, -24);
  scene.add(fill);

  // Lush green grass airfield surrounds
  const grassTex = createGrassTexture(maxAniso);
  texs.push(grassTex);
  const grass = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(760, 760)),
    trackMat(new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.96, metalness: 0.0 })),
  );
  grass.rotation.x = -Math.PI / 2;
  grass.receiveShadow = true;
  scene.add(grass);

  // Concrete apron where the An-2 sits
  const apronTex = createApronTexture(maxAniso);
  texs.push(apronTex);
  const apron = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(46, 36)),
    trackMat(new THREE.MeshStandardMaterial({ map: apronTex, roughness: 0.88, metalness: 0.05 })),
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(0, 0.03, 0);
  apron.receiveShadow = true;
  scene.add(apron);

  // Amber parking circle around the An-2
  const ring = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(8.5, 8.95, 48)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xe08e26, side: THREE.DoubleSide })),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 0.05, 0);
  scene.add(ring);

  // Adjacent long runway strip stretching behind the apron
  const runway = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(24, 340)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x383d43, roughness: 0.9, metalness: 0.04 })),
  );
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(36, 0.04, -20);
  runway.receiveShadow = true;
  scene.add(runway);

  const dashMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xe6e8eb }));
  const dashGeo = trackGeo(new THREE.PlaneGeometry(0.9, 10));
  for (let z = -170; z <= 130; z += 22) {
    const dash = new THREE.Mesh(dashGeo, dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(36, 0.06, z);
    scene.add(dash);
  }

  // Open tank-hangar-adjacent aviation hangar building
  const wallMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x454d54, roughness: 0.72, metalness: 0.35 }));
  const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2f353b, roughness: 0.65, metalness: 0.4 }));
  const accentMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe08e26, roughness: 0.55, metalness: 0.2 }));

  const hBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 10.5, 1)), wallMat);
  hBack.position.set(-22, 5.25, -26);
  scene.add(hBack);
  const hLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1, 10.5, 22)), wallMat);
  hLeft.position.set(-35.5, 5.25, -15.5);
  scene.add(hLeft);
  const hRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1, 10.5, 22)), wallMat);
  hRight.position.set(-8.5, 5.25, -15.5);
  scene.add(hRight);
  const hRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(30, 0.9, 24)), roofMat);
  hRoof.position.set(-22, 10.8, -15.5);
  scene.add(hRoof);
  const hStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28.5, 0.7, 0.6)), accentMat);
  hStripe.position.set(-22, 9.8, -4.4);
  scene.add(hStripe);

  // Control tower
  const towerBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.2, 14, 6.2)), wallMat);
  towerBase.position.set(16, 7, -30);
  scene.add(towerBase);
  const towerCab = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(8.4, 3.6, 8.4)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x243b4a, roughness: 0.2, metalness: 0.65 })),
  );
  towerCab.position.set(16, 15.6, -30);
  scene.add(towerCab);
  const towerCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.2, 0.6, 9.2)), accentMat);
  towerCap.position.set(16, 17.7, -30);
  scene.add(towerCap);

  // Windsock pole & fluttering orange cone
  const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.14, 7.2, 8)), roofMat);
  pole.position.set(19, 3.6, 12);
  scene.add(pole);
  const sockGeo = trackGeo(new THREE.ConeGeometry(0.55, 2.8, 10));
  sockGeo.rotateZ(Math.PI / 2);
  sockGeo.translate(1.4, 0, 0);
  const windsock = new THREE.Mesh(sockGeo, accentMat);
  windsock.position.set(19, 7.0, 12);
  scene.add(windsock);

  // Simple puffy clouds
  const cloudMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1.0, metalness: 0.0 }));
  const cloudGeo = trackGeo(new THREE.DodecahedronGeometry(9, 1));
  for (let i = 0; i < 8; i++) {
    const cl = new THREE.Mesh(cloudGeo, cloudMat);
    const ang = (i / 8) * Math.PI * 2;
    cl.position.set(Math.cos(ang) * 165, 58 + (i % 3) * 14, Math.sin(ang) * 165);
    cl.scale.set(2.2, 0.65, 1.4);
    scene.add(cl);
  }

  // Hero An-2 parked on the concrete apron (taildragger slight nose-up tilt)
  const aircraft = createAn2Model('ally');
  aircraft.root.position.set(0, 1.85, 0);
  aircraft.body.rotation.x = 0.09;
  scene.add(aircraft.root);

  return {
    scene,
    aircraft,
    windsock,
    dispose() {
      aircraft.dispose();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      for (const t of texs) t.dispose();
      if (envRT) envRT.dispose();
      if (pmrem) pmrem.dispose();
    },
  };
}
