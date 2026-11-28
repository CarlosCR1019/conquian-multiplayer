import { useState, useEffect, useRef } from 'react';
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
  Users,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { playSfx } from '../audio';
import { EnglishCard } from './EnglishCard';
import { TableSeatsSetup } from './TableSeatsSetup';
import { VictoryConfetti, TableStamp } from './TableFx';
import {
  buildNextSeat,
  createEnglishDeck,
  getHiLoMultipliers,
  getRankLabel
} from '../utils/englishDeckGames';

const BET_CHIPS = [10, 25, 50, 100];

export const HiLoGame = ({
  playerName = 'Jugador 1',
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
  const [screen, setScreen] = useState('setup');
  const [setupSeats, setSetupSeats] = useState(() => [
    { id: 'p1', name: playerName || 'Jugador 1', isBot: false }
  ]);
  const [seats, setSeats] = useState([]);
  const [bet, setBet] = useState(25);
  const [roundSummary, setRoundSummary] = useState(null);
  const [phase, setPhase] = useState('betting'); // betting | playing | finished
  const [turnIdx, setTurnIdx] = useState(0);
  const [deck, setDeck] = useState([]);
  const [currentCard, setCurrentCard] = useState(null);
  const [previousCard, setPreviousCard] = useState(null);
  const [pot, setPot] = useState(0);
  const [streak, setStreak] = useState(0);
  const [cardSeq, setCardSeq] = useState(0);
  const [statusMsg, setStatusMsg] = useState('Elige tu apuesta para comenzar la racha');
  const [ranking, setRanking] = useState([]);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [coinFx, setCoinFx] = useState(null);
  const [stamp, setStamp] = useState(null);

  const timerRef = useRef(null);
  const stampTimerRef = useRef(null);
  const tokenRef = useRef(0);
  const committedBetRef = useRef(25);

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
    setTimeout(() => setCoinFx((c) => (c?.id === id ? null : c)), 1600);
  };

  const triggerStamp = (text, tone = 'gold') => {
    const id = Date.now() + Math.random();
    setStamp({ id, text, tone });
    if (stampTimerRef.current) clearTimeout(stampTimerRef.current);
    stampTimerRef.current = setTimeout(() => setStamp(null), 1900);
  };

  const openPlayersSetup = () => {
    tokenRef.current += 1;
    if (timerRef.current) clearTimeout(timerRef.current);
    setPhase('betting');
    setRanking([]);
    setRoundSummary(null);
    setCurrentCard(null);
    setPreviousCard(null);
    setScreen('setup');
  };

  const handleStartFromSetup = (confirmedRoster) => {
    tokenRef.current += 1;
    if (timerRef.current) clearTimeout(timerRef.current);
    setSetupSeats(confirmedRoster);

    const nextSeats = confirmedRoster.map((s) => ({
      id: s.id,
      name: s.name,
      isBot: Boolean(s.isBot),
      finalPot: 0,
      bestStreak: 0,
      status: 'waiting'
    }));
    setSeats(nextSeats);
    setRanking([]);
    setRoundSummary(null);
    setCurrentCard(null);
    setPreviousCard(null);
    setPot(0);
    setStreak(0);
    setPhase('betting');
    setStatusMsg('Elige la apuesta y pulsa "Empezar Racha"');
    setScreen('table');
    playSfx('select');
  };

  const finishAllSeats = (finalSeats) => {
    const sorted = [...finalSeats].sort((a, b) => (
      b.finalPot !== a.finalPot ? b.finalPot - a.finalPot : b.bestStreak - a.bestStreak
    ));
    const p0 = finalSeats[0];
    const p0Pot = p0?.finalPot || 0;
    const isMulti = finalSeats.length > 1;
    const p0TopWinner = isMulti && sorted[0]?.id === p0?.id && p0Pot > 0 &&
      (sorted.length < 2 || sorted[0].finalPot > sorted[1].finalPot);
    const totalReturn = p0Pot + (p0TopWinner ? 25 : 0);
    const committed = committedBetRef.current || bet;
    const netProfit = totalReturn - committed;

    if (totalReturn > 0) {
      onChangeCoins((prev) => prev + totalReturn);
      showCoinFx(`+${totalReturn}`, netProfit > 0 ? 'win' : 'draw');
      playSfx('win');
    } else {
      playSfx('lose');
    }

    onRecordGameResult({
      won: netProfit > 0,
      draw: netProfit === 0,
      xpGain: totalReturn > 0 ? 15 + (p0?.bestStreak || 0) * 10 : 8 + (p0?.bestStreak || 0) * 3
    });

    setRoundSummary({
      committed,
      payout: totalReturn,
      netProfit,
      title: totalReturn > 0
        ? (p0TopWinner ? '🏆 ¡Ganaste la Mesa Hi-Lo!' : '💰 ¡Racha Cobrada!')
        : 'Racha Perdida'
    });
    setRanking(sorted);
    setPhase('finished');
    if (isMulti && sorted[0]) {
      setStatusMsg(`🏆 Ganador de la ronda: ${sorted[0].name} con 🪙 ${sorted[0].finalPot} (${sorted[0].bestStreak} aciertos)`);
    }
  };

  const beginSeatTurn = (currSeats, sIdx, committedBet, matchTok) => {
    if (matchTok !== tokenRef.current) return;
    if (sIdx >= currSeats.length) {
      finishAllSeats(currSeats);
      return;
    }

    const actor = currSeats[sIdx];
    const d = createEnglishDeck();
    const first = d.shift();

    setTurnIdx(sIdx);
    setDeck(d);
    setCurrentCard(first);
    setPreviousCard(null);
    setCardSeq((q) => q + 1);
    setPot(committedBet);
    setStreak(0);
    setPhase('playing');
    setStatusMsg(`Turno de ${actor.name}: carta ${getRankLabel(first.rank)} — ¿Mayor o Menor?`);
    playSfx('deal');

    if (actor.isBot) {
      const stepBot = (bCurr, bDeck, bPot, bStreak) => {
        if (matchTok !== tokenRef.current) return;
        timerRef.current = setTimeout(() => {
          if (matchTok !== tokenRef.current) return;

          if (bStreak >= 2 && (bStreak >= 4 || Math.random() < 0.45)) {
            const updatedSeats = currSeats.map((s, idx) =>
              idx === sIdx ? { ...s, finalPot: bPot, bestStreak: bStreak, status: 'cashed' } : s
            );
            setSeats(updatedSeats);
            setPot(bPot);
            setStreak(bStreak);
            setStatusMsg(`🤖 ${actor.name} cobró 🪙 ${bPot} (racha de ${bStreak})`);
            playSfx('win');
            timerRef.current = setTimeout(() => beginSeatTurn(updatedSeats, sIdx + 1, committedBet, matchTok), 700);
            return;
          }

          const { canHigh, canLow, highMult, lowMult } = getHiLoMultipliers(bCurr.rank);
          const dir = canHigh && (!canLow || highMult <= lowMult) ? 'high' : 'low';
          const mult = dir === 'high' ? highMult : lowMult;
          const pool = bDeck.length > 0 ? [...bDeck] : createEnglishDeck().filter(c => c.id !== bCurr.id);
          const nextC = pool.shift();

          setDeck(pool);
          setPreviousCard(bCurr);
          setCurrentCard(nextC);
          setCardSeq((q) => q + 1);
          playSfx('flip');

          if (nextC.rank === bCurr.rank) {
            setStatusMsg(`🤖 ${actor.name}: empate en ${getRankLabel(nextC.rank)} — sigue en juego`);
            stepBot(nextC, pool, bPot, bStreak);
            return;
          }

          const isRight = dir === 'high' ? nextC.rank > bCurr.rank : nextC.rank < bCurr.rank;
          if (isRight) {
            const nextPot = Math.max(bPot + 1, Math.round(bPot * mult));
            const nextStreak = bStreak + 1;
            setPot(nextPot);
            setStreak(nextStreak);
            setStatusMsg(`🤖 ${actor.name} acertó (${mult}x) → 🪙 ${nextPot}`);
            playSfx('coin');
            stepBot(nextC, pool, nextPot, nextStreak);
          } else {
            const updatedSeats = currSeats.map((s, idx) =>
              idx === sIdx ? { ...s, finalPot: 0, bestStreak: bStreak, status: 'busted' } : s
            );
            setSeats(updatedSeats);
            setPot(0);
            setStatusMsg(`🤖 ${actor.name} falló con ${getRankLabel(nextC.rank)} (🪙 0)`);
            playSfx('lose');
            timerRef.current = setTimeout(() => beginSeatTurn(updatedSeats, sIdx + 1, committedBet, matchTok), 750);
          }
        }, 620);
      };

      stepBot(first, d, committedBet, 0);
    }
  };

  const startStreak = () => {
    tokenRef.current += 1;
    const matchTok = tokenRef.current;
    if (timerRef.current) clearTimeout(timerRef.current);

    const committed = bet;
    committedBetRef.current = committed;
    setRoundSummary(null);
    const needsRescue = coins < committed;
    onChangeCoins((prev) => (prev < committed ? prev + 500 : prev) - committed);
    if (needsRescue) {
      playSfx('coin');
      addToast?.('¡Rescate del banco! +500 🪙 para jugar.', 'success');
    } else {
      showCoinFx(`-${committed}`, 'lose');
    }

    const freshSeats = seats.map((s) => ({
      ...s,
      finalPot: 0,
      bestStreak: 0,
      status: 'waiting'
    }));
    setSeats(freshSeats);
    setRanking([]);
    beginSeatTurn(freshSeats, 0, committed, matchTok);
  };

  const activeSeat = seats[turnIdx];
  const isHumanTurn = Boolean(phase === 'playing' && activeSeat && !activeSeat.isBot);

  const handleGuess = (dir) => {
    if (!isHumanTurn || !currentCard) return;
    const matchTok = tokenRef.current;

    const pool = deck.length > 0 ? [...deck] : createEnglishDeck().filter(c => c.id !== currentCard.id);
    const nextCard = pool.shift();
    const { highMult, lowMult } = getHiLoMultipliers(currentCard.rank);
    const mult = dir === 'high' ? highMult : lowMult;

    setDeck(pool);
    setPreviousCard(currentCard);
    setCurrentCard(nextCard);
    setCardSeq((q) => q + 1);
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
      setStatusMsg(`¡Acertaste (${mult}x)! Bote de ${activeSeat.name}: 🪙 ${nextPot} (Racha: ${nextStreak})`);
      if (nextStreak >= 2) triggerStamp(`🔥 ¡Racha de ${nextStreak}! Bote 🪙 ${nextPot}`, 'emerald');
      playSfx('coin');
    } else {
      const updatedSeats = seats.map((s, idx) =>
        idx === turnIdx ? { ...s, finalPot: 0, bestStreak: streak, status: 'busted' } : s
      );
      setSeats(updatedSeats);
      setPot(0);
      setStatusMsg(`${activeSeat.name} falló: salió ${getRankLabel(nextCard.rank)}.`);
      triggerStamp(`💥 Falló con ${getRankLabel(nextCard.rank)}`, 'crimson');
      playSfx('lose');

      if (turnIdx + 1 < updatedSeats.length) {
        timerRef.current = setTimeout(() => beginSeatTurn(updatedSeats, turnIdx + 1, bet, matchTok), 850);
      } else {
        finishAllSeats(updatedSeats);
      }
    }
  };

  const handleCashOut = () => {
    if (!isHumanTurn || streak === 0 || pot <= 0) return;
    const matchTok = tokenRef.current;
    const updatedSeats = seats.map((s, idx) =>
      idx === turnIdx ? { ...s, finalPot: pot, bestStreak: streak, status: 'cashed' } : s
    );
    setSeats(updatedSeats);
    setStatusMsg(`💰 ${activeSeat.name} cobró 🪙 ${pot} con racha de ${streak}.`);
    triggerStamp(`💰 ¡Cobró +${pot} 🪙!`, 'gold');
    playSfx('win');

    if (turnIdx + 1 < updatedSeats.length) {
      timerRef.current = setTimeout(() => beginSeatTurn(updatedSeats, turnIdx + 1, bet, matchTok), 800);
    } else {
      finishAllSeats(updatedSeats);
    }
  };

  if (screen === 'setup') {
    const p1 = { id: 'p1', name: playerName || 'Jugador 1', isBot: false };
    const presets = [
      { id: 'solo', label: 'Solo (1P)', active: setupSeats.length === 1, buildSeats: () => [p1] },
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
        id: '4p',
        label: 'Mesa de 4 (Bots)',
        active: setupSeats.length === 4,
        buildSeats: () => {
          const list = [p1];
          for (let i = 0; i < 3; i++) list.push(buildNextSeat(list, { isBot: true }));
          return list;
        }
      },
      {
        id: '6p',
        label: 'Mesa de 6',
        active: setupSeats.length === 6,
        buildSeats: () => {
          const list = [p1];
          for (let i = 0; i < 5; i++) list.push(buildNextSeat(list, { isBot: true }));
          return list;
        }
      }
    ];

    return (
      <TableSeatsSetup
        title="📈 Mayor o Menor (Hi-Lo)"
        subtitle="Encadena aciertos hasta 6x jugando solo o añade hasta 6 jugadores locales / bots en duelos de racha"
        badgeText="1–6 Jugadores · 6x"
        maxSeats={6}
        seats={setupSeats}
        onChangeSeats={setSetupSeats}
        presets={presets}
        onStart={handleStartFromSetup}
        startLabel={`Ir a la Mesa Hi-Lo (${setupSeats.length} ${setupSeats.length === 1 ? 'jugador' : 'jugadores'})`}
        theme={theme}
        equippedTable={equippedTable}
        coins={coins}
        muted={muted}
        onToggleMute={onToggleMute}
        onToggleTheme={onToggleTheme}
        onOpenShop={onOpenShop}
        onOpenGuide={() => (onOpenGuide ? onOpenGuide('hilo') : setRulesOpen(true))}
        onBackToHub={onBackToHub}
      />
    );
  }

  const mults = currentCard ? getHiLoMultipliers(currentCard.rank) : { canHigh: true, canLow: true, highMult: 1.5, lowMult: 1.5 };

  return (
    <div className="app-container" data-theme={theme} data-table={equippedTable}>
      <VictoryConfetti active={phase === 'finished' && (roundSummary?.netProfit || 0) > 0} />
      <TableStamp stamp={stamp} />
      <div className="game-table">
        <header className="top-bar glass" style={{ borderRadius: 0 }}>
          <div className="top-bar-left">
            <button className="btn btn-ghost" style={{ padding: '7px 12px' }} onClick={onBackToHub}>
              <ArrowLeft size={16} /> <span className="hide-xs">Juegos</span>
            </button>
            <strong style={{ color: 'var(--gold)' }}>📈 Mayor o Menor (Hi-Lo)</strong>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ padding: '6px 10px', fontSize: '0.82rem' }}
              onClick={openPlayersSetup}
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
                    <p>Cobra el bote tras acertar para asegurar tus monedas. En mesas multi-jugador gana quien asegure el bote más alto.</p>
                  </div>
                </div>
                <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
                  <button className="btn btn-gold" onClick={() => setRulesOpen(false)}>¡Entendido!</button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="siete-board" style={{ maxWidth: '820px' }}>
          <div className="action-banner-slot">
            <div className="action-banner">{statusMsg}</div>
          </div>

          {seats.length > 1 && (
            <div className="table-seats-bar">
              {seats.map((s, idx) => (
                <div
                  key={s.id}
                  className={`waiting-seat glass ${phase === 'playing' && idx === turnIdx ? 'me' : ''}`}
                  style={{ padding: '8px 12px', flex: '1 1 150px' }}
                >
                  <span>{s.isBot ? '🤖' : '🙋'}</span>
                  <div style={{ textAlign: 'left', flex: 1 }}>
                    <strong style={{ fontSize: '0.86rem' }}>{s.name}</strong>
                    <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                      {s.status === 'cashed'
                        ? `🪙 ${s.finalPot} (${s.bestStreak}🔥)`
                        : s.status === 'busted'
                          ? 'Falló (🪙 0)'
                          : phase === 'playing' && idx === turnIdx
                            ? `Jugando (${streak}🔥)`
                            : 'En espera'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="siete-zone glass" style={{ alignItems: 'center', justifyContent: 'center', minHeight: '220px' }}>
            <div className="siete-zone-header" style={{ width: '100%' }}>
              <span>{activeSeat ? `${activeSeat.isBot ? '🤖' : '🙋'} ${activeSeat.name}` : playerName} · Racha: <strong>🔥 {streak}</strong></span>
              <span className="siete-pot-pill" style={{ padding: '4px 12px', fontSize: '0.9rem' }}>
                <Trophy size={14} color="#fbbf24" /> Bote:{' '}
                <motion.strong key={pot} initial={{ scale: 1.25 }} animate={{ scale: 1 }} transition={{ duration: 0.22 }}>
                  🪙 {pot}
                </motion.strong>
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
                    <AnimatePresence mode="popLayout">
                      <EnglishCard key={`${currentCard.id}-${cardSeq}`} card={currentCard} highlighted={phase === 'playing'} />
                    </AnimatePresence>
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

          {phase === 'finished' && ranking.length > 1 && (
            <div className="multi-scoreboard glass">
              <div className="section-label"><Trophy size={15} /> Podio de la Ronda</div>
              <div className="standings-list">
                {ranking.map((r, pos) => (
                  <div key={r.id} className="standing-row">
                    <span>#{pos + 1} {r.isBot ? '🤖' : '🙋'} <strong>{r.name}</strong></span>
                    <span>🪙 {r.finalPot} · 🔥 {r.bestStreak} aciertos{pos === 0 && r.id === seats[0]?.id && r.finalPot > 0 ? ' (+25 bono)' : ''}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(phase === 'betting' || phase === 'finished') && (
            <div className="siete-center">
              {phase === 'finished' && roundSummary && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className={`siete-outcome-banner glass ${roundSummary.netProfit > 0 ? 'win' : roundSummary.netProfit === 0 ? 'draw' : 'lose'}`}
                >
                  <Trophy size={20} color={roundSummary.payout > 0 ? '#fbbf24' : '#94a3b8'} />
                  <div>
                    <strong>{roundSummary.title}</strong>
                    <p className="economy-line">
                      Apostaste 🪙 {roundSummary.committed} · Retorno 🪙 {roundSummary.payout} ·{' '}
                      <strong style={{ color: roundSummary.netProfit > 0 ? '#34d399' : roundSummary.netProfit === 0 ? '#fde68a' : '#fca5a5' }}>
                        Neto {roundSummary.netProfit >= 0 ? `+${roundSummary.netProfit}` : roundSummary.netProfit} 🪙
                      </strong>
                    </p>
                  </div>
                  <button type="button" className="btn btn-gold inline-replay-btn" onClick={startStreak}>
                    <RotateCcw size={15} /> Volver a Jugar
                  </button>
                </motion.div>
              )}
              <div className="chip-selector">
                {BET_CHIPS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    className={`poker-chip chip-${val} ${bet === val ? 'active' : ''}`}
                    onClick={() => { playSfx('select'); setBet(val); }}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="action-bar sticky-action-bar glass" style={{ margin: 0 }}>
            {phase === 'playing' ? (
              activeSeat?.isBot ? (
                <span className="count-chip score-chip" style={{ padding: '10px 16px' }}>
                  🤖 Turno automático de {activeSeat.name}...
                </span>
              ) : (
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
              )
            ) : (
              <button className="btn btn-gold" onClick={startStreak}>
                {phase === 'finished' ? <RotateCcw size={16} /> : <Coins size={16} />}
                {phase === 'finished' ? `Volver a Jugar (🪙 ${bet})` : `Empezar Racha (🪙 ${bet})`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
