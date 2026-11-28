import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Coins,
  Moon,
  Palette,
  RotateCcw,
  Star,
  Sun,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { playSfx } from '../audio';
import { EnglishCard } from './EnglishCard';
import { DIFFICULTIES } from '../utils/gameHelpers';
import {
  createEnglishDeck,
  decideHoldemAIMove,
  evaluateBestPokerHand,
  evaluateHoldemShowdown
} from '../utils/englishDeckGames';

const STARTING_STACK = 500;
const SMALL_BLIND = 10;
const BIG_BLIND = 20;
const EXTRA_BOTS = ['Bot Sofía', 'Bot Mateo', 'Bot Luna', 'Bot Diego'];

const findNextSeatIdx = (seatsList, fromIdx, predicate) => {
  const n = seatsList.length;
  for (let offset = 1; offset <= n; offset++) {
    const idx = (fromIdx + offset) % n;
    if (predicate(seatsList[idx])) return idx;
  }
  return -1;
};

export const TexasHoldemGame = ({
  playerName,
  theme,
  onToggleTheme,
  muted,
  onToggleMute,
  coins,
  onChangeCoins,
  onRecordGameResult,
  difficulty,
  onSelectDifficulty,
  onOpenShop,
  onBackToHub,
  equippedBack = 'classic',
  equippedTable = 'emerald',
  addToast
}) => {
  const [phase, setPhase] = useState('lobby'); // lobby | betting | showdown | matchOver
  const [botCount, setBotCount] = useState(3);
  const [street, setStreet] = useState('preflop'); // preflop | flop | turn | river
  const [deck, setDeck] = useState([]);
  const [seats, setSeats] = useState([]);
  const [community, setCommunity] = useState([]);
  const [pot, setPot] = useState(0);
  const [currentBet, setCurrentBet] = useState(0);
  const [dealerIdx, setDealerIdx] = useState(0);
  const [turnIdx, setTurnIdx] = useState(0);
  const [actedIds, setActedIds] = useState([]);
  const [raiseAmt, setRaiseAmt] = useState(40);
  const [statusText, setStatusText] = useState('');
  const [handResult, setHandResult] = useState(null);
  const [rulesOpen, setRulesOpen] = useState(false);

  const timerRef = useRef(null);
  const activeSessionRef = useRef(false);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const selectedDiff = DIFFICULTIES.find(d => d.id === difficulty) || DIFFICULTIES[1];
  const scaledReward = Math.round(selectedDiff.reward * (1 + (botCount - 1) * 0.45));
  const scaledXpWin = Math.round(selectedDiff.xpWin * (1 + (botCount - 1) * 0.25));

  const playerSeat = seats[0] || { hand: [], stack: STARTING_STACK, bet: 0, folded: false, allIn: false, eliminated: false };
  const myBestHand = evaluateBestPokerHand([...(playerSeat.hand || []), ...community]);

  const finishMatchCheck = (updatedSeats) => {
    const humanLost = (updatedSeats[0]?.stack ?? 0) <= 0;
    const survivors = updatedSeats.filter(s => s.stack > 0);

    if (humanLost || (survivors.length === 1 && survivors[0].id === 'player')) {
      const wonMatch = !humanLost && survivors.length === 1;
      activeSessionRef.current = false;
      setPhase('matchOver');
      if (wonMatch) {
        onChangeCoins((prev) => prev + scaledReward);
        playSfx('win');
        onRecordGameResult({ won: true, draw: false, xpGain: scaledXpWin });
      } else {
        playSfx('lose');
        onRecordGameResult({ won: false, draw: false, xpGain: selectedDiff.xpLoss });
      }
      return true;
    }
    return false;
  };

  const resolveShowdownState = ({ currSeats, currComm, currPot, soloWinnerId = null }) => {
    setPhase('showdown');
    let nextSeats = currSeats.map(s => ({ ...s }));
    let summary;

    if (soloWinnerId) {
      const wIdx = nextSeats.findIndex(s => s.id === soloWinnerId);
      if (wIdx !== -1) nextSeats[wIdx].stack += currPot;
      const wName = nextSeats[wIdx]?.name || 'Ganador';
      summary = {
        winnerIds: [soloWinnerId],
        title: `${wName} gana el bote ($${currPot}) — rivales retirados`,
        evalBySeat: {}
      };
      playSfx(soloWinnerId === 'player' ? 'win' : 'lose');
    } else {
      const inHand = nextSeats.filter(s => !s.eliminated && !s.folded);
      const sd = evaluateHoldemShowdown(inHand, currComm);
      const splitCount = Math.max(1, sd.winnerIds.length);
      const share = Math.floor(currPot / splitCount);
      let rem = currPot % splitCount;

      for (const wid of sd.winnerIds) {
        const idx = nextSeats.findIndex(s => s.id === wid);
        if (idx !== -1) {
          nextSeats[idx].stack += share + (rem > 0 ? 1 : 0);
          if (rem > 0) rem -= 1;
        }
      }

      const winnerNames = sd.winnerIds
        .map(id => nextSeats.find(s => s.id === id)?.name)
        .filter(Boolean)
        .join(' y ');
      summary = {
        winnerIds: sd.winnerIds,
        title: sd.winnerIds.length > 1
          ? `¡Empate! ${winnerNames} dividen $${currPot} (${sd.bestEval?.name})`
          : `¡${winnerNames} gana $${currPot} con ${sd.bestEval?.name}!`,
        evalBySeat: sd.evalBySeat
      };
      playSfx(sd.winnerIds.includes('player') ? 'win' : 'lose');
    }

    nextSeats = nextSeats.map(s => ({ ...s, eliminated: s.stack <= 0 }));
    setSeats(nextSeats);
    setHandResult(summary);
    setStatusText(summary.title);
    finishMatchCheck(nextSeats);
  };

  const advanceStreetState = ({ currSeats, currDeck, currComm, currPot, currStreet, currDealerIdx }) => {
    if (!activeSessionRef.current) return;

    if (currStreet === 'river') {
      resolveShowdownState({ currSeats, currComm, currPot });
      return;
    }

    const d = [...currDeck];
    let nextComm = [...currComm];
    let nextStreet = 'flop';

    if (currStreet === 'preflop') {
      nextComm = [d.shift(), d.shift(), d.shift()];
      nextStreet = 'flop';
    } else if (currStreet === 'flop') {
      nextComm = [...currComm, d.shift()];
      nextStreet = 'turn';
    } else if (currStreet === 'turn') {
      nextComm = [...currComm, d.shift()];
      nextStreet = 'river';
    }

    const resetSeats = currSeats.map(s => ({ ...s, bet: 0, lastAction: s.folded || s.eliminated ? s.lastAction : '' }));
    setDeck(d);
    setCommunity(nextComm);
    setStreet(nextStreet);
    setSeats(resetSeats);
    setCurrentBet(0);
    setActedIds([]);
    playSfx('flip');

    const eligibleToBet = resetSeats.filter(s => !s.eliminated && !s.folded && !s.allIn);
    if (eligibleToBet.length <= 1) {
      setTurnIdx(-1);
      setStatusText(`All-In en mesa: revelando ${nextStreet.toUpperCase()}...`);
      timerRef.current = setTimeout(() => {
        advanceStreetState({
          currSeats: resetSeats,
          currDeck: d,
          currComm: nextComm,
          currPot,
          currStreet: nextStreet,
          currDealerIdx
        });
      }, 900);
      return;
    }

    const firstActor = findNextSeatIdx(resetSeats, currDealerIdx, s => !s.eliminated && !s.folded && !s.allIn);
    promptSeatTurn({
      currSeats: resetSeats,
      currDeck: d,
      currComm: nextComm,
      currPot,
      currBet: 0,
      currStreet: nextStreet,
      currActed: [],
      actorIdx: firstActor,
      currDealerIdx
    });
  };

  const applySeatDecision = ({
    currSeats,
    currDeck,
    currComm,
    currPot,
    currBet,
    currStreet,
    currActed,
    actorIdx,
    action,
    raiseExtra = 20,
    currDealerIdx
  }) => {
    const seat = currSeats[actorIdx];
    const toCall = Math.max(0, currBet - seat.bet);
    let nextPot = currPot;
    let nextBet = currBet;
    let nextActed = [...currActed];

    const updatedSeats = currSeats.map((s, idx) => {
      if (idx !== actorIdx) return s;
      if (action === 'fold' && toCall > 0) {
        return { ...s, folded: true, lastAction: 'Retirado' };
      }
      if (action === 'raise' && s.stack > toCall) {
        const pay = Math.min(s.stack, toCall + Math.max(20, raiseExtra));
        const newStack = s.stack - pay;
        const newBet = s.bet + pay;
        nextPot += pay;
        if (newBet > currBet) {
          nextBet = newBet;
          nextActed = [s.id];
        } else if (!nextActed.includes(s.id)) {
          nextActed.push(s.id);
        }
        return {
          ...s,
          stack: newStack,
          bet: newBet,
          allIn: newStack === 0,
          lastAction: newStack === 0 ? 'All-In' : `Subió $${newBet}`
        };
      }

      // check or call
      const pay = Math.min(s.stack, toCall);
      const newStack = s.stack - pay;
      const newBet = s.bet + pay;
      nextPot += pay;
      if (!nextActed.includes(s.id)) nextActed.push(s.id);
      return {
        ...s,
        stack: newStack,
        bet: newBet,
        allIn: newStack === 0,
        lastAction: newStack === 0 && pay > 0 ? 'All-In' : pay > 0 ? `Igualó $${newBet}` : 'Pasó'
      };
    });

    if (action === 'raise' || toCall > 0) playSfx('coin');
    else playSfx('select');

    setSeats(updatedSeats);
    setPot(nextPot);
    setCurrentBet(nextBet);
    setActedIds(nextActed);

    const remainingInHand = updatedSeats.filter(s => !s.eliminated && !s.folded);
    if (remainingInHand.length === 1) {
      resolveShowdownState({
        currSeats: updatedSeats,
        currComm,
        currPot: nextPot,
        soloWinnerId: remainingInHand[0].id
      });
      return;
    }

    const eligibleActors = remainingInHand.filter(s => !s.allIn);
    const streetClosed =
      eligibleActors.length === 0 ||
      (eligibleActors.length === 1 && eligibleActors[0].bet >= nextBet) ||
      eligibleActors.every(s => s.bet === nextBet && nextActed.includes(s.id));

    if (streetClosed) {
      advanceStreetState({
        currSeats: updatedSeats,
        currDeck,
        currComm,
        currPot: nextPot,
        currStreet,
        currDealerIdx
      });
      return;
    }

    const nextIdx = findNextSeatIdx(updatedSeats, actorIdx, s => !s.eliminated && !s.folded && !s.allIn);
    promptSeatTurn({
      currSeats: updatedSeats,
      currDeck,
      currComm,
      currPot: nextPot,
      currBet: nextBet,
      currStreet,
      currActed: nextActed,
      actorIdx: nextIdx,
      currDealerIdx
    });
  };

  const promptSeatTurn = ({
    currSeats,
    currDeck,
    currComm,
    currPot,
    currBet,
    currStreet,
    currActed,
    actorIdx,
    currDealerIdx
  }) => {
    if (!activeSessionRef.current || actorIdx === -1) return;
    const actor = currSeats[actorIdx];
    setTurnIdx(actorIdx);

    if (!actor.isBot) {
      const toCallHuman = Math.max(0, currBet - actor.bet);
      setStatusText(
        toCallHuman > 0
          ? `${currStreet.toUpperCase()} — Tu turno ($${toCallHuman} para igualar)`
          : `${currStreet.toUpperCase()} — Tu turno (Pasar o Subir)`
      );
      return;
    }

    setStatusText(`${actor.name} está pensando...`);
    timerRef.current = setTimeout(() => {
      if (!activeSessionRef.current) return;
      const toCall = Math.max(0, currBet - actor.bet);
      const move = decideHoldemAIMove({
        aiCards: actor.hand,
        community: currComm,
        pot: currPot,
        toCall,
        aiStack: actor.stack,
        difficulty: selectedDiff.id
      });

      const raiseDiff = move.action === 'raise'
        ? Math.max(20, (move.amount || toCall + 20) - toCall)
        : 0;

      applySeatDecision({
        currSeats,
        currDeck,
        currComm,
        currPot,
        currBet,
        currStreet,
        currActed,
        actorIdx,
        action: move.action,
        raiseExtra: raiseDiff,
        currDealerIdx
      });
    }, 520);
  };

  const dealNewHand = (baseSeats, nextDealerPos) => {
    if (timerRef.current) clearTimeout(timerRef.current);

    const alive = baseSeats.filter(s => s.stack > 0);
    if (baseSeats[0]?.stack <= 0 || alive.length < 2) {
      finishMatchCheck(baseSeats);
      return;
    }

    const d = createEnglishDeck();
    let freshSeats = baseSeats.map(s => ({
      ...s,
      eliminated: s.stack <= 0,
      folded: s.stack <= 0,
      allIn: false,
      bet: 0,
      lastAction: s.stack <= 0 ? 'Eliminado' : '',
      hand: s.stack > 0 ? [d.shift(), d.shift()] : []
    }));

    const dIdx = freshSeats[nextDealerPos]?.stack > 0
      ? nextDealerPos
      : findNextSeatIdx(freshSeats, nextDealerPos, s => !s.eliminated);
    const sbIdx = findNextSeatIdx(freshSeats, dIdx, s => !s.eliminated);
    const bbIdx = findNextSeatIdx(freshSeats, sbIdx, s => !s.eliminated);

    const sbAmt = Math.min(SMALL_BLIND, freshSeats[sbIdx].stack);
    freshSeats[sbIdx].stack -= sbAmt;
    freshSeats[sbIdx].bet = sbAmt;
    if (freshSeats[sbIdx].stack === 0) freshSeats[sbIdx].allIn = true;
    freshSeats[sbIdx].lastAction = `SB $${sbAmt}`;

    const bbAmt = Math.min(BIG_BLIND, freshSeats[bbIdx].stack);
    freshSeats[bbIdx].stack -= bbAmt;
    freshSeats[bbIdx].bet = bbAmt;
    if (freshSeats[bbIdx].stack === 0) freshSeats[bbIdx].allIn = true;
    freshSeats[bbIdx].lastAction = `BB $${bbAmt}`;

    const initPot = sbAmt + bbAmt;
    const maxBet = Math.max(sbAmt, bbAmt);

    setDeck(d);
    setSeats(freshSeats);
    setCommunity([]);
    setPot(initPot);
    setCurrentBet(maxBet);
    setDealerIdx(dIdx);
    setStreet('preflop');
    setHandResult(null);
    setActedIds([]);
    setPhase('betting');
    playSfx('deal');

    const firstActor = findNextSeatIdx(freshSeats, bbIdx, s => !s.eliminated && !s.allIn);
    if (firstActor === -1) {
      advanceStreetState({
        currSeats: freshSeats,
        currDeck: d,
        currComm: [],
        currPot: initPot,
        currStreet: 'preflop',
        currDealerIdx: dIdx
      });
    } else {
      promptSeatTurn({
        currSeats: freshSeats,
        currDeck: d,
        currComm: [],
        currPot: initPot,
        currBet: maxBet,
        currStreet: 'preflop',
        currActed: [],
        actorIdx: firstActor,
        currDealerIdx: dIdx
      });
    }
  };

  const startMatch = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const needsRescue = coins < selectedDiff.stake;
    onChangeCoins((prev) => {
      const base = prev < selectedDiff.stake ? prev + 500 : prev;
      return base - selectedDiff.stake;
    });
    if (needsRescue) {
      playSfx('coin');
      addToast?.('¡Rescate del banco! +500 🪙 para entrar a la mesa.', 'success');
    }

    const initSeats = [
      { id: 'player', name: playerName, isBot: false, stack: STARTING_STACK, hand: [], bet: 0, folded: false, allIn: false, eliminated: false, lastAction: '' }
    ];
    for (let i = 0; i < botCount; i++) {
      initSeats.push({
        id: `bot_${i + 1}`,
        name: i === 0 ? selectedDiff.botName : EXTRA_BOTS[i - 1],
        isBot: true,
        stack: STARTING_STACK,
        hand: [],
        bet: 0,
        folded: false,
        allIn: false,
        eliminated: false,
        lastAction: ''
      });
    }

    activeSessionRef.current = true;
    dealNewHand(initSeats, 0);
  };

  const toCall = Math.max(0, currentBet - (playerSeat.bet || 0));
  const isHumanTurn = phase === 'betting' && turnIdx === 0 && !playerSeat.folded && !playerSeat.allIn;

  const handleCheckOrCall = () => {
    if (!isHumanTurn) return;
    applySeatDecision({
      currSeats: seats,
      currDeck: deck,
      currComm: community,
      currPot: pot,
      currBet: currentBet,
      currStreet: street,
      currActed: actedIds,
      actorIdx: 0,
      action: 'call',
      currDealerIdx: dealerIdx
    });
  };

  const handleRaise = (customExtra) => {
    if (!isHumanTurn || playerSeat.stack <= toCall) return;
    applySeatDecision({
      currSeats: seats,
      currDeck: deck,
      currComm: community,
      currPot: pot,
      currBet: currentBet,
      currStreet: street,
      currActed: actedIds,
      actorIdx: 0,
      action: 'raise',
      raiseExtra: customExtra ?? raiseAmt,
      currDealerIdx: dealerIdx
    });
  };

  const handleFold = () => {
    if (!isHumanTurn) return;
    applySeatDecision({
      currSeats: seats,
      currDeck: deck,
      currComm: community,
      currPot: pot,
      currBet: currentBet,
      currStreet: street,
      currActed: actedIds,
      actorIdx: 0,
      action: 'fold',
      currDealerIdx: dealerIdx
    });
  };

  const HoldemRules = (
    <AnimatePresence>
      {rulesOpen && (
        <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setRulesOpen(false)}>
          <motion.div className="modal-card glass rules-modal" initial={{ scale: 0.92 }} animate={{ scale: 1 }} onClick={(e) => e.stopPropagation()}>
            <div className="rules-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <BookOpen size={22} color="#fbbf24" />
                <h2 style={{ margin: 0 }}>Texas Hold&rsquo;em Poker</h2>
              </div>
              <button className="ghost-icon-btn" onClick={() => setRulesOpen(false)}><X size={20} /></button>
            </div>
            <div className="rules-grid">
              <div className="rule-card">
                <h4>Cómo se Juega</h4>
                <p>Cada jugador recibe <strong>2 cartas privadas</strong> y comparte <strong>5 comunitarias</strong> (Flop, Turn y River). Arma la mejor mano de 5 cartas.</p>
              </div>
              <div className="rule-card">
                <h4>Mesa Multi-Bot (2 a 6 Jugadores)</h4>
                <p>Todos arrancan con <strong>$500 fichas</strong>. Elimina a todos los bots de la mesa para ganar el premio mayor escalado en 🪙.</p>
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
        {HoldemRules}
        <div className="lobby lobby-scrollable">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="lobby-dashboard glass">
            <div className="lobby-header">
              <div style={{ textAlign: 'left' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <button className="btn btn-ghost" style={{ padding: '6px 12px' }} onClick={onBackToHub}>
                    <ArrowLeft size={16} /> Juegos
                  </button>
                  <h1 className="lobby-title" style={{ margin: 0, fontSize: '2rem' }}>🤠 Texas Hold&rsquo;em</h1>
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '6px' }}>
                  Póker No-Limit frente a 1 a 5 Bots con 3 niveles de IA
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

            <div className="section-block">
              <div className="section-label"><Bot size={15} /> Elige Dificultad y Tamaño de Mesa</div>
              <div className="difficulty-grid">
                {DIFFICULTIES.map((diff) => {
                  const active = difficulty === diff.id;
                  return (
                    <motion.button
                      key={diff.id}
                      type="button"
                      whileHover={{ y: -3 }}
                      className={`diff-card ${active ? 'active' : ''}`}
                      onClick={() => onSelectDifficulty(diff.id)}
                      style={{ '--diff-color': diff.color }}
                    >
                      <div className="diff-card-header">
                        <span className="diff-title">{diff.avatar} {diff.label}</span>
                        <span className="diff-stars" style={{ color: diff.color }}>
                          {Array.from({ length: diff.stars }).map((_, i) => <Star key={i} size={13} fill={diff.color} />)}
                        </span>
                      </div>
                      <p className="diff-desc">{diff.description}</p>
                      <div className="diff-economy">
                        <span>Entrada: <strong>🪙 {diff.stake}</strong></span>
                        <span style={{ color: '#10b981' }}>
                          Premio: <strong>🪙 {Math.round(diff.reward * (1 + (botCount - 1) * 0.45))}</strong>
                        </span>
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              <div className="bot-count-selector">
                <span className="bot-count-label">Jugadores en mesa:</span>
                <div className="bot-count-pills">
                  {[
                    { count: 1, label: '1 Bot (2P)' },
                    { count: 2, label: '2 Bots (3P)' },
                    { count: 3, label: '3 Bots (4P)' },
                    { count: 5, label: '5 Bots (6P)' }
                  ].map((opt) => (
                    <button
                      key={opt.count}
                      type="button"
                      className={`bot-count-pill ${botCount === opt.count ? 'active' : ''}`}
                      onClick={() => setBotCount(opt.count)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <button className="btn btn-emerald" style={{ width: '100%', justifyContent: 'center', marginTop: '12px' }} onClick={startMatch}>
                <Swords size={18} /> Sentarse a la Mesa ({1 + botCount}P · 🪙 {selectedDiff.stake} · Premio 🪙 {scaledReward})
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  const botSeats = seats.slice(1);
  const humanWonMatch = (playerSeat.stack || 0) > 0 && botSeats.every(b => b.stack <= 0);

  return (
    <div className="app-container" data-theme={theme} data-table={equippedTable}>
      {HoldemRules}
      <div className="game-table">
        <header className="top-bar glass" style={{ borderRadius: 0 }}>
          <div className="top-bar-left">
            <button
              className="btn btn-ghost"
              style={{ padding: '7px 12px' }}
              onClick={() => {
                if (timerRef.current) clearTimeout(timerRef.current);
                activeSessionRef.current = false;
                setPhase('lobby');
              }}
            >
              <ArrowLeft size={16} /> <span className="hide-xs">Salir</span>
            </button>
            <strong style={{ color: 'var(--gold)' }}>
              🤠 Hold&rsquo;em • {selectedDiff.label}{botCount > 1 ? ` · ${1 + botCount}P` : ''}
            </strong>
            <div className="stat-pill coins-pill"><span>🪙</span><strong>{coins}</strong></div>
          </div>

          <div className="top-bar-right">
            <span className="count-chip score-chip">Bote: ${pot}</span>
            <button className="icon-btn" onClick={onOpenShop}><Palette size={17} color="#fbbf24" /></button>
            <button className="icon-btn" onClick={() => setRulesOpen(true)}><BookOpen size={17} /></button>
            <button className="icon-btn" onClick={onToggleMute}>{muted ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>
            <button className="icon-btn" onClick={onToggleTheme}>{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
          </div>
        </header>

        <div className="action-banner-slot">
          <div className="action-banner">{statusText}</div>
        </div>

        <AnimatePresence>
          {phase === 'matchOver' && (
            <motion.div className="modal-backdrop gameover-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.div className="modal-card glass gameover-card" initial={{ scale: 0.9 }} animate={{ scale: 1 }}>
                <div className="gameover-badge"><Trophy size={40} color={humanWonMatch ? '#fbbf24' : '#94a3b8'} /></div>
                <h1 style={{ fontSize: '2.3rem', color: humanWonMatch ? '#10b981' : '#ef4444' }}>
                  {humanWonMatch ? '¡GANASTE LA MESA!' : 'SIN FICHAS'}
                </h1>
                <p style={{ color: 'var(--text-muted)', marginBottom: '16px' }}>
                  {humanWonMatch
                    ? `Dejaste sin fichas a los ${botCount} bots. Cobras +${scaledReward} 🪙`
                    : 'Te quedaste sin fichas en esta mesa.'}
                </p>
                <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                  <button className="btn btn-gold" onClick={startMatch}><RotateCcw size={16} /> Jugar Otra</button>
                  <button className="btn btn-ghost" onClick={() => setPhase('lobby')}>Volver</button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="siete-board" style={{ maxWidth: '1040px' }}>
          {/* AI OPPONENTS GRID */}
          <div className={`opponents-grid opponents-count-${Math.min(3, botSeats.length)}`}>
            {botSeats.map((bot, bIdx) => {
              const isBotTurn = phase === 'betting' && turnIdx === bIdx + 1;
              const isWinnerSeat = handResult?.winnerIds?.includes(bot.id);
              const showCards = phase === 'showdown' && !bot.folded && !bot.eliminated && Object.keys(handResult?.evalBySeat || {}).length > 0;
              return (
                <div
                  key={bot.id}
                  className={`opponent-card glass ${isBotTurn ? 'turn-active' : ''} ${isWinnerSeat ? 'seat-winner' : ''}`}
                  style={{ opacity: bot.eliminated || bot.folded ? 0.55 : 1 }}
                >
                  <div className="opponent-card-top">
                    <div className="opponent-badge">
                      <Bot size={15} color="#fbbf24" />
                      <strong>{bot.name}{dealerIdx === bIdx + 1 ? ' (D)' : ''}</strong>
                      <span className="count-chip score-chip">${bot.stack}</span>
                      {bot.bet > 0 && <span className="count-chip">Ap: ${bot.bet}</span>}
                    </div>
                    {bot.lastAction && <span className="count-chip">{bot.lastAction}</span>}
                  </div>
                  <div className="siete-cards-row" style={{ minHeight: '78px', gap: '6px' }}>
                    {bot.hand.map((c, i) => (
                      <EnglishCard
                        key={c.id}
                        card={c}
                        faceDown={!showCards}
                        cardBack={equippedBack}
                        mini={true}
                        dealIndex={i}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* COMMUNITY BOARD */}
          <div className="siete-zone glass" style={{ minHeight: '165px' }}>
            <div className="siete-zone-header">
              <span>🃏 Mesa ({street.toUpperCase()})</span>
              <span className="siete-pot-pill" style={{ padding: '4px 12px', fontSize: '0.88rem' }}>
                <Coins size={14} color="#fbbf24" /> Bote: <strong>${pot}</strong>
              </span>
            </div>
            <div className="siete-cards-row">
              {community.length === 0 ? (
                <div className="siete-placeholder">Cartas comunitarias aparecerán en el Flop</div>
              ) : (
                community.map((c, i) => (
                  <EnglishCard key={c.id} card={c} cardBack={equippedBack} compact={true} dealIndex={i} />
                ))
              )}
            </div>
          </div>

          {/* PLAYER HAND */}
          <div className={`siete-zone glass ${isHumanTurn ? 'my-turn-glow' : ''}`} style={{ minHeight: '155px' }}>
            <div className="siete-zone-header">
              <span>
                🙋 {playerName}{dealerIdx === 0 ? ' (Dealer)' : ''} · Fichas: <strong>${playerSeat.stack}</strong>
                {playerSeat.bet > 0 ? ` · En mesa: $${playerSeat.bet}` : ''}
              </span>
              <span className="count-chip selected-chip">Tu mano: {myBestHand.name}</span>
            </div>
            <div className="siete-cards-row" style={{ minHeight: '112px' }}>
              {(playerSeat.hand || []).map((c, i) => (
                <EnglishCard key={c.id} card={c} cardBack={equippedBack} dealIndex={i} />
              ))}
            </div>
          </div>

          {/* ACTIONS */}
          <div className="action-bar glass" style={{ margin: 0 }}>
            {phase === 'showdown' ? (
              <button className="btn btn-gold" onClick={() => dealNewHand(seats, (dealerIdx + 1) % seats.length)}>
                <RotateCcw size={16} /> Siguiente Mano
              </button>
            ) : (
              <>
                <button className="btn btn-danger-soft" onClick={handleFold} disabled={!isHumanTurn || toCall === 0}>
                  Retirarse
                </button>
                <button className="btn btn-emerald" onClick={handleCheckOrCall} disabled={!isHumanTurn}>
                  {toCall > 0 ? `Igualar ($${Math.min(playerSeat.stack, toCall)})` : 'Pasar (Check)'}
                </button>
                <button
                  className="btn btn-gold"
                  onClick={() => handleRaise(raiseAmt)}
                  disabled={!isHumanTurn || playerSeat.stack <= toCall}
                >
                  Subir +${raiseAmt}
                </button>
                <select
                  className="input-field"
                  value={raiseAmt}
                  onChange={(e) => setRaiseAmt(Number(e.target.value))}
                  style={{ width: 'auto', padding: '8px 10px' }}
                >
                  <option value={20}>$20</option>
                  <option value={40}>$40</option>
                  <option value={80}>$80</option>
                  <option value={150}>$150</option>
                </select>
                <button
                  className="btn btn-amber"
                  onClick={() => handleRaise(playerSeat.stack)}
                  disabled={!isHumanTurn || playerSeat.stack <= toCall}
                >
                  All-In (${playerSeat.stack})
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
