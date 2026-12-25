import * as THREE from 'three';
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js';
import { getSilver, setSilver } from './economy';

export const DEFAULT_ACCESSORY_ID = 'none';
export const DEFAULT_DECAL_ID = 'none';
const STORAGE_KEY = 'ironsky.cosmetics.v1';

export type DecalSurfacePart = 'hull' | 'turret';

export interface DecalPlacement {
  part: DecalSurfacePart;
  px: number;
  py: number;
  pz: number;
  nx: number;
  ny: number;
  nz: number;
  size: number;
  roll: number;
  mirror?: boolean;
}

export function sanitizeDecalPlacement(raw: unknown): DecalPlacement | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const part: DecalSurfacePart = r.part === 'hull' ? 'hull' : r.part === 'turret' ? 'turret' : 'turret';
  const px = Number(r.px);
  const py = Number(r.py);
  const pz = Number(r.pz);
  const nx = Number(r.nx);
  const ny = Number(r.ny);
  const nz = Number(r.nz);
  const sizeRaw = Number(r.size);
  const rollRaw = Number(r.roll ?? 0);
  if (![px, py, pz, nx, ny, nz, sizeRaw, rollRaw].every(Number.isFinite)) return null;
  const len = Math.hypot(nx, ny, nz);
  if (len < 1e-4) return null;
  const clampNum = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const round3 = (v: number) => Math.round(v * 1000) / 1000;
  return {
    part,
    px: round3(clampNum(px, -6, 6)),
    py: round3(clampNum(py, -4, 6)),
    pz: round3(clampNum(pz, -8, 8)),
    nx: round3(nx / len),
    ny: round3(ny / len),
    nz: round3(nz / len),
    size: round3(clampNum(sizeRaw, 0.25, 2.2)),
    roll: round3(rollRaw),
    ...(r.mirror ? { mirror: true } : {}),
  };
}

export function isSameDecalPlacement(a: DecalPlacement | null | undefined, b: DecalPlacement | null | undefined): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return (
    a.part === b.part &&
    Boolean(a.mirror) === Boolean(b.mirror) &&
    Math.abs(a.px - b.px) < 0.005 &&
    Math.abs(a.py - b.py) < 0.005 &&
    Math.abs(a.pz - b.pz) < 0.005 &&
    Math.abs(a.nx - b.nx) < 0.005 &&
    Math.abs(a.ny - b.ny) < 0.005 &&
    Math.abs(a.nz - b.nz) < 0.005 &&
    Math.abs(a.size - b.size) < 0.005 &&
    Math.abs(a.roll - b.roll) < 0.005
  );
}

export interface CosmeticAccessoryDef {
  id: string;
  nameKey: string;
  priceSilver: number;
  swatchHex: string;
  accentHex: string;
  isDefault?: boolean;
}

export interface CosmeticDecalDef {
  id: string;
  nameKey: string;
  priceSilver: number;
  swatchHex: string;
  accentHex: string;
  isDefault?: boolean;
}

export const ACCESSORY_CATALOG: readonly CosmeticAccessoryDef[] = [
  { id: DEFAULT_ACCESSORY_ID, nameKey: 'acc_none', priceSilver: 0, swatchHex: '#3f464d', accentHex: '#7d8892', isDefault: true },
  { id: 'santa_hat', nameKey: 'acc_santa_hat', priceSilver: 300, swatchHex: '#c8232c', accentHex: '#f4f6f8' },
  { id: 'deer_antlers', nameKey: 'acc_deer_antlers', priceSilver: 350, swatchHex: '#6b4226', accentHex: '#d63333' },
  { id: 'elf_hat', nameKey: 'acc_elf_hat', priceSilver: 320, swatchHex: '#258a4b', accentHex: '#e6b82e' },
  { id: 'viking_horns', nameKey: 'acc_viking_horns', priceSilver: 420, swatchHex: '#e6dcc5', accentHex: '#4b5563' },
  { id: 'royal_crown', nameKey: 'acc_royal_crown', priceSilver: 650, swatchHex: '#f2b705', accentHex: '#e0245e' },
  { id: 'party_hat', nameKey: 'acc_party_hat', priceSilver: 260, swatchHex: '#3b82f6', accentHex: '#f472b6' },
  { id: 'pilot_cap', nameKey: 'acc_pilot_cap', priceSilver: 380, swatchHex: '#5a3a22', accentHex: '#d4a33a' },
  { id: 'halo', nameKey: 'acc_halo', priceSilver: 520, swatchHex: '#ffe066', accentHex: '#fff4bd' },
  { id: 'rubber_duck', nameKey: 'acc_rubber_duck', priceSilver: 480, swatchHex: '#ffd426', accentHex: '#ff7a18' },
];

export const DECAL_CATALOG: readonly CosmeticDecalDef[] = [
  { id: DEFAULT_DECAL_ID, nameKey: 'dec_none', priceSilver: 0, swatchHex: '#3f464d', accentHex: '#7d8892', isDefault: true },
  { id: 'star_red', nameKey: 'dec_star_red', priceSilver: 180, swatchHex: '#d62828', accentHex: '#f8fafc' },
  { id: 'bolt_amber', nameKey: 'dec_bolt_amber', priceSilver: 210, swatchHex: '#f59e0b', accentHex: '#1e293b' },
  { id: 'shark_teeth', nameKey: 'dec_shark_teeth', priceSilver: 340, swatchHex: '#1f2937', accentHex: '#ef4444' },
  { id: 'heart_pink', nameKey: 'dec_heart_pink', priceSilver: 220, swatchHex: '#ec4899', accentHex: '#fbcfe8' },
  { id: 'target_cross', nameKey: 'dec_target_cross', priceSilver: 200, swatchHex: '#e08e26', accentHex: '#111827' },
  { id: 'clover_luck', nameKey: 'dec_clover_luck', priceSilver: 240, swatchHex: '#22c55e', accentHex: '#dcfce7' },
  { id: 'flame_hot', nameKey: 'dec_flame_hot', priceSilver: 290, swatchHex: '#f97316', accentHex: '#fde047' },
  { id: 'skull_ace', nameKey: 'dec_skull_ace', priceSilver: 360, swatchHex: '#18181b', accentHex: '#f4f4f5' },
  { id: 'num_777', nameKey: 'dec_num_777', priceSilver: 250, swatchHex: '#1f2937', accentHex: '#ffd27a' },
  { id: 'bee_badge', nameKey: 'dec_bee_badge', priceSilver: 300, swatchHex: '#f5c518', accentHex: '#151517' },
  { id: 'snowman', nameKey: 'dec_snowman', priceSilver: 260, swatchHex: '#dbeafe', accentHex: '#ef4444' },
];

const ACC_MAP = new Map<string, CosmeticAccessoryDef>(ACCESSORY_CATALOG.map((a) => [a.id, a]));
const DEC_MAP = new Map<string, CosmeticDecalDef>(DECAL_CATALOG.map((d) => [d.id, d]));

export function isValidAccessoryId(id: string): boolean {
  return ACC_MAP.has(id);
}

export function isValidDecalId(id: string): boolean {
  return DEC_MAP.has(id);
}

export function getAccessoryDef(id: string): CosmeticAccessoryDef {
  return ACC_MAP.get(id) ?? ACCESSORY_CATALOG[0];
}

export function getDecalDef(id: string): CosmeticDecalDef {
  return DEC_MAP.get(id) ?? DECAL_CATALOG[0];
}

/* ---------------- Persistent local store ---------------- */

interface CosmeticsState {
  ownedAccessories: string[];
  ownedDecals: string[];
  equippedAccessories: Record<string, string>;
  equippedDecals: Record<string, string>;
  decalPlacements: Record<string, DecalPlacement>;
}

const emptyState = (): CosmeticsState => ({
  ownedAccessories: [DEFAULT_ACCESSORY_ID],
  ownedDecals: [DEFAULT_DECAL_ID],
  equippedAccessories: {},
  equippedDecals: {},
  decalPlacements: {},
});

let memoryState: CosmeticsState = emptyState();
const listeners = new Set<() => void>();

function normalizeList(raw: unknown, validFn: (id: string) => boolean, defId: string): string[] {
  const out = new Set<string>([defId]);
  if (Array.isArray(raw)) {
    for (const v of raw) {
      if (typeof v === 'string' && validFn(v)) out.add(v);
    }
  }
  return Array.from(out);
}

function normalizeMap(raw: unknown, validFn: (id: string) => boolean): Record<string, string> {
  const out: Record<string, string> = {};
  if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof v === 'string' && validFn(v)) out[k] = v;
    }
  }
  return out;
}

function normalizePlacements(raw: unknown): Record<string, DecalPlacement> {
  const out: Record<string, DecalPlacement> = {};
  if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      const p = sanitizeDecalPlacement(v);
      if (p) out[k] = p;
    }
  }
  return out;
}

function readState(): CosmeticsState {
  try {
    if (typeof localStorage === 'undefined') return memoryState;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return memoryState;
    const parsed = JSON.parse(raw) as Partial<CosmeticsState>;
    memoryState = {
      ownedAccessories: normalizeList(parsed.ownedAccessories, isValidAccessoryId, DEFAULT_ACCESSORY_ID),
      ownedDecals: normalizeList(parsed.ownedDecals, isValidDecalId, DEFAULT_DECAL_ID),
      equippedAccessories: normalizeMap(parsed.equippedAccessories, isValidAccessoryId),
      equippedDecals: normalizeMap(parsed.equippedDecals, isValidDecalId),
      decalPlacements: normalizePlacements(parsed.decalPlacements),
    };
  } catch {
    // ignore storage errors
  }
  return memoryState;
}

function writeState(next: CosmeticsState): void {
  memoryState = next;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore quota errors
  }
  for (const fn of listeners) fn();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ironsky:cosmetics-changed'));
  }
}

export function subscribeCosmetics(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getOwnedAccessories(): string[] {
  return [...readState().ownedAccessories];
}

export function getOwnedDecals(): string[] {
  return [...readState().ownedDecals];
}

export function getEquippedAccessoryForTank(tankId: string): string {
  const st = readState();
  const eq = st.equippedAccessories[tankId];
  return eq && isValidAccessoryId(eq) && st.ownedAccessories.includes(eq) ? eq : DEFAULT_ACCESSORY_ID;
}

export function getEquippedDecalForTank(tankId: string): string {
  const st = readState();
  const eq = st.equippedDecals[tankId];
  return eq && isValidDecalId(eq) && st.ownedDecals.includes(eq) ? eq : DEFAULT_DECAL_ID;
}

export function getDecalPlacementForTank(tankId: string): DecalPlacement | null {
  const p = readState().decalPlacements[tankId];
  return p ? { ...p } : null;
}

export function setDecalPlacementForTank(tankId: string, placement: DecalPlacement | null): void {
  const st = readState();
  const nextPlacements = { ...st.decalPlacements };
  if (placement) {
    const clean = sanitizeDecalPlacement(placement);
    if (clean) nextPlacements[tankId] = clean;
    else delete nextPlacements[tankId];
  } else {
    delete nextPlacements[tankId];
  }
  writeState({
    ...st,
    decalPlacements: nextPlacements,
  });
}

export function purchaseAccessory(accessoryId: string): { ok: boolean; reason?: 'invalid' | 'owned' | 'funds'; balance: number } {
  const def = ACC_MAP.get(accessoryId);
  const bal = getSilver();
  if (!def) return { ok: false, reason: 'invalid', balance: bal };
  const st = readState();
  if (st.ownedAccessories.includes(accessoryId)) return { ok: false, reason: 'owned', balance: bal };
  if (bal < def.priceSilver) return { ok: false, reason: 'funds', balance: bal };
  const nextBal = bal - def.priceSilver;
  setSilver(nextBal);
  writeState({
    ...st,
    ownedAccessories: [...st.ownedAccessories, accessoryId],
  });
  return { ok: true, balance: nextBal };
}

export function equipAccessoryForTank(tankId: string, accessoryId: string): boolean {
  const st = readState();
  if (!isValidAccessoryId(accessoryId) || !st.ownedAccessories.includes(accessoryId)) return false;
  writeState({
    ...st,
    equippedAccessories: { ...st.equippedAccessories, [tankId]: accessoryId },
  });
  return true;
}

export function purchaseDecal(decalId: string): { ok: boolean; reason?: 'invalid' | 'owned' | 'funds'; balance: number } {
  const def = DEC_MAP.get(decalId);
  const bal = getSilver();
  if (!def) return { ok: false, reason: 'invalid', balance: bal };
  const st = readState();
  if (st.ownedDecals.includes(decalId)) return { ok: false, reason: 'owned', balance: bal };
  if (bal < def.priceSilver) return { ok: false, reason: 'funds', balance: bal };
  const nextBal = bal - def.priceSilver;
  setSilver(nextBal);
  writeState({
    ...st,
    ownedDecals: [...st.ownedDecals, decalId],
  });
  return { ok: true, balance: nextBal };
}

export function equipDecalForTank(tankId: string, decalId: string): boolean {
  const st = readState();
  if (!isValidDecalId(decalId) || !st.ownedDecals.includes(decalId)) return false;
  writeState({
    ...st,
    equippedDecals: { ...st.equippedDecals, [tankId]: decalId },
  });
  return true;
}

export function resetCosmeticsForTests(): void {
  memoryState = emptyState();
}

/* ---------------- Procedural Decal Textures & Previews ---------------- */

function drawDecalCanvas(ctx: CanvasRenderingContext2D, id: string, size: number): void {
  ctx.clearRect(0, 0, size, size);
  const c = size / 2;
  const r = size * 0.42;

  switch (id) {
    case 'star_red': {
      ctx.fillStyle = '#f8fafc';
      drawStar(ctx, c, c, 5, r * 1.04, r * 0.46);
      ctx.fill();
      ctx.fillStyle = '#d62828';
      drawStar(ctx, c, c, 5, r * 0.9, r * 0.39);
      ctx.fill();
      ctx.strokeStyle = '#ffd27a';
      ctx.lineWidth = size * 0.025;
      ctx.stroke();
      break;
    }
    case 'bolt_amber': {
      ctx.fillStyle = '#181a1d';
      ctx.beginPath();
      ctx.arc(c, c, r * 0.98, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = size * 0.05;
      ctx.stroke();
      ctx.fillStyle = '#ffd426';
      ctx.beginPath();
      ctx.moveTo(c + r * 0.12, c - r * 0.72);
      ctx.lineTo(c - r * 0.34, c + r * 0.06);
      ctx.lineTo(c + r * 0.04, c + r * 0.06);
      ctx.lineTo(c - r * 0.16, c + r * 0.72);
      ctx.lineTo(c + r * 0.36, c - r * 0.12);
      ctx.lineTo(c - r * 0.02, c - r * 0.12);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'shark_teeth': {
      ctx.fillStyle = '#991b1b';
      ctx.beginPath();
      ctx.ellipse(c, c, r * 1.06, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = size * 0.04;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      for (let i = -3; i <= 3; i++) {
        const x = c + i * (r * 0.25);
        ctx.beginPath();
        ctx.moveTo(x - r * 0.11, c - r * 0.42);
        ctx.lineTo(x + r * 0.11, c - r * 0.42);
        ctx.lineTo(x, c - r * 0.04);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x - r * 0.1, c + r * 0.42);
        ctx.lineTo(x + r * 0.1, c + r * 0.42);
        ctx.lineTo(x, c + r * 0.08);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(c - r * 0.52, c - r * 0.62, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(c - r * 0.48, c - r * 0.62, r * 0.08, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'heart_pink': {
      ctx.fillStyle = '#ec4899';
      ctx.strokeStyle = '#fff1f2';
      ctx.lineWidth = size * 0.04;
      ctx.beginPath();
      ctx.moveTo(c, c + r * 0.72);
      ctx.bezierCurveTo(c - r * 1.15, c + r * 0.1, c - r * 1.0, c - r * 0.85, c, c - r * 0.28);
      ctx.bezierCurveTo(c + r * 1.0, c - r * 0.85, c + r * 1.15, c + r * 0.1, c, c + r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(c - r * 0.34, c - r * 0.25, r * 0.14, r * 0.09, -0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'target_cross': {
      ctx.strokeStyle = '#e08e26';
      ctx.lineWidth = size * 0.055;
      ctx.beginPath();
      ctx.arc(c, c, r * 0.8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(c, c, r * 0.38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = size * 0.04;
      ctx.beginPath();
      ctx.moveTo(c - r * 1.0, c);
      ctx.lineTo(c + r * 1.0, c);
      ctx.moveTo(c, c - r * 1.0);
      ctx.lineTo(c, c + r * 1.0);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(c, c, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'clover_luck': {
      ctx.fillStyle = '#15803d';
      const offsets: Array<[number, number]> = [
        [-0.36, -0.34],
        [0.36, -0.34],
        [-0.36, 0.28],
        [0.36, 0.28],
      ];
      for (const [ox, oy] of offsets) {
        ctx.beginPath();
        ctx.arc(c + ox * r, c + oy * r, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#22c55e';
      for (const [ox, oy] of offsets) {
        ctx.beginPath();
        ctx.arc(c + ox * r, c + oy * r, r * 0.31, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = size * 0.07;
      ctx.beginPath();
      ctx.moveTo(c, c + r * 0.25);
      ctx.quadraticCurveTo(c + r * 0.18, c + r * 0.72, c + r * 0.06, c + r * 0.96);
      ctx.stroke();
      break;
    }
    case 'flame_hot': {
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.moveTo(c, c - r * 0.95);
      ctx.quadraticCurveTo(c + r * 0.85, c - r * 0.1, c + r * 0.56, c + r * 0.65);
      ctx.quadraticCurveTo(c, c + r * 1.05, c - r * 0.56, c + r * 0.65);
      ctx.quadraticCurveTo(c - r * 0.85, c - r * 0.1, c, c - r * 0.95);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(c, c - r * 0.45);
      ctx.quadraticCurveTo(c + r * 0.46, c + r * 0.06, c + r * 0.28, c + r * 0.52);
      ctx.quadraticCurveTo(c, c + r * 0.76, c - r * 0.28, c + r * 0.52);
      ctx.quadraticCurveTo(c - r * 0.46, c + r * 0.06, c, c - r * 0.45);
      ctx.fill();
      break;
    }
    case 'skull_ace': {
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(c, c, r * 0.98, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e5e7eb';
      ctx.lineWidth = size * 0.04;
      ctx.stroke();
      ctx.fillStyle = '#f4f4f5';
      ctx.beginPath();
      ctx.arc(c, c - r * 0.12, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(c - r * 0.28, c + r * 0.18, r * 0.56, r * 0.34);
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(c - r * 0.18, c - r * 0.1, r * 0.12, 0, Math.PI * 2);
      ctx.arc(c + r * 0.18, c - r * 0.1, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(c - r * 0.14, c + r * 0.3, r * 0.06, r * 0.22);
      ctx.fillRect(c - r * 0.03, c + r * 0.3, r * 0.06, r * 0.22);
      ctx.fillRect(c + r * 0.08, c + r * 0.3, r * 0.06, r * 0.22);
      break;
    }
    case 'num_777': {
      ctx.fillStyle = '#181a1d';
      ctx.strokeStyle = '#ffd27a';
      ctx.lineWidth = size * 0.06;
      ctx.beginPath();
      ctx.roundRect(c - r * 0.98, c - r * 0.56, r * 1.96, r * 1.12, size * 0.06);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd27a';
      ctx.font = `900 ${Math.round(size * 0.36)}px "Segoe UI", Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('777', c, c + size * 0.02);
      break;
    }
    case 'bee_badge': {
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI / 3) * i - Math.PI / 6;
        const x = c + Math.cos(ang) * r * 0.96;
        const y = c + Math.sin(ang) * r * 0.96;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = '#f5c518';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#151517';
      for (let i = -3; i <= 3; i += 2) {
        ctx.save();
        ctx.translate(c, c);
        ctx.rotate(-0.52);
        ctx.fillRect(-size, i * (size * 0.14), size * 2, size * 0.12);
        ctx.restore();
      }
      ctx.restore();
      ctx.strokeStyle = '#fff3b0';
      ctx.lineWidth = size * 0.04;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI / 3) * i - Math.PI / 6;
        const x = c + Math.cos(ang) * r * 0.96;
        const y = c + Math.sin(ang) * r * 0.96;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'snowman': {
      ctx.fillStyle = '#eff6ff';
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = size * 0.03;
      ctx.beginPath();
      ctx.arc(c, c + r * 0.36, r * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(c, c - r * 0.28, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(c - r * 0.34, c - r * 0.02, r * 0.68, r * 0.16);
      ctx.fillStyle = '#111827';
      ctx.fillRect(c - r * 0.22, c - r * 0.88, r * 0.44, r * 0.34);
      ctx.fillRect(c - r * 0.36, c - r * 0.56, r * 0.72, r * 0.08);
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(c, c - r * 0.26);
      ctx.lineTo(c + r * 0.3, c - r * 0.2);
      ctx.lineTo(c, c - r * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(c - r * 0.11, c - r * 0.35, r * 0.055, 0, Math.PI * 2);
      ctx.arc(c + r * 0.11, c - r * 0.35, r * 0.055, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default:
      break;
  }
}

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, spikes: number, outerR: number, innerR: number): void {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.lineTo(cx, cy - outerR);
  ctx.closePath();
}

const decalTexCache = new Map<string, THREE.CanvasTexture>();
const decalPreviewCache = new Map<string, string>();

export function getDecalTexture(id: string, maxAnisotropy = 4): THREE.CanvasTexture | null {
  if (!id || id === DEFAULT_DECAL_ID || !isValidDecalId(id)) return null;
  const cached = decalTexCache.get(id);
  if (cached) {
    if (cached.anisotropy !== maxAnisotropy) {
      cached.anisotropy = Math.max(1, maxAnisotropy);
      cached.needsUpdate = true;
    }
    return cached;
  }
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  drawDecalCanvas(ctx, id, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  decalTexCache.set(id, tex);
  return tex;
}

export function getDecalPreviewDataUrl(id: string, size = 96): string | null {
  if (!id || id === DEFAULT_DECAL_ID || !isValidDecalId(id)) return null;
  const clamped = Math.max(64, Math.min(512, Math.round(size)));
  const cacheKey = `${id}@${clamped}`;
  const cached = decalPreviewCache.get(cacheKey);
  if (cached) return cached;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = clamped;
  canvas.height = clamped;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  drawDecalCanvas(ctx, id, clamped);
  const url = canvas.toDataURL('image/png');
  decalPreviewCache.set(cacheKey, url);
  return url;
}

/* ---------------- 3D Accessory Rig Builder & Animator ---------------- */

export interface AccessoryRig {
  id: string;
  group: THREE.Group;
  animPart?: THREE.Object3D;
  dispose: () => void;
}

export function buildAccessoryRig(id: string): AccessoryRig | null {
  if (!id || id === DEFAULT_ACCESSORY_ID || !isValidAccessoryId(id)) return null;
  const group = new THREE.Group();
  group.name = `accessory_${id}`;
  const mats: THREE.Material[] = [];
  const makeMat = (params: THREE.MeshStandardMaterialParameters) => {
    const m = new THREE.MeshStandardMaterial(params);
    mats.push(m);
    return m;
  };
  let animPart: THREE.Object3D | undefined;

  switch (id) {
    case 'santa_hat': {
      const red = makeMat({ color: 0xc8232c, roughness: 0.72, metalness: 0.04 });
      const white = makeMat({ color: 0xf4f6f8, roughness: 0.9, metalness: 0.02 });
      const brim = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.14, 12, 24), white);
      brim.rotation.x = Math.PI / 2;
      brim.position.y = 0.08;
      group.add(brim);

      const base = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.72, 18), red);
      base.position.set(0, 0.42, -0.08);
      base.rotation.x = -0.32;
      group.add(base);

      const droopCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.65, -0.18),
        new THREE.Vector3(0.08, 0.88, -0.45),
        new THREE.Vector3(0.14, 0.62, -0.78),
      ]);
      const tip = new THREE.Mesh(new THREE.TubeGeometry(droopCurve, 12, 0.13, 10, false), red);
      group.add(tip);

      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), white);
      pom.position.set(0.14, 0.56, -0.82);
      group.add(pom);
      animPart = pom;
      break;
    }
    case 'deer_antlers': {
      const horn = makeMat({ color: 0x6b4226, roughness: 0.65, metalness: 0.08 });
      const band = makeMat({ color: 0xd63333, roughness: 0.48, metalness: 0.12 });
      const gold = makeMat({ color: 0xf2b705, roughness: 0.3, metalness: 0.75 });
      const headBand = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.055, 8, 22, Math.PI), band);
      headBand.rotation.z = 0;
      headBand.position.y = 0.02;
      group.add(headBand);

      for (const sx of [-1, 1]) {
        const mainCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sx * 0.28, 0.28, 0),
          new THREE.Vector3(sx * 0.56, 0.68, -0.04),
          new THREE.Vector3(sx * 0.82, 1.06, -0.1),
        ]);
        group.add(new THREE.Mesh(new THREE.TubeGeometry(mainCurve, 12, 0.065, 8, false), horn));

        const prong1 = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sx * 0.48, 0.56, -0.02),
          new THREE.Vector3(sx * 0.52, 0.88, 0.16),
        ]);
        group.add(new THREE.Mesh(new THREE.TubeGeometry(prong1, 8, 0.048, 8, false), horn));

        const prong2 = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sx * 0.68, 0.84, -0.06),
          new THREE.Vector3(sx * 0.94, 0.88, 0.1),
        ]);
        group.add(new THREE.Mesh(new THREE.TubeGeometry(prong2, 8, 0.042, 8, false), horn));

        const bell = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), gold);
        bell.position.set(sx * 0.38, 0.42, 0.08);
        group.add(bell);
      }
      const bow = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), band);
      bow.position.set(0, 0.42, 0.08);
      group.add(bow);
      animPart = bow;
      break;
    }
    case 'elf_hat': {
      const green = makeMat({ color: 0x258a4b, roughness: 0.72, metalness: 0.04 });
      const red = makeMat({ color: 0xc8232c, roughness: 0.68, metalness: 0.05 });
      const gold = makeMat({ color: 0xf2b705, roughness: 0.25, metalness: 0.8 });
      const skin = makeMat({ color: 0xf1c7a3, roughness: 0.62 });

      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.5, 0.18, 16), red);
      band.position.y = 0.09;
      group.add(band);

      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.05, 14), green);
      cone.position.set(0, 0.64, -0.1);
      cone.rotation.x = -0.26;
      group.add(cone);

      const bellPivot = new THREE.Group();
      bellPivot.position.set(0, 1.08, -0.24);
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), gold);
      bellPivot.add(bell);
      group.add(bellPivot);
      animPart = bellPivot;

      for (const sx of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.44, 8), skin);
        ear.rotation.z = sx * -1.25;
        ear.position.set(sx * 0.58, 0.12, 0.05);
        group.add(ear);
      }
      break;
    }
    case 'viking_horns': {
      const iron = makeMat({ color: 0x4b5563, roughness: 0.4, metalness: 0.7 });
      const ivory = makeMat({ color: 0xe6dcc5, roughness: 0.48, metalness: 0.06 });
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.075, 10, 24), iron);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.08;
      group.add(band);

      for (const sx of [-1, 1]) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sx * 0.48, 0.12, 0),
          new THREE.Vector3(sx * 0.88, 0.34, 0.06),
          new THREE.Vector3(sx * 0.96, 0.78, 0.12),
          new THREE.Vector3(sx * 0.72, 1.06, 0.14),
        ]);
        group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.1, 10, false), ivory));
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.24, 10), ivory);
        tip.position.set(sx * 0.68, 1.12, 0.14);
        tip.rotation.z = sx * 0.55;
        group.add(tip);
      }
      break;
    }
    case 'royal_crown': {
      const gold = makeMat({ color: 0xf2b705, roughness: 0.22, metalness: 0.86 });
      const ruby = makeMat({ color: 0xe0245e, roughness: 0.18, metalness: 0.2 });
      const emerald = makeMat({ color: 0x10b981, roughness: 0.18, metalness: 0.2 });

      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.46, 0.32, 12), gold);
      ring.position.y = 0.16;
      group.add(ring);

      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6;
        const px = Math.sin(a) * 0.48;
        const pz = Math.cos(a) * 0.48;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 6), gold);
        spike.position.set(px, 0.48, pz);
        group.add(spike);
        const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), gold);
        pearl.position.set(px, 0.66, pz);
        group.add(pearl);
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), i % 2 === 0 ? ruby : emerald);
        gem.position.set(Math.sin(a) * 0.51, 0.17, Math.cos(a) * 0.51);
        group.add(gem);
      }
      break;
    }
    case 'party_hat': {
      const blue = makeMat({ color: 0x3b82f6, roughness: 0.55 });
      const pink = makeMat({ color: 0xf472b6, roughness: 0.55 });
      const gold = makeMat({ color: 0xfacc15, roughness: 0.4 });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.05, 16), blue);
      cone.position.y = 0.52;
      group.add(cone);

      const stripe1 = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 8, 18), pink);
      stripe1.rotation.x = Math.PI / 2;
      stripe1.position.y = 0.28;
      group.add(stripe1);

      const stripe2 = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 8, 18), gold);
      stripe2.rotation.x = Math.PI / 2;
      stripe2.position.y = 0.58;
      group.add(stripe2);

      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), pink);
      pom.position.y = 1.08;
      group.add(pom);
      animPart = pom;
      break;
    }
    case 'pilot_cap': {
      const leather = makeMat({ color: 0x5a3a22, roughness: 0.68, metalness: 0.08 });
      const brass = makeMat({ color: 0xd4a33a, roughness: 0.28, metalness: 0.82 });
      const glass = makeMat({ color: 0x93c5fd, roughness: 0.1, metalness: 0.35 });

      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), leather);
      dome.scale.set(1.06, 0.92, 1.08);
      dome.position.y = 0.02;
      group.add(dome);

      for (const sx of [-1, 1]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.04, 10, 18), brass);
        ring.position.set(sx * 0.19, 0.26, 0.44);
        group.add(ring);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.13, 14), glass);
        lens.position.set(sx * 0.19, 0.26, 0.45);
        group.add(lens);
      }
      break;
    }
    case 'halo': {
      const glow = makeMat({
        color: 0xffe066,
        emissive: 0xffc800,
        emissiveIntensity: 0.85,
        roughness: 0.2,
        metalness: 0.7,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.075, 12, 32), glow);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.85;
      group.add(ring);
      animPart = ring;
      break;
    }
    case 'rubber_duck': {
      const yellow = makeMat({ color: 0xffd426, roughness: 0.28, metalness: 0.06 });
      const orange = makeMat({ color: 0xff7a18, roughness: 0.35 });
      const eye = makeMat({ color: 0x111827, roughness: 0.15 });
      const duck = new THREE.Group();

      const body = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), yellow);
      body.scale.set(0.95, 0.78, 1.25);
      body.position.set(0, 0.28, -0.05);
      duck.add(body);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), yellow);
      head.position.set(0, 0.62, 0.18);
      duck.add(head);

      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 10), orange);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 0.6, 0.44);
      duck.add(beak);

      for (const sx of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), yellow);
        wing.scale.set(0.45, 0.65, 1.15);
        wing.position.set(sx * 0.32, 0.3, -0.04);
        duck.add(wing);

        const e = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), eye);
        e.position.set(sx * 0.11, 0.68, 0.38);
        duck.add(e);
      }
      group.add(duck);
      animPart = duck;
      break;
    }
    default:
      break;
  }

  group.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });

  const dispose = () => {
    group.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh) m.geometry?.dispose();
    });
    for (const m of mats) m.dispose();
  };

  return { id, group, animPart, dispose };
}

export function animateAccessoryRig(rig: AccessoryRig, timeSec: number): void {
  if (!rig.animPart) return;
  if (rig.id === 'halo') {
    rig.animPart.position.y = 0.85 + Math.sin(timeSec * 2.8) * 0.08;
    rig.animPart.rotation.z = timeSec * 0.7;
  } else if (rig.id === 'rubber_duck') {
    rig.animPart.position.y = Math.abs(Math.sin(timeSec * 3.6)) * 0.05;
    rig.animPart.rotation.z = Math.sin(timeSec * 2.5) * 0.07;
  } else if (rig.id === 'santa_hat' || rig.id === 'party_hat') {
    rig.animPart.position.x = Math.sin(timeSec * 4.5) * 0.04 + (rig.id === 'santa_hat' ? 0.14 : 0);
  } else if (rig.id === 'elf_hat' || rig.id === 'deer_antlers') {
    rig.animPart.rotation.z = Math.sin(timeSec * 5.0) * 0.14;
  }
}

export interface DecalRig {
  id: string;
  part: DecalSurfacePart;
  group: THREE.Group;
  dispose: () => void;
}

const _decalLocalPos = new THREE.Vector3();
const _decalLocalNorm = new THREE.Vector3();
const _decalWorldPos = new THREE.Vector3();
const _decalWorldNorm = new THREE.Vector3();
const _decalNormMat = new THREE.Matrix3();
const _decalUp = new THREE.Vector3();
const _decalRight = new THREE.Vector3();
const _decalBasis = new THREE.Matrix4();
const _decalQuat = new THREE.Quaternion();
const _decalRollQuat = new THREE.Quaternion();
const _decalEuler = new THREE.Euler();
const _decalSizeVec = new THREE.Vector3();
const _decalInvParent = new THREE.Matrix4();
const _decalMeshBox = new THREE.Box3();
const _decalSphere = new THREE.Sphere();
const _zAxis = new THREE.Vector3(0, 0, 1);

function computeDecalWorldEuler(worldNorm: THREE.Vector3, rollRad: number, outEuler: THREE.Euler): THREE.Euler {
  _decalUp.set(0, 1, 0);
  if (Math.abs(worldNorm.dot(_decalUp)) > 0.94) {
    _decalUp.set(0, 0, worldNorm.y >= 0 ? -1 : 1);
  }
  _decalRight.crossVectors(_decalUp, worldNorm).normalize();
  _decalUp.crossVectors(worldNorm, _decalRight).normalize();
  _decalBasis.makeBasis(_decalRight, _decalUp, worldNorm);
  _decalQuat.setFromRotationMatrix(_decalBasis);
  if (Math.abs(rollRad) > 1e-4) {
    _decalRollQuat.setFromAxisAngle(_zAxis, rollRad);
    _decalQuat.multiply(_decalRollQuat);
  }
  return outEuler.setFromQuaternion(_decalQuat, 'XYZ');
}

function projectSingleStamp(
  group: THREE.Group,
  targetGroup: THREE.Object3D,
  meshes: THREE.Mesh[],
  localPos: THREE.Vector3,
  localNorm: THREE.Vector3,
  size: number,
  roll: number,
  mat: THREE.Material,
  geometriesOut: THREE.BufferGeometry[],
): number {
  _decalWorldPos.copy(localPos).applyMatrix4(targetGroup.matrixWorld);
  _decalNormMat.getNormalMatrix(targetGroup.matrixWorld);
  _decalWorldNorm.copy(localNorm).applyMatrix3(_decalNormMat).normalize();

  const depth = Math.max(0.58, size * 0.85);
  computeDecalWorldEuler(_decalWorldNorm, roll, _decalEuler);
  _decalSizeVec.set(size, size, depth);
  _decalSphere.set(_decalWorldPos, Math.hypot(size * 0.72, depth * 0.55));
  _decalInvParent.copy(targetGroup.matrixWorld).invert();

  let added = 0;
  for (const mesh of meshes) {
    const geo = mesh.geometry;
    if (!geo || !geo.attributes.position || geo.attributes.position.count < 3) continue;
    if (!geo.boundingBox) geo.computeBoundingBox();
    if (geo.boundingBox) {
      _decalMeshBox.copy(geo.boundingBox).applyMatrix4(mesh.matrixWorld);
      if (!_decalMeshBox.intersectsSphere(_decalSphere)) continue;
    }
    try {
      const decalGeo = new DecalGeometry(mesh, _decalWorldPos, _decalEuler, _decalSizeVec);
      const posAttr = decalGeo.attributes.position;
      if (!posAttr || posAttr.count < 3) {
        decalGeo.dispose();
        continue;
      }
      decalGeo.applyMatrix4(_decalInvParent);
      decalGeo.computeBoundingSphere();
      const stampMesh = new THREE.Mesh(decalGeo, mat);
      stampMesh.renderOrder = 2;
      stampMesh.frustumCulled = false;
      group.add(stampMesh);
      geometriesOut.push(decalGeo);
      added++;
    } catch {
      // Skip exotic non-manifold/empty geometries safely
    }
  }
  return added;
}

export function buildProjectedDecalRig(opts: {
  id: string;
  targetGroup: THREE.Object3D;
  meshes: THREE.Mesh[];
  placement: DecalPlacement;
  maxAnisotropy?: number;
  opacity?: number;
  isPreview?: boolean;
}): DecalRig | null {
  const tex = getDecalTexture(opts.id, opts.maxAnisotropy ?? 4);
  if (!tex) return null;
  const p = sanitizeDecalPlacement(opts.placement);
  if (!p) return null;

  opts.targetGroup.updateWorldMatrix(true, true);
  const group = new THREE.Group();
  group.name = `${opts.isPreview ? 'decal_preview' : 'decal'}_${opts.id}`;

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: opts.opacity ?? 1,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: opts.isPreview ? -4 : -3,
    polygonOffsetUnits: opts.isPreview ? -4 : -3,
    side: THREE.FrontSide,
  });

  const geometries: THREE.BufferGeometry[] = [];
  _decalLocalPos.set(p.px, p.py, p.pz);
  _decalLocalNorm.set(p.nx, p.ny, p.nz).normalize();

  let count = projectSingleStamp(group, opts.targetGroup, opts.meshes, _decalLocalPos, _decalLocalNorm, p.size, p.roll, mat, geometries);

  if (p.mirror && Math.abs(p.px) > 0.08) {
    _decalLocalPos.set(-p.px, p.py, p.pz);
    _decalLocalNorm.set(-p.nx, p.ny, p.nz).normalize();
    count += projectSingleStamp(group, opts.targetGroup, opts.meshes, _decalLocalPos, _decalLocalNorm, p.size, -p.roll, mat, geometries);
  }

  // Fallback flat sticker if a thin seam yielded zero clipped triangles
  if (count === 0) {
    const planeGeo = new THREE.PlaneGeometry(p.size, p.size);
    const localNorm = new THREE.Vector3(p.nx, p.ny, p.nz).normalize();
    const localEuler = new THREE.Euler();
    computeDecalWorldEuler(localNorm, p.roll, localEuler);
    const makeFlat = (px: number, normX: number, rollVal: number) => {
      const m = new THREE.Mesh(planeGeo, mat);
      const n = new THREE.Vector3(normX, p.ny, p.nz).normalize();
      computeDecalWorldEuler(n, rollVal, localEuler);
      m.position.set(px + n.x * 0.035, p.py + n.y * 0.035, p.pz + n.z * 0.035);
      m.rotation.copy(localEuler);
      m.renderOrder = 2;
      group.add(m);
    };
    makeFlat(p.px, p.nx, p.roll);
    if (p.mirror && Math.abs(p.px) > 0.08) makeFlat(-p.px, -p.nx, -p.roll);
    geometries.push(planeGeo);
  }

  return {
    id: opts.id,
    part: p.part,
    group,
    dispose: () => {
      for (const g of geometries) g.dispose();
      mat.dispose();
    },
  };
}

export function buildTurretDecalRig(id: string, halfWidth: number, centerY: number, centerZ: number, size = 0.72): DecalRig | null {
  const tex = getDecalTexture(id);
  if (!tex) return null;
  const group = new THREE.Group();
  group.name = `decal_${id}`;
  const geo = new THREE.PlaneGeometry(size, size);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  for (const sx of [-1, 1]) {
    const plane = new THREE.Mesh(geo, mat);
    plane.position.set(sx * (halfWidth + 0.045), centerY, centerZ);
    plane.rotation.y = sx * (Math.PI / 2);
    group.add(plane);
  }

  return {
    id,
    part: 'turret',
    group,
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}
