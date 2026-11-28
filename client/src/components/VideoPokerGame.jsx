import { useState, useEffect, useRef } from 'react';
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
  JACKS_OR_BETTER_PAYTABLE,
  buildNextSeat,
  chooseVideoPokerHolds,
  comparePokerHands,
  createEnglishDeck,
  evaluateJacksOrBetter,
  evaluatePoker5
} from '../utils/englishDeckGames';

const BET_CHIPS = [10, 25, 50, 100];

export const VideoPokerGame = ({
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
  const [activeBet, setActiveBet] = useState(25);
  const [phase, setPhase] = useState('betting'); // betting | holding | finished
  const [turnIdx, setTurnIdx] = useState(0);
  const [inspectSeatIdx, setInspectSeatIdx] = useState(0);
  const [drawSeq, setDrawSeq] = useState(0);
  const [heldIndices, setHeldIndices] = useState([]);
  const [tableRanking, setTableRanking] = useState([]);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [coinFx, setCoinFx] = useState(null);
  const [stamp, setStamp] = useState(null);

  const timerRef = useRef(null);
  const tokenRef = useRef(0);
  const stampTimerRef = useRef(null);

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
    setTurnIdx(0);
    setInspectSeatIdx(0);
    setTableRanking([]);
    setScreen('setup');
  };

  const handleStartFromSetup = (confirmedRoster) => {
    tokenRef.current += 1;
    if (timerRef.current) clearTimeout(timerRef.current);
    setSetupSeats(confirmedRoster);

    const prevMap = new Map(seats.map((s) => [s.id, s]));
    const nextSeats = confirmedRoster.map((s) => {
      const existing = prevMap.get(s.id);
      return {
        id: s.id,
        name: s.name,
        isBot: Boolean(s.isBot),
        chips: existing?.chips ?? 500,
        hand: [],
        deck: [],
        evalResult: null,
        pokerEval: null
      };
    });
    setSeats(nextSeats);
    setTableRanking([]);
    setHeldIndices([]);
    setTurnIdx(0);
    setInspectSeatIdx(0);
    setPhase('betting');
    setScreen('table');
    playSfx('select');
  };

  const finalizeRound = (finalSeats) => {
    const ranked = finalSeats
      .map((s, idx) => ({
        idx,
        id: s.id,
        name: s.name,
        isBot: s.isBot,
        rankName: s.evalResult?.rankName || '',
        payout: s.evalResult?.payout || 0,
        pokerEval: s.pokerEval || evaluatePoker5(s.hand)
      }))
      .sort((a, b) => comparePokerHands(b.pokerEval, a.pokerEval));

    const p0Seat = finalSeats[0];
    const p0Payout = p0Seat?.evalResult?.payout || 0;
    const isTableTop = finalSeats.length > 1 && ranked[0]?.idx === 0 &&
      (ranked.length < 2 || comparePokerHands(ranked[0].pokerEval, ranked[1].pokerEval) > 0);
    const tableBonus = isTableTop ? 25 : 0;
    const totalCredit = p0Payout + tableBonus;

    if (totalCredit > 0) {
      onChangeCoins((prev) => prev + totalCredit);
      showCoinFx(`+${totalCredit}`, 'win');
      playSfx((p0Seat?.evalResult?.multiplier || 0) >= 25 ? 'conquian' : 'win');
      if (p0Payout > 0) {
        triggerStamp(`🎰 ${p0Seat.evalResult.rankName} (+${totalCredit} 🪙)`, 'gold');
      } else if (isTableTop) {
        triggerStamp(`🏆 Mejor Mano en Mesa (+25 🪙)`, 'emerald');
      }
    } else {
      playSfx('lose');
    }

    onRecordGameResult({
      won: totalCredit > 0,
      draw: false,
      xpGain: totalCredit > 0 ? 20 + (p0Seat?.evalResult?.multiplier || 1) : 8
    });

    setTurnIdx(0);
    setInspectSeatIdx(0);
    setTableRanking(ranked);
    setPhase('finished');
  };

  const advanceSeatTurn = (currSeats, nextIdx, committedBet, matchTok) => {
    if (matchTok !== tokenRef.current) return;
    if (nextIdx >= currSeats.length) {
      finalizeRound(currSeats);
      return;
    }

    setTurnIdx(nextIdx);
    setHeldIndices([]);
    setPhase('holding');

    const actor = currSeats[nextIdx];
    if (actor?.isBot) {
      timerRef.current = setTimeout(() => {
        if (matchTok !== tokenRef.current) return;
        const botHolds = chooseVideoPokerHolds(actor.hand);
        const d = [...actor.deck];
        const finalHand = actor.hand.map((card, i) => (
          botHolds.includes(i) ? card : (d.shift() || card)
        ));
        const res = evaluateJacksOrBetter(finalHand);
        const payout = committedBet * res.multiplier;
        const pEval = evaluatePoker5(finalHand);

        const updatedSeats = currSeats.map((s, idx) =>
          idx === nextIdx
            ? {
                ...s,
                hand: finalHand,
                deck: d,
                chips: s.chips + payout,
                evalResult: { ...res, payout },
                pokerEval: pEval
              }
            : s
        );
        setSeats(updatedSeats);
        playSfx('flip');
        advanceSeatTurn(updatedSeats, nextIdx + 1, committedBet, matchTok);
      }, 650);
    }
  };

  const dealHand = () => {
    tokenRef.current += 1;
    const matchTok = tokenRef.current;
    if (timerRef.current) clearTimeout(timerRef.current);

    const committed = bet;
    const needsRescue = coins < committed;
    onChangeCoins((prev) => (prev < committed ? prev + 500 : prev) - committed);
    if (needsRescue) {
      playSfx('coin');
      addToast?.('¡Rescate del banco! +500 🪙 para seguir jugando.', 'success');
    } else {
      showCoinFx(`-${committed}`, 'lose');
    }

    const dealtSeats = seats.map((s, idx) => {
      const d = createEnglishDeck();
      const initialFive = d.splice(0, 5);
      let nextChips = s.chips ?? 500;
      if (idx > 0) {
        if (nextChips < committed) nextChips += 500;
        nextChips -= committed;
      }
      return {
        ...s,
        chips: nextChips,
        hand: initialFive,
        deck: d,
        evalResult: null,
        pokerEval: null
      };
    });

    setActiveBet(committed);
    setTurnIdx(0);
    setInspectSeatIdx(0);
    setDrawSeq((q) => q + 1);
    setSeats(dealtSeats);
    setTableRanking([]);
    playSfx('deal');
    advanceSeatTurn(dealtSeats, 0, committed, matchTok);
  };

  const toggleHold = (idx) => {
    if (phase !== 'holding' || seats[turnIdx]?.isBot) return;
    playSfx('select');
    setHeldIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const drawReplacements = () => {
    if (phase !== 'holding' || seats[turnIdx]?.isBot) return;
    const matchTok = tokenRef.current;
    const actor = seats[turnIdx];
    const d = [...actor.deck];
    const finalHand = actor.hand.map((card, i) => (
      heldIndices.includes(i) ? card : (d.shift() || card)
    ));
    const res = evaluateJacksOrBetter(finalHand);
    const payout = activeBet * res.multiplier;
    const pEval = evaluatePoker5(finalHand);

    const updatedSeats = seats.map((s, idx) =>
      idx === turnIdx
        ? {
            ...s,
            hand: finalHand,
            deck: d,
            chips: idx === 0 ? s.chips : s.chips + payout,
            evalResult: { ...res, payout },
            pokerEval: pEval
          }
        : s
    );

    setDrawSeq((q) => q + 1);
    setSeats(updatedSeats);
    playSfx('flip');
    advanceSeatTurn(updatedSeats, turnIdx + 1, activeBet, matchTok);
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
        title="🎰 Video Poker (Jacks or Better)"
        subtitle="Juega solo contra la tabla de pagos 250x o añade hasta 4 jugadores locales / bots para competir por la mejor mano"
        badgeText="1–4 Jugadores · 250x"
        maxSeats={4}
        seats={setupSeats}
        onChangeSeats={setSetupSeats}
        presets={presets}
        onStart={handleStartFromSetup}
        startLabel={`Ir a la Mesa de Video Poker (${setupSeats.length} ${setupSeats.length === 1 ? 'jugador' : 'jugadores'})`}
        theme={theme}
        equippedTable={equippedTable}
        coins={coins}
        muted={muted}
        onToggleMute={onToggleMute}
        onToggleTheme={onToggleTheme}
        onOpenShop={onOpenShop}
        onOpenGuide={() => (onOpenGuide ? onOpenGuide('videopoker') : setRulesOpen(true))}
        onBackToHub={onBackToHub}
      />
    );
  }

  const activeSeat = seats[turnIdx] || seats[0];
  const displaySeat = phase === 'finished' ? (seats[inspectSeatIdx] || seats[0]) : activeSeat;
  const displayHand = displaySeat?.hand || [];
  const liveEval = displayHand.length === 5 ? evaluateJacksOrBetter(displayHand) : null;
  const p0Eval = seats[0]?.evalResult;
  const tableWinBonus =
    tableRanking.length > 1 &&
    tableRanking[0]?.idx === 0 &&
    comparePokerHands(tableRanking[0].pokerEval, tableRanking[1].pokerEval) > 0
      ? 25
      : 0;
  const p0TotalReturn = (p0Eval?.payout || 0) + tableWinBonus;
  const displayEval = displaySeat?.evalResult;

  return (
    <div className="app-container" data-theme={theme} data-table={equippedTable}>
      <VictoryConfetti active={phase === 'finished' && p0TotalReturn > activeBet} />
      <TableStamp stamp={stamp} />
      <div className="game-table">
        <header className="top-bar glass" style={{ borderRadius: 0 }}>
          <div className="top-bar-left">
            <button className="btn btn-ghost" style={{ padding: '7px 12px' }} onClick={onBackToHub}>
              <ArrowLeft size={16} /> <span className="hide-xs">Juegos</span>
            </button>
            <strong style={{ color: 'var(--gold)' }}>🎰 Video Poker (Jacks or Better)</strong>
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
                    <p>Toca las que quieras conservar (<strong>GUARDAR</strong>) y pulsa <strong>Cambiar Cartas</strong>. En modo multi-jugador cada asiento juega su turno.</p>
                  </div>
                  <div className="rule-card">
                    <h4>2. Premios y Bono de Mesa</h4>
                    <p>Cobra desde <strong>Par de Jotas</strong> hasta <strong>250x</strong>, y en mesas multi-jugador la mejor mano gana reconocimiento extra.</p>
                  </div>
                </div>
                <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
                  <button className="btn btn-gold" onClick={() => setRulesOpen(false)}>¡Entendido!</button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="siete-board" style={{ maxWidth: '940px' }}>
          <div className="vp-paytable glass">
            {JACKS_OR_BETTER_PAYTABLE.map((row) => {
              const activeKey = (phase === 'finished' ? p0Eval?.key : null) || liveEval?.key;
              const hit = activeKey === row.key;
              return (
                <div key={row.key} className={`vp-pay-row ${hit ? 'hit' : ''}`}>
                  <span>{row.label}</span>
                  <strong>{row.multiplier}x (🪙 {bet * row.multiplier})</strong>
                </div>
              );
            })}
          </div>

          {seats.length > 1 && (
            <div className="table-seats-bar">
              {seats.map((s, idx) => {
                const isSelectedSeat = phase === 'finished' ? idx === inspectSeatIdx : phase === 'holding' && idx === turnIdx;
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={phase !== 'finished'}
                    onClick={() => {
                      if (phase !== 'finished') return;
                      playSfx('select');
                      setInspectSeatIdx(idx);
                    }}
                    className={`waiting-seat glass seat-inspect-btn ${isSelectedSeat ? 'me' : ''}`}
                    style={{ padding: '8px 12px', flex: '1 1 160px', textAlign: 'left' }}
                    title={phase === 'finished' ? `Ver cartas de ${s.name}` : undefined}
                  >
                    <span>{s.isBot ? '🤖' : '🙋'}</span>
                    <div style={{ textAlign: 'left', flex: 1 }}>
                      <strong style={{ fontSize: '0.88rem' }}>{s.name}</strong>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                        {s.evalResult ? `${s.evalResult.rankName} (🪙 ${s.evalResult.payout})` : phase === 'holding' && idx === turnIdx ? 'En turno' : 'Esperando'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="siete-zone glass">
            <div className="siete-zone-header">
              <span>
                {phase === 'holding' && activeSeat
                  ? (activeSeat.isBot
                    ? `🤖 Turno automático de ${activeSeat.name}...`
                    : `🙋 Turno de ${activeSeat.name} — Toca las cartas a GUARDAR`)
                  : `Mano de ${displaySeat?.name || 'Jugador'}${phase === 'finished' && seats.length > 1 ? ` · Toca un asiento arriba para inspeccionar` : ''}`}
              </span>
              {phase === 'finished' && displayEval ? (
                <span className={`count-chip ${displayEval.payout > 0 ? 'selected-chip' : 'danger-chip'}`}>
                  {displayEval.rankName} {displayEval.payout > 0 ? `(+${displayEval.payout} 🪙)` : ''}
                </span>
              ) : liveEval && (
                <span className="count-chip score-chip">{liveEval.rankName}</span>
              )}
            </div>

            <div className="siete-cards-row">
              {displayHand.length === 0 ? (
                <div className="siete-placeholder">Elige tu apuesta y pulsa &ldquo;Repartir 5 Cartas&rdquo;</div>
              ) : (
                displayHand.map((card, i) => {
                  const held = heldIndices.includes(i);
                  return (
                    <div key={`${card.id}-${displaySeat?.id}-${drawSeq}`} className="escoba-card-wrap">
                      {phase === 'holding' && !activeSeat?.isBot && (
                        <motion.span
                          key={`${i}-${held}`}
                          initial={{ scale: 0.85 }}
                          animate={{ scale: held ? 1.08 : 1 }}
                          className={`hold-tag ${held ? 'active' : ''}`}
                        >
                          {held ? 'GUARDAR ✓' : 'CAMBIAR'}
                        </motion.span>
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

          {phase === 'finished' && tableRanking.length > 1 && (
            <div className="multi-scoreboard glass">
              <div className="section-label"><Trophy size={15} /> Marcador de la Mesa</div>
              <div className="standings-list">
                {tableRanking.map((r, pos) => (
                  <div key={r.id} className={`standing-row ${r.idx === inspectSeatIdx ? 'me' : ''}`}>
                    <span>#{pos + 1} {r.isBot ? '🤖' : '🙋'} <strong>{r.name}</strong></span>
                    <span>{r.pokerEval?.name} · 🪙 {r.payout}{pos === 0 && r.idx === 0 ? ' (+25 bono)' : ''}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {phase === 'finished' && p0Eval && (() => {
            const netProfit = p0TotalReturn - activeBet;
            return (
              <div className="siete-center">
                <motion.div
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className={`siete-outcome-banner glass ${p0TotalReturn > activeBet ? 'win' : netProfit === 0 ? 'draw' : 'lose'}`}
                >
                  <Trophy size={20} color={p0TotalReturn > 0 ? '#fbbf24' : '#94a3b8'} />
                  <div>
                    <strong>{p0Eval.rankName}</strong>
                    <p className="economy-line">
                      Apostaste 🪙 {activeBet} · Retorno 🪙 {p0TotalReturn} ·{' '}
                      <strong style={{ color: netProfit > 0 ? '#34d399' : netProfit === 0 ? '#fde68a' : '#fca5a5' }}>
                        Neto {netProfit >= 0 ? `+${netProfit}` : netProfit} 🪙
                      </strong>
                    </p>
                  </div>
                  <button type="button" className="btn btn-gold inline-replay-btn" onClick={dealHand}>
                    <RotateCcw size={15} /> Volver a Jugar
                  </button>
                </motion.div>
              </div>
            );
          })()}

          <div className="action-bar sticky-action-bar glass" style={{ margin: 0, gap: '12px' }}>
            {phase === 'holding' ? (
              activeSeat?.isBot ? (
                <span className="count-chip score-chip" style={{ padding: '10px 16px' }}>
                  🤖 {activeSeat.name} eligiendo descartes...
                </span>
              ) : (
                <button className="btn btn-emerald" onClick={drawReplacements}>
                  <RefreshCw size={16} /> Cambiar No Guardadas ({5 - heldIndices.length})
                </button>
              )
            ) : (
              <>
                <div className="chip-selector" style={{ gap: '8px' }}>
                  {BET_CHIPS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      className={`poker-chip chip-${val} ${bet === val ? 'active' : ''}`}
                      style={{ width: '42px', height: '42px', fontSize: '0.8rem' }}
                      onClick={() => { playSfx('select'); setBet(val); }}
                    >
                      {val}
                    </button>
                  ))}
                </div>
                <button className="btn btn-gold" onClick={dealHand}>
                  {phase === 'finished' ? <RotateCcw size={16} /> : <Coins size={16} />}
                  {phase === 'finished' ? `Volver a Jugar (🪙 ${bet})` : `Repartir 5 Cartas (🪙 ${bet})`}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
