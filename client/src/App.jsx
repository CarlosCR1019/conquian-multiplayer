import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { io } from 'socket.io-client';
import {
  ArrowDownUp,
  BookOpen,
  Bot,
  Check,
  Copy,
  Layers,
  LogOut,
  Moon,
  Plus,
  RotateCcw,
  SkipForward,
  Sparkles,
  Sun,
  Swords,
  Volume2,
  VolumeX
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { playSfx, isMuted as getInitialMuted, toggleMute as toggleAudioMute } from './audio';
import { PlayingCard } from './components/PlayingCard';
import { Lobby } from './components/Lobby';
import {
  ConfirmModal,
  GameOverModal,
  RulesModal,
  ToastContainer
} from './components/GameModals';
import {
  canExtendMeld,
  getDifficultyMeta,
  isValidMeld,
  sortHand
} from './utils/gameHelpers';
import './index.css';

const isConquianSubpath = typeof window !== 'undefined' && window.location.pathname.startsWith('/conquian');
const SOCKET_URL = import.meta.env.PROD ? window.location.origin : 'http://localhost:3001';
const SOCKET_PATH = import.meta.env.PROD && isConquianSubpath ? '/conquian/socket.io' : '/socket.io';
const socket = io(SOCKET_URL, { path: SOCKET_PATH });

function App() {
  const [inLobby, setInLobby] = useState(true);
  const [room, setRoom] = useState(null);
  const [myId, setMyId] = useState(() => socket.id || '');
  const [playerName, setPlayerName] = useState(() => localStorage.getItem('conquian_username') || '');
  const [roomInput, setRoomInput] = useState('');
  const [difficulty, setDifficulty] = useState(() => localStorage.getItem('conquian_difficulty') || 'medium');
  const [gameMode, setGameMode] = useState(() => localStorage.getItem('conquian_gamemode') || 'classic');

  const [coins, setCoins] = useState(() => parseInt(localStorage.getItem('conquian_coins') || '500', 10));
  const [xp, setXp] = useState(() => parseInt(localStorage.getItem('conquian_xp') || '0', 10));
  const [stats, setStats] = useState(() => ({
    wins: parseInt(localStorage.getItem('conquian_wins') || '0', 10),
    losses: parseInt(localStorage.getItem('conquian_losses') || '0', 10),
    streak: parseInt(localStorage.getItem('conquian_streak') || '0', 10)
  }));
  const [theme, setTheme] = useState(() => localStorage.getItem('conquian_theme') || 'dark');
  const [muted, setMuted] = useState(() => getInitialMuted());

  const [selectedHandIds, setSelectedHandIds] = useState([]);
  const [selectedDiscard, setSelectedDiscard] = useState(false);
  const [sortMode, setSortMode] = useState('suit');
  const [dragOverZone, setDragOverZone] = useState(null);

  const [toasts, setToasts] = useState([]);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [confirmState, setConfirmState] = useState({ open: false });
  const [coinPopup, setCoinPopup] = useState(null);
  const [xpSnapshot, setXpSnapshot] = useState({ before: 0, after: 0 });
  const [copiedCode, setCopiedCode] = useState(false);

  const awardedGameIdRef = useRef(null);
  const xpRef = useRef(xp);
  const prevTurnRef = useRef(null);
  const prevActionIdRef = useRef(null);

  useEffect(() => {
    xpRef.current = xp;
  }, [xp]);

  useEffect(() => {
    localStorage.setItem('conquian_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('conquian_difficulty', difficulty);
  }, [difficulty]);

  useEffect(() => {
    localStorage.setItem('conquian_gamemode', gameMode);
  }, [gameMode]);

  useEffect(() => {
    localStorage.setItem('conquian_coins', String(coins));
  }, [coins]);

  useEffect(() => {
    localStorage.setItem('conquian_xp', String(xp));
  }, [xp]);

  useEffect(() => {
    localStorage.setItem('conquian_wins', String(stats.wins));
    localStorage.setItem('conquian_losses', String(stats.losses));
    localStorage.setItem('conquian_streak', String(stats.streak));
  }, [stats]);

  const addToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const triggerCoinPopup = useCallback((delta) => {
    setCoinPopup({ id: Date.now(), delta });
    setTimeout(() => setCoinPopup(null), 1600);
  }, []);

  useEffect(() => {
    const onConnect = () => {
      setMyId(socket.id);
    };

    const onActionError = ({ message }) => {
      if (message) {
        playSfx('error');
        addToast(message, 'warning');
      }
    };

    const onRoomUpdated = (updatedRoom) => {
      setRoom(updatedRoom);

      const activeId = socket.id;
      const myPlayer = updatedRoom.players?.[activeId];
      if (myPlayer?.hand) {
        const myIds = new Set(myPlayer.hand.map((c) => c.id));
        setSelectedHandIds((prev) => prev.filter((id) => myIds.has(id)));
      }
      if (updatedRoom.currentTurn !== activeId || updatedRoom.phase !== 'playing') {
        setSelectedDiscard(false);
      }

      // Play subtle cues for melds and turn changes
      if (updatedRoom.lastAction?.id && updatedRoom.lastAction.id !== prevActionIdRef.current) {
        prevActionIdRef.current = updatedRoom.lastAction.id;
        if (updatedRoom.lastAction.type === 'meld' && !updatedRoom.winner) {
          playSfx('meld');
        }
      }
      if (
        updatedRoom.phase === 'playing' &&
        !updatedRoom.winner &&
        updatedRoom.currentTurn === activeId &&
        prevTurnRef.current !== activeId
      ) {
        playSfx('turn');
      }
      prevTurnRef.current = updatedRoom.currentTurn;

      // End-of-game rewards (awarded strictly once per gameId)
      if (updatedRoom.winner && updatedRoom.gameId && updatedRoom.gameId !== awardedGameIdRef.current) {
        awardedGameIdRef.current = updatedRoom.gameId;
        const currentXp = xpRef.current;

        if (updatedRoom.winner === activeId) {
          const reward = updatedRoom.reward || 100;
          const xpGain = updatedRoom.xpWin || 70;
          setCoins((c) => c + reward);
          setXp((x) => x + xpGain);
          setStats((s) => ({
            wins: s.wins + 1,
            losses: s.losses,
            streak: s.streak + 1
          }));
          setXpSnapshot({ before: currentXp, after: currentXp + xpGain });
          triggerCoinPopup(`+${reward}`);
          playSfx('win');
        } else if (updatedRoom.winner === 'empate') {
          const refund = updatedRoom.stake || 50;
          const xpGain = updatedRoom.xpLoss || 20;
          setCoins((c) => c + refund);
          setXp((x) => x + xpGain);
          setXpSnapshot({ before: currentXp, after: currentXp + xpGain });
          triggerCoinPopup(`+${refund}`);
        } else {
          const xpGain = updatedRoom.xpLoss || 20;
          setXp((x) => x + xpGain);
          setStats((s) => ({
            wins: s.wins,
            losses: s.losses + 1,
            streak: 0
          }));
          setXpSnapshot({ before: currentXp, after: currentXp + xpGain });
          playSfx('lose');
        }
      }
    };

    if (socket.connected) setMyId(socket.id);
    socket.on('connect', onConnect);
    socket.on('roomUpdated', onRoomUpdated);
    socket.on('actionError', onActionError);

    return () => {
      socket.off('connect', onConnect);
      socket.off('roomUpdated', onRoomUpdated);
      socket.off('actionError', onActionError);
    };
  }, [addToast, triggerCoinPopup]);

  const handleSaveName = (name) => {
    setPlayerName(name);
    localStorage.setItem('conquian_username', name);
  };

  const handleToggleMute = () => {
    const nextMuted = toggleAudioMute();
    setMuted(nextMuted);
    if (!nextMuted) playSfx('select');
  };

  const createRoom = () => {
    if (!playerName) return addToast('Ingresa tu nombre primero.', 'warning');
    const roomId = Math.random().toString(36).substring(2, 6).toUpperCase();
    socket.emit('createRoom', { roomId, playerName, isBotMatch: false, gameMode }, (res) => {
      if (res?.success) {
        setRoom(res.room);
        setInLobby(false);
        addToast(`Sala ${roomId} creada. ¡Comparte el código!`, 'success');
      } else {
        addToast(res?.error || 'No se pudo crear la sala.', 'error');
      }
    });
  };

  const createBotMatch = () => {
    if (!playerName) return addToast('Ingresa tu nombre primero.', 'warning');
    const roomId = 'BOT-' + Math.random().toString(36).substring(2, 6).toUpperCase();
    socket.emit(
      'createRoom',
      { roomId, playerName, isBotMatch: true, difficulty, gameMode },
      (res) => {
        if (res?.success) {
          setRoom(res.room);
          setInLobby(false);
          const diffMeta = getDifficultyMeta(difficulty);
          addToast(`Mesa lista contra ${diffMeta.botName} (${diffMeta.label}).`, 'info');
        } else {
          addToast(res?.error || 'No se pudo iniciar la mesa vs IA.', 'error');
        }
      }
    );
  };

  const joinRoom = () => {
    if (!playerName) return addToast('Ingresa tu nombre primero.', 'warning');
    const cleanCode = roomInput.trim().toUpperCase();
    if (!cleanCode) return addToast('Ingresa el código de la sala.', 'warning');
    socket.emit('joinRoom', { roomId: cleanCode, playerName }, (res) => {
      if (res?.success) {
        setRoom(res.room);
        setInLobby(false);
        addToast(`Te uniste a la sala ${cleanCode}.`, 'success');
      } else {
        addToast(res?.error || 'No se pudo unir a la sala.', 'error');
      }
    });
  };

  const performLeaveRoom = () => {
    if (room) {
      socket.emit('leaveRoom', { roomId: room.id });
    }
    setRoom(null);
    setSelectedHandIds([]);
    setSelectedDiscard(false);
    setInLobby(true);
    setConfirmState({ open: false });
  };

  const leaveRoom = () => {
    const me = room?.players?.[myId];
    const isGameStarted = (me?.hand?.length > 0 || room?.table?.length > 0) && !room?.winner;
    if (isGameStarted) {
      setConfirmState({
        open: true,
        title: '¿Salir de la partida?',
        message: 'La partida está en curso. Si abandonas ahora perderás la apuesta actual.',
        confirmLabel: 'Sí, salir',
        danger: true,
        onConfirm: performLeaveRoom
      });
      return;
    }
    performLeaveRoom();
  };

  const executeDeal = () => {
    if (!room) return;
    const stake = room.stake || 50;
    let currentCoins = coins;

    if (currentCoins < stake) {
      currentCoins += 500;
      setCoins(currentCoins);
      playSfx('coin');
      addToast('¡Sin monedas suficientes! El banco te rescató con +500 🪙.', 'success');
    }

    setCoins(currentCoins - stake);
    triggerCoinPopup(`-${stake}`);
    setSelectedHandIds([]);
    setSelectedDiscard(false);
    playSfx('deal');
    socket.emit('dealCards', { roomId: room.id });
    setConfirmState({ open: false });
  };

  const dealCards = () => {
    if (!room) return;
    const me = room.players?.[myId];
    const isGameStarted = (me?.hand?.length > 0 || room?.table?.length > 0) && !room?.winner;
    if (isGameStarted) {
      setConfirmState({
        open: true,
        title: '¿Volver a repartir?',
        message: 'Se reiniciará la mano actual y se cobrará la apuesta de entrada.',
        confirmLabel: 'Repartir nueva mano',
        danger: false,
        onConfirm: executeDeal
      });
      return;
    }
    executeDeal();
  };

  const copyRoomCode = () => {
    if (!room?.id) return;
    navigator.clipboard?.writeText(room.id).then(() => {
      setCopiedCode(true);
      addToast(`Código ${room.id} copiado al portapapeles.`, 'success');
      setTimeout(() => setCopiedCode(false), 1800);
    }).catch(() => {
      addToast(`Código de sala: ${room.id}`, 'info');
    });
  };

  // Drag & Drop handlers
  const handleDragStart = (e, card, fromZone) => {
    e.dataTransfer.setData('card', JSON.stringify(card));
    e.dataTransfer.setData('fromZone', fromZone);
  };

  const handleDragOver = (e, zoneKey) => {
    e.preventDefault();
    e.stopPropagation();
    if (dragOverZone !== zoneKey) setDragOverZone(zoneKey);
  };

  const handleDragLeave = () => {
    setDragOverZone(null);
  };

  const handleDrop = (e, toZone) => {
    e.preventDefault();
    setDragOverZone(null);
    if (!room) return;

    try {
      if (room.phase !== 'playing') {
        playSfx('error');
        addToast('Espera a que termine el intercambio inicial.', 'warning');
        return;
      }
      const card = JSON.parse(e.dataTransfer.getData('card'));
      const fromZone = e.dataTransfer.getData('fromZone');
      if (!card || !fromZone) return;

      if ((fromZone === 'deck' || fromZone === 'discard') && toZone === 'hand') {
        playSfx('error');
        addToast('Regla de Conquián: las cartas robadas no van a tu mano.', 'warning');
        return;
      }

      socket.emit('moveCard', {
        roomId: room.id,
        cardId: card.id,
        fromZone,
        toZone
      });
      playSfx('play');
    } catch (err) {
      console.error('Error dropping card', err);
    }
  };

  // Derived table state
  const me = room?.players?.[myId];
  const opponentId = room ? Object.keys(room.players).find((id) => id !== myId) : null;
  const opponent = opponentId ? room.players[opponentId] : null;
  const isMyTurn = Boolean(room && room.phase === 'playing' && room.currentTurn === myId && !room.winner);

  const sortedHand = useMemo(() => {
    if (!me?.hand) return [];
    return sortHand(me.hand, sortMode);
  }, [me?.hand, sortMode]);

  const topDiscard = room?.discard?.length > 0 ? room.discard[room.discard.length - 1] : null;
  const selectedHandCards = sortedHand.filter((c) => selectedHandIds.includes(c.id));
  const combinedSelection = selectedDiscard && topDiscard
    ? [...selectedHandCards, topDiscard]
    : selectedHandCards;

  const meldCheck = isValidMeld(combinedSelection);
  const canSubmitMeld = Boolean(
    isMyTurn &&
    !room?.mustDiscard &&
    (room?.gameMode === 'sandbox' ? combinedSelection.length >= 1 : meldCheck.valid)
  );

  // Check if a single selected card can extend one of my melds on table
  const singleExtendCandidate = useMemo(() => {
    if (!room || !isMyTurn || room.mustDiscard) return null;
    if (selectedHandCards.length === 1 && !selectedDiscard) {
      return { card: selectedHandCards[0], fromZone: 'hand' };
    }
    if (selectedDiscard && selectedHandCards.length === 0 && topDiscard) {
      return { card: topDiscard, fromZone: 'discard' };
    }
    return null;
  }, [room, isMyTurn, selectedHandCards, selectedDiscard, topDiscard]);

  const matchingExtendIdx = useMemo(() => {
    if (!singleExtendCandidate || !room?.table) return -1;
    return room.table.findIndex((group) => {
      if (room.gameMode === 'classic' && group.ownerId !== myId) return false;
      if (room.gameMode === 'sandbox') return group.ownerId === myId;
      return canExtendMeld(group.cards, singleExtendCandidate.card).valid;
    });
  }, [singleExtendCandidate, room, myId]);

  const myTableCount = room?.table
    ? room.table.filter((g) => g.ownerId === myId).reduce((sum, g) => sum + g.cards.length, 0)
    : 0;
  const oppTableCount = room?.table && opponentId
    ? room.table.filter((g) => g.ownerId === opponentId).reduce((sum, g) => sum + g.cards.length, 0)
    : 0;

  // Quick click actions
  const handleDrawFromDeck = () => {
    if (!room || room.phase !== 'playing') {
      playSfx('error');
      return addToast('Reparte e intercambia antes de robar del mazo.', 'info');
    }
    if (!isMyTurn) {
      playSfx('error');
      return addToast('¡Espera tu turno!', 'warning');
    }
    if (room.mustDiscard) {
      playSfx('error');
      return addToast('Primero descarta 1 carta de tu mano.', 'warning');
    }
    if (room.hasDrawn) {
      playSfx('error');
      return addToast('Ya robaste una carta en este turno.', 'warning');
    }
    socket.emit('drawFromDeck', { roomId: room.id }, (res) => {
      if (res?.success) {
        playSfx('flip');
      } else if (res?.error) {
        playSfx('error');
        addToast(res.error, 'warning');
      }
    });
  };

  const handleSubmitMeld = () => {
    if (!room || !canSubmitMeld) return;
    socket.emit(
      'submitMeld',
      {
        roomId: room.id,
        cardIds: selectedHandCards.map((c) => c.id),
        includeTopDiscard: selectedDiscard
      },
      (res) => {
        if (res?.success) {
          setSelectedHandIds([]);
          setSelectedDiscard(false);
          playSfx('meld');
        } else if (res?.error) {
          playSfx('error');
          addToast(res.error, 'warning');
        }
      }
    );
  };

  const handleExtendMeld = (targetIdx) => {
    if (!room || !singleExtendCandidate) return;
    socket.emit(
      'extendMeld',
      {
        roomId: room.id,
        cardId: singleExtendCandidate.card.id,
        fromZone: singleExtendCandidate.fromZone,
        targetTableIdx: targetIdx
      },
      (res) => {
        if (res?.success) {
          setSelectedHandIds([]);
          setSelectedDiscard(false);
          playSfx('meld');
        } else if (res?.error) {
          playSfx('error');
          addToast(res.error, 'warning');
        }
      }
    );
  };

  const handleDiscardSelected = () => {
    if (!room || selectedHandCards.length !== 1) return;
    const card = selectedHandCards[0];
    if (room.gameMode === 'sandbox') {
      socket.emit('moveCard', {
        roomId: room.id,
        cardId: card.id,
        fromZone: 'hand',
        toZone: 'discard'
      });
      setSelectedHandIds([]);
      playSfx('play');
      return;
    }
    socket.emit('discardCard', { roomId: room.id, cardId: card.id }, (res) => {
      if (res?.success) {
        setSelectedHandIds([]);
        playSfx('play');
      } else if (res?.error) {
        playSfx('error');
        addToast(res.error, 'warning');
      }
    });
  };

  const handlePassTurn = () => {
    if (!room) return;
    socket.emit('passTurn', { roomId: room.id }, (res) => {
      if (res?.success) {
        setSelectedHandIds([]);
        setSelectedDiscard(false);
        playSfx('play');
      } else if (res?.error) {
        playSfx('error');
        addToast(res.error, 'warning');
      }
    });
  };

  const toggleHandCardSelection = (cardId) => {
    if (!room) return;
    if (room.phase === 'exchange') {
      if (!room.exchangeSelections?.[myId]) {
        playSfx('select');
        socket.emit('selectExchangeCard', { roomId: room.id, cardId });
      }
      return;
    }
    if (room.phase !== 'playing') return;

    playSfx('select');
    setSelectedHandIds((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
    );
  };

  const diffMeta = getDifficultyMeta(room?.difficulty || difficulty);

  return (
    <>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        danger={confirmState.danger}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState({ open: false })}
      />

      {(!playerName || inLobby || !room) ? (
        <Lobby
          playerName={playerName}
          onSaveName={handleSaveName}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          muted={muted}
          onToggleMute={handleToggleMute}
          coins={coins}
          stats={stats}
          xp={xp}
          difficulty={difficulty}
          onSelectDifficulty={setDifficulty}
          gameMode={gameMode}
          onSelectGameMode={setGameMode}
          roomInput={roomInput}
          onChangeRoomInput={setRoomInput}
          onCreateBotMatch={createBotMatch}
          onCreateRoom={createRoom}
          onJoinRoom={joinRoom}
          onOpenRules={() => setRulesOpen(true)}
        />
      ) : (
        <div className="app-container" data-theme={theme}>
          <div className="game-table">
            {/* TOP BAR */}
            <header className="top-bar glass" style={{ borderRadius: 0 }}>
              <div className="top-bar-left">
                <button className="btn btn-danger-soft" onClick={leaveRoom} title="Salir de la Sala">
                  <LogOut size={16} /> <span className="hide-xs">Salir</span>
                </button>

                <button className="room-code-pill" onClick={copyRoomCode} title="Copiar código de sala">
                  <span>Sala: <strong>{room.id}</strong></span>
                  {copiedCode ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
                </button>

                <span className="mode-badge">
                  {room.gameMode === 'classic' ? '👑 Clásico' : '🧪 Sandbox'}
                  {room.isBotMatch ? ` • ${diffMeta.label}` : ''}
                </span>

                <div className="coin-counter-wrap">
                  <div className="stat-pill coins-pill">
                    <span>🪙</span>
                    <strong>{coins}</strong>
                  </div>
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
                  <motion.span
                    key={room.currentTurn}
                    initial={{ scale: 0.9, opacity: 0.7 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className={`turn-pill ${isMyTurn ? 'my-turn' : 'opp-turn'}`}
                  >
                    {isMyTurn
                      ? (room.mustDiscard ? '⚠️ Descarta 1 carta' : '✅ TU TURNO')
                      : (room.aiThinking ? '🤖 IA pensando...' : '⏳ Turno rival')}
                  </motion.span>
                )}

                <button className="icon-btn" onClick={() => setRulesOpen(true)} title="Reglas del Conquián">
                  <BookOpen size={17} />
                </button>
                <button className="icon-btn" onClick={handleToggleMute} title={muted ? 'Activar Sonido' : 'Silenciar'}>
                  {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
                </button>
                <button
                  className="icon-btn"
                  onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                  title="Cambiar Tema"
                >
                  {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
                </button>

                <button
                  className="btn btn-gold"
                  onClick={dealCards}
                  disabled={Object.keys(room.players).length < 2 && !room.isBotMatch}
                  style={{
                    padding: '8px 14px',
                    fontSize: '0.88rem',
                    opacity: Object.keys(room.players).length < 2 && !room.isBotMatch ? 0.5 : 1,
                    cursor: Object.keys(room.players).length < 2 && !room.isBotMatch ? 'not-allowed' : 'pointer'
                  }}
                >
                  <Swords size={16} />
                  <span>{room.phase === 'lobby' ? `Repartir (🪙 ${room.stake || 50})` : 'Nueva Mano'}</span>
                </button>
              </div>
            </header>

            {/* ACTION BANNER */}
            <div className="action-banner-slot">
              <AnimatePresence mode="wait">
                {room.lastAction && (
                  <motion.div
                    key={room.lastAction.id}
                    initial={{ opacity: 0, y: -10, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.96 }}
                    transition={{ duration: 0.22 }}
                    className={`action-banner action-${room.lastAction.type || 'info'}`}
                  >
                    <Sparkles size={14} />
                    <span>{room.lastAction.text}</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* GAME OVER MODAL */}
            <AnimatePresence>
              {room.winner && (
                <GameOverModal
                  room={room}
                  myId={myId}
                  xpBefore={xpSnapshot.before}
                  xpAfter={xpSnapshot.after}
                  onPlayAgain={dealCards}
                  onBackToLobby={performLeaveRoom}
                />
              )}
            </AnimatePresence>

            {/* OPPONENT AREA */}
            <section className="opponent-area">
              <div className="opponent-header">
                <div className="opponent-badge">
                  {room.isBotMatch ? <Bot size={18} color="#fbbf24" /> : <span className="opp-dot" />}
                  <strong>{opponent ? opponent.name : 'Esperando oponente...'}</strong>
                  {opponent && (
                    <span className="count-chip">{opponent.hand?.length || 0} cartas</span>
                  )}
                  {opponent && (
                    <span className="count-chip score-chip">{oppTableCount}/9 en mesa</span>
                  )}
                </div>

                {room.aiThinking && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0.5, 1, 0.5] }}
                    transition={{ duration: 1.1, repeat: Infinity }}
                    className="thinking-badge"
                  >
                    Pensando jugada...
                  </motion.div>
                )}

                {opponent && (
                  <div className="opponent-fan">
                    {opponent.hand.map((card, i) => (
                      <PlayingCard
                        key={card.id || i}
                        card={card}
                        faceDown={!room.winner}
                        compact={true}
                        dealIndex={i}
                        style={{ marginLeft: i === 0 ? 0 : '-36px' }}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* OPPONENT MELDS */}
              {room.table.some((g) => g.ownerId !== myId) && (
                <div className="opponent-melds">
                  {room.table.map((group, idx) => {
                    if (group.ownerId === myId) return null;
                    return (
                      <div
                        key={`opp-meld-${idx}`}
                        className={`meld-group opp-meld ${dragOverZone === `table-${idx}` ? 'drop-active' : ''}`}
                        onDragOver={(e) => handleDragOver(e, `table-${idx}`)}
                        onDragLeave={handleDragLeave}
                        onDrop={(e) => handleDrop(e, `table-${idx}`)}
                      >
                        <span className="meld-tag">
                          {group.type === 'tercia' ? 'Tercia' : group.type === 'corrida' ? 'Corrida' : 'Grupo'}
                        </span>
                        <div className="meld-cards-row">
                          {group.cards.map((card) => (
                            <PlayingCard
                              key={card.id}
                              card={card}
                              compact={true}
                              onDragStart={(e) => handleDragStart(e, card, `table-${idx}`)}
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* CENTER TABLE: DECK, DISCARD & MY MELDS */}
            <main className="table-middle">
              <div className="deck-discard-panel glass">
                {/* DECK */}
                <div className="pile-column">
                  <div
                    className={`drop-zone pile-slot ${isMyTurn && !room.hasDrawn && !room.mustDiscard && room.deck.length > 0 ? 'pile-ready' : ''} ${dragOverZone === 'deck' ? 'drop-active' : ''}`}
                    onDragOver={(e) => handleDragOver(e, 'deck')}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => handleDrop(e, 'deck')}
                    onClick={handleDrawFromDeck}
                  >
                    {room.deck.length === 0 ? (
                      <span className="empty-pile-label">Mazo vacío</span>
                    ) : (
                      room.deck.slice(0, 6).map((card, i) => {
                        const isTop = i === 0;
                        return (
                          <PlayingCard
                            key={card.id}
                            card={card}
                            faceDown={true}
                            highlighted={isTop && isMyTurn && !room.hasDrawn && !room.mustDiscard}
                            style={{
                              position: 'absolute',
                              top: -i * 1.6,
                              left: -i * 1.4,
                              zIndex: 10 - i
                            }}
                            onDragStart={isTop ? (e) => handleDragStart(e, card, 'deck') : undefined}
                            onClick={isTop ? (e) => {
                              e.stopPropagation();
                              handleDrawFromDeck();
                            } : undefined}
                          />
                        );
                      })
                    )}
                  </div>
                  <span className="pile-caption">
                    Mazo ({room.deckCount ?? room.deck.length})
                  </span>
                </div>

                {/* DISCARD PILE */}
                <div className="pile-column">
                  <div
                    className={`drop-zone pile-slot ${selectedDiscard ? 'pile-selected' : ''} ${dragOverZone === 'discard' ? 'drop-active' : ''}`}
                    onDragOver={(e) => handleDragOver(e, 'discard')}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => handleDrop(e, 'discard')}
                  >
                    {room.discard.length === 0 ? (
                      <span className="empty-pile-label">Pozo vacío</span>
                    ) : (
                      <AnimatePresence>
                        {room.discard.slice(-3).map((card, i, arr) => {
                          const isTop = i === arr.length - 1;
                          return (
                            <PlayingCard
                              key={card.id}
                              card={card}
                              selected={isTop && selectedDiscard}
                              highlighted={isTop && isMyTurn && !room.mustDiscard}
                              style={{
                                position: 'absolute',
                                top: 0,
                                left: 0,
                                zIndex: i + 1
                              }}
                              onDragStart={isTop ? (e) => handleDragStart(e, card, 'discard') : undefined}
                              onClick={isTop ? () => {
                                if (!isMyTurn) {
                                  playSfx('error');
                                  return addToast('Espera tu turno para usar el pozo.', 'info');
                                }
                                if (room.mustDiscard) {
                                  playSfx('error');
                                  return addToast('Primero descarta 1 carta de tu mano.', 'warning');
                                }
                                playSfx('select');
                                setSelectedDiscard((prev) => !prev);
                              } : undefined}
                            />
                          );
                        })}
                      </AnimatePresence>
                    )}
                  </div>
                  <span className="pile-caption">
                    {selectedDiscard ? 'Pozo seleccionado ✓' : `Pozo (${room.discard.length})`}
                  </span>
                </div>
              </div>

              {/* PLAYER MELDS ZONE */}
              <div
                className={`melds-area glass ${dragOverZone === 'table-new' ? 'drop-active' : ''}`}
                onDragOver={(e) => handleDragOver(e, 'table-new')}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, 'table-new')}
              >
                <div className="melds-header">
                  <span>
                    <Layers size={15} /> Tus Juegos en Mesa
                  </span>
                  <span className="count-chip score-chip">
                    {myTableCount} / 9 cartas para ganar
                  </span>
                </div>

                {room.table.filter((g) => g.ownerId === myId).length === 0 ? (
                  <div className="empty-melds-hint">
                    {room.phase === 'lobby'
                      ? 'Pulsa "Repartir" en la barra superior para iniciar la partida.'
                      : 'Selecciona 3 o más cartas que formen Tercia o Corrida (puedes incluir la carta del Pozo) y pulsa "Bajar Juego".'}
                  </div>
                ) : (
                  <div className="melds-list">
                    {room.table.map((group, idx) => {
                      if (group.ownerId !== myId) return null;
                      const canExtendThis = singleExtendCandidate && (
                        room.gameMode === 'sandbox' ||
                        canExtendMeld(group.cards, singleExtendCandidate.card).valid
                      );
                      return (
                        <motion.div
                          layout
                          key={`my-meld-${idx}`}
                          className={`meld-group my-meld ${canExtendThis ? 'meld-extendable' : ''} ${dragOverZone === `table-${idx}` ? 'drop-active' : ''}`}
                          onDragOver={(e) => handleDragOver(e, `table-${idx}`)}
                          onDragLeave={handleDragLeave}
                          onDrop={(e) => handleDrop(e, `table-${idx}`)}
                        >
                          <div className="meld-top-row">
                            <span className="meld-tag">
                              {group.type === 'tercia' ? 'Tercia' : group.type === 'corrida' ? 'Corrida' : 'Grupo'}
                            </span>
                            {canExtendThis && (
                              <button
                                className="extend-mini-btn"
                                onClick={() => handleExtendMeld(idx)}
                                title="Añadir carta seleccionada a este juego"
                              >
                                <Plus size={13} /> Añadir
                              </button>
                            )}
                          </div>
                          <div className="meld-cards-row">
                            <AnimatePresence>
                              {group.cards.map((card) => (
                                <PlayingCard
                                  key={card.id}
                                  card={card}
                                  compact={true}
                                  onDragStart={(e) => handleDragStart(e, card, `table-${idx}`)}
                                />
                              ))}
                            </AnimatePresence>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </div>
            </main>

            {/* ACTION BAR */}
            {room.phase === 'playing' && !room.winner && (
              <div className="action-bar glass">
                <button
                  className="btn btn-emerald"
                  onClick={handleSubmitMeld}
                  disabled={!canSubmitMeld}
                  style={{ opacity: canSubmitMeld ? 1 : 0.45 }}
                >
                  <Layers size={16} />
                  {meldCheck.valid
                    ? `Bajar ${meldCheck.type === 'tercia' ? 'Tercia' : 'Corrida'}`
                    : 'Bajar Juego'}
                </button>

                {matchingExtendIdx !== -1 && (
                  <button className="btn btn-gold" onClick={() => handleExtendMeld(matchingExtendIdx)}>
                    <Plus size={16} /> Añadir a Mi Juego
                  </button>
                )}

                <button
                  className={`btn ${room.mustDiscard && selectedHandCards.length === 1 ? 'btn-gold pulse-btn' : 'btn-danger-soft'}`}
                  onClick={handleDiscardSelected}
                  disabled={!isMyTurn || selectedHandCards.length !== 1}
                  style={{ opacity: isMyTurn && selectedHandCards.length === 1 ? 1 : 0.45 }}
                >
                  Descartar al Pozo
                </button>

                <button
                  className="btn"
                  onClick={handleDrawFromDeck}
                  disabled={!isMyTurn || room.hasDrawn || room.mustDiscard || room.deck.length === 0}
                  style={{
                    opacity: isMyTurn && !room.hasDrawn && !room.mustDiscard && room.deck.length > 0 ? 1 : 0.45
                  }}
                >
                  Robar Mazo
                </button>

                <button
                  className="btn btn-amber"
                  onClick={handlePassTurn}
                  disabled={!isMyTurn || room.mustDiscard}
                  style={{ opacity: isMyTurn && !room.mustDiscard ? 1 : 0.45 }}
                >
                  <SkipForward size={16} /> Pasar Turno
                </button>

                {(selectedHandIds.length > 0 || selectedDiscard) && (
                  <button
                    className="btn btn-ghost"
                    onClick={() => {
                      setSelectedHandIds([]);
                      setSelectedDiscard(false);
                    }}
                  >
                    <RotateCcw size={15} /> Limpiar ({combinedSelection.length})
                  </button>
                )}
              </div>
            )}

            {/* PLAYER HAND */}
            <section
              className={`player-area glass ${dragOverZone === 'hand' ? 'drop-active' : ''}`}
              onDragOver={(e) => handleDragOver(e, 'hand')}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, 'hand')}
            >
              <div className="player-area-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <h3 style={{ margin: 0, fontSize: '1.05rem' }}>Tu Mano ({me?.name})</h3>
                  <span className="count-chip">{me?.hand?.length || 0} cartas</span>
                  {selectedHandIds.length > 0 && (
                    <span className="count-chip selected-chip">
                      {selectedHandIds.length} seleccionada{selectedHandIds.length > 1 ? 's' : ''}
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <button
                    className="sort-btn"
                    onClick={() => setSortMode((m) => (m === 'suit' ? 'value' : 'suit'))}
                    title="Cambiar orden de cartas"
                  >
                    <ArrowDownUp size={14} />
                    Orden: {sortMode === 'suit' ? 'Palo' : 'Valor'}
                  </button>
                </div>
              </div>

              {/* EXCHANGE PHASE OVERLAY */}
              {room.phase === 'exchange' && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="exchange-banner"
                >
                  {!room.exchangeSelections?.[myId] ? (
                    <span>🔄 <strong>Intercambio inicial:</strong> Toca 1 carta de tu mano para pasarla al rival</span>
                  ) : (
                    <span>⏳ Carta elegida. Esperando al oponente...</span>
                  )}
                </motion.div>
              )}

              <div className="hand-container">
                <AnimatePresence>
                  {sortedHand.map((card, i) => {
                    const isSelectedForExchange =
                      room.phase === 'exchange' && room.exchangeSelections?.[myId] === card.id;
                    const isSelected = selectedHandIds.includes(card.id) || isSelectedForExchange;
                    const mid = (sortedHand.length - 1) / 2;
                    const fanAngle = sortedHand.length > 1 ? (i - mid) * 1.6 : 0;

                    return (
                      <PlayingCard
                        key={card.id}
                        card={card}
                        selected={isSelected}
                        dealIndex={i}
                        fanAngle={fanAngle}
                        disabled={
                          room.phase === 'exchange' &&
                          Boolean(room.exchangeSelections?.[myId]) &&
                          !isSelectedForExchange
                        }
                        style={{
                          marginLeft: i === 0 ? '0px' : '-26px',
                          zIndex: isSelected ? 50 + i : i + 1
                        }}
                        onDragStart={(e) => {
                          if (room.phase === 'playing') handleDragStart(e, card, 'hand');
                          else e.preventDefault();
                        }}
                        onClick={() => toggleHandCardSelection(card.id)}
                      />
                    );
                  })}
                </AnimatePresence>
              </div>
            </section>
          </div>
        </div>
      )}
    </>
  );
}

export default App;
