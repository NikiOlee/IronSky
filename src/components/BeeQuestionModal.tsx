import { useEffect, useState } from 'react';
import { answerBeeQuestionViaServer } from '../firebase/accountStore';
import { hasAnsweredBeeQuestion } from '../game/skins';
import { audio } from '../game/audio';
import { t } from '../game/i18n';

const BEE_IMG_URL = `${((import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/').replace(/\/$/, '')}/assets/aistudio/____________de42a012.png`;

export function BeeQuestionModal() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    const onTrigger = () => {
      if (hasAnsweredBeeQuestion()) return;
      setErrorMsg(null);
      setOpen(true);
    };
    window.addEventListener('ironsky:bee-question', onTrigger);
    return () => {
      window.removeEventListener('ironsky:bee-question', onTrigger);
    };
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const id = setTimeout(() => setToastMsg(null), 5000);
    return () => clearTimeout(id);
  }, [toastMsg]);

  const handleAnswer = async (respects: boolean) => {
    if (busy) return;
    setBusy(true);
    setErrorMsg(null);
    audio.ui('click');
    try {
      const res = await answerBeeQuestionViaServer(respects);
      setOpen(false);
      if (respects && res.unlockedBee) {
        audio.ui('victory');
        setToastMsg(t('beeRewardUnlocked'));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setErrorMsg(msg && !msg.startsWith('{') ? msg : t('beeAnswerError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {open && (
        <div
          className="bee-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="beeModalTitle"
          data-testid="bee-question-modal"
        >
          <div className="bee-modal-card">
            <img className="bee-modal-img" src={BEE_IMG_URL} alt="" />
            <h3 id="beeModalTitle" className="bee-modal-title">
              {t('beeQuestionTitle')}
            </h3>
            <p className="bee-modal-note">{t('beeQuestionNote')}</p>
            {errorMsg && (
              <div className="bee-modal-error" role="alert">
                {errorMsg}
              </div>
            )}
            <div className="bee-modal-actions">
              <button
                type="button"
                className="bee-btn bee-btn-yes"
                disabled={busy}
                onClick={() => void handleAnswer(true)}
                data-testid="bee-btn-yes"
              >
                {t('beeQuestionYes')}
              </button>
              <button
                type="button"
                className="bee-btn bee-btn-no"
                disabled={busy}
                onClick={() => void handleAnswer(false)}
                data-testid="bee-btn-no"
              >
                {t('beeQuestionNo')}
              </button>
            </div>
          </div>
        </div>
      )}
      {toastMsg && (
        <div className="bee-reward-toast" role="status" data-testid="bee-reward-toast">
          <span className="bee-reward-stripe" aria-hidden="true" />
          <span>{toastMsg}</span>
        </div>
      )}
    </>
  );
}
