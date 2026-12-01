import { useState, useEffect, useRef, useCallback, useMemo, lazy, Suspense } from 'react';
import { io } from 'socket.io-client';
import {
  ArrowDownUp,
  BookOpen,
  Bot,
  Check,
  Copy,
  Layers,
  Lightbulb,
  LogOut,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  SkipForward,
  Sparkles,
  Sun,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  Zap
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ensureMusicStarted, playSfx, isMuted as getInitialMuted, subscribeAudioState, toggleMute as toggleAudioMute } from './audio';
import { LoungeMusicDock } from './components/LoungeMusicDock';
import { PlayingCard } from './components/PlayingCard';
import { GameHub } from './components/GameHub';
import { Lobby } from './components/Lobby';
import { OnlineWaitingRoom } from './components/OnlineRoomsPanel';
import { GameGuideModal } from './components/GameGuideModal';
import { GAME_GUIDES } from './data/gameGuides';

const lazyNamed = (loader, exportName) =>
  lazy(() => loader().then((m) => ({ default: m[exportName] })));

const EscobaGame = lazyNamed(() => import('./components/EscobaGame'), 'EscobaGame');
const BriscaGame = lazyNamed(() => import('./components/BriscaGame'), 'BriscaGame');
const SieteYMedioGame = lazyNamed(() => import('./components/SieteYMedioGame'), 'SieteYMedioGame');
const BlackjackGame = lazyNamed(() => import('./components/BlackjackGame'), 'BlackjackGame');
const TexasHoldemGame = lazyNamed(() => import('./components/TexasHoldemGame'), 'TexasHoldemGame');
const VideoPokerGame = lazyNamed(() => import('./components/VideoPokerGame'), 'VideoPokerGame');
const SolitaireGame = lazyNamed(() => import('./components/SolitaireGame'), 'SolitaireGame');
const HiLoGame = lazyNamed(() => import('./components/HiLoGame'), 'HiLoGame');
const DominoGame = lazyNamed(() => import('./components/DominoGame'), 'DominoGame');
const LoteriaGame = lazyNamed(() => import('./components/LoteriaGame'), 'LoteriaGame');
const BurroCastigadoGame = lazyNamed(() => import('./components/BurroCastigadoGame'), 'BurroCastigadoGame');
const GuidesCenter = lazyNamed(() => import('./components/GuidesCenter'), 'GuidesCenter');
const ShopModal = lazyNamed(() => import('./components/ShopModal'), 'ShopModal');
import {
  ConfirmModal,
  GameOverModal,
  RulesModal,
  ToastContainer
} from './components/GameModals';
import {
  REACTION_EMOJIS,
  canDeclareConquian,
  canExtendMeld,
  findSuggestedMove,
  getDifficultyMeta,
  isValidMeld,
  sortHand
} from './utils/gameHelpers';
import {
  applyStakeDebit,
  shouldAwardOnlineMatch,
  shouldChargeOnlineMatch
} from './utils/bettingLedger';
import './index.css';

const isConquianSubpath = typeof window !== 'undefined' && window.location.pathname.startsWith('/conquian');
const SOCKET_URL = import.meta.env.PROD ? window.location.origin : 'http://localhost:3001';
const SOCKET_PATH = import.meta.env.PROD && isConquianSubpath ? '/conquian/socket.io' : '/socket.io';
const socket = io(SOCKET_URL, {
  path: SOCKET_PATH,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000
});

const getOrCreatePlayerToken = () => {
  let token = localStorage.getItem('conquian_token');
  if (!token) {
    token = (typeof crypto !== 'undefined' && crypto.randomUUID)
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem('conquian_token', token);
  }
  return token;
};

const getCardRotation = (cardId) => {
  if (!cardId) return 0;
  let hash = 0;
  for (let i = 0; i < cardId.length; i++) {
    hash = (hash * 31 + cardId.charCodeAt(i)) % 997;
  }
  return (hash % 9) - 4;
};

function App() {
  const initialGuiaParam = (() => {
    try {
      const p = new URLSearchParams(window.location.search).get('guia');
      return p && GAME_GUIDES[p] ? p : null;
    } catch {
      return null;
    }
  })();

  const [activeGame, setActiveGame] = useState(initialGuiaParam ? 'guides' : 'hub');
  const [guideFocusId, setGuideFocusId] = useState(initialGuiaParam || 'conquian');
  const [guideModalGameId, setGuideModalGameId] = useState(null);
  const [room, setRoom] = useState(null);
  const [myId, setMyId] = useState(() => socket.id || '');
  const [playerName, setPlayerName] = useState(() => localStorage.getItem('conquian_username') || '');
  const [playerToken] = useState(() => getOrCreatePlayerToken());
  const [roomInput, setRoomInput] = useState('');
  const [difficulty, setDifficulty] = useState(() => localStorage.getItem('conquian_difficulty') || 'medium');
  const [botCount, setBotCount] = useState(1);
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

  const [unlockedItems, setUnlockedItems] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('conquian_unlocked') || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  const [equippedBack, setEquippedBack] = useState(() => localStorage.getItem('conquian_back') || 'classic');
  const [equippedTable, setEquippedTable] = useState(() => localStorage.getItem('conquian_table') || 'emerald');

  const [selectedHandIds, setSelectedHandIds] = useState([]);
  const [selectedTableIds, setSelectedTableIds] = useState([]);
  const [selectedDiscard, setSelectedDiscard] = useState(false);
  const [sortMode, setSortMode] = useState('suit');
  const [dragOverZone, setDragOverZone] = useState(null);

  const [toasts, setToasts] = useState([]);
  const [reactions, setReactions] = useState([]);
  const [meldStamp, setMeldStamp] = useState(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [musicDockOpenRequest, setMusicDockOpenRequest] = useState(0);
  const [confirmState, setConfirmState] = useState({ open: false });
  const [coinPopup, setCoinPopup] = useState(null);
  const [xpSnapshot, setXpSnapshot] = useState({ before: 0, after: 0 });
  const [copiedCode, setCopiedCode] = useState(false);

  const chargedGameIdRef = useRef(localStorage.getItem('conquian_charged_game_id') || null);
  const awardedGameIdRef = useRef(localStorage.getItem('conquian_awarded_game_id') || null);
  const xpRef = useRef(xp);
  const coinsRef = useRef(coins);
  const prevTurnRef = useRef(null);
  const prevMustDecideOfferRef = useRef(false);
  const lastTurnCueAtRef = useRef(0);
  const prevActionIdRef = useRef(null);
  const roomRef = useRef(null);
  const activeGameRef = useRef(activeGame);
  const bootIdRef = useRef(null);
  const rejoinInFlightRef = useRef(false);
  const wasDisconnectedRef = useRef(false);

  useEffect(() => {
    xpRef.current = xp;
  }, [xp]);

  useEffect(() => {
    coinsRef.current = coins;
  }, [coins]);

  useEffect(() => {
    roomRef.current = room;
  }, [room]);

  useEffect(() => {
    activeGameRef.current = activeGame;
  }, [activeGame]);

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

  useEffect(() => {
    localStorage.setItem('conquian_unlocked', JSON.stringify(unlockedItems));
  }, [unlockedItems]);

  useEffect(() => {
    localStorage.setItem('conquian_back', equippedBack);
  }, [equippedBack]);

  useEffect(() => {
    localStorage.setItem('conquian_table', equippedTable);
  }, [equippedTable]);

  useEffect(() => {
    const unlockMusic = () => {
      ensureMusicStarted();
    };
    window.addEventListener('pointerdown', unlockMusic, { once: true, passive: true });
    window.addEventListener('keydown', unlockMusic, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockMusic);
      window.removeEventListener('keydown', unlockMusic);
    };
  }, []);

  useEffect(() => subscribeAudioState((next) => setMuted(next.muted)), []);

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

  const triggerMeldStamp = useCallback((text) => {
    const id = Date.now();
    setMeldStamp({ id, text });
    setTimeout(() => {
      setMeldStamp((curr) => (curr?.id === id ? null : curr));
    }, 1350);
  }, []);

  useEffect(() => {
    const attemptAutoRejoin = ({ silent = false } = {}) => {
      if (rejoinInFlightRef.current) return;
      try {
        const hadLiveRoom = Boolean(roomRef.current?.id);
        let targetRoomId = roomRef.current?.id || null;
        if (!targetRoomId) {
          const raw = localStorage.getItem('conquian_active_room');
          if (raw) {
            const saved = JSON.parse(raw);
            if (saved?.roomId) targetRoomId = saved.roomId;
          }
        }
        if (!targetRoomId) return;

        rejoinInFlightRef.current = true;
        socket.emit('rejoinRoom', { roomId: targetRoomId, playerToken }, (res) => {
          rejoinInFlightRef.current = false;
          if (res?.success && res.room) {
            setRoom(res.room);
            setMyId(res.room.viewerId || socket.id);
            setActiveGame(res.room.gameType || 'conquian');
            const shouldToast = !silent && (!hadLiveRoom || wasDisconnectedRef.current);
            wasDisconnectedRef.current = false;
            if (shouldToast) {
              addToast(`¡Reconectado a la sala ${targetRoomId}!`, 'success');
            }
          } else {
            wasDisconnectedRef.current = false;
            if (!roomRef.current || roomRef.current.id === targetRoomId) {
              localStorage.removeItem('conquian_active_room');
              setRoom(null);
              setSelectedHandIds([]);
              setSelectedTableIds([]);
              setSelectedDiscard(false);
              if (hadLiveRoom) {
                addToast('El servidor se reinició o la mesa expiró. Inicia una nueva partida.', 'warning');
              }
            }
          }
        });
      } catch {
        rejoinInFlightRef.current = false;
        wasDisconnectedRef.current = false;
        if (!roomRef.current) {
          localStorage.removeItem('conquian_active_room');
          setRoom(null);
        }
      }
    };

    const onConnect = () => {
      setMyId(socket.id);
      attemptAutoRejoin();
    };

    const onDisconnect = () => {
      wasDisconnectedRef.current = true;
    };

    const handleWakeSync = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (!socket.connected) {
        socket.connect();
        return;
      }
      if (roomRef.current?.id) {
        attemptAutoRejoin({ silent: true });
      }
    };

    const onServerInfo = ({ bootId }) => {
      if (!bootId) return;
      if (bootIdRef.current && bootIdRef.current !== bootId) {
        if (!roomRef.current && activeGameRef.current === 'hub') {
          window.location.reload();
          return;
        }
        addToast('Hay una nueva actualización disponible. Recarga la página al terminar tu partida.', 'info');
      }
      bootIdRef.current = bootId;
    };

    const onRoomExpired = ({ message }) => {
      localStorage.removeItem('conquian_active_room');
      setRoom(null);
      setSelectedHandIds([]);
      setSelectedTableIds([]);
      setSelectedDiscard(false);
      playSfx('error');
      addToast(message || 'La sala caducó o el servidor se actualizó. Inicia una nueva partida.', 'warning');
    };

    const onActionError = ({ message }) => {
      if (message) {
        playSfx('error');
        addToast(message, 'warning');
      }
    };

    const onReaction = (payload) => {
      if (!payload?.emoji) return;
      playSfx('select');
      setReactions((prev) => [...prev.slice(-5), payload]);
      setTimeout(() => {
        setReactions((prev) => prev.filter((r) => r.id !== payload.id));
      }, 2600);
    };

    const onRoomUpdated = (updatedRoom) => {
      const activeId = updatedRoom.viewerId && updatedRoom.players?.[updatedRoom.viewerId]
        ? updatedRoom.viewerId
        : socket.id;
      if (activeId) setMyId(activeId);
      setRoom(updatedRoom);

      if (updatedRoom.id && (!updatedRoom.winner || !updatedRoom.isBotMatch)) {
        localStorage.setItem(
          'conquian_active_room',
          JSON.stringify({ roomId: updatedRoom.id, isBotMatch: Boolean(updatedRoom.isBotMatch) })
        );
      } else if (updatedRoom.winner && updatedRoom.isBotMatch) {
        localStorage.removeItem('conquian_active_room');
      }

      const myPlayer = updatedRoom.players?.[activeId];
      if (myPlayer?.hand) {
        const myIds = new Set(myPlayer.hand.map((c) => c.id));
        setSelectedHandIds((prev) => prev.filter((id) => myIds.has(id)));
      }
      if (updatedRoom.table) {
        const myTableIds = new Set(
          updatedRoom.table.filter((g) => g.ownerId === activeId).flatMap((g) => g.cards.map((c) => c.id))
        );
        setSelectedTableIds((prev) => prev.filter((id) => myTableIds.has(id)));
      }
      if (
        updatedRoom.currentTurn !== activeId ||
        updatedRoom.phase !== 'playing' ||
        (updatedRoom.gameMode === 'classic' && !updatedRoom.discardOpen)
      ) {
        setSelectedDiscard(false);
      }

      if (updatedRoom.lastAction?.id && updatedRoom.lastAction.id !== prevActionIdRef.current) {
        prevActionIdRef.current = updatedRoom.lastAction.id;
        if (updatedRoom.lastAction.type === 'meld' && !updatedRoom.winner) {
          playSfx('meld');
          triggerMeldStamp(updatedRoom.lastAction.text);
        } else if (updatedRoom.lastAction.type === 'escoba' && !updatedRoom.winner) {
          playSfx('conquian');
          triggerMeldStamp('🧹 ¡ESCOBA!');
        } else if (updatedRoom.lastAction.type === 'conquian') {
          playSfx('conquian');
          triggerMeldStamp('🏆 ¡CONQUIÁN!');
        }
      }

      if (
        updatedRoom.phase === 'playing' &&
        !updatedRoom.winner &&
        updatedRoom.currentTurn === activeId &&
        prevTurnRef.current !== activeId
      ) {
        playSfx('turn');
        lastTurnCueAtRef.current = Date.now();
      }
      prevTurnRef.current = updatedRoom.currentTurn;

      if (shouldChargeOnlineMatch(updatedRoom, chargedGameIdRef.current)) {
        const gId = String(updatedRoom.gameId);
        chargedGameIdRef.current = gId;
        localStorage.setItem('conquian_charged_game_id', gId);

        const stake = updatedRoom.stake || 50;
        const rescueCheck = applyStakeDebit(coinsRef.current, stake);
        setCoins((prev) => applyStakeDebit(prev, stake).nextBalance);
        if (rescueCheck.needsRescue) {
          playSfx('coin');
          addToast('¡Sin monedas suficientes! El banco te rescató con +500 🪙.', 'success');
        }
        triggerCoinPopup(`-${stake}`);
      }

      if (shouldAwardOnlineMatch(updatedRoom, awardedGameIdRef.current)) {
        const gId = String(updatedRoom.gameId);
        awardedGameIdRef.current = gId;
        localStorage.setItem('conquian_awarded_game_id', gId);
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

    if (socket.connected) {
      setMyId(socket.id);
      attemptAutoRejoin();
    }
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('serverInfo', onServerInfo);
    socket.on('roomExpired', onRoomExpired);
    socket.on('roomUpdated', onRoomUpdated);
    socket.on('actionError', onActionError);
    socket.on('reaction', onReaction);
    document.addEventListener('visibilitychange', handleWakeSync);
    window.addEventListener('online', handleWakeSync);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('serverInfo', onServerInfo);
      socket.off('roomExpired', onRoomExpired);
      socket.off('roomUpdated', onRoomUpdated);
      socket.off('actionError', onActionError);
      socket.off('reaction', onReaction);
      document.removeEventListener('visibilitychange', handleWakeSync);
      window.removeEventListener('online', handleWakeSync);
    };
  }, [addToast, playerToken, triggerCoinPopup, triggerMeldStamp]);

  const handleSaveName = (name) => {
    setPlayerName(name);
    localStorage.setItem('conquian_username', name);
  };

  const handleToggleMute = () => {
    const nextMuted = toggleAudioMute();
    setMuted(nextMuted);
    if (!nextMuted) playSfx('select');
  };

  const handleShopAction = (kind, item) => {
    const itemKey = `${kind}:${item.id}`;
    const alreadyOwned = item.price === 0 || unlockedItems.includes(itemKey);

    if (!alreadyOwned) {
      if (coins < item.price) {
        playSfx('error');
        return addToast('No tienes suficientes monedas para desbloquearlo.', 'warning');
      }
      setCoins((c) => c - item.price);
      setUnlockedItems((prev) => [...prev, itemKey]);
      playSfx('coin');
      addToast(`¡Desbloqueaste "${item.name}"!`, 'success');
    } else {
      playSfx('select');
    }

    if (kind === 'back') {
      setEquippedBack(item.id);
    } else if (kind === 'table') {
      setEquippedTable(item.id);
    }
  };

  const handleRecordGameResult = useCallback(({ won, draw, xpGain = 10 }) => {
    setXp((x) => x + xpGain);
    if (won) {
      setStats((s) => ({ wins: s.wins + 1, losses: s.losses, streak: s.streak + 1 }));
    } else if (!draw) {
      setStats((s) => ({ wins: s.wins, losses: s.losses + 1, streak: 0 }));
    }
  }, []);

  const createRoom = ({ maxPlayers = 2, isPublic = true } = {}) => {
    if (!playerName) return addToast('Ingresa tu nombre primero.', 'warning');
    const roomId = Math.random().toString(36).substring(2, 6).toUpperCase();
    socket.emit(
      'createRoom',
      { roomId, playerName, isBotMatch: false, maxPlayers, isPublic, gameMode, playerToken },
      (res) => {
        if (res?.success) {
          localStorage.setItem('conquian_active_room', JSON.stringify({ roomId, isBotMatch: false }));
          setRoom(res.room);
          setActiveGame('conquian');
          addToast(`Sala ${roomId} (${maxPlayers}P) creada. ¡Comparte el código!`, 'success');
        } else {
          addToast(res?.error || 'No se pudo crear la sala.', 'error');
        }
      }
    );
  };

  const createBotMatch = () => {
    if (!playerName) return addToast('Ingresa tu nombre primero.', 'warning');
    const roomId = 'BOT-' + Math.random().toString(36).substring(2, 6).toUpperCase();
    socket.emit(
      'createRoom',
      { roomId, playerName, isBotMatch: true, botCount, difficulty, gameMode, playerToken },
      (res) => {
        if (res?.success) {
          localStorage.setItem('conquian_active_room', JSON.stringify({ roomId, isBotMatch: true }));
          setRoom(res.room);
          setActiveGame('conquian');
          const diffMeta = getDifficultyMeta(difficulty);
          const oppLabel = botCount === 1 ? `${diffMeta.botName} (${diffMeta.label})` : `${botCount} Bots (${diffMeta.label})`;
          addToast(`Mesa lista contra ${oppLabel}.`, 'info');
        } else {
          addToast(res?.error || 'No se pudo iniciar la mesa vs IA.', 'error');
        }
      }
    );
  };

  const joinRoom = (codeParam) => {
    if (!playerName) return addToast('Ingresa tu nombre primero.', 'warning');
    const cleanCode = (typeof codeParam === 'string' ? codeParam : roomInput).trim().toUpperCase();
    if (!cleanCode) return addToast('Ingresa el código de la sala.', 'warning');
    socket.emit('joinRoom', { roomId: cleanCode, playerName, playerToken }, (res) => {
      if (res?.success) {
        localStorage.setItem('conquian_active_room', JSON.stringify({ roomId: cleanCode, isBotMatch: false }));
        setRoom(res.room);
        setActiveGame(res.room.gameType || 'conquian');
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
    localStorage.removeItem('conquian_active_room');
    setRoom(null);
    setSelectedHandIds([]);
    setSelectedTableIds([]);
    setSelectedDiscard(false);
    setConfirmState({ open: false });
  };

  const leaveRoom = () => {
    const myPlayer = effectiveMyId ? room?.players?.[effectiveMyId] : null;
    const isGameStarted = room?.phase !== 'lobby' && (myPlayer?.hand?.length > 0 || room?.table?.length > 0 || room?.tableCards?.length > 0) && !room?.winner;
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
    setSelectedHandIds([]);
    setSelectedTableIds([]);
    setSelectedDiscard(false);
    playSfx('deal');
    socket.emit('dealCards', { roomId: room.id });
    setConfirmState({ open: false });
  };

  const dealCards = () => {
    if (!room) return;
    const myPlayer = effectiveMyId ? room.players?.[effectiveMyId] : null;
    const isGameStarted = (myPlayer?.hand?.length > 0 || room?.table?.length > 0) && !room?.winner;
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

  const sortedHand = useMemo(() => {
    if (!me?.hand) return [];
    return sortHand(me.hand, sortMode);
  }, [me?.hand, sortMode]);

  const myTableGroups = useMemo(() => {
    if (!room?.table || !effectiveMyId) return [];
    return room.table
      .map((group, tableIdx) => ({ ...group, tableIdx }))
      .filter((g) => g.ownerId === effectiveMyId);
  }, [room?.table, effectiveMyId]);

  const myTableCardsList = useMemo(() => myTableGroups.flatMap((g) => g.cards), [myTableGroups]);
  const selectedTableCards = useMemo(
    () => myTableCardsList.filter((c) => selectedTableIds.includes(c.id)),
    [myTableCardsList, selectedTableIds]
  );

  const topDiscard = room?.discard?.length > 0 ? room.discard[room.discard.length - 1] : null;
  const isDiscardOpen = Boolean(topDiscard && (room?.gameMode === 'sandbox' || room?.discardOpen !== false));
  const usableTopDiscard = isDiscardOpen ? topDiscard : null;
  const canDrawDeck = Boolean(
    isMyTurn &&
    !room?.hasDrawn &&
    !room?.mustDiscard &&
    room?.deck?.length > 0 &&
    (room?.gameMode === 'sandbox' || room?.canDrawFromDeck !== false)
  );
  const mustDecideOnOffer = Boolean(
    isMyTurn &&
    room?.gameMode === 'classic' &&
    !room?.hasDrawn &&
    !room?.mustDiscard &&
    isDiscardOpen &&
    !canDrawDeck
  );
  useEffect(() => {
    if (mustDecideOnOffer && !prevMustDecideOfferRef.current) {
      if (Date.now() - lastTurnCueAtRef.current > 150) {
        playSfx('turn');
        lastTurnCueAtRef.current = Date.now();
      }
    }
    prevMustDecideOfferRef.current = mustDecideOnOffer;
  }, [mustDecideOnOffer]);
  const canPassTurn = Boolean(
    isMyTurn &&
    !room?.mustDiscard &&
    (room?.gameMode === 'sandbox' || room?.hasDrawn || isDiscardOpen || room?.deck?.length === 0)
  );
  const selectedHandCards = sortedHand.filter((c) => selectedHandIds.includes(c.id));
  const combinedSelection = [
    ...selectedTableCards,
    ...selectedHandCards,
    ...(selectedDiscard && usableTopDiscard ? [usableTopDiscard] : [])
  ];

  const meldCheck = isValidMeld(combinedSelection);
  const canSubmitMeld = Boolean(
    isMyTurn &&
    !room?.mustDiscard &&
    (room?.gameMode === 'sandbox' ? combinedSelection.length >= 1 : meldCheck.valid)
  );

  const conquianCheck = useMemo(() => {
    if (!room || !isMyTurn || room.gameMode !== 'classic') {
      return { valid: false, useTopDiscard: false, melds: null };
    }
    return canDeclareConquian(
      myTableCardsList,
      me?.hand || [],
      !room.mustDiscard ? usableTopDiscard : null
    );
  }, [room, isMyTurn, myTableCardsList, me?.hand, usableTopDiscard]);

  const singleExtendCandidate = useMemo(() => {
    if (!room || !isMyTurn || selectedTableCards.length > 0) return null;
    if (room.mustDiscard) {
      if (selectedHandCards.length === 1 && !selectedDiscard) {
        return { card: selectedHandCards[0], fromZone: 'hand' };
      }
      return null;
    }
    if (selectedHandCards.length === 1 && !selectedDiscard) {
      return { card: selectedHandCards[0], fromZone: 'hand' };
    }
    if (selectedDiscard && selectedHandCards.length === 0 && usableTopDiscard) {
      return { card: usableTopDiscard, fromZone: 'discard' };
    }
    return null;
  }, [room, isMyTurn, selectedHandCards, selectedDiscard, selectedTableCards.length, usableTopDiscard]);

  const canTargetGroupWithCandidate = useCallback((group, candidate) => {
    if (!candidate || !room || !effectiveMyId) return false;
    const isOwn = group.ownerId === effectiveMyId;
    if (room.gameMode === 'classic') {
      if (room.mustDiscard) {
        if (isOwn || candidate.fromZone !== 'hand') return false;
      } else if (!isOwn && candidate.fromZone !== 'discard') {
        return false;
      }
      return canExtendMeld(group.cards, candidate.card).valid;
    }
    return !room.mustDiscard || !isOwn;
  }, [room, effectiveMyId]);

  const matchingOwnExtendIdx = useMemo(() => {
    if (!singleExtendCandidate || !room?.table || !effectiveMyId) return -1;
    return room.table.findIndex(
      (group) => group.ownerId === effectiveMyId && canTargetGroupWithCandidate(group, singleExtendCandidate)
    );
  }, [singleExtendCandidate, room?.table, effectiveMyId, canTargetGroupWithCandidate]);

  const oppForceCandidate = useMemo(() => {
    if (singleExtendCandidate) return singleExtendCandidate;
    if (
      room &&
      isMyTurn &&
      !room.mustDiscard &&
      selectedHandCards.length === 0 &&
      selectedTableCards.length === 0 &&
      usableTopDiscard
    ) {
      return { card: usableTopDiscard, fromZone: 'discard' };
    }
    return null;
  }, [singleExtendCandidate, room, isMyTurn, selectedHandCards.length, selectedTableCards.length, usableTopDiscard]);

  const matchingOppForce = useMemo(() => {
    if (!oppForceCandidate || !room?.table || !effectiveMyId) return null;
    const idx = room.table.findIndex(
      (group) => group.ownerId !== effectiveMyId && canTargetGroupWithCandidate(group, oppForceCandidate)
    );
    if (idx === -1) return null;
    const group = room.table[idx];
    return {
      idx,
      ownerName: room.players?.[group.ownerId]?.name || 'Rival'
    };
  }, [oppForceCandidate, room?.table, room?.players, effectiveMyId, canTargetGroupWithCandidate]);

  const myTableCount = myTableCardsList.length;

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
    if (!canDrawDeck) {
      playSfx('error');
      return addToast('Hay una carta activa en el Pozo: juégala, fuérzala o pulsa "Pasar Carta".', 'warning');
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

  const handleDeclareConquian = () => {
    if (!room || !conquianCheck.valid) return;
    socket.emit('declareConquian', { roomId: room.id }, (res) => {
      if (res?.success) {
        setSelectedHandIds([]);
        setSelectedTableIds([]);
        setSelectedDiscard(false);
        playSfx('conquian');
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
        tableCardIds: selectedTableCards.map((c) => c.id),
        includeTopDiscard: selectedDiscard
      },
      (res) => {
        if (res?.success) {
          setSelectedHandIds([]);
          setSelectedTableIds([]);
          setSelectedDiscard(false);
          playSfx('meld');
        } else if (res?.error) {
          playSfx('error');
          addToast(res.error, 'warning');
        }
      }
    );
  };

  const handleExtendMeld = (targetIdx, candidateOverride = null) => {
    const candidate = candidateOverride || singleExtendCandidate;
    if (!room || !candidate) return;
    socket.emit(
      'extendMeld',
      {
        roomId: room.id,
        cardId: candidate.card.id,
        fromZone: candidate.fromZone,
        targetTableIdx: targetIdx
      },
      (res) => {
        if (res?.success) {
          setSelectedHandIds([]);
          setSelectedTableIds([]);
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
        setSelectedTableIds([]);
        setSelectedDiscard(false);
        playSfx('play');
      } else if (res?.error) {
        playSfx('error');
        addToast(res.error, 'warning');
      }
    });
  };

  const handleHint = () => {
    if (!room || !isMyTurn || room.mustDiscard) return;
    const suggestion = findSuggestedMove(
      myTableCardsList,
      me?.hand || [],
      usableTopDiscard,
      myTableGroups
    );
    if (!suggestion) {
      playSfx('select');
      return addToast('No hay juego listo aún — roba del mazo o pasa turno.', 'info');
    }
    playSfx('select');
    if (suggestion.handCardIds) {
      setSelectedHandIds(suggestion.handCardIds);
    }
    setSelectedTableIds([]);
    setSelectedDiscard(Boolean(suggestion.includeTopDiscard));
    addToast(suggestion.label, 'success');
  };

  const handleSendReaction = (emoji) => {
    if (!room) return;
    socket.emit('sendReaction', { roomId: room.id, emoji });
  };

  const toggleHandCardSelection = (cardId) => {
    if (!room) return;
    if (room.phase === 'exchange') {
      if (effectiveMyId && !room.exchangeSelections?.[effectiveMyId]) {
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

  const toggleTableCardSelection = (cardId) => {
    if (!room || room.phase !== 'playing' || !isMyTurn) return;
    playSfx('select');
    setSelectedTableIds((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
    );
  };

  const diffMeta = getDifficultyMeta(room?.difficulty || difficulty);

  return (
    <>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <GameGuideModal
        gameId={guideModalGameId}
        open={Boolean(guideModalGameId)}
        onClose={() => setGuideModalGameId(null)}
        onOpenFullGuide={(id) => {
          setGuideFocusId(id);
          setActiveGame('guides');
        }}
      />
      {shopOpen && (
        <Suspense fallback={null}>
          <ShopModal
            open={shopOpen}
            onClose={() => setShopOpen(false)}
            coins={coins}
            unlockedItems={unlockedItems}
            equippedBack={equippedBack}
            equippedTable={equippedTable}
            onPurchaseOrEquip={handleShopAction}
          />
        </Suspense>
      )}
      <ConfirmModal
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        danger={confirmState.danger}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState({ open: false })}
      />

      <Suspense
        fallback={(
          <div className="app-container" data-theme={theme}>
            <div className="glass" style={{ margin: 'auto', padding: '18px 26px', borderRadius: '14px' }}>
              Cargando mesa...
            </div>
          </div>
        )}
      >
      {(activeGame === 'guides' && !room) ? (
        <GuidesCenter
          initialGameId={guideFocusId}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onBackToHub={() => setActiveGame('hub')}
          onPlayGame={(id) => {
            playSfx('select');
            setActiveGame(id);
          }}
        />
      ) : (!playerName || (activeGame === 'hub' && !room)) ? (
        <GameHub
          socket={socket}
          playerName={playerName}
          onSaveName={handleSaveName}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          muted={muted}
          onToggleMute={handleToggleMute}
          coins={coins}
          stats={stats}
          xp={xp}
          roomInput={roomInput}
          onChangeRoomInput={setRoomInput}
          onJoinOnlineRoom={joinRoom}
          onSelectGame={(gameId) => {
            playSfx('select');
            setActiveGame(gameId);
          }}
          onOpenGuide={(id) => setGuideModalGameId(id)}
          onOpenGuidesCenter={(id) => {
            setGuideFocusId(id || 'conquian');
            setActiveGame('guides');
          }}
          onOpenShop={() => setShopOpen(true)}
          onOpenMusic={() => {
            ensureMusicStarted();
            setMusicDockOpenRequest((n) => n + 1);
          }}
          equippedTable={equippedTable}
        />
      ) : (room?.gameType === 'escoba' || (activeGame === 'escoba' && !room)) ? (
        <EscobaGame
          socket={socket}
          myId={effectiveMyId}
          playerName={playerName}
          playerToken={playerToken}
          room={room}
          setRoom={setRoom}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          muted={muted}
          onToggleMute={handleToggleMute}
          coins={coins}
          onChangeCoins={setCoins}
          difficulty={difficulty}
          onSelectDifficulty={setDifficulty}
          roomInput={roomInput}
          onChangeRoomInput={setRoomInput}
          onOpenShop={() => setShopOpen(true)}
          onOpenGuide={(id) => setGuideModalGameId(id)}
          onBackToHub={() => setActiveGame('hub')}
          equippedBack={equippedBack}
          equippedTable={equippedTable}
          addToast={addToast}
          reactions={reactions}
          meldStamp={meldStamp}
          coinPopup={coinPopup}
          onTriggerCoinPopup={triggerCoinPopup}
          onOpenConfirm={(cfg) => setConfirmState({ open: true, ...cfg, onConfirm: () => { cfg.onConfirm?.(); setConfirmState({ open: false }); } })}
          onLeaveRoom={leaveRoom}
          xpSnapshot={xpSnapshot}
        />
      ) : (room?.gameType === 'brisca' || (activeGame === 'brisca' && !room)) ? (
        <BriscaGame
          socket={socket}
          myId={effectiveMyId}
          playerName={playerName}
          playerToken={playerToken}
          onlineRoom={room?.gameType === 'brisca' ? room : null}
          setRoom={setRoom}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          muted={muted}
          onToggleMute={handleToggleMute}
          coins={coins}
          onChangeCoins={setCoins}
          onRecordGameResult={handleRecordGameResult}
          difficulty={difficulty}
          onSelectDifficulty={setDifficulty}
          roomInput={roomInput}
          onChangeRoomInput={setRoomInput}
          onOpenShop={() => setShopOpen(true)}
          onOpenGuide={(id) => setGuideModalGameId(id)}
          onBackToHub={() => setActiveGame('hub')}
          onLeaveRoom={leaveRoom}
          equippedBack={equippedBack}
          equippedTable={equippedTable}
          addToast={addToast}
        />
      ) : (activeGame === 'siete' && !room) ? (
        <SieteYMedioGame
          playerName={playerName}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          muted={muted}
          onToggleMute={handleToggleMute}
          coins={coins}
          onChangeCoins={setCoins}
          onRecordGameResult={handleRecordGameResult}
          onOpenShop={() => setShopOpen(true)}
          onOpenGuide={(id) => setGuideModalGameId(id)}
          onBackToHub={() => setActiveGame('hub')}
          equippedBack={equippedBack}
          equippedTable={equippedTable}
          addToast={addToast}
        />
      ) : (activeGame === 'burro' && !room) ? (
        <BurroCastigadoGame
          playerName={playerName}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenShop={() => setShopOpen(true)}
          onOpenGuide={(id) => setGuideModalGameId(id)}
          onBackToHub={() => setActiveGame('hub')}
          equippedBack={equippedBack}
          equippedTable={equippedTable}
          addToast={addToast}
        />
      ) : (activeGame === 'blackjack' && !room) ? (
        <BlackjackGame
          playerName={playerName}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          muted={muted}
          onToggleMute={handleToggleMute}
          coins={coins}
          onChangeCoins={setCoins}
          onRecordGameResult={handleRecordGameResult}
          onOpenShop={() => setShopOpen(true)}
          onOpenGuide={(id) => setGuideModalGameId(id)}
          onBackToHub={() => setActiveGame('hub')}
          equippedBack={equippedBack}
          equippedTable={equippedTable}
          addToast={addToast}
        />
      ) : (room?.gameType === 'poker' || (activeGame === 'poker' && !room)) ? (
        <TexasHoldemGame
          socket={socket}
          myId={effectiveMyId}
          playerName={playerName}
          playerToken={playerToken}
          onlineRoom={room?.gameType === 'poker' ? room : null}
          setRoom={setRoom}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          muted={muted}
          onToggleMute={handleToggleMute}
          coins={coins}
          onChangeCoins={setCoins}
          onRecordGameResult={handleRecordGameResult}
          difficulty={difficulty}
          onSelectDifficulty={setDifficulty}
          roomInput={roomInput}
          onChangeRoomInput={setRoomInput}
          onOpenShop={() => setShopOpen(true)}
          onOpenGuide={(id) => setGuideModalGameId(id)}
          onBackToHub={() => setActiveGame('hub')}
          onLeaveRoom={leaveRoom}
          equippedBack={equippedBack}
          equippedTable={equippedTable}
          addToast={addToast}
        />
      ) : (activeGame === 'videopoker' && !room) ? (
        <VideoPokerGame
          playerName={playerName}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          muted={muted}
          onToggleMute={handleToggleMute}
          coins={coins}
          onChangeCoins={setCoins}
          onRecordGameResult={handleRecordGameResult}
          onOpenShop={() => setShopOpen(true)}
          onOpenGuide={(id) => setGuideModalGameId(id)}
          onBackToHub={() => setActiveGame('hub')}
          equippedBack={equippedBack}
          equippedTable={equippedTable}
          addToast={addToast}
        />
      ) : (activeGame === 'solitaire' && !room) ? (
        <SolitaireGame
          playerName={playerName}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          muted={muted}
          onToggleMute={handleToggleMute}
          coins={coins}
          onChangeCoins={setCoins}
          onRecordGameResult={handleRecordGameResult}
          onOpenShop={() => setShopOpen(true)}
          onOpenGuide={(id) => setGuideModalGameId(id)}
          onBackToHub={() => setActiveGame('hub')}
          equippedBack={equippedBack}
          equippedTable={equippedTable}
          addToast={addToast}
        />
      ) : (activeGame === 'hilo' && !room) ? (
        <HiLoGame
          playerName={playerName}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          muted={muted}
          onToggleMute={handleToggleMute}
          coins={coins}
          onChangeCoins={setCoins}
          onRecordGameResult={handleRecordGameResult}
          onOpenShop={() => setShopOpen(true)}
          onOpenGuide={(id) => setGuideModalGameId(id)}
          onBackToHub={() => setActiveGame('hub')}
          equippedBack={equippedBack}
          equippedTable={equippedTable}
          addToast={addToast}
        />
      ) : (room?.gameType === 'domino' || (activeGame === 'domino' && !room)) ? (
        <DominoGame
          socket={socket}
          myId={effectiveMyId}
          playerName={playerName}
          playerToken={playerToken}
          onlineRoom={room?.gameType === 'domino' ? room : null}
          setRoom={setRoom}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          muted={muted}
          onToggleMute={handleToggleMute}
          coins={coins}
          onChangeCoins={setCoins}
          onRecordGameResult={handleRecordGameResult}
          difficulty={difficulty}
          onSelectDifficulty={setDifficulty}
          roomInput={roomInput}
          onChangeRoomInput={setRoomInput}
          onOpenShop={() => setShopOpen(true)}
          onOpenGuide={(id) => setGuideModalGameId(id)}
          onBackToHub={() => setActiveGame('hub')}
          onLeaveRoom={leaveRoom}
          equippedTable={equippedTable}
          addToast={addToast}
        />
      ) : (room?.gameType === 'loteria' || (activeGame === 'loteria' && !room)) ? (
        <LoteriaGame
          socket={socket}
          myId={effectiveMyId}
          playerName={playerName}
          playerToken={playerToken}
          onlineRoom={room?.gameType === 'loteria' ? room : null}
          setRoom={setRoom}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          muted={muted}
          onToggleMute={handleToggleMute}
          coins={coins}
          onChangeCoins={setCoins}
          onRecordGameResult={handleRecordGameResult}
          difficulty={difficulty}
          roomInput={roomInput}
          onChangeRoomInput={setRoomInput}
          onOpenShop={() => setShopOpen(true)}
          onOpenGuide={(id) => setGuideModalGameId(id)}
          onBackToHub={() => setActiveGame('hub')}
          onLeaveRoom={leaveRoom}
          equippedTable={equippedTable}
          addToast={addToast}
        />
      ) : !room ? (
        <Lobby
          socket={socket}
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
          botCount={botCount}
          onSelectBotCount={setBotCount}
          gameMode={gameMode}
          onSelectGameMode={setGameMode}
          roomInput={roomInput}
          onChangeRoomInput={setRoomInput}
          onCreateBotMatch={createBotMatch}
          onCreateRoom={createRoom}
          onJoinRoom={joinRoom}
          onOpenRules={() => setGuideModalGameId('conquian')}
          onOpenShop={() => setShopOpen(true)}
          onBackToHub={() => setActiveGame('hub')}
          equippedTable={equippedTable}
        />
      ) : (!room.isBotMatch && room.phase === 'lobby') ? (
        <div className="app-container" data-theme={theme} data-table={equippedTable}>
          <OnlineWaitingRoom
            room={room}
            myId={effectiveMyId}
            onCopyCode={copyRoomCode}
            copiedCode={copiedCode}
            onAddBot={() => socket.emit('addBotToRoom', { roomId: room.id, difficulty }, (res) => {
              if (!res?.success && res?.error) addToast(res.error, 'warning');
            })}
            onStartMatch={dealCards}
            onLeaveRoom={leaveRoom}
            title="👑 Sala Online de Conquián"
          />
        </div>
      ) : (
        <div className="app-container" data-theme={theme} data-table={equippedTable}>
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
                  {room.isBotMatch ? ` • ${diffMeta.label}${(room.botCount || 1) > 1 ? ` · ${room.botCount + 1}P` : ''}` : ''}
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
                      ? (room.mustDiscard ? '⚠️ Descarta 1 carta (o fuerza al rival)' : '✅ TU TURNO')
                      : (room.aiThinking ? `🤖 ${room.players?.[room.currentTurn]?.name || 'IA'}...` : '⏳ Turno rival')}
                  </motion.span>
                )}

                <button className="icon-btn" onClick={() => setShopOpen(true)} title="Taller de Reversos y Tapetes">
                  <Palette size={17} color="#fbbf24" />
                </button>
                <button className="icon-btn" onClick={() => setGuideModalGameId('conquian')} title="Guía y Reglas del Conquián">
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

                {room.phase === 'lobby' && effectiveMyId === room.hostId && Object.keys(room.players).length < (room.maxPlayers || 2) && (
                  <button
                    type="button"
                    className="btn btn-amber"
                    onClick={() => socket.emit('addBotToRoom', { roomId: room.id, difficulty })}
                    style={{ padding: '8px 12px', fontSize: '0.84rem' }}
                  >
                    <Bot size={15} /> + Agregar Bot ({Object.keys(room.players).length}/{room.maxPlayers || 2})
                  </button>
                )}

                <button
                  className="btn btn-gold"
                  onClick={dealCards}
                  disabled={Object.keys(room.players).length < 2}
                  style={{
                    padding: '8px 14px',
                    fontSize: '0.88rem',
                    opacity: Object.keys(room.players).length < 2 ? 0.5 : 1,
                    cursor: Object.keys(room.players).length < 2 ? 'not-allowed' : 'pointer'
                  }}
                >
                  <Swords size={16} />
                  <span>{room.phase === 'lobby' ? `Repartir (🪙 ${room.stake || 50})` : 'Nueva Mano'}</span>
                </button>
              </div>
            </header>

            {/* REACTIONS & MELD STAMP FLOATING LAYER */}
            <div className="floating-table-fx" aria-live="polite">
              <AnimatePresence>
                {reactions.map((r) => (
                  <motion.div
                    key={r.id}
                    initial={{ opacity: 0, y: 20, scale: 0.7 }}
                    animate={{ opacity: 1, y: -12, scale: 1 }}
                    exit={{ opacity: 0, y: -42, scale: 0.8 }}
                    className="reaction-bubble"
                  >
                    <span className="reaction-emoji">{r.emoji}</span>
                    <span className="reaction-sender">{r.senderName}</span>
                  </motion.div>
                ))}
              </AnimatePresence>

              <AnimatePresence>
                {meldStamp && (
                  <motion.div
                    key={meldStamp.id}
                    initial={{ opacity: 0, scale: 1.5, rotate: -6 }}
                    animate={{ opacity: 1, scale: 1, rotate: -2 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 20 }}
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
                    initial={{ opacity: 0, y: -10, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.96 }}
                    transition={{ duration: 0.22 }}
                    className={`action-banner action-${room.lastAction.type || 'info'} ${mustDecideOnOffer ? 'offer-decision-banner' : ''}`}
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
                  myId={effectiveMyId}
                  xpBefore={xpSnapshot.before}
                  xpAfter={xpSnapshot.after}
                  onPlayAgain={dealCards}
                  onBackToLobby={performLeaveRoom}
                />
              )}
            </AnimatePresence>

            {/* OPPONENT AREA (1–3 opponents cleanly separated) */}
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
                    const oppMelds = room.table
                      .map((group, idx) => ({ ...group, tableIdx: idx }))
                      .filter((g) => g.ownerId === opp.id);
                    const oppMeldCardsCount = oppMelds.reduce((sum, g) => sum + g.cards.length, 0);
                    const isOppTurn = room.phase === 'playing' && !room.winner && room.currentTurn === opp.id;

                    return (
                      <div key={opp.id} className={`opponent-card glass ${isOppTurn ? 'turn-active' : ''}`}>
                        <div className="opponent-card-top">
                          <div className="opponent-badge">
                            {opp.isBot ? <Bot size={16} color="#fbbf24" /> : <span className="opp-dot" />}
                            <strong>{opp.name}</strong>
                            {opp.disconnected && <span className="danger-chip">Reconectando...</span>}
                            <span className="count-chip">{opp.hand?.length || 0} cartas</span>
                            <span className={`count-chip score-chip ${oppMeldCardsCount >= 7 ? 'near-win-chip' : ''}`}>
                              {oppMeldCardsCount}/9 en mesa {oppMeldCardsCount >= 7 ? '🔥' : ''}
                            </span>
                          </div>

                          {isOppTurn && room.aiThinking && (
                            <span className="thinking-badge">Pensando...</span>
                          )}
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
                              style={{ marginLeft: i === 0 ? 0 : opponents.length > 1 ? '-26px' : '-34px' }}
                            />
                          ))}
                        </div>

                        {oppMelds.length > 0 && (
                          <div className="opponent-melds">
                            {oppMelds.map((group) => {
                              const canForceThis = canTargetGroupWithCandidate(group, oppForceCandidate);
                              return (
                                <div
                                  key={`opp-meld-${group.tableIdx}`}
                                  className={`meld-group opp-meld ${canForceThis ? 'meld-forceable' : ''} ${dragOverZone === `table-${group.tableIdx}` ? 'drop-active' : ''}`}
                                  onDragOver={(e) => handleDragOver(e, `table-${group.tableIdx}`)}
                                  onDragLeave={handleDragLeave}
                                  onDrop={(e) => handleDrop(e, `table-${group.tableIdx}`)}
                                >
                                  <div className="meld-top-row">
                                    <span className="meld-tag">
                                      {group.type === 'tercia' ? 'Tercia' : group.type === 'corrida' ? 'Corrida' : 'Grupo'}
                                    </span>
                                    {canForceThis && (
                                      <button
                                        className="extend-mini-btn force-mini-btn"
                                        onClick={() => handleExtendMeld(group.tableIdx, oppForceCandidate)}
                                        title={`Forzar carta en este juego de ${opp.name} (deberá descartar)`}
                                      >
                                        <Zap size={12} /> Forzar
                                      </button>
                                    )}
                                  </div>
                                  <div className="meld-cards-row">
                                    {group.cards.map((card) => (
                                      <PlayingCard
                                        key={card.id}
                                        card={card}
                                        compact={opponents.length === 1}
                                        mini={opponents.length > 1}
                                        onDragStart={(e) => handleDragStart(e, card, `table-${group.tableIdx}`)}
                                      />
                                    ))}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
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
                    className={`drop-zone pile-slot ${canDrawDeck ? 'pile-ready' : ''} ${dragOverZone === 'deck' ? 'drop-active' : ''}`}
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
                            cardBack={equippedBack}
                            highlighted={isTop && canDrawDeck}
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
                    className={`drop-zone pile-slot ${selectedDiscard ? 'pile-selected' : ''} ${mustDecideOnOffer ? 'offer-active-ring' : ''} ${dragOverZone === 'discard' ? 'drop-active' : ''}`}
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
                              highlighted={isTop && isMyTurn && !room.mustDiscard && isDiscardOpen}
                              rotation={isTop && selectedDiscard ? 0 : getCardRotation(card.id)}
                              style={{
                                position: 'absolute',
                                top: 0,
                                left: 0,
                                zIndex: i + 1,
                                opacity: isTop && !isDiscardOpen && room.gameMode === 'classic' ? 0.58 : 1
                              }}
                              onDragStart={isTop && isDiscardOpen ? (e) => handleDragStart(e, card, 'discard') : undefined}
                              onClick={isTop ? () => {
                                if (!isMyTurn) {
                                  playSfx('error');
                                  return addToast('Espera tu turno para usar el pozo.', 'info');
                                }
                                if (room.mustDiscard) {
                                  playSfx('error');
                                  return addToast('Primero descarta 1 carta de tu mano.', 'warning');
                                }
                                if (room.gameMode === 'classic' && !isDiscardOpen) {
                                  playSfx('error');
                                  return addToast('Esa carta ya fue cerrada por todos. Roba del Mazo.', 'info');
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
                    {selectedDiscard
                      ? 'Pozo seleccionado ✓'
                      : mustDecideOnOffer
                        ? 'Carta activa (jugar o pasar)'
                        : topDiscard && !isDiscardOpen && room.gameMode === 'classic'
                          ? 'Pozo (cerrada)'
                          : `Pozo (${room.discard.length})`}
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
                    {isMyTurn && myTableGroups.length > 0 && (
                      <span className="remeld-hint">• Toca cartas en mesa para reacomodar</span>
                    )}
                  </span>
                  <span className={`count-chip score-chip ${myTableCount >= 7 ? 'near-win-chip' : ''}`}>
                    {myTableCount} / 9 cartas {myTableCount >= 7 ? '🔥 ¡A nada!' : 'para ganar'}
                  </span>
                </div>

                {myTableGroups.length === 0 ? (
                  <div className="empty-melds-hint">
                    {room.phase === 'lobby'
                      ? 'Pulsa "Repartir" en la barra superior para iniciar la partida.'
                      : 'Selecciona 3 o más cartas que formen Tercia o Corrida (puedes incluir la carta del Pozo) y pulsa "Bajar Juego".'}
                  </div>
                ) : (
                  <div className="melds-list">
                    {myTableGroups.map((group) => {
                      const idx = group.tableIdx;
                      const canExtendThis = canTargetGroupWithCandidate(group, singleExtendCandidate);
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
                                  selected={selectedTableIds.includes(card.id)}
                                  onClick={() => toggleTableCardSelection(card.id)}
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
                {conquianCheck.valid && (
                  <button
                    className="btn btn-gold pulse-btn"
                    onClick={handleDeclareConquian}
                  >
                    <Trophy size={16} />
                    ¡CONQUIÁN! (Ganar)
                  </button>
                )}

                <button
                  className="btn btn-emerald"
                  onClick={handleSubmitMeld}
                  disabled={!canSubmitMeld}
                  style={{ opacity: canSubmitMeld ? 1 : 0.45 }}
                >
                  <Layers size={16} />
                  {meldCheck.valid
                    ? (selectedTableCards.length > 0
                      ? `Reacomodar ${meldCheck.type === 'tercia' ? 'Tercia' : 'Corrida'}`
                      : `Bajar ${meldCheck.type === 'tercia' ? 'Tercia' : 'Corrida'}`)
                    : 'Bajar Juego'}
                </button>

                {matchingOwnExtendIdx !== -1 && (
                  <button className="btn btn-gold" onClick={() => handleExtendMeld(matchingOwnExtendIdx)}>
                    <Plus size={16} /> Añadir a Mi Juego
                  </button>
                )}

                {matchingOppForce && (
                  <button
                    className="btn btn-amber pulse-btn"
                    onClick={() => handleExtendMeld(matchingOppForce.idx, oppForceCandidate)}
                    title="Mete esta carta en el juego de tu rival para obligarlo a descartar"
                  >
                    <Zap size={16} /> Forzar en {matchingOppForce.ownerName}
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
                  disabled={!canDrawDeck}
                  style={{ opacity: canDrawDeck ? 1 : 0.45 }}
                >
                  Robar Mazo
                </button>

                <button
                  className={`btn ${mustDecideOnOffer ? 'btn-gold pulse-btn' : 'btn-amber'}`}
                  onClick={handlePassTurn}
                  disabled={!canPassTurn}
                  style={{ opacity: canPassTurn ? 1 : 0.45 }}
                >
                  <SkipForward size={16} /> {mustDecideOnOffer ? 'Pasar Carta' : 'Pasar Turno'}
                </button>

                {room.gameMode === 'classic' && (
                  <button
                    className="btn btn-ghost"
                    onClick={handleHint}
                    disabled={!isMyTurn || room.mustDiscard}
                    style={{ opacity: isMyTurn && !room.mustDiscard ? 1 : 0.45 }}
                    title="Buscar jugada disponible"
                  >
                    <Lightbulb size={15} color="#fbbf24" /> Pista
                  </button>
                )}

                {(selectedHandIds.length > 0 || selectedTableIds.length > 0 || selectedDiscard) && (
                  <button
                    className="btn btn-ghost"
                    onClick={() => {
                      setSelectedHandIds([]);
                      setSelectedTableIds([]);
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
                  {(selectedHandIds.length > 0 || selectedTableIds.length > 0) && (
                    <span className="count-chip selected-chip">
                      {selectedHandIds.length + selectedTableIds.length} seleccionada{(selectedHandIds.length + selectedTableIds.length) > 1 ? 's' : ''}
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <div className="reaction-bar" aria-label="Reacciones rápidas">
                    {REACTION_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        className="reaction-btn"
                        onClick={() => handleSendReaction(emoji)}
                        title={`Enviar ${emoji}`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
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
                  {effectiveMyId && !room.exchangeSelections?.[effectiveMyId] ? (
                    <span>🔄 <strong>Intercambio inicial:</strong> Toca 1 carta de tu mano para pasarla a la derecha</span>
                  ) : (
                    <span>⏳ Carta elegida. Esperando al resto de la mesa...</span>
                  )}
                </motion.div>
              )}

              <div className="hand-container conquian-hand">
                <AnimatePresence>
                  {sortedHand.map((card, i) => {
                    const isSelectedForExchange =
                      room.phase === 'exchange' && Boolean(effectiveMyId && room.exchangeSelections?.[effectiveMyId] === card.id);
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
                          Boolean(effectiveMyId && room.exchangeSelections?.[effectiveMyId]) &&
                          !isSelectedForExchange
                        }
                        style={{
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
      </Suspense>
      <LoungeMusicDock dockOpenExternal={musicDockOpenRequest} />
    </>
  );
}

export default App;
