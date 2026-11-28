import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  Coins,
  Moon,
  Palette,
  RefreshCw,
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
  JACKS_OR_BETTER_PAYTABLE,
  createEnglishDeck,
  evaluateJacksOrBetter
} from '../utils/englishDeckGames';

const BET_CHIPS = [10, 25, 50, 100];

export const VideoPokerGame = ({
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
  const [activeBet, setActiveBet] = useState(25);
  const [phase, setPhase] = useState('betting'); // betting | holding | finished
  const [deck, setDeck] = useState([]);
  const [hand, setHand] = useState([]);
  const [heldIndices, setHeldIndices] = useState([]);
  const [evalResult, setEvalResult] = useState(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [coinFx, setCoinFx] = useState(null);

  const showCoinFx = (text, kind) => {
    const id = Date.now() + Math.random();
    setCoinFx({ id, text, kind });
    setTimeout(() => setCoinFx((c) => (c?.id === id ? null : c)), 1600);
  };

  const dealHand = () => {
    const committed = bet;
    const needsRescue = coins < committed;
    onChangeCoins((prev) => {
      const base = prev < committed ? prev + 500 : prev;
      return base - committed;
    });
    if (needsRescue) {
      playSfx('coin');
      addToast?.('¡Rescate del banco! +500 🪙 para seguir jugando.', 'success');
    } else {
      showCoinFx(`-${committed}`, 'lose');
    }

    const d = createEnglishDeck();
    const initialFive = d.splice(0, 5);
    setActiveBet(committed);
    setDeck(d);
    setHand(initialFive);
    setHeldIndices([]);
    setEvalResult(null);
    setPhase('holding');
    playSfx('deal');
  };

  const toggleHold = (idx) => {
    if (phase !== 'holding') return;
    playSfx('select');
    setHeldIndices((prev) =>
      prev.includes(idx) ? prev.filter(i => i !== idx) : [...prev, idx]
    );
  };

  const drawReplacements = () => {
    if (phase !== 'holding') return;
    const d = [...deck];
    const finalHand = hand.map((card, idx) => (
      heldIndices.includes(idx) ? card : (d.shift() || card)
    ));

    const res = evaluateJacksOrBetter(finalHand);
    const payout = activeBet * res.multiplier;
    const won = payout > 0;

    if (payout > 0) {
      onChangeCoins((prev) => prev + payout);
      showCoinFx(`+${payout}`, 'win');
      playSfx(res.multiplier >= 25 ? 'conquian' : 'win');
    } else {
      playSfx('lose');
    }

    setDeck(d);
    setHand(finalHand);
    setEvalResult({ ...res, payout });
    setPhase('finished');
    onRecordGameResult({
      won,
      draw: false,
      xpGain: won ? 20 + res.multiplier : 8
    });
  };

  const liveEval = hand.length === 5 ? evaluateJacksOrBetter(hand) : null;

  return (
    <div className="app-container" data-theme={theme} data-table={equippedTable}>
      <div className="game-table">
        <header className="top-bar glass" style={{ borderRadius: 0 }}>
          <div className="top-bar-left">
            <button className="btn btn-ghost" style={{ padding: '7px 12px' }} onClick={onBackToHub}>
              <ArrowLeft size={16} /> <span className="hide-xs">Juegos</span>
            </button>
            <strong style={{ color: 'var(--gold)' }}>🎰 Video Poker (Jacks or Better)</strong>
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
            <button className="icon-btn" onClick={() => (onOpenGuide ? onOpenGuide('videopoker') : setRulesOpen(true))}><BookOpen size={17} /></button>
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
                    <h2 style={{ margin: 0 }}>Video Poker — Jotas o Mejor</h2>
                  </div>
                  <button className="ghost-icon-btn" onClick={() => setRulesOpen(false)}><X size={20} /></button>
                </div>
                <div className="rules-grid">
                  <div className="rule-card">
                    <h4>1. Elige tus Cartas a Guardar</h4>
                    <p>Recibes 5 cartas. Toca las que quieras conservar (<strong>GUARDAR</strong>) y pulsa <strong>Cambiar Cartas</strong> para reemplazar el resto.</p>
                  </div>
                  <div className="rule-card">
                    <h4>2. Premios desde Par de Jotas</h4>
                    <p>Cualquier combinación desde <strong>Par de Jotas (J, Q, K, A)</strong> hasta <strong>Escalera Real (250x)</strong> multiplica tu apuesta.</p>
                  </div>
                </div>
                <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
                  <button className="btn btn-gold" onClick={() => setRulesOpen(false)}>¡Entendido!</button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="siete-board" style={{ maxWidth: '880px' }}>
          {/* PAYTABLE */}
          <div className="vp-paytable glass">
            {JACKS_OR_BETTER_PAYTABLE.map((row) => {
              const activeKey = evalResult?.key || liveEval?.key;
              const hit = activeKey === row.key;
              return (
                <div key={row.key} className={`vp-pay-row ${hit ? 'hit' : ''}`}>
                  <span>{row.label}</span>
                  <strong>{row.multiplier}x (🪙 {bet * row.multiplier})</strong>
                </div>
              );
            })}
          </div>

          {/* 5 CARDS */}
          <div className="siete-zone glass">
            <div className="siete-zone-header">
              <span>{phase === 'holding' ? 'Toca las cartas que quieras GUARDAR' : 'Tu Mano'}</span>
              {evalResult ? (
                <span className={`count-chip ${evalResult.payout > 0 ? 'selected-chip' : 'danger-chip'}`}>
                  {evalResult.rankName} {evalResult.payout > 0 ? `(+${evalResult.payout} 🪙)` : ''}
                </span>
              ) : liveEval && (
                <span className="count-chip score-chip">{liveEval.rankName}</span>
              )}
            </div>

            <div className="siete-cards-row">
              {hand.length === 0 ? (
                <div className="siete-placeholder">Elige tu apuesta y pulsa &ldquo;Repartir 5 Cartas&rdquo;</div>
              ) : (
                hand.map((card, i) => {
                  const held = heldIndices.includes(i);
                  return (
                    <div key={`${card.id}-${i}`} className="escoba-card-wrap">
                      {phase === 'holding' && (
                        <span className={`hold-tag ${held ? 'active' : ''}`}>
                          {held ? 'GUARDAR ✓' : 'CAMBIAR'}
                        </span>
                      )}
                      <EnglishCard
                        card={card}
                        selected={phase === 'holding' && held}
                        cardBack={equippedBack}
                        dealIndex={i}
                        onClick={() => toggleHold(i)}
                      />
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* RESULT OR CHIPS */}
          {(phase === 'betting' || phase === 'finished') && (
            <div className="siete-center">
              {evalResult && (
                <div className={`siete-outcome-banner glass ${evalResult.payout > 0 ? 'win' : 'lose'}`}>
                  <Trophy size={20} color={evalResult.payout > 0 ? '#fbbf24' : '#94a3b8'} />
                  <div>
                    <strong>{evalResult.rankName}</strong>
                    <p>Apostaste 🪙 {activeBet} · Retorno 🪙 {evalResult.payout}</p>
                  </div>
                </div>
              )}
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

          {/* ACTION BAR */}
          <div className="action-bar glass" style={{ margin: 0 }}>
            {phase === 'holding' ? (
              <button className="btn btn-emerald" onClick={drawReplacements}>
                <RefreshCw size={16} /> Cambiar No Guardadas ({5 - heldIndices.length})
              </button>
            ) : (
              <button className="btn btn-gold" onClick={dealHand}>
                {phase === 'finished' ? <RotateCcw size={16} /> : <Coins size={16} />}
                Repartir 5 Cartas (🪙 {bet})
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
