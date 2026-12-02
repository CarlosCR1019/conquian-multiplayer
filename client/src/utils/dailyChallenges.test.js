import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MISSION_CATALOG,
  getDayKey,
  getDailyMissionsForDate,
  createFreshDailyState,
  normalizeDailyState,
  recordMatchForChallenges,
  claimDailyChallenge
} from './dailyChallenges.js';

test('getDailyMissionsForDate picks 3 deterministic unique missions for a dayKey', () => {
  const m1 = getDailyMissionsForDate('2026-12-01');
  const m2 = getDailyMissionsForDate('2026-12-01');
  assert.equal(m1.length, 3);
  assert.deepEqual(m1.map((m) => m.id), m2.map((m) => m.id));
  assert.equal(new Set(m1.map((m) => m.id)).size, 3);
  assert.ok(m1.every((m) => MISSION_CATALOG.some((c) => c.id === m.id)));
});

test('dailyChallenges progress updates, date reset, and claim idempotency work accurately', () => {
  const dayKey = getDayKey(new Date('2026-12-01T12:00:00Z'));
  const fresh = createFreshDailyState(dayKey);
  assert.equal(fresh.dayKey, dayKey);
  assert.equal(fresh.missions.length, 3);
  assert.ok(fresh.missions.every((m) => m.progress === 0 && m.claimed === false));

  // Changing date resets state
  const rolled = normalizeDailyState(fresh, '2026-12-02');
  assert.equal(rolled.dayKey, '2026-12-02');
  assert.ok(rolled.missions.every((m) => m.progress === 0 && m.claimed === false));

  // Drive every mission from today's 3 picks to completion via matches across all families + streak
  let state = fresh;
  const sampleResults = [
    { won: true, gameType: 'conquian', streak: 1 },
    { won: true, gameType: 'brisca', streak: 2 },
    { won: true, gameType: 'poker', streak: 3 },
    { won: true, gameType: 'blackjack', streak: 4 },
    { won: true, gameType: 'loteria', streak: 5 }
  ];
  let totalNewlyCompleted = 0;
  for (const res of sampleResults) {
    const out = recordMatchForChallenges(state, res, dayKey);
    state = out.state;
    totalNewlyCompleted += out.newlyCompleted;
  }

  assert.equal(totalNewlyCompleted, 3);
  const targetMission = state.missions[0];
  const def = MISSION_CATALOG.find((c) => c.id === targetMission.id);
  assert.equal(targetMission.progress, def.target);

  const firstClaim = claimDailyChallenge(state, targetMission.id, dayKey);
  assert.equal(firstClaim.claimed, true);
  assert.equal(firstClaim.rewardCoins, def.rewardCoins);
  assert.equal(firstClaim.rewardXp, def.rewardXp);

  // Repeat claim must be rejected
  const secondClaim = claimDailyChallenge(firstClaim.state, targetMission.id, dayKey);
  assert.equal(secondClaim.claimed, false);
  assert.equal(secondClaim.rewardCoins, 0);
});
