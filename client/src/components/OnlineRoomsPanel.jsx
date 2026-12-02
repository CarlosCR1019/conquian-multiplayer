import { useState, useEffect } from 'react';
import {
  Bot,
  Check,
  Clock,
  Copy,
  Globe,
  Link2,
  Lock,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  Swords,
  Trophy,
  Users
} from 'lucide-react';
import { SERIES_MODES, TURN_TIMER_OPTIONS } from '../utils/gameHelpers';

const GAME_LABELS = {
  conquian: '👑 Conquián',
  escoba: '🧹 Escoba del 15',
  brisca: '⚔️ Brisca',
  domino: '🁣 Dominó Mexicano',
  poker: "🤠 Texas Hold'em",
  loteria: '🎺 Lotería Mexicana'
};

export const OnlineRoomsPanel = ({
  socket,
  gameType = null,
  maxPlayersOptions = [2, 3, 4],
  defaultMaxPlayers = 4,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  roomInput = '',
  onChangeRoomInput,
  showCreateControls = true,
  allowTurnTimer = true,
  allowSeries = false,
  allowPoints100 = false
}) => {
  const [maxPlayers, setMaxPlayers] = useState(
    maxPlayersOptions.includes(defaultMaxPlayers)
      ? defaultMaxPlayers
      : maxPlayersOptions[maxPlayersOptions.length - 1]
  );
  const [isPublic, setIsPublic] = useState(true);
  const [turnTimerSec, setTurnTimerSec] = useState(0);
  const [seriesMode, setSeriesMode] = useState('single');
  const [openRooms, setOpenRooms] = useState([]);
  const [loading, setLoading] = useState(false);

  const visibleSeriesModes = SERIES_MODES.filter((m) => allowPoints100 || m.id !== 'points100');

  const fetchRooms = () => {
    if (!socket) return;
    setLoading(true);
    socket.emit('listRooms', gameType ? { gameType } : {}, (res) => {
      setLoading(false);
      if (res?.success && Array.isArray(res.rooms)) {
        setOpenRooms(res.rooms);
      }
    });
  };

  useEffect(() => {
    if (!socket) return;
    fetchRooms();
    const onRoomsUpdated = ({ rooms }) => {
      if (!Array.isArray(rooms)) return;
      setOpenRooms(gameType ? rooms.filter(r => r.gameType === gameType) : rooms);
    };
    socket.on('roomsListUpdated', onRoomsUpdated);
    return () => socket.off('roomsListUpdated', onRoomsUpdated);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket, gameType]);

  return (
    <div className="online-rooms-panel">
      <div className="section-label">
        <Users size={15} /> Salas Online Multijugador
      </div>

      {showCreateControls && (
        <div className="online-create-bar">
          <div className="bot-count-pills">
            {maxPlayersOptions.map(num => (
              <button
                key={num}
                type="button"
                className={`bot-count-pill ${maxPlayers === num ? 'active' : ''}`}
                onClick={() => setMaxPlayers(num)}
              >
                {num} Jugadores
              </button>
            ))}
            <button
              type="button"
              className={`bot-count-pill ${isPublic ? 'active' : ''}`}
              onClick={() => setIsPublic(v => !v)}
              title="Las salas públicas aparecen en el buscador de Salas Abiertas"
            >
              {isPublic ? <Globe size={13} /> : <Lock size={13} />}
              {isPublic ? ' Pública' : ' Privada'}
            </button>
          </div>

          <button
            type="button"
            className="btn"
            onClick={() => onCreateOnlineRoom?.({ maxPlayers, isPublic, turnTimerSec, seriesMode })}
          >
            <Plus size={17} /> Crear Sala ({maxPlayers}P)
          </button>
        </div>
      )}

      {showCreateControls && (allowTurnTimer || allowSeries) && (
        <div className="online-extra-options">
          {allowTurnTimer && (
            <div className="online-opt-group">
              <span className="opt-mini-label"><Clock size={12} /> Reloj:</span>
              {TURN_TIMER_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`bot-count-pill mini ${turnTimerSec === t.id ? 'active' : ''}`}
                  onClick={() => setTurnTimerSec(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
          {allowSeries && (
            <div className="online-opt-group">
              <span className="opt-mini-label"><Trophy size={12} /> Serie:</span>
              {visibleSeriesModes.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`bot-count-pill mini ${seriesMode === m.id ? 'active' : ''}`}
                  onClick={() => setSeriesMode(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="multiplayer-row" style={{ marginTop: '10px' }}>
        <div className="join-inline" style={{ width: '100%' }}>
          <input
            type="text"
            className="input-field"
            placeholder="Código de sala (ej. A4K9)"
            value={roomInput}
            onChange={(e) => onChangeRoomInput?.(e.target.value.toUpperCase())}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && roomInput.trim()) onJoinOnlineRoom?.(roomInput.trim().toUpperCase());
            }}
            maxLength={10}
            style={{ flex: 1 }}
          />
          <button
            type="button"
            className="btn btn-gold"
            onClick={() => onJoinOnlineRoom?.(roomInput.trim().toUpperCase())}
          >
            <LogIn size={17} /> Unirse
          </button>
        </div>
      </div>

      <div className="open-rooms-header">
        <span>🌐 Salas Abiertas ({openRooms.length})</span>
        <button
          type="button"
          className="ghost-icon-btn"
          onClick={fetchRooms}
          title="Actualizar salas"
        >
          <RefreshCw size={14} className={loading ? 'spin-icon' : ''} />
        </button>
      </div>

      {openRooms.length === 0 ? (
        <div className="open-rooms-empty">
          No hay salas públicas esperando jugadores ahora mismo. ¡Crea una arriba e invita o agrega bots!
        </div>
      ) : (
        <div className="open-rooms-list">
          {openRooms.map(r => (
            <div key={r.id} className="open-room-row">
              <div className="open-room-meta">
                {!gameType && <span className="count-chip">{GAME_LABELS[r.gameType] || r.gameType}</span>}
                <strong>Sala {r.id}</strong>
                <span className="open-room-host">Anfitrión: {r.hostName}</span>
                <span className="count-chip score-chip">{r.playerCount}/{r.maxPlayers}</span>
              </div>
              <button
                type="button"
                className="btn btn-emerald"
                style={{ padding: '6px 12px', fontSize: '0.82rem' }}
                onClick={() => onJoinOnlineRoom?.(r.id)}
              >
                Unirse
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const OnlineWaitingRoom = ({
  room,
  myId,
  onCopyCode,
  copiedCode = false,
  onAddBot,
  onStartMatch,
  onLeaveRoom,
  title,
  extraControls = null
}) => {
  if (!room) return null;
  const playersList = Object.values(room.players || {});
  const isHost = Boolean(room.hostId && myId === room.hostId) || playersList[0]?.id === myId;
  const maxPlayers = room.maxPlayers || 2;
  const canAddBot = isHost && playersList.length < maxPlayers;
  const canStart = isHost && playersList.length >= 2;
  const emptySlots = Math.max(0, maxPlayers - playersList.length);

  return (
    <div className="lobby lobby-scrollable">
      <div className="lobby-dashboard glass waiting-room-card" style={{ maxWidth: '760px' }}>
        <div className="lobby-header">
          <div style={{ textAlign: 'left' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <button className="btn btn-danger-soft" style={{ padding: '6px 12px' }} onClick={onLeaveRoom}>
                <LogOut size={16} /> Salir
              </button>
              <h2 style={{ margin: 0, fontFamily: 'Cinzel, serif' }}>{title}</h2>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: '6px' }}>
              Comparte este código con tus amigos o rellena lugares vacíos con Bots
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" className="room-code-pill big-code-pill" onClick={onCopyCode}>
              <span>Código: <strong>{room.id}</strong></span>
              {copiedCode ? <Check size={16} color="#10b981" /> : <Copy size={16} />}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ padding: '8px 12px', fontSize: '0.84rem' }}
              onClick={() => {
                const url = `${window.location.origin}${window.location.pathname}?room=${room.id}`;
                navigator.clipboard?.writeText(url).catch(() => {});
                onCopyCode?.(url);
              }}
              title="Copiar enlace de invitación directo"
            >
              <Link2 size={15} /> Copiar Enlace
            </button>
          </div>
        </div>

        {(room.turnTimerSec > 0 || (room.series?.mode && room.series.mode !== 'single')) && (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
            {room.turnTimerSec > 0 && (
              <span className="count-chip"><Clock size={12} /> Reloj {room.turnTimerSec}s por turno</span>
            )}
            {room.series?.mode && room.series.mode !== 'single' && (
              <span className="count-chip score-chip">
                <Trophy size={12} /> {room.series.mode === 'points100' ? 'Serie a 100 pts' : 'Serie Mejor de 3'}
              </span>
            )}
          </div>
        )}

        <div className="waiting-seats-grid">
          {playersList.map((p) => (
            <div key={p.id} className={`waiting-seat glass ${p.id === myId ? 'me' : ''}`}>
              <span style={{ fontSize: '1.3rem' }}>{p.isBot ? '🤖' : '🙋'}</span>
              <div style={{ textAlign: 'left', flex: 1 }}>
                <strong>{p.name}</strong>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  {p.id === room.hostId ? '👑 Anfitrión' : p.isBot ? 'Bot IA' : 'Jugador Online'}
                </div>
              </div>
              {p.id === myId && <span className="count-chip selected-chip">Tú</span>}
            </div>
          ))}

          {Array.from({ length: emptySlots }, (_, idx) => (
            <div key={`empty-${idx}`} className="waiting-seat empty">
              <span>⏳ Asiento libre ({playersList.length + idx + 1}/{maxPlayers})</span>
            </div>
          ))}
        </div>

        {extraControls}

        <div className="action-bar" style={{ margin: '12px 0 0', justifyContent: 'center' }}>
          {canAddBot && onAddBot && (
            <button type="button" className="btn btn-amber" onClick={onAddBot}>
              <Bot size={16} /> + Agregar Bot ({playersList.length}/{maxPlayers})
            </button>
          )}
          {isHost ? (
            <button
              type="button"
              className={`btn btn-emerald ${canStart ? 'pulse-btn' : ''}`}
              disabled={!canStart}
              style={{ opacity: canStart ? 1 : 0.48 }}
              onClick={onStartMatch}
            >
              <Swords size={16} />
              {canStart ? `Iniciar Partida (${playersList.length} jugadores)` : 'Esperando al menos 2 jugadores...'}
            </button>
          ) : (
            <span className="count-chip score-chip" style={{ padding: '10px 16px' }}>
              ⏳ Esperando a que el anfitrión inicie la partida...
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
