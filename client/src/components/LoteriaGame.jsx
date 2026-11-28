import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Coins,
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
import {
  LOTERIA_WIN_MODES,
  checkLoteriaWin,
  createShuffledLoteriaDeck,
  generateLoteriaTabla
} from '../utils/mexicanGames';

const BOT_NAMES = ['Bot Lupita', 'Bot Pancho', 'Bot Valentina', 'Bot Emiliano', 'Bot Frida'];
const SPEED_OPTIONS = [
  { id: 'slow', label: 'Lento', ms: 3400 },
  { id: 'normal', label: 'Normal', ms: 2400 },
  { id: 'fast', label: 'Rápido', ms: 1550 }
];

export const LoteriaGame = ({
  playerName,
  theme,
  onToggleTheme,
  muted,
  onToggleMute,
  coins,
  onChangeCoins,
  onRecordGameResult,
  onOpenShop,
  onBackToHub,
  equippedTable = 'emerald',
  addToast
}) => {
  const [phase, setPhase] = useState('lobby'); // lobby | playing | finished
  const [winMode, setWinMode] = useState('linea');
  const [botCount, setBotCount] = useState(3);
  const [speedId, setSpeedId] = useState('normal');
  const [voiceOn, setVoiceOn] = useState(true);

  const [playerTabla, setPlayerTabla] = useState(() => generateLoteriaTabla());
  const [markedIndices, setMarkedIndices] = useState(() => new Set());
  const [deck, setDeck] = useState([]);
  const [calledCount, setCalledCount] = useState(0);
  const [botTables, setBotTables] = useState([]);
  const [roundResult, setRoundResult] = useState(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [coinFx, setCoinFx] = useState(null);

  const timerRef = useRef(null);
  const botClaimTimerRef = useRef(null);
  const activeRef = useRef(false);

  const stopVoice = () => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (botClaimTimerRef.current) clearTimeout(botClaimTimerRef.current);
      stopVoice();
    };
  }, []);

  const modeCfg = LOTERIA_WIN_MODES.find(m => m.id === winMode) || LOTERIA_WIN_MODES[0];
  const speedCfg = SPEED_OPTIONS.find(s => s.id === speedId) || SPEED_OPTIONS[1];
  const scaledReward = Math.round(modeCfg.reward * (1 + (botCount - 1) * 0.3));
  const scaledXp = Math.round(modeCfg.xp * (1 + (botCount - 1) * 0.2));

  const speakCard = (card) => {
    if (!voiceOn || muted || typeof window === 'undefined' || !window.speechSynthesis || !card) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(`${card.name}. ${card.verso}`);
      utter.lang = 'es-MX';
      utter.rate = 1.05;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore browser TTS unavailability
    }
  };

  const showCoinFx = (text, kind) => {
    const id = Date.now() + Math.random();
    setCoinFx({ id, text, kind });
    setTimeout(() => setCoinFx((c) => (c?.id === id ? null : c)), 1600);
  };

  const endRound = ({ winnerId, winnerName, reason }) => {
    if (!activeRef.current) return;
    activeRef.current = false;
    if (timerRef.current) clearInterval(timerRef.current);
    if (botClaimTimerRef.current) clearTimeout(botClaimTimerRef.current);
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
    if (timerRef.current) clearInterval(timerRef.current);
    if (botClaimTimerRef.current) clearTimeout(botClaimTimerRef.current);
    stopVoice();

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

    // Call first card immediately
    const firstCard = freshDeck[0];
    const updatedBots = initialBots.map(b => {
      const idxOnBot = b.tabla.findIndex(c => c.id === firstCard.id);
      if (idxOnBot !== -1 && Math.random() < b.attention) {
        b.marked.add(idxOnBot);
      }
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
    speakCard(firstCard);

    let stepIdx = 1;
    let botsSnapshot = updatedBots;

    timerRef.current = setInterval(() => {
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
      speakCard(nextCard);

      let botWinner = null;
      botsSnapshot = botsSnapshot.map((bot) => {
        const nextMarked = new Set(bot.marked);
        const matchIdx = bot.tabla.findIndex(c => c.id === nextCard.id);
        if (matchIdx !== -1 && Math.random() < bot.attention) {
          nextMarked.add(matchIdx);
        }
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
    }, speedCfg.ms);
  };

  const calledCards = deck.slice(0, calledCount);
  const currentCard = calledCards[calledCards.length - 1] || null;
  const calledIdSet = new Set(calledCards.map(c => c.id));
  const playerHasPattern = checkLoteriaWin(markedIndices, winMode);

  const handleToggleCell = (cellIdx, card) => {
    if (phase !== 'playing') return;
    if (!calledIdSet.has(card.id)) {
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
    if (phase !== 'playing') return;
    if (!playerHasPattern) {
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
                <p>El cantador va sacando las <strong>54 cartas tradicionales</strong> con sus versos (¡y voz opcional!). Pon un <strong>frijolito 🫘</strong> tocando las cartas de tu tabla que ya salieron.</p>
              </div>
              <div className="rule-card">
                <h4>2. ¡Grita Lotería!</h4>
                <p>Cuando formes el patrón elegido (<strong>Línea, 4 Esquinas, Centro o Tabla Llena</strong>), pulsa el botón dorado <strong>¡LOTERÍA!</strong> antes que los bots.</p>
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

  if (phase === 'lobby') {
    return (
      <div className="app-container" data-theme={theme} data-table={equippedTable}>
        {LoteriaRules}
        <div className="lobby lobby-scrollable">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="lobby-dashboard glass" style={{ maxWidth: '880px' }}>
            <div className="lobby-header">
              <div style={{ textAlign: 'left' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <button className="btn btn-ghost" style={{ padding: '6px 12px' }} onClick={onBackToHub}>
                    <ArrowLeft size={16} /> Juegos
                  </button>
                  <h1 className="lobby-title" style={{ margin: 0, fontSize: '2rem' }}>🎺 Lotería Mexicana</h1>
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '6px' }}>
                  Elige tu tabla de 16 cartas, patrón de victoria y compite contra los bots
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div className="stat-pill coins-pill"><span>🪙</span><strong>{coins}</strong></div>
                <button className="icon-btn" onClick={onOpenShop}><Palette size={18} color="#fbbf24" /></button>
                <button className="icon-btn" onClick={() => setRulesOpen(true)}><BookOpen size={18} /></button>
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
                  {[1, 2, 3, 5].map(n => (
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

                <button
                  className="btn btn-gold"
                  style={{ width: '100%', justifyContent: 'center', marginTop: '16px' }}
                  onClick={startRound}
                >
                  <Sparkles size={18} />
                  ¡Corre y se va! · Apuesta 🪙 {modeCfg.stake} · Premio 🪙 {scaledReward}
                </button>
              </div>

              <div className="loteria-preview-wrap">
                <div className="loteria-preview-top">
                  <strong>Tu Tabla Actual</strong>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ padding: '5px 10px', fontSize: '0.82rem' }}
                    onClick={() => {
                      playSfx('select');
                      setPlayerTabla(generateLoteriaTabla());
                    }}
                  >
                    <RefreshCw size={14} /> Cambiar Tabla
                  </button>
                </div>
                <div className="loteria-tabla mini">
                  {playerTabla.map((c, idx) => (
                    <div
                      key={`${c.id}-${idx}`}
                      className="loteria-cell preview"
                      style={{ background: c.bg, borderColor: c.accent }}
                    >
                      <span className="loteria-cell-num" style={{ color: c.accent }}>{c.id}</span>
                      <span className="loteria-cell-emoji">{c.emoji}</span>
                      <span className="loteria-cell-name">{c.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  const isWin = roundResult?.winnerId === 'player';
  const isDraw = roundResult?.winnerId === 'empate';

  return (
    <div className="app-container" data-theme={theme} data-table={equippedTable}>
      {LoteriaRules}
      <div className="game-table">
        <header className="top-bar glass" style={{ borderRadius: 0 }}>
          <div className="top-bar-left">
            <button
              className="btn btn-ghost"
              style={{ padding: '7px 12px' }}
              onClick={() => {
                if (timerRef.current) clearInterval(timerRef.current);
                activeRef.current = false;
                stopVoice();
                setPhase('lobby');
              }}
            >
              <ArrowLeft size={16} /> <span className="hide-xs">Salir</span>
            </button>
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
            <span className="count-chip score-chip">Cartas: {calledCount} / 54</span>
            <button className="icon-btn" onClick={onOpenShop}><Palette size={17} color="#fbbf24" /></button>
            <button className="icon-btn" onClick={() => setRulesOpen(true)}><BookOpen size={17} /></button>
            <button className="icon-btn" onClick={onToggleMute}>{muted ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>
            <button className="icon-btn" onClick={onToggleTheme}>{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
          </div>
        </header>

        <AnimatePresence>
          {phase === 'finished' && roundResult && (
            <motion.div className="modal-backdrop gameover-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.div className="modal-card glass gameover-card" initial={{ scale: 0.9 }} animate={{ scale: 1 }}>
                <div className="gameover-badge"><Trophy size={40} color={isWin ? '#fbbf24' : '#94a3b8'} /></div>
                <h1 style={{ fontSize: '2.4rem', color: isWin ? '#10b981' : isDraw ? '#eab308' : '#ef4444' }}>
                  {isWin ? '¡LOTERÍA!' : isDraw ? 'EMPATE' : 'TE GANARON'}
                </h1>
                <p style={{ color: 'var(--text-muted)', marginBottom: '16px' }}>{roundResult.reason}</p>
                <div className="gameover-rewards">
                  <div className="reward-box">
                    <span className="reward-label">Monedas</span>
                    <strong style={{ color: isWin ? '#fbbf24' : isDraw ? '#eab308' : '#f87171' }}>
                      🪙 {isWin ? `+${scaledReward}` : isDraw ? `+${modeCfg.stake}` : `-${modeCfg.stake}`}
                    </strong>
                  </div>
                  <div className="reward-box">
                    <span className="reward-label">Experiencia</span>
                    <strong style={{ color: '#60a5fa' }}>✨ +{isWin ? scaledXp : 15} XP</strong>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '18px' }}>
                  <button className="btn btn-gold" onClick={startRound}><RotateCcw size={16} /> Jugar Otra</button>
                  <button className="btn btn-ghost" onClick={() => setPhase('lobby')}>Cambiar Tabla</button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="loteria-layout">
          {/* LEFT: CANTADOR + BOTS */}
          <div className="loteria-sidebar">
            <div className="loteria-caller glass">
              <div className="siete-zone-header" style={{ width: '100%' }}>
                <span>🎺 Cantador</span>
                <span className="count-chip">Quedan {54 - calledCount}</span>
              </div>

              {currentCard && (
                <motion.div
                  key={currentCard.id}
                  initial={{ opacity: 0, scale: 0.86, rotate: -3 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  className="loteria-called-card"
                  style={{ background: currentCard.bg, borderColor: currentCard.accent }}
                >
                  <span className="loteria-card-id" style={{ color: currentCard.accent }}>#{currentCard.id}</span>
                  <span className="loteria-card-emoji">{currentCard.emoji}</span>
                  <strong className="loteria-card-title">{currentCard.name}</strong>
                  <span className="loteria-card-verso">&ldquo;{currentCard.verso}&rdquo;</span>
                </motion.div>
              )}

              {calledCards.length > 1 && (
                <div className="loteria-history">
                  {calledCards.slice(-7, -1).reverse().map((c) => (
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
                <span className="count-chip">{botCount} bots</span>
              </div>
              {botTables.map((bot) => (
                <div key={bot.id} className="loteria-bot-row">
                  <span>🤖 {bot.name}</span>
                  <span className="count-chip score-chip">{bot.marked.size} / 16 🫘</span>
                </div>
              ))}
            </div>
          </div>

          {/* RIGHT: INTERACTIVE PLAYER TABLA */}
          <div className="loteria-main glass">
            <div className="siete-zone-header">
              <span>🙋 Tabla de {playerName} — Toca las cartas cantadas</span>
              <span className="count-chip selected-chip">{markedIndices.size} / 16 🫘</span>
            </div>

            <div className="loteria-tabla">
              {playerTabla.map((c, idx) => {
                const isMarked = markedIndices.has(idx);
                const isCalled = calledIdSet.has(c.id);
                return (
                  <button
                    key={`${c.id}-${idx}`}
                    type="button"
                    className={`loteria-cell ${isMarked ? 'marked' : ''} ${isCalled && !isMarked ? 'called-hint' : ''}`}
                    style={{ background: c.bg, borderColor: c.accent }}
                    onClick={() => handleToggleCell(idx, c)}
                  >
                    <span className="loteria-cell-num" style={{ color: c.accent }}>{c.id}</span>
                    <span className="loteria-cell-emoji">{c.emoji}</span>
                    <span className="loteria-cell-name">{c.name}</span>
                    {isMarked && <span className="loteria-bean">🫘</span>}
                  </button>
                );
              })}
            </div>

            <div className="action-bar" style={{ marginTop: '12px', justifyContent: 'center' }}>
              <button
                type="button"
                className={`btn btn-gold ${playerHasPattern ? 'pulse-btn' : ''}`}
                disabled={!playerHasPattern}
                style={{ opacity: playerHasPattern ? 1 : 0.45, fontSize: '1.08rem', padding: '12px 24px' }}
                onClick={handleClaimLoteria}
              >
                <Coins size={18} />
                🎺 ¡GRITAR LOTERÍA! (+🪙 {scaledReward})
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
