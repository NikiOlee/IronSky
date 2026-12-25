import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { equipSkinViaServer, purchaseSkinViaServer, subscribeAccount } from '../firebase/accountStore';
import { audio } from '../game/audio';
import {
  ACCESSORY_CATALOG,
  DECAL_CATALOG,
  DEFAULT_DECAL_ID,
  equipAccessoryForTank,
  equipDecalForTank,
  getDecalPlacementForTank,
  getDecalPreviewDataUrl,
  getEquippedAccessoryForTank,
  getEquippedDecalForTank,
  getOwnedAccessories,
  getOwnedDecals,
  purchaseAccessory,
  purchaseDecal,
  subscribeCosmetics,
  type CosmeticAccessoryDef,
  type CosmeticDecalDef,
} from '../game/cosmetics';
import { DecalInspectOverlay } from './DecalInspectOverlay';
import { getSilver } from '../game/economy';
import { t } from '../game/i18n';
import {
  getEquippedSkinForTank,
  getOwnedSkins,
  getSkinPreviewDataUrl,
  getSkinsForTank,
  subscribeSkins,
  type TankSkinDef,
} from '../game/skins';
import { getSelectedTankId } from '../game/tanks';

type SkinsSubTab = 'paint' | 'accessories' | 'decals';

function emitPreview(tankId: string, skinId: string | null): void {
  window.dispatchEvent(new CustomEvent('ironsky:skin-preview', { detail: { tankId, skinId } }));
}

function emitCosmeticPreview(tankId: string, accessoryId?: string | null, decalId?: string | null): void {
  window.dispatchEvent(new CustomEvent('ironsky:cosmetic-preview', { detail: { tankId, accessoryId, decalId } }));
}

export function HangarSkinsPanel() {
  const [tankId, setTankId] = useState<string>(() => getSelectedTankId());
  const [subTab, setSubTab] = useState<SkinsSubTab>('paint');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [inspectDecal, setInspectDecal] = useState<CosmeticDecalDef | null>(null);
  const [placingDecalId, setPlacingDecalId] = useState<string | null>(null);
  const [placeSize, setPlaceSize] = useState(0.78);
  const [placeRollDeg, setPlaceRollDeg] = useState(0);
  const [placeMirror, setPlaceMirror] = useState(false);
  const [, setTick] = useState(0);

  useEffect(() => {
    const onInspected = (ev: Event) => {
      const next = (ev as CustomEvent<{ tankId?: string }>).detail?.tankId;
      if (next) {
        setTankId(next);
        setErrorMsg(null);
        setInspectDecal(null);
        setPlacingDecalId(null);
        window.dispatchEvent(new CustomEvent('ironsky:decal-place-cancel'));
        emitPreview(next, null);
        emitCosmeticPreview(next, null, null);
      }
    };
    const onPlaceDone = () => {
      setPlacingDecalId(null);
      setTick((x) => x + 1);
    };
    const onPlaceSync = (ev: Event) => {
      const d = (ev as CustomEvent<{ size?: number; roll?: number; mirror?: boolean }>).detail;
      if (!d) return;
      if (typeof d.size === 'number') setPlaceSize(Number(d.size.toFixed(2)));
      if (typeof d.roll === 'number') setPlaceRollDeg(Math.round((d.roll * 180) / Math.PI));
      if (typeof d.mirror === 'boolean') setPlaceMirror(d.mirror);
    };
    const onRefresh = () => setTick((x) => x + 1);
    window.addEventListener('ironsky:hangar-inspected', onInspected);
    window.addEventListener('ironsky:silver-changed', onRefresh);
    window.addEventListener('ironsky:decal-place-done', onPlaceDone);
    window.addEventListener('ironsky:decal-place-sync', onPlaceSync);
    const unsubSkins = subscribeSkins(onRefresh);
    const unsubCos = subscribeCosmetics(onRefresh);
    const unsubAcc = subscribeAccount(onRefresh);
    return () => {
      window.removeEventListener('ironsky:hangar-inspected', onInspected);
      window.removeEventListener('ironsky:silver-changed', onRefresh);
      window.removeEventListener('ironsky:decal-place-done', onPlaceDone);
      window.removeEventListener('ironsky:decal-place-sync', onPlaceSync);
      unsubSkins();
      unsubCos();
      unsubAcc();
      setInspectDecal(null);
      window.dispatchEvent(new CustomEvent('ironsky:decal-place-cancel'));
      emitPreview(tankId, null);
      emitCosmeticPreview(tankId, null, null);
    };
  }, [tankId]);

  const skins = getSkinsForTank(tankId);
  const ownedSkins = new Set(getOwnedSkins());
  const equippedSkinId = getEquippedSkinForTank(tankId);

  const ownedAcc = new Set(getOwnedAccessories());
  const equippedAccId = getEquippedAccessoryForTank(tankId);

  const ownedDec = new Set(getOwnedDecals());
  const equippedDecId = getEquippedDecalForTank(tankId);

  const silver = getSilver();

  const handleBuySkin = async (skin: TankSkinDef) => {
    if (busyId || ownedSkins.has(skin.id) || skin.secret) return;
    if (silver < skin.priceSilver) {
      setErrorMsg(t('storeErrNoSilver'));
      return;
    }
    setBusyId(skin.id);
    setErrorMsg(null);
    try {
      await purchaseSkinViaServer(skin.id);
      await equipSkinViaServer(tankId, skin.id);
      emitPreview(tankId, null);
      audio.ui('silver');
      window.dispatchEvent(new CustomEvent('ironsky:silver-changed'));
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setErrorMsg(msg && !msg.startsWith('{') ? msg : t('fbErrPermDenied'));
    } finally {
      setBusyId(null);
    }
  };

  const handleEquipSkin = async (skin: TankSkinDef) => {
    if (busyId || !ownedSkins.has(skin.id) || equippedSkinId === skin.id) return;
    setBusyId(skin.id);
    setErrorMsg(null);
    try {
      await equipSkinViaServer(tankId, skin.id);
      emitPreview(tankId, null);
      audio.ui('click');
    } finally {
      setBusyId(null);
    }
  };

  const handleBuyAccessory = (acc: CosmeticAccessoryDef) => {
    if (ownedAcc.has(acc.id)) return;
    const res = purchaseAccessory(acc.id);
    if (!res.ok) {
      setErrorMsg(res.reason === 'funds' ? t('storeErrNoSilver') : t('fbErrPermDenied'));
      return;
    }
    setErrorMsg(null);
    equipAccessoryForTank(tankId, acc.id);
    emitCosmeticPreview(tankId, null, undefined);
    audio.ui('silver');
    window.dispatchEvent(new CustomEvent('ironsky:silver-changed'));
  };

  const handleEquipAccessory = (acc: CosmeticAccessoryDef) => {
    if (!ownedAcc.has(acc.id) || equippedAccId === acc.id) return;
    setErrorMsg(null);
    equipAccessoryForTank(tankId, acc.id);
    emitCosmeticPreview(tankId, null, undefined);
    audio.ui('click');
  };

  const startDecalPlacement = (decalId: string) => {
    if (!decalId || decalId === DEFAULT_DECAL_ID) return;
    const existing = getDecalPlacementForTank(tankId);
    const size = existing?.size ?? 0.78;
    const roll = existing?.roll ?? 0;
    const mirror = Boolean(existing?.mirror);
    setInspectDecal(null);
    setPlaceSize(Number(size.toFixed(2)));
    setPlaceRollDeg(Math.round((roll * 180) / Math.PI));
    setPlaceMirror(mirror);
    setPlacingDecalId(decalId);
    window.dispatchEvent(
      new CustomEvent('ironsky:decal-place-start', {
        detail: { tankId, decalId, size, roll, mirror },
      }),
    );
  };

  const updatePlacementParams = (next: { size?: number; rollDeg?: number; mirror?: boolean }) => {
    const s = next.size ?? placeSize;
    const rDeg = next.rollDeg ?? placeRollDeg;
    const m = next.mirror ?? placeMirror;
    setPlaceSize(s);
    setPlaceRollDeg(rDeg);
    setPlaceMirror(m);
    window.dispatchEvent(
      new CustomEvent('ironsky:decal-place-update', {
        detail: { size: s, roll: (rDeg * Math.PI) / 180, mirror: m },
      }),
    );
  };

  const handleBuyDecal = (dec: CosmeticDecalDef) => {
    if (ownedDec.has(dec.id)) return;
    const res = purchaseDecal(dec.id);
    if (!res.ok) {
      setErrorMsg(res.reason === 'funds' ? t('storeErrNoSilver') : t('fbErrPermDenied'));
      return;
    }
    setErrorMsg(null);
    setInspectDecal(null);
    equipDecalForTank(tankId, dec.id);
    emitCosmeticPreview(tankId, undefined, null);
    audio.ui('silver');
    window.dispatchEvent(new CustomEvent('ironsky:silver-changed'));
    startDecalPlacement(dec.id);
  };

  const handleEquipDecal = (dec: CosmeticDecalDef) => {
    if (!ownedDec.has(dec.id)) return;
    setErrorMsg(null);
    setInspectDecal(null);
    if (equippedDecId !== dec.id) {
      equipDecalForTank(tankId, dec.id);
      emitCosmeticPreview(tankId, undefined, null);
      audio.ui('click');
    }
    if (dec.id !== DEFAULT_DECAL_ID) {
      startDecalPlacement(dec.id);
    }
  };

  const clearPreviews = () => {
    setInspectDecal(null);
    emitPreview(tankId, null);
    emitCosmeticPreview(tankId, null, null);
  };

  const sectionTitle =
    subTab === 'paint'
      ? t('skinsSectionTitle')
      : subTab === 'accessories'
        ? t('accessoriesSectionTitle')
        : t('decalsSectionTitle');

  const sectionCount =
    subTab === 'paint'
      ? `${skins.filter((s) => ownedSkins.has(s.id)).length}/${skins.length}`
      : subTab === 'accessories'
        ? `${ACCESSORY_CATALOG.filter((a) => ownedAcc.has(a.id)).length}/${ACCESSORY_CATALOG.length}`
        : `${DECAL_CATALOG.filter((d) => ownedDec.has(d.id)).length}/${DECAL_CATALOG.length}`;

  return (
    <div
      className="hangar-skins"
      onMouseLeave={clearPreviews}
      data-testid="hangar-skins-panel"
    >
      <div className="hskin-subtabs" role="tablist">
        <button
          type="button"
          className={`hskin-subtab${subTab === 'paint' ? ' active' : ''}`}
          role="tab"
          aria-selected={subTab === 'paint'}
          onClick={() => {
            audio.ui('click');
            clearPreviews();
            setErrorMsg(null);
            setSubTab('paint');
          }}
        >
          {t('skinsTabPaint')}
        </button>
        <button
          type="button"
          className={`hskin-subtab${subTab === 'accessories' ? ' active' : ''}`}
          role="tab"
          aria-selected={subTab === 'accessories'}
          onClick={() => {
            audio.ui('click');
            clearPreviews();
            setErrorMsg(null);
            setSubTab('accessories');
          }}
        >
          {t('skinsTabAccessories')}
        </button>
        <button
          type="button"
          className={`hskin-subtab${subTab === 'decals' ? ' active' : ''}`}
          role="tab"
          aria-selected={subTab === 'decals'}
          onClick={() => {
            audio.ui('click');
            clearPreviews();
            setErrorMsg(null);
            setSubTab('decals');
          }}
        >
          {t('skinsTabDecals')}
        </button>
      </div>

      <div className="hangar-skins-head">
        <span>{sectionTitle}</span>
        <span className="hangar-skins-count">{sectionCount}</span>
      </div>
      {errorMsg && (
        <div className="hangar-skins-err" role="alert">
          {errorMsg}
        </div>
      )}

      {subTab === 'paint' && (
        <div className="hangar-skins-grid">
          {skins.map((skin) => {
            const isOwned = ownedSkins.has(skin.id);
            const isEquipped = equippedSkinId === skin.id;
            const canAfford = silver >= skin.priceSilver;
            const isBusy = busyId === skin.id;
            const previewUrl = getSkinPreviewDataUrl(skin.id);
            return (
              <div
                key={skin.id}
                className={`hskin-card${isEquipped ? ' is-equipped' : ''}${skin.secret ? ' is-secret' : ''}${!isOwned && !canAfford ? ' is-locked' : ''}`}
                onMouseEnter={() => emitPreview(tankId, skin.id)}
                onClick={() => emitPreview(tankId, skin.id)}
              >
                <div className="hskin-swatch-wrap">
                  {previewUrl ? (
                    <img className="hskin-swatch-img" src={previewUrl} alt="" />
                  ) : (
                    <div className="hskin-swatch-img" style={{ backgroundColor: skin.swatchHex }} />
                  )}
                  {skin.secret && <span className="hskin-secret-tag">{t('skinBadgeSecret')}</span>}
                </div>
                <div className="hskin-name">{t(skin.nameKey)}</div>
                <div className="hskin-meta">
                  {isEquipped
                    ? t('skinBadgeEquipped')
                    : isOwned
                      ? t('skinBadgeOwned')
                      : t('skinPriceSilver', { price: skin.priceSilver })}
                </div>
                <button
                  type="button"
                  className={`hskin-btn${isEquipped ? ' is-active' : ''}`}
                  disabled={isBusy || isEquipped || (!isOwned && !canAfford)}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isOwned) void handleEquipSkin(skin);
                    else void handleBuySkin(skin);
                  }}
                >
                  {isBusy
                    ? '...'
                    : isEquipped
                      ? t('skinBtnEquipped')
                      : isOwned
                        ? t('skinBtnEquip')
                        : t('skinBtnBuy', { price: skin.priceSilver })}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {subTab === 'accessories' && (
        <div className="hangar-skins-grid">
          {ACCESSORY_CATALOG.map((acc) => {
            const isOwned = ownedAcc.has(acc.id);
            const isEquipped = equippedAccId === acc.id;
            const canAfford = silver >= acc.priceSilver;
            return (
              <div
                key={acc.id}
                className={`hskin-card${isEquipped ? ' is-equipped' : ''}${!isOwned && !canAfford ? ' is-locked' : ''}`}
                onMouseEnter={() => emitCosmeticPreview(tankId, acc.id, undefined)}
                onClick={() => emitCosmeticPreview(tankId, acc.id, undefined)}
              >
                <div
                  className="hskin-swatch-wrap hskin-acc-swatch"
                  style={{
                    background: `linear-gradient(135deg, ${acc.swatchHex} 0%, ${acc.swatchHex} 58%, ${acc.accentHex} 58%, ${acc.accentHex} 100%)`,
                  }}
                />
                <div className="hskin-name">{t(acc.nameKey)}</div>
                <div className="hskin-meta">
                  {isEquipped
                    ? t('skinBadgeEquipped')
                    : isOwned
                      ? t('skinBadgeOwned')
                      : t('skinPriceSilver', { price: acc.priceSilver })}
                </div>
                <button
                  type="button"
                  className={`hskin-btn${isEquipped ? ' is-active' : ''}`}
                  disabled={isEquipped || (!isOwned && !canAfford)}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isOwned) handleEquipAccessory(acc);
                    else handleBuyAccessory(acc);
                  }}
                >
                  {isEquipped
                    ? t('skinBtnEquipped')
                    : isOwned
                      ? t('skinBtnEquip')
                      : t('skinBtnBuy', { price: acc.priceSilver })}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {subTab === 'decals' && (
        <div className="hangar-skins-grid">
          {DECAL_CATALOG.map((dec) => {
            const isOwned = ownedDec.has(dec.id);
            const isEquipped = equippedDecId === dec.id;
            const canAfford = silver >= dec.priceSilver;
            const previewUrl = getDecalPreviewDataUrl(dec.id);
            const isNone = dec.id === DEFAULT_DECAL_ID;
            return (
              <div
                key={dec.id}
                className={`hskin-card${isEquipped ? ' is-equipped' : ''}${!isOwned && !canAfford ? ' is-locked' : ''}`}
                onMouseEnter={() => {
                  if (!isOwned && !isNone) {
                    setInspectDecal(dec);
                    emitCosmeticPreview(tankId, undefined, null);
                  } else {
                    setInspectDecal(null);
                    emitCosmeticPreview(tankId, undefined, dec.id);
                  }
                }}
                onMouseLeave={() => {
                  if (inspectDecal?.id === dec.id) setInspectDecal(null);
                }}
                onClick={() => {
                  if (isOwned && !isNone) {
                    handleEquipDecal(dec);
                  } else if (!isOwned && !isNone) {
                    setInspectDecal(dec);
                  } else {
                    emitCosmeticPreview(tankId, undefined, dec.id);
                  }
                }}
              >
                <div className="hskin-swatch-wrap hskin-decal-swatch">
                  {previewUrl ? (
                    <img className="hskin-decal-img" src={previewUrl} alt="" />
                  ) : (
                    <div className="hskin-swatch-img" style={{ backgroundColor: dec.swatchHex }} />
                  )}
                </div>
                <div className="hskin-name">{t(dec.nameKey)}</div>
                <div className="hskin-meta">
                  {isEquipped
                    ? t('skinBadgeEquipped')
                    : isOwned
                      ? t('skinBadgeOwned')
                      : t('skinPriceSilver', { price: dec.priceSilver })}
                </div>
                <div className="hskin-decal-actions">
                  <button
                    type="button"
                    className={`hskin-btn${isEquipped ? ' is-active' : ''}`}
                    disabled={(isEquipped && isNone) || (!isOwned && !canAfford)}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isOwned) handleEquipDecal(dec);
                      else handleBuyDecal(dec);
                    }}
                  >
                    {isEquipped
                      ? isNone
                        ? t('skinBtnEquipped')
                        : t('decalBtnPlace')
                      : isOwned
                        ? t('skinBtnEquip')
                        : t('skinBtnBuy', { price: dec.priceSilver })}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {inspectDecal && !placingDecalId && <DecalInspectOverlay decal={inspectDecal} />}

      {placingDecalId &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="decal-place-dock" role="region" data-testid="decal-place-dock">
            <div className="decal-place-hint">{t('decalPlaceHint')}</div>
            <div className="decal-place-controls">
              <label className="decal-place-field">
                <span>{t('decalPlaceSize')}</span>
                <input
                  type="range"
                  min={0.3}
                  max={1.8}
                  step={0.05}
                  value={placeSize}
                  onChange={(e) => updatePlacementParams({ size: Number(e.target.value) })}
                />
                <span className="decal-place-val">{placeSize.toFixed(2)}</span>
              </label>
              <label className="decal-place-field">
                <span>{t('decalPlaceRotate')}</span>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={5}
                  value={placeRollDeg}
                  onChange={(e) => updatePlacementParams({ rollDeg: Number(e.target.value) })}
                />
                <span className="decal-place-val">{placeRollDeg}°</span>
              </label>
              <button
                type="button"
                className={`decal-place-btn${placeMirror ? ' active' : ''}`}
                onClick={() => updatePlacementParams({ mirror: !placeMirror })}
              >
                {t('decalPlaceMirror')}
              </button>
              <button
                type="button"
                className="decal-place-btn"
                onClick={() => window.dispatchEvent(new CustomEvent('ironsky:decal-place-clear', { detail: { tankId } }))}
              >
                {t('decalPlaceReset')}
              </button>
              <button
                type="button"
                className="decal-place-btn is-cancel"
                onClick={() => window.dispatchEvent(new CustomEvent('ironsky:decal-place-cancel'))}
              >
                {t('decalPlaceCancel')}
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
