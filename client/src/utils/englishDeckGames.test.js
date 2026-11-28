import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createEnglishDeck,
  calculateSieteYMedioOutcome,
  shouldSieteDealerDraw,
  evaluateBlackjackHand,
  calculateBlackjackOutcome,
  evaluatePoker5,
  evaluateBestPokerHand,
  comparePokerHands,
  evaluateJacksOrBetter,
  dealKlondike,
  canMoveToFoundation,
  canMoveToTableau,
  getBriscaPoints,
  resolveBriscaTrick,
  createBriscaDeckForPlayers,
  resolveBriscaTrickMulti,
  evaluateHoldemShowdown
} from './englishDeckGames.js';

const e = (suit, rank) => ({ id: `${suit}-${rank}`, suit, rank });
const s = (suit, value) => ({ id: `${suit}-${value}`, suit, value });

test('createEnglishDeck returns 52 unique cards', () => {
  const deck = createEnglishDeck();
  assert.equal(deck.length, 52);
  assert.equal(new Set(deck.map(c => c.id)).size, 52);
});

test('Siete y Medio exact payouts, 2.5x Real, push, bust, and dealer draw rule', () => {
  // 7.5 Real (2 cards: 7 + figure) pays 2.5x
  const realWin = calculateSieteYMedioOutcome([s('oros', 7), s('copas', 12)], [s('bastos', 7)], 100);
  assert.equal(realWin.won, true);
  assert.equal(realWin.isReal, true);
  assert.equal(realWin.payout, 250);
  assert.equal(realWin.netProfit, 150);

  // Normal win pays 2x
  const normWin = calculateSieteYMedioOutcome([s('oros', 6), s('copas', 1)], [s('bastos', 6)], 50);
  assert.equal(normWin.payout, 100);
  assert.equal(normWin.netProfit, 50);

  // Push refunds exact bet
  const push = calculateSieteYMedioOutcome([s('oros', 6)], [s('copas', 6)], 50);
  assert.equal(push.draw, true);
  assert.equal(push.payout, 50);
  assert.equal(push.netProfit, 0);

  // Bust loses bet
  const bust = calculateSieteYMedioOutcome([s('oros', 7), s('copas', 2)], [s('bastos', 5)], 50);
  assert.equal(bust.won, false);
  assert.equal(bust.payout, 0);
  assert.equal(bust.netProfit, -50);

  // Dealer stops if already ahead of player (even below 5.5)
  assert.equal(shouldSieteDealerDraw(4, 5), false);
  assert.equal(shouldSieteDealerDraw(6, 5), true);
  assert.equal(shouldSieteDealerDraw(5, 5), true);
  assert.equal(shouldSieteDealerDraw(6.5, 6.5), false);
});

test('Blackjack handles multiple aces, natural 21 (2.5x), bust, and push', () => {
  const aces = evaluateBlackjackHand([e('spades', 14), e('hearts', 14), e('clubs', 9)]);
  assert.equal(aces.total, 21);
  assert.equal(aces.isBust, false);

  const bj = calculateBlackjackOutcome([e('spades', 14), e('hearts', 13)], [e('clubs', 10), e('diamonds', 10)], 100);
  assert.equal(bj.isBlackjack, true);
  assert.equal(bj.payout, 250);
  assert.equal(bj.netProfit, 150);

  const push = calculateBlackjackOutcome([e('spades', 10), e('hearts', 8)], [e('clubs', 9), e('diamonds', 9)], 40);
  assert.equal(push.draw, true);
  assert.equal(push.payout, 40);
});

test('Poker evaluator handles Royal Flush, Wheel Straight A-2-3-4-5, and 7-card best hand', () => {
  const royal = evaluatePoker5([e('spades', 14), e('spades', 13), e('spades', 12), e('spades', 11), e('spades', 10)]);
  assert.equal(royal.category, 9);

  const wheel = evaluatePoker5([e('spades', 14), e('hearts', 2), e('clubs', 3), e('diamonds', 4), e('spades', 5)]);
  assert.equal(wheel.category, 4);
  assert.equal(wheel.tiebreakers[0], 5);

  const fullHouse = evaluateBestPokerHand([
    e('spades', 13), e('hearts', 13), e('clubs', 13),
    e('diamonds', 7), e('spades', 7), e('hearts', 2), e('clubs', 4)
  ]);
  const flush = evaluatePoker5([e('hearts', 14), e('hearts', 9), e('hearts', 7), e('hearts', 4), e('hearts', 2)]);
  assert.equal(fullHouse.category, 6);
  assert.ok(comparePokerHands(fullHouse, flush) > 0);
});

test('Video Poker Jacks or Better paytable pays J+ pairs and rejects 9s', () => {
  const jacks = evaluateJacksOrBetter([e('spades', 11), e('hearts', 11), e('clubs', 2), e('diamonds', 5), e('spades', 9)]);
  assert.equal(jacks.multiplier, 1);

  const nines = evaluateJacksOrBetter([e('spades', 9), e('hearts', 9), e('clubs', 2), e('diamonds', 5), e('spades', 7)]);
  assert.equal(nines.multiplier, 0);

  const royal = evaluateJacksOrBetter([e('hearts', 10), e('hearts', 11), e('hearts', 12), e('hearts', 13), e('hearts', 14)]);
  assert.equal(royal.multiplier, 250);
});

test('Klondike solitaire deal totals 52 cards and validates foundation/tableau moves', () => {
  const state = dealKlondike();
  const tableauCount = state.columns.reduce((sum, col) => sum + col.length, 0);
  assert.equal(tableauCount, 28);
  assert.equal(state.stock.length, 24);

  assert.equal(canMoveToFoundation(e('spades', 14), []), true);
  assert.equal(canMoveToFoundation(e('spades', 2), [e('spades', 14)]), true);
  assert.equal(canMoveToFoundation(e('hearts', 2), [e('spades', 14)]), false);

  assert.equal(canMoveToTableau(e('spades', 13), []), true);
  assert.equal(canMoveToTableau(e('hearts', 6), [{ ...e('spades', 7), faceUp: true }]), true);
  assert.equal(canMoveToTableau(e('clubs', 6), [{ ...e('spades', 7), faceUp: true }]), false);
});

test('Brisca deck sums to 120 points and trump suit beats lead card', () => {
  let total = 0;
  for (const suit of ['oros', 'copas', 'espadas', 'bastos']) {
    for (const val of [1, 2, 3, 4, 5, 6, 7, 10, 11, 12]) {
      total += getBriscaPoints(s(suit, val));
    }
  }
  assert.equal(total, 120);

  const trumpWin = resolveBriscaTrick(s('oros', 1), s('bastos', 2), 'bastos');
  assert.equal(trumpWin.winner, 'follow');
  assert.equal(trumpWin.points, 11);

  const sameSuit = resolveBriscaTrick(s('copas', 3), s('copas', 1), 'oros');
  assert.equal(sameSuit.winner, 'follow');
  assert.equal(sameSuit.points, 21);
});

test('Multi-bot Brisca (3P/4P) and multi-way Holdem showdown work accurately', () => {
  const deck3P = createBriscaDeckForPlayers(3);
  assert.equal(deck3P.length, 39);
  assert.equal(deck3P.reduce((sum, c) => sum + getBriscaPoints(c), 0), 120);

  const deck4P = createBriscaDeckForPlayers(4);
  assert.equal(deck4P.length, 40);

  const trick = resolveBriscaTrickMulti([
    { actorId: 'player', card: s('copas', 1) },    // 11 pts
    { actorId: 'bot_1', card: s('bastos', 3) },    // 10 pts off-suit
    { actorId: 'bot_2', card: s('oros', 2) },      // trump 0 pts -> wins!
    { actorId: 'bot_3', card: s('espadas', 12) }   // 4 pts
  ], 'oros');
  assert.equal(trick.winnerId, 'bot_2');
  assert.equal(trick.points, 25);

  const sd = evaluateHoldemShowdown([
    { id: 'player', hand: [e('spades', 14), e('hearts', 14)] },
    { id: 'bot_1', hand: [e('diamonds', 13), e('clubs', 13)] },
    { id: 'bot_2', hand: [e('clubs', 2), e('diamonds', 7)] }
  ], [
    e('spades', 9), e('hearts', 5), e('clubs', 10), e('diamonds', 4), e('spades', 3)
  ]);
  assert.deepEqual(sd.winnerIds, ['player']);
});
