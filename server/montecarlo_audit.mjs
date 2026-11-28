import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import {
  createLedgerTracker
} from '../client/src/utils/bettingLedger.js';
import {
  createEnglishDeck,
  createBlackjackShoe,
  canSplitBlackjackHand,
  evaluateBlackjackHand,
  chooseBlackjackBotAction,
  calculateBlackjackOutcome,
  createSpanishShoe,
  sumSieteYMedio,
  shouldSieteDealerDraw,
  chooseSieteBotAction,
  calculateSieteYMedioOutcome,
  evaluateJacksOrBetter,
  chooseVideoPokerHolds,
  getHiLoMultipliers,
  dealKlondike,
  cloneKlondikeBoard,
  canMoveToFoundation,
  canMoveToTableau
} from '../client/src/utils/englishDeckGames.js';
import {
  BURRO_LETTERS,
  dealBurroRound,
  canPlayBurroCard,
  getBurroSpecialEffect,
  findBurroRoundLoser
} from '../client/src/utils/burroLogic.js';

const require = createRequire(import.meta.url);
const conquianLogic = require('./gameLogic.js');
const escobaLogic = require('./escobaLogic.js');
const multiRooms = require('./multiGameRooms.js');

const shuffleInPlace = (arr) => {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

const assertUniqueIds = (cards, expectedCount, context) => {
  assert.equal(cards.length, expectedCount, `${context}: count ${cards.length} !== ${expectedCount}`);
  const ids = new Set(cards.map(c => c.id));
  assert.equal(ids.size, expectedCount, `${context}: duplicate IDs detected (${ids.size}/${expectedCount})`);
};

const pct = (part, total) => total > 0 ? ((part / total) * 100).toFixed(2) + '%' : '0.00%';

const report = {};

/* ============================================================
   1. BLACKJACK (10,000 rondas, 4-deck shoe, Split + Double)
   ============================================================ */
{
  const ROUNDS = 10000;
  const BASE_BET = 25;
  const ledger = createLedgerTracker(10000, 500);
  let shoe = createBlackjackShoe(4);
  assertUniqueIds(shoe, 208, 'Blackjack shoe init');

  const draw = () => {
    if (shoe.length < 52) {
      shoe = createBlackjackShoe(4);
      assertUniqueIds(shoe, 208, 'Blackjack shoe reshuffle');
    }
    return shoe.shift();
  };

  let blackjacks = 0;
  let splits = 0;
  let doubles = 0;
  let handsWon = 0;
  let handsDraw = 0;
  let totalHandsPlayed = 0;

  for (let r = 0; r < ROUNDS; r++) {
    ledger.debit(BASE_BET, { game: 'blackjack', round: r });
    let hands = [{ cards: [draw(), draw()], bet: BASE_BET, isSplit: false, doubled: false }];
    const dealer = [draw(), draw()];

    const dInit = evaluateBlackjackHand(dealer);
    const pInit = evaluateBlackjackHand(hands[0].cards);

    if (dInit.total < 21 && pInit.total < 21) {
      for (let hIdx = 0; hIdx < hands.length; hIdx++) {
        let safety = 0;
        while (safety++ < 15) {
          const hand = hands[hIdx];
          const ev = evaluateBlackjackHand(hand.cards);
          if (ev.isBust || ev.total >= 21) break;

          const canDouble = hand.cards.length === 2;
          const canSplit = canSplitBlackjackHand(hand.cards, hands.length);
          const action = chooseBlackjackBotAction(hand.cards, dealer[0], { canDouble, canSplit });

          if (action === 'split' && canSplit) {
            splits++;
            ledger.debit(BASE_BET, { game: 'blackjack_split', round: r });
            const [c1, c2] = hand.cards;
            hands[hIdx] = { cards: [c1, draw()], bet: BASE_BET, isSplit: true, doubled: false };
            hands.splice(hIdx + 1, 0, { cards: [c2, draw()], bet: BASE_BET, isSplit: true, doubled: false });
            continue;
          }
          if (action === 'double' && canDouble) {
            doubles++;
            ledger.debit(hand.bet, { game: 'blackjack_double', round: r });
            hand.bet *= 2;
            hand.doubled = true;
            hand.cards.push(draw());
            break;
          }
          if (action === 'hit') {
            hand.cards.push(draw());
          } else {
            break;
          }
        }
      }
    }

    const needDealer = hands.some((h) => {
      const ev = evaluateBlackjackHand(h.cards);
      const isNatural = h.cards.length === 2 && !h.isSplit && ev.total === 21;
      return !ev.isBust && !isNatural;
    });

    if (needDealer) {
      while (evaluateBlackjackHand(dealer).total < 17) {
        dealer.push(draw());
      }
    }

    const wasSplit = hands.length > 1;
    for (const h of hands) {
      totalHandsPlayed++;
      const res = calculateBlackjackOutcome(h.cards, dealer, h.bet, { isSplitHand: wasSplit || h.isSplit });
      assert.equal(res.payout - h.bet, res.netProfit, 'Blackjack netProfit identity');
      if (res.isBlackjack) blackjacks++;
      if (res.won) handsWon++;
      else if (res.draw) handsDraw++;
      ledger.credit(res.payout, { game: 'blackjack', round: r });
    }
  }

  const inv = ledger.verifyInvariant();
  assert.equal(inv.ok, true, `Blackjack ledger drift: ${inv.drift}`);
  const snap = ledger.snapshot();
  report.blackjack = {
    rounds: ROUNDS,
    totalHandsPlayed,
    splits,
    doubles,
    blackjacks,
    winRate: pct(handsWon, totalHandsPlayed),
    drawRate: pct(handsDraw, totalHandsPlayed),
    committed: snap.totalCommitted,
    returned: snap.totalReturned,
    rtp: pct(snap.totalReturned, snap.totalCommitted),
    drift: inv.drift
  };
}

/* ============================================================
   2. SIETE Y MEDIO (10,000 rondas, 2-baraja española)
   ============================================================ */
{
  const ROUNDS = 10000;
  const BET = 25;
  const ledger = createLedgerTracker(10000, 500);
  let shoe = createSpanishShoe(2);
  assertUniqueIds(shoe, 80, 'Siete y Medio shoe init');

  const draw = () => {
    if (shoe.length < 15) {
      shoe = createSpanishShoe(2);
      assertUniqueIds(shoe, 80, 'Siete y Medio shoe reshuffle');
    }
    return shoe.shift();
  };

  let real75 = 0;
  let wins = 0;
  let draws = 0;
  let busts = 0;

  for (let r = 0; r < ROUNDS; r++) {
    ledger.debit(BET, { game: 'siete', round: r });
    const pHand = [draw()];
    const dHand = [draw()];

    while (sumSieteYMedio(pHand) < 7.5 && chooseSieteBotAction(pHand) === 'hit') {
      pHand.push(draw());
    }
    const pScore = sumSieteYMedio(pHand);
    if (pScore > 7.5) busts++;

    if (pScore <= 7.5) {
      while (shouldSieteDealerDraw(pScore, sumSieteYMedio(dHand))) {
        dHand.push(draw());
      }
    }

    const res = calculateSieteYMedioOutcome(pHand, dHand, BET);
    assert.equal(res.payout - BET, res.netProfit, 'Siete netProfit identity');
    if (res.isReal && res.won) real75++;
    if (res.won) wins++;
    else if (res.draw) draws++;
    ledger.credit(res.payout, { game: 'siete', round: r });
  }

  const inv = ledger.verifyInvariant();
  assert.equal(inv.ok, true, `Siete y Medio ledger drift: ${inv.drift}`);
  const snap = ledger.snapshot();
  report.sieteYMedio = {
    rounds: ROUNDS,
    real75,
    busts,
    winRate: pct(wins, ROUNDS),
    drawRate: pct(draws, ROUNDS),
    committed: snap.totalCommitted,
    returned: snap.totalReturned,
    rtp: pct(snap.totalReturned, snap.totalCommitted),
    drift: inv.drift
  };
}

/* ============================================================
   3. VIDEO POKER — JACKS OR BETTER (10,000 rondas)
   ============================================================ */
{
  const ROUNDS = 10000;
  const BET = 25;
  const ledger = createLedgerTracker(10000, 500);
  let payingHands = 0;
  let fullHousesPlus = 0;

  for (let r = 0; r < ROUNDS; r++) {
    ledger.debit(BET, { game: 'videopoker', round: r });
    const deck = createEnglishDeck();
    assertUniqueIds(deck, 52, 'Video Poker deck');
    const hand = deck.splice(0, 5);
    const holds = chooseVideoPokerHolds(hand);
    const finalHand = hand.map((c, idx) => (holds.includes(idx) ? c : deck.shift()));
    assertUniqueIds(finalHand, 5, 'Video Poker finalHand');

    const res = evaluateJacksOrBetter(finalHand);
    const payout = BET * res.multiplier;
    if (res.multiplier > 0) payingHands++;
    if (res.multiplier >= 9) fullHousesPlus++;
    ledger.credit(payout, { game: 'videopoker', round: r });
  }

  const inv = ledger.verifyInvariant();
  assert.equal(inv.ok, true, `Video Poker ledger drift: ${inv.drift}`);
  const snap = ledger.snapshot();
  report.videoPoker = {
    rounds: ROUNDS,
    payingRate: pct(payingHands, ROUNDS),
    fullHousesPlus,
    committed: snap.totalCommitted,
    returned: snap.totalReturned,
    rtp: pct(snap.totalReturned, snap.totalCommitted),
    drift: inv.drift
  };
}

/* ============================================================
   4. MAYOR O MENOR / HI-LO (10,000 rondas)
   ============================================================ */
{
  const ROUNDS = 10000;
  const BET = 25;
  const ledger = createLedgerTracker(10000, 500);
  let cashouts = 0;
  let ties = 0;
  let busts = 0;

  for (let r = 0; r < ROUNDS; r++) {
    ledger.debit(BET, { game: 'hilo', round: r });
    const deck = createEnglishDeck();
    let curr = deck.shift();
    let pot = BET;
    let streak = 0;
    let alive = true;

    while (alive && streak < 2 && deck.length > 0) {
      const { canHigh, canLow, highMult, lowMult } = getHiLoMultipliers(curr.rank);
      const dir = canHigh && (!canLow || highMult <= lowMult) ? 'high' : 'low';
      const mult = dir === 'high' ? highMult : lowMult;
      const nextC = deck.shift();

      if (nextC.rank === curr.rank) {
        ties++;
        curr = nextC;
        continue;
      }
      const winStep = dir === 'high' ? nextC.rank > curr.rank : nextC.rank < curr.rank;
      if (winStep) {
        pot = Math.max(pot + 1, Math.round(pot * mult));
        streak++;
        curr = nextC;
      } else {
        alive = false;
        busts++;
      }
    }

    if (alive && streak > 0) {
      cashouts++;
      ledger.credit(pot, { game: 'hilo', round: r });
    }
  }

  const inv = ledger.verifyInvariant();
  assert.equal(inv.ok, true, `Hi-Lo ledger drift: ${inv.drift}`);
  const snap = ledger.snapshot();
  report.hiLo = {
    rounds: ROUNDS,
    cashoutRate: pct(cashouts, ROUNDS),
    tiesPreserved: ties,
    busts,
    committed: snap.totalCommitted,
    returned: snap.totalReturned,
    rtp: pct(snap.totalReturned, snap.totalCommitted),
    drift: inv.drift
  };
}

/* ============================================================
   5. CONQUIÁN CLÁSICO (1,000 juegos 2P y 4P completos)
   ============================================================ */
{
  const GAMES = 1000;
  const STAKE = 50;
  const ledger = createLedgerTracker(20000, 500);
  let wins = 0;
  let draws = 0;
  let totalTurns = 0;

  for (let g = 0; g < GAMES; g++) {
    const pCount = g % 2 === 0 ? 2 : 4;
    const difficulties = ['easy', 'medium', 'hard'];
    const difficulty = difficulties[g % 3];
    const seat0IsWinnerStake = STAKE;
    ledger.debit(seat0IsWinnerStake, { game: 'conquian', g });

    const deck = conquianLogic.generateDeck();
    assertUniqueIds(deck, 40, 'Conquian initial deck');
    const handSize = 8;
    const players = {};
    const pids = [];
    for (let i = 0; i < pCount; i++) {
      const pid = i === 0 ? 'bot_0' : `bot_${i}`;
      pids.push(pid);
      players[pid] = { id: pid, name: pid, hand: deck.splice(0, handSize) };
    }
    // Initial exchange if 2P or 4P: leave remaining in deck + discard empty
    const room = {
      difficulty,
      players,
      deck,
      discard: [],
      table: [],
      currentTurn: pids[0],
      winner: null
    };

    const verify40 = (ctx) => {
      const all = [
        ...room.deck,
        ...room.discard,
        ...room.table.flatMap(t => t.cards),
        ...Object.values(room.players).flatMap(p => p.hand)
      ];
      assertUniqueIds(all, 40, `Conquian G${g} ${ctx}`);
    };
    verify40('deal');

    let turns = 0;
    while (!room.winner && turns < 200) {
      turns++;
      totalTurns++;
      const actorId = room.currentTurn;
      const actor = room.players[actorId];
      const plan = conquianLogic.planAITurn(room, actorId);
      if (!plan) break;

      if (!plan.usedDiscard && plan.drawnCard && room.deck.length > 0) {
        const drawn = room.deck.shift();
        plan.drawnCard = drawn;
        room.discard.push(drawn);
      }

      if (plan.meldAction) {
        const ma = plan.meldAction;
        if (ma.sourceCard) {
          const popped = room.discard.pop();
          assert.equal(popped?.id, ma.sourceCard.id, 'Conquian popped discard matches sourceCard');
        }
        if (ma.type === 'conquian') {
          const prevIds = new Set([
            ...room.table.filter(grp => grp.ownerId === actorId).flatMap(grp => grp.cards.map(c => c.id)),
            ...actor.hand.map(c => c.id),
            ...(ma.sourceCard ? [ma.sourceCard.id] : [])
          ]);
          const declaredIds = new Set(ma.melds.flatMap(m => m.cards.map(c => c.id)));
          assert.ok(ma.cards.length >= 9, 'Conquian declaration must use >= 9 cards');
          for (const id of declaredIds) {
            assert.ok(prevIds.has(id), 'Conquian declared card must belong to actor');
          }
          // Any leftover unmelded card (if >9 edge) stays in hand; usually exact 9
          const leftovers = actor.hand.filter(c => !declaredIds.has(c.id));
          actor.hand = leftovers;
          room.table = [
            ...room.table.filter(grp => grp.ownerId !== actorId),
            ...ma.melds.map(m => ({ ownerId: actorId, type: m.type, cards: m.cards }))
          ];
          room.winner = actorId;
        } else if (ma.type === 'new') {
          const srcId = ma.sourceCard ? ma.sourceCard.id : null;
          const handRemove = new Set(ma.cards.filter(c => c.id !== srcId).map(c => c.id));
          actor.hand = actor.hand.filter(c => !handRemove.has(c.id));
          room.table.push({ ownerId: actorId, type: ma.meldType, cards: ma.cards });
        } else if (ma.type === 'extend') {
          const srcId = ma.sourceCard ? ma.sourceCard.id : null;
          const nextCards = ma.sortedCards || ma.cards || [];
          assert.ok(nextCards.length >= 4, 'Conquian extended meld must have >= 4 cards');
          const prevGrpIds = new Set(room.table[ma.targetTableIdx].cards.map(c => c.id));
          const addedCards = nextCards.filter(c => !prevGrpIds.has(c.id));
          for (const added of addedCards) {
            if (added.id !== srcId) {
              actor.hand = actor.hand.filter(c => c.id !== added.id);
            }
          }
          room.table[ma.targetTableIdx] = {
            ...room.table[ma.targetTableIdx],
            type: ma.meldType,
            cards: nextCards
          };
        }

        const totalActorTable = room.table.filter(grp => grp.ownerId === actorId).reduce((s, grp) => s + grp.cards.length, 0);
        if (!room.winner && totalActorTable >= 9) {
          room.winner = actorId;
        }
      }

      if (!room.winner && plan.discardCard) {
        const idx = actor.hand.findIndex(c => c.id === plan.discardCard.id);
        if (idx !== -1) {
          const [rem] = actor.hand.splice(idx, 1);
          room.discard.push(rem);
        }
      }

      verify40(`turn_${turns}`);

      if (!room.winner) {
        if (room.deck.length === 0) {
          room.winner = 'empate';
          break;
        }
        const curIdx = pids.indexOf(actorId);
        room.currentTurn = pids[(curIdx + 1) % pids.length];
      }
    }

    if (!room.winner) room.winner = 'empate';

    if (room.winner === 'bot_0') {
      wins++;
      ledger.credit(STAKE * pCount, { game: 'conquian', g });
    } else if (room.winner === 'empate') {
      draws++;
      ledger.credit(STAKE, { game: 'conquian', g });
    }
  }

  const inv = ledger.verifyInvariant();
  assert.equal(inv.ok, true, `Conquian ledger drift: ${inv.drift}`);
  const snap = ledger.snapshot();
  report.conquian = {
    games: GAMES,
    avgTurns: (totalTurns / GAMES).toFixed(1),
    seat0Wins: wins,
    draws,
    winRate: pct(wins, GAMES),
    cardConservation: '40/40 unique always',
    rtp: pct(snap.totalReturned, snap.totalCommitted),
    drift: inv.drift
  };
}

/* ============================================================
   6. ESCOBA DEL 15 (3,000 juegos 2P y 4P completos)
   ============================================================ */
{
  const GAMES = 3000;
  const STAKE = 50;
  const ledger = createLedgerTracker(20000, 500);
  let escobasTotal = 0;
  let seat0Wins = 0;
  let draws = 0;

  for (let g = 0; g < GAMES; g++) {
    const pCount = g % 2 === 0 ? 2 : 4;
    const difficulties = ['easy', 'medium', 'hard'];
    const diff = difficulties[g % 3];
    ledger.debit(STAKE, { game: 'escoba', g });

    const deck = conquianLogic.generateDeck();
    const players = {};
    const pids = [];
    for (let i = 0; i < pCount; i++) {
      const pid = `bot_${i}`;
      pids.push(pid);
      players[pid] = { id: pid, name: pid, hand: deck.splice(0, 3), captured: [], escobas: 0 };
    }
    const room = {
      deck,
      tableCards: deck.splice(0, 4),
      players,
      lastCapturerId: null
    };

    const verify40 = (ctx) => {
      const all = [
        ...room.deck,
        ...room.tableCards,
        ...Object.values(room.players).flatMap(p => [...p.hand, ...p.captured])
      ];
      assertUniqueIds(all, 40, `Escoba G${g} ${ctx}`);
    };
    verify40('deal');

    let turnIdx = 0;
    while (true) {
      if (Object.values(room.players).every(p => p.hand.length === 0)) {
        if (room.deck.length >= pCount * 3) {
          for (const pid of pids) room.players[pid].hand = room.deck.splice(0, 3);
        } else {
          break;
        }
      }

      const pid = pids[turnIdx % pids.length];
      turnIdx++;
      const actor = room.players[pid];
      if (actor.hand.length === 0) continue;

      const move = escobaLogic.chooseEscobaAIMove(actor.hand, room.tableCards, diff);
      assert.ok(move && move.handCard, 'Escoba AI returns handCard');
      actor.hand = actor.hand.filter(c => c.id !== move.handCard.id);

      if (move.tableCards.length > 0) {
        assert.equal(escobaLogic.isValidCapture(move.handCard, move.tableCards), true, 'Escoba capture must sum 15');
        const capIds = new Set(move.tableCards.map(c => c.id));
        room.tableCards = room.tableCards.filter(c => !capIds.has(c.id));
        actor.captured.push(move.handCard, ...move.tableCards);
        room.lastCapturerId = pid;
        if (room.tableCards.length === 0) {
          actor.escobas++;
          escobasTotal++;
        }
      } else {
        room.tableCards.push(move.handCard);
      }

      verify40(`step_${turnIdx}`);
    }

    if (room.tableCards.length > 0 && room.lastCapturerId) {
      room.players[room.lastCapturerId].captured.push(...room.tableCards);
      room.tableCards = [];
    }
    const capturedTotal = Object.values(room.players).reduce((s, p) => s + p.captured.length, 0) + room.tableCards.length;
    assert.equal(capturedTotal, 40, 'Escoba total accounted cards at end === 40');

    const scored = escobaLogic.scoreEscobaRound(room.players);
    if (scored.winner === 'bot_0') {
      seat0Wins++;
      ledger.credit(STAKE * pCount, { game: 'escoba', g });
    } else if (scored.winner === 'empate') {
      draws++;
      ledger.credit(STAKE, { game: 'escoba', g });
    }
  }

  const inv = ledger.verifyInvariant();
  assert.equal(inv.ok, true, `Escoba ledger drift: ${inv.drift}`);
  const snap = ledger.snapshot();
  report.escoba = {
    games: GAMES,
    escobasTotal,
    seat0Wins,
    draws,
    winRate: pct(seat0Wins, GAMES),
    cardConservation: '40/40 unique always',
    rtp: pct(snap.totalReturned, snap.totalCommitted),
    drift: inv.drift
  };
}

/* ============================================================
   7. BRISCA MULTI-JUGADOR (3,000 juegos 2P / 3P / 4P = 120 pts)
   ============================================================ */
{
  const GAMES = 3000;
  const STAKE = 40;
  const ledger = createLedgerTracker(20000, 500);
  let seat0Wins = 0;
  let draws = 0;

  for (let g = 0; g < GAMES; g++) {
    const pCount = [2, 3, 4][g % 3];
    const diff = ['easy', 'medium', 'hard'][g % 3];
    ledger.debit(STAKE, { game: 'brisca', g });

    const deck = multiRooms.createBriscaDeckForPlayers(pCount);
    const expectedCards = pCount === 3 ? 39 : 40;
    assertUniqueIds(deck, expectedCards, `Brisca ${pCount}P deck`);
    const trumpCard = deck.pop();
    const trumpSuit = trumpCard.suit;

    const players = {};
    const pids = [];
    for (let i = 0; i < pCount; i++) {
      const pid = `bot_${i}`;
      pids.push(pid);
      players[pid] = { id: pid, hand: deck.splice(0, 3), points: 0 };
    }
    let remainingTrump = trumpCard;
    let leadIdx = 0;

    while (Object.values(players).some(p => p.hand.length > 0)) {
      const trickPlays = [];
      for (let off = 0; off < pCount; off++) {
        const pid = pids[(leadIdx + off) % pCount];
        const card = multiRooms.chooseBriscaAIMoveMulti(players[pid].hand, trickPlays, trumpSuit, diff);
        players[pid].hand = players[pid].hand.filter(c => c.id !== card.id);
        trickPlays.push({ actorId: pid, card });
      }
      const res = multiRooms.resolveBriscaTrickMulti(trickPlays, trumpSuit);
      players[res.winnerId].points += res.points;
      const wIdx = pids.indexOf(res.winnerId);
      leadIdx = wIdx;

      for (let off = 0; off < pCount; off++) {
        const pid = pids[(wIdx + off) % pCount];
        if (deck.length > 0) players[pid].hand.push(deck.shift());
        else if (remainingTrump) {
          players[pid].hand.push(remainingTrump);
          remainingTrump = null;
        }
      }
    }

    const totalPts = Object.values(players).reduce((s, p) => s + p.points, 0);
    assert.equal(totalPts, 120, `Brisca total points ${totalPts} !== 120`);

    const sorted = Object.values(players).sort((a, b) => b.points - a.points);
    const topPts = sorted[0].points;
    const leaders = sorted.filter(p => p.points === topPts);
    if (leaders.length > 1 && leaders.some(p => p.id === 'bot_0')) {
      draws++;
      ledger.credit(Math.floor((STAKE * pCount) / leaders.length), { game: 'brisca', g });
    } else if (leaders.length === 1 && leaders[0].id === 'bot_0') {
      seat0Wins++;
      ledger.credit(STAKE * pCount, { game: 'brisca', g });
    }
  }

  const inv = ledger.verifyInvariant();
  assert.equal(inv.ok, true, `Brisca ledger drift: ${inv.drift}`);
  const snap = ledger.snapshot();
  report.brisca = {
    games: GAMES,
    seat0Wins,
    draws,
    winRate: pct(seat0Wins, GAMES),
    pointConservation: '120/120 exact every game',
    rtp: pct(snap.totalReturned, snap.totalCommitted),
    drift: inv.drift
  };
}

/* ============================================================
   8. DOMINÓ MEXICANO (3,000 juegos 2P / 3P / 4P = 28 fichas)
   ============================================================ */
{
  const GAMES = 3000;
  const STAKE = 40;
  const ledger = createLedgerTracker(20000, 500);
  let dominoWins = 0;
  let trancadoWins = 0;
  let seat0Wins = 0;
  let draws = 0;

  for (let g = 0; g < GAMES; g++) {
    const pCount = [2, 3, 4][g % 3];
    const diff = ['easy', 'medium', 'hard'][g % 3];
    ledger.debit(STAKE, { game: 'domino', g });

    const { hands, boneyard } = multiRooms.dealDominoGame(pCount);
    const starter = multiRooms.findDominoStarter(hands);
    let chain = [];
    const players = hands.map((h, i) => ({ id: `bot_${i}`, name: `B${i}`, hand: h }));

    // Starter places first tile
    const firstTile = players[starter.starterIdx].hand.find(t => t.id === starter.tileId);
    assert.ok(firstTile, 'Starter must own starter tile');
    players[starter.starterIdx].hand = players[starter.starterIdx].hand.filter(t => t.id !== firstTile.id);
    ({ nextChain: chain } = multiRooms.placeDominoTile(chain, firstTile, 'right'));

    let turnIdx = (starter.starterIdx + 1) % pCount;
    let passStreak = 0;
    let winner = null;

    while (!winner) {
      const actor = players[turnIdx];
      let move = multiRooms.chooseDominoAIMove(actor.hand, chain, diff);
      while (!move && boneyard.length > 0) {
        actor.hand.push(boneyard.shift());
        move = multiRooms.chooseDominoAIMove(actor.hand, chain, diff);
      }

      if (move) {
        ({ nextChain: chain } = multiRooms.placeDominoTile(chain, move.tile, move.side));
        actor.hand = actor.hand.filter(t => t.id !== move.tile.id);
        passStreak = 0;

        // Check chain continuity invariant
        for (let i = 0; i < chain.length - 1; i++) {
          assert.equal(chain[i].right, chain[i + 1].left, 'Domino chain continuity broken');
        }
        if (actor.hand.length === 0) {
          winner = actor.id;
          dominoWins++;
        }
      } else {
        passStreak++;
        if (passStreak >= pCount) {
          const blocked = multiRooms.resolveBlockedDomino(players);
          winner = blocked.winnerId;
          trancadoWins++;
        }
      }

      const allTiles = [...chain, ...boneyard, ...players.flatMap(p => p.hand)];
      assertUniqueIds(allTiles, 28, `Domino G${g}`);
      turnIdx = (turnIdx + 1) % pCount;
    }

    if (winner === 'bot_0') {
      seat0Wins++;
      ledger.credit(STAKE * pCount, { game: 'domino', g });
    } else if (winner === 'empate') {
      draws++;
      ledger.credit(STAKE, { game: 'domino', g });
    }
  }

  const inv = ledger.verifyInvariant();
  assert.equal(inv.ok, true, `Domino ledger drift: ${inv.drift}`);
  const snap = ledger.snapshot();
  report.domino = {
    games: GAMES,
    dominoOuts: dominoWins,
    trancadoFinishes: trancadoWins,
    seat0Wins,
    draws,
    winRate: pct(seat0Wins, GAMES),
    tileConservation: '28/28 unique always',
    rtp: pct(snap.totalReturned, snap.totalCommitted),
    drift: inv.drift
  };
}

/* ============================================================
   9. LOTERÍA MEXICANA (1,500 rondas en 4 winModes, 2P-8P)
   ============================================================ */
{
  const GAMES = 1500;
  const ledger = createLedgerTracker(20000, 500);
  const modes = Object.keys(multiRooms.LOTERIA_WIN_MODES);
  let seat0Wins = 0;
  let ties = 0;
  let avgDrawToWin = 0;

  for (let g = 0; g < GAMES; g++) {
    const mode = modes[g % modes.length];
    const modeCfg = multiRooms.LOTERIA_WIN_MODES[mode];
    const pCount = [2, 4, 6, 8][g % 4];
    const stake = modeCfg.stake;
    ledger.debit(stake, { game: 'loteria', mode, g });

    const deck = multiRooms.createShuffledLoteriaDeckIds();
    assert.equal(new Set(deck).size, 54, 'Loteria 54 unique cards');

    const tablas = Array.from({ length: pCount }, () => multiRooms.generateLoteriaTablaIds());
    for (const t of tablas) {
      assert.equal(new Set(t).size, 16, 'Tabla 16 unique cards');
    }
    const marked = Array.from({ length: pCount }, () => new Set());
    let winners = [];
    let drawCount = 0;

    for (const cardId of deck) {
      drawCount++;
      for (let p = 0; p < pCount; p++) {
        const idx = tablas[p].indexOf(cardId);
        if (idx !== -1) marked[p].add(idx);
        if (multiRooms.checkLoteriaWin(marked[p], mode)) {
          winners.push(p);
        }
      }
      if (winners.length > 0) break;
    }

    assert.ok(winners.length >= 1, `Loteria ${mode} must produce winner before 54 cards`);
    avgDrawToWin += drawCount;
    const pot = stake * pCount;
    if (winners.includes(0)) {
      if (winners.length === 1) {
        seat0Wins++;
        ledger.credit(pot, { game: 'loteria', g });
      } else {
        ties++;
        ledger.credit(Math.floor(pot / winners.length), { game: 'loteria_tie', g });
      }
    }
  }

  const inv = ledger.verifyInvariant();
  assert.equal(inv.ok, true, `Loteria ledger drift: ${inv.drift}`);
  const snap = ledger.snapshot();
  report.loteria = {
    games: GAMES,
    avgCardsDrawnToWin: (avgDrawToWin / GAMES).toFixed(1),
    seat0SoleWins: seat0Wins,
    seat0SharedWins: ties,
    rtp: pct(snap.totalReturned, snap.totalCommitted),
    drift: inv.drift
  };
}

/* ============================================================
   10. TEXAS HOLD'EM POKER (2,000 manos 2P / 4P / 6P)
   ============================================================ */
{
  const HANDS = 2000;
  const STARTING_STACK = 500;
  const SB = 10;
  const BB = 20;
  const seat0Ledgers = {
    2: createLedgerTracker(STARTING_STACK, STARTING_STACK),
    4: createLedgerTracker(STARTING_STACK, STARTING_STACK),
    6: createLedgerTracker(STARTING_STACK, STARTING_STACK)
  };
  let totalTableRebuys = 0;

  let showdownCount = 0;
  let foldWins = 0;

  const tables = {
    2: Array.from({ length: 2 }, (_, i) => ({ id: `p${i}`, stack: STARTING_STACK })),
    4: Array.from({ length: 4 }, (_, i) => ({ id: `p${i}`, stack: STARTING_STACK })),
    6: Array.from({ length: 6 }, (_, i) => ({ id: `p${i}`, stack: STARTING_STACK }))
  };
  let rebuysBySize = { 2: 0, 4: 0, 6: 0 };

  for (let h = 0; h < HANDS; h++) {
    const pCount = [2, 4, 6][h % 3];
    const seats = tables[pCount];
    const s0Ledger = seat0Ledgers[pCount];
    for (let i = 0; i < seats.length; i++) {
      if (seats[i].stack < BB) {
        if (i === 0) {
          const res = s0Ledger.debit(BB, { game: 'poker_rebuy', pCount, h });
          s0Ledger.credit(BB, { game: 'poker_rebuy_hold', pCount, h });
          seats[0].stack += res.rescued;
          rebuysBySize[pCount] += res.rescued;
          totalTableRebuys += res.rescued;
        } else {
          const topUp = STARTING_STACK - seats[i].stack;
          seats[i].stack += topUp;
          rebuysBySize[pCount] += topUp;
          totalTableRebuys += topUp;
        }
      }
    }

    const expectedChips = pCount * STARTING_STACK + rebuysBySize[pCount];
    const initialSum = seats.reduce((s, p) => s + p.stack, 0);
    assert.equal(initialSum, expectedChips, `Holdem ${pCount}P pre-hand chip sum mismatch`);
    assert.equal(s0Ledger.snapshot().balance, seats[0].stack, `Holdem ${pCount}P H${h}: pre-hand seat0 ledger mismatch`);

    const seat0Pre = seats[0].stack;
    const deck = multiRooms.createEnglishDeck();
    assertUniqueIds(deck, 52, 'Holdem deck');

    const active = seats.map((s) => ({
      seatRef: s,
      id: s.id,
      hand: deck.splice(0, 2),
      contrib: 0,
      folded: false
    }));

    const postChips = (player, amount) => {
      const actual = Math.min(player.seatRef.stack, Math.max(0, amount));
      player.seatRef.stack -= actual;
      player.contrib += actual;
      return actual;
    };

    const sbSeat = active[h % pCount];
    const bbSeat = active[(h + 1) % pCount];
    postChips(sbSeat, SB);
    postChips(bbSeat, BB);

    const community = [];
    const runBettingRound = (startOffset) => {
      let currentBet = Math.max(...active.map(a => a.contrib));
      let raises = 0;
      let idx = startOffset % pCount;
      let actedCount = 0;
      const maxSteps = pCount * 4;

      for (let step = 0; step < maxSteps; step++) {
        const live = active.filter(a => !a.folded);
        if (live.length <= 1) break;
        if (actedCount >= live.length && live.every(a => a.seatRef.stack === 0 || a.contrib === currentBet)) break;

        const actor = active[idx % pCount];
        idx++;
        if (actor.folded || actor.seatRef.stack === 0) continue;

        const potNow = active.reduce((s, a) => s + a.contrib, 0);
        const toCall = Math.max(0, currentBet - actor.contrib);
        const move = multiRooms.decideHoldemAIMove({
          aiCards: actor.hand,
          community,
          pot: potNow,
          toCall,
          aiStack: actor.seatRef.stack,
          difficulty: 'hard'
        });

        actedCount++;
        if (move.action === 'fold' && toCall > 0) {
          actor.folded = true;
        } else if (move.action === 'raise' && raises < 3 && actor.seatRef.stack > toCall) {
          const targetTotal = actor.contrib + Math.min(actor.seatRef.stack, Math.max(toCall + BB, move.amount || (toCall + BB)));
          postChips(actor, targetTotal - actor.contrib);
          if (actor.contrib > currentBet) {
            currentBet = actor.contrib;
            raises++;
            actedCount = 1;
          }
        } else if (toCall > 0) {
          postChips(actor, toCall);
        }
      }
    };

    runBettingRound((h + 2) % pCount); // preflop
    if (active.filter(a => !a.folded).length > 1) {
      community.push(...deck.splice(0, 3)); // flop
      runBettingRound(h % pCount);
    }
    if (active.filter(a => !a.folded).length > 1) {
      community.push(deck.shift()); // turn
      runBettingRound(h % pCount);
    }
    if (active.filter(a => !a.folded).length > 1) {
      community.push(deck.shift()); // river
      runBettingRound(h % pCount);
    }

    const totalPot = active.reduce((s, a) => s + a.contrib, 0);
    const contenders = active.filter(a => !a.folded);

    // Side-pot exact distribution
    const levels = [...new Set(active.filter(a => a.contrib > 0).map(a => a.contrib))].sort((a, b) => a - b);
    let prev = 0;
    let totalAwarded = 0;

    if (contenders.length === 1) {
      foldWins++;
      contenders[0].seatRef.stack += totalPot;
      totalAwarded += totalPot;
    } else {
      showdownCount++;
      for (const lvl of levels) {
        const diff = lvl - prev;
        if (diff <= 0) continue;
        const slicePot = active.reduce((sum, a) => sum + Math.max(0, Math.min(a.contrib, lvl) - prev), 0);
        const eligible = contenders.filter(a => a.contrib >= lvl);
        const sd = multiRooms.evaluateHoldemShowdown(eligible, community);
        const share = Math.floor(slicePot / sd.winnerIds.length);
        let rem = slicePot - share * sd.winnerIds.length;
        for (const wid of sd.winnerIds) {
          const target = seats.find(s => s.id === wid);
          const bonus = rem > 0 ? 1 : 0;
          if (rem > 0) rem--;
          target.stack += share + bonus;
          totalAwarded += share + bonus;
        }
        prev = lvl;
      }
    }

    assert.equal(totalAwarded, totalPot, `Holdem H${h}: totalAwarded ${totalAwarded} !== pot ${totalPot}`);
    const afterSum = seats.reduce((s, p) => s + p.stack, 0);
    assert.equal(afterSum, expectedChips, `Holdem H${h}: post-hand chip sum ${afterSum} !== ${expectedChips}`);

    const c0 = active[0].contrib;
    const won0 = seats[0].stack - (seat0Pre - c0);
    if (c0 > 0) s0Ledger.debitDirect(c0, { game: 'poker_bet', h });
    if (won0 > 0) s0Ledger.credit(won0, { game: 'poker_win', h });
    assert.equal(s0Ledger.snapshot().balance, seats[0].stack, `Holdem ${pCount}P H${h}: post-hand seat0 ledger mismatch`);
  }

  let totalDrift = 0;
  for (const sz of [2, 4, 6]) {
    const inv = seat0Ledgers[sz].verifyInvariant();
    assert.equal(inv.ok, true, `Holdem ${sz}P seat0 drift: ${inv.drift}`);
    totalDrift += inv.drift;
  }
  report.texasHoldem = {
    hands: HANDS,
    showdowns: showdownCount,
    foldWins,
    totalTableRebuys,
    chipConservation: '100% zero leak across side-pots',
    drift: totalDrift
  };
}

/* ============================================================
   11. BURRO CASTIGADO (1,500 rondas 2P / 4P / 8P)
   ============================================================ */
{
  const GAMES = 1500;
  const ledger = createLedgerTracker(10000, 500);
  let totalPunishments = 0;
  let seat0LostRound = 0;

  for (let g = 0; g < GAMES; g++) {
    const pCount = [2, 4, 8][g % 3];
    ledger.debit(20, { game: 'burro', g });
    const round = dealBurroRound(pCount);
    const players = round.hands.map((h, i) => ({ id: `p${i}`, hand: [...h], letters: 0 }));
    let deck = [...round.deck];
    let discardPile = [...round.discardPile];
    let topCard = round.topCard;
    let activeSuit = round.activeSuit;
    let direction = 1;
    let cur = 0;
    let turns = 0;
    let ended = false;

    const verify40 = (ctx) => {
      const all = [...deck, ...discardPile, ...players.flatMap(p => p.hand)];
      assertUniqueIds(all, 40, `Burro G${g} ${ctx}`);
    };
    verify40('deal');

    const recycleIfNeeded = () => {
      if (deck.length === 0 && discardPile.length > 1) {
        const keepTop = discardPile[discardPile.length - 1];
        deck = shuffleInPlace(discardPile.slice(0, -1));
        discardPile = [keepTop];
      }
    };

    while (!ended && turns < 250) {
      turns++;
      const actor = players[cur];
      let playable = actor.hand.find(c => canPlayBurroCard(c, topCard, activeSuit));

      if (!playable) {
        recycleIfNeeded();
        if (deck.length > 0) {
          const drawn = deck.shift();
          actor.hand.push(drawn);
          if (canPlayBurroCard(drawn, topCard, activeSuit)) playable = drawn;
        }
      }

      if (playable) {
        actor.hand = actor.hand.filter(c => c.id !== playable.id);
        discardPile.push(playable);
        topCard = playable;
        const eff = getBurroSpecialEffect(playable);
        activeSuit = eff?.kind === 'wild_king' ? ['oros', 'copas', 'espadas', 'bastos'][turns % 4] : playable.suit;

        if (actor.hand.length === 0) {
          ended = true;
          break;
        }

        if (eff?.kind === 'reverse') {
          direction *= -1;
        } else if (eff?.kind === 'punish') {
          totalPunishments++;
        } else if (eff?.kind === 'draw2') {
          const victimIdx = (cur + direction + pCount) % pCount;
          for (let d = 0; d < 2; d++) {
            recycleIfNeeded();
            if (deck.length > 0) players[victimIdx].hand.push(deck.shift());
          }
        }
      }

      verify40(`turn_${turns}`);
      cur = (cur + direction + pCount) % pCount;
    }

    const loserRes = findBurroRoundLoser(players);
    assert.ok(loserRes.loserIds.length >= 1, 'Burro loser detection returns at least 1 seat');
    if (loserRes.loserIds.includes('p0')) seat0LostRound++;
    else ledger.credit(25, { game: 'burro', g });
    assert.ok(BURRO_LETTERS.length === 5, 'BURRO letters constant');
  }

  const inv = ledger.verifyInvariant();
  assert.equal(inv.ok, true, `Burro ledger drift: ${inv.drift}`);
  report.burroCastigado = {
    games: GAMES,
    punishCardsPlayed: totalPunishments,
    seat0LossRate: pct(seat0LostRound, GAMES),
    cardConservation: '40/40 unique always',
    drift: inv.drift
  };
}

/* ============================================================
   12. SOLITARIO KLONDIKE (1,500 repartos + solver + clone test)
   ============================================================ */
{
  const GAMES = 1500;
  const BET = 25;
  const ledger = createLedgerTracker(10000, 500);
  let wins = 0;
  let totalCardsFounded = 0;

  for (let g = 0; g < GAMES; g++) {
    ledger.debit(BET, { game: 'solitaire', g });
    const board = dealKlondike();

    // Verify clone isolation
    const copy = cloneKlondikeBoard(board);
    copy.stock.pop();
    assert.equal(board.stock.length, 24, 'Klondike clone must not mutate source stock');

    const verify52 = (ctx) => {
      const all = [
        ...board.stock,
        ...board.waste,
        ...board.columns.flat(),
        ...Object.values(board.foundations).flat()
      ];
      assertUniqueIds(all, 52, `Solitaire G${g} ${ctx}`);
    };
    verify52('deal');

    let passes = 0;
    let steps = 0;
    while (steps++ < 350) {
      let progressed = false;

      // 1. Waste -> Foundation
      if (board.waste.length > 0) {
        const wTop = board.waste[board.waste.length - 1];
        if (canMoveToFoundation(wTop, board.foundations[wTop.suit])) {
          board.foundations[wTop.suit].push({ ...board.waste.pop(), faceUp: true });
          progressed = true;
        }
      }

      // 2. Column top -> Foundation
      if (!progressed) {
        for (const col of board.columns) {
          if (col.length === 0) continue;
          const top = col[col.length - 1];
          if (canMoveToFoundation(top, board.foundations[top.suit])) {
            board.foundations[top.suit].push({ ...col.pop(), faceUp: true });
            if (col.length > 0) col[col.length - 1].faceUp = true;
            progressed = true;
            break;
          }
        }
      }

      // 3. Tableau -> Tableau (only first faceUp card if uncovers face-down or King fills empty)
      if (!progressed) {
        for (let srcIdx = 0; srcIdx < board.columns.length && !progressed; srcIdx++) {
          const srcCol = board.columns[srcIdx];
          const firstFaceUp = srcCol.findIndex(c => c.faceUp);
          if (firstFaceUp === -1) continue;
          const lead = srcCol[firstFaceUp];
          for (let dstIdx = 0; dstIdx < board.columns.length; dstIdx++) {
            if (dstIdx === srcIdx) continue;
            const dstCol = board.columns[dstIdx];
            if (dstCol.length === 0 && firstFaceUp === 0) continue; // never bounce bottom King across empties
            if (canMoveToTableau(lead, dstCol)) {
              const moving = srcCol.splice(firstFaceUp);
              dstCol.push(...moving);
              if (srcCol.length > 0) srcCol[srcCol.length - 1].faceUp = true;
              progressed = true;
              break;
            }
          }
        }
      }

      // 4. Waste -> Tableau
      if (!progressed && board.waste.length > 0) {
        const wTop = board.waste[board.waste.length - 1];
        for (const dstCol of board.columns) {
          if (canMoveToTableau(wTop, dstCol)) {
            dstCol.push({ ...board.waste.pop(), faceUp: true });
            progressed = true;
            break;
          }
        }
      }

      // 5. Stock draw / recycle
      if (!progressed) {
        if (board.stock.length > 0) {
          board.waste.push({ ...board.stock.pop(), faceUp: true });
          progressed = true;
        } else if (board.waste.length > 0 && passes < 3) {
          passes++;
          while (board.waste.length > 0) {
            board.stock.push({ ...board.waste.pop(), faceUp: false });
          }
          progressed = true;
        }
      }

      verify52(`step_${steps}`);
      if (!progressed) break;
    }

    const founded = Object.values(board.foundations).reduce((s, f) => s + f.length, 0);
    totalCardsFounded += founded;
    if (founded === 52) {
      wins++;
      ledger.credit(150, { game: 'solitaire', g });
    }
  }

  const inv = ledger.verifyInvariant();
  assert.equal(inv.ok, true, `Solitaire ledger drift: ${inv.drift}`);
  const snap = ledger.snapshot();
  report.solitario = {
    games: GAMES,
    greedyWins: wins,
    winRate: pct(wins, GAMES),
    avgFoundationCards: (totalCardsFounded / GAMES).toFixed(1),
    cardConservation: '52/52 unique always',
    rtp: pct(snap.totalReturned, snap.totalCommitted),
    drift: inv.drift
  };
}

console.log(JSON.stringify({ ok: true, gamesAudited: 12, report }, null, 2));
