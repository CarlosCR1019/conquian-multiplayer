import { motion, AnimatePresence } from 'framer-motion';
import { Award, BookOpen, CheckCircle2, Sparkles, Trophy, X, AlertTriangle, Info } from 'lucide-react';
import { getPlayerProgress } from '../utils/gameHelpers';

export const ToastContainer = ({ toasts, onDismiss }) => {
  return (
    <div className="toast-container">
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, x: 40, scale: 0.94 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 40, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className={`toast-item toast-${toast.type || 'info'}`}
            onClick={() => onDismiss(toast.id)}
          >
            <span className="toast-icon">
              {toast.type === 'success' && <CheckCircle2 size={18} />}
              {toast.type === 'error' && <AlertTriangle size={18} />}
              {toast.type === 'warning' && <AlertTriangle size={18} />}
              {(!toast.type || toast.type === 'info') && <Info size={18} />}
            </span>
            <span className="toast-text">{toast.message}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};

export const ConfirmModal = ({
  open,
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  danger = false,
  onConfirm,
  onCancel
}) => {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className="modal-card glass"
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
          >
            <h3 style={{ marginBottom: '10px', fontSize: '1.35rem', color: 'var(--text-main)' }}>{title}</h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: '22px', lineHeight: 1.5 }}>{message}</p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button className="btn btn-ghost" onClick={onCancel}>
                {cancelLabel}
              </button>
              <button
                className={`btn ${danger ? 'btn-danger' : 'btn-gold'}`}
                onClick={onConfirm}
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export const RulesModal = ({ open, onClose }) => {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="modal-card glass rules-modal"
            initial={{ opacity: 0, scale: 0.92, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="rules-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <BookOpen size={22} color="#fbbf24" />
                <h2 style={{ margin: 0, fontSize: '1.45rem' }}>Cómo Jugar Conquián</h2>
              </div>
              <button className="ghost-icon-btn" onClick={onClose} aria-label="Cerrar">
                <X size={20} />
              </button>
            </div>

            <div className="rules-grid">
              <div className="rule-card">
                <h4>1. La Baraja Española (40 cartas)</h4>
                <p>
                  Se juega con 4 palos (<strong>Oros, Copas, Espadas, Bastos</strong>) numerados del 1 al 7,
                  más Sota (<strong>10</strong>), Caballo (<strong>11</strong>) y Rey (<strong>12</strong>).
                  <em> No existen el 8 ni el 9.</em>
                </p>
              </div>

              <div className="rule-card">
                <h4>2. Intercambio Inicial</h4>
                <p>
                  Cada jugador recibe <strong>8 cartas</strong>. Al inicio de la mano, ambos eligen
                  1 carta de su mano para intercambiarla con el rival antes de empezar.
                </p>
              </div>

              <div className="rule-card">
                <h4>3. Tercias y Corridas Válidas</h4>
                <ul>
                  <li><strong>Tercia / Cuarteto:</strong> 3 o 4 cartas del mismo valor y distinto palo (ej. 7 Oros, 7 Copas, 7 Bastos).</li>
                  <li><strong>Corrida:</strong> 3 o más consecutivas del mismo palo (ej. 6-7-10 o 7-10-11-12 de Espadas). ¡El 7 conecta directo con el 10!</li>
                </ul>
              </div>

              <div className="rule-card">
                <h4>4. Turno, Forzar y Victoria (9 Cartas)</h4>
                <p>
                  En tu turno puedes: <strong>usar la carta superior del pozo</strong> para bajar o extender un juego
                  (y luego descartar 1 carta), <strong>forzar al rival</strong> metiendo en su juego abierto una carta
                  del Pozo (o tu descarte) para obligarlo a soltar otra, o <strong>robar del mazo</strong>.{' '}
                  <strong>¡Gana el primero en reunir 9 cartas bajadas en la mesa!</strong>
                </p>
              </div>
            </div>

            <div style={{ marginTop: '18px', display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn btn-gold" onClick={onClose}>
                ¡Entendido, a jugar!
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

const CONFETTI_PIECES = Array.from({ length: 28 }, (_, idx) => ({
  id: idx,
  left: ((idx * 37) % 94) + 3,
  delay: (idx % 7) * 0.08,
  duration: 1.8 + (idx % 5) * 0.35,
  color: ['#fbbf24', '#10b981', '#ef4444', '#60a5fa', '#f472b6'][idx % 5],
  rotate: (idx * 55) % 360
}));

export const GameOverModal = ({ room, myId, xpBefore, xpAfter, onPlayAgain, onBackToLobby }) => {
  if (!room?.winner) return null;

  const isSpectator = Boolean(room.isSpectator);
  const isWinner = !isSpectator && room.winner === myId;
  const isDraw = room.winner === 'empate';
  const prevProgress = getPlayerProgress(xpBefore);
  const nextProgress = getPlayerProgress(xpAfter);
  const leveledUp = !isSpectator && nextProgress.level > prevProgress.level;
  const series = room.series;
  const showSeries = Boolean(series && series.mode && series.mode !== 'single');
  const seriesStandings = showSeries
    ? Object.values(series.scores || {}).sort((a, b) => (b.points || 0) - (a.points || 0) || (b.wins || 0) - (a.wins || 0))
    : [];

  const coinDelta = isWinner ? `+${room.reward || 100}` : isDraw ? `+${room.stake || 50} (Reembolso)` : `-${room.stake || 50}`;
  const xpDelta = isWinner ? `+${room.xpWin || 70}` : `+${room.xpLoss || 20}`;

  return (
    <motion.div
      className="modal-backdrop gameover-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {isWinner && (
        <div className="confetti-layer" aria-hidden="true">
          {CONFETTI_PIECES.map((piece) => (
            <motion.span
              key={piece.id}
              className="confetti-piece"
              style={{ left: `${piece.left}%`, backgroundColor: piece.color }}
              initial={{ y: -30, opacity: 1, rotate: piece.rotate }}
              animate={{ y: '105vh', opacity: [1, 1, 0], rotate: piece.rotate + 360 }}
              transition={{ duration: piece.duration, delay: piece.delay, repeat: Infinity, ease: 'linear' }}
            />
          ))}
        </div>
      )}

      <motion.div
        className="modal-card glass gameover-card"
        initial={{ opacity: 0, scale: 0.85, y: 24 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 280, damping: 20 }}
      >
        <div className="gameover-badge">
          {isWinner ? <Trophy size={44} color="#fbbf24" /> : (isDraw || isSpectator) ? <Award size={44} color="#eab308" /> : <Sparkles size={40} color="#ef4444" />}
        </div>

        <h1
          style={{
            fontSize: '2.5rem',
            margin: '8px 0 6px',
            color: isWinner ? '#10b981' : (isDraw || isSpectator) ? '#eab308' : '#ef4444'
          }}
        >
          {isSpectator ? 'FIN DE RONDA' : isWinner ? '¡GANASTE!' : isDraw ? 'EMPATE' : 'DERROTA'}
        </h1>

        <p style={{ color: 'var(--text-muted)', marginBottom: '16px', fontSize: '1.02rem' }}>
          {room.winReason || (isWinner ? '¡Has ganado la mesa!' : 'Ronda finalizada.')}
        </p>

        {showSeries && seriesStandings.length > 0 && (
          <div className="standings-list" style={{ marginBottom: '14px' }}>
            {seriesStandings.map((s) => (
              <div key={s.id} className={`standing-row ${s.id === myId ? 'me' : ''}`}>
                <span>
                  {series.seriesWinnerId === s.id ? '🏆 ' : ''}{s.isBot ? '🤖 ' : '👤 '}{s.name}
                </span>
                <strong>
                  {series.mode === 'points100'
                    ? `${s.points || 0}/100 pts (${s.wins || 0}G)`
                    : `${s.wins || 0}/${series.targetWins || 2} rondas`}
                </strong>
              </div>
            ))}
          </div>
        )}

        {!isSpectator && (
          <div className="gameover-rewards">
            <div className="reward-box">
              <span className="reward-label">Monedas</span>
              <strong style={{ color: isWinner ? '#fbbf24' : isDraw ? '#eab308' : '#f87171' }}>
                🪙 {coinDelta}
              </strong>
            </div>
            <div className="reward-box">
              <span className="reward-label">Experiencia</span>
              <strong style={{ color: '#60a5fa' }}>✨ {xpDelta} XP</strong>
            </div>
          </div>
        )}

        {leveledUp && (
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="levelup-banner"
          >
            🎉 ¡Subiste a Nivel {nextProgress.level}: {nextProgress.rank}!
          </motion.div>
        )}

        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '22px', flexWrap: 'wrap' }}>
          {!isSpectator && (
            <button className="btn btn-gold" onClick={onPlayAgain} style={{ fontSize: '1.05rem', padding: '12px 28px' }}>
              {showSeries && !series.seriesWinnerId ? 'Siguiente Ronda' : 'Jugar de Nuevo'}
            </button>
          )}
          <button className="btn btn-ghost" onClick={onBackToLobby}>
            Volver al Lobby
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
