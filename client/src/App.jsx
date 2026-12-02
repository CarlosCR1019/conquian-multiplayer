import { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { io } from 'socket.io-client';
import { ensureMusicStarted, playSfx, isMuted as getInitialMuted, subscribeAudioState, toggleMute as toggleAudioMute } from './audio';
import { LoungeMusicDock } from './components/LoungeMusicDock';
import { GameHub } from './components/GameHub';
import { GameGuideModal } from './components/GameGuideModal';
import { GAME_GUIDES } from './data/gameGuides';
import {
  ConfirmModal,
  RulesModal,
  ToastContainer
} from './components/GameModals';
import { getDifficultyMeta } from './utils/gameHelpers';
import {
  applyStakeDebit,
  shouldAwardOnlineMatch,
  shouldChargeOnlineMatch
} from './utils/bettingLedger';
import {
  MISSION_CATALOG,
  claimDailyChallenge,
  getDayKey,
  normalizeDailyState,
  recordMatchForChallenges
} from './utils/dailyChallenges';
import './index.css';

const lazyNamed = (loader, exportName) =>
  lazy(() => loader().then((m) => ({ default: m[exportName] })));

const ConquianGame = lazyNamed(() => import('./components/ConquianGame'), 'ConquianGame');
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
const DailyChallengesModal = lazyNamed(() => import('./components/ClubModals'), 'DailyChallengesModal');
const LeaderboardModal = lazyNamed(() => import('./components/ClubModals'), 'LeaderboardModal');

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

const loadStoredDaily = () => {
  try {
    const raw = JSON.parse(localStorage.getItem('conquian_daily_challenges') || 'null');
    return normalizeDailyState(raw, getDayKey());
  } catch {
    return normalizeDailyState(null, getDayKey());
  }
};

function App() {
  const initialParams = (() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const guia = sp.get('guia');
      const roomCode = sp.get('room')?.trim().toUpperCase() || null;
      return {
        guia: guia && GAME_GUIDES[guia] ? guia : null,
        roomCode
      };
    } catch {
      return { guia: null, roomCode: null };
    }
  })();

  const [activeGame, setActiveGame] = useState(initialParams.guia ? 'guides' : 'hub');
  const [guideFocusId, setGuideFocusId] = useState(initialParams.guia || 'conquian');
  const [guideModalGameId, setGuideModalGameId] = useState(null);
  const [room, setRoom] = useState(null);
  const [myId, setMyId] = useState(() => socket.id || '');
  const [playerName, setPlayerName] = useState(() => localStorage.getItem('conquian_username') || '');
  const [playerToken, setPlayerToken] = useState(() => getOrCreatePlayerToken());
  const [roomInput, setRoomInput] = useState(() => initialParams.roomCode || '');
  const [difficulty, setDifficulty] = useState(() => localStorage.getItem('conquian_difficulty') || 'medium');
  const [botCount, setBotCount] = useState(1);
  const [gameMode, setGameMode] = useState(() => localStorage.getItem('conquian_gamemode') || 'classic');
  const [conquianVariant, setConquianVariant] = useState(() => localStorage.getItem('conquian_variant') || 'classic9');

  const [coins, setCoins] = useState(() => parseInt(localStorage.getItem('conquian_coins') || '500', 10));
  const [xp, setXp] = useState(() => parseInt(localStorage.getItem('conquian_xp') || '0', 10));
  const [stats, setStats] = useState(() => ({
    wins: parseInt(localStorage.getItem('conquian_wins') || '0', 10),
    losses: parseInt(localStorage.getItem('conquian_losses') || '0', 10),
    streak: parseInt(localStorage.getItem('conquian_streak') || '0', 10),
    bestStreak: parseInt(localStorage.getItem('conquian_best_streak') || '0', 10)
  }));
  const [dailyState, setDailyState] = useState(loadStoredDaily);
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
  const [equippedAvatar, setEquippedAvatar] = useState(() => localStorage.getItem('conquian_avatar') || 'crown');
  const [equippedFrame, setEquippedFrame] = useState(() => localStorage.getItem('conquian_frame') || 'classic');
  const [equippedLoteriaMarker, setEquippedLoteriaMarker] = useState(() => localStorage.getItem('conquian_loteria_marker') || 'frijol');

  const [toasts, setToasts] = useState([]);
  const [reactions, setReactions] = useState([]);
  const [meldStamp, setMeldStamp] = useState(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [challengesOpen, setChallengesOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [musicDockOpenRequest, setMusicDockOpenRequest] = useState(0);
  const [confirmState, setConfirmState] = useState({ open: false });
  const [coinPopup, setCoinPopup] = useState(null);
  const [xpSnapshot, setXpSnapshot] = useState({ before: 0, after: 0 });

  const chargedGameIdRef = useRef(localStorage.getItem('conquian_charged_game_id') || null);
  const awardedGameIdRef = useRef(localStorage.getItem('conquian_awarded_game_id') || null);
  const xpRef = useRef(xp);
  const coinsRef = useRef(coins);
  const statsRef = useRef(stats);
  const prevTurnRef = useRef(null);
  const lastTurnCueAtRef = useRef(0);
  const prevActionIdRef = useRef(null);
  const roomRef = useRef(null);
  const activeGameRef = useRef(activeGame);
  const bootIdRef = useRef(null);
  const rejoinInFlightRef = useRef(false);
  const wasDisconnectedRef = useRef(false);
  const pendingInviteRoomRef = useRef(initialParams.roomCode);

  useEffect(() => { xpRef.current = xp; }, [xp]);
  useEffect(() => { coinsRef.current = coins; }, [coins]);
  useEffect(() => { statsRef.current = stats; }, [stats]);
  useEffect(() => { roomRef.current = room; }, [room]);
  useEffect(() => { activeGameRef.current = activeGame; }, [activeGame]);

  useEffect(() => { localStorage.setItem('conquian_theme', theme); }, [theme]);
  useEffect(() => { localStorage.setItem('conquian_difficulty', difficulty); }, [difficulty]);
  useEffect(() => { localStorage.setItem('conquian_gamemode', gameMode); }, [gameMode]);
  useEffect(() => { localStorage.setItem('conquian_variant', conquianVariant); }, [conquianVariant]);
  useEffect(() => { localStorage.setItem('conquian_coins', String(coins)); }, [coins]);
  useEffect(() => { localStorage.setItem('conquian_xp', String(xp)); }, [xp]);
  useEffect(() => {
    localStorage.setItem('conquian_wins', String(stats.wins));
    localStorage.setItem('conquian_losses', String(stats.losses));
    localStorage.setItem('conquian_streak', String(stats.streak));
    localStorage.setItem('conquian_best_streak', String(stats.bestStreak || 0));
  }, [stats]);
  useEffect(() => { localStorage.setItem('conquian_daily_challenges', JSON.stringify(dailyState)); }, [dailyState]);
  useEffect(() => { localStorage.setItem('conquian_unlocked', JSON.stringify(unlockedItems)); }, [unlockedItems]);
  useEffect(() => { localStorage.setItem('conquian_back', equippedBack); }, [equippedBack]);
  useEffect(() => { localStorage.setItem('conquian_table', equippedTable); }, [equippedTable]);
  useEffect(() => { localStorage.setItem('conquian_avatar', equippedAvatar); }, [equippedAvatar]);
  useEffect(() => { localStorage.setItem('conquian_frame', equippedFrame); }, [equippedFrame]);
  useEffect(() => { localStorage.setItem('conquian_loteria_marker', equippedLoteriaMarker); }, [equippedLoteriaMarker]);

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

  useEffect(() => {
    if (!playerName) return undefined;
    const id = window.setTimeout(() => {
      if (!socket.connected) return;
      socket.emit('syncProfile', {
        token: playerToken,
        name: playerName,
        coins,
        xp,
        wins: stats.wins,
        losses: stats.losses,
        streak: stats.streak,
        bestStreak: Math.max(stats.bestStreak || 0, stats.streak),
        unlockedItems,
        equippedBack,
        equippedTable,
        equippedAvatar,
        equippedFrame,
        equippedLoteriaMarker
      });
    }, 600);
    return () => window.clearTimeout(id);
  }, [
    playerToken,
    playerName,
    coins,
    xp,
    stats,
    unlockedItems,
    equippedBack,
    equippedTable,
    equippedAvatar,
    equippedFrame,
    equippedLoteriaMarker
  ]);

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

  const updateDailyChallengeProgress = useCallback(({ won, draw, gameType, streak }) => {
    setDailyState((prev) => {
      const res = recordMatchForChallenges(prev, { won, draw, gameType, streak }, getDayKey());
      if (res.newlyCompleted > 0) {
        addToast('🎯 ¡Completaste un Reto Diario! Reclama tu premio en Retos.', 'success');
      }
      return res.state;
    });
  }, [addToast]);

  useEffect(() => {
    const tryJoinInviteLink = () => {
      const inviteCode = pendingInviteRoomRef.current;
      if (!inviteCode || !playerName || !socket.connected || roomRef.current) return;
      pendingInviteRoomRef.current = null;
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('room');
        window.history.replaceState({}, '', url.toString());
      } catch {
        // ignore URL rewrite errors
      }
      socket.emit('joinRoom', { roomId: inviteCode, playerName, playerToken, allowSpectate: true }, (res) => {
        if (res?.success && res.room) {
          if (!res.spectating) {
            localStorage.setItem('conquian_active_room', JSON.stringify({ roomId: inviteCode, isBotMatch: false }));
          }
          setRoom(res.room);
          setMyId(res.room.viewerId || socket.id);
          setActiveGame(res.room.gameType || 'conquian');
          addToast(
            res.spectating
              ? `👁️ Entraste como espectador a la sala ${inviteCode}.`
              : `Te uniste a la sala ${inviteCode} por invitación.`,
            'success'
          );
        } else {
          addToast(res?.error || `No se encontró la sala invitada (${inviteCode}).`, 'warning');
        }
      });
    };

    tryJoinInviteLink();
  }, [playerName, playerToken, addToast]);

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
      if (pendingInviteRoomRef.current && playerName && !roomRef.current) {
        const code = pendingInviteRoomRef.current;
        pendingInviteRoomRef.current = null;
        socket.emit('joinRoom', { roomId: code, playerName, playerToken, allowSpectate: true }, (res) => {
          if (res?.success && res.room) {
            setRoom(res.room);
            setActiveGame(res.room.gameType || 'conquian');
          }
        });
      }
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
      if (!payload?.emoji && !payload?.text) return;
      playSfx('select');
      setReactions((prev) => [...prev.slice(-5), payload]);
      setTimeout(() => {
        setReactions((prev) => prev.filter((r) => r.id !== payload.id));
      }, 2800);
    };

    const onRoomUpdated = (updatedRoom) => {
      const activeId = updatedRoom.isSpectator
        ? null
        : (updatedRoom.viewerId && updatedRoom.players?.[updatedRoom.viewerId]
          ? updatedRoom.viewerId
          : socket.id);
      if (activeId) setMyId(activeId);
      setRoom(updatedRoom);

      if (!updatedRoom.isSpectator && updatedRoom.id && (!updatedRoom.winner || !updatedRoom.isBotMatch)) {
        localStorage.setItem(
          'conquian_active_room',
          JSON.stringify({ roomId: updatedRoom.id, isBotMatch: Boolean(updatedRoom.isBotMatch) })
        );
      } else if (updatedRoom.winner && updatedRoom.isBotMatch) {
        localStorage.removeItem('conquian_active_room');
      }

      if (updatedRoom.lastAction?.id && updatedRoom.lastAction.id !== prevActionIdRef.current) {
        prevActionIdRef.current = updatedRoom.lastAction.id;
        if (updatedRoom.lastAction.type === 'meld' && !updatedRoom.winner) {
          playSfx('meld');
          triggerMeldStamp(updatedRoom.lastAction.text);
        } else if (updatedRoom.lastAction.type === 'escoba' && !updatedRoom.winner) {
          playSfx('conquian');
          triggerMeldStamp(updatedRoom.lastAction.text.includes('cantó') ? updatedRoom.lastAction.text : '🧹 ¡ESCOBA!');
        } else if (updatedRoom.lastAction.type === 'conquian') {
          playSfx('conquian');
          triggerMeldStamp('🏆 ¡CONQUIÁN!');
        }
      }

      if (
        !updatedRoom.isSpectator &&
        updatedRoom.phase === 'playing' &&
        !updatedRoom.winner &&
        updatedRoom.currentTurn === activeId &&
        prevTurnRef.current !== activeId
      ) {
        playSfx('turn');
        lastTurnCueAtRef.current = Date.now();
      }
      prevTurnRef.current = updatedRoom.currentTurn;

      if (!updatedRoom.isSpectator && shouldChargeOnlineMatch(updatedRoom, chargedGameIdRef.current)) {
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

      if (!updatedRoom.isSpectator && shouldAwardOnlineMatch(updatedRoom, awardedGameIdRef.current)) {
        const gId = String(updatedRoom.gameId);
        awardedGameIdRef.current = gId;
        localStorage.setItem('conquian_awarded_game_id', gId);
        const currentXp = xpRef.current;

        if (updatedRoom.winner === activeId) {
          const reward = updatedRoom.reward || 100;
          const xpGain = updatedRoom.xpWin || 70;
          const nextStreak = (statsRef.current.streak || 0) + 1;
          setCoins((c) => c + reward);
          setXp((x) => x + xpGain);
          setStats((s) => ({
            wins: s.wins + 1,
            losses: s.losses,
            streak: nextStreak,
            bestStreak: Math.max(s.bestStreak || 0, nextStreak)
          }));
          updateDailyChallengeProgress({ won: true, draw: false, gameType: updatedRoom.gameType || 'conquian', streak: nextStreak });
          setXpSnapshot({ before: currentXp, after: currentXp + xpGain });
          triggerCoinPopup(`+${reward}`);
          playSfx('win');
        } else if (updatedRoom.winner === 'empate') {
          const refund = updatedRoom.stake || 50;
          const xpGain = updatedRoom.xpLoss || 20;
          setCoins((c) => c + refund);
          setXp((x) => x + xpGain);
          updateDailyChallengeProgress({ won: false, draw: true, gameType: updatedRoom.gameType || 'conquian', streak: statsRef.current.streak || 0 });
          setXpSnapshot({ before: currentXp, after: currentXp + xpGain });
          triggerCoinPopup(`+${refund}`);
        } else {
          const xpGain = updatedRoom.xpLoss || 20;
          setXp((x) => x + xpGain);
          setStats((s) => ({
            wins: s.wins,
            losses: s.losses + 1,
            streak: 0,
            bestStreak: s.bestStreak || 0
          }));
          updateDailyChallengeProgress({ won: false, draw: false, gameType: updatedRoom.gameType || 'conquian', streak: 0 });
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
  }, [addToast, playerName, playerToken, triggerCoinPopup, triggerMeldStamp, updateDailyChallengeProgress]);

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

    if (kind === 'back') setEquippedBack(item.id);
    else if (kind === 'table') setEquippedTable(item.id);
    else if (kind === 'avatar') setEquippedAvatar(item.id);
    else if (kind === 'frame') setEquippedFrame(item.id);
    else if (kind === 'marker') setEquippedLoteriaMarker(item.id);
  };

  const handleClaimChallenge = (missionId) => {
    const res = claimDailyChallenge(dailyState, missionId, getDayKey());
    if (!res.claimed) return;
    setDailyState(res.state);
    setCoins((c) => c + res.rewardCoins);
    setXp((x) => x + res.rewardXp);
    playSfx('win');
    triggerCoinPopup(`+${res.rewardCoins}`);
    addToast(`🎁 ¡Recompensa recibida: +${res.rewardCoins} 🪙 y +${res.rewardXp} XP!`, 'success');
  };

  const handleRecoverAccount = (newToken, profile) => {
    if (!newToken || !profile) return;
    localStorage.setItem('conquian_token', newToken);
    setPlayerToken(newToken);
    handleSaveName(profile.name);
    setCoins(profile.coins ?? 500);
    setXp(profile.xp ?? 0);
    setStats({
      wins: profile.wins ?? 0,
      losses: profile.losses ?? 0,
      streak: profile.streak ?? 0,
      bestStreak: profile.bestStreak ?? 0
    });
    if (Array.isArray(profile.unlockedItems)) setUnlockedItems(profile.unlockedItems);
    if (profile.equippedBack) setEquippedBack(profile.equippedBack);
    if (profile.equippedTable) setEquippedTable(profile.equippedTable);
    if (profile.equippedAvatar) setEquippedAvatar(profile.equippedAvatar);
    if (profile.equippedFrame) setEquippedFrame(profile.equippedFrame);
    if (profile.equippedLoteriaMarker) setEquippedLoteriaMarker(profile.equippedLoteriaMarker);
  };

  const handleRecordGameResult = useCallback(({ won, draw, xpGain = 10, gameType = 'conquian' }) => {
    setXp((x) => x + xpGain);
    let nextStreakVal = statsRef.current.streak || 0;
    if (won) {
      nextStreakVal += 1;
      setStats((s) => ({
        wins: s.wins + 1,
        losses: s.losses,
        streak: nextStreakVal,
        bestStreak: Math.max(s.bestStreak || 0, nextStreakVal)
      }));
    } else if (!draw) {
      nextStreakVal = 0;
      setStats((s) => ({
        wins: s.wins,
        losses: s.losses + 1,
        streak: 0,
        bestStreak: s.bestStreak || 0
      }));
    }
    updateDailyChallengeProgress({ won, draw, gameType, streak: nextStreakVal });
  }, [updateDailyChallengeProgress]);

  const createRoom = ({ maxPlayers = 2, isPublic = true, turnTimerSec = 0, seriesMode = 'single' } = {}) => {
    if (!playerName) return addToast('Ingresa tu nombre primero.', 'warning');
    const roomId = Math.random().toString(36).substring(2, 6).toUpperCase();
    socket.emit(
      'createRoom',
      { roomId, playerName, isBotMatch: false, maxPlayers, isPublic, gameMode, conquianVariant, turnTimerSec, seriesMode, playerToken },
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
      { roomId, playerName, isBotMatch: true, botCount, difficulty, gameMode, conquianVariant, playerToken },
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
    socket.emit('joinRoom', { roomId: cleanCode, playerName, playerToken, allowSpectate: true }, (res) => {
      if (res?.success) {
        if (!res.spectating) {
          localStorage.setItem('conquian_active_room', JSON.stringify({ roomId: cleanCode, isBotMatch: false }));
        }
        setRoom(res.room);
        setActiveGame(res.room.gameType || 'conquian');
        addToast(
          res.spectating
            ? `👁️ Entraste como espectador a la sala ${cleanCode}.`
            : `Te uniste a la sala ${cleanCode}.`,
          'success'
        );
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
    setConfirmState({ open: false });
  };

  const effectiveMyId = room && !room.isSpectator
    ? (room.players?.[myId] ? myId : (room.viewerId && room.players?.[room.viewerId] ? room.viewerId : null))
    : null;

  const leaveRoom = () => {
    if (room?.isSpectator) {
      performLeaveRoom();
      return;
    }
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

  const unclaimedChallenges = (dailyState?.missions || []).filter((m) => {
    if (m.claimed) return false;
    const def = MISSION_CATALOG.find((c) => c.id === m.id);
    return def && (m.progress || 0) >= def.target;
  }).length;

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
            equippedAvatar={equippedAvatar}
            equippedFrame={equippedFrame}
            equippedLoteriaMarker={equippedLoteriaMarker}
            onPurchaseOrEquip={handleShopAction}
          />
        </Suspense>
      )}
      {challengesOpen && (
        <Suspense fallback={null}>
          <DailyChallengesModal
            open={challengesOpen}
            onClose={() => setChallengesOpen(false)}
            dailyState={dailyState}
            streak={stats.streak}
            bestStreak={stats.bestStreak || 0}
            onClaimMission={handleClaimChallenge}
          />
        </Suspense>
      )}
      {leaderboardOpen && (
        <Suspense fallback={null}>
          <LeaderboardModal
            open={leaderboardOpen}
            onClose={() => setLeaderboardOpen(false)}
            socket={socket}
            playerName={playerName}
            playerToken={playerToken}
            onRecoverAccount={handleRecoverAccount}
            addToast={addToast}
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
          <div className="app-container casino-hub-shell" data-theme={theme}>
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
            onOpenChallenges={() => setChallengesOpen(true)}
            onOpenLeaderboard={() => setLeaderboardOpen(true)}
            unclaimedChallenges={unclaimedChallenges}
            equippedTable={equippedTable}
            equippedAvatar={equippedAvatar}
            equippedFrame={equippedFrame}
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
            onRecordGameResult={(info) => handleRecordGameResult({ ...info, gameType: 'brisca' })}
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
            onRecordGameResult={(info) => handleRecordGameResult({ ...info, gameType: 'siete' })}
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
            onRecordGameResult={(info) => handleRecordGameResult({ ...info, gameType: 'blackjack' })}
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
            onRecordGameResult={(info) => handleRecordGameResult({ ...info, gameType: 'poker' })}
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
            onRecordGameResult={(info) => handleRecordGameResult({ ...info, gameType: 'videopoker' })}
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
            onRecordGameResult={(info) => handleRecordGameResult({ ...info, gameType: 'solitaire' })}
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
            onRecordGameResult={(info) => handleRecordGameResult({ ...info, gameType: 'hilo' })}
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
            onRecordGameResult={(info) => handleRecordGameResult({ ...info, gameType: 'domino' })}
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
            onRecordGameResult={(info) => handleRecordGameResult({ ...info, gameType: 'loteria' })}
            difficulty={difficulty}
            roomInput={roomInput}
            onChangeRoomInput={setRoomInput}
            onOpenShop={() => setShopOpen(true)}
            onOpenGuide={(id) => setGuideModalGameId(id)}
            onBackToHub={() => setActiveGame('hub')}
            onLeaveRoom={leaveRoom}
            equippedTable={equippedTable}
            equippedLoteriaMarker={equippedLoteriaMarker}
            addToast={addToast}
          />
        ) : (
          <ConquianGame
            socket={socket}
            room={room}
            myId={myId}
            playerName={playerName}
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
            conquianVariant={conquianVariant}
            onSelectConquianVariant={setConquianVariant}
            roomInput={roomInput}
            onChangeRoomInput={setRoomInput}
            onSaveName={handleSaveName}
            onCreateBotMatch={createBotMatch}
            onCreateRoom={createRoom}
            onJoinRoom={joinRoom}
            onLeaveRoom={leaveRoom}
            performLeaveRoom={performLeaveRoom}
            onDealCards={dealCards}
            onOpenShop={() => setShopOpen(true)}
            onOpenGuide={(id) => setGuideModalGameId(id)}
            onBackToHub={() => setActiveGame('hub')}
            equippedBack={equippedBack}
            equippedTable={equippedTable}
            equippedAvatar={equippedAvatar}
            equippedFrame={equippedFrame}
            addToast={addToast}
            reactions={reactions}
            meldStamp={meldStamp}
            coinPopup={coinPopup}
            xpSnapshot={xpSnapshot}
            lastTurnCueAtRef={lastTurnCueAtRef}
          />
        )}
      </Suspense>
      <LoungeMusicDock dockOpenExternal={musicDockOpenRequest} />
    </>
  );
}

export default App;
