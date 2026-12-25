import { useEffect, useMemo, useState } from 'react';
import { auth } from '../firebase/client';
import {
  getAccountSnapshot,
  isEmailVerificationSatisfied,
  subscribeAccount,
} from '../firebase/accountStore';
import {
  fetchWeeklyLeaderboard,
  type LeaderboardMetric,
  type WeeklyLeaderboardEntry,
} from '../firebase/leaderboardStore';
import {
  MEDALS,
  claimAllQuestsBonus,
  claimDailyLoginReward,
  claimQuestReward,
  getDailyQuests,
  getIsoWeekId,
  getLoginStreakStatus,
  getRetentionSnapshot,
  getTankMastery,
  isFirstWinEligible,
  subscribeRetention,
} from '../game/retention';
import { getSelectedTankId, getTankSpec } from '../game/tanks';
import { t } from '../game/i18n';
import { audio } from '../game/audio';

type RetentionTab = 'quests' | 'mastery' | 'medals' | 'leaderboard';

export function RetentionOverlay() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<RetentionTab>('quests');
  const [tick, setTick] = useState(0);
  const [lbMetric, setLbMetric] = useState<LeaderboardMetric>('kills');
  const [lbRows, setLbRows] = useState<WeeklyLeaderboardEntry[]>([]);
  const [lbLoading, setLbLoading] = useState(false);
  const [lbError, setLbError] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(() => {
    const snap = getAccountSnapshot();
    return Boolean(snap.profile && isEmailVerificationSatisfied(snap.user, snap.profile));
  });

  useEffect(() => {
    const onOpen = (ev: Event) => {
      const detail = (ev as CustomEvent<{ tab?: RetentionTab }>).detail;
      if (detail?.tab) setTab(detail.tab);
      setOpen(true);
      setTick((x) => x + 1);
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setOpen((prev) => (prev ? false : prev));
      }
    };
    window.addEventListener('ironsky:retention-open', onOpen);
    window.addEventListener('keydown', onKey);
    const unsubRet = subscribeRetention(() => setTick((x) => x + 1));
    const unsubAcc = subscribeAccount(() => {
      const snap = getAccountSnapshot();
      setIsSignedIn(Boolean(snap.profile && isEmailVerificationSatisfied(snap.user, snap.profile)));
    });
    return () => {
      window.removeEventListener('ironsky:retention-open', onOpen);
      window.removeEventListener('keydown', onKey);
      unsubRet();
      unsubAcc();
    };
  }, []);

  const weekId = useMemo(() => getIsoWeekId(), []);

  useEffect(() => {
    if (!open || tab !== 'leaderboard' || !isSignedIn) return;
    let cancelled = false;
    setLbLoading(true);
    setLbError(false);
    fetchWeeklyLeaderboard(lbMetric, weekId, 25)
      .then((rows) => {
        if (!cancelled) setLbRows(rows);
      })
      .catch(() => {
        if (!cancelled) setLbError(true);
      })
      .finally(() => {
        if (!cancelled) setLbLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, tab, lbMetric, weekId, isSignedIn, tick]);

  if (!open) return null;

  const login = getLoginStreakStatus();
  const daily = getDailyQuests();
  const snap = getRetentionSnapshot();
  const selectedTankId = getSelectedTankId();
  const tankSpec = getTankSpec(selectedTankId);
  const mastery = getTankMastery(selectedTankId);
  const firstWinReady = isFirstWinEligible(selectedTankId);
  const myUid = auth.currentUser?.uid ?? null;

  const notifySilverChanged = () => {
    window.dispatchEvent(new CustomEvent('ironsky:silver-changed'));
  };

  const handleClaimLogin = () => {
    const res = claimDailyLoginReward();
    if (res.claimed) {
      audio.ui('silver');
      notifySilverChanged();
    }
  };

  const handleClaimQuest = (questId: string) => {
    const reward = claimQuestReward(questId);
    if (reward > 0) {
      audio.ui('silver');
      notifySilverChanged();
    }
  };

  const handleClaimAllBonus = () => {
    const reward = claimAllQuestsBonus();
    if (reward > 0) {
      audio.ui('victory');
      notifySilverChanged();
    }
  };

  const handleOpenHangarSkins = () => {
    audio.ui('click');
    setOpen(false);
    document.getElementById('bSkins')?.click();
  };

  return (
    <div
      className="ret-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t('retTitle')}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className="ret-shell">
        <div className="ret-header">
          <div className="ret-title">{t('retTitle')}</div>
          <button
            type="button"
            className="ret-close-btn"
            onClick={() => {
              audio.ui('click');
              setOpen(false);
            }}
          >
            {t('retClose')}
          </button>
        </div>

        <div className="ret-tabs">
          {(['quests', 'mastery', 'medals', 'leaderboard'] as const).map((id) => (
            <button
              key={id}
              type="button"
              className={`ret-tab-btn${tab === id ? ' is-active' : ''}`}
              onClick={() => {
                audio.ui('click');
                setTab(id);
              }}
            >
              {id === 'quests'
                ? t('retTabQuests')
                : id === 'mastery'
                  ? t('retTabMastery')
                  : id === 'medals'
                    ? t('retTabMedals')
                    : t('retTabLeaderboard')}
            </button>
          ))}
        </div>

        <div className="ret-body">
          {tab === 'quests' && (
            <div className="ret-stack">
              {firstWinReady && <div className="ret-first-win-banner">{t('retFirstWinReady')}</div>}

              <div className="ret-card">
                <div className="ret-card-head">
                  <span>{t('retLoginTitle')}</span>
                  <span className="ret-amber-txt">{t('retLoginStreak', { n: login.streak })}</span>
                </div>
                <div className="ret-streak-grid">
                  {login.rewards.map((amount, idx) => {
                    const isClaimed =
                      login.canClaimToday ? idx < login.nextDayIndex : idx <= login.nextDayIndex;
                    const isToday = login.canClaimToday && idx === login.nextDayIndex;
                    return (
                      <div
                        key={idx}
                        className={`ret-day-cell${isClaimed ? ' is-claimed' : ''}${isToday ? ' is-today' : ''}`}
                      >
                        <div className="ret-day-num">{t('retLoginDay', { d: idx + 1 })}</div>
                        <div className="ret-day-amt">+{amount}</div>
                      </div>
                    );
                  })}
                </div>
                <div className="ret-card-foot">
                  <button
                    type="button"
                    className="ret-action-btn"
                    disabled={!login.canClaimToday}
                    onClick={handleClaimLogin}
                  >
                    {login.canClaimToday
                      ? `${t('retClaim')} +${login.todayRewardSilver}`
                      : t('retClaimed')}
                  </button>
                </div>
              </div>

              <div className="ret-card">
                <div className="ret-card-head">
                  <span>{t('retQuestsTitle')}</span>
                  <span className="ret-muted-txt">
                    {daily.quests.filter((q) => q.completed).length}/3
                  </span>
                </div>
                <div className="ret-quest-list">
                  {daily.quests.map((q) => {
                    const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
                    return (
                      <div key={q.id} className={`ret-quest-row${q.completed ? ' is-done' : ''}`}>
                        <div className="ret-quest-info">
                          <div className="ret-quest-title">{t(q.titleKey)}</div>
                          <div className="ret-quest-desc">{t(q.descKey)}</div>
                          <div className="ret-prog-track">
                            <div className="ret-prog-fill" style={{ width: `${pct}%` }} />
                          </div>
                          <div className="ret-quest-meta">
                            {q.progress}/{q.target} · +{q.rewardSilver}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="ret-action-btn"
                          disabled={!q.completed || q.claimed}
                          onClick={() => handleClaimQuest(q.id)}
                        >
                          {q.claimed ? t('retClaimed') : t('retClaim')}
                        </button>
                      </div>
                    );
                  })}
                </div>
                <div className="ret-chest-row">
                  <span>
                    {t('retAllQuestsBonus')} · <strong className="ret-amber-txt">+{daily.bonusSilver}</strong>
                  </span>
                  <button
                    type="button"
                    className="ret-action-btn"
                    disabled={!daily.allClaimed || daily.bonusClaimed}
                    onClick={handleClaimAllBonus}
                  >
                    {daily.bonusClaimed ? t('retClaimed') : t('retClaim')}
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'mastery' && (
            <div className="ret-stack">
              <div className="ret-card">
                <div className="ret-card-head">
                  <span>
                    {t('retMasteryTank')}: <strong className="ret-amber-txt">{tankSpec.name}</strong>
                  </span>
                  <span>{t('retMasteryKills', { n: mastery.kills })}</span>
                </div>
                <div className="ret-muted-txt ret-subline">{t('retSkinsMovedHint')}</div>
                <div className="ret-card-foot">
                  <button
                    type="button"
                    className="ret-action-btn"
                    onClick={handleOpenHangarSkins}
                  >
                    {t('retOpenHangarSkins')}
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'medals' && (
            <div className="ret-medal-grid">
              {MEDALS.map((medal) => {
                const unlocked = snap.unlockedMedals.includes(medal.id);
                const hidden = Boolean(medal.secret) && !unlocked;
                return (
                  <div key={medal.id} className={`ret-medal-card${unlocked ? ' is-unlocked' : ''}`}>
                    <div className="ret-medal-top">
                      <span className="ret-medal-title">
                        {hidden ? t('retSecretMedalTitle') : t(medal.titleKey)}
                      </span>
                      <span className={unlocked ? 'ret-amber-txt' : 'ret-muted-txt'}>
                        +{medal.rewardSilver}
                      </span>
                    </div>
                    <div className="ret-medal-desc">
                      {hidden ? t('retSecretMedalDesc') : t(medal.descKey)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'leaderboard' && (
            <div className="ret-stack">
              <div className="ret-card">
                <div className="ret-card-head">
                  <span>{t('retLbWeek', { week: weekId })}</span>
                  <div className="ret-metric-tabs">
                    {(['kills', 'wins', 'bestSurvivalSec'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        className={`ret-mini-btn${lbMetric === m ? ' is-active' : ''}`}
                        onClick={() => {
                          audio.ui('click');
                          setLbMetric(m);
                        }}
                      >
                        {m === 'kills'
                          ? t('retLbMetricKills')
                          : m === 'wins'
                            ? t('retLbMetricWins')
                            : t('retLbMetricSurv')}
                      </button>
                    ))}
                  </div>
                </div>
                {!isSignedIn ? (
                  <div className="ret-lb-empty">{t('retLbSignInHint')}</div>
                ) : lbLoading ? (
                  <div className="ret-lb-empty">{t('retLbLoading')}</div>
                ) : lbError || lbRows.length === 0 ? (
                  <div className="ret-lb-empty">{t('retLbEmpty')}</div>
                ) : (
                  <div className="ret-lb-table">
                    <div className="ret-lb-row ret-lb-head">
                      <span>#</span>
                      <span>{t('retLbPlayer')}</span>
                      <span>{t('retLbScore')}</span>
                    </div>
                    {lbRows.map((row, i) => {
                      const val =
                        lbMetric === 'kills'
                          ? String(row.kills)
                          : lbMetric === 'wins'
                            ? String(row.wins)
                            : `${row.bestSurvivalSec}s`;
                      const isMe = myUid !== null && row.uid === myUid;
                      return (
                        <div key={row.uid} className={`ret-lb-row${isMe ? ' is-me' : ''}`}>
                          <span className="ret-lb-rank">{i + 1}</span>
                          <span className="ret-lb-nick">
                            {row.nickname} {isMe ? `(${t('retLbYou')})` : ''}
                          </span>
                          <span className="ret-lb-score">{val}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
