import * as THREE from 'three';
import {
  AN2_SPEC,
  AVIATION_MAP_BOUNDS,
  type AircraftInput,
  type AircraftState,
  type AviationBullet,
  canFireAn2Mg,
  createAviationRoster,
  getAircraftForward,
  getAviationTeamCounts,
  markAn2MgFired,
  stepAn2Bot,
  stepAn2Flight,
  stepAviationBullet,
} from './aviationPhysics';
import { createAn2Model, getWingMuzzleWorldPositions, type An2ModelRig } from './an2Model';
import { createAirfieldShowcase, type AirfieldShowcase } from './airfieldStage';
import { createAviationWorld, type AviationWorld } from './aviationWorld';
import { t } from './i18n';

export interface AviationControllerOptions {
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  isSoftwareGl: boolean;
  getPlayerName: () => string;
  onExitToMenu: () => void;
}

export interface AviationController {
  isAirfieldOpen: () => boolean;
  isFlightActive: () => boolean;
  openAirfield: () => void;
  closeAirfield: () => void;
  startFlight: () => void;
  stopFlight: (returnToAirfield?: boolean) => void;
  getActiveScene: () => THREE.Scene | null;
  step: (dt: number) => boolean;
  dispose: () => void;
}

interface BurstEffect {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

export function createAviationController(opts: AviationControllerOptions): AviationController {
  const { renderer, camera, isSoftwareGl, getPlayerName, onExitToMenu } = opts;

  let airfieldOpen = false;
  let flightActive = false;
  let airfield: AirfieldShowcase | null = null;
  let world: AviationWorld | null = null;
  let roster: AircraftState[] = [];
  const rigs = new Map<string, An2ModelRig>();
  const bullets: AviationBullet[] = [];
  const bulletMeshes: THREE.Mesh[] = [];
  const bursts: BurstEffect[] = [];

  const bulletGeo = new THREE.BoxGeometry(0.18, 0.18, 2.2);
  const bulletMatAlly = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  const bulletMatEnemy = new THREE.MeshBasicMaterial({ color: 0xff6247 });
  const burstGeo = new THREE.SphereGeometry(2.6, 8, 6);
  const burstMat = new THREE.MeshBasicMaterial({ color: 0xff9a3a, transparent: true, opacity: 0.9 });

  const keys = new Set<string>();
  let mouseFire = false;
  let mouseZoom = false;
  let pendingPitchDelta = 0;
  let orbitAngle = 0.65;
  let camZoomCur = 0;
  let windTime = 0;
  let flashTimer = 0;
  let hudTick = 0;
  const flashTimers = new Map<string, number>();

  const tmpPos = new THREE.Vector3();
  const tmpTarget = new THREE.Vector3();
  const tmpCamPos = new THREE.Vector3();
  const tmpLook = new THREE.Vector3();
  const camSmoothed = new THREE.Vector3();
  let camInitialized = false;

  const $ = (id: string) => document.getElementById(id);

  function ensureAirfield(): AirfieldShowcase {
    if (!airfield) {
      airfield = createAirfieldShowcase(renderer, isSoftwareGl);
    }
    return airfield;
  }

  function clearFlightObjects() {
    for (const rig of rigs.values()) {
      rig.root.parent?.remove(rig.root);
      rig.dispose();
    }
    rigs.clear();
    for (const m of bulletMeshes) m.parent?.remove(m);
    bulletMeshes.length = 0;
    bullets.length = 0;
    for (const b of bursts) b.mesh.parent?.remove(b.mesh);
    bursts.length = 0;
    flashTimers.clear();
    roster = [];
    if (world) {
      world.dispose();
      world = null;
    }
  }

  function syncBodyVisibility() {
    const afEl = $('airfieldScreen');
    const hudEl = $('aviationHud');
    const mainPanel = $('mainPanel');
    const hangarScreen = $('hangarScreen');
    const menuEl = $('menu');
    if (afEl) afEl.classList.toggle('hidden', !airfieldOpen);
    if (hudEl) hudEl.classList.toggle('hidden', !flightActive);
    const active = flightActive || airfieldOpen;
    if (active) {
      if (mainPanel) mainPanel.classList.add('hidden');
      if (hangarScreen) hangarScreen.classList.add('hidden');
      if (menuEl) {
        menuEl.classList.remove('main-showcase');
        menuEl.classList.add('hangar-mode');
      }
      document.body.dataset.screen = flightActive ? 'aviation' : 'airfield';
    } else if (document.body.dataset.screen === 'airfield' || document.body.dataset.screen === 'aviation') {
      document.body.dataset.screen = 'main';
    }
    document.body.classList.toggle('aviation-active', active);
  }

  function applyAirfieldLocalization() {
    const setTxt = (id: string, key: string, vars?: Record<string, string | number>) => {
      const el = $(id);
      if (el) el.textContent = t(key, vars);
    };
    setTxt('bAirfield', 'btnAirfield');
    setTxt('bHangarToAirfield', 'btnAirfield');
    setTxt('afTitle', 'airfieldTitle');
    setTxt('afSub', 'airfieldSub');
    setTxt('bAirfieldBack', 'hangarBackBtn');
    setTxt('afPlaneName', 'an2Name');
    setTxt('afPlaneRole', 'an2Role');
    setTxt('afPlaneDesc', 'an2Desc');
    setTxt('afStatSpeedLbl', 'an2StatSpeed');
    setTxt('afStatDmgLbl', 'an2StatDmg');
    setTxt('afStatRateLbl', 'an2StatRate');
    setTxt('afStatCamLbl', 'an2StatCam');
    setTxt('afStatCamVal', 'an2StatCamVal');
    setTxt('afStatModeLbl', 'an2StatMode');
    setTxt('afStatModeVal', 'an2StatModeVal');
    setTxt('afControlsTitle', 'an2ControlsTitle');
    setTxt('afControlsBody', 'an2ControlsBody');
    setTxt('bAirfieldFly', 'airfieldBtnFly');
    setTxt('avBetaBadge', 'aviationBetaBadge');
    setTxt('bAviationExit', 'aviationExitBtn');
    setTxt('avControlsHint', 'aviationControlsHint');
  }

  function fireWingMgs(unit: AircraftState, rig: An2ModelRig) {
    if (!world || !canFireAn2Mg(unit)) return;
    markAn2MgFired(unit);
    rig.root.updateMatrixWorld(true);
    const [leftPos, rightPos] = getWingMuzzleWorldPositions(rig);
    const fwd = getAircraftForward(unit.yaw, unit.pitch);
    const speed = AN2_SPEC.mgSpeed;
    const maxLife = AN2_SPEC.mgRange / speed;

    for (const pos of [leftPos, rightPos]) {
      const bullet: AviationBullet = {
        x: pos.x,
        y: pos.y,
        z: pos.z,
        vx: fwd.x * speed,
        vy: fwd.y * speed,
        vz: fwd.z * speed,
        team: unit.team,
        ownerId: unit.id,
        damage: AN2_SPEC.mgDamage,
        life: 0,
        maxLife,
      };
      bullets.push(bullet);
      const mesh = new THREE.Mesh(bulletGeo, unit.team === 'ally' ? bulletMatAlly : bulletMatEnemy);
      mesh.position.copy(pos);
      mesh.lookAt(pos.x + fwd.x * 10, pos.y + fwd.y * 10, pos.z + fwd.z * 10);
      world.scene.add(mesh);
      bulletMeshes.push(mesh);
    }

    rig.muzzleFlashL.visible = true;
    rig.muzzleFlashR.visible = true;
    flashTimers.set(unit.id, 0.065);
    if (unit.isPlayer) flashTimer = 0.065;
  }

  function spawnBurst(x: number, y: number, z: number, big: boolean) {
    if (!world) return;
    const mat = burstMat.clone();
    const mesh = new THREE.Mesh(burstGeo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(big ? 1.8 : 0.7);
    world.scene.add(mesh);
    bursts.push({ mesh, life: 0, maxLife: big ? 0.55 : 0.22 });
  }

  function openAirfield() {
    if (flightActive) stopFlight(false);
    airfieldOpen = true;
    orbitAngle = 0.65;
    applyAirfieldLocalization();
    ensureAirfield();
    syncBodyVisibility();
    camera.fov = 48;
    camera.updateProjectionMatrix();
    if (document.pointerLockElement) document.exitPointerLock?.();
  }

  function closeAirfield() {
    airfieldOpen = false;
    syncBodyVisibility();
    if (!flightActive) onExitToMenu();
  }

  function startFlight() {
    airfieldOpen = false;
    clearFlightObjects();
    world = createAviationWorld(renderer, isSoftwareGl);
    roster = createAviationRoster(getPlayerName());

    for (const unit of roster) {
      const rig = createAn2Model(unit.team);
      rig.root.position.set(unit.x, unit.y, unit.z);
      rig.root.rotation.order = 'YXZ';
      rig.root.rotation.set(unit.pitch, unit.yaw, unit.roll);
      world.scene.add(rig.root);
      rigs.set(unit.id, rig);
    }

    keys.clear();
    mouseFire = false;
    mouseZoom = false;
    pendingPitchDelta = 0;
    camZoomCur = 0;
    camInitialized = false;
    flightActive = true;
    applyAirfieldLocalization();
    syncBodyVisibility();
    try {
      renderer.domElement.requestPointerLock?.();
    } catch {
      // Fallback: non-locked mouse movement still pitches plane cleanly
    }
  }

  function stopFlight(returnToAirfield = true) {
    flightActive = false;
    keys.clear();
    mouseFire = false;
    mouseZoom = false;
    pendingPitchDelta = 0;
    clearFlightObjects();
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore
      }
    }
    if (returnToAirfield) {
      airfieldOpen = true;
      ensureAirfield();
      applyAirfieldLocalization();
      syncBodyVisibility();
    } else {
      airfieldOpen = false;
      syncBodyVisibility();
    }
  }

  function syncHud(player: AircraftState | undefined) {
    if (!player) return;
    const speedEl = $('avSpeedVal');
    const altEl = $('avAltVal');
    const hpBar = $('avHpFill');
    const hpTxt = $('avHpVal');
    const scoreEl = $('avTeamScore');
    const kdEl = $('avPlayerKd');
    const respEl = $('avRespawnBanner');

    const kmh = Math.round(player.speed * 3.6);
    if (speedEl) speedEl.textContent = `${kmh} ${t('hudKmhUnit')}`;
    if (altEl) altEl.textContent = `${Math.max(0, Math.round(player.y))} ${t('hudMeterUnit')}`;
    const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
    if (hpBar) hpBar.style.width = `${hpPct}%`;
    if (hpTxt) hpTxt.textContent = `${Math.round(player.hp)} / ${player.maxHp}`;

    const counts = getAviationTeamCounts(roster);
    if (scoreEl) {
      scoreEl.textContent = `${counts.allyAlive}/${counts.allyTotal} (${counts.allyKills})  VS  ${counts.enemyAlive}/${counts.enemyTotal} (${counts.enemyKills})`;
    }
    if (kdEl) kdEl.textContent = t('aviationKillsDeaths', { k: player.kills, d: player.deaths });

    if (respEl) {
      if (player.alive) {
        respEl.classList.add('hidden');
      } else {
        respEl.classList.remove('hidden');
        respEl.textContent = t('aviationRespawnIn', { s: Math.max(0.1, player.respawnT).toFixed(1) });
      }
    }
  }

  function step(dt: number): boolean {
    if (airfieldOpen && airfield) {
      windTime += dt;
      orbitAngle += dt * 0.22;
      airfield.aircraft.propeller.rotation.z += dt * 11;
      airfield.windsock.rotation.y = Math.sin(windTime * 1.9) * 0.16;
      const dist = 16.5;
      camera.position.set(
        Math.sin(orbitAngle) * dist,
        5.2 + Math.sin(windTime * 0.45) * 0.35,
        Math.cos(orbitAngle) * dist,
      );
      camera.lookAt(0, 2.2, 0);
      return true;
    }

    if (!flightActive || !world) return false;
    windTime += dt;
    world.windsock.rotation.y = Math.sin(windTime * 2.1) * 0.2;

    const player = roster[0];
    if (player) {
      const input: AircraftInput = {
        throttleUp: keys.has('KeyW') || keys.has('ArrowUp'),
        throttleDown: keys.has('KeyS') || keys.has('ArrowDown'),
        turnLeft: keys.has('KeyA') || keys.has('ArrowLeft'),
        turnRight: keys.has('KeyD') || keys.has('ArrowRight'),
        pitchDelta: pendingPitchDelta,
        fire: mouseFire,
      };
      pendingPitchDelta = 0;

      stepAn2Flight(player, input, dt, AVIATION_MAP_BOUNDS, world.groundYAt, 2);
      const pRig = rigs.get(player.id);
      if (pRig && input.fire && player.alive) {
        fireWingMgs(player, pRig);
      }
    }

    for (let i = 1; i < roster.length; i++) {
      const u = roster[i];
      const slot = i < 10 ? (i - 1 < 2 ? i - 1 : i) : i - 10;
      stepAn2Bot(u, roster, dt, AVIATION_MAP_BOUNDS, world.groundYAt, slot);
      const rig = rigs.get(u.id);
      if (rig && u.aiWantFire && u.alive) {
        fireWingMgs(u, rig);
      }
    }

    // Sync 3D rigs
    for (let i = 0; i < roster.length; i++) {
      const u = roster[i];
      const rig = rigs.get(u.id);
      if (!rig) continue;
      rig.root.visible = u.alive;
      if (u.alive) {
        rig.root.position.set(u.x, u.y, u.z);
        rig.root.rotation.order = 'YXZ';
        rig.root.rotation.set(u.pitch, u.yaw, u.roll);
        rig.propeller.rotation.z = u.propAngle;
      }
      const ft = flashTimers.get(u.id);
      if (ft !== undefined) {
        const next = ft - dt;
        if (next <= 0) {
          rig.muzzleFlashL.visible = false;
          rig.muzzleFlashR.visible = false;
          flashTimers.delete(u.id);
        } else {
          flashTimers.set(u.id, next);
        }
      }
    }

    if (flashTimer > 0) flashTimer -= dt;

    // Step wing-MG tracer bullets
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      const res = stepAviationBullet(b, roster, dt);
      const m = bulletMeshes[i];
      if (res.expired) {
        if (res.hitTarget) {
          spawnBurst(b.x, b.y, b.z, res.killed);
        }
        m.parent?.remove(m);
        bulletMeshes.splice(i, 1);
        bullets.splice(i, 1);
      } else {
        m.position.set(b.x, b.y, b.z);
      }
    }

    // Step hit/explosion bursts
    for (let i = bursts.length - 1; i >= 0; i--) {
      const fx = bursts[i];
      fx.life += dt;
      if (fx.life >= fx.maxLife) {
        fx.mesh.parent?.remove(fx.mesh);
        (fx.mesh.material as THREE.Material).dispose();
        bursts.splice(i, 1);
      } else {
        const p = fx.life / fx.maxLife;
        fx.mesh.scale.addScalar(dt * 3.8);
        (fx.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - p);
      }
    }

    // Camera is ALWAYS third-person behind/above the An-2; RMB smoothly zooms in.
    if (player) {
      const zoomTarget = mouseZoom ? 1 : 0;
      camZoomCur += (zoomTarget - camZoomCur) * (1 - Math.exp(-9 * dt));
      const desiredFov = 58 - camZoomCur * 26;
      if (Math.abs(camera.fov - desiredFov) > 0.05) {
        camera.fov = desiredFov;
        camera.updateProjectionMatrix();
      }
      const fwd = getAircraftForward(player.yaw, player.pitch * 0.65);
      const backDist = 18.5 - camZoomCur * 4.5;
      const upOff = 5.4 - camZoomCur * 1.1;
      tmpTarget.set(player.x, player.y, player.z);
      tmpCamPos.set(
        player.x - fwd.x * backDist,
        Math.max(world.groundYAt(player.x, player.z) + 3.5, player.y - fwd.y * backDist + upOff),
        player.z - fwd.z * backDist,
      );
      if (!camInitialized) {
        camSmoothed.copy(tmpCamPos);
        camInitialized = true;
      } else {
        camSmoothed.lerp(tmpCamPos, 1 - Math.exp(-10 * dt));
      }
      camera.position.copy(camSmoothed);
      tmpLook.set(player.x + fwd.x * 26, player.y + fwd.y * 18 + 1.2, player.z + fwd.z * 26);
      camera.lookAt(tmpLook);
      void tmpPos;
    }

    hudTick += dt;
    if (hudTick >= 0.08) {
      hudTick = 0;
      syncHud(player);
    }

    return true;
  }

  // Event listeners scoped cleanly
  const onKeyDown = (e: KeyboardEvent) => {
    if (flightActive) {
      if (e.code === 'Escape') {
        e.preventDefault();
        stopFlight(true);
        return;
      }
      keys.add(e.code);
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
    } else if (airfieldOpen && e.code === 'Escape') {
      e.preventDefault();
      closeAirfield();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.code);
  };
  const onMouseMove = (e: MouseEvent) => {
    if (!flightActive) return;
    // Mouse back/down (positive movementY) => pitch UP; forward/up (negative movementY) => pitch DOWN
    if (document.pointerLockElement === renderer.domElement) {
      pendingPitchDelta += e.movementY;
    } else if (e.movementY) {
      pendingPitchDelta += e.movementY * 0.75;
    }
  };
  const onMouseDown = (e: MouseEvent) => {
    if (!flightActive) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest('#bAviationExit')) return;
    if (e.button === 0) mouseFire = true;
    if (e.button === 2) mouseZoom = true;
  };
  const onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) mouseFire = false;
    if (e.button === 2) mouseZoom = false;
  };
  const onBlur = () => {
    keys.clear();
    mouseFire = false;
    mouseZoom = false;
  };
  const onContextMenu = (e: MouseEvent) => {
    if (flightActive) e.preventDefault();
  };

  const onAirfieldBtn = () => openAirfield();
  const onAirfieldBack = () => closeAirfield();
  const onAirfieldFly = () => startFlight();
  const onAviationExit = () => stopFlight(true);

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('blur', onBlur);
  window.addEventListener('contextmenu', onContextMenu);

  $('bAirfield')?.addEventListener('click', onAirfieldBtn);
  $('bHangarToAirfield')?.addEventListener('click', onAirfieldBtn);
  $('bAirfieldBack')?.addEventListener('click', onAirfieldBack);
  $('bAirfieldFly')?.addEventListener('click', onAirfieldFly);
  $('bAviationExit')?.addEventListener('click', onAviationExit);

  return {
    isAirfieldOpen: () => airfieldOpen,
    isFlightActive: () => flightActive,
    openAirfield,
    closeAirfield,
    startFlight,
    stopFlight,
    getActiveScene: () => {
      if (flightActive && world) return world.scene;
      if (airfieldOpen && airfield) return airfield.scene;
      return null;
    },
    step,
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('contextmenu', onContextMenu);
      $('bAirfield')?.removeEventListener('click', onAirfieldBtn);
      $('bHangarToAirfield')?.removeEventListener('click', onAirfieldBtn);
      $('bAirfieldBack')?.removeEventListener('click', onAirfieldBack);
      $('bAirfieldFly')?.removeEventListener('click', onAirfieldFly);
      $('bAviationExit')?.removeEventListener('click', onAviationExit);
      document.body.classList.remove('aviation-active');
      clearFlightObjects();
      if (airfield) {
        airfield.dispose();
        airfield = null;
      }
      bulletGeo.dispose();
      bulletMatAlly.dispose();
      bulletMatEnemy.dispose();
      burstGeo.dispose();
      burstMat.dispose();
    },
  };
}
