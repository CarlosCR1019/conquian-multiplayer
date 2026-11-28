import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_RESCUE_AMOUNT,
  applyPayoutCredit,
  applyStakeDebit,
  createLedgerTracker,
  formatEconomySummary,
  shouldAwardOnlineMatch,
  shouldChargeOnlineMatch
} from './bettingLedger.js';
import {
  JACKS_OR_BETTER_PAYTABLE,
  calculateBlackjackOutcome,
  calculateSieteYMedioOutcome,
  canSplitBlackjackHand,
  evaluateJacksOrBetter,
  getHiLoMultipliers
} from './englishDeckGames.js';

const ec = (suit, rank) => ({ id: `${suit}-${rank}`, suit, rank });
const sc = (suit, value) => ({ id: `${suit}-${value}`, suit, value });

test('Ledger conservation handles rescues, exact stake boundaries, and zero drift', () => {
  assert.equal(DEFAULT_RESCUE_AMOUNT, 500);

  // Boundary: exact balance == stake -> no rescue
  const exact = applyStakeDebit(50, 50);
  assert.equal(exact.needsRescue, false);
  assert.equal(exact.rescued, 0);
  assert.equal(exact.nextBalance, 0);

  // Boundary: balance == stake - 1 -> rescue triggered before debit
  const under = applyStakeDebit(49, 50);
  assert.equal(under.needsRescue, true);
  assert.equal(under.rescued, 500);
  assert.equal(under.nextBalance, 499);

  // Boundary: 0 coins -> rescued +500 - 250 = 250
  const zero = applyStakeDebit(0, 250);
  assert.equal(zero.rescued, 500);
  assert.equal(zero.nextBalance, 250);

  const tracker = createLedgerTracker(500);
  tracker.debit(100, { game: 'blackjack' });
  tracker.credit(250, { game: 'blackjack' }); // +150 net -> 650
  tracker.debit(200, { game: 'siete' });
  tracker.credit(0, { game: 'siete' }); // -> 450
  tracker.debit(500, { game: 'conquian' }); // rescues +500 -> 450
  tracker.credit(500, { game: 'conquian', reason: 'empate' }); // -> 950

  assert.equal(tracker.snapshot().balance, 950);
  assert.equal(tracker.verifyInvariant().ok, true);
  assert.equal(tracker.verifyInvariant().drift, 0);
  assert.deepEqual(formatEconomySummary(100, 250), { committed: 100, payout: 250, netProfit: 150 });
  assert.deepEqual(applyPayoutCredit(100, 150), { nextBalance: 250, credited: 150 });
});

test('Online match charge/award guards prevent lobby charge, double charge, and double award', () => {
  const lobbyRoom = { id: 'R1', gameId: null, phase: 'lobby', winner: null };
  assert.equal(shouldChargeOnlineMatch(lobbyRoom, null), false);
  assert.equal(shouldAwardOnlineMatch(lobbyRoom, null), false);

  const activeRoom = { id: 'R1', gameId: 1001, phase: 'playing', winner: null };
  assert.equal(shouldChargeOnlineMatch(activeRoom, null), true);
  // Same gameId on reconnect/second roomUpdated must NOT double charge
  assert.equal(shouldChargeOnlineMatch(activeRoom, '1001'), false);
  assert.equal(shouldAwardOnlineMatch(activeRoom, null), false);

  const wonRoom = { id: 'R1', gameId: 1001, phase: 'playing', winner: 'sock1' };
  // Never charge an already-finished snapshot on rejoin, award once
  assert.equal(shouldChargeOnlineMatch(wonRoom, null), false);
  assert.equal(shouldAwardOnlineMatch(wonRoom, null), true);
  assert.equal(shouldAwardOnlineMatch(wonRoom, '1001'), false);
});

test('Blackjack Split (6-6, double after split, 21 post-split, 4-hand cap) ledger accounting', () => {
  const pair6 = [ec('clubs', 6), ec('spades', 6)];
  assert.equal(canSplitBlackjackHand(pair6, 1), true);
  assert.equal(canSplitBlackjackHand(pair6, 3), true);
  assert.equal(canSplitBlackjackHand(pair6, 4), false);

  // Split 6-6 with initial bet 100 -> commits 200 total across 2 hands
  const tracker = createLedgerTracker(500);
  tracker.debit(100, { hand: 1 });
  tracker.debitDirect(100, { hand: 2, reason: 'split' });
  // Suppose hand 1 wins (20 vs dealer 18 => 200) and hand 2 busts (22 => 0) -> net 0 -> balance stays 500
  const r1 = calculateBlackjackOutcome([ec('clubs', 6), ec('hearts', 4), ec('spades', 10)], [ec('diamonds', 10), ec('clubs', 8)], 100, { isSplitHand: true });
  const r2 = calculateBlackjackOutcome([ec('spades', 6), ec('clubs', 6), ec('diamonds', 12)], [ec('diamonds', 10), ec('clubs', 8)], 100, { isSplitHand: true });
  tracker.credit(r1.payout + r2.payout);
  assert.equal(tracker.snapshot().balance, 500);
  assert.equal(tracker.verifyInvariant().ok, true);

  // Split 21 pays regular 2x, NOT 2.5x natural
  const splitAceTen = calculateBlackjackOutcome([ec('spades', 14), ec('hearts', 12)], [ec('clubs', 10), ec('diamonds', 8)], 100, { isSplitHand: true });
  assert.equal(splitAceTen.isBlackjack, false);
  assert.equal(splitAceTen.payout, 200);
  assert.equal(splitAceTen.netProfit, 100);

  // Split + Double down: hand bet doubles 100 -> 200, win returns 400 (+200 net)
  const splitDouble = calculateBlackjackOutcome([ec('clubs', 6), ec('hearts', 5), ec('spades', 10)], [ec('diamonds', 10), ec('clubs', 9)], 200, { isSplitHand: true });
  assert.equal(splitDouble.payout, 400);
  assert.equal(splitDouble.netProfit, 200);
});

test('Siete y Medio, Video Poker paytable tiers, and Hi-Lo payouts maintain exact accounting', () => {
  // Siete y Medio Real (2.5x), Normal (2x), Push vs Normal (1x), Push vs Real (0x)
  assert.equal(calculateSieteYMedioOutcome([sc('oros', 7), sc('copas', 10)], [sc('bastos', 7)], 40).payout, 100);
  assert.equal(calculateSieteYMedioOutcome([sc('oros', 6)], [sc('bastos', 5)], 40).payout, 80);
  assert.equal(calculateSieteYMedioOutcome([sc('oros', 7), sc('copas', 10)], [sc('bastos', 7), sc('espadas', 11)], 40).payout, 40);
  assert.equal(calculateSieteYMedioOutcome([sc('oros', 5), sc('copas', 2), sc('bastos', 10)], [sc('oros', 7), sc('espadas', 12)], 40).payout, 0);

  // Video Poker tier checks
  assert.equal(JACKS_OR_BETTER_PAYTABLE.length, 9);
  const fullHouse = evaluateJacksOrBetter([ec('spades', 10), ec('hearts', 10), ec('clubs', 10), ec('diamonds', 5), ec('spades', 5)]);
  assert.equal(fullHouse.multiplier, 9);
  const twoPair = evaluateJacksOrBetter([ec('spades', 9), ec('hearts', 9), ec('clubs', 4), ec('diamonds', 4), ec('spades', 14)]);
  assert.equal(twoPair.multiplier, 2);
  const jacks = evaluateJacksOrBetter([ec('spades', 11), ec('hearts', 11), ec('clubs', 3), ec('diamonds', 7), ec('spades', 2)]);
  assert.equal(jacks.multiplier, 1);
  const lowPair = evaluateJacksOrBetter([ec('spades', 8), ec('hearts', 8), ec('clubs', 3), ec('diamonds', 7), ec('spades', 2)]);
  assert.equal(lowPair.multiplier, 0);

  // Hi-Lo multipliers bounded cleanly [1.12, 6]
  for (let rank = 2; rank <= 14; rank++) {
    const m = getHiLoMultipliers(rank);
    if (m.canHigh) assert.ok(m.highMult >= 1.12 && m.highMult <= 6);
    if (m.canLow) assert.ok(m.lowMult >= 1.12 && m.lowMult <= 6);
  }
});
