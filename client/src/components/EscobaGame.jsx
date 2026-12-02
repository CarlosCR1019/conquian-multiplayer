import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Check,
  Copy,
  Lightbulb,
  LogOut,
  Moon,
  Palette,
  RotateCcw,
  Sparkles,
  Star,
  Sun,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { playSfx } from '../audio';
import { PlayingCard } from './PlayingCard';
import { OnlineRoomsPanel, OnlineWaitingRoom } from './OnlineRoomsPanel';
import { TableSocialBar } from './TableSocialBar';
import { VictoryConfetti } from './TableFx';
import {
  DIFFICULTIES,
  REACTION_EMOJIS,
  findEscobaCaptureHint,
  getDifficultyMeta,
  getEscobaValue
} from '../utils/gameHelpers';

export const EscobaGame = ({
  socket,
  myId,
  playerName,
  playerToken,
  room,
  setRoom,
  theme,
  onToggleTheme,
  muted,
  onToggleMute,
  coins,
  difficulty,
  onSelectDifficulty,
  roomInput,
  onChangeRoomInput,
  onOpenShop,
  onOpenGuide,
  onBackToHub,
  equippedBack = 'classic',
  equippedTable = 'emerald',
  addToast,
  reactions = [],
  meldStamp = null,
  coinPopup = null,
  onOpenConfirm,
  onLeaveRoom,
  xpSnapshot
}) => {
  const [selectedHandId, setSelectedHandId] = useState(null);
  const [selectedTableIds, setSelectedTableIds] = useState([]);
  const [botCount, setBotCount] = useState(1);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const selectedDiff = DIFFICULTIES.find(d => d.id === difficulty) || DIFFICULTIES[1];
  const scaledReward = Math.round(selectedDiff.reward * (1 + (botCount - 1) * 0.45));
  const diffMeta = getDifficultyMeta(room?.difficulty || difficulty);

  const effectiveMyId = useMemo(() => {
    if (!room) return myId;
    if (room.players?.[myId]) return myId;
    if (room.viewerId && room.players?.[room.viewerId]) return room.viewerId;
    return null;
  }, [room, myId]);

  const me = effectiveMyId ? room?.players?.[effectiveMyId] : null;
  const opponents = useMemo(
    () => (room ? Object.values(room.players).filter((p) => p.id !== effectiveMyId) : []),
    [room, effectiveMyId]
  );
  const isMyTurn = Boolean(room && effectiveMyId && room.phase === 'playing' && room.currentTurn === effectiveMyId && !room.winner);

  const selectedHandCard = useMemo(
    () => (me?.hand || []).find(c => c.id === selectedHandId) || null,
    [me?.hand, selectedHandId]
  );

  const selectedTableCards = useMemo(
    () => (room?.tableCards || []).filter(c => selectedTableIds.includes(c.id)),
    [room?.tableCards, selectedTableIds]
  );

  const captureSum = useMemo(() => {
    if (!selectedHandCard) return 0;
    return getEscobaValue(selectedHandCard) + selectedTableCards.reduce((s, c) => s + getEscobaValue(c), 0);
  }, [selectedHandCard, selectedTableCards]);

  const canCapture = Boolean(isMyTurn && selectedHandCard && selectedTableCards.length > 0 && captureSum === 15);
  const canDrop = Boolean(isMyTurn && selectedHandCard && selectedTableCards.length === 0);

  const createBotMatch = () => {
    const roomId = 'ESC-' + Math.random().toString(36).substring(2, 6).toUpperCase();
    socket.emit(
      'createEscobaRoom',
      { roomId, playerName, isBotMatch: true, botCount, difficulty, playerToken },
      (res) => {
        if (res?.success) {
          localStorage.setItem('conquian_active_room', JSON.stringify({ roomId, isBotMatch: true }));
          setRoom(res.room);
          const oppLabel = botCount === 1 ? selectedDiff.botName : `${botCount} Bots`;
          addToast?.(`Escoba lista contra ${oppLabel}.`, 'info');
        } else {
          addToast?.(res?.error || 'No se pudo crear la mesa de Escoba.', 'error');
        }
      }
    );
  };

  const createPvPRoom = ({ maxPlayers = 2, isPublic = true, turnTimerSec = 0, seriesMode = 'single' } = {}) => {
    const roomId = 'E' + Math.random().toString(36).substring(2, 5).toUpperCase();
    socket.emit(
      'createEscobaRoom',
      { roomId, playerName, isBotMatch: false, maxPlayers, isPublic, difficulty, turnTimerSec, seriesMode, playerToken },
      (res) => {
        if (res?.success) {
          localStorage.setItem('conquian_active_room', JSON.stringify({ roomId, isBotMatch: false }));
          setRoom(res.room);
          addToast?.(`Sala de Escoba ${roomId} (${maxPlayers}P) creada.`, 'success');
        } else {
          addToast?.(res?.error || 'No se pudo crear la sala.', 'error');
        }
      }
    );
  };

  const joinPvPRoom = (codeParam) => {
    const cleanCode = (typeof codeParam === 'string' ? codeParam : roomInput).trim().toUpperCase();
    if (!cleanCode) return addToast?.('Ingresa el código de la sala.', 'warning');
    socket.emit('joinRoom', { roomId: cleanCode, playerName, playerToken }, (res) => {
      if (res?.success) {
        localStorage.setItem('conquian_active_room', JSON.stringify({ roomId: cleanCode, isBotMatch: false }));
        setRoom(res.room);
        addToast?.(`Te uniste a la sala ${cleanCode}.`, 'success');
      } else {
        addToast?.(res?.error || 'No se pudo unir a la sala.', 'error');
      }
    });
  };

  const addBotToOnlineRoom = () => {
    if (!room) return;
    socket.emit('addBotToRoom', { roomId: room.id, difficulty }, (res) => {
      if (!res?.success && res?.error) {
        addToast?.(res.error, 'warning');
      }
    });
  };

  const executeDeal = () => {
    if (!room) return;
    setSelectedHandId(null);
    setSelectedTableIds([]);
    playSfx('deal');
    socket.emit('dealEscoba', { roomId: room.id });
  };

  const handleDeal = () => {
    if (!room) return;
    const inProgress = (me?.hand?.length > 0 || room.tableCards?.length > 0) && !room.winner;
    if (inProgress && onOpenConfirm) {
      onOpenConfirm({
        title: '¿Reiniciar mano de Escoba?',
        message: 'Se volverán a repartir las cartas y se cobrará la apuesta de entrada.',
        confirmLabel: 'Repartir nueva mano',
        onConfirm: executeDeal
      });
      return;
    }
    executeDeal();
  };

  const handlePlayMove = (tableIdsToUse) => {
    if (!room || !selectedHandCard) return;
    socket.emit(
      'playEscobaCard',
      {
        roomId: room.id,
        cardId: selectedHandCard.id,
        tableCardIds: tableIdsToUse
      },
      (res) => {
        if (res?.success) {
          setSelectedHandId(null);
          setSelectedTableIds([]);
          playSfx(tableIdsToUse.length > 0 ? 'meld' : 'play');
        } else if (res?.error) {
          playSfx('error');
          addToast?.(res.error, 'warning');
        }
      }
    );
  };

  const handleHint = () => {
    if (!room || !isMyTurn) return;
    const hint = findEscobaCaptureHint(me?.hand || [], room.tableCards || []);
    if (!hint) {
      playSfx('select');
      return addToast?.('No hay suma de 15 disponible; suelta una carta en la mesa.', 'info');
    }
    playSfx('select');
    setSelectedHandId(hint.handCardId);
    setSelectedTableIds(hint.tableCardIds);
    addToast?.(hint.isEscoba ? '🧹 ¡Pista: puedes barrer la mesa (ESCOBA)!' : '💡 Captura de 15 seleccionada.', 'success');
  };

  const copyRoomCode = () => {
    if (!room?.id) return;
    navigator.clipboard?.writeText(room.id).then(() => {
      setCopiedCode(true);
      addToast?.(`Código ${room.id} copiado.`, 'success');
      setTimeout(() => setCopiedCode(false), 1800);
    }).catch(() => {
      addToast?.(`Código: ${room.id}`, 'info');
    });
  };

  const EscobaRulesModal = (
    <AnimatePresence>
      {rulesOpen && (
        <motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setRulesOpen(false)}
        >
          <motion.div
            className="modal-card glass rules-modal"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.92 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="rules-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <BookOpen size={22} color="#fbbf24" />
                <h2 style={{ margin: 0 }}>Cómo Jugar Escoba del 15</h2>
              </div>
              <button className="ghost-icon-btn" onClick={() => setRulesOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="rules-grid">
              <div className="rule-card">
                <h4>1. Valor de las Cartas</h4>
                <p>Del <strong>1 al 7</strong> valen su número. Las figuras valen: <strong>Sota (10) = 8</strong>, <strong>Caballo (11) = 9</strong> y <strong>Rey (12) = 10</strong>.</p>
              </div>
              <div className="rule-card">
                <h4>2. Capturar Sumando 15</h4>
                <p>En tu turno eliges <strong>1 carta de tu mano</strong> y las cartas de la mesa que junto con ella sumen <strong>15</strong>. Si no puedes capturar, sueltas la carta en la mesa.</p>
              </div>
              <div className="rule-card">
                <h4>3. Hacer Escoba (🧹)</h4>
                <p>Si al capturar <strong>limpias todas las cartas de la mesa</strong>, logras una <strong>Escoba (+1 punto directo)</strong>.</p>
              </div>
              <div className="rule-card">
                <h4>4. Puntuación Final</h4>
                <ul>
                  <li><strong>+1 pt</strong> por cada Escoba</li>
                  <li><strong>+1 pt</strong> por tener el 7 de Oros</li>
                  <li><strong>+1 pt</strong> por mayoría de Sietes, de Oros y de Cartas</li>
                </ul>
              </div>
            </div>
            <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn btn-gold" onClick={() => setRulesOpen(false)}>¡Entendido!</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  // ESCOBA LOBBY
  if (!room) {
    return (
      <div className="app-container" data-theme={theme} data-table={equippedTable}>
        {EscobaRulesModal}
        <div className="lobby lobby-scrollable">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="lobby-dashboard glass"
          >
            <div className="lobby-header">
              <div style={{ textAlign: 'left' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <button className="btn btn-ghost" style={{ padding: '6px 12px' }} onClick={onBackToHub}>
                    <ArrowLeft size={16} /> Juegos
                  </button>
                  <h1 className="lobby-title" style={{ margin: 0, fontSize: '2rem' }}>🧹 Escoba del 15</h1>
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '6px' }}>
                  Captura grupos que sumen 15 puntos y barre el tapete
                </p>
              </div>

              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div className="stat-pill coins-pill"><span>🪙</span><strong>{coins}</strong></div>
            <button className="icon-btn" onClick={onOpenShop} title="Tienda"><Palette size={18} color="#fbbf24" /></button>
            <button className="icon-btn" onClick={() => (onOpenGuide ? onOpenGuide('escoba') : setRulesOpen(true))} title="Guía y Reglas"><BookOpen size={18} /></button>
                <button className="icon-btn" onClick={onToggleMute}>{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
                <button className="icon-btn" onClick={onToggleTheme}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
              </div>
            </div>

            <div className="section-block">
              <div className="section-label"><Bot size={15} /> Desafío vs Máquina</div>
              <div className="difficulty-grid">
                {DIFFICULTIES.map((diff) => {
                  const active = difficulty === diff.id;
                  return (
                    <motion.button
                      key={diff.id}
                      type="button"
                      whileHover={{ y: -3 }}
                      className={`diff-card ${active ? 'active' : ''}`}
                      onClick={() => onSelectDifficulty(diff.id)}
                      style={{ '--diff-color': diff.color }}
                    >
                      <div className="diff-card-header">
                        <span className="diff-title">{diff.avatar} {diff.label}</span>
                        <span className="diff-stars" style={{ color: diff.color }}>
                          {Array.from({ length: diff.stars }).map((_, idx) => (
                            <Star key={idx} size={13} fill={diff.color} />
                          ))}
                        </span>
                      </div>
                      <p className="diff-desc">{diff.description}</p>
                      <div className="diff-economy">
                        <span>Apuesta: <strong>🪙 {diff.stake}</strong></span>
                        <span style={{ color: '#10b981' }}>
                          Premio: <strong>🪙 {Math.round(diff.reward * (1 + (botCount - 1) * 0.45))}</strong>
                        </span>
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              <div className="bot-count-selector">
                <span className="bot-count-label">Jugadores en mesa:</span>
                <div className="bot-count-pills">
                  {[
                    { count: 1, label: '1 Bot (2P)' },
                    { count: 2, label: '2 Bots (3P)' },
                    { count: 3, label: '3 Bots (4P)' }
                  ].map((opt) => (
                    <button
                      key={opt.count}
                      type="button"
                      className={`bot-count-pill ${botCount === opt.count ? 'active' : ''}`}
                      onClick={() => setBotCount(opt.count)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                className="btn btn-emerald"
                style={{ width: '100%', justifyContent: 'center', marginTop: '12px', fontSize: '1.05rem' }}
                onClick={createBotMatch}
              >
                <Bot size={20} />
                {botCount === 1
                  ? `Jugar Escoba vs ${selectedDiff.botName} (${selectedDiff.label}) · 🪙 ${scaledReward}`
                  : `Jugar Escoba (${botCount + 1}P) vs ${botCount} Bots · 🪙 ${scaledReward}`}
              </button>
            </div>

            <div className="section-block">
              <OnlineRoomsPanel
                socket={socket}
                gameType="escoba"
                maxPlayersOptions={[2, 3, 4]}
                defaultMaxPlayers={2}
                onCreateOnlineRoom={createPvPRoom}
                onJoinOnlineRoom={joinPvPRoom}
                roomInput={roomInput}
                onChangeRoomInput={onChangeRoomInput}
                allowTurnTimer={true}
                allowSeries={true}
              />
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  if (room && !room.isBotMatch && !room.isSpectator && room.phase === 'lobby') {
    return (
      <div className="app-container" data-theme={theme} data-table={equippedTable}>
        <OnlineWaitingRoom
          room={room}
          myId={effectiveMyId}
          onCopyCode={copyRoomCode}
          copiedCode={copiedCode}
          onAddBot={addBotToOnlineRoom}
          onStartMatch={executeDeal}
          onLeaveRoom={onLeaveRoom}
          title="🧹 Sala Online de Escoba del 15"
        />
      </div>
    );
  }

  // ESCOBA GAME TABLE
  const isWinner = Boolean(effectiveMyId && room.winner === effectiveMyId);
  const isDraw = room.winner === 'empate';
  const breakdownRows = room.scoreBreakdown ? Object.values(room.scoreBreakdown) : [];

  return (
    <div className="app-container" data-theme={theme} data-table={equippedTable}>
      {EscobaRulesModal}
      <div className="game-table">
        {/* TOP BAR */}
        <header className="top-bar glass" style={{ borderRadius: 0 }}>
          <div className="top-bar-left">
            <button className="btn btn-danger-soft" onClick={onLeaveRoom}>
              <LogOut size={16} /> <span className="hide-xs">Salir</span>
            </button>
            <button className="room-code-pill" onClick={copyRoomCode}>
              <span>Sala: <strong>{room.id}</strong></span>
              {copiedCode ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
            </button>
            <span className="mode-badge">
              🧹 Escoba del 15{room.isBotMatch ? ` • ${diffMeta.label}${(room.botCount || 1) > 1 ? ` · ${room.botCount + 1}P` : ''}` : ''}
            </span>
            <div className="coin-counter-wrap">
              <div className="stat-pill coins-pill"><span>🪙</span><strong>{coins}</strong></div>
              <AnimatePresence>
                {coinPopup && (
                  <motion.span
                    key={coinPopup.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: -14 }}
                    exit={{ opacity: 0, y: -24 }}
                    className="coin-popup"
                  >
                    {coinPopup.delta} 🪙
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="top-bar-right">
            {room.phase === 'playing' && room.currentTurn && (
              <span className={`turn-pill ${isMyTurn ? 'my-turn' : 'opp-turn'}`}>
                {isMyTurn ? '✅ TU TURNO' : room.aiThinking ? '🤖 IA buscando 15...' : '⏳ Turno rival'}
              </span>
            )}
            <button className="icon-btn" onClick={onOpenShop} title="Tienda"><Palette size={17} color="#fbbf24" /></button>
            <button className="icon-btn" onClick={() => (onOpenGuide ? onOpenGuide('escoba') : setRulesOpen(true))} title="Guía y Reglas"><BookOpen size={17} /></button>
            <button className="icon-btn" onClick={onToggleMute}>{muted ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>
            <button className="icon-btn" onClick={onToggleTheme}>{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
            {room.phase === 'lobby' && effectiveMyId === room.hostId && Object.keys(room.players).length < (room.maxPlayers || 2) && (
              <button
                type="button"
                className="btn btn-amber"
                onClick={addBotToOnlineRoom}
                style={{ padding: '8px 12px', fontSize: '0.84rem' }}
              >
                <Bot size={15} /> + Agregar Bot ({Object.keys(room.players).length}/{room.maxPlayers || 2})
              </button>
            )}
            <button
              className="btn btn-gold"
              onClick={handleDeal}
              disabled={Object.keys(room.players).length < 2 && !room.isBotMatch}
              style={{ padding: '8px 14px', fontSize: '0.88rem' }}
            >
              <Swords size={16} />
              <span>{room.phase === 'lobby' ? `Repartir (🪙 ${room.stake || 50})` : 'Nueva Mano'}</span>
            </button>
          </div>
        </header>

        <TableSocialBar socket={socket} room={room} />

        {/* FLOATING FX */}
        <div className="floating-table-fx" aria-live="polite">
          <AnimatePresence>
            {reactions.map((r) => (
              <motion.div
                key={r.id}
                initial={{ opacity: 0, y: 20, scale: 0.7 }}
                animate={{ opacity: 1, y: -12, scale: 1 }}
                exit={{ opacity: 0, y: -42, scale: 0.8 }}
                className={`reaction-bubble ${r.isChat ? 'chat-bubble' : ''}`}
              >
                <span className="reaction-emoji">{r.isChat ? `💬 ${r.text}` : r.emoji}</span>
                <span className="reaction-sender">{r.senderName}</span>
              </motion.div>
            ))}
          </AnimatePresence>
          <AnimatePresence>
            {meldStamp && (
              <motion.div
                key={meldStamp.id}
                initial={{ opacity: 0, scale: 1.4, rotate: -4 }}
                animate={{ opacity: 1, scale: 1, rotate: -1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                className="meld-stamp-banner"
              >
                {meldStamp.text}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ACTION BANNER */}
        <div className="action-banner-slot">
          <AnimatePresence mode="wait">
            {room.lastAction && (
              <motion.div
                key={room.lastAction.id}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                className={`action-banner action-${room.lastAction.type || 'info'}`}
              >
                <Sparkles size={14} />
                <span>{room.lastAction.text}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ESCOBA GAMEOVER MODAL */}
        <AnimatePresence>
          {room.winner && (
            <motion.div
              className="modal-backdrop gameover-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <VictoryConfetti active={isWinner} />
              <motion.div
                className="modal-card glass gameover-card escoba-score-modal"
                initial={{ opacity: 0, scale: 0.88 }}
                animate={{ opacity: 1, scale: 1 }}
              >
                <div className="gameover-badge">
                  <Trophy size={40} color={isWinner ? '#fbbf24' : '#94a3b8'} />
                </div>
                <h1 style={{ fontSize: '2.4rem', margin: '8px 0 4px', color: isWinner ? '#10b981' : isDraw ? '#eab308' : '#ef4444' }}>
                  {isWinner ? '¡GANASTE!' : isDraw ? 'EMPATE' : 'DERROTA'}
                </h1>
                <p style={{ color: 'var(--text-muted)', marginBottom: '14px' }}>{room.winReason}</p>

                {breakdownRows.length > 0 && (
                  <div className="escoba-table-wrap">
                    <table className="escoba-score-table">
                      <thead>
                        <tr>
                          <th>Jugador</th>
                          <th>🧹</th>
                          <th>7🪙</th>
                          <th>7s</th>
                          <th>Oros</th>
                          <th>Cartas</th>
                          <th>Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {breakdownRows.map((row) => (
                          <tr key={row.id} className={row.id === effectiveMyId ? 'my-row' : ''}>
                            <td><strong>{row.name}</strong></td>
                            <td>{row.escobas}</td>
                            <td>{row.sieteDeOros}</td>
                            <td>{row.sietesCount} ({row.sietesPoint})</td>
                            <td>{row.orosCount} ({row.orosPoint})</td>
                            <td>{row.cardsCount} ({row.cardsPoint})</td>
                            <td><strong style={{ color: '#fbbf24' }}>{row.totalPoints}</strong></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="gameover-rewards" style={{ marginTop: '14px' }}>
                  <div className="reward-box">
                    <span className="reward-label">Monedas</span>
                    <strong style={{ color: isWinner ? '#fbbf24' : isDraw ? '#eab308' : '#f87171' }}>
                      🪙 {isWinner ? `+${room.reward}` : isDraw ? `+${room.stake}` : `-${room.stake}`}
                    </strong>
                  </div>
                  <div className="reward-box">
                    <span className="reward-label">XP ({xpSnapshot?.after ?? 0} total)</span>
                    <strong style={{ color: '#60a5fa' }}>✨ +{isWinner ? room.xpWin : room.xpLoss} XP</strong>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '18px' }}>
                  {!room.isSpectator && (
                    <button className="btn btn-gold" onClick={handleDeal}>Jugar de Nuevo</button>
                  )}
                  <button className="btn btn-ghost" onClick={onLeaveRoom}>Volver al Lobby</button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* OPPONENT AREA */}
        <section className="opponent-area">
          {opponents.length === 0 ? (
            <div className="opponent-header">
              <div className="opponent-badge">
                <span className="opp-dot" />
                <strong>Esperando oponente...</strong>
              </div>
            </div>
          ) : (
            <div className={`opponents-grid opponents-count-${opponents.length}`}>
              {opponents.map((opp) => {
                const isOppTurn = room.phase === 'playing' && !room.winner && room.currentTurn === opp.id;
                return (
                  <div key={opp.id} className={`opponent-card glass ${isOppTurn ? 'turn-active' : ''}`}>
                    <div className="opponent-card-top">
                      <div className="opponent-badge">
                        {opp.isBot ? <Bot size={16} color="#fbbf24" /> : <span className="opp-dot" />}
                        <strong>{opp.name}</strong>
                        <span className="count-chip">🧹 {opp.escobas || 0}</span>
                        <span className="count-chip score-chip">🃏 {opp.capturedCount || 0} capturadas</span>
                      </div>
                    </div>

                    <div className="opponent-fan">
                      {opp.hand.map((card, i) => (
                        <PlayingCard
                          key={card.id || i}
                          card={card}
                          faceDown={!room.winner}
                          cardBack={equippedBack}
                          compact={opponents.length === 1}
                          mini={opponents.length > 1}
                          dealIndex={i}
                          style={{ marginLeft: i === 0 ? 0 : opponents.length > 1 ? '-24px' : '-30px' }}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* CENTER ESCOBA TABLE */}
        <main className="table-middle">
          <div className="deck-discard-panel glass" style={{ minWidth: '150px' }}>
            <div className="pile-column">
              <div className="pile-slot">
                {room.deckCount === 0 ? (
                  <span className="empty-pile-label">Sin mazo</span>
                ) : (
                  <PlayingCard card={{ id: 'escoba-deck', hidden: true }} faceDown={true} cardBack={equippedBack} />
                )}
              </div>
              <span className="pile-caption">Mazo ({room.deckCount ?? 0})</span>
            </div>
          </div>

          <div className="melds-area glass">
            <div className="melds-header">
              <span>🃏 Cartas en Mesa ({(room.tableCards || []).length})</span>
              {selectedHandCard && (
                <span
                  className={`count-chip ${
                    captureSum === 15
                      ? 'selected-chip'
                      : captureSum > 15
                        ? 'danger-chip'
                        : 'score-chip'
                  }`}
                >
                  Suma actual: {captureSum} / 15 {captureSum === 15 ? '✓' : ''}
                </span>
              )}
            </div>

            {(room.tableCards || []).length === 0 ? (
              <div className="empty-melds-hint">
                {room.phase === 'lobby'
                  ? 'Pulsa "Repartir" en la barra superior para empezar.'
                  : '🧹 ¡Mesa limpia! Quien juegue ahora deberá soltar una carta en el paño.'}
              </div>
            ) : (
              <div className="escoba-table-cards">
                <AnimatePresence>
                  {(room.tableCards || []).map((card, idx) => {
                    const isSel = selectedTableIds.includes(card.id);
                    const escVal = getEscobaValue(card);
                    return (
                      <div key={card.id} className="escoba-card-wrap">
                        <PlayingCard
                          card={card}
                          selected={isSel}
                          dealIndex={idx}
                          onClick={() => {
                            if (!isMyTurn) return;
                            playSfx('select');
                            setSelectedTableIds((prev) =>
                              prev.includes(card.id) ? prev.filter(id => id !== card.id) : [...prev, card.id]
                            );
                          }}
                        />
                        {card.value >= 10 && (
                          <span className="escoba-val-pill">Vale {escVal}</span>
                        )}
                      </div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </div>
        </main>

        {/* ACTION BAR */}
        {room.phase === 'playing' && !room.winner && (
          <div className="action-bar sticky-action-bar glass">
            <button
              className={`btn btn-emerald ${canCapture ? 'pulse-btn' : ''}`}
              disabled={!canCapture}
              style={{ opacity: canCapture ? 1 : 0.45 }}
              onClick={() => handlePlayMove(selectedTableIds)}
            >
              🧹 Capturar (Suma 15)
            </button>

            <button
              className="btn btn-amber"
              disabled={!canDrop}
              style={{ opacity: canDrop ? 1 : 0.45 }}
              onClick={() => handlePlayMove([])}
            >
              Soltar Carta en Mesa
            </button>

            <button
              className="btn btn-ghost"
              disabled={!isMyTurn}
              style={{ opacity: isMyTurn ? 1 : 0.45 }}
              onClick={handleHint}
            >
              <Lightbulb size={15} color="#fbbf24" /> Ver Captura
            </button>

            {(selectedHandId || selectedTableIds.length > 0) && (
              <button
                className="btn btn-ghost"
                onClick={() => {
                  setSelectedHandId(null);
                  setSelectedTableIds([]);
                }}
              >
                <RotateCcw size={15} /> Limpiar
              </button>
            )}
          </div>
        )}

        {/* PLAYER HAND */}
        {room.isSpectator ? (
          <section className="player-area glass">
            <div className="player-area-header">
              <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--gold)' }}>👁️ Modo Espectador</h3>
              <span className="count-chip">Siguiendo la partida en vivo</span>
            </div>
          </section>
        ) : (
        <section className="player-area glass">
          <div className="player-area-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem' }}>Tu Mano ({me?.name})</h3>
              <span className="count-chip">🧹 {me?.escobas || 0} escobas</span>
              <span className="count-chip score-chip">🃏 {me?.capturedCount || 0} capturadas</span>
            </div>

            <div className="reaction-bar">
              {REACTION_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className="reaction-btn"
                  onClick={() => socket.emit('sendReaction', { roomId: room.id, emoji })}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <div className="hand-container">
            <AnimatePresence>
              {(me?.hand || []).map((card, i) => {
                const isSel = selectedHandId === card.id;
                const escVal = getEscobaValue(card);
                return (
                  <div key={card.id} className="escoba-card-wrap" style={{ marginLeft: i === 0 ? 0 : '-12px', zIndex: isSel ? 40 : i + 1 }}>
                    <PlayingCard
                      card={card}
                      selected={isSel}
                      dealIndex={i}
                      onClick={() => {
                        if (!isMyTurn) return;
                        playSfx('select');
                        setSelectedHandId((prev) => (prev === card.id ? null : card.id));
                      }}
                    />
                    {card.value >= 10 && <span className="escoba-val-pill">Vale {escVal}</span>}
                  </div>
                );
              })}
            </AnimatePresence>
          </div>
        </section>
        )}
      </div>
    </div>
  );
};
