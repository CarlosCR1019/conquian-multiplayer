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
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { playSfx } from '../audio';
import { PlayingCard } from './PlayingCard';
import { createSpanishDeck } from '../utils/gameHelpers';
import {
  calculateSieteYMedioOutcome,
  shouldSieteDealerDraw,
  sumSieteYMedio
} from '../utils/englishDeckGames';

const BET_CHIPS = [10, 25, 50, 100, 250];
const formatScore = (val) => (Number.isInteger(val) ? String(val) : val.toFixed(1));

export const SieteYMedioGame = ({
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
  const roundSettledRef = useRef(false);
  const actionLockRef = useRef(false);

  useEffect(() => {
    return () => {
      if (dealerTimerRef.current) clearTimeout(dealerTimerRef.current);
    };
  }, []);

  const showCoinFx = (text, kind) => {
    const id = Date.now() + Math.random();
    setCoinFx({ id, text, kind });
    setTimeout(() => {
      setCoinFx((curr) => (curr?.id === id ? null : curr));
    }, 1600);
  };

  const playerScore = sumSieteYMedio(playerHand);
  const dealerScore = sumSieteYMedio(dealerHand);

  const finishRound = (finalPlayerHand, finalDealerHand, committedBet) => {
    if (roundSettledRef.current) return;
    roundSettledRef.current = true;
    actionLockRef.current = false;

    const result = calculateSieteYMedioOutcome(finalPlayerHand, finalDealerHand, committedBet);
    if (result.payout > 0) {
      onChangeCoins((prev) => prev + result.payout);
      showCoinFx(`+${result.payout}`, result.won ? 'win' : 'draw');
    }

    if (result.isReal) playSfx('conquian');
    else if (result.won) playSfx('win');
    else if (result.draw) playSfx('coin');
    else playSfx('lose');

    setOutcome({ ...result, committedBet });
    setPhase('finished');
    onRecordGameResult({
      won: result.won,
      draw: result.draw,
      xpGain: result.xpGain
    });
  };

  const startRound = () => {
    if (phase === 'player' || phase === 'dealer' || actionLockRef.current) return;
    if (dealerTimerRef.current) clearTimeout(dealerTimerRef.current);

    actionLockRef.current = true;
    roundSettledRef.current = false;

    const committedBet = bet;
    const needsRescue = coins < committedBet;
    onChangeCoins((prev) => {
      const base = prev < committedBet ? prev + 500 : prev;
      return base - committedBet;
    });

    if (needsRescue) {
      playSfx('coin');
      addToast?.('¡Sin monedas suficientes! El banco te rescató con +500 🪙.', 'success');
    } else {
      showCoinFx(`-${committedBet}`, 'lose');
    }

    const freshDeck = createSpanishDeck();
    const pCard = freshDeck.shift();
    const dCard = freshDeck.shift();

    setActiveBet(committedBet);
    setDeck(freshDeck);
    setPlayerHand([pCard]);
    setDealerHand([dCard]);
    setOutcome(null);
    setPhase('player');
    actionLockRef.current = false;
    playSfx('deal');
  };

  const runDealerTurn = (currentPlayerHand, currentDealerHand, currentDeck, committedBet) => {
    setPhase('dealer');
    actionLockRef.current = true;
    playSfx('flip');

    const stepDealer = (dHand, dDeck) => {
      const pScore = sumSieteYMedio(currentPlayerHand);
      const dScore = sumSieteYMedio(dHand);

      if (!shouldSieteDealerDraw(pScore, dScore) || dDeck.length === 0) {
        finishRound(currentPlayerHand, dHand, committedBet);
        return;
      }

      dealerTimerRef.current = setTimeout(() => {
        const nextCard = dDeck[0];
        const nextDeck = dDeck.slice(1);
        const nextHand = [...dHand, nextCard];
        setDealerHand(nextHand);
        setDeck(nextDeck);
        playSfx('flip');
        stepDealer(nextHand, nextDeck);
      }, 650);
    };

    dealerTimerRef.current = setTimeout(() => {
      stepDealer(currentDealerHand, currentDeck);
    }, 480);
  };

  const handleHit = () => {
    if (phase !== 'player' || actionLockRef.current || deck.length === 0) return;
    const nextCard = deck[0];
    const nextDeck = deck.slice(1);
    const nextHand = [...playerHand, nextCard];

    setPlayerHand(nextHand);
    setDeck(nextDeck);
    playSfx('flip');

    const score = sumSieteYMedio(nextHand);
    if (score > 7.5) {
      finishRound(nextHand, dealerHand, activeBet);
    } else if (score === 7.5) {
      runDealerTurn(nextHand, dealerHand, nextDeck, activeBet);
    }
  };

  const handleStand = () => {
    if (phase !== 'player' || actionLockRef.current) return;
    runDealerTurn(playerHand, dealerHand, deck, activeBet);
  };

  return (
    <div className="app-container" data-theme={theme} data-table={equippedTable}>
      <div className="game-table">
        {/* TOP BAR */}
        <header className="top-bar glass" style={{ borderRadius: 0 }}>
          <div className="top-bar-left">
            <button className="btn btn-ghost" style={{ padding: '7px 12px' }} onClick={onBackToHub}>
              <ArrowLeft size={16} /> <span className="hide-xs">Juegos</span>
            </button>
            <strong style={{ fontSize: '1.05rem', color: 'var(--gold)' }}>🃏 Siete y Medio</strong>
            <div className="coin-counter-wrap">
              <div className="stat-pill coins-pill">
                <span>🪙</span>
                <strong>{coins}</strong>
              </div>
              <AnimatePresence>
                {coinFx && (
                  <motion.span
                    key={coinFx.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: -16 }}
                    exit={{ opacity: 0, y: -26 }}
                    className={`coin-popup ${coinFx.kind === 'lose' ? 'coin-loss' : ''}`}
                  >
                    {coinFx.text} 🪙
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="top-bar-right">
            <button className="icon-btn" onClick={onOpenShop} title="Tienda">
              <Palette size={17} color="#fbbf24" />
            </button>
            <button className="icon-btn" onClick={() => (onOpenGuide ? onOpenGuide('siete') : setRulesOpen(true))} title="Guía y Reglas">
              <BookOpen size={17} />
            </button>
            <button className="icon-btn" onClick={onToggleMute} title={muted ? 'Activar Sonido' : 'Silenciar'}>
              {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </button>
            <button className="icon-btn" onClick={onToggleTheme} title="Cambiar Tema">
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </header>

        {/* RULES MODAL */}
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
                    <h2 style={{ margin: 0 }}>Cómo Jugar Siete y Medio</h2>
                  </div>
                  <button className="ghost-icon-btn" onClick={() => setRulesOpen(false)}>
                    <X size={20} />
                  </button>
                </div>
                <div className="rules-grid">
                  <div className="rule-card">
                    <h4>Valor de las Cartas</h4>
                    <p>Del <strong>1 al 7</strong> valen su número nominal. Las figuras (<strong>Sota 10, Caballo 11 y Rey 12</strong>) valen <strong>0.5 puntos</strong>.</p>
                  </div>
                  <div className="rule-card">
                    <h4>Objetivo y Pagos</h4>
                    <p>Al repartir se descuenta tu ficha de apuesta. Si ganas cobras <strong>2x</strong> (o <strong>2.5x</strong> con <em>Siete y Medio Real</em> en 2 cartas). En empate recuperas tu ficha.</p>
                  </div>
                </div>
                <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
                  <button className="btn btn-gold" onClick={() => setRulesOpen(false)}>Entendido</button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* MAIN TABLE */}
        <div className="siete-board">
          {/* DEALER AREA */}
          <div className="siete-zone glass">
            <div className="siete-zone-header">
              <span>🎩 La Banca</span>
              <span className="count-chip score-chip">
                {phase === 'player'
                  ? 'Carta oculta'
                  : dealerHand.length > 0
                    ? `${formatScore(dealerScore)} / 7.5`
                    : 'Esperando apuesta'}
              </span>
            </div>
            <div className="siete-cards-row">
              {dealerHand.length === 0 ? (
                <div className="siete-placeholder">La Banca repartirá aquí</div>
              ) : (
                <AnimatePresence>
                  {dealerHand.map((card, i) => (
                    <PlayingCard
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

          {/* OUTCOME OR BETTING CENTER */}
          <div className="siete-center">
            <AnimatePresence mode="wait">
              {outcome ? (
                <motion.div
                  key="outcome"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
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
                <motion.div
                  key="bet-info"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="siete-pot-pill"
                >
                  <Coins size={16} color="#fbbf24" />
                  <span>
                    {phase === 'betting'
                      ? <>Ficha seleccionada: <strong>🪙 {bet}</strong></>
                      : <>En juego: <strong>🪙 {activeBet}</strong> (Premio hasta <strong>🪙 {Math.round(activeBet * 2.5)}</strong>)</>}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            {(phase === 'betting' || phase === 'finished') && (
              <div className="chip-selector">
                {BET_CHIPS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    className={`poker-chip ${bet === val ? 'active' : ''}`}
                    onClick={() => {
                      playSfx('select');
                      setBet(val);
                    }}
                  >
                    {val}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* PLAYER AREA */}
          <div className="siete-zone glass">
            <div className="siete-zone-header">
              <span>🙋 {playerName}</span>
              <span className={`count-chip ${playerScore === 7.5 ? 'score-chip' : playerScore > 7.5 ? 'danger-chip' : 'selected-chip'}`}>
                {playerHand.length > 0 ? `${formatScore(playerScore)} / 7.5` : '0 puntos'}
              </span>
            </div>
            <div className="siete-cards-row">
              {playerHand.length === 0 ? (
                <div className="siete-placeholder">Elige tu ficha y pulsa &ldquo;Repartir&rdquo;</div>
              ) : (
                <AnimatePresence>
                  {playerHand.map((card, i) => (
                    <PlayingCard
                      key={card.id}
                      card={card}
                      cardBack={equippedBack}
                      dealIndex={i}
                    />
                  ))}
                </AnimatePresence>
              )}
            </div>
          </div>

          {/* CONTROLS */}
          <div className="action-bar glass" style={{ margin: 0 }}>
            {(phase === 'betting' || phase === 'finished') ? (
              <button className="btn btn-gold" onClick={startRound}>
                {phase === 'finished' ? <RotateCcw size={16} /> : <Coins size={16} />}
                {phase === 'finished' ? `Apostar de Nuevo (🪙 ${bet})` : `Repartir Mano (🪙 ${bet})`}
              </button>
            ) : (
              <>
                <button
                  className="btn btn-emerald"
                  onClick={handleHit}
                  disabled={phase !== 'player'}
                  style={{ opacity: phase === 'player' ? 1 : 0.5 }}
                >
                  <Plus size={16} /> Pedir Carta
                </button>
                <button
                  className="btn btn-gold"
                  onClick={handleStand}
                  disabled={phase !== 'player'}
                  style={{ opacity: phase === 'player' ? 1 : 0.5 }}
                >
                  <ShieldCheck size={16} /> Plantarse ({formatScore(playerScore)})
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
