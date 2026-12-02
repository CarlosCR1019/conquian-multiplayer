const SUITS = ['oros', 'copas', 'espadas', 'bastos'];
const VALUES = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];

const DIFFICULTY_CONFIG = {
  easy: {
    id: 'easy',
    label: 'Principiante',
    botName: 'Bot Novato',
    stake: 25,
    reward: 50,
    xpWin: 35,
    xpLoss: 10
  },
  medium: {
    id: 'medium',
    label: 'Intermedio',
    botName: 'Bot Táctico',
    stake: 50,
    reward: 110,
    xpWin: 70,
    xpLoss: 20
  },
  hard: {
    id: 'hard',
    label: 'Maestro',
    botName: 'Maestro Conquián',
    stake: 100,
    reward: 240,
    xpWin: 130,
    xpLoss: 35
  }
};

const getDifficultyConfig = (difficulty) => {
  return DIFFICULTY_CONFIG[difficulty] || DIFFICULTY_CONFIG.medium;
};

const shuffleCards = (cards) => {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const generateDeck = () => {
  const deck = [];
  for (const suit of SUITS) {
    for (const value of VALUES) {
      deck.push({ id: `${suit}-${value}`, suit, value });
    }
  }
  return shuffleCards(deck);
};

const getSequenceIndex = (val) => {
  if (val >= 1 && val <= 7) return val;
  if (val === 10) return 8;
  if (val === 11) return 9;
  if (val === 12) return 10;
  return -1;
};

const getValueFromSequenceIndex = (idx) => {
  if (idx >= 1 && idx <= 7) return idx;
  if (idx === 8) return 10;
  if (idx === 9) return 11;
  if (idx === 10) return 12;
  return null;
};

const getSequenceNeighbors = (val) => {
  const idx = getSequenceIndex(val);
  if (idx === -1) return [];
  const neighbors = [];
  const prev = getValueFromSequenceIndex(idx - 1);
  const next = getValueFromSequenceIndex(idx + 1);
  if (prev !== null) neighbors.push(prev);
  if (next !== null) neighbors.push(next);
  return neighbors;
};

const hasUniqueCardIds = (cards) => {
  const seen = new Set();
  for (const c of cards) {
    if (!c || !c.id || seen.has(c.id)) return false;
    seen.add(c.id);
  }
  return true;
};

const isValidTercia = (cards) => {
  if (!Array.isArray(cards) || cards.length < 3 || cards.length > 4) return false;
  if (!hasUniqueCardIds(cards)) return false;
  const targetVal = cards[0].value;
  if (!VALUES.includes(targetVal)) return false;
  const suits = new Set();
  for (const c of cards) {
    if (c.value !== targetVal || !SUITS.includes(c.suit)) return false;
    if (suits.has(c.suit)) return false;
    suits.add(c.suit);
  }
  return true;
};

const isValidCorrida = (cards) => {
  if (!Array.isArray(cards) || cards.length < 3) return false;
  if (!hasUniqueCardIds(cards)) return false;
  const targetSuit = cards[0].suit;
  if (!SUITS.includes(targetSuit)) return false;
  for (const c of cards) {
    if (c.suit !== targetSuit || getSequenceIndex(c.value) === -1) return false;
  }
  const sorted = [...cards].sort((a, b) => getSequenceIndex(a.value) - getSequenceIndex(b.value));
  for (let i = 1; i < sorted.length; i++) {
    if (getSequenceIndex(sorted[i].value) !== getSequenceIndex(sorted[i - 1].value) + 1) {
      return false;
    }
  }
  return true;
};

const isValidMeld = (cards) => {
  if (isValidTercia(cards)) {
    const suitOrder = { oros: 0, copas: 1, espadas: 2, bastos: 3 };
    const sortedCards = [...cards].sort((a, b) => suitOrder[a.suit] - suitOrder[b.suit]);
    return { valid: true, type: 'tercia', sortedCards };
  }
  if (isValidCorrida(cards)) {
    const sortedCards = [...cards].sort((a, b) => getSequenceIndex(a.value) - getSequenceIndex(b.value));
    return { valid: true, type: 'corrida', sortedCards };
  }
  return { valid: false, type: null, sortedCards: null };
};

const canExtendMeld = (meldCards, card) => {
  if (!Array.isArray(meldCards) || meldCards.length < 3 || !card) {
    return { valid: false, type: null, sortedCards: null };
  }
  if (meldCards.some(c => c.id === card.id)) {
    return { valid: false, type: null, sortedCards: null };
  }
  return isValidMeld([...meldCards, card]);
};

const findAllValidMelds = (cards, requiredCard = null) => {
  const pool = requiredCard
    ? [...cards.filter(c => c.id !== requiredCard.id), requiredCard]
    : [...cards];

  const results = [];
  const seenKeys = new Set();

  const addResult = (meldCards, type, sortedCards) => {
    if (requiredCard && !sortedCards.some(c => c.id === requiredCard.id)) return;
    const key = `${type}:${sortedCards.map(c => c.id).join(',')}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    results.push({ type, cards: sortedCards });
  };

  // Tercias (4 cards first, then 3 cards)
  const byValue = {};
  for (const c of pool) {
    if (!byValue[c.value]) byValue[c.value] = [];
    byValue[c.value].push(c);
  }
  for (const val of Object.keys(byValue)) {
    const group = byValue[val];
    if (group.length === 4) {
      const res4 = isValidMeld(group);
      if (res4.valid) addResult(group, res4.type, res4.sortedCards);
    }
    if (group.length >= 3) {
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          for (let k = j + 1; k < group.length; k++) {
            const sub = [group[i], group[j], group[k]];
            const res3 = isValidMeld(sub);
            if (res3.valid) addResult(sub, res3.type, res3.sortedCards);
          }
        }
      }
    }
  }

  // Corridas (longest contiguous runs first)
  for (const suit of SUITS) {
    const suitCards = pool
      .filter(c => c.suit === suit)
      .sort((a, b) => getSequenceIndex(a.value) - getSequenceIndex(b.value));
    if (suitCards.length < 3) continue;

    for (let start = 0; start < suitCards.length; start++) {
      const run = [suitCards[start]];
      for (let end = start + 1; end < suitCards.length; end++) {
        const prevIdx = getSequenceIndex(run[run.length - 1].value);
        const curIdx = getSequenceIndex(suitCards[end].value);
        if (curIdx === prevIdx + 1) {
          run.push(suitCards[end]);
          if (run.length >= 3) {
            const res = isValidMeld(run);
            if (res.valid) addResult(run, res.type, res.sortedCards);
          }
        } else {
          break;
        }
      }
    }
  }

  // Prioritize longer melds first, then corridas slightly ahead of tercias on ties
  results.sort((a, b) => {
    if (b.cards.length !== a.cards.length) return b.cards.length - a.cards.length;
    if (a.type === b.type) return 0;
    return a.type === 'corrida' ? -1 : 1;
  });

  return results;
};

const findExactMeldPartition = (cards) => {
  if (!Array.isArray(cards) || cards.length < 3) return null;
  if (!hasUniqueCardIds(cards)) return null;

  const solve = (remaining) => {
    if (remaining.length === 0) return [];
    if (remaining.length < 3) return null;

    const first = remaining[0];
    const candidates = findAllValidMelds(remaining, first);
    for (const meld of candidates) {
      const usedIds = new Set(meld.cards.map(c => c.id));
      const nextRemaining = remaining.filter(c => !usedIds.has(c.id));
      const rest = solve(nextRemaining);
      if (rest !== null) {
        return [meld, ...rest];
      }
    }
    return null;
  };

  return solve(cards);
};

const canDeclareConquian = (ownTableCards, handCards, topDiscard = null, targetCards = 9) => {
  const baseTable = Array.isArray(ownTableCards) ? ownTableCards : [];
  const baseHand = Array.isArray(handCards) ? handCards : [];

  if (baseTable.length + baseHand.length >= targetCards) {
    const meldsNoDiscard = findExactMeldPartition([...baseTable, ...baseHand]);
    if (meldsNoDiscard) {
      return { valid: true, useTopDiscard: false, melds: meldsNoDiscard };
    }
  }

  if (topDiscard && baseTable.length + baseHand.length + 1 >= targetCards) {
    const meldsWithDiscard = findExactMeldPartition([...baseTable, ...baseHand, topDiscard]);
    if (meldsWithDiscard) {
      return { valid: true, useTopDiscard: true, melds: meldsWithDiscard };
    }
  }

  return { valid: false, useTopDiscard: false, melds: null };
};

const CONQUIAN_VARIANTS = {
  classic9: { id: 'classic9', handSize: 8, winTarget: 9, label: 'Clásico (9)' },
  ten10: { id: 'ten10', handSize: 9, winTarget: 10, label: '10 Cartas' }
};

const getConquianVariantConfig = (variant) => {
  return CONQUIAN_VARIANTS[variant] || CONQUIAN_VARIANTS.classic9;
};

const validateTableRemeld = (ownTableCards, handCardsToUse = [], topDiscard = null) => {
  const combined = [
    ...(Array.isArray(ownTableCards) ? ownTableCards : []),
    ...(Array.isArray(handCardsToUse) ? handCardsToUse : []),
    ...(topDiscard ? [topDiscard] : [])
  ];
  const melds = findExactMeldPartition(combined);
  if (!melds) return { valid: false, melds: null };
  return { valid: true, melds };
};

const evaluateCardSynergy = (card, hand, deadCards = new Set()) => {
  const others = hand.filter(c => c.id !== card.id);
  let score = 0;

  // Same value (tercia potential)
  const sameVal = others.filter(c => c.value === card.value);
  if (sameVal.length >= 2) {
    score += 12;
  } else if (sameVal.length === 1) {
    const remainingSuits = SUITS.filter(
      s => s !== card.suit && !sameVal.some(o => o.suit === s)
    );
    const liveOuts = remainingSuits.filter(s => !deadCards.has(`${s}-${card.value}`)).length;
    score += liveOuts > 0 ? 4 + liveOuts * 1.5 : 0.5;
  }

  // Same suit sequence potential
  const idx = getSequenceIndex(card.value);
  const sameSuit = others.filter(c => c.suit === card.suit);
  const suitIndices = new Set(sameSuit.map(c => getSequenceIndex(c.value)));

  const hasMinus1 = suitIndices.has(idx - 1);
  const hasPlus1 = suitIndices.has(idx + 1);
  const hasMinus2 = suitIndices.has(idx - 2);
  const hasPlus2 = suitIndices.has(idx + 2);

  if (hasMinus1 && hasPlus1) {
    score += 12;
  } else {
    if (hasMinus1) {
      const leftOutVal = getValueFromSequenceIndex(idx - 2);
      const rightOutVal = getValueFromSequenceIndex(idx + 1);
      const leftAlive = leftOutVal !== null && !deadCards.has(`${card.suit}-${leftOutVal}`);
      const rightAlive = rightOutVal !== null && !deadCards.has(`${card.suit}-${rightOutVal}`);
      score += (leftAlive || rightAlive) ? 5.5 : 0.5;
      if (leftAlive && rightAlive) score += 1.5;
    }
    if (hasPlus1) {
      const leftOutVal = getValueFromSequenceIndex(idx - 1);
      const rightOutVal = getValueFromSequenceIndex(idx + 2);
      const leftAlive = leftOutVal !== null && !deadCards.has(`${card.suit}-${leftOutVal}`);
      const rightAlive = rightOutVal !== null && !deadCards.has(`${card.suit}-${rightOutVal}`);
      score += (leftAlive || rightAlive) ? 5.5 : 0.5;
      if (leftAlive && rightAlive) score += 1.5;
    }
  }

  // Gutshot (1-card gap)
  if (hasMinus2 && !hasMinus1) {
    const midVal = getValueFromSequenceIndex(idx - 1);
    if (midVal !== null && !deadCards.has(`${card.suit}-${midVal}`)) {
      score += 3;
    }
  }
  if (hasPlus2 && !hasPlus1) {
    const midVal = getValueFromSequenceIndex(idx + 1);
    if (midVal !== null && !deadCards.has(`${card.suit}-${midVal}`)) {
      score += 3;
    }
  }

  // Middle cards naturally connect both ways slightly better than 1 or 12
  if (idx >= 3 && idx <= 8) score += 0.3;

  return score;
};

const getDangerousCardsForOpponent = (room, botId) => {
  const dangerous = new Set();
  if (!room || !Array.isArray(room.table)) return dangerous;

  const opponentMelds = room.table.filter(g => g.ownerId !== botId);
  for (const group of opponentMelds) {
    const cards = group.cards;
    if (!cards || cards.length === 0) continue;
    for (const suit of SUITS) {
      for (const value of VALUES) {
        const candidate = { id: `${suit}-${value}`, suit, value };
        if (canExtendMeld(cards, candidate).valid) {
          dangerous.add(candidate.id);
        }
      }
    }
  }
  return dangerous;
};

const buildDeadCardSet = (room) => {
  const dead = new Set();
  if (!room) return dead;
  if (Array.isArray(room.table)) {
    for (const group of room.table) {
      for (const c of group.cards || []) dead.add(c.id);
    }
  }
  if (Array.isArray(room.discard)) {
    for (const c of room.discard) dead.add(c.id);
  }
  return dead;
};

const chooseExchangeCard = (hand, difficulty = 'medium') => {
  if (!Array.isArray(hand) || hand.length === 0) return null;
  if (difficulty === 'easy') {
    return hand[Math.floor(Math.random() * hand.length)];
  }
  // Medium & Hard: pass the weakest/least connected card
  let worstCard = hand[0];
  let worstScore = Infinity;
  for (const card of hand) {
    const score = evaluateCardSynergy(card, hand);
    if (score < worstScore) {
      worstScore = score;
      worstCard = card;
    }
  }
  return worstCard;
};

const pickCardToDiscard = (botId, room, botHand, difficulty = 'medium') => {
  if (!Array.isArray(botHand) || botHand.length === 0) return null;
  if (botHand.length === 1) return botHand[0];

  const dangerous = getDangerousCardsForOpponent(room, botId);
  const safeCards = botHand.filter(c => !dangerous.has(c.id));

  if (difficulty === 'easy') {
    const useSafe = safeCards.length > 0 && Math.random() < 0.25;
    const pool = useSafe ? safeCards : botHand;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  const deadCards = difficulty === 'hard' ? buildDeadCardSet(room) : new Set();
  const candidates = safeCards.length > 0 ? safeCards : botHand;

  let bestDiscard = candidates[0];
  let lowestScore = Infinity;

  for (const card of candidates) {
    const score = evaluateCardSynergy(card, botHand, deadCards);
    if (score < lowestScore) {
      lowestScore = score;
      bestDiscard = card;
    }
  }

  return bestDiscard;
};

const findBestExtensionForCard = (room, botId, card) => {
  if (!room || !Array.isArray(room.table) || !card) return null;
  for (let idx = 0; idx < room.table.length; idx++) {
    const group = room.table[idx];
    if (group.ownerId !== botId) continue;
    const res = canExtendMeld(group.cards, card);
    if (res.valid) {
      return { targetTableIdx: idx, meldType: res.type, sortedCards: res.sortedCards };
    }
  }
  return null;
};

const getOtherPlayerIdsClockwise = (room, actorId) => {
  const ids = Object.keys(room?.players || {});
  if (ids.length <= 1) return [];
  const startIdx = ids.indexOf(actorId);
  if (startIdx === -1) return ids.filter((id) => id !== actorId);
  const ordered = [];
  for (let offset = 1; offset < ids.length; offset += 1) {
    ordered.push(ids[(startIdx + offset) % ids.length]);
  }
  return ordered;
};

const canPlayerDrawFromDeck = (room, playerId) => {
  if (!room || room.phase !== 'playing' || room.winner) return false;
  if (room.currentTurn !== playerId || room.hasDrawn || room.mustDiscard) return false;
  if (!room.deck || room.deck.length === 0) return false;
  if (room.gameMode !== 'classic') return true;

  const q = Array.isArray(room.discardPendingQueue)
    ? room.discardPendingQueue.filter((id) => Boolean(room.players?.[id]))
    : [];
  return q.length === 0 || (q.length === 1 && q[0] === playerId && room.nextDrawerId === playerId);
};

const openDiscardOfferRound = (room, actorId) => {
  const others = getOtherPlayerIdsClockwise(room, actorId);
  const hasCard = Boolean(room.discard && room.discard.length > 0);
  room.discardOpen = hasCard;
  room.discardPendingQueue = hasCard ? others : [];
  room.nextDrawerId = others[0] || actorId;
  room.currentTurn = others[0] || actorId;
  room.hasDrawn = false;
  room.mustDiscard = false;
  room.turnNumber = (room.turnNumber || 1) + 1;
};

const consumeOpenDiscardState = (room) => {
  if (!room) return;
  room.discardOpen = false;
  room.discardPendingQueue = [];
  room.nextDrawerId = null;
};

const recycleDiscardIntoDeck = (room, maxRecycles = 1) => {
  if (
    !room ||
    (room.deck && room.deck.length > 0) ||
    (room.deckRecycles || 0) >= maxRecycles ||
    !Array.isArray(room.discard) ||
    room.discard.length === 0
  ) {
    return { recycled: false, count: 0 };
  }

  room.deck = shuffleCards(room.discard);
  room.discard = [];
  room.discardOpen = false;
  room.discardPendingQueue = [];
  room.deckRecycles = (room.deckRecycles || 0) + 1;
  room.emptyPasses = 0;

  return {
    recycled: true,
    count: room.deck.length,
    recycleNumber: room.deckRecycles
  };
};

const resolveOfferPass = (room, actorId) => {
  const remaining = (room.discardPendingQueue || []).filter(
    (id) => id !== actorId && Boolean(room.players?.[id])
  );

  if (remaining.length > 0) {
    room.discardOpen = true;
    room.discardPendingQueue = remaining;
    room.currentTurn = remaining[0];
    room.hasDrawn = false;
    room.mustDiscard = false;
    room.turnNumber = (room.turnNumber || 1) + 1;
    return { burned: false, drawGame: false, recycled: false, recycledCount: 0, nextTurn: remaining[0] };
  }

  room.discardOpen = false;
  room.discardPendingQueue = [];

  let recycledRes = { recycled: false, count: 0 };
  if (!room.deck || room.deck.length === 0) {
    recycledRes = recycleDiscardIntoDeck(room);
    if (!recycledRes.recycled) {
      room.winner = 'empate';
      room.winReason = 'Se agotó el mazo y ningún jugador pudo bajar.';
      room.aiThinking = false;
      room.nextDrawerId = null;
      return { burned: true, drawGame: true, recycled: false, recycledCount: 0, nextTurn: null };
    }
  }

  const drawerId = (room.nextDrawerId && room.players?.[room.nextDrawerId])
    ? room.nextDrawerId
    : (getOtherPlayerIdsClockwise(room, actorId)[0] || actorId);
  room.nextDrawerId = null;
  room.currentTurn = drawerId;
  room.hasDrawn = false;
  room.mustDiscard = false;
  room.turnNumber = (room.turnNumber || 1) + 1;
  return {
    burned: true,
    drawGame: false,
    recycled: recycledRes.recycled,
    recycledCount: recycledRes.count,
    nextTurn: drawerId
  };
};

const planAITurn = (room, botId) => {
  const bot = room?.players?.[botId];
  if (!bot) return null;

  const difficulty = room.difficulty || 'medium';
  const targetCards = room.winTarget || 9;
  const botHand = [...bot.hand];
  const botTableCardsList = (room.table || [])
    .filter(g => g.ownerId === botId)
    .flatMap(g => g.cards);
  const botTableCards = botTableCardsList.length;

  const topDiscard = room.discard && room.discard.length > 0 && room.discardOpen !== false
    ? room.discard[room.discard.length - 1]
    : null;

  // 0. Check immediate Conquián win (including rearranging existing melds) on medium/hard
  if (difficulty !== 'easy') {
    const conqNow = canDeclareConquian(botTableCardsList, botHand, topDiscard, targetCards);
    if (conqNow.valid) {
      return {
        usedDiscard: conqNow.useTopDiscard,
        drawnCard: null,
        meldAction: {
          type: 'conquian',
          meldType: 'conquian',
          melds: conqNow.melds,
          cards: conqNow.melds.flatMap(m => m.cards),
          sourceCard: conqNow.useTopDiscard ? topDiscard : null
        },
        discardCard: null
      };
    }
  }

  // 1. Evaluate taking top card from discard pile
  if (topDiscard) {
    const skipDiscardChance = difficulty === 'easy' ? 0.4 : 0;
    if (Math.random() >= skipDiscardChance) {
      const meldsWithDiscard = findAllValidMelds(botHand, topDiscard);
      if (meldsWithDiscard.length > 0) {
        const chosenMeld = meldsWithDiscard[0];
        const usedIds = new Set(chosenMeld.cards.map(c => c.id));
        const remainingHand = botHand.filter(c => !usedIds.has(c.id));
        const newTableTotal = botTableCards + chosenMeld.cards.length;
        const discardCard = (newTableTotal < targetCards && remainingHand.length > 0)
          ? pickCardToDiscard(botId, room, remainingHand, difficulty)
          : null;

        return {
          usedDiscard: true,
          drawnCard: null,
          meldAction: {
            type: 'new',
            meldType: chosenMeld.type,
            cards: chosenMeld.cards,
            sourceCard: topDiscard
          },
          discardCard
        };
      }

      if (difficulty !== 'easy') {
        const ext = findBestExtensionForCard(room, botId, topDiscard);
        if (ext && (botHand.length > 0 || botTableCards + 1 >= targetCards)) {
          const newTableTotal = botTableCards + 1;
          const discardCard = (newTableTotal < targetCards && botHand.length > 0)
            ? pickCardToDiscard(botId, room, botHand, difficulty)
            : null;
          return {
            usedDiscard: true,
            drawnCard: null,
            meldAction: {
              type: 'extend',
              meldType: ext.meldType,
              cards: ext.sortedCards,
              targetTableIdx: ext.targetTableIdx,
              sourceCard: topDiscard
            },
            discardCard
          };
        }
      }
    }
  }

  const pendingQueue = Array.isArray(room.discardPendingQueue)
    ? room.discardPendingQueue.filter((id) => Boolean(room.players?.[id]))
    : [];
  const canDraw = pendingQueue.length === 0 || (pendingQueue.length === 1 && pendingQueue[0] === botId && room.nextDrawerId === botId);
  if (!canDraw) {
    return {
      usedDiscard: false,
      drawnCard: null,
      meldAction: null,
      discardCard: null,
      passOfferOnly: true
    };
  }

  // 2. Otherwise draw from deck
  if (room.deck && room.deck.length > 0) {
    const drawnCard = room.deck[0];

    if (difficulty !== 'easy') {
      const conqWithDeck = canDeclareConquian(botTableCardsList, botHand, drawnCard, targetCards);
      if (conqWithDeck.valid) {
        return {
          usedDiscard: false,
          drawnCard,
          meldAction: {
            type: 'conquian',
            meldType: 'conquian',
            melds: conqWithDeck.melds,
            cards: conqWithDeck.melds.flatMap(m => m.cards),
            sourceCard: conqWithDeck.useTopDiscard ? drawnCard : null
          },
          discardCard: null
        };
      }
    }

    const meldsWithDeck = findAllValidMelds(botHand, drawnCard);

    if (meldsWithDeck.length > 0) {
      const chosenMeld = meldsWithDeck[0];
      const usedIds = new Set(chosenMeld.cards.map(c => c.id));
      const remainingHand = botHand.filter(c => !usedIds.has(c.id));
      const newTableTotal = botTableCards + chosenMeld.cards.length;
      const discardCard = (newTableTotal < targetCards && remainingHand.length > 0)
        ? pickCardToDiscard(botId, room, remainingHand, difficulty)
        : null;

      return {
        usedDiscard: false,
        drawnCard,
        meldAction: {
          type: 'new',
          meldType: chosenMeld.type,
          cards: chosenMeld.cards,
          sourceCard: drawnCard
        },
        discardCard
      };
    }

    if (difficulty !== 'easy') {
      const ext = findBestExtensionForCard(room, botId, drawnCard);
      if (ext && (botHand.length > 0 || botTableCards + 1 >= targetCards)) {
        const newTableTotal = botTableCards + 1;
        const discardCard = (newTableTotal < targetCards && botHand.length > 0)
          ? pickCardToDiscard(botId, room, botHand, difficulty)
          : null;
        return {
          usedDiscard: false,
          drawnCard,
          meldAction: {
            type: 'extend',
            meldType: ext.meldType,
            cards: ext.sortedCards,
            targetTableIdx: ext.targetTableIdx,
            sourceCard: drawnCard
          },
          discardCard
        };
      }
    }

    // Hard AI also checks if it already holds a natural meld in hand
    if (difficulty === 'hard') {
      const handMelds = findAllValidMelds(botHand, null);
      if (handMelds.length > 0) {
        const chosenMeld = handMelds[0];
        const usedIds = new Set(chosenMeld.cards.map(c => c.id));
        const remainingHand = botHand.filter(c => !usedIds.has(c.id));
        const newTableTotal = botTableCards + chosenMeld.cards.length;
        // Drawn card was not used in meld, so it is discarded to the center pile
        if (newTableTotal >= targetCards || remainingHand.length >= 0) {
          return {
            usedDiscard: false,
            drawnCard,
            meldAction: {
              type: 'new',
              meldType: chosenMeld.type,
              cards: chosenMeld.cards,
              sourceCard: null
            },
            discardCard: newTableTotal < targetCards ? drawnCard : null
          };
        }
      }
    }

    return {
      usedDiscard: false,
      drawnCard,
      meldAction: null,
      discardCard: drawnCard
    };
  }

  return {
    usedDiscard: false,
    drawnCard: null,
    meldAction: null,
    discardCard: null
  };
};

module.exports = {
  SUITS,
  VALUES,
  DIFFICULTY_CONFIG,
  CONQUIAN_VARIANTS,
  getDifficultyConfig,
  getConquianVariantConfig,
  generateDeck,
  getSequenceIndex,
  getValueFromSequenceIndex,
  getSequenceNeighbors,
  isValidTercia,
  isValidCorrida,
  isValidMeld,
  canExtendMeld,
  findAllValidMelds,
  findExactMeldPartition,
  canDeclareConquian,
  validateTableRemeld,
  evaluateCardSynergy,
  getDangerousCardsForOpponent,
  chooseExchangeCard,
  pickCardToDiscard,
  getOtherPlayerIdsClockwise,
  canPlayerDrawFromDeck,
  openDiscardOfferRound,
  consumeOpenDiscardState,
  recycleDiscardIntoDeck,
  resolveOfferPass,
  planAITurn
};
