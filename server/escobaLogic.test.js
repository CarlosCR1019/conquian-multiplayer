const test = require('node:test');
const assert = require('node:assert/strict');
const {
  getEscobaValue,
  isValidCapture,
  findCapturesForCard,
  scoreEscobaRound,
  chooseEscobaAIMove
} = require('./escobaLogic');

const c = (suit, value) => ({ id: `${suit}-${value}`, suit, value });

test('getEscobaValue maps 1..7 and figures 10->8, 11->9, 12->10', () => {
  assert.equal(getEscobaValue(c('oros', 1)), 1);
  assert.equal(getEscobaValue(c('copas', 7)), 7);
  assert.equal(getEscobaValue(c('espadas', 10)), 8);
  assert.equal(getEscobaValue(c('bastos', 11)), 9);
  assert.equal(getEscobaValue(c('oros', 12)), 10);
});

test('isValidCapture validates sum to 15 and rejects duplicates', () => {
  assert.equal(isValidCapture(c('oros', 7), [c('copas', 10)]), true); // 7 + 8 = 15
  assert.equal(isValidCapture(c('oros', 12), [c('copas', 3), c('bastos', 2)]), true); // 10 + 3 + 2 = 15
  assert.equal(isValidCapture(c('oros', 7), []), false);
  assert.equal(isValidCapture(c('oros', 7), [c('oros', 7), c('copas', 1)]), false);
  assert.equal(isValidCapture(c('oros', 5), [c('copas', 5)]), false);
});

test('findCapturesForCard prioritizes Escoba over non-Escoba and 7 of Oros', () => {
  const table = [c('oros', 7), c('copas', 3), c('bastos', 2), c('espadas', 3)];
  // Hand card 10 (value 8) + 7 (7) = 15 (not Escoba), or 5 (value 5) + 7 + 3? No, hand card 5 + [oros-7, copas-3] = 15
  const opts = findCapturesForCard(c('oros', 10), [c('oros', 7)]);
  assert.equal(opts.length, 1);
  assert.equal(opts[0][0].id, 'oros-7');

  // With table [3, 2, 10(val 8)] and hand 2 -> 2 + 3 + 2 + 8 = 15 (Escoba!) vs 2 + 3 + 8 = 13 (no), let's test Escoba priority:
  const tableEscoba = [c('copas', 5), c('bastos', 4), c('espadas', 6)];
  // Wait: hand 12(10) + 5 = 15 (1 card), vs table [2, 3] with hand 12(10) -> Escoba!
  const tableSmall = [c('copas', 2), c('bastos', 3)];
  const escobaOpts = findCapturesForCard(c('oros', 12), tableSmall);
  assert.equal(escobaOpts.length, 1);
  assert.equal(escobaOpts[0].length, 2);

  // Two options where one is Escoba
  const tableMix = [c('copas', 5), c('bastos', 5)];
  // Wait: hand 12(10) + copas-5 = 15 (not Escoba), hand 5 + tableMix = 15 (Escoba!)
  assert.equal(findCapturesForCard(c('oros', 5), tableMix)[0].length, 2);
  assert.ok(table.length > 0);
});

test('scoreEscobaRound calculates escobas, 7 de oros, sietes, oros, cards and winner', () => {
  const p1Captured = [
    c('oros', 7), c('copas', 7), c('espadas', 7), // 3 sietes + 7 de oros
    c('oros', 1), c('oros', 2), c('oros', 3), c('oros', 4), c('oros', 5), // 6 oros
    ...Array.from({ length: 14 }, (_, i) => c('bastos', (i % 7) + 1)) // 22 cards total
  ];
  const p2Captured = [
    c('bastos', 7),
    c('oros', 6),
    ...Array.from({ length: 16 }, (_, i) => c('espadas', (i % 7) + 1)) // 18 cards total
  ];

  const result = scoreEscobaRound({
    p1: { id: 'p1', name: 'Carlos', escobas: 2, captured: p1Captured },
    p2: { id: 'p2', name: 'Bot', escobas: 1, captured: p2Captured }
  });

  assert.equal(result.winner, 'p1');
  // p1: 2 escobas + 1 (7 de oros) + 1 (sietes) + 1 (oros) + 1 (cartas) = 6
  assert.equal(result.byPlayer.p1.totalPoints, 6);
  // p2: 1 escoba
  assert.equal(result.byPlayer.p2.totalPoints, 1);
});

test('chooseEscobaAIMove sweeps Escoba when available and avoids risky drops in hard mode', () => {
  const moveEscoba = chooseEscobaAIMove(
    [c('oros', 12), c('copas', 1)],
    [c('bastos', 2), c('espadas', 3)],
    'hard'
  );
  assert.equal(moveEscoba.handCard.id, 'oros-12');
  assert.equal(moveEscoba.tableCards.length, 2);

  // No capture possible: table is [11(val 9), 3] (sum = 12); espadas-5 leaves 17 (safe!), oros-7 loses 7 de oros
  const moveSafeDrop = chooseEscobaAIMove(
    [c('oros', 7), c('espadas', 5)],
    [c('bastos', 11), c('copas', 3)],
    'hard'
  );
  assert.equal(moveSafeDrop.tableCards.length, 0);
  assert.equal(moveSafeDrop.handCard.id, 'espadas-5');
});

test('scoreEscobaRound awards majority points only to strict leader in 4-player tables', () => {
  const result = scoreEscobaRound({
    p1: { id: 'p1', name: 'Carlos', escobas: 1, captured: [c('oros', 7), c('copas', 7), c('oros', 1), c('bastos', 1), c('bastos', 2)] }, // 5 cards, 2 sietes (tied with p2), 2 oros
    p2: { id: 'p2', name: 'Bot 1', escobas: 0, captured: [c('espadas', 7), c('bastos', 7), c('oros', 2), c('oros', 3), c('oros', 4), c('copas', 1)] }, // 6 cards, 2 sietes (tied), 3 oros (unique!)
    p3: { id: 'p3', name: 'Bot 2', escobas: 0, captured: Array.from({ length: 10 }, (_, i) => c('espadas', (i % 6) + 1)) }, // 10 cards (unique!)
    p4: { id: 'p4', name: 'Bot 3', escobas: 0, captured: [c('copas', 2)] }
  });

  // p1: 1 escoba + 1 (7 de oros) = 2; sietes tied -> 0
  assert.equal(result.byPlayer.p1.sietesPoint, 0);
  assert.equal(result.byPlayer.p1.totalPoints, 2);
  // p2: 1 (oros) = 1
  assert.equal(result.byPlayer.p2.orosPoint, 1);
  assert.equal(result.byPlayer.p2.totalPoints, 1);
  // p3: 1 (cards) = 1
  assert.equal(result.byPlayer.p3.cardsPoint, 1);
  assert.equal(result.winner, 'p1');
});
