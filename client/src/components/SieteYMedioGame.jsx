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
  Users,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { playSfx } from '../audio';
import { PlayingCard } from './PlayingCard';
import { TableSeatsSetup } from './TableSeatsSetup';
import { VictoryConfetti, TableStamp } from './TableFx';
import { createSpanishDeck } from '../utils/gameHelpers';
import {
  buildNextSeat,
  calculateSieteYMedioOutcome,
  chooseSieteBotAction,
  createSpanishShoe,
  shouldSieteDealerDraw,
  sumSieteYMedio
} from '../utils/englishDeckGames';

const BET_CHIPS = [10, 25, 50, 100, 250];
const MINI_CHIPS = [10, 25, 50, 100];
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
  const [screen, setScreen] = useState('setup'); // setup | table
  const [setupSeats, setSetupSeats] = useState(() => [
    { id: 'p1', name: playerName || 'Jugador 1', isBot: false }
  ]);
  const [seats, setSeats] = useState([]);
  const [seat0Bet, setSeat0Bet] = useState(25);
  const [phase, setPhase] = useState('betting'); // betting | playing | dealer | finished
  const [deck, setDeck] = useState([]);
  const [dealerHand, setDealerHand] = useState([]);
  const [turnSeatIdx, setTurnSeatIdx] = useState(0);
  const [outcome, setOutcome] = useState(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [coinFx, setCoinFx] = useState(null);
  const [stamp, setStamp] = useState(null);

  const timerRef = useRef(null);
  const stampTimerRef = useRef(null);
  const matchTokenRef = useRef(0);
  const roundSettledRef = useRef(false);

  useEffect(() => {
    setSetupSeats((prev) =>
      prev.map((s, idx) => (idx === 0 ? { ...s, name: playerName || 'Jugador 1' } : s))
    );
  }, [playerName]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (stampTimerRef.current) clearTimeout(stampTimerRef.current);
    };
  }, []);

  const showCoinFx = (text, kind) => {
    const id = Date.now() + Math.random();
    setCoinFx({ id, text, kind });
    setTimeout(() => {
      setCoinFx((curr) => (curr?.id === id ? null : curr));
    }, 1600);
  };

  const triggerStamp = (text, tone = 'gold') => {
    const id = Date.now() + Math.random();
    setStamp({ id, text, tone });
    if (stampTimerRef.current) clearTimeout(stampTimerRef.current);
    stampTimerRef.current = setTimeout(() => setStamp(null), 1900);
  };

  const openPlayersSetup = () => {
    matchTokenRef.current += 1;
    if (timerRef.current) clearTimeout(timerRef.current);
    setPhase('betting');
    setDealerHand([]);
    setOutcome(null);
    setScreen('setup');
  };

  const handleStartFromSetup = (confirmedRoster) => {
    matchTokenRef.current += 1;
    if (timerRef.current) clearTimeout(timerRef.current);
    setSetupSeats(confirmedRoster);

    const prevMap = new Map(seats.map((s) => [s.id, s]));
    const nextSeats = confirmedRoster.map((s, idx) => {
      const existing = prevMap.get(s.id);
      return {
        id: s.id,
        name: s.name,
        isBot: Boolean(s.isBot),
        chips: existing?.chips ?? 500,
        bet: idx === 0 ? seat0Bet : (existing?.bet ?? 25),
        hand: [],
        outcome: null
      };
    });
    setSeats(nextSeats);
    setDealerHand([]);
    setOutcome(null);
    setPhase('betting');
    setScreen('table');
    playSfx('select');
  };

  const finishRound = (finalSeats, finalDealer) => {
    if (roundSettledRef.current) return;
    roundSettledRef.current = true;

    const settledSeats = finalSeats.map((seat, idx) => {
      const res = calculateSieteYMedioOutcome(seat.hand, finalDealer, seat.bet);
      return {
        ...seat,
        chips: idx === 0 ? seat.chips : seat.chips + res.payout,
        outcome: res
      };
    });

    const p0Res = settledSeats[0]?.outcome;
    if (p0Res) {
      if (p0Res.payout > 0) {
        onChangeCoins((prev) => prev + p0Res.payout);
        showCoinFx(`+${p0Res.payout}`, p0Res.won ? 'win' : 'draw');
      }
      if (p0Res.isReal) {
        playSfx('conquian');
        triggerStamp('🏆 ¡SIETE Y MEDIO REAL 2.5x!', 'gold');
      } else if (p0Res.won) {
        playSfx('win');
        if (sumSieteYMedio(settledSeats[0].hand) === 7.5) triggerStamp('✨ ¡7.5 EXACTO!', 'emerald');
      } else if (p0Res.draw) playSfx('coin');
      else playSfx('lose');

      setOutcome({ ...p0Res, committedBet: settledSeats[0].bet });
      onRecordGameResult({ won: p0Res.won, draw: p0Res.draw, xpGain: p0Res.xpGain });
    }

    setSeats(settledSeats);
    setPhase('finished');
  };

  const runDealerTurn = (currSeats, currDealer, currDeck, token) => {
    if (token !== matchTokenRef.current) return;

    const survivingScores = currSeats
      .map((s) => sumSieteYMedio(s.hand))
      .filter((v) => v <= 7.5);

    if (survivingScores.length === 0) {
      finishRound(currSeats, currDealer);
      return;
    }

    const bestTarget = Math.max(...survivingScores);
    setPhase('dealer');
    playSfx('flip');

    const stepDealer = (dHand, dDeck) => {
      if (token !== matchTokenRef.current) return;
      const dScore = sumSieteYMedio(dHand);
      if (!shouldSieteDealerDraw(bestTarget, dScore) || dDeck.length === 0) {
        finishRound(currSeats, dHand);
        return;
      }

      timerRef.current = setTimeout(() => {
        if (token !== matchTokenRef.current) return;
        const nextCard = dDeck[0];
        const nextDeck = dDeck.slice(1);
        const nextHand = [...dHand, nextCard];
        setDealerHand(nextHand);
        setDeck(nextDeck);
        playSfx('flip');
        stepDealer(nextHand, nextDeck);
      }, 650);
    };

    timerRef.current = setTimeout(() => {
      stepDealer(currDealer, currDeck);
    }, 480);
  };

  const advanceSeatTurn = (currSeats, currDealer, currDeck, nextIdx, token) => {
    if (token !== matchTokenRef.current) return;
    if (nextIdx >= currSeats.length) {
      runDealerTurn(currSeats, currDealer, currDeck, token);
      return;
    }

    setTurnSeatIdx(nextIdx);
    setPhase('playing');

    const actor = currSeats[nextIdx];
    if (actor?.isBot) {
      timerRef.current = setTimeout(() => {
        if (token !== matchTokenRef.current) return;
        const botChoice = chooseSieteBotAction(actor.hand);
        if (botChoice === 'hit' && currDeck.length > 0) {
          const nextCard = currDeck[0];
          const restDeck = currDeck.slice(1);
          const nextHand = [...actor.hand, nextCard];
          const updatedSeats = currSeats.map((s, idx) =>
            idx === nextIdx ? { ...s, hand: nextHand } : s
          );
          setSeats(updatedSeats);
          setDeck(restDeck);
          playSfx('flip');
          const nextScore = sumSieteYMedio(nextHand);
          if (nextScore >= 7.5) {
            advanceSeatTurn(updatedSeats, currDealer, restDeck, nextIdx + 1, token);
          } else {
            advanceSeatTurn(updatedSeats, currDealer, restDeck, nextIdx, token);
          }
          return;
        }
        advanceSeatTurn(currSeats, currDealer, currDeck, nextIdx + 1, token);
      }, 620);
    }
  };

  const startRound = () => {
    if (phase === 'playing' || phase === 'dealer') return;
    matchTokenRef.current += 1;
    const token = matchTokenRef.current;
    if (timerRef.current) clearTimeout(timerRef.current);

    roundSettledRef.current = false;
    const committedP0 = seat0Bet;
    const needsRescue = coins < committedP0;
    onChangeCoins((prev) => (prev < committedP0 ? prev + 500 : prev) - committedP0);

    if (needsRescue) {
      playSfx('coin');
      addToast?.('¡Sin monedas suficientes! El banco te rescató con +500 🪙.', 'success');
    } else {
      showCoinFx(`-${committedP0}`, 'lose');
    }

    const freshDeck = seats.length >= 2 ? createSpanishShoe(2) : createSpanishDeck();
    const dealtSeats = seats.map((s, idx) => {
      const sBet = idx === 0 ? committedP0 : (s.bet || 25);
      let nextChips = s.chips ?? 500;
      if (idx > 0) {
        if (nextChips < sBet) nextChips += 500;
        nextChips -= sBet;
      }
      return {
        ...s,
        bet: sBet,
        chips: nextChips,
        hand: [freshDeck.shift()],
        outcome: null
      };
    });

    const dCard = freshDeck.shift();
    setSeats(dealtSeats);
    setDeck(freshDeck);
    setDealerHand([dCard]);
    setOutcome(null);
    playSfx('deal');

    advanceSeatTurn(dealtSeats, [dCard], freshDeck, 0, token);
  };

  const activeSeat = phase === 'playing' ? seats[turnSeatIdx] : null;
  const isHumanTurn = Boolean(phase === 'playing' && activeSeat && !activeSeat.isBot);
  const activeSeatScore = activeSeat ? sumSieteYMedio(activeSeat.hand) : 0;

  const handleHit = () => {
    if (!isHumanTurn || deck.length === 0) return;
    const token = matchTokenRef.current;
    const nextCard = deck[0];
    const restDeck = deck.slice(1);
    const nextHand = [...activeSeat.hand, nextCard];
    const updatedSeats = seats.map((s, idx) =>
      idx === turnSeatIdx ? { ...s, hand: nextHand } : s
    );

    setSeats(updatedSeats);
    setDeck(restDeck);
    playSfx('flip');

    const score = sumSieteYMedio(nextHand);
    if (score === 7.5) {
      triggerStamp('✨ ¡SIETE Y MEDIO (7.5)!', 'gold');
    }
    if (score >= 7.5) {
      advanceSeatTurn(updatedSeats, dealerHand, restDeck, turnSeatIdx + 1, token);
    }
  };

  const handleStand = () => {
    if (!isHumanTurn) return;
    const token = matchTokenRef.current;
    playSfx('select');
    advanceSeatTurn(seats, dealerHand, deck, turnSeatIdx + 1, token);
  };

  if (screen === 'setup') {
    const p1 = { id: 'p1', name: playerName || 'Jugador 1', isBot: false };
    const presets = [
      { id: 'solo', label: 'Solo vs Banca (1P)', active: setupSeats.length === 1, buildSeats: () => [p1] },
      {
        id: '2p-local',
        label: '2 Jugadores Local',
        active: setupSeats.length === 2 && !setupSeats[1]?.isBot,
        buildSeats: () => [p1, { id: 'p2', name: 'Jugador 2', isBot: false }]
      },
      {
        id: '1bot',
        label: 'Tú + 1 Bot',
        active: setupSeats.length === 2 && setupSeats[1]?.isBot,
        buildSeats: () => [p1, buildNextSeat([p1], { isBot: true })]
      },
      {
        id: 'full-bots',
        label: 'Mesa de 4 (Bots)',
        active: setupSeats.length === 4,
        buildSeats: () => {
          const list = [p1];
          for (let i = 0; i < 3; i++) list.push(buildNextSeat(list, { isBot: true }));
          return list;
        }
      }
    ];

    return (
      <TableSeatsSetup
        title="🃏 Siete y Medio"
        subtitle="Acércate a 7.5 sin pasarte: juega solo contra La Banca o añade hasta 4 jugadores locales / bots en mesa"
        badgeText="Baraja Española · 1–4P"
        maxSeats={4}
        seats={setupSeats}
        onChangeSeats={setSetupSeats}
        presets={presets}
        onStart={handleStartFromSetup}
        startLabel={`Ir a la Mesa de 7.5 (${setupSeats.length} ${setupSeats.length === 1 ? 'jugador' : 'jugadores'})`}
        theme={theme}
        equippedTable={equippedTable}
        coins={coins}
        muted={muted}
        onToggleMute={onToggleMute}
        onToggleTheme={onToggleTheme}
        onOpenShop={onOpenShop}
        onOpenGuide={() => (onOpenGuide ? onOpenGuide('siete') : setRulesOpen(true))}
        onBackToHub={onBackToHub}
      />
    );
  }

  const dealerScore = sumSieteYMedio(dealerHand);

  return (
    <div className="app-container" data-theme={theme} data-table={equippedTable}>
      <VictoryConfetti active={Boolean(outcome?.won)} />
      <TableStamp stamp={stamp} />
      <div className="game-table">
        <header className="top-bar glass" style={{ borderRadius: 0 }}>
          <div className="top-bar-left">
            <button className="btn btn-ghost" style={{ padding: '7px 12px' }} onClick={onBackToHub}>
              <ArrowLeft size={16} /> <span className="hide-xs">Juegos</span>
            </button>
            <strong style={{ fontSize: '1.05rem', color: 'var(--gold)' }}>🃏 Siete y Medio</strong>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ padding: '6px 10px', fontSize: '0.82rem' }}
              onClick={openPlayersSetup}
              title="Añadir o cambiar jugadores en la mesa"
            >
              <Users size={15} /> Jugadores ({seats.length})
            </button>
            <div className="coin-counter-wrap">
              <div className="stat-pill coins-pill"><span>🪙</span><strong>{coins}</strong></div>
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
            <button className="icon-btn" onClick={onOpenShop} title="Tienda"><Palette size={17} color="#fbbf24" /></button>
            <button className="icon-btn" onClick={() => (onOpenGuide ? onOpenGuide('siete') : setRulesOpen(true))} title="Guía y Reglas"><BookOpen size={17} /></button>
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
                    <h2 style={{ margin: 0 }}>Cómo Jugar Siete y Medio</h2>
                  </div>
                  <button className="ghost-icon-btn" onClick={() => setRulesOpen(false)}><X size={20} /></button>
                </div>
                <div className="rules-grid">
                  <div className="rule-card">
                    <h4>Valor de las Cartas</h4>
                    <p>Del <strong>1 al 7</strong> valen su número nominal. Las figuras (<strong>10, 11 y 12</strong>) valen <strong>0.5 puntos</strong>.</p>
                  </div>
                  <div className="rule-card">
                    <h4>Objetivo y Pagos</h4>
                    <p>Al repartir se descuenta tu ficha. Si ganas cobras <strong>2x</strong> (o <strong>2.5x</strong> con <em>Siete y Medio Real</em> en 2 cartas).</p>
                  </div>
                </div>
                <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
                  <button className="btn btn-gold" onClick={() => setRulesOpen(false)}>Entendido</button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="siete-board" style={{ maxWidth: seats.length > 1 ? '1040px' : '780px' }}>
          <div className="siete-zone glass">
            <div className="siete-zone-header">
              <span>🎩 La Banca</span>
              <span className="count-chip score-chip">
                {phase === 'playing'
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
                  {dealerHand.map((card, i) => {
                    const isHoleHidden = phase === 'playing' && i === 0;
                    return (
                      <PlayingCard
                        key={`${card.id}-${isHoleHidden ? 'down' : 'up'}`}
                        card={card}
                        faceDown={isHoleHidden}
                        cardBack={equippedBack}
                        dealIndex={i}
                      />
                    );
                  })}
                </AnimatePresence>
              )}
            </div>
          </div>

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
                  <button type="button" className="btn btn-gold inline-replay-btn" onClick={startRound}>
                    <RotateCcw size={15} /> Apostar de Nuevo
                  </button>
                </motion.div>
              ) : (
                <div className="siete-pot-pill">
                  <Coins size={16} color="#fbbf24" />
                  <span>
                    {phase === 'betting'
                      ? <>Tu ficha: <strong>🪙 {seat0Bet}</strong></>
                      : phase === 'playing' && activeSeat
                        ? <>Turno de <strong>{activeSeat.name}</strong> ({formatScore(activeSeatScore)} / 7.5)</>
                        : <>La Banca está jugando...</>}
                  </span>
                </div>
              )}
            </AnimatePresence>

            {(phase === 'betting' || phase === 'finished') && (
              <div className="chip-selector">
                {BET_CHIPS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    className={`poker-chip chip-${val} ${seat0Bet === val ? 'active' : ''}`}
                    onClick={() => {
                      playSfx('select');
                      setSeat0Bet(val);
                    }}
                  >
                    {val}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className={`bj-seats-grid ${seats.length === 1 ? 'single' : seats.length === 2 ? 'two' : 'multi'}`}>
            {seats.map((seat, idx) => {
              const sScore = sumSieteYMedio(seat.hand);
              const isSeatActive = phase === 'playing' && turnSeatIdx === idx;
              return (
                <div
                  key={seat.id}
                  className={`siete-zone glass bj-seat-card ${isSeatActive ? 'bj-seat-active' : ''}`}
                >
                  <div className="siete-zone-header">
                    <span>
                      {seat.isBot ? '🤖' : '🙋'} <strong>{seat.name}</strong>
                      {idx === 0 ? ' (Tú)' : ''}
                    </span>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {idx > 0 && <span className="count-chip">🪙 {seat.chips}</span>}
                      <span className={`count-chip ${sScore === 7.5 ? 'score-chip' : sScore > 7.5 ? 'danger-chip' : 'selected-chip'}`}>
                        {seat.hand.length > 0 ? `${formatScore(sScore)} / 7.5` : `Apuesta 🪙 ${idx === 0 ? seat0Bet : seat.bet}`}
                      </span>
                      {seat.outcome && (
                        <span className={`count-chip ${seat.outcome.won ? 'score-chip' : seat.outcome.draw ? 'selected-chip' : 'danger-chip'}`}>
                          {seat.outcome.won ? `+🪙 ${seat.outcome.netProfit}` : seat.outcome.draw ? 'Empate' : `-🪙 ${seat.bet}`}
                        </span>
                      )}
                    </div>
                  </div>

                  {idx > 0 && !seat.isBot && (phase === 'betting' || phase === 'finished') && (
                    <div className="bot-count-pills" style={{ marginBottom: '8px' }}>
                      {MINI_CHIPS.map((val) => (
                        <button
                          key={val}
                          type="button"
                          className={`bot-count-pill ${seat.bet === val ? 'active' : ''}`}
                          onClick={() => {
                            playSfx('select');
                            setSeats((prev) => prev.map((x, i) => (i === idx ? { ...x, bet: val } : x)));
                          }}
                        >
                          🪙 {val}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="siete-cards-row">
                    {seat.hand.length === 0 ? (
                      <div className="siete-placeholder">
                        {idx === 0 ? 'Elige tu ficha y pulsa "Repartir"' : `Listo con 🪙 ${seat.bet}`}
                      </div>
                    ) : (
                      <AnimatePresence>
                        {seat.hand.map((card, cIdx) => (
                          <PlayingCard
                            key={card.id}
                            card={card}
                            cardBack={equippedBack}
                            compact={seats.length > 2}
                            dealIndex={cIdx}
                          />
                        ))}
                      </AnimatePresence>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="action-bar sticky-action-bar glass" style={{ margin: 0 }}>
            {(phase === 'betting' || phase === 'finished') ? (
              <button className="btn btn-gold" onClick={startRound}>
                {phase === 'finished' ? <RotateCcw size={16} /> : <Coins size={16} />}
                {phase === 'finished' ? `Apostar de Nuevo (🪙 ${seat0Bet})` : `Repartir Mano (🪙 ${seat0Bet})`}
              </button>
            ) : isHumanTurn ? (
              <>
                <button className="btn btn-emerald" onClick={handleHit}>
                  <Plus size={16} /> Pedir Carta
                </button>
                <button className="btn btn-gold" onClick={handleStand}>
                  <ShieldCheck size={16} /> Plantarse ({formatScore(activeSeatScore)})
                </button>
              </>
            ) : (
              <span className="count-chip score-chip" style={{ padding: '10px 16px' }}>
                {phase === 'dealer' ? '🎩 Turno de La Banca...' : `🤖 Turno de ${activeSeat?.name || 'Bot'}...`}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
