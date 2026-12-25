import { createPortal } from 'react-dom';
import { getDecalPreviewDataUrl, type CosmeticDecalDef } from '../game/cosmetics';
import { t } from '../game/i18n';

interface DecalInspectOverlayProps {
  decal: CosmeticDecalDef;
}

const DEPTH_LAYERS = [-14, -10, -6, -2, 2, 6, 10];

export function DecalInspectOverlay({ decal }: DecalInspectOverlayProps) {
  if (typeof document === 'undefined') return null;
  const imgUrl = getDecalPreviewDataUrl(decal.id, 512);
  if (!imgUrl) return null;

  return createPortal(
    <div className="decal-inspect-overlay" role="presentation" data-testid="decal-inspect-overlay">
      <div className="decal-inspect-top">
        <div className="decal-inspect-title">{t(decal.nameKey)}</div>
        <div className="decal-inspect-price">{t('skinPriceSilver', { price: decal.priceSilver })}</div>
      </div>

      <div className="decal-inspect-stage">
        <div className="decal-inspect-rotor">
          <div
            className="decal-inspect-face decal-inspect-front"
            style={{
              borderColor: decal.accentHex,
            }}
          >
            <img className="decal-inspect-art" src={imgUrl} alt="" />
            <div className="decal-inspect-sheen" />
          </div>

          {DEPTH_LAYERS.map((z) => (
            <div
              key={z}
              className="decal-inspect-slice"
              style={{
                transform: `translateZ(${z}px)`,
                borderColor: decal.swatchHex,
              }}
            />
          ))}

          <div
            className="decal-inspect-face decal-inspect-back"
            style={{
              borderColor: decal.accentHex,
            }}
          >
            <img className="decal-inspect-art decal-inspect-art-back" src={imgUrl} alt="" />
            <div className="decal-inspect-sheen" />
          </div>
        </div>
      </div>

      <div className="decal-inspect-hint">{t('decalPreviewBuyHint')}</div>
    </div>,
    document.body,
  );
}
