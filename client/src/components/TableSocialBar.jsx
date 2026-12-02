import { useState, useEffect } from 'react';
import { Clock, Eye, History, MessageSquare, Trophy } from 'lucide-react';
import { QUICK_CHAT_PHRASES, REACTION_EMOJIS } from '../utils/gameHelpers';

export const TableSocialBar = ({ socket, room, compact = false }) => {
  const [now, setNow] = useState(() => Date.now());
  const [openMenu, setOpenMenu] = useState(null); // null | 'chat' | 'history'

  const deadline = room?.turnDeadline || null;
  useEffect(() => {
    if (!deadline) return undefined;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [deadline]);

  if (!room) return null;

  const secondsLeft = deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : null;
  const actionLog = Array.isArray(room.actionLog) ? room.actionLog : [];
  const series = room.series;
  const showSeries = Boolean(series && series.mode && series.mode !== 'single');
  const seriesScores = showSeries ? Object.values(series.scores || {}) : [];
  const seriesLabel = series?.mode === 'points100'
    ? `Serie 100 pts • R${series.roundNumber || 1}`
    : `Mejor de 3 • R${series?.roundNumber || 1}`;

  const sendEmoji = (emoji) => {
    if (!socket || !room?.id) return;
    socket.emit('sendReaction', { roomId: room.id, emoji });
    setOpenMenu(null);
  };

  const sendPhrase = (text) => {
    if (!socket || !room?.id) return;
    socket.emit('sendQuickChat', { roomId: room.id, text });
    setOpenMenu(null);
  };

  return (
    <div className={`table-social-bar ${compact ? 'compact' : ''}`}>
      <div className="table-social-pills">
        {secondsLeft !== null && !room.winner && (
          <span
            className={`social-pill timer-pill ${secondsLeft <= 6 ? 'timer-urgent' : secondsLeft <= 12 ? 'timer-warn' : ''}`}
            title="Tiempo restante del turno"
          >
            <Clock size={13} /> {secondsLeft}s
          </span>
        )}

        {showSeries && (
          <span
            className="social-pill series-pill"
            title={seriesScores.map((s) => `${s.name}: ${series.mode === 'points100' ? `${s.points} pts` : `${s.wins}G`}`).join(' | ')}
          >
            <Trophy size={13} /> {seriesLabel}
          </span>
        )}

        {room.isSpectator && (
          <span className="social-pill spectator-pill">
            <Eye size={13} /> Modo Espectador
          </span>
        )}

        {!room.isSpectator && (room.spectatorCount || 0) > 0 && (
          <span className="social-pill" title="Espectadores mirando la mesa">
            <Eye size={13} /> {room.spectatorCount}
          </span>
        )}
      </div>

      <div className="table-social-actions">
        {socket && (
          <button
            type="button"
            className={`social-btn ${openMenu === 'chat' ? 'active' : ''}`}
            onClick={() => setOpenMenu((m) => (m === 'chat' ? null : 'chat'))}
            title="Chat rápido y reacciones"
          >
            <MessageSquare size={14} /> <span className="hide-xs">Chat</span>
          </button>
        )}
        <button
          type="button"
          className={`social-btn ${openMenu === 'history' ? 'active' : ''}`}
          onClick={() => setOpenMenu((m) => (m === 'history' ? null : 'history'))}
          title="Últimas jugadas de la mesa"
        >
          <History size={14} /> <span className="hide-xs">Historial</span>
          {actionLog.length > 0 && <span className="social-badge">{actionLog.length}</span>}
        </button>
      </div>

      {openMenu === 'chat' && (
        <div className="social-popover glass">
          <div className="social-popover-emojis">
            {REACTION_EMOJIS.map((em) => (
              <button key={em} type="button" className="reaction-btn" onClick={() => sendEmoji(em)}>
                {em}
              </button>
            ))}
          </div>
          <div className="social-popover-phrases">
            {QUICK_CHAT_PHRASES.map((phrase) => (
              <button key={phrase} type="button" className="quick-chat-chip" onClick={() => sendPhrase(phrase)}>
                {phrase}
              </button>
            ))}
          </div>
        </div>
      )}

      {openMenu === 'history' && (
        <div className="social-popover history-popover glass">
          <div className="social-popover-title">Últimas jugadas</div>
          {actionLog.length === 0 ? (
            <div className="social-empty">Sin movimientos registrados aún.</div>
          ) : (
            <ul className="action-history-list">
              {[...actionLog].reverse().map((item) => (
                <li key={item.id} className={`history-row history-${item.type || 'info'}`}>
                  {item.text}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
