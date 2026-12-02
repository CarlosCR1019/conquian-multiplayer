import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Check,
  Coins,
  Copy,
  LogOut,
  Moon,
  Palette,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { playSfx } from '../audio';
import { LoteriaArtwork, LoteriaBeanStamp } from './LoteriaCardArt';
import { OnlineRoomsPanel, OnlineWaitingRoom } from './OnlineRoomsPanel';
import { TableSocialBar } from './TableSocialBar';
import { VictoryConfetti } from './TableFx';
import {
  LOTERIA_CARDS,
  LOTERIA_WIN_MODES,
  checkLoteriaWin,
  createShuffledLoteriaDeck,
  generateLoteriaTabla
} from '../utils/mexicanGames';

const CARD_BY_ID = Object.fromEntries(LOTERIA_CARDS.map(c => [c.id, c]));
const LOTERIA_TABLA_PRESETS = [
  { id: 'clasica', label: 'Clásica', ids: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16] },
  { id: 'fortuna', label: 'Fortuna', ids: [28, 30, 32, 34, 36, 38, 40, 42, 44, 46, 48, 50, 52, 54, 1, 7] },
  { id: 'fiesta', label: 'Fiesta', ids: [5, 8, 12, 14, 18, 20, 22, 24, 27, 29, 31, 35, 39, 43, 47, 51] },
  { id: 'suerte', label: 'Suerte', ids: [3, 9, 13, 17, 19, 21, 25, 26, 33, 37, 41, 45, 49, 53, 2, 10] }
];
const BOT_NAMES = ['Bot Lupita', 'Bot Pancho', 'Bot Valentina', 'Bot Emiliano', 'Bot Frida'];
const SPEED_OPTIONS = [
  { id: 'slow', label: 'Lento', ms: 5800, postSpeechPauseMs: 1400, minCardMs: 5800, maxSpeechWaitMs: 9500, speechRate: 0.94, speakVerso: true },
  { id: 'normal', label: 'Normal', ms: 4600, postSpeechPauseMs: 950, minCardMs: 4600, maxSpeechWaitMs: 8500, speechRate: 1.0, speakVerso: true },
  { id: 'fast', label: 'Rápido', ms: 2500, postSpeechPauseMs: 550, minCardMs: 2500, maxSpeechWaitMs: 4200, speechRate: 1.12, speakVerso: false }
];

const pickSpanishVoice = () => {
  if (typeof window === 'undefined' || !window.speechSynthesis?.getVoices) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices?.length) return null;
  return (
    voices.find((v) => /^es[-_]mx$/i.test(v.lang)) ||
    voices.find((v) => /^es\b/i.test(v.lang)) ||
    null
  );
};

export const LoteriaGame = ({
  socket,
  myId,
  playerName,
  playerToken,
  onlineRoom = null,
  setRoom,
  theme,
  onToggleTheme,
  muted,
  onToggleMute,
  coins,
  onChangeCoins,
  onRecordGameResult,
  difficulty = 'medium',
  roomInput = '',
  onChangeRoomInput,
  onOpenShop,
  onOpenGuide,
  onBackToHub,
  onLeaveRoom,
  equippedTable = 'emerald',
  equippedLoteriaMarker = 'frijol',
  addToast
}) => {
  const [phase, setPhase] = useState('lobby'); // lobby | playing | finished (local)
  const [winMode, setWinMode] = useState('linea');
  const [botCount, setBotCount] = useState(3);
  const [speedId, setSpeedId] = useState('normal');
  const [sharedPot, setSharedPot] = useState(false);
  const [customStake, setCustomStake] = useState(25);
  const [voiceOn, setVoiceOn] = useState(true);

  const [playerTabla, setPlayerTabla] = useState(() => generateLoteriaTabla());
  const [markedIndices, setMarkedIndices] = useState(() => new Set());
  const [deck, setDeck] = useState([]);
  const [calledCount, setCalledCount] = useState(0);
  const [botTables, setBotTables] = useState([]);
  const [roundResult, setRoundResult] = useState(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [coinFx, setCoinFx] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const timerRef = useRef(null);
  const botClaimTimerRef = useRef(null);
  const speechSafetyTimerRef = useRef(null);
  const speechStartTimerRef = useRef(null);
  const utterRef = useRef(null);
  const speechRunIdRef = useRef(0);
  const pendingAdvanceRef = useRef(null);
  const activeSpeedCfgRef = useRef(SPEED_OPTIONS[1]);
  const voiceOnRef = useRef(voiceOn);
  const mutedRef = useRef(muted);
  const activeRef = useRef(false);
  const prevOnlineCardRef = useRef(null);

  const isOnline = Boolean(onlineRoom && onlineRoom.gameType === 'loteria');

  const clearLocalTimers = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (botClaimTimerRef.current) {
      clearTimeout(botClaimTimerRef.current);
      botClaimTimerRef.current = null;
    }
    if (speechSafetyTimerRef.current) {
      clearTimeout(speechSafetyTimerRef.current);
      speechSafetyTimerRef.current = null;
    }
    if (speechStartTimerRef.current) {
      clearTimeout(speechStartTimerRef.current);
      speechStartTimerRef.current = null;
    }
  };

  const stopVoice = () => {
    if (speechSafetyTimerRef.current) {
      clearTimeout(speechSafetyTimerRef.current);
      speechSafetyTimerRef.current = null;
    }
    if (speechStartTimerRef.current) {
      clearTimeout(speechStartTimerRef.current);
      speechStartTimerRef.current = null;
    }
    if (utterRef.current) {
      utterRef.current.onstart = null;
      utterRef.current.onend = null;
      utterRef.current.onerror = null;
      utterRef.current = null;
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    }
  };

  useEffect(() => {
    voiceOnRef.current = voiceOn;
    mutedRef.current = muted;
    if (!voiceOn || muted) {
      speechRunIdRef.current += 1;
      stopVoice();
      const pending = pendingAdvanceRef.current;
      if (pending && activeRef.current) {
        if (timerRef.current) clearTimeout(timerRef.current);
        const runId = speechRunIdRef.current;
        const fallbackDelay = Math.max(900, activeSpeedCfgRef.current.ms - 1000);
        timerRef.current = setTimeout(() => {
          if (activeRef.current && runId === speechRunIdRef.current) {
            pendingAdvanceRef.current = null;
            pending();
          }
        }, fallbackDelay);
      }
    }
  }, [voiceOn, muted]);

  useEffect(() => {
    return () => {
      pendingAdvanceRef.current = null;
      speechRunIdRef.current += 1;
      clearLocalTimers();
      stopVoice();
    };
  }, []);

  const modeCfg = LOTERIA_WIN_MODES.find(m => m.id === (isOnline ? onlineRoom.winMode : winMode)) || LOTERIA_WIN_MODES[0];
  const speedCfg = SPEED_OPTIONS.find(s => s.id === speedId) || SPEED_OPTIONS[1];
  const scaledReward = Math.round(modeCfg.reward * (1 + (botCount - 1) * 0.3));
  const scaledXp = Math.round(modeCfg.xp * (1 + (botCount - 1) * 0.2));

  const speakCard = (card, cfg = speedCfg, onSpeechDone = null) => {
    speechRunIdRef.current += 1;
    const runId = speechRunIdRef.current;
    pendingAdvanceRef.current = onSpeechDone || null;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    const scheduleNext = (delayMs) => {
      if (!onSpeechDone) return;
      timerRef.current = setTimeout(() => {
        if (activeRef.current && runId === speechRunIdRef.current) {
          pendingAdvanceRef.current = null;
          onSpeechDone();
        }
      }, delayMs);
    };

    if (!voiceOnRef.current || mutedRef.current || typeof window === 'undefined' || !window.speechSynthesis || !card) {
      scheduleNext(cfg.ms);
      return;
    }

    try {
      const hadActiveSpeech = Boolean(window.speechSynthesis.speaking || window.speechSynthesis.pending);
      stopVoice();
      const text = cfg.speakVerso && card.verso ? `${card.name}. ${card.verso}` : `${card.name}`;
      const utter = new SpeechSynthesisUtterance(text);
      const voice = pickSpanishVoice();
      if (voice) utter.voice = voice;
      utter.lang = 'es-MX';
      utter.rate = cfg.speechRate;
      utterRef.current = utter;

      const startedAt = Date.now();
      let doneCalled = false;

      const finishAfterSpeech = (usedFallback = false) => {
        if (doneCalled || runId !== speechRunIdRef.current) return;
        doneCalled = true;
        if (speechStartTimerRef.current) {
          clearTimeout(speechStartTimerRef.current);
          speechStartTimerRef.current = null;
        }
        if (speechSafetyTimerRef.current) {
          clearTimeout(speechSafetyTimerRef.current);
          speechSafetyTimerRef.current = null;
        }
        utterRef.current = null;

        if (!onSpeechDone || !activeRef.current) return;
        const elapsed = Date.now() - startedAt;
        const delay = usedFallback
          ? Math.max(400, cfg.ms - elapsed)
          : Math.max(cfg.postSpeechPauseMs, cfg.minCardMs - elapsed);
        scheduleNext(delay);
      };

      utter.onstart = () => {
        if (speechStartTimerRef.current) {
          clearTimeout(speechStartTimerRef.current);
          speechStartTimerRef.current = null;
        }
      };
      utter.onend = () => finishAfterSpeech(false);
      utter.onerror = () => finishAfterSpeech(true);

      const maxWait = Math.min(cfg.maxSpeechWaitMs, Math.max(cfg.ms, 2200 + text.length * 90));
      speechSafetyTimerRef.current = setTimeout(() => {
        finishAfterSpeech(true);
      }, maxWait);

      const triggerSpeak = () => {
        if (doneCalled || runId !== speechRunIdRef.current) return;
        window.speechSynthesis.speak(utter);
        speechStartTimerRef.current = setTimeout(() => {
          if (doneCalled || runId !== speechRunIdRef.current) return;
          if (!window.speechSynthesis?.speaking) {
            finishAfterSpeech(true);
          }
        }, 650);
      };

      if (hadActiveSpeech) {
        speechStartTimerRef.current = setTimeout(triggerSpeak, 45);
      } else {
        triggerSpeak();
      }
    } catch {
      scheduleNext(cfg.ms);
    }
  };

  // Announce newly called cards in Online mode
  useEffect(() => {
    if (!isOnline || onlineRoom.phase !== 'playing' || onlineRoom.winner) {
      prevOnlineCardRef.current = null;
      return;
    }
    const cardId = onlineRoom.currentCardId;
    if (cardId && cardId !== prevOnlineCardRef.current) {
      prevOnlineCardRef.current = cardId;
      const card = CARD_BY_ID[cardId];
      if (card) {
        playSfx('flip');
        const spd = onlineRoom.speedMs || 4600;
        const onlineSpeedCfg = spd <= 2700
          ? SPEED_OPTIONS[2]
          : spd >= 5000
            ? SPEED_OPTIONS[0]
            : { ...SPEED_OPTIONS[1], speechRate: 1.04 };
        speakCard(card, onlineSpeedCfg);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline, onlineRoom?.currentCardId, onlineRoom?.phase, onlineRoom?.winner]);

  const showCoinFx = (text, kind) => {
    const id = Date.now() + Math.random();
    setCoinFx({ id, text, kind });
    setTimeout(() => setCoinFx((c) => (c?.id === id ? null : c)), 1600);
  };

  /* --- ONLINE ROOM HANDLERS --- */
  const handleCreateOnlineRoom = ({ maxPlayers = 8, isPublic = true } = {}) => {
    if (!socket) return;
    const roomId = 'LT-' + Math.random().toString(36).substring(2, 6).toUpperCase();
    socket.emit(
      'createPartyRoom',
      {
        gameType: 'loteria',
        roomId,
        playerName,
        maxPlayers,
        isPublic,
        difficulty,
        options: { winMode, speedMs: speedCfg.ms, sharedPot, customStake },
        playerToken
      },
      (res) => {
        if (res?.success) {
          localStorage.setItem('conquian_active_room', JSON.stringify({ roomId, isBotMatch: false }));
          setRoom?.(res.room);
          addToast?.(`Sala de Lotería ${roomId} (${maxPlayers}P) creada.`, 'success');
        } else {
          addToast?.(res?.error || 'No se pudo crear la sala.', 'error');
        }
      }
    );
  };

  const handleJoinOnlineRoom = (code) => {
    if (!socket || !code) return addToast?.('Ingresa un código válido.', 'warning');
    socket.emit('joinRoom', { roomId: code, playerName, playerToken }, (res) => {
      if (res?.success) {
        localStorage.setItem('conquian_active_room', JSON.stringify({ roomId: code, isBotMatch: false }));
        setRoom?.(res.room);
        addToast?.(`Te uniste a la sala ${code}.`, 'success');
      } else {
        addToast?.(res?.error || 'No se pudo unir a la sala.', 'error');
      }
    });
  };

  const copyOnlineCode = () => {
    if (!onlineRoom?.id) return;
    navigator.clipboard?.writeText(onlineRoom.id).then(() => {
      setCopiedCode(true);
      addToast?.(`Código ${onlineRoom.id} copiado.`, 'success');
      setTimeout(() => setCopiedCode(false), 1800);
    }).catch(() => {});
  };

  /* --- LOCAL VS BOTS --- */
  const endRound = ({ winnerId, winnerName, reason }) => {
    if (!activeRef.current) return;
    activeRef.current = false;
    pendingAdvanceRef.current = null;
    speechRunIdRef.current += 1;
    clearLocalTimers();
    stopVoice();
    setPhase('finished');

    const isWin = winnerId === 'player';
    const isDraw = winnerId === 'empate';
    if (isWin) {
      onChangeCoins((prev) => prev + scaledReward);
      showCoinFx(`+${scaledReward}`, 'win');
      playSfx('conquian');
      onRecordGameResult({ won: true, draw: false, xpGain: scaledXp });
    } else if (isDraw) {
      onChangeCoins((prev) => prev + modeCfg.stake);
      showCoinFx(`+${modeCfg.stake}`, 'draw');
      playSfx('coin');
      onRecordGameResult({ won: false, draw: true, xpGain: 15 });
    } else {
      playSfx('lose');
      onRecordGameResult({ won: false, draw: false, xpGain: 15 });
    }
    setRoundResult({ winnerId, winnerName, reason });
  };

  const startRound = () => {
    pendingAdvanceRef.current = null;
    speechRunIdRef.current += 1;
    clearLocalTimers();
    stopVoice();

    const roundSpeedCfg = speedCfg;
    activeSpeedCfgRef.current = roundSpeedCfg;

    const needsRescue = coins < modeCfg.stake;
    onChangeCoins((prev) => {
      const base = prev < modeCfg.stake ? prev + 500 : prev;
      return base - modeCfg.stake;
    });
    if (needsRescue) {
      playSfx('coin');
      addToast?.('¡Rescate del banco! +500 🪙 para seguir jugando.', 'success');
    } else {
      showCoinFx(`-${modeCfg.stake}`, 'lose');
    }

    const freshDeck = createShuffledLoteriaDeck();
    const initialBots = Array.from({ length: botCount }, (_, idx) => ({
      id: `bot_${idx + 1}`,
      name: BOT_NAMES[idx],
      tabla: generateLoteriaTabla(),
      marked: new Set(),
      attention: 0.8 + (idx % 3) * 0.07
    }));

    const firstCard = freshDeck[0];
    const updatedBots = initialBots.map(b => {
      const idxOnBot = b.tabla.findIndex(c => c.id === firstCard.id);
      if (idxOnBot !== -1 && Math.random() < b.attention) b.marked.add(idxOnBot);
      return b;
    });

    activeRef.current = true;
    setDeck(freshDeck);
    setCalledCount(1);
    setMarkedIndices(new Set());
    setBotTables(updatedBots);
    setRoundResult(null);
    setPhase('playing');
    playSfx('deal');

    let stepIdx = 1;
    let botsSnapshot = updatedBots;

    const advanceCard = () => {
      if (!activeRef.current) return;
      if (stepIdx >= freshDeck.length) {
        endRound({
          winnerId: 'empate',
          winnerName: 'Mesa',
          reason: 'Se cantaron las 54 cartas sin que nadie gritara ¡Lotería!'
        });
        return;
      }

      const nextCard = freshDeck[stepIdx];
      stepIdx += 1;
      setCalledCount(stepIdx);
      playSfx('flip');

      let botWinner = null;
      botsSnapshot = botsSnapshot.map((bot) => {
        const nextMarked = new Set(bot.marked);
        const matchIdx = bot.tabla.findIndex(c => c.id === nextCard.id);
        if (matchIdx !== -1 && Math.random() < bot.attention) nextMarked.add(matchIdx);
        if (!botWinner && checkLoteriaWin(nextMarked, winMode)) {
          botWinner = { ...bot, marked: nextMarked };
        }
        return { ...bot, marked: nextMarked };
      });
      setBotTables(botsSnapshot);

      if (botWinner && !botClaimTimerRef.current) {
        const claimingBot = botWinner;
        botClaimTimerRef.current = setTimeout(() => {
          botClaimTimerRef.current = null;
          endRound({
            winnerId: claimingBot.id,
            winnerName: claimingBot.name,
            reason: `¡${claimingBot.name} completó "${modeCfg.label}" y gritó ¡Lotería! primero!`
          });
        }, 900);
      }

      if (activeRef.current) {
        speakCard(nextCard, roundSpeedCfg, advanceCard);
      }
    };

    speakCard(firstCard, roundSpeedCfg, advanceCard);
  };

  const handleToggleCell = (cellIdx, card) => {
    if (isOnline) {
      if (onlineRoom.isSpectator || onlineRoom.phase !== 'playing' || onlineRoom.winner) return;
      socket.emit('toggleLoteriaMark', { roomId: onlineRoom.id, cellIndex: cellIdx }, (res) => {
        if (res?.success) playSfx('select');
        else if (res?.error) {
          playSfx('error');
          addToast?.(res.error, 'warning');
        }
      });
      return;
    }

    if (phase !== 'playing') return;
    const localCalledSet = new Set(deck.slice(0, calledCount).map(c => c.id));
    if (!localCalledSet.has(card.id)) {
      playSfx('error');
      addToast?.(`Aún no cantan "${card.name}" — ¡espera al cantador!`, 'warning');
      return;
    }
    playSfx('select');
    setMarkedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(cellIdx)) next.delete(cellIdx);
      else next.add(cellIdx);
      return next;
    });
  };

  const handleClaimLoteria = () => {
    if (isOnline) {
      if (onlineRoom.isSpectator) return;
      socket.emit('claimLoteriaWin', { roomId: onlineRoom.id }, (res) => {
        if (res?.success) playSfx('conquian');
        else if (res?.error) {
          playSfx('error');
          addToast?.(res.error, 'warning');
        }
      });
      return;
    }

    if (phase !== 'playing') return;
    if (!checkLoteriaWin(markedIndices, winMode)) {
      playSfx('error');
      addToast?.(`Te falta completar "${modeCfg.label}" con tus frijolitos.`, 'warning');
      return;
    }
    endRound({
      winnerId: 'player',
      winnerName: playerName,
      reason: `¡${playerName} completó "${modeCfg.label}" y gritó ¡LOTERÍA!!`
    });
  };

  const openLoteriaGuide = () => {
    if (onOpenGuide) onOpenGuide('loteria');
    else setRulesOpen(true);
  };

  const LoteriaRules = (
    <AnimatePresence>
      {rulesOpen && (
        <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setRulesOpen(false)}>
          <motion.div className="modal-card glass rules-modal" initial={{ scale: 0.92 }} animate={{ scale: 1 }} onClick={(e) => e.stopPropagation()}>
            <div className="rules-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <BookOpen size={22} color="#fbbf24" />
                <h2 style={{ margin: 0 }}>Cómo Jugar Lotería Mexicana</h2>
              </div>
              <button className="ghost-icon-btn" onClick={() => setRulesOpen(false)}><X size={20} /></button>
            </div>
            <div className="rules-grid">
              <div className="rule-card">
                <h4>1. Corre y se va corriendo...</h4>
                <p>El cantador va sacando las <strong>54 cartas tradicionales</strong>. Pon un <strong>frijolito 🫘</strong> tocando las cartas de tu tabla que ya salieron.</p>
              </div>
              <div className="rule-card">
                <h4>2. Salas Online hasta 8 Jugadores</h4>
                <p>Juega en salas sincronizadas de hasta <strong>8 personas</strong> o contra bots y grita <strong>¡LOTERÍA!</strong> primero.</p>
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

  if (isOnline && !onlineRoom.isSpectator && onlineRoom.phase === 'lobby') {
    const myOnlineTabla = (onlineRoom.players?.[myId]?.tablaIds || []).map(id => CARD_BY_ID[id]).filter(Boolean);
    const isHost = myId === onlineRoom.hostId;
    return (
      <div className="app-container casino-hub-shell" data-theme={theme} data-table={equippedTable}>
        <OnlineWaitingRoom
          room={onlineRoom}
          myId={myId}
          onCopyCode={copyOnlineCode}
          copiedCode={copiedCode}
          onAddBot={() => socket.emit('addBotToRoom', { roomId: onlineRoom.id, difficulty })}
          onStartMatch={() => socket.emit('startLoteriaRoom', { roomId: onlineRoom.id, winMode, speedMs: speedCfg.ms, sharedPot, customStake }, (res) => {
            if (!res?.success && res?.error) addToast?.(res.error, 'warning');
          })}
          onLeaveRoom={onLeaveRoom}
          title="🎺 Sala Online de Lotería"
          extraControls={(
            <div className="loteria-lobby-grid" style={{ marginTop: '14px' }}>
              <div>
                {isHost && (
                  <>
                    <div className="section-label">Patrón para Ganar</div>
                    <div className="bot-count-pills" style={{ marginBottom: '10px' }}>
                      {LOTERIA_WIN_MODES.map(m => (
                        <button
                          key={m.id}
                          type="button"
                          className={`bot-count-pill ${winMode === m.id ? 'active' : ''}`}
                          onClick={() => setWinMode(m.id)}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                    <div className="section-label">Velocidad del Cantador</div>
                    <div className="bot-count-pills" style={{ marginBottom: '10px' }}>
                      {SPEED_OPTIONS.map(s => (
                        <button
                          key={s.id}
                          type="button"
                          className={`bot-count-pill ${speedId === s.id ? 'active' : ''}`}
                          onClick={() => setSpeedId(s.id)}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                    <div className="section-label">Pozo de Apuesta Online</div>
                    <div className="bot-count-pills" style={{ marginBottom: '8px' }}>
                      <button
                        type="button"
                        className={`bot-count-pill ${!sharedPot ? 'active' : ''}`}
                        onClick={() => setSharedPot(false)}
                      >
                        Premio Estándar
                      </button>
                      <button
                        type="button"
                        className={`bot-count-pill ${sharedPot ? 'active' : ''}`}
                        onClick={() => setSharedPot(true)}
                      >
                        💰 Pozo Compartido
                      </button>
                    </div>
                    {sharedPot && (
                      <div className="bot-count-pills">
                        {[20, 50, 100].map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            className={`bot-count-pill mini ${customStake === amt ? 'active' : ''}`}
                            onClick={() => setCustomStake(amt)}
                          >
                            🪙 {amt} c/u
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
              <div className="loteria-preview-wrap">
                <div className="loteria-preview-top">
                  <strong>Tu Tabla</strong>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {LOTERIA_TABLA_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        className="bot-count-pill mini"
                        onClick={() => socket.emit('setLoteriaTabla', { roomId: onlineRoom.id, tablaIds: preset.ids })}
                      >
                        {preset.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="btn btn-ghost"
                      style={{ padding: '4px 10px', fontSize: '0.8rem' }}
                      onClick={() => socket.emit('rerollLoteriaTabla', { roomId: onlineRoom.id })}
                    >
                      <RefreshCw size={13} /> Aleatoria
                    </button>
                  </div>
                </div>
                <div className="loteria-tabla mini">
                  {myOnlineTabla.map((c, idx) => (
                    <div key={`${c.id}-${idx}`} className="loteria-cell preview vintage-card" style={{ '--card-bg': c.bg, '--card-accent': c.accent }}>
                      <span className="loteria-cell-num" style={{ color: c.accent }}>{c.id}</span>
                      <LoteriaArtwork id={c.id} bg={c.bg} accent={c.accent} compact />
                      <span className="loteria-cell-name">{c.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        />
      </div>
    );
  }

  if (!isOnline && phase === 'lobby') {
    return (
      <div className="app-container casino-hub-shell" data-theme={theme} data-table={equippedTable}>
        {LoteriaRules}
        <div className="lobby lobby-scrollable">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="lobby-dashboard glass" style={{ maxWidth: '900px' }}>
            <div className="lobby-header">
              <div style={{ textAlign: 'left' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <button className="btn btn-ghost" style={{ padding: '6px 12px' }} onClick={onBackToHub}>
                    <ArrowLeft size={16} /> Juegos
                  </button>
                  <h1 className="lobby-title" style={{ margin: 0, fontSize: '2rem' }}>🎺 Lotería Mexicana</h1>
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '6px' }}>
                  54 cartas tradicionales contra bots o en Salas Online hasta 8 jugadores
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div className="stat-pill coins-pill"><span>🪙</span><strong>{coins}</strong></div>
                <button className="icon-btn" onClick={onOpenShop}><Palette size={18} color="#fbbf24" /></button>
                <button className="icon-btn" onClick={openLoteriaGuide} title="Guía y Reglas"><BookOpen size={18} /></button>
                <button className="icon-btn" onClick={onToggleMute}>{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
                <button className="icon-btn" onClick={onToggleTheme}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
              </div>
            </div>

            <div className="loteria-lobby-grid">
              <div className="section-block" style={{ margin: 0 }}>
                <div className="section-label">Patrón para Ganar</div>
                <div className="bot-count-pills" style={{ marginBottom: '12px' }}>
                  {LOTERIA_WIN_MODES.map(m => (
                    <button
                      key={m.id}
                      type="button"
                      className={`bot-count-pill ${winMode === m.id ? 'active' : ''}`}
                      onClick={() => setWinMode(m.id)}
                    >
                      {m.label} (🪙 {m.stake})
                    </button>
                  ))}
                </div>

                <div className="section-label">Bots en Mesa</div>
                <div className="bot-count-pills" style={{ marginBottom: '12px' }}>
                  {[1, 2, 3, 4, 5, 6, 7].map(n => (
                    <button
                      key={n}
                      type="button"
                      className={`bot-count-pill ${botCount === n ? 'active' : ''}`}
                      onClick={() => setBotCount(n)}
                    >
                      {n} {n === 1 ? 'Bot' : 'Bots'}
                    </button>
                  ))}
                </div>

                <div className="section-label">Velocidad del Cantador y Voz</div>
                <div className="bot-count-pills">
                  {SPEED_OPTIONS.map(s => (
                    <button
                      key={s.id}
                      type="button"
                      className={`bot-count-pill ${speedId === s.id ? 'active' : ''}`}
                      onClick={() => setSpeedId(s.id)}
                    >
                      {s.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`bot-count-pill ${voiceOn ? 'active' : ''}`}
                    onClick={() => setVoiceOn(v => !v)}
                  >
                    🗣️ Voz: {voiceOn ? 'Sí' : 'No'}
                  </button>
                </div>

                <button className="btn btn-gold" style={{ width: '100%', justifyContent: 'center', marginTop: '16px' }} onClick={startRound}>
                  <Sparkles size={18} />
                  ¡Corre y se va! vs Bots · Apuesta 🪙 {modeCfg.stake} · Premio 🪙 {scaledReward}
                </button>
              </div>

              <div className="loteria-preview-wrap">
                <div className="loteria-preview-top">
                  <strong>Tu Tabla Actual</strong>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ padding: '5px 10px', fontSize: '0.82rem' }}
                    onClick={() => { playSfx('select'); setPlayerTabla(generateLoteriaTabla()); }}
                  >
                    <RefreshCw size={14} /> Cambiar Tabla
                  </button>
                </div>
                <div className="loteria-tabla mini">
                  {playerTabla.map((c, idx) => (
                    <div key={`${c.id}-${idx}`} className="loteria-cell preview vintage-card" style={{ '--card-bg': c.bg, '--card-accent': c.accent }}>
                      <span className="loteria-cell-num" style={{ color: c.accent }}>{c.id}</span>
                      <LoteriaArtwork id={c.id} bg={c.bg} accent={c.accent} compact />
                      <span className="loteria-cell-name">{c.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {socket && (
              <div className="section-block" style={{ marginTop: '16px' }}>
                <OnlineRoomsPanel
                  socket={socket}
                  gameType="loteria"
                  maxPlayersOptions={[2, 3, 4, 6, 8]}
                  defaultMaxPlayers={8}
                  onCreateOnlineRoom={handleCreateOnlineRoom}
                  onJoinOnlineRoom={handleJoinOnlineRoom}
                  roomInput={roomInput}
                  onChangeRoomInput={onChangeRoomInput}
                  allowTurnTimer={false}
                  allowSeries={false}
                />
              </div>
            )}
          </motion.div>
        </div>
      </div>
    );
  }

  // Active Game Table (Unified Online OR Local)
  const selfOnline = isOnline ? onlineRoom.players?.[myId] : null;
  const displayTabla = isOnline
    ? (selfOnline?.tablaIds || []).map(id => CARD_BY_ID[id]).filter(Boolean)
    : playerTabla;
  const displayMarkedSet = isOnline
    ? new Set(selfOnline?.markedIndices || [])
    : markedIndices;
  const displayCalledCards = isOnline
    ? (onlineRoom.calledIds || []).map(id => CARD_BY_ID[id]).filter(Boolean)
    : deck.slice(0, calledCount);
  const displayCalledCount = displayCalledCards.length;
  const currentCard = displayCalledCards[displayCalledCards.length - 1] || null;
  const calledIdSet = new Set(displayCalledCards.map(c => c.id));
  const playerHasPattern = checkLoteriaWin(displayMarkedSet, isOnline ? onlineRoom.winMode : winMode);
  const displayRivals = isOnline
    ? Object.values(onlineRoom.players || {}).filter(p => p.id !== myId).map(p => ({ id: p.id, name: p.name, count: p.markedCount || 0, isBot: p.isBot }))
    : botTables.map(b => ({ id: b.id, name: b.name, count: b.marked.size, isBot: true }));

  const displayFinished = isOnline ? Boolean(onlineRoom.winner) : phase === 'finished';
  const isWin = isOnline ? onlineRoom.winner === myId : roundResult?.winnerId === 'player';
  const isDraw = isOnline ? onlineRoom.winner === 'empate' : roundResult?.winnerId === 'empate';
  const activeReward = isOnline ? onlineRoom.reward : scaledReward;

  return (
    <div className="app-container" data-theme={theme} data-table={equippedTable}>
      {LoteriaRules}
      <div className="game-table">
        <header className="top-bar glass" style={{ borderRadius: 0 }}>
          <div className="top-bar-left">
            {isOnline ? (
              <button className="btn btn-danger-soft" style={{ padding: '7px 12px' }} onClick={onLeaveRoom}>
                <LogOut size={16} /> <span className="hide-xs">Salir</span>
              </button>
            ) : (
              <button
                className="btn btn-ghost"
                style={{ padding: '7px 12px' }}
                onClick={() => {
                  pendingAdvanceRef.current = null;
                  speechRunIdRef.current += 1;
                  clearLocalTimers();
                  activeRef.current = false;
                  stopVoice();
                  setPhase('lobby');
                }}
              >
                <ArrowLeft size={16} /> <span className="hide-xs">Salir</span>
              </button>
            )}
            {isOnline && (
              <button className="room-code-pill" onClick={copyOnlineCode}>
                <span>Sala: <strong>{onlineRoom.id}</strong></span>
                {copiedCode ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
              </button>
            )}
            <strong style={{ color: 'var(--gold)' }}>🎺 Lotería • {modeCfg.label}</strong>
            <div className="coin-counter-wrap">
              <div className="stat-pill coins-pill"><span>🪙</span><strong>{coins}</strong></div>
              <AnimatePresence>
                {coinFx && (
                  <motion.span
                    key={coinFx.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: -16 }}
                    exit={{ opacity: 0 }}
                    className={`coin-popup ${coinFx.kind === 'lose' ? 'coin-loss' : ''}`}
                  >
                    {coinFx.text} 🪙
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="top-bar-right">
            {isOnline && onlineRoom.sharedPot && (
              <span className="count-chip near-win-chip">💰 Pozo: 🪙 {onlineRoom.pot || activeReward}</span>
            )}
            <span className="count-chip score-chip">Cartas: {displayCalledCount} / 54</span>
            <button className="icon-btn" onClick={onOpenShop}><Palette size={17} color="#fbbf24" /></button>
            <button className="icon-btn" onClick={openLoteriaGuide}><BookOpen size={17} /></button>
            <button className="icon-btn" onClick={onToggleMute}>{muted ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>
            <button className="icon-btn" onClick={onToggleTheme}>{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
          </div>
        </header>

        {isOnline && <TableSocialBar socket={socket} room={onlineRoom} compact />}

        <AnimatePresence>
          {displayFinished && (
            <motion.div className="modal-backdrop gameover-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <VictoryConfetti active={isWin} />
              <motion.div className="modal-card glass gameover-card" initial={{ scale: 0.9 }} animate={{ scale: 1 }}>
                <div className="gameover-badge"><Trophy size={40} color={isWin ? '#fbbf24' : '#94a3b8'} /></div>
                <h1 style={{ fontSize: '2.4rem', color: isWin ? '#10b981' : isDraw ? '#eab308' : '#ef4444' }}>
                  {isWin ? '¡LOTERÍA!' : isDraw ? 'EMPATE' : 'TE GANARON'}
                </h1>
                <p style={{ color: 'var(--text-muted)', marginBottom: '16px' }}>
                  {isOnline ? onlineRoom.winReason : roundResult?.reason}
                </p>
                <div className="gameover-rewards">
                  <div className="reward-box">
                    <span className="reward-label">Monedas</span>
                    <strong style={{ color: isWin ? '#fbbf24' : isDraw ? '#eab308' : '#f87171' }}>
                      🪙 {isOnline
                        ? (isWin ? `+${onlineRoom.reward}` : isDraw ? `+${onlineRoom.stake}` : `-${onlineRoom.stake}`)
                        : (isWin ? `+${scaledReward}` : isDraw ? `+${modeCfg.stake}` : `-${modeCfg.stake}`)}
                    </strong>
                  </div>
                  <div className="reward-box">
                    <span className="reward-label">Experiencia</span>
                    <strong style={{ color: '#60a5fa' }}>
                      ✨ +{isOnline ? (isWin ? onlineRoom.xpWin : onlineRoom.xpLoss) : (isWin ? scaledXp : 15)} XP
                    </strong>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '18px' }}>
                  {isOnline ? (
                    <>
                      {!onlineRoom.isSpectator && (
                        <button className="btn btn-gold" onClick={() => socket.emit('startLoteriaRoom', { roomId: onlineRoom.id })}>
                          <RotateCcw size={16} /> Jugar Otra
                        </button>
                      )}
                      <button className="btn btn-ghost" onClick={onLeaveRoom}>Salir de Sala</button>
                    </>
                  ) : (
                    <>
                      <button className="btn btn-gold" onClick={startRound}><RotateCcw size={16} /> Jugar Otra</button>
                      <button className="btn btn-ghost" onClick={() => setPhase('lobby')}>Cambiar Tabla</button>
                    </>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="loteria-layout">
          <div className="loteria-sidebar">
            <div className="loteria-caller glass">
              <div className="siete-zone-header" style={{ width: '100%' }}>
                <span>🎺 Cantador</span>
                <span className="count-chip">Quedan {54 - displayCalledCount}</span>
              </div>

              {currentCard && (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentCard.id}
                    initial={{ opacity: 0, scale: 0.84, rotateY: -75 }}
                    animate={{ opacity: 1, scale: 1, rotateY: 0 }}
                    exit={{ opacity: 0, scale: 0.86, rotateY: 55 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                    className="loteria-called-card vintage-card"
                    style={{ '--card-bg': currentCard.bg, '--card-accent': currentCard.accent }}
                  >
                    <span className="loteria-card-id" style={{ color: currentCard.accent }}>#{currentCard.id}</span>
                    <LoteriaArtwork id={currentCard.id} bg={currentCard.bg} accent={currentCard.accent} />
                    <strong className="loteria-card-title">{currentCard.name}</strong>
                    <span className="loteria-card-verso">&ldquo;{currentCard.verso}&rdquo;</span>
                  </motion.div>
                </AnimatePresence>
              )}

              {displayCalledCards.length > 1 && (
                <div className="loteria-history">
                  {displayCalledCards.slice(-7, -1).reverse().map((c) => (
                    <span key={c.id} className="loteria-hist-pill" title={c.name}>
                      {c.emoji} {c.name}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="loteria-bots-panel glass">
              <div className="siete-zone-header">
                <span><Bot size={15} /> Rivales en Mesa</span>
                <span className="count-chip">{displayRivals.length}</span>
              </div>
              {displayRivals.map((rv) => (
                <div key={rv.id} className="loteria-bot-row">
                  <span>{rv.isBot ? '🤖' : '👤'} {rv.name}</span>
                  <span className="count-chip score-chip">{rv.count} / 16 🫘</span>
                </div>
              ))}
            </div>
          </div>

          <div className="loteria-main glass">
            {isOnline && onlineRoom.isSpectator ? (
              <div className="siete-placeholder" style={{ minHeight: '260px', textAlign: 'center', padding: '24px' }}>
                <div>
                  <strong style={{ display: 'block', color: 'var(--gold)', marginBottom: '6px' }}>👁️ Modo Espectador</strong>
                  <span>Siguiendo el cantador y el avance en vivo de la mesa ({displayCalledCount}/54 cartas).</span>
                </div>
              </div>
            ) : (
              <>
                <div className="siete-zone-header">
                  <span>🙋 Tabla de {playerName} — Toca las cartas cantadas</span>
                  <span className="count-chip selected-chip">{displayMarkedSet.size} / 16 🫘</span>
                </div>

                <div className="action-bar loteria-claim-bar glass" style={{ marginBottom: '4px', justifyContent: 'center' }}>
                  <button
                    type="button"
                    className={`btn btn-gold ${playerHasPattern ? 'pulse-btn' : ''}`}
                    disabled={!playerHasPattern}
                    style={{ opacity: playerHasPattern ? 1 : 0.45 }}
                    onClick={handleClaimLoteria}
                  >
                    <Coins size={18} />
                    🎺 ¡GRITAR LOTERÍA! (+🪙 {activeReward})
                  </button>
                </div>

                <div className="loteria-tabla">
                  {displayTabla.map((c, idx) => {
                    const isMarked = displayMarkedSet.has(idx);
                    const isCalled = calledIdSet.has(c.id);
                    return (
                      <button
                        key={`${c.id}-${idx}`}
                        type="button"
                        className={`loteria-cell vintage-card ${isMarked ? 'marked' : ''} ${isCalled && !isMarked ? 'called-hint' : ''}`}
                        style={{ '--card-bg': c.bg, '--card-accent': c.accent }}
                        onClick={() => handleToggleCell(idx, c)}
                      >
                        <span className="loteria-cell-num" style={{ color: c.accent }}>{c.id}</span>
                        <LoteriaArtwork id={c.id} bg={c.bg} accent={c.accent} compact />
                        <span className="loteria-cell-name">{c.name}</span>
                        <AnimatePresence>
                          {isMarked && (
                            <motion.span
                              key="bean"
                              initial={{ scale: 2.1, opacity: 0, rotate: -20 }}
                              animate={{ scale: 1, opacity: 1, rotate: 0 }}
                              exit={{ scale: 0.4, opacity: 0 }}
                              transition={{ type: 'spring', stiffness: 420, damping: 20 }}
                              className="loteria-bean"
                            >
                              <LoteriaBeanStamp markerId={equippedLoteriaMarker} />
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
