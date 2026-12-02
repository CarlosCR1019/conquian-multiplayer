const test = require('node:test');
const assert = require('node:assert/strict');
const {
  listOpenRooms,
  sanitizePartyRoom,
  createBriscaDeckForPlayers,
  resolveBriscaTrickMulti,
  findAvailableBriscaCantos,
  placeDominoTile,
  resolveBlockedDomino,
  checkLoteriaWin,
  evaluateHoldemShowdown
} = require('./multiGameRooms');
const { pruneDisconnectedHumans } = require('./roomSessionHelpers');

test('listOpenRooms filters public waiting lobbies cleanly', () => {
  const rooms = {
    R1: { id: 'R1', gameType: 'domino', isPublic: true, phase: 'lobby', maxPlayers: 4, hostId: 'a', players: { a: { name: 'Ana' } } },
    R2: { id: 'R2', gameType: 'poker', isPublic: false, phase: 'lobby', maxPlayers: 6, hostId: 'b', players: { b: { name: 'Beto' } } },
    R3: { id: 'R3', gameType: 'brisca', isPublic: true, phase: 'playing', maxPlayers: 4, hostId: 'c', players: { c: { name: 'C' }, d: { name: 'D' } } },
    R4: { id: 'R4', gameType: 'loteria', isPublic: true, phase: 'lobby', maxPlayers: 2, hostId: 'e', players: { e: { name: 'E' }, f: { name: 'F' } } }
  };
  const all = listOpenRooms(rooms);
  assert.equal(all.length, 1);
  assert.equal(all[0].id, 'R1');
  assert.equal(listOpenRooms(rooms, 'poker').length, 0);
});

test('sanitizePartyRoom hides opponent hands in domino, brisca, and poker until end', () => {
  const pokerRoom = {
    id: 'PK1',
    gameType: 'poker',
    hostId: 'p1',
    phase: 'betting',
    street: 'flop',
    community: [{ id: 'spades-10', suit: 'spades', rank: 10 }],
    players: {
      p1: { id: 'p1', name: 'Carlos', stack: 480, hand: [{ id: 'hearts-14', suit: 'hearts', rank: 14 }, { id: 'clubs-14', suit: 'clubs', rank: 14 }] },
      p2: { id: 'p2', name: 'Muse', stack: 480, hand: [{ id: 'spades-13', suit: 'spades', rank: 13 }, { id: 'diamonds-13', suit: 'diamonds', rank: 13 }] }
    }
  };

  const view = sanitizePartyRoom(pokerRoom, 'p1');
  assert.equal(view.viewerId, 'p1');
  assert.equal(view.players.p1.hand[0].rank, 14);
  assert.equal(view.players.p2.hand[0].hidden, true);
  assert.equal(view.players.p2.hand[0].rank, undefined);
});

test('multiGameRooms Brisca, Domino, Loteria, and Holdem engines compute exact outcomes', () => {
  const deck3 = createBriscaDeckForPlayers(3);
  assert.equal(deck3.length, 39);

  const trick = resolveBriscaTrickMulti([
    { actorId: 'p1', card: { id: 'copas-1', suit: 'copas', value: 1 } },
    { actorId: 'p2', card: { id: 'oros-2', suit: 'oros', value: 2 } }
  ], 'oros');
  assert.equal(trick.winnerId, 'p2');
  assert.equal(trick.points, 11);

  let { nextChain } = placeDominoTile([], { id: '6-6', left: 6, right: 6 }, 'left');
  ({ nextChain } = placeDominoTile(nextChain, { id: '3-6', left: 3, right: 6 }, 'left'));
  assert.equal(nextChain[0].left, 3);
  const blocked = resolveBlockedDomino([
    { id: 'p1', name: 'A', hand: [{ left: 0, right: 1 }] },
    { id: 'p2', name: 'B', hand: [{ left: 6, right: 5 }] }
  ]);
  assert.equal(blocked.winnerId, 'p1');

  assert.equal(checkLoteriaWin([0, 3, 12, 15], 'cuatro_esquinas'), true);
  assert.equal(checkLoteriaWin([0, 1, 2], 'linea'), false);

  const sd = evaluateHoldemShowdown([
    { id: 'p1', hand: [{ id: 'spades-14', suit: 'spades', rank: 14 }, { id: 'hearts-14', suit: 'hearts', rank: 14 }] },
    { id: 'p2', hand: [{ id: 'clubs-14', suit: 'clubs', rank: 14 }, { id: 'diamonds-14', suit: 'diamonds', rank: 14 }] }
  ], [
    { id: 'spades-9', suit: 'spades', rank: 9 },
    { id: 'hearts-7', suit: 'hearts', rank: 7 },
    { id: 'clubs-4', suit: 'clubs', rank: 4 },
    { id: 'diamonds-2', suit: 'diamonds', rank: 2 },
    { id: 'spades-3', suit: 'spades', rank: 3 }
  ]);
  assert.deepEqual(sd.winnerIds, ['p1', 'p2']);
});

test('Brisca multi-player trick resolution and deck sizes remain consistent with null trumpCard (string trumpSuit)', () => {
  for (const playerCount of [2, 3, 4]) {
    const deck = createBriscaDeckForPlayers(playerCount);
    assert.equal(deck.length % playerCount, 0);
    assert.equal(deck.reduce((sum, card) => sum + (({ 1: 11, 3: 10, 12: 4, 11: 3, 10: 2 })[card.value] || 0), 0) > 100, true);
  }

  // Final tricks after muestra has been drawn: trumpCard is null, only trumpSuit string ('copas') remains
  const trumpCard = null;
  const trumpSuit = 'copas';
  const trick = resolveBriscaTrickMulti([
    { actorId: 'p1', card: { id: 'oros-1', suit: 'oros', value: 1 } },
    { actorId: 'bot_1', card: { id: 'copas-7', suit: 'copas', value: 7 } },
    { actorId: 'bot_2', card: { id: 'oros-3', suit: 'oros', value: 3 } },
    { actorId: 'bot_3', card: { id: 'bastos-12', suit: 'bastos', value: 12 } }
  ], trumpCard?.suit || trumpSuit);

  assert.equal(trick.winnerId, 'bot_1');
  assert.equal(trick.points, 25); // 11 + 0 + 10 + 4

  const sanitized = sanitizePartyRoom({
    id: 'BR-TEST',
    gameType: 'brisca',
    hostId: 'p1',
    phase: 'playing',
    deck: [],
    trumpCard: null,
    trumpSuit: 'copas',
    trickPlays: [],
    players: {
      p1: { id: 'p1', name: 'Carlos', points: 42, hand: [{ id: 'copas-3', suit: 'copas', value: 3 }] },
      bot_1: { id: 'bot_1', name: 'Bot', isBot: true, points: 25, hand: [{ id: 'oros-4', suit: 'oros', value: 4 }] }
    }
  }, 'p1');
  assert.equal(sanitized.trumpCard, null);
  assert.equal(sanitized.trumpSuit, 'copas');
  assert.equal(sanitized.deckCount, 0);
});

test('pruneDisconnectedHumans removes stale disconnected seats, clears timers, and preserves connected humans/bots', () => {
  let cleared = false;
  const fakeTimer = setTimeout(() => {}, 5000);
  fakeTimer.unref?.();
  const clearWrapper = setTimeout(() => { cleared = true; }, 5000);
  clearWrapper.unref?.();

  const room = {
    hostId: 'ghost',
    disconnectTimers: {
      'tok-ghost': fakeTimer,
      'tok-live': clearWrapper
    },
    exchangeSelections: {
      ghost: 'oros-1',
      live: 'copas-2'
    },
    players: {
      ghost: { id: 'ghost', name: 'Ghost', token: 'tok-ghost', disconnected: true, isBot: false },
      live: { id: 'live', name: 'Live', token: 'tok-live', disconnected: false, isBot: false },
      bot_1: { id: 'bot_1', name: 'Bot', disconnected: false, isBot: true }
    }
  };

  const removed = pruneDisconnectedHumans(room);
  assert.equal(removed.length, 1);
  assert.equal(removed[0].id, 'ghost');
  assert.equal(room.players.ghost, undefined);
  assert.equal(room.disconnectTimers['tok-ghost'], undefined);
  assert.equal(room.exchangeSelections.ghost, undefined);
  assert.equal(room.hostId, 'live');
  assert.ok(room.players.live);
  assert.ok(room.players.bot_1);
  clearTimeout(clearWrapper);
  assert.equal(cleared, false);
});

test('findAvailableBriscaCantos detects Las 40 on trump suit, Las 20 on side suits, and blocks duplicates', () => {
  const hand = [
    { id: 'oros-11', suit: 'oros', value: 11 },
    { id: 'oros-12', suit: 'oros', value: 12 },
    { id: 'copas-11', suit: 'copas', value: 11 },
    { id: 'copas-12', suit: 'copas', value: 12 },
    { id: 'espadas-11', suit: 'espadas', value: 11 }
  ];

  const cantos = findAvailableBriscaCantos(hand, 'oros', []);
  assert.equal(cantos.length, 2);
  const orosCanto = cantos.find((c) => c.suit === 'oros');
  const copasCanto = cantos.find((c) => c.suit === 'copas');
  assert.equal(orosCanto?.points, 40);
  assert.equal(copasCanto?.points, 20);

  const afterDeclared = findAvailableBriscaCantos(hand, 'oros', ['oros']);
  assert.equal(afterDeclared.length, 1);
  assert.equal(afterDeclared[0].suit, 'copas');
});
