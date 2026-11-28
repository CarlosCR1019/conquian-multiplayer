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
  Scissors,
  ShieldCheck,
  Sparkles,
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
  calculateBlackjackOutcome,
  canSplitBlackjackHand,
  chooseBlackjackBotAction,
  createBlackjackShoe,
  evaluateBlackjackHand
} from '../utils/englishDeckGames';

const BET_CHIPS = [10, 25, 50, 100, 250];
const MINI_CHIPS = [10, 25, 50, 100];

const getNextPlayableCursor = (seatsList, startSeatIdx, startHandIdx) => {
  for (let sIdx = startSeatIdx; sIdx < seatsList.length; sIdx++) {
    const firstHand = sIdx === startSeatIdx ? startHandIdx : 0;
    const seatHands = seatsList[sIdx]?.hands || [];
    for (let hIdx = firstHand; hIdx < seatHands.length; hIdx++) {
      const h = seatHands[hIdx];
      const ev = evaluateBlackjackHand(h.cards);
      if (!h.stood && !ev.isBust && ev.total < 21) {
        return { seatIdx: sIdx, handIdx: hIdx };
      }
    }
  }
  return null;
};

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
  const [screen, setScreen] = useState('setup'); // setup | table
  const [setupSeats, setSetupSeats] = useState(() => [
    { id: 'p1', name: playerName || 'Jugador 1', isBot: false }
  ]);
  const [seats, setSeats] = useState([]);
  const [seat0Bet, setSeat0Bet] = useState(25);
  const [phase, setPhase] = useState('betting'); // betting | playing | dealer | finished
  const [shoe, setShoe] = useState(() => createBlackjackShoe(4));
  const [dealerHand, setDealerHand] = useState([]);
  const [cursor, setCursor] = useState(null); // { seatIdx, handIdx }
  const [outcome, setOutcome] = useState(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [coinFx, setCoinFx] = useState(null);
  const [stamp, setStamp] = useState(null);

  const timerRef = useRef(null);
  const stampTimerRef = useRef(null);
  const matchTokenRef = useRef(0);
  const settledRef = useRef(false);
  const seat0CommittedRef = useRef(0);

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
    matchTokenRef.current += 1;
    if (timerRef.current) clearTimeout(timerRef.current);
    setPhase('betting');
    setCursor(null);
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
        hands: []
      };
    });
    setSeats(nextSeats);
    setDealerHand([]);
    setOutcome(null);
    setCursor(null);
    setPhase('betting');
    setScreen('table');
    playSfx('select');
  };

  const finishRound = (finalSeats, finalDealer) => {
    if (settledRef.current) return;
    settledRef.current = true;

    let p0BetTotal = 0;
    let p0PayoutTotal = 0;
    let p0Xp = 10;
    let p0AnyBJ = false;

    const settledSeats = finalSeats.map((seat, sIdx) => {
      let seatReturn = 0;
      const settledHands = seat.hands.map((hand) => {
        const res = calculateBlackjackOutcome(hand.cards, finalDealer, hand.bet, {
          isSplitHand: Boolean(hand.isSplit)
        });
        seatReturn += res.payout;
        if (sIdx === 0) {
          p0BetTotal += hand.bet;
          p0PayoutTotal += res.payout;
          p0Xp = Math.max(p0Xp, res.xpGain);
          if (res.isBlackjack) p0AnyBJ = true;
        }
        return { ...hand, outcome: res };
      });
      return {
        ...seat,
        chips: sIdx === 0 ? seat.chips : seat.chips + seatReturn,
        hands: settledHands
      };
    });

    const committed = seat0CommittedRef.current || p0BetTotal;
    const netProfit = p0PayoutTotal - committed;

    if (p0PayoutTotal > 0) {
      onChangeCoins((prev) => prev + p0PayoutTotal);
      showCoinFx(`+${p0PayoutTotal}`, netProfit > 0 ? 'win' : 'draw');
    }

    if (p0AnyBJ) {
      playSfx('conquian');
      triggerStamp('♠️ ¡BLACKJACK NATURAL 2.5x!', 'gold');
    } else if (netProfit > 0) playSfx('win');
    else if (netProfit === 0) playSfx('coin');
    else playSfx('lose');

    const p0Hands = settledSeats[0]?.hands || [];
    let summaryTitle = 'Resultado de la Mano';
    let summaryDetail = '';
    if (p0Hands.length === 1 && p0Hands[0].outcome) {
      summaryTitle = p0Hands[0].outcome.title;
      summaryDetail = p0Hands[0].outcome.detail;
    } else {
      summaryTitle = netProfit > 0
        ? '¡Ganaste en la mesa dividida!'
        : netProfit === 0
          ? 'Empate neto en manos divididas'
          : 'Gana la Banca';
      summaryDetail = p0Hands
        .map((h, i) => `M${i + 1}: ${evaluateBlackjackHand(h.cards).total}`)
        .join(' · ');
    }

    setSeats(settledSeats);
    setCursor(null);
    setPhase('finished');
    setOutcome({
      won: netProfit > 0,
      draw: netProfit === 0,
      isBlackjack: p0AnyBJ,
      committedBet: committed,
      payout: p0PayoutTotal,
      netProfit,
      title: summaryTitle,
      detail: summaryDetail
    });
    onRecordGameResult({ won: netProfit > 0, draw: netProfit === 0, xpGain: p0Xp });
  };

  const runDealerTurn = (currSeats, currDealer, currShoe, token) => {
    if (token !== matchTokenRef.current) return;
    setCursor(null);

    const dealerNeedsToDraw = currSeats.some((s) =>
      s.hands.some((h) => {
        const ev = evaluateBlackjackHand(h.cards);
        const isNatural = h.cards.length === 2 && !h.isSplit && ev.total === 21;
        return !ev.isBust && !isNatural;
      })
    );

    if (!dealerNeedsToDraw) {
      finishRound(currSeats, currDealer);
      return;
    }

    setPhase('dealer');
    playSfx('flip');

    const stepDealer = (dCards, dShoe) => {
      if (token !== matchTokenRef.current) return;
      const ev = evaluateBlackjackHand(dCards);
      if (ev.total >= 17 || dShoe.length === 0) {
        finishRound(currSeats, dCards);
        return;
      }
      timerRef.current = setTimeout(() => {
        if (token !== matchTokenRef.current) return;
        const nextCard = dShoe[0];
        const rest = dShoe.slice(1);
        const nextD = [...dCards, nextCard];
        setDealerHand(nextD);
        setShoe(rest);
        playSfx('flip');
        stepDealer(nextD, rest);
      }, 600);
    };

    timerRef.current = setTimeout(() => {
      stepDealer(currDealer, currShoe);
    }, 450);
  };

  const advanceTurn = (currSeats, currDealer, currShoe, fromSeatIdx, fromHandIdx, token) => {
    if (token !== matchTokenRef.current) return;
    const nextPos = getNextPlayableCursor(currSeats, fromSeatIdx, fromHandIdx);
    if (!nextPos) {
      runDealerTurn(currSeats, currDealer, currShoe, token);
      return;
    }

    setCursor(nextPos);
    setPhase('playing');

    const actorSeat = currSeats[nextPos.seatIdx];
    if (actorSeat?.isBot) {
      timerRef.current = setTimeout(() => {
        if (token !== matchTokenRef.current) return;
        const freshSeat = currSeats[nextPos.seatIdx];
        const freshHand = freshSeat.hands[nextPos.handIdx];
        const canSplitBot =
          canSplitBlackjackHand(freshHand.cards, freshSeat.hands.length) &&
          freshSeat.chips >= freshHand.bet;
        const canDoubleBot =
          freshHand.cards.length === 2 && freshSeat.chips >= freshHand.bet;

        const botChoice = chooseBlackjackBotAction(freshHand.cards, currDealer[1], {
          canDouble: canDoubleBot,
          canSplit: canSplitBot
        });

        if (botChoice === 'split' && canSplitBot && currShoe.length >= 2) {
          const [cardA, cardB] = freshHand.cards;
          const nextA = currShoe[0];
          const nextB = currShoe[1];
          const restShoe = currShoe.slice(2);
          const hand1 = {
            id: `${freshHand.id}-a`,
            cards: [cardA, nextA],
            bet: freshHand.bet,
            isSplit: true,
            doubled: false,
            stood: false,
            outcome: null
          };
          const hand2 = {
            id: `${freshHand.id}-b`,
            cards: [cardB, nextB],
            bet: freshHand.bet,
            isSplit: true,
            doubled: false,
            stood: false,
            outcome: null
          };
          const updatedSeats = currSeats.map((s, si) => {
            if (si !== nextPos.seatIdx) return s;
            const nh = [...s.hands];
            nh.splice(nextPos.handIdx, 1, hand1, hand2);
            return { ...s, chips: s.chips - freshHand.bet, hands: nh };
          });
          setSeats(updatedSeats);
          setShoe(restShoe);
          playSfx('deal');
          advanceTurn(updatedSeats, currDealer, restShoe, nextPos.seatIdx, nextPos.handIdx, token);
          return;
        }

        if (botChoice === 'double' && canDoubleBot && currShoe.length >= 1) {
          const nextCard = currShoe[0];
          const restShoe = currShoe.slice(1);
          const updatedSeats = currSeats.map((s, si) => {
            if (si !== nextPos.seatIdx) return s;
            const nh = s.hands.map((h, hi) =>
              hi === nextPos.handIdx
                ? { ...h, cards: [...h.cards, nextCard], bet: h.bet * 2, doubled: true, stood: true }
                : h
            );
            return { ...s, chips: s.chips - freshHand.bet, hands: nh };
          });
          setSeats(updatedSeats);
          setShoe(restShoe);
          playSfx('flip');
          advanceTurn(updatedSeats, currDealer, restShoe, nextPos.seatIdx, nextPos.handIdx + 1, token);
          return;
        }

        if (botChoice === 'hit' && currShoe.length >= 1) {
          const nextCard = currShoe[0];
          const restShoe = currShoe.slice(1);
          const nextCards = [...freshHand.cards, nextCard];
          const evNext = evaluateBlackjackHand(nextCards);
          const updatedSeats = currSeats.map((s, si) => {
            if (si !== nextPos.seatIdx) return s;
            const nh = s.hands.map((h, hi) =>
              hi === nextPos.handIdx ? { ...h, cards: nextCards } : h
            );
            return { ...s, hands: nh };
          });
          setSeats(updatedSeats);
          setShoe(restShoe);
          playSfx('flip');
          const nextHandCursor = evNext.isBust || evNext.total === 21 ? nextPos.handIdx + 1 : nextPos.handIdx;
          advanceTurn(updatedSeats, currDealer, restShoe, nextPos.seatIdx, nextHandCursor, token);
          return;
        }

        // Stand
        const updatedSeats = currSeats.map((s, si) => {
          if (si !== nextPos.seatIdx) return s;
          const nh = s.hands.map((h, hi) =>
            hi === nextPos.handIdx ? { ...h, stood: true } : h
          );
          return { ...s, hands: nh };
        });
        setSeats(updatedSeats);
        advanceTurn(updatedSeats, currDealer, currShoe, nextPos.seatIdx, nextPos.handIdx + 1, token);
      }, 650);
    }
  };

  const startRound = () => {
    if (phase === 'playing' || phase === 'dealer') return;
    matchTokenRef.current += 1;
    const token = matchTokenRef.current;
    if (timerRef.current) clearTimeout(timerRef.current);

    settledRef.current = false;
    const committedP0 = seat0Bet;
    const needsRescue = coins < committedP0;
    onChangeCoins((prev) => (prev < committedP0 ? prev + 500 : prev) - committedP0);
    seat0CommittedRef.current = committedP0;

    if (needsRescue) {
      playSfx('coin');
      addToast?.('¡Rescate del banco! +500 🪙 para seguir jugando.', 'success');
    } else {
      showCoinFx(`-${committedP0}`, 'lose');
    }

    const activeShoe = shoe.length < 40 ? createBlackjackShoe(4) : [...shoe];
    const dealtSeats = seats.map((s, idx) => {
      const sBet = idx === 0 ? committedP0 : (s.bet || 25);
      let nextChips = s.chips ?? 500;
      if (idx > 0) {
        if (nextChips < sBet) nextChips += 500;
        nextChips -= sBet;
      }
      const c1 = activeShoe.shift();
      const c2 = activeShoe.shift();
      const hand = {
        id: `${s.id}-h0-${token}`,
        cards: [c1, c2],
        bet: sBet,
        isSplit: false,
        doubled: false,
        stood: false,
        outcome: null
      };
      return { ...s, bet: sBet, chips: nextChips, hands: [hand] };
    });

    const dHand = [activeShoe.shift(), activeShoe.shift()];
    setSeats(dealtSeats);
    setDealerHand(dHand);
    setShoe(activeShoe);
    setOutcome(null);
    playSfx('deal');

    const dCheck = evaluateBlackjackHand(dHand);
    if (dCheck.isBlackjack) {
      finishRound(dealtSeats, dHand);
      return;
    }

    advanceTurn(dealtSeats, dHand, activeShoe, 0, 0, token);
  };

  const activeSeat = cursor ? seats[cursor.seatIdx] : null;
  const activeHand = activeSeat && cursor ? activeSeat.hands[cursor.handIdx] : null;
  const activeEval = activeHand ? evaluateBlackjackHand(activeHand.cards) : { total: 0, soft: false };
  const isHumanTurn = Boolean(phase === 'playing' && activeSeat && !activeSeat.isBot && activeHand);

  const activeSeatAvailableFunds = activeSeat
    ? (cursor.seatIdx === 0 ? coins : activeSeat.chips)
    : 0;
  const canSplitActive = Boolean(
    isHumanTurn && canSplitBlackjackHand(activeHand.cards, activeSeat.hands.length)
  );
  const canAffordSplit = canSplitActive && activeSeatAvailableFunds >= activeHand.bet;
  const canDoubleActive = Boolean(isHumanTurn && activeHand.cards.length === 2);
  const canAffordDouble = canDoubleActive && activeSeatAvailableFunds >= activeHand.bet;

  const handleHit = () => {
    if (!isHumanTurn || shoe.length === 0) return;
    const token = matchTokenRef.current;
    const nextCard = shoe[0];
    const restShoe = shoe.slice(1);
    const nextCards = [...activeHand.cards, nextCard];
    const ev = evaluateBlackjackHand(nextCards);

    const updatedSeats = seats.map((s, si) => {
      if (si !== cursor.seatIdx) return s;
      const nh = s.hands.map((h, hi) =>
        hi === cursor.handIdx ? { ...h, cards: nextCards } : h
      );
      return { ...s, hands: nh };
    });

    setSeats(updatedSeats);
    setShoe(restShoe);
    playSfx('flip');

    const nextHandIdx = ev.isBust || ev.total === 21 ? cursor.handIdx + 1 : cursor.handIdx;
    advanceTurn(updatedSeats, dealerHand, restShoe, cursor.seatIdx, nextHandIdx, token);
  };

  const handleStand = () => {
    if (!isHumanTurn) return;
    const token = matchTokenRef.current;
    playSfx('select');
    const updatedSeats = seats.map((s, si) => {
      if (si !== cursor.seatIdx) return s;
      const nh = s.hands.map((h, hi) =>
        hi === cursor.handIdx ? { ...h, stood: true } : h
      );
      return { ...s, hands: nh };
    });
    setSeats(updatedSeats);
    advanceTurn(updatedSeats, dealerHand, shoe, cursor.seatIdx, cursor.handIdx + 1, token);
  };

  const handleDouble = () => {
    if (!canDoubleActive || shoe.length === 0) return;
    if (!canAffordDouble) {
      addToast?.(`Necesitas 🪙 ${activeHand.bet} adicionales para doblar.`, 'warning');
      return;
    }

    const token = matchTokenRef.current;
    const extra = activeHand.bet;
    if (cursor.seatIdx === 0) {
      onChangeCoins((prev) => prev - extra);
      seat0CommittedRef.current += extra;
      showCoinFx(`-${extra}`, 'lose');
    }

    const nextCard = shoe[0];
    const restShoe = shoe.slice(1);
    const updatedSeats = seats.map((s, si) => {
      if (si !== cursor.seatIdx) return s;
      const nh = s.hands.map((h, hi) =>
        hi === cursor.handIdx
          ? { ...h, cards: [...h.cards, nextCard], bet: h.bet * 2, doubled: true, stood: true }
          : h
      );
      return { ...s, chips: si === 0 ? s.chips : s.chips - extra, hands: nh };
    });

    setSeats(updatedSeats);
    setShoe(restShoe);
    playSfx('flip');
    triggerStamp('🔥 ¡DOBLAR 2x!', 'emerald');
    advanceTurn(updatedSeats, dealerHand, restShoe, cursor.seatIdx, cursor.handIdx + 1, token);
  };

  const handleSplit = () => {
    if (!canSplitActive || shoe.length < 2) return;
    if (!canAffordSplit) {
      addToast?.(`Necesitas 🪙 ${activeHand.bet} adicionales para dividir el par.`, 'warning');
      return;
    }

    const token = matchTokenRef.current;
    const extra = activeHand.bet;
    if (cursor.seatIdx === 0) {
      onChangeCoins((prev) => prev - extra);
      seat0CommittedRef.current += extra;
      showCoinFx(`-${extra}`, 'lose');
    }

    const [cardA, cardB] = activeHand.cards;
    const nextA = shoe[0];
    const nextB = shoe[1];
    const restShoe = shoe.slice(2);
    const hand1 = {
      id: `${activeHand.id}-s1`,
      cards: [cardA, nextA],
      bet: activeHand.bet,
      isSplit: true,
      doubled: false,
      stood: false,
      outcome: null
    };
    const hand2 = {
      id: `${activeHand.id}-s2`,
      cards: [cardB, nextB],
      bet: activeHand.bet,
      isSplit: true,
      doubled: false,
      stood: false,
      outcome: null
    };

    const updatedSeats = seats.map((s, si) => {
      if (si !== cursor.seatIdx) return s;
      const nh = [...s.hands];
      nh.splice(cursor.handIdx, 1, hand1, hand2);
      return { ...s, chips: si === 0 ? s.chips : s.chips - extra, hands: nh };
    });

    setSeats(updatedSeats);
    setShoe(restShoe);
    playSfx('deal');
    triggerStamp('✂️ ¡PAR DIVIDIDO!', 'gold');
    addToast?.('✂️ ¡Par dividido en 2 manos independientes!', 'info');
    advanceTurn(updatedSeats, dealerHand, restShoe, cursor.seatIdx, cursor.handIdx, token);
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
        title="♠️ Blackjack 21"
        subtitle="Juega solo contra la Banca o añade hasta 4 jugadores locales / bots — incluye Dividir pares (Split) y Doblar"
        badgeText="1–4 Jugadores · Split ✂️"
        maxSeats={4}
        seats={setupSeats}
        onChangeSeats={setSetupSeats}
        presets={presets}
        onStart={handleStartFromSetup}
        startLabel={`Ir a la Mesa de Blackjack (${setupSeats.length} ${setupSeats.length === 1 ? 'jugador' : 'jugadores'})`}
        theme={theme}
        equippedTable={equippedTable}
        coins={coins}
        muted={muted}
        onToggleMute={onToggleMute}
        onToggleTheme={onToggleTheme}
        onOpenShop={onOpenShop}
        onOpenGuide={() => (onOpenGuide ? onOpenGuide('blackjack') : setRulesOpen(true))}
        onBackToHub={onBackToHub}
      />
    );
  }

  const dEval = evaluateBlackjackHand(dealerHand);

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
            <strong style={{ color: 'var(--gold)' }}>♠️ Blackjack 21</strong>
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
                    <h4>Reglas del 21 y Dividir</h4>
                    <p>El <strong>As (A)</strong> vale 1 u 11; <strong>10, J, Q, K</strong> valen 10. Si recibes dos cartas del mismo valor (ej. <strong>6-6</strong> o <strong>Q-10</strong>) pulsa <strong>✂️ Dividir</strong> para jugarlas por separado.</p>
                  </div>
                  <div className="rule-card">
                    <h4>Pagos y Doblar</h4>
                    <p><strong>Blackjack natural</strong> inicial paga <strong>2.5x</strong>. Con 2 cartas puedes <strong>Doblar</strong> tu apuesta (incluso tras dividir).</p>
                  </div>
                </div>
                <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
                  <button className="btn btn-gold" onClick={() => setRulesOpen(false)}>¡Entendido!</button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="siete-board" style={{ maxWidth: seats.length > 1 ? '1060px' : '820px' }}>
          <div className="siete-zone glass">
            <div className="siete-zone-header">
              <span>🎩 Crupier (La Banca)</span>
              <span className="count-chip score-chip">
                {phase === 'playing'
                  ? `Visible: ${dealerHand[1] ? evaluateBlackjackHand([dealerHand[1]]).total : 0}`
                  : dealerHand.length > 0
                    ? `${dEval.total} ${dEval.isBlackjack ? '(BLACKJACK)' : dEval.isBust ? '(PASADO)' : ''}`
                    : 'Esperando apuesta'}
              </span>
            </div>
            <div className="siete-cards-row">
              {dealerHand.length === 0 ? (
                <div className="siete-placeholder">El crupier repartirá 2 cartas (zapato de 4 barajas)</div>
              ) : (
                <AnimatePresence>
                  {dealerHand.map((card, i) => {
                    const isHoleHidden = phase === 'playing' && i === 0;
                    return (
                      <EnglishCard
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
                        ? <>Turno de <strong>{activeSeat.name}</strong>{activeSeat.hands.length > 1 ? ` (Mano ${cursor.handIdx + 1}/${activeSeat.hands.length})` : ''}</>
                        : <>Crupier jugando...</>}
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
            {seats.map((seat, sIdx) => {
              const isSeatActive = phase === 'playing' && cursor?.seatIdx === sIdx;
              const isSeat0 = sIdx === 0;
              return (
                <div
                  key={seat.id}
                  className={`siete-zone glass bj-seat-card ${isSeatActive ? 'bj-seat-active' : ''}`}
                >
                  <div className="siete-zone-header">
                    <span>
                      {seat.isBot ? '🤖' : '🙋'} <strong>{seat.name}</strong>
                      {isSeat0 ? ' (Tú)' : ''}
                    </span>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                      {!isSeat0 && (
                        <span className="count-chip">🪙 {seat.chips}</span>
                      )}
                      {seat.hands.length === 0 && (
                        <span className="count-chip score-chip">Apuesta: 🪙 {isSeat0 ? seat0Bet : seat.bet}</span>
                      )}
                    </div>
                  </div>

                  {!isSeat0 && !seat.isBot && (phase === 'betting' || phase === 'finished') && (
                    <div className="bot-count-pills" style={{ marginBottom: '8px' }}>
                      {MINI_CHIPS.map((val) => (
                        <button
                          key={val}
                          type="button"
                          className={`bot-count-pill ${seat.bet === val ? 'active' : ''}`}
                          onClick={() => {
                            playSfx('select');
                            setSeats((prev) => prev.map((x, idx) => (idx === sIdx ? { ...x, bet: val } : x)));
                          }}
                        >
                          🪙 {val}
                        </button>
                      ))}
                    </div>
                  )}

                  {seat.hands.length === 0 ? (
                    <div className="siete-placeholder">
                      {isSeat0 ? 'Elige ficha y pulsa "Repartir"' : `Listo con apuesta 🪙 ${seat.bet}`}
                    </div>
                  ) : (
                    <div className={seat.hands.length > 1 ? 'bj-split-hands' : ''}>
                      {seat.hands.map((hand, hIdx) => {
                        const ev = evaluateBlackjackHand(hand.cards);
                        const isHandActive = isSeatActive && cursor?.handIdx === hIdx;
                        return (
                          <div
                            key={hand.id}
                            className={`bj-hand-box ${seat.hands.length > 1 ? 'split' : ''} ${isHandActive ? 'bj-hand-active' : ''}`}
                          >
                            <div className="bj-hand-meta">
                              {seat.hands.length > 1 && <span className="count-chip">Mano {hIdx + 1}</span>}
                              <span className="count-chip">🪙 {hand.bet}{hand.doubled ? ' (2x)' : ''}</span>
                              <span className={`count-chip ${ev.total === 21 ? 'score-chip' : ev.isBust ? 'danger-chip' : 'selected-chip'}`}>
                                {ev.total}{ev.soft ? ' (Suave)' : ''}{ev.isBust ? ' (PASADO)' : ''}
                              </span>
                              {hand.outcome && (
                                <span
                                  className={`count-chip ${hand.outcome.won ? 'score-chip' : hand.outcome.draw ? 'selected-chip' : 'danger-chip'}`}
                                >
                                  {hand.outcome.won
                                    ? `+🪙 ${hand.outcome.netProfit}`
                                    : hand.outcome.draw
                                      ? 'Empate'
                                      : `-🪙 ${hand.bet}`}
                                </span>
                              )}
                            </div>

                            <div className="siete-cards-row">
                              <AnimatePresence>
                                {hand.cards.map((card, cIdx) => (
                                  <EnglishCard
                                    key={card.id}
                                    card={card}
                                    cardBack={equippedBack}
                                    compact={seat.hands.length > 1 || seats.length > 2}
                                    dealIndex={cIdx}
                                  />
                                ))}
                              </AnimatePresence>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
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
                  <Plus size={16} /> Pedir (Hit)
                </button>
                <button className="btn btn-gold" onClick={handleStand}>
                  <ShieldCheck size={16} /> Plantarse ({activeEval.total})
                </button>
                {canDoubleActive && (
                  <button
                    className="btn btn-amber"
                    onClick={handleDouble}
                    style={{ opacity: canAffordDouble ? 1 : 0.48 }}
                  >
                    <Sparkles size={16} /> Doblar (2x)
                  </button>
                )}
                {canSplitActive && (
                  <button
                    className="btn btn-gold"
                    onClick={handleSplit}
                    style={{ opacity: canAffordSplit ? 1 : 0.48 }}
                    title="Dividir par en dos manos independientes"
                  >
                    <Scissors size={16} /> Dividir (🪙 {activeHand.bet})
                  </button>
                )}
              </>
            ) : (
              <span className="count-chip score-chip" style={{ padding: '10px 16px' }}>
                {phase === 'dealer'
                  ? '🎩 La Banca está jugando...'
                  : `🤖 Turno de ${activeSeat?.name || 'Bot'}...`}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
