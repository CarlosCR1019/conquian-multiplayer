const test = require('node:test');
const assert = require('node:assert/strict');
const {
  SUITS,
  VALUES,
  CONQUIAN_VARIANTS,
  getConquianVariantConfig,
  generateDeck,
  isValidTercia,
  isValidCorrida,
  isValidMeld,
  canExtendMeld,
  findAllValidMelds,
  findExactMeldPartition,
  canDeclareConquian,
  validateTableRemeld,
  chooseExchangeCard,
  pickCardToDiscard,
  canPlayerDrawFromDeck,
  openDiscardOfferRound,
  consumeOpenDiscardState,
  recycleDiscardIntoDeck,
  resolveOfferPass,
  planAITurn
} = require('./gameLogic');

const c = (suit, value) => ({ id: `${suit}-${value}`, suit, value });

test('generateDeck creates 40 unique Spanish deck cards without 8 or 9', () => {
  const deck = generateDeck();
  assert.equal(deck.length, 40);
  const ids = new Set(deck.map(card => card.id));
  assert.equal(ids.size, 40);
  assert.ok(!deck.some(card => card.value === 8 || card.value === 9));
  for (const suit of SUITS) {
    for (const value of VALUES) {
      assert.ok(ids.has(`${suit}-${value}`));
    }
  }
});

test('isValidTercia validates 3 or 4 cards of same value and distinct suits', () => {
  assert.equal(isValidTercia([c('oros', 7), c('copas', 7), c('espadas', 7)]), true);
  assert.equal(isValidTercia([c('oros', 10), c('copas', 10), c('espadas', 10), c('bastos', 10)]), true);
  // Invalid cases
  assert.equal(isValidTercia([c('oros', 7), c('copas', 7)]), false);
  assert.equal(isValidTercia([c('oros', 7), c('oros', 7), c('copas', 7)]), false);
  assert.equal(isValidTercia([c('oros', 7), c('copas', 7), c('espadas', 6)]), false);
});

test('isValidCorrida validates Spanish sequence including 7-10-11-12', () => {
  assert.equal(isValidCorrida([c('oros', 1), c('oros', 2), c('oros', 3)]), true);
  assert.equal(isValidCorrida([c('copas', 10), c('copas', 6), c('copas', 7)]), true);
  assert.equal(isValidCorrida([c('espadas', 7), c('espadas', 10), c('espadas', 11), c('espadas', 12)]), true);
  // Invalid cases
  assert.equal(isValidCorrida([c('oros', 6), c('oros', 7), c('oros', 11)]), false);
  assert.equal(isValidCorrida([c('oros', 1), c('copas', 2), c('oros', 3)]), false);
  assert.equal(isValidCorrida([c('bastos', 4), c('bastos', 5)]), false);
});

test('isValidMeld returns sorted cards and type', () => {
  const resCorrida = isValidMeld([c('bastos', 11), c('bastos', 7), c('bastos', 10)]);
  assert.equal(resCorrida.valid, true);
  assert.equal(resCorrida.type, 'corrida');
  assert.deepEqual(resCorrida.sortedCards.map(x => x.value), [7, 10, 11]);

  const resTercia = isValidMeld([c('bastos', 5), c('oros', 5), c('copas', 5)]);
  assert.equal(resTercia.valid, true);
  assert.equal(resTercia.type, 'tercia');
  assert.deepEqual(resTercia.sortedCards.map(x => x.suit), ['oros', 'copas', 'bastos']);
});

test('canExtendMeld validates extending tercias and corridas', () => {
  const tercia = [c('oros', 3), c('copas', 3), c('espadas', 3)];
  assert.equal(canExtendMeld(tercia, c('bastos', 3)).valid, true);
  assert.equal(canExtendMeld(tercia, c('oros', 3)).valid, false);
  assert.equal(canExtendMeld(tercia, c('bastos', 4)).valid, false);

  const corrida = [c('oros', 6), c('oros', 7), c('oros', 10)];
  assert.equal(canExtendMeld(corrida, c('oros', 5)).valid, true);
  assert.equal(canExtendMeld(corrida, c('oros', 11)).valid, true);
  assert.equal(canExtendMeld(corrida, c('oros', 12)).valid, false);
  assert.equal(canExtendMeld(corrida, c('copas', 5)).valid, false);
});

test('findAllValidMelds finds melds with and without requiredCard and prioritizes longest', () => {
  const hand = [
    c('oros', 5), c('oros', 6), c('oros', 7),
    c('copas', 10), c('espadas', 10), c('bastos', 10),
    c('bastos', 2)
  ];
  const all = findAllValidMelds(hand);
  assert.ok(all.length >= 2);

  const req = c('oros', 10);
  const withReq = findAllValidMelds(hand, req);
  // Longest meld using oros-10 is the 4-card corrida or 4-card tercia (both length 4)
  assert.ok(withReq.length >= 2);
  assert.equal(withReq[0].cards.length, 4);
  assert.ok(withReq.every(m => m.cards.some(x => x.id === 'oros-10')));
});

test('Hard AI chooseExchangeCard and pickCardToDiscard avoid dangerous cards and preserve pairs/runs', () => {
  const hand = [
    c('oros', 5),
    c('oros', 6),
    c('copas', 7),
    c('espadas', 7),
    c('bastos', 12) // isolated card
  ];
  const ex = chooseExchangeCard(hand, 'hard');
  assert.equal(ex.id, 'bastos-12');

  const room = {
    difficulty: 'hard',
    discard: [],
    table: [
      {
        ownerId: 'human',
        cards: [c('oros', 2), c('oros', 3), c('oros', 4)] // oros-5 is dangerous!
      }
    ]
  };
  const handWithDangerous = [
    c('oros', 5), // dangerous for human corrida!
    c('copas', 1), // isolated safe card
    c('espadas', 11),
    c('espadas', 12)
  ];
  const discarded = pickCardToDiscard('bot_1', room, handWithDangerous, 'hard');
  assert.notEqual(discarded.id, 'oros-5');
  assert.equal(discarded.id, 'copas-1');
});

test('planAITurn uses discard or deck to form or extend melds', () => {
  const room = {
    difficulty: 'hard',
    players: {
      human: { id: 'human', hand: [] },
      bot_1: {
        id: 'bot_1',
        hand: [c('oros', 1), c('oros', 2), c('bastos', 12), c('copas', 4), c('espadas', 7)]
      }
    },
    deck: [c('copas', 1)],
    discard: [c('oros', 3)],
    table: []
  };
  const plan = planAITurn(room, 'bot_1');
  assert.equal(plan.usedDiscard, true);
  assert.ok(plan.meldAction);
  assert.equal(plan.meldAction.type, 'new');
  assert.equal(plan.meldAction.meldType, 'corrida');
  assert.deepEqual(plan.meldAction.cards.map(x => x.id), ['oros-1', 'oros-2', 'oros-3']);
  assert.ok(plan.discardCard);
});

test('findExactMeldPartition & canDeclareConquian solve screenshot bug case (2 cuartetos + 4 espadas)', () => {
  const tableCards = [
    c('oros', 2), c('copas', 2), c('espadas', 2), c('bastos', 2),
    c('oros', 3), c('copas', 3), c('espadas', 3), c('bastos', 3)
  ];
  const handCards = [c('espadas', 4)];

  const partition = findExactMeldPartition([...tableCards, ...handCards]);
  assert.ok(partition);
  assert.equal(partition.length, 3);
  assert.equal(partition.reduce((s, m) => s + m.cards.length, 0), 9);

  const conq = canDeclareConquian(tableCards, handCards, null);
  assert.equal(conq.valid, true);
  assert.equal(conq.useTopDiscard, false);
  assert.equal(conq.melds.length, 3);
});

test('canDeclareConquian wins by taking 9th card from discard and splitting existing melds', () => {
  const tableCards = [
    c('oros', 2), c('copas', 2), c('espadas', 2), c('bastos', 2),
    c('oros', 3), c('copas', 3), c('espadas', 3), c('bastos', 3)
  ];
  const conq = canDeclareConquian(tableCards, [], c('espadas', 4));
  assert.equal(conq.valid, true);
  assert.equal(conq.useTopDiscard, true);
  assert.equal(conq.melds.length, 3);
});

test('validateTableRemeld allows splitting a 4-card corrida to form a new tercia', () => {
  const tableCards = [c('oros', 4), c('oros', 5), c('oros', 6), c('oros', 7)];
  const remeld = validateTableRemeld(tableCards, [c('copas', 7)], c('espadas', 7));
  assert.equal(remeld.valid, true);
  assert.equal(remeld.melds.length, 2);
});

test('findExactMeldPartition returns null for unpartitionable 9 cards', () => {
  const cards = [
    c('oros', 1), c('oros', 2), c('oros', 3),
    c('copas', 5), c('copas', 6), c('copas', 7),
    c('espadas', 10), c('bastos', 12), c('oros', 11)
  ];
  assert.equal(findExactMeldPartition(cards), null);
});

test('4P offer round blocks deck draw until every other player passes and then burns the card', () => {
  const room = {
    phase: 'playing',
    gameMode: 'classic',
    winner: null,
    currentTurn: 'p1',
    hasDrawn: true,
    mustDiscard: false,
    discardOpen: true,
    discardPendingQueue: [],
    nextDrawerId: null,
    deck: [c('oros', 12)],
    discard: [c('copas', 7)],
    players: {
      p1: { id: 'p1', name: 'P1', hand: [] },
      p2: { id: 'p2', name: 'P2', hand: [] },
      p3: { id: 'p3', name: 'P3', hand: [] },
      p4: { id: 'p4', name: 'P4', hand: [] }
    }
  };

  openDiscardOfferRound(room, 'p1');
  assert.equal(room.discardOpen, true);
  assert.deepEqual(room.discardPendingQueue, ['p2', 'p3', 'p4']);
  assert.equal(room.nextDrawerId, 'p2');
  assert.equal(room.currentTurn, 'p2');
  assert.equal(canPlayerDrawFromDeck(room, 'p2'), false);

  const r2 = resolveOfferPass(room, 'p2');
  assert.equal(r2.burned, false);
  assert.equal(room.currentTurn, 'p3');
  assert.equal(canPlayerDrawFromDeck(room, 'p3'), false);

  const r3 = resolveOfferPass(room, 'p3');
  assert.equal(r3.burned, false);
  assert.equal(room.currentTurn, 'p4');
  assert.equal(canPlayerDrawFromDeck(room, 'p4'), false);

  const r4 = resolveOfferPass(room, 'p4');
  assert.equal(r4.burned, true);
  assert.equal(r4.drawGame, false);
  assert.equal(r4.nextTurn, 'p2');
  assert.equal(room.discardOpen, false);
  assert.deepEqual(room.discardPendingQueue, []);
  assert.equal(room.nextDrawerId, null);
  assert.equal(room.currentTurn, 'p2');
  assert.equal(canPlayerDrawFromDeck(room, 'p2'), true);
});

test('4P paid discard starts clockwise offer round and taking restarts from taker', () => {
  const room = {
    phase: 'playing',
    gameMode: 'classic',
    winner: null,
    currentTurn: 'p1',
    hasDrawn: false,
    mustDiscard: true,
    discardOpen: false,
    discardPendingQueue: [],
    nextDrawerId: null,
    deck: [c('oros', 10)],
    discard: [c('bastos', 4)],
    players: {
      p1: { id: 'p1', name: 'P1', hand: [] },
      p2: { id: 'p2', name: 'P2', hand: [] },
      p3: { id: 'p3', name: 'P3', hand: [] },
      p4: { id: 'p4', name: 'P4', hand: [] }
    }
  };

  openDiscardOfferRound(room, 'p1');
  assert.deepEqual(room.discardPendingQueue, ['p2', 'p3', 'p4']);
  assert.equal(room.currentTurn, 'p2');

  resolveOfferPass(room, 'p2');
  assert.equal(room.currentTurn, 'p3');
  assert.equal(canPlayerDrawFromDeck(room, 'p3'), false);

  // P3 consumes open card and later pays a new card
  room.discard.pop();
  consumeOpenDiscardState(room);
  assert.equal(room.discardOpen, false);

  room.discard.push(c('espadas', 6));
  openDiscardOfferRound(room, 'p3');
  assert.deepEqual(room.discardPendingQueue, ['p4', 'p1', 'p2']);
  assert.equal(room.nextDrawerId, 'p4');
  assert.equal(room.currentTurn, 'p4');
  assert.equal(canPlayerDrawFromDeck(room, 'p4'), false);
});

test('2P offer round still allows opponent to draw from deck immediately', () => {
  const room = {
    phase: 'playing',
    gameMode: 'classic',
    winner: null,
    currentTurn: 'p1',
    hasDrawn: true,
    mustDiscard: false,
    deck: [c('oros', 1)],
    discard: [c('copas', 5)],
    players: {
      p1: { id: 'p1', name: 'P1', hand: [] },
      p2: { id: 'p2', name: 'P2', hand: [] }
    }
  };

  openDiscardOfferRound(room, 'p1');
  assert.deepEqual(room.discardPendingQueue, ['p2']);
  assert.equal(room.nextDrawerId, 'p2');
  assert.equal(room.currentTurn, 'p2');
  assert.equal(canPlayerDrawFromDeck(room, 'p2'), true);
});

test('planAITurn passes offer without drawing when blocked by 4P offer queue and ignores burned discard', () => {
  const blockedRoom = {
    difficulty: 'medium',
    gameMode: 'classic',
    currentTurn: 'bot_1',
    nextDrawerId: 'bot_1',
    discardOpen: true,
    discardPendingQueue: ['bot_1', 'bot_2', 'p1'],
    deck: [c('oros', 2)],
    discard: [c('bastos', 12)],
    table: [],
    players: {
      p1: { id: 'p1', hand: [c('oros', 1)] },
      bot_1: { id: 'bot_1', hand: [c('copas', 3), c('espadas', 5), c('oros', 7)] },
      bot_2: { id: 'bot_2', hand: [c('copas', 1)] }
    }
  };

  const passPlan = planAITurn(blockedRoom, 'bot_1');
  assert.equal(passPlan.passOfferOnly, true);
  assert.equal(passPlan.drawnCard, null);

  const burnedRoom = {
    ...blockedRoom,
    discardOpen: false,
    discardPendingQueue: [],
    nextDrawerId: null,
    discard: [c('oros', 4)],
    players: {
      ...blockedRoom.players,
      bot_1: { id: 'bot_1', hand: [c('oros', 2), c('oros', 3), c('bastos', 10)] }
    }
  };
  const drawPlan = planAITurn(burnedRoom, 'bot_1');
  assert.equal(drawPlan.usedDiscard, false);
  assert.equal(drawPlan.passOfferOnly, undefined);
  assert.equal(drawPlan.drawnCard.id, 'oros-2');
});

test('recycleDiscardIntoDeck and resolveOfferPass recycle burned discard once before empate', () => {
  const room = {
    phase: 'playing',
    gameMode: 'classic',
    winner: null,
    currentTurn: 'p1',
    nextDrawerId: 'p2',
    discardOpen: true,
    discardPendingQueue: ['p4'],
    deckRecycles: 0,
    deck: [],
    discard: [c('oros', 4), c('copas', 7), c('bastos', 10)],
    players: {
      p1: { id: 'p1', name: 'P1', hand: [] },
      p2: { id: 'p2', name: 'P2', hand: [] },
      p3: { id: 'p3', name: 'P3', hand: [] },
      p4: { id: 'p4', name: 'P4', hand: [] }
    }
  };

  // First exhaustion recycles the 3 discard cards into deck instead of declaring empate
  const firstPass = resolveOfferPass(room, 'p4');
  assert.equal(firstPass.burned, true);
  assert.equal(firstPass.drawGame, false);
  assert.equal(firstPass.recycled, true);
  assert.equal(firstPass.recycledCount, 3);
  assert.equal(firstPass.nextTurn, 'p2');
  assert.equal(room.deck.length, 3);
  assert.equal(room.discard.length, 0);
  assert.equal(room.deckRecycles, 1);
  assert.equal(room.winner, null);

  // Second exhaustion (deckRecycles === 1) cannot recycle again and declares empate
  room.deck = [];
  room.discard = [c('espadas', 5)];
  room.discardOpen = true;
  room.discardPendingQueue = ['p3'];
  room.nextDrawerId = 'p4';

  const secondPass = resolveOfferPass(room, 'p3');
  assert.equal(secondPass.burned, true);
  assert.equal(secondPass.recycled, false);
  assert.equal(secondPass.drawGame, true);
  assert.equal(room.winner, 'empate');

  // Helper itself refuses when deck still has cards
  assert.equal(recycleDiscardIntoDeck({ deck: [c('oros', 1)], discard: [c('oros', 2)], deckRecycles: 0 }).recycled, false);
});

test('getConquianVariantConfig and canDeclareConquian support 10-card Conquian variant', () => {
  const classic = getConquianVariantConfig('unknown-variant');
  assert.equal(classic.id, CONQUIAN_VARIANTS.classic9.id);
  assert.equal(classic.handSize, 8);
  assert.equal(classic.winTarget, 9);

  const tenCfg = getConquianVariantConfig('ten10');
  assert.equal(tenCfg.id, 'ten10');
  assert.equal(tenCfg.handSize, 9);
  assert.equal(tenCfg.winTarget, 10);

  // 9 cards on table (3-card tercia + 3-card corrida + 3-card corrida = 9) is invalid for ten10 without 10th card
  const own9 = [
    c('oros', 1), c('copas', 1), c('espadas', 1),
    c('copas', 2), c('copas', 3), c('copas', 4),
    c('bastos', 5), c('bastos', 6), c('bastos', 7)
  ];
  assert.equal(canDeclareConquian(own9, [], null, 10).valid, false);

  // Taking bastos-10 from topDiscard completes 10 cards (bastos 5-6-7-10 + oros/copas/espadas)
  const win10 = canDeclareConquian(own9, [], c('bastos', 10), 10);
  assert.equal(win10.valid, true);
  assert.equal(win10.useTopDiscard, true);
  assert.equal(win10.melds.reduce((sum, m) => sum + m.cards.length, 0), 10);
});
