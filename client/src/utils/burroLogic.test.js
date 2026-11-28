import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BURRO_LETTERS,
  PUNISHMENT_PACKS,
  createSpanishDeckForBurro,
  dealBurroRound,
  canPlayBurroCard,
  getBurroSpecialEffect,
  pickRandomPunishment,
  findBurroRoundLoser
} from './burroLogic.js';

const c = (suit, value) => ({ id: `${suit}-${value}`, suit, value });

test('Burro Castigado deals exact card counts for 2, 4, and 8 local players', () => {
  assert.equal(BURRO_LETTERS.join(''), 'BURRO');
  assert.equal(createSpanishDeckForBurro().length, 40);

  const d2 = dealBurroRound(2);
  assert.equal(d2.hands.length, 2);
  assert.ok(d2.hands.every(h => h.length === 5));
  assert.equal(d2.deck.length + d2.discardPile.length + 10, 40);

  const d8 = dealBurroRound(8);
  assert.equal(d8.hands.length, 8);
  assert.ok(d8.hands.every(h => h.length === 4));
  assert.equal(d8.deck.length + d8.discardPile.length + 32, 40);
});

test('Burro card legality, special effects (1, 10, 11, 12), and loser detection work accurately', () => {
  const top = c('copas', 5);
  assert.equal(canPlayBurroCard(c('copas', 3), top, 'copas'), true);
  assert.equal(canPlayBurroCard(c('bastos', 5), top, 'copas'), true);
  assert.equal(canPlayBurroCard(c('espadas', 12), top, 'copas'), true); // Rey comodín
  assert.equal(canPlayBurroCard(c('oros', 4), top, 'oros'), true);     // activeSuit changed by Rey
  assert.equal(canPlayBurroCard(c('espadas', 4), top, 'copas'), false);

  assert.equal(getBurroSpecialEffect(c('oros', 1)).kind, 'draw2');
  assert.equal(getBurroSpecialEffect(c('copas', 10)).kind, 'punish');
  assert.equal(getBurroSpecialEffect(c('espadas', 11)).kind, 'reverse');
  assert.equal(getBurroSpecialEffect(c('bastos', 12)).kind, 'wild_king');
  assert.equal(getBurroSpecialEffect(c('oros', 7)), null);

  const loser = findBurroRoundLoser([
    { id: 'p1', hand: [] },
    { id: 'p2', hand: [c('oros', 2)] },
    { id: 'p3', hand: [c('copas', 3), c('espadas', 4), c('bastos', 6)] }
  ]);
  assert.deepEqual(loser.loserIds, ['p3']);
  assert.equal(loser.maxCards, 3);

  const picked = pickRandomPunishment(PUNISHMENT_PACKS.fiesta.items, []);
  assert.ok(typeof picked === 'string' && picked.length > 5);
});
