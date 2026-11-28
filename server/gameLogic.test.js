const test = require('node:test');
const assert = require('node:assert/strict');
const {
  SUITS,
  VALUES,
  generateDeck,
  isValidTercia,
  isValidCorrida,
  isValidMeld,
  canExtendMeld,
  findAllValidMelds,
  chooseExchangeCard,
  pickCardToDiscard,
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
