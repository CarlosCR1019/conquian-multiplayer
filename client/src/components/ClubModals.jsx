import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Award, CheckCircle2, Flame, KeyRound, RefreshCw, Sparkles, Target, Trophy, X } from 'lucide-react';
import { PROFILE_AVATARS, getPlayerProgress } from '../utils/gameHelpers';
import { getDailyMissionsForDate, getDayKey } from '../utils/dailyChallenges';

export const DailyChallengesModal = ({
  open,
  onClose,
  dailyState,
  streak = 0,
  bestStreak = 0,
  onClaimMission
}) => {
  const dayKey = dailyState?.dayKey || getDayKey();
  const defs = getDailyMissionsForDate(dayKey);
  const progressMap = Object.fromEntries((dailyState?.missions || []).map((m) => [m.id, m]));

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div className="modal-card glass rules-modal" initial={{ opacity: 0, scale: 0.92, y: 18 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.92, y: 18 }} onClick={(e) => e.stopPropagation()}>
            <div className="rules-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Target size={22} color="#fbbf24" />
                <h2 style={{ margin: 0, fontSize: '1.4rem' }}>Retos Diarios & Rachas</h2>
              </div>
              <button className="ghost-icon-btn" onClick={onClose} aria-label="Cerrar"><X size={20} /></button>
            </div>

            <div className="streak-summary-bar">
              <div className="streak-kpi">
                <Flame size={18} color="#f59e0b" />
                <span>Racha actual: <strong>{streak}</strong></span>
              </div>
              <div className="streak-kpi">
                <Trophy size={18} color="#fbbf24" />
                <span>Mejor racha: <strong>{Math.max(bestStreak, streak)}</strong></span>
              </div>
              <span className="count-chip">{dayKey}</span>
            </div>

            <div className="challenges-list">
              {defs.map((def) => {
                const entry = progressMap[def.id] || { progress: 0, claimed: false };
                const pct = Math.min(100, Math.round(((entry.progress || 0) / def.target) * 100));
                const ready = !entry.claimed && (entry.progress || 0) >= def.target;

                return (
                  <div key={def.id} className={`challenge-card ${ready ? 'ready' : ''} ${entry.claimed ? 'claimed' : ''}`}>
                    <div className="challenge-icon">{def.icon}</div>
                    <div className="challenge-body">
                      <div className="challenge-top">
                        <strong>{def.title}</strong>
                        <span className="challenge-reward">+{def.rewardCoins} 🪙 · +{def.rewardXp} XP</span>
                      </div>
                      <p className="challenge-desc">{def.description}</p>
                      <div className="challenge-bar-row">
                        <div className="xp-bar-track" style={{ flex: 1 }}>
                          <div className="xp-bar-fill" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="challenge-counter">{entry.progress || 0}/{def.target}</span>
                      </div>
                    </div>
                    <div>
                      {entry.claimed ? (
                        <span className="count-chip score-chip"><CheckCircle2 size={14} /> Listo</span>
                      ) : (
                        <button
                          type="button"
                          className={`btn ${ready ? 'btn-gold pulse-btn' : 'btn-ghost'}`}
                          disabled={!ready}
                          style={{ padding: '7px 14px', fontSize: '0.84rem', opacity: ready ? 1 : 0.48 }}
                          onClick={() => onClaimMission?.(def.id)}
                        >
                          {ready ? 'Reclamar' : 'En curso'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export const LeaderboardModal = ({
  open,
  onClose,
  socket,
  playerName,
  playerToken,
  onRecoverAccount,
  addToast
}) => {
  const [tab, setTab] = useState('wins'); // wins | xp | bestStreak | coins | account
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  const [newPin, setNewPin] = useState('');
  const [recoverName, setRecoverName] = useState('');
  const [recoverPin, setRecoverPin] = useState('');

  const fetchBoard = useCallback((sortKey) => {
    if (!socket || sortKey === 'account') return;
    setLoading(true);
    socket.emit('getLeaderboard', { sortBy: sortKey, limit: 25 }, (res) => {
      setLoading(false);
      if (res?.success && Array.isArray(res.leaderboard)) {
        setRows(res.leaderboard);
      }
    });
  }, [socket]);

  useEffect(() => {
    if (open && tab !== 'account') {
      fetchBoard(tab);
    }
  }, [open, tab, fetchBoard]);

  const handleSetPin = () => {
    if (!socket) return;
    socket.emit('setProfilePin', { token: playerToken, pin: newPin }, (res) => {
      if (res?.success) {
        setNewPin('');
        addToast?.('PIN de recuperación guardado correctamente.', 'success');
      } else {
        addToast?.(res?.error || 'No se pudo guardar el PIN.', 'warning');
      }
    });
  };

  const handleRecover = () => {
    if (!socket) return;
    socket.emit('recoverProfile', { name: recoverName, pin: recoverPin }, (res) => {
      if (res?.success && res.profile) {
        setRecoverPin('');
        onRecoverAccount?.(res.token, res.profile);
        addToast?.(`Perfil "${res.profile.name}" restaurado.`, 'success');
        onClose();
      } else {
        addToast?.(res?.error || 'No se encontró ese perfil/PIN.', 'error');
      }
    });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div className="modal-card glass rules-modal" initial={{ opacity: 0, scale: 0.92, y: 18 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.92, y: 18 }} onClick={(e) => e.stopPropagation()}>
            <div className="rules-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Trophy size={22} color="#fbbf24" />
                <h2 style={{ margin: 0, fontSize: '1.4rem' }}>Tabla de Líderes & Cuenta</h2>
              </div>
              <button className="ghost-icon-btn" onClick={onClose} aria-label="Cerrar"><X size={20} /></button>
            </div>

            <div className="shop-tabs" style={{ flexWrap: 'wrap' }}>
              {[
                { id: 'wins', label: '🏆 Victorias' },
                { id: 'xp', label: '✨ Nivel / XP' },
                { id: 'bestStreak', label: '🔥 Mejor Racha' },
                { id: 'coins', label: '🪙 Monedas' },
                { id: 'account', label: '🔑 Mi PIN / Respaldo' }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`shop-tab ${tab === t.id ? 'active' : ''}`}
                  onClick={() => setTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tab !== 'account' ? (
              <div className="leaderboard-wrap">
                <div className="leaderboard-toolbar">
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Top jugadores guardados en el club</span>
                  <button type="button" className="ghost-icon-btn" onClick={() => fetchBoard(tab)} title="Actualizar">
                    <RefreshCw size={15} className={loading ? 'spin-icon' : ''} />
                  </button>
                </div>
                {rows.length === 0 ? (
                  <div className="open-rooms-empty">Aún no hay registros en el ranking. ¡Juega una partida para aparecer!</div>
                ) : (
                  <div className="leaderboard-list">
                    {rows.map((entry, idx) => {
                      const avatarEmoji = PROFILE_AVATARS.find((a) => a.id === entry.equippedAvatar)?.emoji || '👑';
                      const prog = getPlayerProgress(entry.xp);
                      const isMe = entry.name === playerName;
                      return (
                        <div key={`${entry.name}-${idx}`} className={`leaderboard-row ${isMe ? 'me' : ''}`}>
                          <span className="lb-rank">#{idx + 1}</span>
                          <span className={`avatar-badge mini frame-${entry.equippedFrame || 'classic'}`}>{avatarEmoji}</span>
                          <div className="lb-info">
                            <strong>{entry.name} {isMe ? '(Tú)' : ''}</strong>
                            <span>Nv. {prog.level} · {prog.rank}</span>
                          </div>
                          <div className="lb-metrics">
                            <span className="count-chip score-chip">🏆 {entry.wins}</span>
                            <span className="count-chip">🔥 {entry.bestStreak}</span>
                            <span className="count-chip">🪙 {entry.coins}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="account-sync-grid">
                <div className="rule-card">
                  <h4><KeyRound size={15} /> Proteger perfil actual ({playerName || 'Sin nombre'})</h4>
                  <p style={{ marginBottom: '10px' }}>
                    Asigna un PIN secreto de 4 dígitos para recuperar tus monedas, XP y cosméticos desde otro celular o navegador.
                  </p>
                  <div className="join-inline">
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="PIN (4 dígitos)"
                      className="input-field"
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      style={{ maxWidth: '150px' }}
                    />
                    <button type="button" className="btn btn-gold" onClick={handleSetPin}>Guardar PIN</button>
                  </div>
                </div>

                <div className="rule-card">
                  <h4><Sparkles size={15} /> Recuperar otro perfil</h4>
                  <p style={{ marginBottom: '10px' }}>
                    Ingresa tu nombre exacto y el PIN de 4 dígitos que guardaste anteriormente.
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <input
                      type="text"
                      placeholder="Nombre exacto"
                      className="input-field"
                      value={recoverName}
                      onChange={(e) => setRecoverName(e.target.value)}
                      maxLength={24}
                    />
                    <div className="join-inline">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="PIN (4 dígitos)"
                        className="input-field"
                        value={recoverPin}
                        onChange={(e) => setRecoverPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        style={{ maxWidth: '150px' }}
                      />
                      <button type="button" className="btn btn-emerald" onClick={handleRecover}>
                        <Award size={15} /> Recuperar Cuenta
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
