import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  Coins,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { playSfx } from '../audio';
import { EnglishCard } from './EnglishCard';
import {
  calculateBlackjackOutcome,
  createEnglishDeck,
  evaluateBlackjackHand
} from '../utils/englishDeckGames';

const BET_CHIPS = [10, 25, 50, 100, 250];

export const BlackjackGame = ({
  playerName,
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
  const [phase, setPhase] = useState('betting'); // betting | player | dealer | finished
  const [deck, setDeck] = useState([]);
  const [playerHand, setPlayerHand] = useState([]);
  const [dealerHand, setDealerHand] = useState([]);
  const [outcome, setOutcome] = useState(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [coinFx, setCoinFx] = useState(null);

  const dealerTimerRef = useRef(null);
  const settledRef = useRef(false);

  useEffect(() => {
    return () => {
      if (dealerTimerRef.current) clearTimeout(dealerTimerRef.current);
    };
  }, []);

  const showCoinFx = (text, kind) => {
    const id = Date.now() + Math.random();
    setCoinFx({ id, text, kind });
    setTimeout(() => setCoinFx((c) => (c?.id === id ? null : c)), 1600);
  };

  const pEval = evaluateBlackjackHand(playerHand);
  const dEval = evaluateBlackjackHand(dealerHand);

  const finishRound = (finalPlayer, finalDealer, committedBet) => {
    if (settledRef.current) return;
    settledRef.current = true;

    const res = calculateBlackjackOutcome(finalPlayer, finalDealer, committedBet);
    if (res.payout > 0) {
      onChangeCoins((prev) => prev + res.payout);
      showCoinFx(`+${res.payout}`, res.won ? 'win' : 'draw');
    }

    if (res.isBlackjack) playSfx('conquian');
    else if (res.won) playSfx('win');
    else if (res.draw) playSfx('coin');
    else playSfx('lose');

    setOutcome({ ...res, committedBet });
    setPhase('finished');
    onRecordGameResult({ won: res.won, draw: res.draw, xpGain: res.xpGain });
  };

  const runDealerTurn = (pHand, dHand, currentDeck, committedBet) => {
    setPhase('dealer');
    playSfx('flip');

    const step = (currD, currDeck) => {
      const ev = evaluateBlackjackHand(currD);
      if (ev.total >= 17 || currDeck.length === 0) {
        finishRound(pHand, currD, committedBet);
        return;
      }
      dealerTimerRef.current = setTimeout(() => {
        const nextCard = currDeck[0];
        const rest = currDeck.slice(1);
        const nextD = [...currD, nextCard];
        setDealerHand(nextD);
        setDeck(rest);
        playSfx('flip');
        step(nextD, rest);
      }, 600);
    };

    dealerTimerRef.current = setTimeout(() => {
      step(dHand, currentDeck);
    }, 480);
  };

  const startRound = () => {
    if (phase === 'player' || phase === 'dealer') return;
    if (dealerTimerRef.current) clearTimeout(dealerTimerRef.current);

    settledRef.current = false;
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
    const pHand = [d.shift(), d.shift()];
    const dHand = [d.shift(), d.shift()];

    setActiveBet(committed);
    setDeck(d);
    setPlayerHand(pHand);
    setDealerHand(dHand);
    setOutcome(null);
    playSfx('deal');

    const pCheck = evaluateBlackjackHand(pHand);
    const dCheck = evaluateBlackjackHand(dHand);
    if (pCheck.isBlackjack || dCheck.isBlackjack) {
      finishRound(pHand, dHand, committed);
    } else {
      setPhase('player');
    }
  };

  const handleHit = () => {
    if (phase !== 'player' || deck.length === 0) return;
    const nextCard = deck[0];
    const rest = deck.slice(1);
    const nextP = [...playerHand, nextCard];
    setPlayerHand(nextP);
    setDeck(rest);
    playSfx('flip');

    const ev = evaluateBlackjackHand(nextP);
    if (ev.isBust) {
      finishRound(nextP, dealerHand, activeBet);
    } else if (ev.total === 21) {
      runDealerTurn(nextP, dealerHand, rest, activeBet);
    }
  };

  const handleStand = () => {
    if (phase !== 'player') return;
    runDealerTurn(playerHand, dealerHand, deck, activeBet);
  };

  const handleDouble = () => {
    if (phase !== 'player' || playerHand.length !== 2 || deck.length === 0 || coins < activeBet) {
      if (coins < activeBet) addToast?.('No tienes suficientes monedas para doblar.', 'warning');
      return;
    }

    onChangeCoins((prev) => prev - activeBet);
    showCoinFx(`-${activeBet}`, 'lose');
    const doubledBet = activeBet * 2;
    setActiveBet(doubledBet);

    const nextCard = deck[0];
    const rest = deck.slice(1);
    const nextP = [...playerHand, nextCard];
    setPlayerHand(nextP);
    setDeck(rest);
    playSfx('flip');

    const ev = evaluateBlackjackHand(nextP);
    if (ev.isBust) {
      finishRound(nextP, dealerHand, doubledBet);
    } else {
      runDealerTurn(nextP, dealerHand, rest, doubledBet);
    }
  };

  return (
    <div className="app-container" data-theme={theme} data-table={equippedTable}>
      <div className="game-table">
        <header className="top-bar glass" style={{ borderRadius: 0 }}>
          <div className="top-bar-left">
            <button className="btn btn-ghost" style={{ padding: '7px 12px' }} onClick={onBackToHub}>
              <ArrowLeft size={16} /> <span className="hide-xs">Juegos</span>
            </button>
            <strong style={{ color: 'var(--gold)' }}>♠️ Blackjack 21</strong>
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
            <button className="icon-btn" onClick={() => (onOpenGuide ? onOpenGuide('blackjack') : setRulesOpen(true))}><BookOpen size={17} /></button>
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
                    <h2 style={{ margin: 0 }}>Cómo Jugar Blackjack 21</h2>
                  </div>
                  <button className="ghost-icon-btn" onClick={() => setRulesOpen(false)}><X size={20} /></button>
                </div>
                <div className="rules-grid">
                  <div className="rule-card">
                    <h4>Reglas del 21</h4>
                    <p>El <strong>As (A)</strong> vale 1 u 11. <strong>J, Q, K</strong> valen 10. La Banca pide hasta llegar a 17.</p>
                  </div>
                  <div className="rule-card">
                    <h4>Pagos y Doblar</h4>
                    <p><strong>Blackjack natural</strong> (A + 10/J/Q/K de inicio) paga <strong>2.5x</strong>. Con 2 cartas puedes <strong>Doblar</strong> tu apuesta y recibir 1 carta final.</p>
                  </div>
                </div>
                <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
                  <button className="btn btn-gold" onClick={() => setRulesOpen(false)}>¡Entendido!</button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="siete-board">
          <div className="siete-zone glass">
            <div className="siete-zone-header">
              <span>🎩 Crupier (La Banca)</span>
              <span className="count-chip score-chip">
                {phase === 'player'
                  ? `Visible: ${dealerHand[1] ? evaluateBlackjackHand([dealerHand[1]]).total : 0}`
                  : dealerHand.length > 0
                    ? `${dEval.total} ${dEval.isBlackjack ? '(BLACKJACK)' : ''}`
                    : 'Esperando apuesta'}
              </span>
            </div>
            <div className="siete-cards-row">
              {dealerHand.length === 0 ? (
                <div className="siete-placeholder">El crupier repartirá 2 cartas</div>
              ) : (
                <AnimatePresence>
                  {dealerHand.map((card, i) => (
                    <EnglishCard
                      key={card.id}
                      card={card}
                      faceDown={phase === 'player' && i === 0}
                      cardBack={equippedBack}
                      dealIndex={i}
                    />
                  ))}
                </AnimatePresence>
              )}
            </div>
          </div>

          <div className="siete-center">
            <AnimatePresence mode="wait">
              {outcome ? (
                <motion.div
                  key="bj-out"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className={`siete-outcome-banner glass ${outcome.won ? 'win' : outcome.draw ? 'draw' : 'lose'}`}
                >
                  <Trophy size={22} color={outcome.won ? '#fbbf24' : '#94a3b8'} />
                  <div>
                    <strong>{outcome.title}</strong>
                    <p>{outcome.detail}</p>
                    <p className="economy-line">
                      Apostaste 🪙 {outcome.committedBet} · Retorno 🪙 {outcome.payout} ·{' '}
                      <strong style={{ color: outcome.netProfit > 0 ? '#34d399' : outcome.netProfit === 0 ? '#fde68a' : '#fca5a5' }}>
                        Neto {outcome.netProfit >= 0 ? `+${outcome.netProfit}` : outcome.netProfit} 🪙
                      </strong>
                    </p>
                  </div>
                </motion.div>
              ) : (
                <div className="siete-pot-pill">
                  <Coins size={16} color="#fbbf24" />
                  <span>{phase === 'betting' ? <>Ficha: <strong>🪙 {bet}</strong></> : <>Apuesta en mesa: <strong>🪙 {activeBet}</strong></>}</span>
                </div>
              )}
            </AnimatePresence>

            {(phase === 'betting' || phase === 'finished') && (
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
            )}
          </div>

          <div className="siete-zone glass">
            <div className="siete-zone-header">
              <span>🙋 {playerName}</span>
              <span className={`count-chip ${pEval.total === 21 ? 'score-chip' : pEval.isBust ? 'danger-chip' : 'selected-chip'}`}>
                {playerHand.length > 0 ? `${pEval.total}${pEval.soft ? ' (Suave)' : ''}` : '0 puntos'}
              </span>
            </div>
            <div className="siete-cards-row">
              {playerHand.length === 0 ? (
                <div className="siete-placeholder">Selecciona una ficha y pulsa &ldquo;Repartir&rdquo;</div>
              ) : (
                <AnimatePresence>
                  {playerHand.map((card, i) => (
                    <EnglishCard key={card.id} card={card} cardBack={equippedBack} dealIndex={i} />
                  ))}
                </AnimatePresence>
              )}
            </div>
          </div>

          <div className="action-bar glass" style={{ margin: 0 }}>
            {(phase === 'betting' || phase === 'finished') ? (
              <button className="btn btn-gold" onClick={startRound}>
                {phase === 'finished' ? <RotateCcw size={16} /> : <Coins size={16} />}
                {phase === 'finished' ? `Apostar de Nuevo (🪙 ${bet})` : `Repartir Mano (🪙 ${bet})`}
              </button>
            ) : (
              <>
                <button className="btn btn-emerald" onClick={handleHit} disabled={phase !== 'player'}>
                  <Plus size={16} /> Pedir (Hit)
                </button>
                <button className="btn btn-gold" onClick={handleStand} disabled={phase !== 'player'}>
                  <ShieldCheck size={16} /> Plantarse ({pEval.total})
                </button>
                {playerHand.length === 2 && (
                  <button
                    className="btn btn-amber"
                    onClick={handleDouble}
                    disabled={phase !== 'player' || coins < activeBet}
                    style={{ opacity: phase === 'player' && coins >= activeBet ? 1 : 0.45 }}
                  >
                    <Sparkles size={16} /> Doblar (2x)
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
