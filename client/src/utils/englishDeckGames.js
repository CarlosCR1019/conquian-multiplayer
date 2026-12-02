export const ENGLISH_SUITS = ['spades', 'hearts', 'diamonds', 'clubs'];
export const ENGLISH_RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

export const ENGLISH_SUIT_META = {
  spades: { label: 'Picas', symbol: '♠', color: '#0f172a', red: false },
  hearts: { label: 'Corazones', symbol: '♥', color: '#b91c1c', red: true },
  diamonds: { label: 'Diamantes', symbol: '♦', color: '#b91c1c', red: true },
  clubs: { label: 'Tréboles', symbol: '♣', color: '#0f172a', red: false }
};

export const getRankLabel = (rank) => {
  if (rank === 14) return 'A';
  if (rank === 11) return 'J';
  if (rank === 12) return 'Q';
  if (rank === 13) return 'K';
  return String(rank);
};

export const getKlondikeRank = (rank) => (rank === 14 ? 1 : rank);

export const isRedSuit = (suit) => suit === 'hearts' || suit === 'diamonds';

export const createEnglishDeck = () => {
  const deck = [];
  for (const suit of ENGLISH_SUITS) {
    for (const rank of ENGLISH_RANKS) {
      deck.push({ id: `${suit}-${rank}`, suit, rank });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
};

/* ===========================
   SIETE Y MEDIO (7.5)
   =========================== */
export const getSieteYMedioCardValue = (card) => {
  if (!card) return 0;
  if (card.value >= 1 && card.value <= 7) return card.value;
  if (card.value >= 10 && card.value <= 12) return 0.5;
  return 0;
};

export const sumSieteYMedio = (hand) =>
  (hand || []).reduce((sum, card) => sum + getSieteYMedioCardValue(card), 0);

const fmtScore = (val) => (Number.isInteger(val) ? String(val) : val.toFixed(1));

export const createSpanishShoe = (numDecks = 2) => {
  const decks = Math.max(1, Number(numDecks) || 2);
  const suits = ['oros', 'copas', 'espadas', 'bastos'];
  const values = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];
  const shoe = [];
  for (let d = 0; d < decks; d++) {
    for (const suit of suits) {
      for (const value of values) {
        shoe.push({ id: `s${d}-${suit}-${value}`, suit, value });
      }
    }
  }
  for (let i = shoe.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shoe[i], shoe[j]] = [shoe[j], shoe[i]];
  }
  return shoe;
};

export const shouldSieteDealerDraw = (playerScore, dealerScore) => {
  if (playerScore > 7.5 || dealerScore >= 7.5) return false;
  if (dealerScore < playerScore) return true;
  if (dealerScore === playerScore && dealerScore < 6) return true;
  return false;
};

export const chooseSieteBotAction = (hand) => {
  const score = sumSieteYMedio(hand);
  return score < 5.5 ? 'hit' : 'stand';
};

export const calculateSieteYMedioOutcome = (playerHand, dealerHand, bet) => {
  const pScore = sumSieteYMedio(playerHand);
  const dScore = sumSieteYMedio(dealerHand);

  if (pScore > 7.5) {
    return {
      won: false,
      draw: false,
      isReal: false,
      payout: 0,
      netProfit: -bet,
      xpGain: 10,
      title: 'Te pasaste de 7.5',
      detail: `Sumaste ${fmtScore(pScore)} puntos. La Banca gana esta mano.`
    };
  }

  if (dScore > 7.5 || pScore > dScore) {
    const isReal = pScore === 7.5 && playerHand.length === 2;
    const payout = isReal ? Math.round(bet * 2.5) : bet * 2;
    const netProfit = payout - bet;
    return {
      won: true,
      draw: false,
      isReal,
      payout,
      netProfit,
      xpGain: isReal ? 45 : 25,
      title: isReal ? '¡SIETE Y MEDIO REAL!' : '¡Ganaste a la Banca!',
      detail: dScore > 7.5
        ? `La Banca se pasó con ${fmtScore(dScore)}.`
        : `${fmtScore(pScore)} vence a ${fmtScore(dScore)}.`
    };
  }

  if (pScore === dScore) {
    const dealerReal = dScore === 7.5 && dealerHand.length === 2;
    const playerReal = pScore === 7.5 && playerHand.length === 2;
    if (dealerReal && !playerReal) {
      return {
        won: false,
        draw: false,
        isReal: false,
        payout: 0,
        netProfit: -bet,
        xpGain: 10,
        title: 'Banca con 7 y Medio Real',
        detail: 'En empate contra 7 y Medio Real de la Banca, gana la Banca.'
      };
    }
    return {
      won: false,
      draw: true,
      isReal: false,
      payout: bet,
      netProfit: 0,
      xpGain: 12,
      title: 'Empate (Reembolso)',
      detail: `Ambos cerraron en ${fmtScore(pScore)}. Recuperas tu apuesta.`
    };
  }

  return {
    won: false,
    draw: false,
    isReal: false,
    payout: 0,
    netProfit: -bet,
    xpGain: 10,
    title: 'Gana la Banca',
    detail: `La Banca cerró en ${fmtScore(dScore)} frente a tu ${fmtScore(pScore)}.`
  };
};

/* ===========================
   BLACKJACK 21
   =========================== */
export const getBlackjackCardValue = (card) => {
  if (!card) return 0;
  if (card.rank === 14) return 11;
  if (card.rank >= 10) return 10;
  return card.rank;
};

export const createBlackjackShoe = (numDecks = 4) => {
  const decks = Math.max(1, Number(numDecks) || 4);
  const shoe = [];
  for (let d = 0; d < decks; d++) {
    for (const suit of ENGLISH_SUITS) {
      for (const rank of ENGLISH_RANKS) {
        shoe.push({ id: `d${d}-${suit}-${rank}`, suit, rank });
      }
    }
  }
  for (let i = shoe.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shoe[i], shoe[j]] = [shoe[j], shoe[i]];
  }
  return shoe;
};

export const canSplitBlackjackHand = (cards, totalHandsCount = 1) => {
  if (!Array.isArray(cards) || cards.length !== 2 || totalHandsCount >= 4) return false;
  return getBlackjackCardValue(cards[0]) === getBlackjackCardValue(cards[1]);
};

export const evaluateBlackjackHand = (cards) => {
  let total = 0;
  let aces = 0;
  for (const card of cards || []) {
    if (card.rank === 14) {
      total += 11;
      aces += 1;
    } else if (card.rank >= 10) {
      total += 10;
    } else {
      total += card.rank;
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  const soft = aces > 0 && total <= 21;
  const isBlackjack = (cards || []).length === 2 && total === 21;
  const isBust = total > 21;
  return { total, soft, isBlackjack, isBust };
};

export const chooseBlackjackBotAction = (handCards, dealerUpCard, { canDouble = false, canSplit = false } = {}) => {
  const ev = evaluateBlackjackHand(handCards);
  if (ev.isBust || ev.total >= 21) return 'stand';
  const dealerVal = getBlackjackCardValue(dealerUpCard) || 10;

  if (canSplit && canSplitBlackjackHand(handCards)) {
    const pairVal = getBlackjackCardValue(handCards[0]);
    if (pairVal === 11 || pairVal === 8) return 'split';
    if ((pairVal === 2 || pairVal === 3 || pairVal === 6 || pairVal === 7 || pairVal === 9) && dealerVal <= 7) {
      return 'split';
    }
  }

  if (canDouble && (handCards || []).length === 2) {
    if (ev.total === 11 || (ev.total === 10 && dealerVal <= 9) || (ev.total === 9 && dealerVal >= 3 && dealerVal <= 6)) {
      return 'double';
    }
  }

  if (ev.total <= 11) return 'hit';
  if (ev.total >= 17) return 'stand';
  if (ev.total >= 13 && dealerVal <= 6) return 'stand';
  if (ev.total === 12 && dealerVal >= 4 && dealerVal <= 6) return 'stand';
  return 'hit';
};

export const calculateBlackjackOutcome = (playerCards, dealerCards, bet, { isSplitHand = false } = {}) => {
  const p = evaluateBlackjackHand(playerCards);
  const d = evaluateBlackjackHand(dealerCards);
  const pNaturalBJ = p.isBlackjack && !isSplitHand;
  const dNaturalBJ = d.isBlackjack;

  if (p.isBust) {
    return {
      won: false,
      draw: false,
      isBlackjack: false,
      payout: 0,
      netProfit: -bet,
      xpGain: 10,
      title: 'Te pasaste de 21',
      detail: `Sumaste ${p.total}. La casa gana.`
    };
  }

  if (pNaturalBJ && !dNaturalBJ) {
    const payout = Math.round(bet * 2.5);
    return {
      won: true,
      draw: false,
      isBlackjack: true,
      payout,
      netProfit: payout - bet,
      xpGain: 45,
      title: '¡BLACKJACK NATURAL!',
      detail: '21 con tus 2 cartas iniciales (paga 3:2).'
    };
  }

  if (dNaturalBJ && !pNaturalBJ) {
    return {
      won: false,
      draw: false,
      isBlackjack: false,
      payout: 0,
      netProfit: -bet,
      xpGain: 10,
      title: 'Blackjack de la Banca',
      detail: 'La Banca conectó 21 natural.'
    };
  }

  if (d.isBust || p.total > d.total) {
    const payout = bet * 2;
    return {
      won: true,
      draw: false,
      isBlackjack: false,
      payout,
      netProfit: bet,
      xpGain: 25,
      title: '¡Ganaste en 21!',
      detail: d.isBust
        ? `La Banca se pasó con ${d.total}.`
        : `${p.total} supera a ${d.total} de la Banca.`
    };
  }

  if (p.total === d.total) {
    return {
      won: false,
      draw: true,
      isBlackjack: false,
      payout: bet,
      netProfit: 0,
      xpGain: 12,
      title: 'Empate (Push)',
      detail: `Ambos cerraron en ${p.total}. Recuperas tu apuesta.`
    };
  }

  return {
    won: false,
    draw: false,
    isBlackjack: false,
    payout: 0,
    netProfit: -bet,
    xpGain: 10,
    title: 'Gana la Banca',
    detail: `La Banca cerró en ${d.total} frente a tu ${p.total}.`
  };
};

/* ===========================
   POKER (TEXAS HOLD'EM & VIDEO POKER)
   =========================== */
export const evaluatePoker5 = (fiveCards) => {
  const ranks = fiveCards.map(c => c.rank).sort((a, b) => b - a);
  const suits = fiveCards.map(c => c.suit);
  const isFlush = suits.every(s => s === suits[0]);

  const uniqueRanks = [...new Set(ranks)];
  let isStraight = false;
  let straightHigh = 0;

  if (uniqueRanks.length === 5) {
    if (uniqueRanks[0] - uniqueRanks[4] === 4) {
      isStraight = true;
      straightHigh = uniqueRanks[0];
    } else if (
      uniqueRanks[0] === 14 &&
      uniqueRanks[1] === 5 &&
      uniqueRanks[2] === 4 &&
      uniqueRanks[3] === 3 &&
      uniqueRanks[4] === 2
    ) {
      isStraight = true;
      straightHigh = 5; // Wheel A-2-3-4-5
    }
  }

  const counts = {};
  for (const r of ranks) counts[r] = (counts[r] || 0) + 1;
  const groups = Object.entries(counts)
    .map(([rank, count]) => ({ rank: Number(rank), count }))
    .sort((a, b) => (b.count !== a.count ? b.count - a.count : b.rank - a.rank));

  if (isFlush && isStraight) {
    if (straightHigh === 14) {
      return { category: 9, name: 'Escalera Real', tiebreakers: [14] };
    }
    return { category: 8, name: 'Escalera de Color', tiebreakers: [straightHigh] };
  }

  if (groups[0].count === 4) {
    return { category: 7, name: 'Póker', tiebreakers: [groups[0].rank, groups[1].rank] };
  }

  if (groups[0].count === 3 && groups[1]?.count === 2) {
    return { category: 6, name: 'Full House', tiebreakers: [groups[0].rank, groups[1].rank] };
  }

  if (isFlush) {
    return { category: 5, name: 'Color', tiebreakers: ranks };
  }

  if (isStraight) {
    return { category: 4, name: 'Escalera', tiebreakers: [straightHigh] };
  }

  if (groups[0].count === 3) {
    return {
      category: 3,
      name: 'Tercia',
      tiebreakers: [groups[0].rank, ...groups.slice(1).map(g => g.rank)]
    };
  }

  if (groups[0].count === 2 && groups[1]?.count === 2) {
    const highPair = Math.max(groups[0].rank, groups[1].rank);
    const lowPair = Math.min(groups[0].rank, groups[1].rank);
    return { category: 2, name: 'Doble Par', tiebreakers: [highPair, lowPair, groups[2].rank] };
  }

  if (groups[0].count === 2) {
    return {
      category: 1,
      name: 'Un Par',
      tiebreakers: [groups[0].rank, ...groups.slice(1).map(g => g.rank)]
    };
  }

  return { category: 0, name: 'Carta Alta', tiebreakers: ranks };
};

export const comparePokerHands = (a, b) => {
  if (a.category !== b.category) return a.category - b.category;
  const len = Math.max(a.tiebreakers.length, b.tiebreakers.length);
  for (let i = 0; i < len; i++) {
    const diff = (a.tiebreakers[i] || 0) - (b.tiebreakers[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
};

export const evaluateBestPokerHand = (cards) => {
  if (!Array.isArray(cards) || cards.length < 5) {
    if (!Array.isArray(cards) || cards.length === 0) {
      return { category: -1, name: 'Sin cartas', tiebreakers: [] };
    }
    // Preflop / partial evaluation (2..4 cards)
    const counts = {};
    for (const c of cards) counts[c.rank] = (counts[c.rank] || 0) + 1;
    const maxPair = Math.max(...Object.values(counts));
    if (maxPair >= 2) {
      return { category: 1, name: 'Par en Mano', tiebreakers: cards.map(c => c.rank).sort((a, b) => b - a) };
    }
    return { category: 0, name: 'Carta Alta', tiebreakers: cards.map(c => c.rank).sort((a, b) => b - a) };
  }

  let best = null;
  const n = cards.length;
  for (let i = 0; i < n - 4; i++) {
    for (let j = i + 1; j < n - 3; j++) {
      for (let k = j + 1; k < n - 2; k++) {
        for (let l = k + 1; l < n - 1; l++) {
          for (let m = l + 1; m < n; m++) {
            const hand = evaluatePoker5([cards[i], cards[j], cards[k], cards[l], cards[m]]);
            if (!best || comparePokerHands(hand, best) > 0) {
              best = hand;
            }
          }
        }
      }
    }
  }
  return best;
};

export const evaluateHoldemShowdown = (activeSeats, community) => {
  const evalBySeat = {};
  let bestEval = null;
  let winnerIds = [];

  for (const seat of activeSeats || []) {
    const evalRes = evaluateBestPokerHand([...(seat.hand || []), ...(community || [])]);
    evalBySeat[seat.id] = evalRes;
    if (!bestEval) {
      bestEval = evalRes;
      winnerIds = [seat.id];
    } else {
      const cmp = comparePokerHands(evalRes, bestEval);
      if (cmp > 0) {
        bestEval = evalRes;
        winnerIds = [seat.id];
      } else if (cmp === 0) {
        winnerIds.push(seat.id);
      }
    }
  }

  return { winnerIds, evalBySeat, bestEval };
};

export const JACKS_OR_BETTER_PAYTABLE = [
  { key: 'royal', label: 'Escalera Real', multiplier: 250 },
  { key: 'straight_flush', label: 'Escalera de Color', multiplier: 50 },
  { key: 'four', label: 'Póker', multiplier: 25 },
  { key: 'full', label: 'Full House', multiplier: 9 },
  { key: 'flush', label: 'Color', multiplier: 6 },
  { key: 'straight', label: 'Escalera', multiplier: 4 },
  { key: 'three', label: 'Tercia', multiplier: 3 },
  { key: 'two_pair', label: 'Doble Par', multiplier: 2 },
  { key: 'jacks', label: 'Par de Jotas o Mejor', multiplier: 1 }
];

export const evaluateJacksOrBetter = (fiveCards) => {
  const res = evaluatePoker5(fiveCards);
  if (res.category === 9) return { key: 'royal', rankName: 'Escalera Real', multiplier: 250 };
  if (res.category === 8) return { key: 'straight_flush', rankName: 'Escalera de Color', multiplier: 50 };
  if (res.category === 7) return { key: 'four', rankName: 'Póker', multiplier: 25 };
  if (res.category === 6) return { key: 'full', rankName: 'Full House', multiplier: 9 };
  if (res.category === 5) return { key: 'flush', rankName: 'Color', multiplier: 6 };
  if (res.category === 4) return { key: 'straight', rankName: 'Escalera', multiplier: 4 };
  if (res.category === 3) return { key: 'three', rankName: 'Tercia', multiplier: 3 };
  if (res.category === 2) return { key: 'two_pair', rankName: 'Doble Par', multiplier: 2 };
  if (res.category === 1 && res.tiebreakers[0] >= 11) {
    return { key: 'jacks', rankName: 'Par de Jotas o Mejor', multiplier: 1 };
  }
  return { key: 'none', rankName: res.category === 1 ? 'Par Bajo (Sin premio)' : 'Carta Alta (Sin premio)', multiplier: 0 };
};

export const chooseVideoPokerHolds = (fiveCards) => {
  if (!Array.isArray(fiveCards) || fiveCards.length !== 5) return [];
  const res = evaluatePoker5(fiveCards);
  if (res.category >= 4 && res.category <= 9) {
    return [0, 1, 2, 3, 4];
  }

  const rankCounts = {};
  const suitCounts = {};
  fiveCards.forEach((c) => {
    rankCounts[c.rank] = (rankCounts[c.rank] || 0) + 1;
    suitCounts[c.suit] = (suitCounts[c.suit] || 0) + 1;
  });

  const hasPairOrTrips = Object.values(rankCounts).some((cnt) => cnt >= 2);
  if (hasPairOrTrips) {
    return fiveCards.reduce((acc, c, idx) => (rankCounts[c.rank] >= 2 ? [...acc, idx] : acc), []);
  }

  const fourFlushSuit = Object.keys(suitCounts).find((suit) => suitCounts[suit] === 4);
  if (fourFlushSuit) {
    return fiveCards.reduce((acc, c, idx) => (c.suit === fourFlushSuit ? [...acc, idx] : acc), []);
  }

  return fiveCards.reduce((acc, c, idx) => (c.rank >= 11 ? [...acc, idx] : acc), []);
};

export const decideHoldemAIMove = ({ aiCards, community, pot, toCall, aiStack, difficulty = 'medium' }) => {
  if (aiStack <= 0) return { action: 'check' };

  let strength = 0; // 0..100
  if (community.length === 0) {
    const [a, b] = aiCards;
    const high = Math.max(a.rank, b.rank);
    const low = Math.min(a.rank, b.rank);
    const paired = a.rank === b.rank;
    const suited = a.suit === b.suit;
    const gap = high - low;
    strength = paired
      ? 55 + high * 2.5
      : high * 2.3 + low * 1.1 + (suited ? 7 : 0) + (gap <= 2 ? 5 : 0);
  } else {
    const evalHand = evaluateBestPokerHand([...aiCards, ...community]);
    const baseByCategory = [18, 42, 62, 74, 81, 86, 92, 97, 99, 100];
    strength = baseByCategory[evalHand.category] || 18;
    if (evalHand.category === 1 && evalHand.tiebreakers[0] >= 11) strength += 10;
  }

  const bluffRoll = Math.random();
  if (difficulty === 'easy') {
    if (toCall > 0) {
      if (strength < 28 && toCall > 40 && bluffRoll < 0.7) return { action: 'fold' };
      return { action: 'call' };
    }
    if (strength > 78 && bluffRoll < 0.5 && aiStack >= 20) {
      return { action: 'raise', amount: Math.min(aiStack, 20) };
    }
    return { action: 'check' };
  }

  const effectiveStrength = difficulty === 'hard' && bluffRoll < 0.16
    ? Math.max(strength, 76)
    : strength;

  if (toCall > 0) {
    const potRatio = toCall / Math.max(1, pot + toCall);
    if (effectiveStrength < 32 && potRatio > 0.28) return { action: 'fold' };
    if (effectiveStrength < 48 && toCall > aiStack * 0.45) return { action: 'fold' };
    if (effectiveStrength >= 78 && aiStack > toCall + 20 && bluffRoll < 0.55) {
      return { action: 'raise', amount: Math.min(aiStack, toCall + Math.max(20, Math.round(pot * 0.5))) };
    }
    return { action: 'call' };
  }

  if (effectiveStrength >= 68 && aiStack >= 20) {
    const betAmt = Math.min(aiStack, Math.max(20, Math.round(pot * (difficulty === 'hard' ? 0.65 : 0.45))));
    return { action: 'raise', amount: betAmt };
  }

  return { action: 'check' };
};

/* ===========================
   SOLITARIO KLONDIKE
   =========================== */
export const dealKlondike = () => {
  const deck = createEnglishDeck();
  const columns = [];
  let cursor = 0;

  for (let col = 0; col < 7; col++) {
    const pile = [];
    for (let row = 0; row <= col; row++) {
      const card = deck[cursor++];
      pile.push({ ...card, faceUp: row === col });
    }
    columns.push(pile);
  }

  const stock = deck.slice(cursor).map(c => ({ ...c, faceUp: false }));
  return {
    columns,
    stock,
    waste: [],
    foundations: {
      spades: [],
      hearts: [],
      diamonds: [],
      clubs: []
    }
  };
};

export const cloneKlondikeBoard = (board) => ({
  columns: (board?.columns || []).map((col) => col.map((c) => ({ ...c }))),
  stock: (board?.stock || []).map((c) => ({ ...c })),
  waste: (board?.waste || []).map((c) => ({ ...c })),
  foundations: {
    spades: (board?.foundations?.spades || []).map((c) => ({ ...c })),
    hearts: (board?.foundations?.hearts || []).map((c) => ({ ...c })),
    diamonds: (board?.foundations?.diamonds || []).map((c) => ({ ...c })),
    clubs: (board?.foundations?.clubs || []).map((c) => ({ ...c }))
  }
});

export const canMoveToFoundation = (card, foundationPile) => {
  if (!card) return false;
  const kRank = getKlondikeRank(card.rank);
  if (!foundationPile || foundationPile.length === 0) {
    return kRank === 1;
  }
  const top = foundationPile[foundationPile.length - 1];
  return card.suit === top.suit && kRank === getKlondikeRank(top.rank) + 1;
};

export const canMoveToTableau = (card, targetColumn) => {
  if (!card) return false;
  const kRank = getKlondikeRank(card.rank);
  if (!targetColumn || targetColumn.length === 0) {
    return kRank === 13;
  }
  const top = targetColumn[targetColumn.length - 1];
  if (!top.faceUp) return false;
  return isRedSuit(card.suit) !== isRedSuit(top.suit) && kRank === getKlondikeRank(top.rank) - 1;
};

/* ===========================
   MAYOR O MENOR (HI-LO)
   =========================== */
export const getHiLoMultipliers = (rank) => {
  const higherCount = Math.max(0, 14 - rank);
  const lowerCount = Math.max(0, rank - 2);
  const calc = (wins) => {
    if (wins <= 0) return 0;
    const raw = 12.2 / wins;
    return Math.min(6, Math.max(1.12, Number(raw.toFixed(2))));
  };
  return {
    canHigh: higherCount > 0,
    canLow: lowerCount > 0,
    highMult: calc(higherCount),
    lowMult: calc(lowerCount)
  };
};

/* ===========================
   BRISCA (BARAJA ESPAÑOLA)
   =========================== */
export const getBriscaPoints = (card) => {
  if (!card) return 0;
  if (card.value === 1) return 11;
  if (card.value === 3) return 10;
  if (card.value === 12) return 4;
  if (card.value === 11) return 3;
  if (card.value === 10) return 2;
  return 0;
};

export const getBriscaStrength = (card) => {
  if (!card) return 0;
  const order = { 1: 10, 3: 9, 12: 8, 11: 7, 10: 6, 7: 5, 6: 4, 5: 3, 4: 2, 2: 1 };
  return order[card.value] || 0;
};

export const resolveBriscaTrick = (leadCard, followCard, trumpSuit) => {
  const points = getBriscaPoints(leadCard) + getBriscaPoints(followCard);
  if (followCard.suit === trumpSuit && leadCard.suit !== trumpSuit) {
    return { winner: 'follow', points };
  }
  if (followCard.suit === leadCard.suit) {
    return {
      winner: getBriscaStrength(followCard) > getBriscaStrength(leadCard) ? 'follow' : 'lead',
      points
    };
  }
  return { winner: 'lead', points };
};

export const chooseBriscaAIMove = (hand, leadCard, trumpSuit, difficulty = 'medium') => {
  if (!Array.isArray(hand) || hand.length === 0) return null;

  if (difficulty === 'easy') {
    return hand[Math.floor(Math.random() * hand.length)];
  }

  // Leading a trick
  if (!leadCard) {
    const scored = hand.map((c) => ({
      card: c,
      cost: getBriscaPoints(c) * 2 + (c.suit === trumpSuit ? 14 : 0) + getBriscaStrength(c) * 0.2
    }));
    scored.sort((a, b) => a.cost - b.cost);
    return scored[0].card;
  }

  // Following a trick
  const leadPoints = getBriscaPoints(leadCard);
  const winningCards = hand.filter(
    (c) => resolveBriscaTrick(leadCard, c, trumpSuit).winner === 'follow'
  );

  if (winningCards.length > 0 && (leadPoints >= 3 || (difficulty === 'hard' && leadPoints >= 2))) {
    // Win using cheapest winning card (avoid spending trumps or 1/3 unnecessarily)
    winningCards.sort((a, b) => {
      const costA = (a.suit === trumpSuit ? 25 : 0) + getBriscaPoints(a) + getBriscaStrength(a) * 0.2;
      const costB = (b.suit === trumpSuit ? 25 : 0) + getBriscaPoints(b) + getBriscaStrength(b) * 0.2;
      return costA - costB;
    });
    return winningCards[0];
  }

  // If lead card has 0 points or AI can't win, discard least valuable non-trump card
  const sortedDiscard = [...hand].sort((a, b) => {
    const valA = (a.suit === trumpSuit ? 30 : 0) + getBriscaPoints(a) * 3 + getBriscaStrength(a) * 0.2;
    const valB = (b.suit === trumpSuit ? 30 : 0) + getBriscaPoints(b) * 3 + getBriscaStrength(b) * 0.2;
    return valA - valB;
  });

  // On medium, if AI has a cheap non-trump winner for 0-point trick, it might still take it; on hard, saves trumps
  if (difficulty === 'medium' && winningCards.length > 0 && winningCards[0].suit !== trumpSuit && getBriscaPoints(winningCards[0]) === 0) {
    return winningCards[0];
  }

  return sortedDiscard[0];
};

export const createBriscaDeckForPlayers = (playerCount = 2) => {
  const suits = ['oros', 'copas', 'espadas', 'bastos'];
  const values = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];
  const deck = [];
  for (const suit of suits) {
    for (const value of values) {
      if (playerCount === 3 && suit === 'oros' && value === 2) continue;
      deck.push({ id: `${suit}-${value}`, suit, value });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
};

export const resolveBriscaTrickMulti = (playedEntries, trumpSuit) => {
  if (!Array.isArray(playedEntries) || playedEntries.length === 0) {
    return { winnerId: null, points: 0 };
  }
  let best = playedEntries[0];
  let points = getBriscaPoints(best.card);

  for (let i = 1; i < playedEntries.length; i++) {
    const entry = playedEntries[i];
    points += getBriscaPoints(entry.card);
    if (resolveBriscaTrick(best.card, entry.card, trumpSuit).winner === 'follow') {
      best = entry;
    }
  }

  return { winnerId: best.actorId, points };
};

export const chooseBriscaAIMoveMulti = (hand, playedEntries, trumpSuit, difficulty = 'medium') => {
  if (!Array.isArray(hand) || hand.length === 0) return null;
  if (!Array.isArray(playedEntries) || playedEntries.length === 0) {
    return chooseBriscaAIMove(hand, null, trumpSuit, difficulty);
  }

  if (difficulty === 'easy') {
    return hand[Math.floor(Math.random() * hand.length)];
  }

  let best = playedEntries[0];
  let trickPoints = getBriscaPoints(best.card);
  for (let i = 1; i < playedEntries.length; i++) {
    const entry = playedEntries[i];
    trickPoints += getBriscaPoints(entry.card);
    if (resolveBriscaTrick(best.card, entry.card, trumpSuit).winner === 'follow') {
      best = entry;
    }
  }

  const winningCards = hand.filter(
    (c) => resolveBriscaTrick(best.card, c, trumpSuit).winner === 'follow'
  );
  const threshold = difficulty === 'hard' ? 2 : 3;

  if (winningCards.length > 0 && trickPoints >= threshold) {
    winningCards.sort((a, b) => {
      const costA = (a.suit === trumpSuit ? 25 : 0) + getBriscaPoints(a) + getBriscaStrength(a) * 0.2;
      const costB = (b.suit === trumpSuit ? 25 : 0) + getBriscaPoints(b) + getBriscaStrength(b) * 0.2;
      return costA - costB;
    });
    return winningCards[0];
  }

  const sortedDiscard = [...hand].sort((a, b) => {
    const valA = (a.suit === trumpSuit ? 30 : 0) + getBriscaPoints(a) * 3 + getBriscaStrength(a) * 0.2;
    const valB = (b.suit === trumpSuit ? 30 : 0) + getBriscaPoints(b) * 3 + getBriscaStrength(b) * 0.2;
    return valA - valB;
  });

  if (difficulty === 'medium' && winningCards.length > 0 && winningCards[0].suit !== trumpSuit && getBriscaPoints(winningCards[0]) === 0) {
    return winningCards[0];
  }

  return sortedDiscard[0];
};

export const findAvailableBriscaCantos = (hand, trumpSuit, declaredSuits = []) => {
  if (!Array.isArray(hand) || hand.length < 2) return [];
  const declaredSet = new Set(declaredSuits || []);
  const cantos = [];
  for (const suit of ['oros', 'copas', 'espadas', 'bastos']) {
    if (declaredSet.has(suit)) continue;
    const hasHorse = hand.some((c) => c.suit === suit && c.value === 11);
    const hasKing = hand.some((c) => c.suit === suit && c.value === 12);
    if (hasHorse && hasKing) {
      const points = suit === trumpSuit ? 40 : 20;
      cantos.push({
        suit,
        points,
        label: points === 40 ? `Las 40 (${suit})` : `Las 20 (${suit})`
      });
    }
  }
  return cantos;
};

export const TABLE_BOT_ROSTER = ['Bot Sofía', 'Bot Mateo', 'Bot Luna', 'Bot Diego', 'Bot Valeria'];

export const buildNextSeat = (existingSeats = [], { isBot = false } = {}) => {
  const botCount = existingSeats.filter((s) => s.isBot).length;
  const humanCount = existingSeats.filter((s) => !s.isBot).length;
  const uid = `${isBot ? 'bot' : 'human'}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  if (isBot) {
    const name = TABLE_BOT_ROSTER[botCount] || `Bot #${botCount + 1}`;
    return { id: uid, name, isBot: true };
  }
  return { id: uid, name: `Jugador ${humanCount + 1}`, isBot: false };
};
