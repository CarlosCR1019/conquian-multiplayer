import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Check,
  Coins,
  Copy,
  LogOut,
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
import { OnlineRoomsPanel, OnlineWaitingRoom } from './OnlineRoomsPanel';
import { TableSocialBar } from './TableSocialBar';
import { VictoryConfetti, TableStamp } from './TableFx';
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
  socket,
  myId,
  playerName,
  playerToken,
  onlineRoom = null,
  setRoom,
  theme,
  onToggleTheme,
  muted,
  onToggleMute,
  coins,
  onChangeCoins,
  onRecordGameResult,
  difficulty,
  onSelectDifficulty,
  roomInput = '',
  onChangeRoomInput,
  onOpenShop,
  onOpenGuide,
  onBackToHub,
  onLeaveRoom,
  equippedBack = 'classic',
  equippedTable = 'emerald',
  addToast
}) => {
  const [phase, setPhase] = useState('lobby'); // lobby | betting | showdown | matchOver
  const [botCount, setBotCount] = useState(3);
  const [street, setStreet] = useState('preflop');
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
  const [copiedCode, setCopiedCode] = useState(false);
  const [stamp, setStamp] = useState(null);

  const timerRef = useRef(null);
  const stampTimerRef = useRef(null);
  const activeSessionRef = useRef(false);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (stampTimerRef.current) clearTimeout(stampTimerRef.current);
    };
  }, []);

  const triggerStamp = (text, tone = 'gold') => {
    const id = Date.now() + Math.random();
    setStamp({ id, text, tone });
    if (stampTimerRef.current) clearTimeout(stampTimerRef.current);
    stampTimerRef.current = setTimeout(() => setStamp(null), 1900);
  };

  const isOnline = Boolean(onlineRoom && onlineRoom.gameType === 'poker');
  const selectedDiff = DIFFICULTIES.find(d => d.id === difficulty) || DIFFICULTIES[1];
  const scaledReward = Math.round(selectedDiff.reward * (1 + (botCount - 1) * 0.45));
  const scaledXpWin = Math.round(selectedDiff.xpWin * (1 + (botCount - 1) * 0.25));

  /* --- ONLINE ROOM HANDLERS --- */
  const handleCreateOnlineRoom = ({ maxPlayers = 6, isPublic = true, turnTimerSec = 0 } = {}) => {
    if (!socket) return;
    const roomId = 'PK-' + Math.random().toString(36).substring(2, 6).toUpperCase();
    socket.emit(
      'createPartyRoom',
      { gameType: 'poker', roomId, playerName, maxPlayers, isPublic, difficulty, turnTimerSec, playerToken },
      (res) => {
        if (res?.success) {
          localStorage.setItem('conquian_active_room', JSON.stringify({ roomId, isBotMatch: false }));
          setRoom?.(res.room);
          addToast?.(`Sala de Póker ${roomId} (${maxPlayers}P) creada.`, 'success');
        } else {
          addToast?.(res?.error || 'No se pudo crear la sala.', 'error');
        }
      }
    );
  };

  const handleJoinOnlineRoom = (code) => {
    if (!socket || !code) return addToast?.('Ingresa un código válido.', 'warning');
    socket.emit('joinRoom', { roomId: code, playerName, playerToken }, (res) => {
      if (res?.success) {
        localStorage.setItem('conquian_active_room', JSON.stringify({ roomId: code, isBotMatch: false }));
        setRoom?.(res.room);
        addToast?.(`Te uniste a la sala ${code}.`, 'success');
      } else {
        addToast?.(res?.error || 'No se pudo unir a la sala.', 'error');
      }
    });
  };

  const copyOnlineCode = () => {
    if (!onlineRoom?.id) return;
    navigator.clipboard?.writeText(onlineRoom.id).then(() => {
      setCopiedCode(true);
      addToast?.(`Código ${onlineRoom.id} copiado.`, 'success');
      setTimeout(() => setCopiedCode(false), 1800);
    }).catch(() => {});
  };

  /* --- LOCAL ENGINE --- */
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
      const winnerNames = sd.winnerIds.map(id => nextSeats.find(s => s.id === id)?.name).filter(Boolean).join(' y ');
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
    if (!soloWinnerId && summary?.winnerIds?.length) {
      triggerStamp(summary.title, summary.winnerIds.includes('player') ? 'emerald' : 'gold');
    }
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
        advanceStreetState({ currSeats: resetSeats, currDeck: d, currComm: nextComm, currPot, currStreet: nextStreet, currDealerIdx });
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
    currSeats, currDeck, currComm, currPot, currBet, currStreet, currActed, actorIdx, action, raiseExtra = 20, currDealerIdx
  }) => {
    const seat = currSeats[actorIdx];
    const toCall = Math.max(0, currBet - seat.bet);
    let nextPot = currPot;
    let nextBet = currBet;
    let nextActed = [...currActed];

    const updatedSeats = currSeats.map((s, idx) => {
      if (idx !== actorIdx) return s;
      if (action === 'fold' && toCall > 0) return { ...s, folded: true, lastAction: 'Retirado' };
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
        return { ...s, stack: newStack, bet: newBet, allIn: newStack === 0, lastAction: newStack === 0 ? 'All-In' : `Subió $${newBet}` };
      }

      const pay = Math.min(s.stack, toCall);
      const newStack = s.stack - pay;
      const newBet = s.bet + pay;
      nextPot += pay;
      if (!nextActed.includes(s.id)) nextActed.push(s.id);
      return {
        ...s, stack: newStack, bet: newBet, allIn: newStack === 0,
        lastAction: newStack === 0 && pay > 0 ? 'All-In' : pay > 0 ? `Igualó $${newBet}` : 'Pasó'
      };
    });

    if (action === 'raise' || toCall > 0) playSfx('coin');
    else playSfx('select');
    if (updatedSeats[actorIdx]?.allIn) {
      triggerStamp(`🔥 ¡${updatedSeats[actorIdx].name} va ALL-IN!`, 'crimson');
    }

    setSeats(updatedSeats);
    setPot(nextPot);
    setCurrentBet(nextBet);
    setActedIds(nextActed);

    const remainingInHand = updatedSeats.filter(s => !s.eliminated && !s.folded);
    if (remainingInHand.length === 1) {
      resolveShowdownState({ currSeats: updatedSeats, currComm, currPot: nextPot, soloWinnerId: remainingInHand[0].id });
      return;
    }

    const eligibleActors = remainingInHand.filter(s => !s.allIn);
    const streetClosed =
      eligibleActors.length === 0 ||
      (eligibleActors.length === 1 && eligibleActors[0].bet >= nextBet) ||
      eligibleActors.every(s => s.bet === nextBet && nextActed.includes(s.id));

    if (streetClosed) {
      advanceStreetState({ currSeats: updatedSeats, currDeck, currComm, currPot: nextPot, currStreet, currDealerIdx });
      return;
    }

    const nextIdx = findNextSeatIdx(updatedSeats, actorIdx, s => !s.eliminated && !s.folded && !s.allIn);
    promptSeatTurn({
      currSeats: updatedSeats, currDeck, currComm, currPot: nextPot, currBet: nextBet, currStreet, currActed: nextActed, actorIdx: nextIdx, currDealerIdx
    });
  };

  const promptSeatTurn = ({
    currSeats, currDeck, currComm, currPot, currBet, currStreet, currActed, actorIdx, currDealerIdx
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
        aiCards: actor.hand, community: currComm, pot: currPot, toCall, aiStack: actor.stack, difficulty: selectedDiff.id
      });
      const raiseDiff = move.action === 'raise' ? Math.max(20, (move.amount || toCall + 20) - toCall) : 0;
      applySeatDecision({
        currSeats, currDeck, currComm, currPot, currBet, currStreet, currActed, actorIdx, action: move.action, raiseExtra: raiseDiff, currDealerIdx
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
    const freshSeats = baseSeats.map(s => ({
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
      advanceStreetState({ currSeats: freshSeats, currDeck: d, currComm: [], currPot: initPot, currStreet: 'preflop', currDealerIdx: dIdx });
    } else {
      promptSeatTurn({
        currSeats: freshSeats, currDeck: d, currComm: [], currPot: initPot, currBet: maxBet, currStreet: 'preflop', currActed: [], actorIdx: firstActor, currDealerIdx: dIdx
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
        hand: [], bet: 0, folded: false, allIn: false, eliminated: false, lastAction: ''
      });
    }

    activeSessionRef.current = true;
    dealNewHand(initSeats, 0);
  };

  const openPokerGuide = () => {
    if (onOpenGuide) onOpenGuide('poker');
    else setRulesOpen(true);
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
                <p>Cada jugador recibe <strong>2 cartas privadas</strong> y comparte <strong>5 comunitarias</strong>. Arma la mejor mano de 5 cartas.</p>
              </div>
              <div className="rule-card">
                <h4>Salas hasta 6 Jugadores</h4>
                <p>Empiezan con <strong>$500 fichas</strong>. Elimina a la mesa o sé el último en pie.</p>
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

  if (isOnline && !onlineRoom.isSpectator && onlineRoom.phase === 'lobby') {
    return (
      <div className="app-container" data-theme={theme} data-table={equippedTable}>
        <OnlineWaitingRoom
          room={onlineRoom}
          myId={myId}
          onCopyCode={copyOnlineCode}
          copiedCode={copiedCode}
          onAddBot={() => socket.emit('addBotToRoom', { roomId: onlineRoom.id, difficulty })}
          onStartMatch={() => socket.emit('startPokerRoom', { roomId: onlineRoom.id }, (res) => {
            if (!res?.success && res?.error) addToast?.(res.error, 'warning');
          })}
          onLeaveRoom={onLeaveRoom}
          title="🤠 Sala Online de Texas Hold’em"
        />
      </div>
    );
  }

  if (!isOnline && phase === 'lobby') {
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
                  Póker No-Limit frente a Bots o en Salas Online hasta 6 jugadores
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div className="stat-pill coins-pill"><span>🪙</span><strong>{coins}</strong></div>
                <button className="icon-btn" onClick={onOpenShop}><Palette size={18} color="#fbbf24" /></button>
                <button className="icon-btn" onClick={openPokerGuide} title="Guía y Reglas"><BookOpen size={18} /></button>
                <button className="icon-btn" onClick={onToggleMute}>{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
                <button className="icon-btn" onClick={onToggleTheme}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
              </div>
            </div>

            <div className="section-block">
              <div className="section-label"><Bot size={15} /> Mesa Rápida vs Bots</div>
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
                    { count: 4, label: '4 Bots (5P)' },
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
                <Swords size={18} /> Sentarse a la Mesa vs Bots ({1 + botCount}P · 🪙 {selectedDiff.stake} · Premio 🪙 {scaledReward})
              </button>
            </div>

            {socket && (
              <div className="section-block">
                <OnlineRoomsPanel
                  socket={socket}
                  gameType="poker"
                  maxPlayersOptions={[2, 3, 4, 5, 6]}
                  defaultMaxPlayers={6}
                  onCreateOnlineRoom={handleCreateOnlineRoom}
                  onJoinOnlineRoom={handleJoinOnlineRoom}
                  roomInput={roomInput}
                  onChangeRoomInput={onChangeRoomInput}
                  allowTurnTimer={true}
                  allowSeries={false}
                />
              </div>
            )}
          </motion.div>
        </div>
      </div>
    );
  }

  // Unified Poker Table Data (Online OR Local)
  const displaySeats = isOnline ? Object.values(onlineRoom.players || {}) : seats;
  const selfSeat = isOnline
    ? (onlineRoom.players?.[myId] || { id: myId, name: playerName, hand: [], stack: 500, bet: 0, folded: false, allIn: false })
    : (seats[0] || { id: 'player', name: playerName, hand: [], stack: STARTING_STACK, bet: 0, folded: false, allIn: false });
  const oppSeats = isOnline ? (onlineRoom.isSpectator ? displaySeats : displaySeats.filter(s => s.id !== myId)) : seats.slice(1);
  const displayCommunity = isOnline ? (onlineRoom.community || []) : community;
  const displayPot = isOnline ? (onlineRoom.pot ?? 0) : pot;
  const displayStreet = isOnline ? (onlineRoom.street || 'preflop') : street;
  const displayCurrentBet = isOnline ? (onlineRoom.currentBet ?? 0) : currentBet;
  const displayPhase = isOnline ? (onlineRoom.winner ? 'matchOver' : onlineRoom.phase) : phase;
  const displayHandResult = isOnline ? onlineRoom.handResult : handResult;
  const myBestHand = evaluateBestPokerHand([...(selfSeat.hand || []), ...displayCommunity]);
  const toCall = Math.max(0, displayCurrentBet - (selfSeat.bet || 0));
  const isHumanTurn = isOnline
    ? (!onlineRoom.isSpectator && onlineRoom.phase === 'betting' && !onlineRoom.winner && onlineRoom.currentTurn === myId && !selfSeat.folded && !selfSeat.allIn)
    : (phase === 'betting' && turnIdx === 0 && !selfSeat.folded && !selfSeat.allIn);
  const humanWonMatch = isOnline
    ? onlineRoom.winner === myId
    : ((selfSeat.stack || 0) > 0 && oppSeats.every(b => b.stack <= 0));

  const sendPokerAction = (action, raiseExtra = 20) => {
    if (!isHumanTurn) return;
    if (isOnline) {
      socket.emit('pokerAction', { roomId: onlineRoom.id, action, raiseExtra }, (res) => {
        if (!res?.success && res?.error) addToast?.(res.error, 'warning');
      });
      return;
    }
    applySeatDecision({
      currSeats: seats, currDeck: deck, currComm: community, currPot: pot, currBet: currentBet, currStreet: street, currActed: actedIds, actorIdx: 0, action, raiseExtra, currDealerIdx: dealerIdx
    });
  };

  return (
    <div className="app-container" data-theme={theme} data-table={equippedTable}>
      {HoldemRules}
      <VictoryConfetti active={displayPhase === 'matchOver' && humanWonMatch} />
      <TableStamp stamp={stamp} />
      <div className="game-table">
        <header className="top-bar glass" style={{ borderRadius: 0 }}>
          <div className="top-bar-left">
            {isOnline ? (
              <button className="btn btn-danger-soft" style={{ padding: '7px 12px' }} onClick={onLeaveRoom}>
                <LogOut size={16} /> <span className="hide-xs">Salir</span>
              </button>
            ) : (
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
            )}
            {isOnline && (
              <button className="room-code-pill" onClick={copyOnlineCode}>
                <span>Sala: <strong>{onlineRoom.id}</strong></span>
                {copiedCode ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
              </button>
            )}
            <strong style={{ color: 'var(--gold)' }}>
              🤠 Hold&rsquo;em{isOnline ? ` Online · ${displaySeats.length}P` : ` • ${selectedDiff.label}`}
            </strong>
            <div className="stat-pill coins-pill"><span>🪙</span><strong>{coins}</strong></div>
          </div>

          <div className="top-bar-right">
            <span className="count-chip score-chip">Bote: ${displayPot}</span>
            <button className="icon-btn" onClick={onOpenShop}><Palette size={17} color="#fbbf24" /></button>
            <button className="icon-btn" onClick={openPokerGuide}><BookOpen size={17} /></button>
            <button className="icon-btn" onClick={onToggleMute}>{muted ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>
            <button className="icon-btn" onClick={onToggleTheme}>{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
          </div>
        </header>

        {isOnline && <TableSocialBar socket={socket} room={onlineRoom} />}

        <div className="action-banner-slot">
          <div className="action-banner">
            {isOnline ? (onlineRoom.lastAction?.text || (isHumanTurn ? 'Tu turno' : 'Esperando apuesta...')) : statusText}
          </div>
        </div>

        <AnimatePresence>
          {displayPhase === 'matchOver' && (
            <motion.div className="modal-backdrop gameover-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.div className="modal-card glass gameover-card" initial={{ scale: 0.9 }} animate={{ scale: 1 }}>
                <div className="gameover-badge"><Trophy size={40} color={humanWonMatch ? '#fbbf24' : '#94a3b8'} /></div>
                <h1 style={{ fontSize: '2.3rem', color: humanWonMatch ? '#10b981' : '#ef4444' }}>
                  {humanWonMatch ? '¡GANASTE LA MESA!' : 'SIN FICHAS'}
                </h1>
                <p style={{ color: 'var(--text-muted)', marginBottom: '16px' }}>
                  {isOnline
                    ? onlineRoom.winReason
                    : (humanWonMatch ? `Dejaste sin fichas a los ${botCount} bots. Cobras +${scaledReward} 🪙` : 'Te quedaste sin fichas en esta mesa.')}
                </p>
                <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                  {isOnline ? (
                    <>
                      {!onlineRoom.isSpectator && (
                        <button className="btn btn-gold" onClick={() => socket.emit('startPokerRoom', { roomId: onlineRoom.id })}>
                          <RotateCcw size={16} /> Jugar Otra
                        </button>
                      )}
                      <button className="btn btn-ghost" onClick={onLeaveRoom}>Salir de Sala</button>
                    </>
                  ) : (
                    <>
                      <button className="btn btn-gold" onClick={startMatch}><RotateCcw size={16} /> Jugar Otra</button>
                      <button className="btn btn-ghost" onClick={() => setPhase('lobby')}>Volver</button>
                    </>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="siete-board" style={{ maxWidth: '1040px' }}>
          {/* OPPONENTS GRID */}
          <div className={`opponents-grid opponents-count-${Math.min(3, Math.max(1, oppSeats.length))}`}>
            {oppSeats.map((opp, idx) => {
              const isOppTurn = isOnline
                ? (onlineRoom.phase === 'betting' && onlineRoom.currentTurn === opp.id)
                : (phase === 'betting' && turnIdx === idx + 1);
              const isWinnerSeat = displayHandResult?.winnerIds?.includes(opp.id);
              const isDealerSeat = isOnline ? onlineRoom.dealerId === opp.id : (dealerIdx === idx + 1);
              const showCards = isOnline
                ? Boolean(onlineRoom.winner || (onlineRoom.phase === 'showdown' && onlineRoom.handResult?.evalRevealed && !opp.folded && !opp.eliminated))
                : (phase === 'showdown' && !opp.folded && !opp.eliminated && Object.keys(handResult?.evalBySeat || {}).length > 0);
              return (
                <div
                  key={opp.id}
                  className={`opponent-card glass ${isOppTurn ? 'turn-active' : ''} ${isWinnerSeat ? 'seat-winner' : ''}`}
                  style={{ opacity: opp.eliminated || opp.folded ? 0.55 : 1 }}
                >
                  <div className="opponent-card-top">
                    <div className="opponent-badge">
                      {opp.isBot ? <Bot size={15} color="#fbbf24" /> : <span className="opp-dot" />}
                      <strong>{opp.name}{isDealerSeat && <span className="dealer-puck" title="Dealer">D</span>}</strong>
                      <span className="count-chip score-chip">${opp.stack}</span>
                      {opp.bet > 0 && <span className="count-chip">Ap: ${opp.bet}</span>}
                    </div>
                    {opp.lastAction && <span className="count-chip">{opp.lastAction}</span>}
                  </div>
                  <div className="siete-cards-row" style={{ minHeight: '78px', gap: '6px' }}>
                    {(opp.hand || []).map((c, i) => (
                      <EnglishCard
                        key={c.id || i}
                        card={c}
                        faceDown={!showCards || c.hidden}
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
              <span>🃏 Mesa ({displayStreet.toUpperCase()})</span>
              <span className="siete-pot-pill" style={{ padding: '4px 12px', fontSize: '0.88rem' }}>
                <Coins size={14} color="#fbbf24" /> Bote:{' '}
                <motion.strong key={displayPot} initial={{ scale: 1.2 }} animate={{ scale: 1 }} transition={{ duration: 0.2 }}>
                  ${displayPot}
                </motion.strong>
              </span>
            </div>
            <div className="siete-cards-row">
              {displayCommunity.length === 0 ? (
                <div className="siete-placeholder">Cartas comunitarias aparecerán en el Flop</div>
              ) : (
                <AnimatePresence>
                  {displayCommunity.map((c, i) => (
                    <EnglishCard key={c.id} card={c} cardBack={equippedBack} compact={true} dealIndex={i} />
                  ))}
                </AnimatePresence>
              )}
            </div>
          </div>

          {isOnline && onlineRoom.isSpectator ? (
            <div className="siete-zone glass">
              <div className="siete-zone-header">
                <span style={{ color: 'var(--gold)' }}>👁️ Modo Espectador</span>
                <span className="count-chip">Siguiendo la mano en vivo</span>
              </div>
            </div>
          ) : (
            <>
              {/* PLAYER HAND */}
              <div className={`siete-zone glass ${isHumanTurn ? 'my-turn-glow' : ''}`} style={{ minHeight: '155px' }}>
                <div className="siete-zone-header">
                  <span>
                    🙋 {selfSeat.name}{(isOnline ? onlineRoom.dealerId === myId : dealerIdx === 0) && <span className="dealer-puck" title="Dealer">D</span>} · Fichas: <strong>${selfSeat.stack}</strong>
                    {selfSeat.bet > 0 ? ` · En mesa: $${selfSeat.bet}` : ''}
                  </span>
                  <span className="count-chip selected-chip">Tu mano: {myBestHand.name}</span>
                </div>
                <div className="siete-cards-row" style={{ minHeight: '112px' }}>
                  {(selfSeat.hand || []).map((c, i) => (
                    <EnglishCard key={c.id} card={c} cardBack={equippedBack} dealIndex={i} />
                  ))}
                </div>
              </div>

              {/* ACTIONS */}
              <div className="action-bar sticky-action-bar glass" style={{ margin: 0 }}>
                {displayPhase === 'showdown' ? (
                  isOnline ? (
                    <button className="btn btn-gold" onClick={() => socket.emit('nextPokerHand', { roomId: onlineRoom.id })}>
                      <RotateCcw size={16} /> Siguiente Mano
                    </button>
                  ) : (
                    <button className="btn btn-gold" onClick={() => dealNewHand(seats, (dealerIdx + 1) % seats.length)}>
                      <RotateCcw size={16} /> Siguiente Mano
                    </button>
                  )
                ) : (
                  <>
                    <button className="btn btn-danger-soft" onClick={() => sendPokerAction('fold')} disabled={!isHumanTurn || toCall === 0}>
                      Retirarse
                    </button>
                    <button className="btn btn-emerald" onClick={() => sendPokerAction('call')} disabled={!isHumanTurn}>
                      {toCall > 0 ? `Igualar ($${Math.min(selfSeat.stack, toCall)})` : 'Pasar (Check)'}
                    </button>
                    <button
                      className="btn btn-gold"
                      onClick={() => sendPokerAction('raise', raiseAmt)}
                      disabled={!isHumanTurn || selfSeat.stack <= toCall}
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
                      onClick={() => sendPokerAction('raise', selfSeat.stack)}
                      disabled={!isHumanTurn || selfSeat.stack <= toCall}
                    >
                      All-In (${selfSeat.stack})
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
