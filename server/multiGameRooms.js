const BRISCA_SUITS = ['oros', 'copas', 'espadas', 'bastos'];
const {
  pruneDisconnectedHumans,
  initRoomSeries,
  recordSeriesRoundResult
} = require('./roomSessionHelpers');

// Shared hooks so index.js can nudge or auto-play a party engine after a seat change or timeout.
const partyResumeHooks = { resume: null, autoPlay: null };
const resumePartyRoom = (roomId) => {
  if (typeof partyResumeHooks.resume === 'function') partyResumeHooks.resume(roomId);
};
const autoPlayPartyTimeout = (roomId) => {
  if (typeof partyResumeHooks.autoPlay === 'function') return partyResumeHooks.autoPlay(roomId);
  return false;
};
const BRISCA_VALUES = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];
const ENGLISH_SUITS = ['spades', 'hearts', 'diamonds', 'clubs'];
const ENGLISH_RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

const LOTERIA_WIN_MODES = [
  { id: 'linea', label: 'Línea (Fila / Col / Diag)', stake: 20, reward: 70, xp: 50 },
  { id: 'cuatro_esquinas', label: '4 Esquinas', stake: 25, reward: 85, xp: 60 },
  { id: 'centro', label: '4 del Centro', stake: 25, reward: 85, xp: 60 },
  { id: 'llena', label: 'Tabla Llena (16)', stake: 40, reward: 160, xp: 110 }
];

const LOTERIA_LINEA_PATTERNS = [
  [0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11], [12, 13, 14, 15],
  [0, 4, 8, 12], [1, 5, 9, 13], [2, 6, 10, 14], [3, 7, 11, 15],
  [0, 5, 10, 15], [3, 6, 9, 12]
];

const PARTY_LIMITS = {
  brisca: { min: 2, max: 4 },
  domino: { min: 2, max: 4 },
  poker: { min: 2, max: 6 },
  loteria: { min: 2, max: 8 }
};

const EXTRA_BOT_NAMES = [
  'Bot Sofía', 'Bot Mateo', 'Bot Luna', 'Bot Diego',
  'Bot Valeria', 'Bot Emiliano', 'Bot Frida'
];

const shuffle = (arr) => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

/* ===========================
   BRISCA ENGINE
   =========================== */
const createBriscaDeckForPlayers = (playerCount = 2) => {
  const deck = [];
  for (const suit of BRISCA_SUITS) {
    for (const value of BRISCA_VALUES) {
      if (playerCount === 3 && suit === 'oros' && value === 2) continue;
      deck.push({ id: `${suit}-${value}`, suit, value });
    }
  }
  return shuffle(deck);
};

const getBriscaPoints = (card) => {
  if (!card) return 0;
  if (card.value === 1) return 11;
  if (card.value === 3) return 10;
  if (card.value === 12) return 4;
  if (card.value === 11) return 3;
  if (card.value === 10) return 2;
  return 0;
};

const getBriscaStrength = (card) => {
  if (!card) return 0;
  const order = { 1: 10, 3: 9, 12: 8, 11: 7, 10: 6, 7: 5, 6: 4, 5: 3, 4: 2, 2: 1 };
  return order[card.value] || 0;
};

const resolveBriscaPair = (leadCard, followCard, trumpSuit) => {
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

const resolveBriscaTrickMulti = (playedEntries, trumpSuit) => {
  if (!Array.isArray(playedEntries) || playedEntries.length === 0) {
    return { winnerId: null, points: 0 };
  }
  let best = playedEntries[0];
  let points = getBriscaPoints(best.card);

  for (let i = 1; i < playedEntries.length; i++) {
    const entry = playedEntries[i];
    points += getBriscaPoints(entry.card);
    if (resolveBriscaPair(best.card, entry.card, trumpSuit).winner === 'follow') {
      best = entry;
    }
  }
  return { winnerId: best.actorId, points };
};

const chooseBriscaAIMoveMulti = (hand, playedEntries, trumpSuit, difficulty = 'medium') => {
  if (!Array.isArray(hand) || hand.length === 0) return null;
  if (difficulty === 'easy') {
    return hand[Math.floor(Math.random() * hand.length)];
  }
  if (!Array.isArray(playedEntries) || playedEntries.length === 0) {
    const scored = hand.map((c) => ({
      card: c,
      cost: getBriscaPoints(c) * 2 + (c.suit === trumpSuit ? 14 : 0) + getBriscaStrength(c) * 0.2
    }));
    scored.sort((a, b) => a.cost - b.cost);
    return scored[0].card;
  }

  let best = playedEntries[0];
  let trickPoints = getBriscaPoints(best.card);
  for (let i = 1; i < playedEntries.length; i++) {
    const entry = playedEntries[i];
    trickPoints += getBriscaPoints(entry.card);
    if (resolveBriscaPair(best.card, entry.card, trumpSuit).winner === 'follow') {
      best = entry;
    }
  }

  const winningCards = hand.filter((c) => resolveBriscaPair(best.card, c, trumpSuit).winner === 'follow');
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

const findAvailableBriscaCantos = (hand, trumpSuit, declaredSuits = []) => {
  if (!Array.isArray(hand) || hand.length < 2) return [];
  const declaredSet = new Set(declaredSuits || []);
  const cantos = [];
  for (const suit of BRISCA_SUITS) {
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

/* ===========================
   DOMINÓ MEXICANO ENGINE
   =========================== */
const createDominoSet = () => {
  const tiles = [];
  for (let a = 0; a <= 6; a++) {
    for (let b = a; b <= 6; b++) {
      tiles.push({ id: `${a}-${b}`, left: a, right: b });
    }
  }
  return shuffle(tiles);
};

const dealDominoGame = (playerCount = 4) => {
  const count = Math.max(2, Math.min(4, Number(playerCount) || 4));
  const set = createDominoSet();
  const hands = Array.from({ length: count }, () => set.splice(0, 7));
  return { hands, boneyard: set };
};

const findDominoStarter = (hands) => {
  if (!Array.isArray(hands) || hands.length === 0) return { starterIdx: 0, tileId: null };
  for (let d = 6; d >= 0; d--) {
    for (let sIdx = 0; sIdx < hands.length; sIdx++) {
      const dbl = hands[sIdx].find(t => t.left === d && t.right === d);
      if (dbl) return { starterIdx: sIdx, tileId: dbl.id };
    }
  }
  let bestSeat = 0;
  let bestTile = null;
  let bestScore = -1;
  for (let sIdx = 0; sIdx < hands.length; sIdx++) {
    for (const t of hands[sIdx]) {
      const score = t.left + t.right;
      if (score > bestScore) {
        bestScore = score;
        bestSeat = sIdx;
        bestTile = t;
      }
    }
  }
  return { starterIdx: bestSeat, tileId: bestTile ? bestTile.id : null };
};

const getChainEnds = (chain) => {
  if (!Array.isArray(chain) || chain.length === 0) {
    return { leftEnd: null, rightEnd: null };
  }
  return {
    leftEnd: chain[0].left,
    rightEnd: chain[chain.length - 1].right
  };
};

const getPlayableDominoSides = (tile, chain) => {
  if (!tile) return [];
  if (!Array.isArray(chain) || chain.length === 0) return ['left'];
  const { leftEnd, rightEnd } = getChainEnds(chain);
  const sides = [];
  if (tile.left === leftEnd || tile.right === leftEnd) sides.push('left');
  if (tile.left === rightEnd || tile.right === rightEnd) sides.push('right');
  return sides;
};

const placeDominoTile = (chain, tile, side = 'right') => {
  if (!tile) return { nextChain: chain, placedTile: null };
  if (!Array.isArray(chain) || chain.length === 0) {
    const placedTile = { ...tile, isDouble: tile.left === tile.right };
    return { nextChain: [placedTile], placedTile };
  }
  const { leftEnd, rightEnd } = getChainEnds(chain);
  if (side === 'left') {
    const needsFlip = tile.right !== leftEnd;
    const placedTile = {
      ...tile,
      left: needsFlip ? tile.right : tile.left,
      right: needsFlip ? tile.left : tile.right,
      isDouble: tile.left === tile.right
    };
    return { nextChain: [placedTile, ...chain], placedTile };
  }
  const needsFlip = tile.left !== rightEnd;
  const placedTile = {
    ...tile,
    left: needsFlip ? tile.right : tile.left,
    right: needsFlip ? tile.left : tile.right,
    isDouble: tile.left === tile.right
  };
  return { nextChain: [...chain, placedTile], placedTile };
};

const sumDominoPips = (hand) => {
  if (!Array.isArray(hand)) return 0;
  return hand.reduce((sum, t) => sum + t.left + t.right, 0);
};

const resolveBlockedDomino = (seats) => {
  if (!Array.isArray(seats) || seats.length === 0) return { winnerId: 'empate', totals: [] };
  const totals = seats.map((s) => ({
    id: s.id,
    name: s.name,
    pips: sumDominoPips(s.hand),
    count: (s.hand || []).length
  }));
  totals.sort((a, b) => (a.pips !== b.pips ? a.pips - b.pips : a.count - b.count));
  const best = totals[0];
  const tied = totals.filter(t => t.pips === best.pips);
  return {
    winnerId: tied.length === 1 ? best.id : 'empate',
    totals
  };
};

const chooseDominoAIMove = (hand, chain, difficulty = 'medium') => {
  if (!Array.isArray(hand) || hand.length === 0) return null;
  const legalMoves = [];
  for (const tile of hand) {
    for (const side of getPlayableDominoSides(tile, chain)) {
      legalMoves.push({ tile, side });
    }
  }
  if (legalMoves.length === 0) return null;
  if (difficulty === 'easy') {
    return legalMoves[Math.floor(Math.random() * legalMoves.length)];
  }
  if (difficulty === 'medium') {
    legalMoves.sort((a, b) => (b.tile.left + b.tile.right) - (a.tile.left + a.tile.right));
    return legalMoves[0];
  }

  let bestMove = legalMoves[0];
  let bestScore = -Infinity;
  for (const move of legalMoves) {
    const { tile, side } = move;
    const isDouble = tile.left === tile.right;
    const pipWeight = (tile.left + tile.right) * 2.1 + (isDouble ? 5 : 0);
    const { nextChain } = placeDominoTile(chain, tile, side);
    const { leftEnd, rightEnd } = getChainEnds(nextChain);
    const remaining = hand.filter(t => t.id !== tile.id);
    const matchCount = remaining.filter(
      t => t.left === leftEnd || t.right === leftEnd || t.left === rightEnd || t.right === rightEnd
    ).length;
    const score = pipWeight + matchCount * 3.5;
    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }
  return bestMove;
};

/* ===========================
   LOTERÍA ENGINE
   =========================== */
const createShuffledLoteriaDeckIds = () => {
  const ids = Array.from({ length: 54 }, (_, i) => i + 1);
  return shuffle(ids);
};

const generateLoteriaTablaIds = () => createShuffledLoteriaDeckIds().slice(0, 16);

const checkLoteriaWin = (markedIndices, mode = 'linea') => {
  const marked = markedIndices instanceof Set ? markedIndices : new Set(markedIndices || []);
  if (mode === 'cuatro_esquinas') return [0, 3, 12, 15].every(i => marked.has(i));
  if (mode === 'centro') return [5, 6, 9, 10].every(i => marked.has(i));
  if (mode === 'llena') return marked.size >= 16;
  return LOTERIA_LINEA_PATTERNS.some(p => p.every(i => marked.has(i)));
};

/* ===========================
   TEXAS HOLD'EM POKER ENGINE
   =========================== */
const createEnglishDeck = () => {
  const deck = [];
  for (const suit of ENGLISH_SUITS) {
    for (const rank of ENGLISH_RANKS) {
      deck.push({ id: `${suit}-${rank}`, suit, rank });
    }
  }
  return shuffle(deck);
};

const evaluatePoker5 = (cards) => {
  const ranks = cards.map(c => c.rank).sort((a, b) => b - a);
  const suits = cards.map(c => c.suit);
  const isFlush = suits.every(s => s === suits[0]);
  const uniqueRanks = [...new Set(ranks)];
  let isStraight = false;
  let straightHigh = 0;

  if (uniqueRanks.length === 5) {
    if (uniqueRanks[0] - uniqueRanks[4] === 4) {
      isStraight = true;
      straightHigh = uniqueRanks[0];
    } else if (
      uniqueRanks[0] === 14 && uniqueRanks[1] === 5 &&
      uniqueRanks[2] === 4 && uniqueRanks[3] === 3 && uniqueRanks[4] === 2
    ) {
      isStraight = true;
      straightHigh = 5;
    }
  }

  const counts = {};
  for (const r of ranks) counts[r] = (counts[r] || 0) + 1;
  const groups = Object.entries(counts)
    .map(([rank, count]) => ({ rank: Number(rank), count }))
    .sort((a, b) => (b.count !== a.count ? b.count - a.count : b.rank - a.rank));

  if (isFlush && isStraight) {
    if (straightHigh === 14) return { category: 9, name: 'Escalera Real', tiebreakers: [14] };
    return { category: 8, name: 'Escalera de Color', tiebreakers: [straightHigh] };
  }
  if (groups[0].count === 4) return { category: 7, name: 'Póker', tiebreakers: [groups[0].rank, groups[1].rank] };
  if (groups[0].count === 3 && groups[1] && groups[1].count === 2) {
    return { category: 6, name: 'Full House', tiebreakers: [groups[0].rank, groups[1].rank] };
  }
  if (isFlush) return { category: 5, name: 'Color', tiebreakers: ranks };
  if (isStraight) return { category: 4, name: 'Escalera', tiebreakers: [straightHigh] };
  if (groups[0].count === 3) {
    return { category: 3, name: 'Tercia', tiebreakers: [groups[0].rank, ...groups.slice(1).map(g => g.rank)] };
  }
  if (groups[0].count === 2 && groups[1] && groups[1].count === 2) {
    const hi = Math.max(groups[0].rank, groups[1].rank);
    const lo = Math.min(groups[0].rank, groups[1].rank);
    return { category: 2, name: 'Doble Par', tiebreakers: [hi, lo, groups[2].rank] };
  }
  if (groups[0].count === 2) {
    return { category: 1, name: 'Un Par', tiebreakers: [groups[0].rank, ...groups.slice(1).map(g => g.rank)] };
  }
  return { category: 0, name: 'Carta Alta', tiebreakers: ranks };
};

const comparePokerHands = (a, b) => {
  if (a.category !== b.category) return a.category - b.category;
  const len = Math.max(a.tiebreakers.length, b.tiebreakers.length);
  for (let i = 0; i < len; i++) {
    const diff = (a.tiebreakers[i] || 0) - (b.tiebreakers[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
};

const evaluateBestPokerHand = (cards) => {
  if (!Array.isArray(cards) || cards.length < 5) {
    if (!Array.isArray(cards) || cards.length === 0) {
      return { category: -1, name: 'Sin cartas', tiebreakers: [] };
    }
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
            if (!best || comparePokerHands(hand, best) > 0) best = hand;
          }
        }
      }
    }
  }
  return best;
};

const evaluateHoldemShowdown = (activeSeats, community) => {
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

const decideHoldemAIMove = ({ aiCards, community, pot, toCall, aiStack, difficulty = 'medium' }) => {
  if (aiStack <= 0) return { action: 'check' };
  let strength = 0;
  if (!community || community.length === 0) {
    const [a, b] = aiCards;
    const high = Math.max(a.rank, b.rank);
    const low = Math.min(a.rank, b.rank);
    strength = a.rank === b.rank
      ? 55 + high * 2.5
      : high * 2.3 + low * 1.1 + (a.suit === b.suit ? 7 : 0) + (high - low <= 2 ? 5 : 0);
  } else {
    const evalHand = evaluateBestPokerHand([...aiCards, ...community]);
    const baseByCat = [18, 42, 62, 74, 81, 86, 92, 97, 99, 100];
    strength = baseByCat[evalHand.category] || 18;
    if (evalHand.category === 1 && evalHand.tiebreakers[0] >= 11) strength += 10;
  }

  const bluffRoll = Math.random();
  if (difficulty === 'easy') {
    if (toCall > 0) {
      if (strength < 28 && toCall > 40 && bluffRoll < 0.7) return { action: 'fold' };
      return { action: 'call' };
    }
    if (strength > 78 && bluffRoll < 0.5 && aiStack >= 20) return { action: 'raise', amount: Math.min(aiStack, 20) };
    return { action: 'check' };
  }

  const eff = difficulty === 'hard' && bluffRoll < 0.16 ? Math.max(strength, 76) : strength;
  if (toCall > 0) {
    const potRatio = toCall / Math.max(1, pot + toCall);
    if (eff < 32 && potRatio > 0.28) return { action: 'fold' };
    if (eff < 48 && toCall > aiStack * 0.45) return { action: 'fold' };
    if (eff >= 78 && aiStack > toCall + 20 && bluffRoll < 0.55) {
      return { action: 'raise', amount: Math.min(aiStack, toCall + Math.max(20, Math.round(pot * 0.5))) };
    }
    return { action: 'call' };
  }
  if (eff >= 68 && aiStack >= 20) {
    return { action: 'raise', amount: Math.min(aiStack, Math.max(20, Math.round(pot * (difficulty === 'hard' ? 0.65 : 0.45)))) };
  }
  return { action: 'check' };
};

/* ===========================
   SHARED PARTY HELPERS
   =========================== */
const cleanupPartyRoomTimers = (room) => {
  if (!room) return;
  if (room.callerInterval) {
    clearInterval(room.callerInterval);
    room.callerInterval = null;
  }
  if (room.botTimer) {
    clearTimeout(room.botTimer);
    room.botTimer = null;
  }
  if (room.turnTimer) {
    clearTimeout(room.turnTimer);
    room.turnTimer = null;
  }
  room.trickResolving = false;
};

const advancePartySeriesOnRestart = (room) => {
  if (!room) return;
  if (!room.series) {
    room.series = initRoomSeries('single', room.gameType);
    return;
  }
  if (room.winner && room.winner !== 'empate') {
    if (room.series.seriesWinnerId) {
      room.series = initRoomSeries(room.series.mode, room.gameType);
    } else if (room.series.mode !== 'single') {
      room.series.roundNumber = (room.series.roundNumber || 1) + 1;
      room.series.lastRecordedGameId = null;
    }
  }
};

const finalizePartySeriesIfNeeded = (room) => {
  if (!room || !room.winner || room.winner === 'empate') return;
  const res = recordSeriesRoundResult(room);
  if (res.recorded && room.series?.mode !== 'single' && res.seriesWinnerId === room.winner) {
    const mult = room.series.bonusMultiplier || 1.75;
    if (!room.seriesBonusApplied) {
      room.reward = Math.round((room.reward || 100) * mult);
      room.seriesBonusApplied = true;
    }
    const champName = room.players?.[room.winner]?.name || 'Campeón';
    room.winReason = `${room.winReason} 🏆 ¡${champName} gana la serie!`;
  }
};

const migratePartyPlayerId = (room, oldId, newId) => {
  if (!room || oldId === newId) return;
  if (room.hostId === oldId) room.hostId = newId;
  if (room.dealerId === oldId) room.dealerId = newId;
  if (Array.isArray(room.trickPlays)) {
    room.trickPlays = room.trickPlays.map(p => (p.actorId === oldId ? { ...p, actorId: newId } : p));
  }
  if (Array.isArray(room.actedIds)) {
    room.actedIds = room.actedIds.map(id => (id === oldId ? newId : id));
  }
  if (room.handResult && Array.isArray(room.handResult.winnerIds)) {
    room.handResult.winnerIds = room.handResult.winnerIds.map(id => (id === oldId ? newId : id));
  }
};

const listOpenRooms = (rooms, gameType = null) => {
  const list = [];
  for (const room of Object.values(rooms || {})) {
    if (!room || !room.isPublic || room.phase !== 'lobby' || room.winner) continue;
    if (gameType && room.gameType !== gameType) continue;
    const playerCount = Object.keys(room.players || {}).length;
    const maxPlayers = room.maxPlayers || 2;
    if (playerCount >= maxPlayers) continue;
    const hasConnectedHuman = Object.values(room.players || {}).some((p) => !p.isBot && !p.disconnected);
    if (!hasConnectedHuman) continue;
    const hostPlayer = room.players[room.hostId] || Object.values(room.players)[0];
    list.push({
      id: room.id,
      gameType: room.gameType,
      hostName: hostPlayer ? hostPlayer.name : 'Anfitrión',
      playerCount,
      maxPlayers,
      difficulty: room.difficulty || 'medium',
      hasBots: Boolean(room.hasBots),
      winMode: room.winMode || null
    });
  }
  return list;
};

const sanitizePartyRoom = (room, viewerId) => {
  const sanitizedPlayers = {};
  const isFinished = Boolean(room.winner);
  const isSpectator = Boolean(!room.players?.[viewerId] && room.spectators?.[viewerId]);
  const pokerShowdownReveal = room.gameType === 'poker' && room.phase === 'showdown' && Boolean(room.handResult?.evalRevealed);

  for (const [pid, p] of Object.entries(room.players || {})) {
    const isSelf = !isSpectator && pid === viewerId;
    const base = {
      id: p.id,
      name: p.name,
      isBot: Boolean(p.isBot),
      disconnected: Boolean(p.disconnected)
    };

    if (room.gameType === 'brisca') {
      base.points = p.points || 0;
      base.handCount = (p.hand || []).length;
      base.hand = (isSelf || isFinished)
        ? (p.hand || [])
        : (p.hand || []).map((_, idx) => ({ id: `hidden-${pid}-${idx}`, hidden: true }));
    } else if (room.gameType === 'domino') {
      base.tileCount = (p.hand || []).length;
      base.hand = (isSelf || isFinished)
        ? (p.hand || [])
        : (p.hand || []).map((_, idx) => ({ id: `dom-hidden-${pid}-${idx}`, hidden: true }));
    } else if (room.gameType === 'loteria') {
      base.markedCount = (p.markedIndices || []).length;
      base.markedIndices = isSelf || isFinished ? (p.markedIndices || []) : [];
      base.tablaIds = isSelf || isFinished ? (p.tablaIds || []) : [];
    } else if (room.gameType === 'poker') {
      base.stack = p.stack ?? 500;
      base.bet = p.bet || 0;
      base.folded = Boolean(p.folded);
      base.allIn = Boolean(p.allIn);
      base.eliminated = Boolean(p.eliminated);
      base.lastAction = p.lastAction || '';
      const revealCards = isSelf || isFinished || (pokerShowdownReveal && !p.folded && !p.eliminated);
      base.hand = revealCards
        ? (p.hand || [])
        : (p.hand || []).map((_, idx) => ({ id: `pkr-hidden-${pid}-${idx}`, hidden: true }));
    }

    sanitizedPlayers[pid] = base;
  }

  const basePayload = {
    id: room.id,
    viewerId: isSpectator ? null : viewerId,
    isSpectator,
    spectatorCount: Object.keys(room.spectators || {}).length,
    gameType: room.gameType,
    hostId: room.hostId,
    isPublic: Boolean(room.isPublic),
    isBotMatch: Boolean(room.isBotMatch),
    hasBots: Boolean(room.hasBots),
    botCount: Object.values(room.players || {}).filter(p => p.isBot).length,
    maxPlayers: room.maxPlayers || 2,
    difficulty: room.difficulty || 'medium',
    phase: room.phase,
    stake: room.stake || 50,
    reward: room.reward || 100,
    xpWin: room.xpWin || 80,
    xpLoss: room.xpLoss || 20,
    players: sanitizedPlayers,
    currentTurn: room.currentTurn || null,
    turnTimerSec: room.turnTimerSec || 0,
    turnDeadline: room.turnDeadline || null,
    series: room.series || null,
    actionLog: Array.isArray(room.actionLog) ? room.actionLog : [],
    aiThinking: Boolean(room.aiThinking),
    winner: room.winner || null,
    winReason: room.winReason || null,
    lastAction: room.lastAction || null,
    gameId: room.gameId || null
  };

  if (room.gameType === 'brisca') {
    basePayload.deckCount = (room.deck || []).length;
    basePayload.trumpCard = room.trumpCard || null;
    basePayload.trumpSuit = room.trumpSuit || 'oros';
    basePayload.trickPlays = room.trickPlays || [];
    basePayload.declaredCantos = room.declaredCantos || [];
    const viewerPlayer = !isSpectator ? room.players?.[viewerId] : null;
    basePayload.availableCantos = (viewerPlayer && room.phase === 'playing' && !room.winner)
      ? findAvailableBriscaCantos(
        viewerPlayer.hand,
        room.trumpSuit,
        (room.declaredCantos || []).map(c => c.suit)
      )
      : [];
  } else if (room.gameType === 'domino') {
    basePayload.chain = room.chain || [];
    basePayload.boneyardCount = (room.boneyard || []).length;
    basePayload.passStreak = room.passStreak || 0;
    basePayload.blockedTotals = room.blockedTotals || null;
  } else if (room.gameType === 'loteria') {
    basePayload.winMode = room.winMode || 'linea';
    basePayload.speedMs = room.speedMs || 4600;
    basePayload.sharedPot = Boolean(room.sharedPot);
    basePayload.pot = room.pot || null;
    basePayload.calledIds = room.calledIds || [];
    basePayload.currentCardId = room.calledIds && room.calledIds.length > 0
      ? room.calledIds[room.calledIds.length - 1]
      : null;
    basePayload.deckCount = (room.loteriaDeckIds || []).length;
  } else if (room.gameType === 'poker') {
    basePayload.street = room.street || 'preflop';
    basePayload.community = room.community || [];
    basePayload.pot = room.pot || 0;
    basePayload.currentBet = room.currentBet || 0;
    basePayload.dealerId = room.dealerId || null;
    basePayload.handResult = room.handResult || null;
  }

  return basePayload;
};

/* ===========================
   MULTI-GAME SOCKET HANDLERS
   =========================== */
const findNextPid = (pids, fromId, pred) => {
  const n = pids.length;
  if (n === 0) return null;
  const start = Math.max(0, pids.indexOf(fromId));
  for (let offset = 1; offset <= n; offset++) {
    const pid = pids[(start + offset) % n];
    if (pred(pid)) return pid;
  }
  return null;
};

const registerMultiGameHandlers = ({
  io,
  socket,
  rooms,
  emitRoomState,
  broadcastRoomsList,
  logEvent,
  getDifficultyConfig,
  getBotName
}) => {
  const stepBriscaServerTurn = (roomId) => {
    const room = rooms[roomId];
    if (!room || room.gameType !== 'brisca' || room.winner || room.phase !== 'playing') return;
    if (room.trickResolving) return;

    // Self-heal after seat changes (leave / timeout): drop plays from seats that no longer exist
    // and make sure the turn points to a seated player that has not played in this trick yet.
    const seatedIds = Object.keys(room.players);
    room.trickPlays = (room.trickPlays || []).filter((play) => Boolean(room.players[play.actorId]));
    const playedIds = new Set(room.trickPlays.map((play) => play.actorId));
    if (room.trickPlays.length < seatedIds.length && (!room.players[room.currentTurn] || playedIds.has(room.currentTurn))) {
      const lastActor = room.trickPlays.length > 0 ? room.trickPlays[room.trickPlays.length - 1].actorId : null;
      room.currentTurn = lastActor
        ? findNextPid(seatedIds, lastActor, (pid) => !playedIds.has(pid))
        : (room.players[room.currentTurn] ? room.currentTurn : seatedIds[0] || null);
      room.aiThinking = false;
      emitRoomState(roomId);
    }

    const pIds = seatedIds;
    if ((room.trickPlays || []).length >= pIds.length && pIds.length > 0) {
      room.currentTurn = null;
      room.aiThinking = false;
      room.trickResolving = true;
      const resolved = resolveBriscaTrickMulti(room.trickPlays, room.trumpSuit);
      const winnerPlayer = room.players[resolved.winnerId];
      if (winnerPlayer) winnerPlayer.points = (winnerPlayer.points || 0) + resolved.points;
      room.lastAction = {
        id: Date.now(),
        type: 'meld',
        actorId: resolved.winnerId,
        text: `${winnerPlayer ? winnerPlayer.name : 'Ganador'} se lleva la baza (+${resolved.points} pts)`
      };
      emitRoomState(roomId);

      cleanupPartyRoomTimers(room);
      room.botTimer = setTimeout(() => {
        const latest = rooms[roomId];
        if (!latest) return;
        latest.trickResolving = false;
        if (latest.winner || latest.phase !== 'playing') return;

        const pidsNow = Object.keys(latest.players);
        // Re-derive the winner at fire time: the winner's socket id may have changed after a
        // reconnect (seat migration) or the winner may have left the table during the pause.
        let winnerNowId = resolveBriscaTrickMulti(latest.trickPlays, latest.trumpSuit).winnerId;
        if (!latest.players[winnerNowId]) winnerNowId = pidsNow[0] || null;
        const wIdx = Math.max(0, pidsNow.indexOf(winnerNowId));
        const drawOne = () => {
          if (latest.deck.length > 0) return latest.deck.shift();
          if (latest.trumpCard) {
            const c = latest.trumpCard;
            latest.trumpCard = null;
            return c;
          }
          return null;
        };
        for (let off = 0; off < pidsNow.length; off++) {
          const pid = pidsNow[(wIdx + off) % pidsNow.length];
          const drawn = drawOne();
          if (drawn) latest.players[pid].hand.push(drawn);
        }
        latest.trickPlays = [];

        if (pidsNow.length === 0 || Object.values(latest.players).every(p => p.hand.length === 0)) {
          const standings = Object.values(latest.players).sort((a, b) => (b.points || 0) - (a.points || 0));
          const topPts = standings[0] ? standings[0].points : 0;
          const topWinners = standings.filter(p => (p.points || 0) === topPts);
          latest.winner = topWinners.length === 1 ? topWinners[0].id : 'empate';
          latest.winReason = topWinners.length === 1
            ? `${topWinners[0].name} ganó la Brisca con ${topPts} puntos.`
            : `Empate en ${topPts} puntos entre ${topWinners.map(w => w.name).join(' y ')}.`;
          latest.aiThinking = false;
          finalizePartySeriesIfNeeded(latest);
          logEvent('match_winner', { roomId, gameType: 'brisca', winnerId: latest.winner });
          emitRoomState(roomId);
          return;
        }

        latest.currentTurn = winnerNowId;
        emitRoomState(roomId);
        if (latest.currentTurn && latest.currentTurn.startsWith('bot_')) {
          stepBriscaServerTurn(roomId);
        }
      }, 950);
      return;
    }

    const activeId = room.currentTurn;
    const actor = room.players[activeId];
    if (!actor || !actor.isBot) return;

    room.aiThinking = true;
    room.lastAction = { id: Date.now(), type: 'ai', text: `${actor.name} está eligiendo carta...` };
    emitRoomState(roomId);

    cleanupPartyRoomTimers(room);
    room.botTimer = setTimeout(() => {
      const latest = rooms[roomId];
      if (!latest || latest.winner || latest.currentTurn !== activeId) return;
      const botPlayer = latest.players[activeId];
      const aiCard = chooseBriscaAIMoveMulti(botPlayer.hand, latest.trickPlays, latest.trumpSuit, latest.difficulty);
      if (!aiCard) return;

      botPlayer.hand = botPlayer.hand.filter(c => c.id !== aiCard.id);
      latest.trickPlays.push({ actorId: activeId, card: aiCard });
      latest.aiThinking = false;
      latest.lastAction = {
        id: Date.now(),
        type: 'play',
        actorId: activeId,
        text: `${botPlayer.name} jugó ${aiCard.value} de ${aiCard.suit}`
      };

      const pidsNow = Object.keys(latest.players);
      if (latest.trickPlays.length < pidsNow.length) {
        latest.currentTurn = findNextPid(pidsNow, activeId, () => true);
        emitRoomState(roomId);
        if (latest.currentTurn && latest.currentTurn.startsWith('bot_')) {
          stepBriscaServerTurn(roomId);
        }
      } else {
        stepBriscaServerTurn(roomId);
      }
    }, 680);
  };

  const stepDominoServerTurn = (roomId) => {
    const room = rooms[roomId];
    if (!room || room.gameType !== 'domino' || room.winner || room.phase !== 'playing') return;
    const activeId = room.currentTurn;
    const actor = room.players[activeId];
    if (!actor || !actor.isBot) return;

    room.aiThinking = true;
    room.lastAction = { id: Date.now(), type: 'ai', text: `${actor.name} revisando fichas...` };
    emitRoomState(roomId);

    cleanupPartyRoomTimers(room);
    room.botTimer = setTimeout(() => {
      const latest = rooms[roomId];
      if (!latest || latest.winner || latest.currentTurn !== activeId) return;
      const botPlayer = latest.players[activeId];
      let move = chooseDominoAIMove(botPlayer.hand, latest.chain, latest.difficulty);

      while (!move && latest.boneyard.length > 0) {
        botPlayer.hand.push(latest.boneyard.shift());
        move = chooseDominoAIMove(botPlayer.hand, latest.chain, latest.difficulty);
      }

      const pidsNow = Object.keys(latest.players);
      latest.aiThinking = false;

      if (move) {
        const { nextChain } = placeDominoTile(latest.chain, move.tile, move.side);
        latest.chain = nextChain;
        botPlayer.hand = botPlayer.hand.filter(t => t.id !== move.tile.id);
        latest.passStreak = 0;
        latest.lastAction = {
          id: Date.now(),
          type: 'play',
          actorId: activeId,
          text: `${botPlayer.name} puso [${move.tile.left}|${move.tile.right}]`
        };

        if (botPlayer.hand.length === 0) {
          latest.winner = activeId;
          latest.winReason = `¡DOMINÓ! ${botPlayer.name} colocó su última ficha.`;
          latest.blockedTotals = Object.values(latest.players).map(p => ({
            id: p.id, name: p.name, pips: sumDominoPips(p.hand), count: p.hand.length
          })).sort((a, b) => a.pips - b.pips);
          finalizePartySeriesIfNeeded(latest);
          logEvent('match_winner', { roomId, gameType: 'domino', winnerId: activeId });
          emitRoomState(roomId);
          return;
        }
      } else {
        latest.passStreak = (latest.passStreak || 0) + 1;
        latest.lastAction = { id: Date.now(), type: 'turn', actorId: activeId, text: `${botPlayer.name} pasó el turno` };
        if (latest.passStreak >= pidsNow.length) {
          const blocked = resolveBlockedDomino(Object.values(latest.players));
          latest.winner = blocked.winnerId;
          latest.blockedTotals = blocked.totals;
          const wName = blocked.winnerId === 'empate'
            ? 'Empate técnico'
            : (latest.players[blocked.winnerId]?.name || 'Ganador');
          latest.winReason = `¡Juego trancado! Gana ${wName} por menor suma de puntos.`;
          finalizePartySeriesIfNeeded(latest);
          logEvent('match_winner', { roomId, gameType: 'domino', winnerId: latest.winner });
          emitRoomState(roomId);
          return;
        }
      }

      latest.currentTurn = findNextPid(pidsNow, activeId, () => true);
      emitRoomState(roomId);
      if (latest.currentTurn && latest.currentTurn.startsWith('bot_')) {
        stepDominoServerTurn(roomId);
      }
    }, 680);
  };

  const resolvePokerServerShowdown = (roomId, soloWinnerId = null) => {
    const room = rooms[roomId];
    if (!room) return;
    cleanupPartyRoomTimers(room);
    room.phase = 'showdown';
    room.currentTurn = null;
    room.aiThinking = false;

    if (soloWinnerId && room.players[soloWinnerId]) {
      room.players[soloWinnerId].stack += room.pot;
      room.handResult = {
        winnerIds: [soloWinnerId],
        title: `${room.players[soloWinnerId].name} gana $${room.pot} (rivales retirados)`,
        evalRevealed: false
      };
    } else {
      const inHand = Object.values(room.players).filter(p => !p.eliminated && !p.folded);
      const sd = evaluateHoldemShowdown(inHand, room.community);
      const splitCount = Math.max(1, sd.winnerIds.length);
      const share = Math.floor(room.pot / splitCount);
      let rem = room.pot % splitCount;

      for (const wid of sd.winnerIds) {
        if (room.players[wid]) {
          room.players[wid].stack += share + (rem > 0 ? 1 : 0);
          if (rem > 0) rem -= 1;
        }
      }
      const names = sd.winnerIds.map(id => room.players[id]?.name).filter(Boolean).join(' y ');
      room.handResult = {
        winnerIds: sd.winnerIds,
        title: sd.winnerIds.length > 1
          ? `¡Empate! ${names} dividen $${room.pot} (${sd.bestEval?.name})`
          : `¡${names} gana $${room.pot} con ${sd.bestEval?.name}!`,
        evalRevealed: true
      };
    }

    for (const p of Object.values(room.players)) {
      p.eliminated = p.stack <= 0;
    }

    const survivors = Object.values(room.players).filter(p => p.stack > 0);
    if (survivors.length === 1) {
      room.winner = survivors[0].id;
      room.winReason = `¡${survivors[0].name} se quedó con todas las fichas de la mesa!`;
      finalizePartySeriesIfNeeded(room);
      logEvent('match_winner', { roomId, gameType: 'poker', winnerId: room.winner });
    }
    room.lastAction = { id: Date.now(), type: 'meld', text: room.handResult.title };
    emitRoomState(roomId);
  };

  const advancePokerServerStreet = (roomId) => {
    const room = rooms[roomId];
    if (!room || room.winner) return;
    if (room.street === 'river') {
      resolvePokerServerShowdown(roomId);
      return;
    }

    if (room.street === 'preflop') {
      room.community.push(room.deck.shift(), room.deck.shift(), room.deck.shift());
      room.street = 'flop';
    } else if (room.street === 'flop') {
      room.community.push(room.deck.shift());
      room.street = 'turn';
    } else if (room.street === 'turn') {
      room.community.push(room.deck.shift());
      room.street = 'river';
    }

    room.currentBet = 0;
    room.actedIds = [];
    for (const p of Object.values(room.players)) {
      p.bet = 0;
      if (!p.folded && !p.eliminated) p.lastAction = '';
    }

    const eligible = Object.values(room.players).filter(p => !p.eliminated && !p.folded && !p.allIn);
    if (eligible.length <= 1) {
      room.currentTurn = null;
      room.lastAction = { id: Date.now(), type: 'deal', text: `All-In en mesa (${room.street.toUpperCase()})...` };
      emitRoomState(roomId);
      cleanupPartyRoomTimers(room);
      room.botTimer = setTimeout(() => advancePokerServerStreet(roomId), 900);
      return;
    }

    const pIds = Object.keys(room.players);
    room.currentTurn = findNextPid(pIds, room.dealerId, pid => {
      const p = room.players[pid];
      return p && !p.eliminated && !p.folded && !p.allIn;
    });
    room.lastAction = { id: Date.now(), type: 'deal', text: `${room.street.toUpperCase()} en mesa` };
    emitRoomState(roomId);
    if (room.currentTurn && room.currentTurn.startsWith('bot_')) {
      stepPokerBotTurn(roomId);
    }
  };

  const applyPokerActionOnServer = (roomId, actorId, action, raiseExtra = 20) => {
    const room = rooms[roomId];
    if (!room || room.phase !== 'betting' || room.winner || room.currentTurn !== actorId) {
      return { success: false, error: 'No es tu turno en la mesa de póker.' };
    }
    const actor = room.players[actorId];
    const toCall = Math.max(0, room.currentBet - (actor.bet || 0));

    if (action === 'fold' && toCall > 0) {
      actor.folded = true;
      actor.lastAction = 'Retirado';
    } else if (action === 'raise' && actor.stack > toCall) {
      const pay = Math.min(actor.stack, toCall + Math.max(20, Number(raiseExtra) || 20));
      actor.stack -= pay;
      actor.bet += pay;
      room.pot += pay;
      if (actor.bet > room.currentBet) {
        room.currentBet = actor.bet;
        room.actedIds = [actorId];
      } else if (!room.actedIds.includes(actorId)) {
        room.actedIds.push(actorId);
      }
      if (actor.stack === 0) {
        actor.allIn = true;
        actor.lastAction = 'All-In';
      } else {
        actor.lastAction = `Subió $${actor.bet}`;
      }
    } else {
      const pay = Math.min(actor.stack, toCall);
      actor.stack -= pay;
      actor.bet += pay;
      room.pot += pay;
      if (!room.actedIds.includes(actorId)) room.actedIds.push(actorId);
      if (actor.stack === 0 && pay > 0) {
        actor.allIn = true;
        actor.lastAction = 'All-In';
      } else {
        actor.lastAction = pay > 0 ? `Igualó $${actor.bet}` : 'Pasó';
      }
    }

    const inHand = Object.values(room.players).filter(p => !p.eliminated && !p.folded);
    if (inHand.length === 1) {
      resolvePokerServerShowdown(roomId, inHand[0].id);
      return { success: true };
    }

    const eligible = inHand.filter(p => !p.allIn);
    const streetDone =
      eligible.length === 0 ||
      (eligible.length === 1 && eligible[0].bet >= room.currentBet) ||
      eligible.every(p => p.bet === room.currentBet && room.actedIds.includes(p.id));

    if (streetDone) {
      advancePokerServerStreet(roomId);
      return { success: true };
    }

    const pIds = Object.keys(room.players);
    room.currentTurn = findNextPid(pIds, actorId, pid => {
      const p = room.players[pid];
      return p && !p.eliminated && !p.folded && !p.allIn;
    });
    room.lastAction = { id: Date.now(), type: 'play', actorId, text: `${actor.name}: ${actor.lastAction}` };
    emitRoomState(roomId);
    if (room.currentTurn && room.currentTurn.startsWith('bot_')) {
      stepPokerBotTurn(roomId);
    }
    return { success: true };
  };

  const stepPokerBotTurn = (roomId) => {
    const room = rooms[roomId];
    if (!room || room.gameType !== 'poker' || room.winner || room.phase !== 'betting') return;
    const activeId = room.currentTurn;
    const actor = room.players[activeId];
    if (!actor || !actor.isBot) return;

    room.aiThinking = true;
    emitRoomState(roomId);

    cleanupPartyRoomTimers(room);
    room.botTimer = setTimeout(() => {
      const latest = rooms[roomId];
      if (!latest || latest.winner || latest.currentTurn !== activeId || latest.phase !== 'betting') return;
      latest.aiThinking = false;
      const toCall = Math.max(0, latest.currentBet - (actor.bet || 0));
      const move = decideHoldemAIMove({
        aiCards: actor.hand,
        community: latest.community,
        pot: latest.pot,
        toCall,
        aiStack: actor.stack,
        difficulty: latest.difficulty
      });
      const raiseExtra = move.action === 'raise' ? Math.max(20, (move.amount || toCall + 20) - toCall) : 0;
      applyPokerActionOnServer(roomId, activeId, move.action, raiseExtra);
    }, 620);
  };

  const dealPokerHandOnServer = (room) => {
    const aliveIds = Object.keys(room.players).filter(id => (room.players[id].stack || 0) > 0);
    if (aliveIds.length < 2) {
      const champ = room.players[aliveIds[0]];
      room.winner = champ ? champ.id : 'empate';
      room.winReason = champ ? `¡${champ.name} ganó la mesa de póker!` : 'Fin de la mesa.';
      emitRoomState(room.id);
      return;
    }

    room.deck = createEnglishDeck();
    room.community = [];
    room.street = 'preflop';
    room.phase = 'betting';
    room.handResult = null;
    room.actedIds = [];
    room.aiThinking = false;

    const allIds = Object.keys(room.players);
    room.dealerId = room.dealerId
      ? findNextPid(allIds, room.dealerId, pid => room.players[pid].stack > 0)
      : aliveIds[0];

    for (const p of Object.values(room.players)) {
      p.eliminated = p.stack <= 0;
      p.folded = p.stack <= 0;
      p.allIn = false;
      p.bet = 0;
      p.lastAction = p.stack <= 0 ? 'Eliminado' : '';
      p.hand = p.stack > 0 ? [room.deck.shift(), room.deck.shift()] : [];
    }

    const sbId = findNextPid(allIds, room.dealerId, pid => !room.players[pid].eliminated);
    const bbId = findNextPid(allIds, sbId, pid => !room.players[pid].eliminated);

    const sbAmt = Math.min(10, room.players[sbId].stack);
    room.players[sbId].stack -= sbAmt;
    room.players[sbId].bet = sbAmt;
    if (room.players[sbId].stack === 0) room.players[sbId].allIn = true;
    room.players[sbId].lastAction = `SB $${sbAmt}`;

    const bbAmt = Math.min(20, room.players[bbId].stack);
    room.players[bbId].stack -= bbAmt;
    room.players[bbId].bet = bbAmt;
    if (room.players[bbId].stack === 0) room.players[bbId].allIn = true;
    room.players[bbId].lastAction = `BB $${bbAmt}`;

    room.pot = sbAmt + bbAmt;
    room.currentBet = Math.max(sbAmt, bbAmt);
    room.currentTurn = findNextPid(allIds, bbId, pid => !room.players[pid].eliminated && !room.players[pid].allIn);
    room.lastAction = { id: Date.now(), type: 'deal', text: 'Nueva mano de Texas Hold’em repartida' };

    emitRoomState(room.id);
    if (!room.currentTurn) {
      advancePokerServerStreet(room.id);
    } else if (room.currentTurn.startsWith('bot_')) {
      stepPokerBotTurn(room.id);
    }
  };

  const playBriscaCardMove = (roomId, actorId, cardId, isTimeout = false) => {
    const room = rooms[roomId];
    if (!room || room.gameType !== 'brisca' || room.phase !== 'playing' || room.winner) {
      return { success: false, error: 'La partida no está activa.' };
    }
    if (room.trickResolving) {
      return { success: false, error: 'Resolviendo baza actual...' };
    }
    if (room.currentTurn !== actorId) return { success: false, error: '¡Espera tu turno!' };
    if (room.trickPlays.some(p => p.actorId === actorId)) {
      return { success: false, error: 'Ya jugaste en esta baza.' };
    }
    const player = room.players[actorId];
    const card = cardId ? player?.hand.find(c => c.id === cardId) : player?.hand?.[0];
    if (!card) return { success: false, error: 'Carta no encontrada.' };

    player.hand = player.hand.filter(c => c.id !== card.id);
    room.trickPlays.push({ actorId, card });
    room.lastAction = {
      id: Date.now(),
      type: 'play',
      actorId,
      text: `${isTimeout ? '⏱️ ' : ''}${player.name} jugó ${card.value} de ${card.suit}`
    };

    const pIds = Object.keys(room.players);
    if (room.trickPlays.length < pIds.length) {
      room.currentTurn = findNextPid(pIds, actorId, () => true);
      emitRoomState(roomId);
      if (room.currentTurn && room.currentTurn.startsWith('bot_')) stepBriscaServerTurn(roomId);
    } else {
      stepBriscaServerTurn(roomId);
    }
    return { success: true };
  };

  const playDominoTimeoutMove = (roomId, actorId) => {
    const room = rooms[roomId];
    if (!room || room.gameType !== 'domino' || room.phase !== 'playing' || room.winner || room.currentTurn !== actorId) {
      return false;
    }
    const player = room.players[actorId];
    if (!player) return false;

    let candidate = (player.hand || []).find((t) => getPlayableDominoSides(t, room.chain).length > 0);
    while (!candidate && (room.boneyard || []).length > 0) {
      const drawn = room.boneyard.shift();
      player.hand.push(drawn);
      if (getPlayableDominoSides(drawn, room.chain).length > 0) candidate = drawn;
    }

    const pIds = Object.keys(room.players);
    if (candidate) {
      const side = getPlayableDominoSides(candidate, room.chain)[0];
      const { nextChain } = placeDominoTile(room.chain, candidate, side);
      room.chain = nextChain;
      player.hand = player.hand.filter((t) => t.id !== candidate.id);
      room.passStreak = 0;
      room.lastAction = {
        id: Date.now(),
        type: 'play',
        actorId,
        text: `⏱️ ${player.name} colocó [${candidate.left}|${candidate.right}] por tiempo`
      };
      if (player.hand.length === 0) {
        room.winner = actorId;
        room.winReason = `¡DOMINÓ! ${player.name} colocó su última ficha.`;
        room.blockedTotals = Object.values(room.players).map(p => ({
          id: p.id, name: p.name, pips: sumDominoPips(p.hand), count: p.hand.length
        })).sort((a, b) => a.pips - b.pips);
        finalizePartySeriesIfNeeded(room);
        logEvent('match_winner', { roomId, gameType: 'domino', winnerId: actorId });
        emitRoomState(roomId);
        return true;
      }
    } else {
      room.passStreak = (room.passStreak || 0) + 1;
      room.lastAction = { id: Date.now(), type: 'turn', actorId, text: `⏱️ ${player.name} pasó turno por tiempo` };
      if (room.passStreak >= pIds.length) {
        const blocked = resolveBlockedDomino(Object.values(room.players));
        room.winner = blocked.winnerId;
        room.blockedTotals = blocked.totals;
        const wName = blocked.winnerId === 'empate' ? 'Empate técnico' : (room.players[blocked.winnerId]?.name || 'Ganador');
        room.winReason = `¡Juego trancado! Gana ${wName} por menor suma de puntos.`;
        finalizePartySeriesIfNeeded(room);
        logEvent('match_winner', { roomId, gameType: 'domino', winnerId: room.winner });
        emitRoomState(roomId);
        return true;
      }
    }

    room.currentTurn = findNextPid(pIds, actorId, () => true);
    emitRoomState(roomId);
    if (room.currentTurn && room.currentTurn.startsWith('bot_')) stepDominoServerTurn(roomId);
    return true;
  };

  const autoPlayPartyTimeoutEngine = (roomId) => {
    const room = rooms[roomId];
    if (!room || room.winner || !room.currentTurn || room.currentTurn.startsWith('bot_')) return false;
    const actorId = room.currentTurn;
    if (room.gameType === 'brisca' && room.phase === 'playing') {
      return playBriscaCardMove(roomId, actorId, null, true).success;
    }
    if (room.gameType === 'domino' && room.phase === 'playing') {
      return playDominoTimeoutMove(roomId, actorId);
    }
    if (room.gameType === 'poker' && room.phase === 'betting') {
      const actor = room.players[actorId];
      const toCall = Math.max(0, (room.currentBet || 0) - (actor?.bet || 0));
      return applyPokerActionOnServer(roomId, actorId, toCall === 0 ? 'check' : 'fold').success;
    }
    return false;
  };

  const resumePartyRoomEngine = (roomId) => {
    const room = rooms[roomId];
    if (!room || room.winner || room.phase !== 'playing') {
      if (room && room.gameType === 'poker' && !room.winner && room.phase === 'betting'
        && room.currentTurn && room.currentTurn.startsWith('bot_')) {
        stepPokerBotTurn(roomId);
      }
      return;
    }
    if (room.gameType === 'brisca') {
      stepBriscaServerTurn(roomId);
    } else if (room.gameType === 'domino') {
      if (room.currentTurn && room.currentTurn.startsWith('bot_')) stepDominoServerTurn(roomId);
    }
  };
  partyResumeHooks.resume = resumePartyRoomEngine;
  partyResumeHooks.autoPlay = autoPlayPartyTimeoutEngine;

  socket.on('listRooms', ({ gameType } = {}, callback) => {
    callback?.({ success: true, rooms: listOpenRooms(rooms, gameType) });
  });

  socket.on('createPartyRoom', ({
    gameType,
    roomId,
    playerName,
    maxPlayers = 4,
    isPublic = true,
    difficulty = 'medium',
    options = {},
    turnTimerSec = 0,
    seriesMode = 'single',
    playerToken
  }, callback) => {
    const limits = PARTY_LIMITS[gameType];
    if (!limits || !roomId || rooms[roomId]) {
      return callback?.({ success: false, error: 'Juego inválido o el código de sala ya existe.' });
    }

    const diffCfg = getDifficultyConfig(difficulty);
    const clampedMax = Math.max(limits.min, Math.min(limits.max, Number(maxPlayers) || limits.max));
    const winModeCfg = LOTERIA_WIN_MODES.find(m => m.id === options.winMode) || LOTERIA_WIN_MODES[0];
    const allowedTimers = [0, 15, 30, 45];
    const cleanTimerSec = allowedTimers.includes(Number(turnTimerSec)) ? Number(turnTimerSec) : 0;
    const cleanSeriesMode = gameType === 'loteria' || gameType === 'poker' ? 'single' : seriesMode;
    const stake = gameType === 'loteria' ? winModeCfg.stake : diffCfg.stake;
    const reward = gameType === 'loteria'
      ? Math.round(winModeCfg.reward * (1 + (clampedMax - 2) * 0.2))
      : Math.round(diffCfg.reward * (1 + (clampedMax - 2) * 0.35));

    rooms[roomId] = {
      id: roomId,
      gameType,
      hostId: socket.id,
      isPublic: Boolean(isPublic),
      isBotMatch: false,
      hasBots: false,
      maxPlayers: clampedMax,
      difficulty: diffCfg.id,
      stake,
      reward,
      xpWin: diffCfg.xpWin,
      xpLoss: diffCfg.xpLoss,
      phase: 'lobby',
      players: {},
      spectators: {},
      winner: null,
      winReason: null,
      lastAction: null,
      actionLog: [],
      aiThinking: false,
      gameId: null,
      disconnectTimers: {},
      turnTimerSec: cleanTimerSec,
      turnDeadline: null,
      series: initRoomSeries(cleanSeriesMode, gameType),
      declaredCantos: [],
      winMode: options.winMode || 'linea',
      speedMs: Math.max(1800, Math.min(7500, Number(options.speedMs) || 4600)),
      sharedPot: Boolean(options.sharedPot),
      pot: null,
      calledIds: [],
      loteriaDeckIds: []
    };

    socket.join(roomId);
    rooms[roomId].players[socket.id] = {
      id: socket.id,
      token: playerToken || socket.id,
      name: playerName || 'Jugador 1',
      isBot: false,
      disconnected: false,
      hand: [],
      points: 0,
      stack: 500,
      bet: 0,
      tablaIds: gameType === 'loteria' ? generateLoteriaTablaIds() : [],
      markedIndices: []
    };

    logEvent('party_room_created', { roomId, gameType, maxPlayers: clampedMax, isPublic: Boolean(isPublic) });
    broadcastRoomsList?.();
    callback?.({ success: true, room: sanitizePartyRoom(rooms[roomId], socket.id) });
  });

  socket.on('addBotToRoom', ({ roomId, difficulty = 'medium' }, callback) => {
    const room = rooms[roomId];
    if (!room) return callback?.({ success: false, error: 'Sala no encontrada.' });
    if (room.hostId && room.hostId !== socket.id) {
      return callback?.({ success: false, error: 'Solo el anfitrión puede agregar bots.' });
    }
    if (room.phase !== 'lobby') {
      return callback?.({ success: false, error: 'Solo puedes agregar bots antes de iniciar.' });
    }
    const count = Object.keys(room.players).length;
    if (count >= (room.maxPlayers || 2)) {
      return callback?.({ success: false, error: 'La sala ya está llena.' });
    }

    const botIdx = Object.values(room.players).filter(p => p.isBot).length;
    const botId = `bot_${botIdx + 1}`;
    const name = getBotName ? getBotName(difficulty, botIdx) : (EXTRA_BOT_NAMES[botIdx] || `Bot #${botIdx + 1}`);
    room.players[botId] = {
      id: botId,
      token: botId,
      name,
      isBot: true,
      disconnected: false,
      hand: [],
      captured: [],
      escobas: 0,
      points: 0,
      stack: 500,
      bet: 0,
      tablaIds: room.gameType === 'loteria' ? generateLoteriaTablaIds() : [],
      markedIndices: []
    };
    room.hasBots = true;
    room.lastAction = { id: Date.now(), type: 'info', text: `Se unió ${name} a la sala.` };

    emitRoomState(roomId);
    broadcastRoomsList?.();
    callback?.({ success: true });
  });

  /* --- BRISCA ONLINE --- */
  socket.on('startBriscaRoom', ({ roomId }, callback) => {
    const room = rooms[roomId];
    if (!room || room.gameType !== 'brisca') return callback?.({ success: false, error: 'Sala no válida.' });
    if (!room.players[socket.id]) return callback?.({ success: false, error: 'No perteneces a esta sala.' });
    if (room.hostId && room.hostId !== socket.id && room.phase !== 'lobby' && !room.winner) {
      return callback?.({ success: false, error: 'Solo el anfitrión puede reiniciar la partida en curso.' });
    }
    pruneDisconnectedHumans(room);
    const pIds = Object.keys(room.players);
    if (pIds.length < 2) return callback?.({ success: false, error: 'Necesitas al menos 2 jugadores.' });

    cleanupPartyRoomTimers(room);
    advancePartySeriesOnRestart(room);
    room.declaredCantos = [];
    room.deck = createBriscaDeckForPlayers(pIds.length);
    for (const pid of pIds) {
      room.players[pid].points = 0;
      room.players[pid].hand = room.deck.splice(0, 3);
    }
    room.trumpCard = room.deck.pop();
    room.trumpSuit = room.trumpCard.suit;
    room.trickPlays = [];
    room.winner = null;
    room.winReason = null;
    room.phase = 'playing';
    room.gameId = Date.now();
    room.aiThinking = false;
    room.currentTurn = pIds.find(id => !id.startsWith('bot_')) || pIds[0];
    room.lastAction = { id: Date.now(), type: 'deal', text: `¡Brisca iniciada! Triunfo: ${room.trumpSuit.toUpperCase()}` };

    emitRoomState(roomId);
    broadcastRoomsList?.();
    callback?.({ success: true });
    if (room.currentTurn.startsWith('bot_')) stepBriscaServerTurn(roomId);
  });

  socket.on('playBriscaCard', ({ roomId, cardId }, callback) => {
    const res = playBriscaCardMove(roomId, socket.id, cardId, false);
    callback?.(res);
  });

  socket.on('declareBriscaCanto', ({ roomId, suit }, callback) => {
    const room = rooms[roomId];
    if (!room || room.gameType !== 'brisca' || room.phase !== 'playing' || room.winner) {
      return callback?.({ success: false, error: 'La partida no está activa.' });
    }
    if (room.trickResolving) {
      return callback?.({ success: false, error: 'Espera a que se recoja la baza actual.' });
    }
    if (room.currentTurn !== socket.id) {
      return callback?.({ success: false, error: 'Solo puedes cantar en tu turno.' });
    }
    const player = room.players[socket.id];
    if (!player) return callback?.({ success: false, error: 'Jugador no encontrado.' });

    const declaredSuits = (room.declaredCantos || []).map((c) => c.suit);
    const available = findAvailableBriscaCantos(player.hand, room.trumpSuit, declaredSuits);
    const chosen = suit ? available.find((c) => c.suit === suit) : available[0];
    if (!chosen) {
      return callback?.({ success: false, error: 'No tienes Caballo + Rey disponibles para cantar en ese palo.' });
    }

    if (!Array.isArray(room.declaredCantos)) room.declaredCantos = [];
    room.declaredCantos.push({
      suit: chosen.suit,
      actorId: socket.id,
      playerName: player.name,
      points: chosen.points
    });
    player.points = (player.points || 0) + chosen.points;
    room.lastAction = {
      id: Date.now(),
      type: 'escoba',
      actorId: socket.id,
      text: `🎶 ¡${player.name} cantó ${chosen.points === 40 ? 'LAS 40' : 'LAS 20'} en ${chosen.suit.toUpperCase()} (+${chosen.points} pts)!`
    };
    emitRoomState(roomId);
    callback?.({ success: true, canto: chosen });
  });

  /* --- DOMINÓ ONLINE --- */
  socket.on('startDominoRoom', ({ roomId }, callback) => {
    const room = rooms[roomId];
    if (!room || room.gameType !== 'domino') return callback?.({ success: false, error: 'Sala no válida.' });
    if (!room.players[socket.id]) return callback?.({ success: false, error: 'No perteneces a esta sala.' });
    if (room.hostId && room.hostId !== socket.id && room.phase !== 'lobby' && !room.winner) {
      return callback?.({ success: false, error: 'Solo el anfitrión puede reiniciar la partida en curso.' });
    }
    pruneDisconnectedHumans(room);
    const pIds = Object.keys(room.players);
    if (pIds.length < 2) return callback?.({ success: false, error: 'Necesitas al menos 2 jugadores.' });

    cleanupPartyRoomTimers(room);
    advancePartySeriesOnRestart(room);
    const { hands, boneyard } = dealDominoGame(pIds.length);
    pIds.forEach((pid, idx) => { room.players[pid].hand = hands[idx]; });
    const { starterIdx } = findDominoStarter(hands);

    room.chain = [];
    room.boneyard = boneyard;
    room.passStreak = 0;
    room.blockedTotals = null;
    room.winner = null;
    room.winReason = null;
    room.phase = 'playing';
    room.gameId = Date.now();
    room.aiThinking = false;
    room.currentTurn = pIds[starterIdx];
    room.lastAction = {
      id: Date.now(),
      type: 'deal',
      text: `¡Dominó repartido! Inicia ${room.players[room.currentTurn].name}`
    };

    emitRoomState(roomId);
    broadcastRoomsList?.();
    callback?.({ success: true });
    if (room.currentTurn.startsWith('bot_')) stepDominoServerTurn(roomId);
  });

  socket.on('playDominoTile', ({ roomId, tileId, side }, callback) => {
    const room = rooms[roomId];
    if (!room || room.gameType !== 'domino' || room.phase !== 'playing' || room.winner) {
      return callback?.({ success: false, error: 'La partida no está activa.' });
    }
    if (room.currentTurn !== socket.id) return callback?.({ success: false, error: '¡Espera tu turno!' });
    const player = room.players[socket.id];
    const tile = player?.hand.find(t => t.id === tileId);
    if (!tile) return callback?.({ success: false, error: 'Ficha no encontrada.' });
    const legalSides = getPlayableDominoSides(tile, room.chain);
    if (legalSides.length === 0) return callback?.({ success: false, error: 'Esa ficha no encaja en ningún extremo.' });

    const chosenSide = legalSides.includes(side) ? side : legalSides[0];
    const { nextChain } = placeDominoTile(room.chain, tile, chosenSide);
    room.chain = nextChain;
    player.hand = player.hand.filter(t => t.id !== tileId);
    room.passStreak = 0;
    room.lastAction = { id: Date.now(), type: 'play', actorId: socket.id, text: `${player.name} puso [${tile.left}|${tile.right}]` };

    if (player.hand.length === 0) {
      room.winner = socket.id;
      room.winReason = `¡DOMINÓ! ${player.name} colocó su última ficha.`;
      room.blockedTotals = Object.values(room.players).map(p => ({
        id: p.id, name: p.name, pips: sumDominoPips(p.hand), count: p.hand.length
      })).sort((a, b) => a.pips - b.pips);
      finalizePartySeriesIfNeeded(room);
      logEvent('match_winner', { roomId, gameType: 'domino', winnerId: socket.id });
      emitRoomState(roomId);
      return callback?.({ success: true });
    }

    const pIds = Object.keys(room.players);
    room.currentTurn = findNextPid(pIds, socket.id, () => true);
    emitRoomState(roomId);
    callback?.({ success: true });
    if (room.currentTurn && room.currentTurn.startsWith('bot_')) stepDominoServerTurn(roomId);
  });

  socket.on('drawDominoBoneyard', ({ roomId }, callback) => {
    const room = rooms[roomId];
    if (!room || room.gameType !== 'domino' || room.phase !== 'playing' || room.winner) {
      return callback?.({ success: false, error: 'La partida no está activa.' });
    }
    if (room.currentTurn !== socket.id) return callback?.({ success: false, error: '¡Espera tu turno!' });
    if ((room.boneyard || []).length === 0) return callback?.({ success: false, error: 'El pozo está vacío.' });

    const drawn = room.boneyard.shift();
    room.players[socket.id].hand.push(drawn);
    room.lastAction = { id: Date.now(), type: 'draw', actorId: socket.id, text: `${room.players[socket.id].name} robó del pozo` };
    emitRoomState(roomId);
    callback?.({ success: true, tile: drawn });
  });

  socket.on('passDominoTurn', ({ roomId }, callback) => {
    const room = rooms[roomId];
    if (!room || room.gameType !== 'domino' || room.phase !== 'playing' || room.winner) {
      return callback?.({ success: false, error: 'La partida no está activa.' });
    }
    if (room.currentTurn !== socket.id) return callback?.({ success: false, error: '¡Espera tu turno!' });
    if ((room.boneyard || []).length > 0) return callback?.({ success: false, error: 'Aún hay fichas en el pozo.' });

    const pIds = Object.keys(room.players);
    room.passStreak = (room.passStreak || 0) + 1;
    room.lastAction = { id: Date.now(), type: 'turn', actorId: socket.id, text: `${room.players[socket.id].name} pasó turno` };

    if (room.passStreak >= pIds.length) {
      const blocked = resolveBlockedDomino(Object.values(room.players));
      room.winner = blocked.winnerId;
      room.blockedTotals = blocked.totals;
      const wName = blocked.winnerId === 'empate' ? 'Empate técnico' : (room.players[blocked.winnerId]?.name || 'Ganador');
      room.winReason = `¡Juego trancado! Gana ${wName} por menor suma de puntos.`;
      finalizePartySeriesIfNeeded(room);
      logEvent('match_winner', { roomId, gameType: 'domino', winnerId: room.winner });
      emitRoomState(roomId);
      return callback?.({ success: true });
    }

    room.currentTurn = findNextPid(pIds, socket.id, () => true);
    emitRoomState(roomId);
    callback?.({ success: true });
    if (room.currentTurn && room.currentTurn.startsWith('bot_')) stepDominoServerTurn(roomId);
  });

  /* --- LOTERÍA ONLINE --- */
  socket.on('rerollLoteriaTabla', ({ roomId }, callback) => {
    const room = rooms[roomId];
    if (!room || room.gameType !== 'loteria' || room.phase !== 'lobby') {
      return callback?.({ success: false, error: 'Solo puedes cambiar de tabla antes de iniciar.' });
    }
    const p = room.players[socket.id];
    if (!p) return callback?.({ success: false, error: 'Jugador no encontrado.' });
    p.tablaIds = generateLoteriaTablaIds();
    p.markedIndices = [];
    emitRoomState(roomId);
    callback?.({ success: true });
  });

  socket.on('setLoteriaTabla', ({ roomId, tablaIds }, callback) => {
    const room = rooms[roomId];
    if (!room || room.gameType !== 'loteria' || room.phase !== 'lobby') {
      return callback?.({ success: false, error: 'Solo puedes personalizar tu tabla antes de iniciar.' });
    }
    const p = room.players[socket.id];
    if (!p) return callback?.({ success: false, error: 'Jugador no encontrado.' });
    if (!Array.isArray(tablaIds) || tablaIds.length !== 16) {
      return callback?.({ success: false, error: 'Tu tabla debe tener exactamente 16 cartas.' });
    }
    const cleanIds = tablaIds.map((n) => Math.floor(Number(n)));
    if (cleanIds.some((n) => !Number.isInteger(n) || n < 1 || n > 54) || new Set(cleanIds).size !== 16) {
      return callback?.({ success: false, error: 'Las 16 cartas deben ser válidas (1-54) y sin repetir.' });
    }
    p.tablaIds = cleanIds;
    p.markedIndices = [];
    emitRoomState(roomId);
    callback?.({ success: true });
  });

  socket.on('startLoteriaRoom', ({ roomId, winMode, speedMs, sharedPot, customStake }, callback) => {
    const room = rooms[roomId];
    if (!room || room.gameType !== 'loteria') return callback?.({ success: false, error: 'Sala no válida.' });
    if (!room.players[socket.id]) return callback?.({ success: false, error: 'No perteneces a esta sala.' });
    if (room.hostId && room.hostId !== socket.id && room.phase !== 'lobby' && !room.winner) {
      return callback?.({ success: false, error: 'Solo el anfitrión puede reiniciar la partida en curso.' });
    }
    pruneDisconnectedHumans(room);
    if (Object.keys(room.players).length < 2) return callback?.({ success: false, error: 'Necesitas al menos 2 jugadores.' });

    cleanupPartyRoomTimers(room);
    if (winMode) room.winMode = winMode;
    if (speedMs) room.speedMs = Math.max(1800, Math.min(7500, Number(speedMs) || 4600));
    if (typeof sharedPot === 'boolean') room.sharedPot = sharedPot;

    const winModeCfg = LOTERIA_WIN_MODES.find(m => m.id === room.winMode) || LOTERIA_WIN_MODES[0];
    const activePlayersCount = Math.max(2, Object.keys(room.players).length);
    if (room.sharedPot) {
      const perPlayerStake = Math.max(10, Math.min(250, Number(customStake) || winModeCfg.stake));
      room.stake = perPlayerStake;
      room.pot = perPlayerStake * activePlayersCount;
      room.reward = room.pot;
    } else {
      room.stake = winModeCfg.stake;
      room.pot = null;
      room.reward = Math.round(winModeCfg.reward * (1 + (activePlayersCount - 2) * 0.2));
    }
    room.xpWin = winModeCfg.xp;

    const deckIds = createShuffledLoteriaDeckIds();
    const firstId = deckIds[0];
    room.loteriaDeckIds = deckIds;
    room.calledIds = [firstId];
    room.winner = null;
    room.winReason = null;
    room.phase = 'playing';
    room.gameId = Date.now();

    for (const p of Object.values(room.players)) {
      if (!Array.isArray(p.tablaIds) || p.tablaIds.length !== 16) p.tablaIds = generateLoteriaTablaIds();
      p.markedIndices = [];
      if (p.isBot) {
        const idx = p.tablaIds.indexOf(firstId);
        if (idx !== -1 && Math.random() < 0.85) p.markedIndices.push(idx);
      }
    }

    room.lastAction = { id: Date.now(), type: 'deal', text: '¡Corre y se va corriendo con la Lotería!' };
    emitRoomState(roomId);
    broadcastRoomsList?.();
    callback?.({ success: true });

    let step = 1;
    room.callerInterval = setInterval(() => {
      const latest = rooms[roomId];
      if (!latest || latest.winner || latest.phase !== 'playing') {
        if (latest) cleanupPartyRoomTimers(latest);
        return;
      }
      if (step >= latest.loteriaDeckIds.length) {
        cleanupPartyRoomTimers(latest);
        latest.winner = 'empate';
        latest.winReason = 'Se cantaron las 54 cartas sin que nadie gritara ¡Lotería!';
        emitRoomState(roomId);
        return;
      }

      const nextCardId = latest.loteriaDeckIds[step++];
      latest.calledIds.push(nextCardId);

      let botClaimant = null;
      for (const p of Object.values(latest.players)) {
        if (!p.isBot) continue;
        const mIdx = p.tablaIds.indexOf(nextCardId);
        if (mIdx !== -1 && !p.markedIndices.includes(mIdx) && Math.random() < 0.85) {
          p.markedIndices.push(mIdx);
        }
        if (!botClaimant && checkLoteriaWin(p.markedIndices, latest.winMode)) {
          botClaimant = p;
        }
      }

      emitRoomState(roomId);

      if (botClaimant && !latest.botTimer) {
        latest.botTimer = setTimeout(() => {
          const rNow = rooms[roomId];
          if (!rNow || rNow.winner) return;
          cleanupPartyRoomTimers(rNow);
          rNow.winner = botClaimant.id;
          rNow.winReason = `¡${botClaimant.name} completó "${rNow.winMode}" y gritó ¡Lotería!!`;
          logEvent('match_winner', { roomId, gameType: 'loteria', winnerId: rNow.winner });
          emitRoomState(roomId);
        }, 900);
      }
    }, room.speedMs);
  });

  socket.on('toggleLoteriaMark', ({ roomId, cellIndex }, callback) => {
    const room = rooms[roomId];
    if (!room || room.gameType !== 'loteria' || room.phase !== 'playing' || room.winner) {
      return callback?.({ success: false, error: 'La partida no está activa.' });
    }
    const p = room.players[socket.id];
    const idx = Number(cellIndex);
    if (!p || Number.isNaN(idx) || idx < 0 || idx > 15) {
      return callback?.({ success: false, error: 'Casilla inválida.' });
    }
    const cardId = p.tablaIds[idx];
    if (!room.calledIds.includes(cardId)) {
      return callback?.({ success: false, error: '¡Esa carta todavía no sale en el cantador!' });
    }
    if (p.markedIndices.includes(idx)) {
      p.markedIndices = p.markedIndices.filter(i => i !== idx);
    } else {
      p.markedIndices.push(idx);
    }
    emitRoomState(roomId);
    callback?.({ success: true });
  });

  socket.on('claimLoteriaWin', ({ roomId }, callback) => {
    const room = rooms[roomId];
    if (!room || room.gameType !== 'loteria' || room.phase !== 'playing' || room.winner) {
      return callback?.({ success: false, error: 'La partida no está activa.' });
    }
    const p = room.players[socket.id];
    if (!p) return callback?.({ success: false, error: 'Jugador no encontrado.' });
    const allCalled = p.markedIndices.every(i => room.calledIds.includes(p.tablaIds[i]));
    if (!allCalled || !checkLoteriaWin(p.markedIndices, room.winMode)) {
      return callback?.({ success: false, error: 'Aún te falta completar el patrón con cartas ya cantadas.' });
    }

    cleanupPartyRoomTimers(room);
    room.winner = socket.id;
    room.winReason = `¡${p.name} gritó ¡LOTERÍA! antes que toda la mesa!`;
    logEvent('match_winner', { roomId, gameType: 'loteria', winnerId: socket.id });
    emitRoomState(roomId);
    callback?.({ success: true });
  });

  /* --- TEXAS HOLD'EM ONLINE --- */
  socket.on('startPokerRoom', ({ roomId }, callback) => {
    const room = rooms[roomId];
    if (!room || room.gameType !== 'poker') return callback?.({ success: false, error: 'Sala no válida.' });
    if (!room.players[socket.id]) return callback?.({ success: false, error: 'No perteneces a esta sala.' });
    if (room.hostId && room.hostId !== socket.id && room.phase !== 'lobby' && !room.winner) {
      return callback?.({ success: false, error: 'Solo el anfitrión puede reiniciar la partida en curso.' });
    }
    pruneDisconnectedHumans(room);
    if (Object.keys(room.players).length < 2) return callback?.({ success: false, error: 'Necesitas al menos 2 jugadores.' });

    cleanupPartyRoomTimers(room);
    room.winner = null;
    room.winReason = null;
    room.dealerId = null;
    room.gameId = Date.now();
    for (const p of Object.values(room.players)) p.stack = 500;
    broadcastRoomsList?.();
    dealPokerHandOnServer(room);
    callback?.({ success: true });
  });

  socket.on('pokerAction', ({ roomId, action, raiseExtra }, callback) => {
    const res = applyPokerActionOnServer(roomId, socket.id, action, raiseExtra);
    callback?.(res);
  });

  socket.on('nextPokerHand', ({ roomId }, callback) => {
    const room = rooms[roomId];
    if (!room || room.gameType !== 'poker' || !room.players[socket.id] || room.winner || room.phase !== 'showdown') {
      return callback?.({ success: false, error: 'No se puede iniciar siguiente mano ahora.' });
    }
    dealPokerHandOnServer(room);
    callback?.({ success: true });
  });
};

module.exports = {
  createBriscaDeckForPlayers,
  getBriscaPoints,
  resolveBriscaTrickMulti,
  chooseBriscaAIMoveMulti,
  createDominoSet,
  dealDominoGame,
  findDominoStarter,
  getChainEnds,
  getPlayableDominoSides,
  placeDominoTile,
  sumDominoPips,
  resolveBlockedDomino,
  chooseDominoAIMove,
  LOTERIA_WIN_MODES,
  createShuffledLoteriaDeckIds,
  generateLoteriaTablaIds,
  checkLoteriaWin,
  createEnglishDeck,
  evaluatePoker5,
  comparePokerHands,
  evaluateBestPokerHand,
  evaluateHoldemShowdown,
  decideHoldemAIMove,
  cleanupPartyRoomTimers,
  migratePartyPlayerId,
  listOpenRooms,
  sanitizePartyRoom,
  resumePartyRoom,
  autoPlayPartyTimeout,
  findAvailableBriscaCantos,
  registerMultiGameHandlers
};
