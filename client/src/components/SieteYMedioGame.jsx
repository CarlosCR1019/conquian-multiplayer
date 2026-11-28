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
import { createSpanishDeck, getSieteYMedioValue } from '../utils/gameHelpers';

const BET_CHIPS = [10, 25, 50, 100, 250];

const sumSieteYMedio = (hand) =>
  hand.reduce((total, card) => total + getSieteYMedioValue(card), 0);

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
  onBackToHub,
  equippedBack = 'classic',
  equippedTable = 'emerald',
  addToast
}) => {
  const [bet, setBet] = useState(25);
  const [phase, setPhase] = useState('betting'); // betting | player | dealer | finished
  const [deck, setDeck] = useState([]);
  const [playerHand, setPlayerHand] = useState([]);
  const [dealerHand, setDealerHand] = useState([]);
  const [outcome, setOutcome] = useState(null); // { won, draw, title, detail, payout, xpGain }
  const [rulesOpen, setRulesOpen] = useState(false);

  const dealerTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (dealerTimerRef.current) clearTimeout(dealerTimerRef.current);
    };
  }, []);

  const playerScore = sumSieteYMedio(playerHand);
  const dealerScore = sumSieteYMedio(dealerHand);

  const finishRound = (finalPlayerHand, finalDealerHand, activeBet) => {
    const pScore = sumSieteYMedio(finalPlayerHand);
    const dScore = sumSieteYMedio(finalDealerHand);

    let result;
    if (pScore > 7.5) {
      result = {
        won: false,
        draw: false,
        title: 'Te pasaste de 7.5',
        detail: `Sumaste ${formatScore(pScore)} puntos. La Banca gana esta mano.`,
        payout: 0,
        xpGain: 10
      };
      playSfx('lose');
    } else if (dScore > 7.5 || pScore > dScore) {
      const isReal = pScore === 7.5 && finalPlayerHand.length === 2;
      const payout = isReal ? Math.round(activeBet * 2.5) : activeBet * 2;
      result = {
        won: true,
        draw: false,
        title: isReal ? '¡SIETE Y MEDIO REAL!' : '¡Ganaste a la Banca!',
        detail: dScore > 7.5
          ? `La Banca se pasó con ${formatScore(dScore)}. Cobras +${payout} 🪙.`
          : `${formatScore(pScore)} vence a ${formatScore(dScore)}. Cobras +${payout} 🪙.`,
        payout,
        xpGain: isReal ? 45 : 25
      };
      onChangeCoins((c) => c + payout);
      playSfx(isReal ? 'conquian' : 'win');
    } else if (pScore === dScore) {
      // Exact tie pushes unless dealer holds a 2-card 7.5
      const dealerReal = dScore === 7.5 && finalDealerHand.length === 2;
      if (dealerReal && !(pScore === 7.5 && finalPlayerHand.length === 2)) {
        result = {
          won: false,
          draw: false,
          title: 'Banca con 7 y Medio Real',
          detail: 'En empate contra Siete y Medio Real gana la Banca.',
          payout: 0,
          xpGain: 10
        };
        playSfx('lose');
      } else {
        result = {
          won: false,
          draw: true,
          title: 'Empate (Reembolso)',
          detail: `Ambos cerraron en ${formatScore(pScore)}. Recuperas tus ${activeBet} 🪙.`,
          payout: activeBet,
          xpGain: 12
        };
        onChangeCoins((c) => c + activeBet);
        playSfx('coin');
      }
    } else {
      result = {
        won: false,
        draw: false,
        title: 'Gana la Banca',
        detail: `La Banca cerró en ${formatScore(dScore)} frente a tu ${formatScore(pScore)}.`,
        payout: 0,
        xpGain: 10
      };
      playSfx('lose');
    }

    setOutcome(result);
    setPhase('finished');
    onRecordGameResult({
      won: result.won,
      draw: result.draw,
      xpGain: result.xpGain
    });
  };

  const startRound = () => {
    if (dealerTimerRef.current) clearTimeout(dealerTimerRef.current);

    let currentCoins = coins;
    if (currentCoins < bet) {
      currentCoins += 500;
      onChangeCoins(currentCoins);
      playSfx('coin');
      addToast?.('¡Sin monedas suficientes! El banco te rescató con +500 🪙.', 'success');
    }

    onChangeCoins(currentCoins - bet);
    const freshDeck = createSpanishDeck();
    const pCard = freshDeck.shift();
    const dCard = freshDeck.shift();

    setDeck(freshDeck);
    setPlayerHand([pCard]);
    setDealerHand([dCard]);
    setOutcome(null);
    setPhase('player');
    playSfx('deal');
  };

  const runDealerTurn = (currentPlayerHand, currentDealerHand, currentDeck, activeBet) => {
    setPhase('dealer');
    playSfx('flip');

    const stepDealer = (dHand, dDeck) => {
      const pScore = sumSieteYMedio(currentPlayerHand);
      const dScore = sumSieteYMedio(dHand);

      // Dealer draws if below 5.5 or behind player while under 7.5
      const shouldDraw = dScore < 7.5 && (dScore < pScore || dScore < 5.5) && dDeck.length > 0;
      if (!shouldDraw) {
        finishRound(currentPlayerHand, dHand, activeBet);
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
    }, 500);
  };

  const handleHit = () => {
    if (phase !== 'player' || deck.length === 0) return;
    const nextCard = deck[0];
    const nextDeck = deck.slice(1);
    const nextHand = [...playerHand, nextCard];

    setPlayerHand(nextHand);
    setDeck(nextDeck);
    playSfx('flip');

    const score = sumSieteYMedio(nextHand);
    if (score > 7.5) {
      finishRound(nextHand, dealerHand, bet);
    } else if (score === 7.5) {
      runDealerTurn(nextHand, dealerHand, nextDeck, bet);
    }
  };

  const handleStand = () => {
    if (phase !== 'player') return;
    runDealerTurn(playerHand, dealerHand, deck, bet);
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
            <div className="stat-pill coins-pill">
              <span>🪙</span>
              <strong>{coins}</strong>
            </div>
          </div>

          <div className="top-bar-right">
            <button className="icon-btn" onClick={onOpenShop} title="Tienda">
              <Palette size={17} color="#fbbf24" />
            </button>
            <button className="icon-btn" onClick={() => setRulesOpen(true)} title="Reglas">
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
                    <p>Acércate lo más posible a <strong>7.5</strong> sin pasarte. Si haces <strong>7.5 con solo 2 cartas</strong> (7 + figura) es <em>Siete y Medio Real</em> y paga <strong>2.5x</strong>.</p>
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
                  <span>Apuesta en mesa: <strong>🪙 {bet}</strong></span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* CHIP SELECTOR (during betting or finished) */}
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
