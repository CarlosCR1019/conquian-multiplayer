import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Coins,
  Moon,
  Palette,
  RotateCcw,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { playSfx } from '../audio';
import { EnglishCard } from './EnglishCard';
import {
  createEnglishDeck,
  getHiLoMultipliers,
  getRankLabel
} from '../utils/englishDeckGames';

const BET_CHIPS = [10, 25, 50, 100];

export const HiLoGame = ({
  theme,
  onToggleTheme,
  muted,
  onToggleMute,
  coins,
  onChangeCoins,
  onRecordGameResult,
  onOpenShop,
  onOpenGuide,
  onBackToHub,
  equippedBack = 'classic',
  equippedTable = 'emerald',
  addToast
}) => {
  const [bet, setBet] = useState(25);
  const [phase, setPhase] = useState('betting'); // betting | playing | finished
  const [deck, setDeck] = useState([]);
  const [currentCard, setCurrentCard] = useState(null);
  const [previousCard, setPreviousCard] = useState(null);
  const [pot, setPot] = useState(0);
  const [streak, setStreak] = useState(0);
  const [statusMsg, setStatusMsg] = useState('Elige tu apuesta para comenzar la racha');
  const [rulesOpen, setRulesOpen] = useState(false);
  const [coinFx, setCoinFx] = useState(null);

  const showCoinFx = (text, kind) => {
    const id = Date.now() + Math.random();
    setCoinFx({ id, text, kind });
    setTimeout(() => setCoinFx((c) => (c?.id === id ? null : c)), 1600);
  };

  const startStreak = () => {
    const committed = bet;
    const needsRescue = coins < committed;
    onChangeCoins((prev) => {
      const base = prev < committed ? prev + 500 : prev;
      return base - committed;
    });
    if (needsRescue) {
      playSfx('coin');
      addToast?.('¡Rescate del banco! +500 🪙 para jugar.', 'success');
    } else {
      showCoinFx(`-${committed}`, 'lose');
    }

    const d = createEnglishDeck();
    const first = d.shift();
    setDeck(d);
    setCurrentCard(first);
    setPreviousCard(null);
    setPot(committed);
    setStreak(0);
    setPhase('playing');
    setStatusMsg(`Carta actual: ${getRankLabel(first.rank)} — ¿La siguiente será Mayor o Menor?`);
    playSfx('deal');
  };

  const handleGuess = (dir) => {
    if (phase !== 'playing' || !currentCard) return;

    const pool = deck.length > 0 ? [...deck] : createEnglishDeck().filter(c => c.id !== currentCard.id);
    const nextCard = pool.shift();
    const { highMult, lowMult } = getHiLoMultipliers(currentCard.rank);
    const mult = dir === 'high' ? highMult : lowMult;

    setDeck(pool);
    setPreviousCard(currentCard);
    setCurrentCard(nextCard);
    playSfx('flip');

    if (nextCard.rank === currentCard.rank) {
      setStatusMsg(`Empate en ${getRankLabel(nextCard.rank)} — Tu bote (🪙 ${pot}) sigue vivo.`);
      playSfx('select');
      return;
    }

    const isRight = dir === 'high' ? nextCard.rank > currentCard.rank : nextCard.rank < currentCard.rank;
    if (isRight) {
      const nextPot = Math.max(pot + 1, Math.round(pot * mult));
      const nextStreak = streak + 1;
      setPot(nextPot);
      setStreak(nextStreak);
      setStatusMsg(`¡Acertaste (${mult}x)! Bote actual: 🪙 ${nextPot} (Racha: ${nextStreak})`);
      playSfx('coin');
    } else {
      setPot(0);
      setPhase('finished');
      setStatusMsg(`Fallaste: salió ${getRankLabel(nextCard.rank)}. Fin de la racha.`);
      playSfx('lose');
      onRecordGameResult({ won: false, draw: false, xpGain: 8 + streak * 4 });
    }
  };

  const handleCashOut = () => {
    if (phase !== 'playing' || streak === 0 || pot <= 0) return;
    onChangeCoins((prev) => prev + pot);
    showCoinFx(`+${pot}`, 'win');
    setPhase('finished');
    setStatusMsg(`💰 ¡Cobraste 🪙 ${pot} con una racha de ${streak}!`);
    playSfx('win');
    onRecordGameResult({ won: true, draw: false, xpGain: 15 + streak * 10 });
  };

  const mults = currentCard ? getHiLoMultipliers(currentCard.rank) : { canHigh: true, canLow: true, highMult: 1.5, lowMult: 1.5 };

  return (
    <div className="app-container" data-theme={theme} data-table={equippedTable}>
      <div className="game-table">
        <header className="top-bar glass" style={{ borderRadius: 0 }}>
          <div className="top-bar-left">
            <button className="btn btn-ghost" style={{ padding: '7px 12px' }} onClick={onBackToHub}>
              <ArrowLeft size={16} /> <span className="hide-xs">Juegos</span>
            </button>
            <strong style={{ color: 'var(--gold)' }}>📈 Mayor o Menor (Hi-Lo)</strong>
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
            <button className="icon-btn" onClick={onOpenShop}><Palette size={17} color="#fbbf24" /></button>
            <button className="icon-btn" onClick={() => (onOpenGuide ? onOpenGuide('hilo') : setRulesOpen(true))}><BookOpen size={17} /></button>
            <button className="icon-btn" onClick={onToggleMute}>{muted ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>
            <button className="icon-btn" onClick={onToggleTheme}>{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
          </div>
        </header>

        <AnimatePresence>
          {rulesOpen && (
            <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setRulesOpen(false)}>
              <motion.div className="modal-card glass rules-modal" initial={{ scale: 0.92 }} animate={{ scale: 1 }} onClick={(e) => e.stopPropagation()}>
                <div className="rules-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <BookOpen size={22} color="#fbbf24" />
                    <h2 style={{ margin: 0 }}>Cómo Jugar Mayor o Menor</h2>
                  </div>
                  <button className="ghost-icon-btn" onClick={() => setRulesOpen(false)}><X size={20} /></button>
                </div>
                <div className="rules-grid">
                  <div className="rule-card">
                    <h4>Orden de Cartas</h4>
                    <p>El <strong>2 es la menor</strong> y el <strong>As (A) es la mayor</strong>. Cada acierto multiplica tu bote acumulado.</p>
                  </div>
                  <div className="rule-card">
                    <h4>Cobra Cuando Quieras</h4>
                    <p>Las jugadas más arriesgadas pagan multiplicadores más altos (hasta <strong>6x</strong>). Pulsa <strong>Cobrar Bote</strong> en cualquier momento tras acertar.</p>
                  </div>
                </div>
                <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
                  <button className="btn btn-gold" onClick={() => setRulesOpen(false)}>¡Entendido!</button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="siete-board" style={{ maxWidth: '720px' }}>
          <div className="action-banner-slot">
            <div className="action-banner">{statusMsg}</div>
          </div>

          <div className="siete-zone glass" style={{ alignItems: 'center', justifyContent: 'center', minHeight: '250px' }}>
            <div className="siete-zone-header" style={{ width: '100%' }}>
              <span>Racha: <strong>🔥 {streak}</strong></span>
              <span className="siete-pot-pill" style={{ padding: '4px 12px', fontSize: '0.9rem' }}>
                <Trophy size={14} color="#fbbf24" /> Bote: <strong>🪙 {pot}</strong>
              </span>
            </div>

            <div className="siete-cards-row" style={{ gap: '24px' }}>
              {previousCard && (
                <div className="escoba-card-wrap" style={{ opacity: 0.6 }}>
                  <span className="count-chip" style={{ marginBottom: '6px' }}>Anterior</span>
                  <EnglishCard card={previousCard} compact={true} />
                </div>
              )}

              {currentCard ? (
                <>
                  <div className="escoba-card-wrap">
                    <span className="count-chip score-chip" style={{ marginBottom: '6px' }}>Carta Actual</span>
                    <EnglishCard card={currentCard} highlighted={phase === 'playing'} />
                  </div>
                  <div className="escoba-card-wrap" style={{ opacity: 0.92 }}>
                    <span className="count-chip" style={{ marginBottom: '6px' }}>Mazo ({deck.length})</span>
                    <EnglishCard faceDown={true} cardBack={equippedBack} compact={true} />
                  </div>
                </>
              ) : (
                <div className="siete-placeholder">Selecciona tu apuesta y pulsa &ldquo;Empezar Racha&rdquo;</div>
              )}
            </div>
          </div>

          {(phase === 'betting' || phase === 'finished') && (
            <div className="siete-center">
              <div className="chip-selector">
                {BET_CHIPS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    className={`poker-chip ${bet === val ? 'active' : ''}`}
                    onClick={() => { playSfx('select'); setBet(val); }}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="action-bar glass" style={{ margin: 0 }}>
            {phase === 'playing' ? (
              <>
                <button
                  className="btn btn-emerald"
                  disabled={!mults.canHigh}
                  style={{ opacity: mults.canHigh ? 1 : 0.4 }}
                  onClick={() => handleGuess('high')}
                >
                  <ArrowUp size={16} /> Mayor ({mults.highMult}x)
                </button>
                <button
                  className="btn"
                  disabled={!mults.canLow}
                  style={{ opacity: mults.canLow ? 1 : 0.4 }}
                  onClick={() => handleGuess('low')}
                >
                  <ArrowDown size={16} /> Menor ({mults.lowMult}x)
                </button>
                <button
                  className={`btn btn-gold ${streak > 0 ? 'pulse-btn' : ''}`}
                  disabled={streak === 0}
                  style={{ opacity: streak > 0 ? 1 : 0.45 }}
                  onClick={handleCashOut}
                >
                  <Coins size={16} /> Cobrar 🪙 {pot}
                </button>
              </>
            ) : (
              <button className="btn btn-gold" onClick={startStreak}>
                {phase === 'finished' ? <RotateCcw size={16} /> : <Coins size={16} />}
                Empezar Racha (🪙 {bet})
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
