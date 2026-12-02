const test = require('node:test');
const assert = require('node:assert/strict');
const {
  RECONNECT_GRACE_ACTIVE_MS,
  RECONNECT_GRACE_IDLE_MS,
  RECONNECT_GRACE_BOT_IDLE_MS,
  getReconnectGraceMs,
  migrateRoomPlayerSeat,
  removeRoomPlayerSeat,
  pushRoomActionLog,
  initRoomSeries,
  recordSeriesRoundResult,
  takeoverSeatWithBot
} = require('./roomSessionHelpers');
const { listOpenRooms } = require('./multiGameRooms');

test('getReconnectGraceMs selects appropriate grace windows for active, idle, and bot rooms', () => {
  assert.equal(RECONNECT_GRACE_ACTIVE_MS, 180000);
  assert.equal(RECONNECT_GRACE_IDLE_MS, 90000);
  assert.equal(RECONNECT_GRACE_BOT_IDLE_MS, 30000);

  assert.equal(getReconnectGraceMs({ phase: 'playing', winner: null, isBotMatch: false }), 180000);
  assert.equal(getReconnectGraceMs({ phase: 'exchange', winner: null, isBotMatch: true }), 180000);
  assert.equal(getReconnectGraceMs({ phase: 'lobby', winner: null, isBotMatch: false }), 90000);
  assert.equal(getReconnectGraceMs({ phase: 'playing', winner: 'p1', isBotMatch: false }), 90000);
  assert.equal(getReconnectGraceMs({ phase: 'playing', winner: 'p1', isBotMatch: true }), 30000);
});

test('migrateRoomPlayerSeat preserves 4-player turn order and migrates ownership fields', () => {
  let partyCalled = false;
  const room = {
    id: 'ZGVQ',
    hostId: 'old-p2',
    currentTurn: 'old-p2',
    winner: null,
    lastCapturerId: 'old-p2',
    exchangeSelections: { 'old-p2': 'c-1', p3: 'c-2' },
    table: [
      { ownerId: 'p1', cards: [{ id: 'a' }] },
      { ownerId: 'old-p2', cards: [{ id: 'b' }] }
    ],
    players: {
      p1: { id: 'p1', name: 'Carlos', isBot: false, disconnected: false },
      'old-p2': { id: 'old-p2', name: 'Ariiii', isBot: false, disconnected: true },
      p3: { id: 'p3', name: 'Jan', isBot: false, disconnected: false },
      p4: { id: 'p4', name: 'Llenn', isBot: false, disconnected: false }
    }
  };

  const migrated = migrateRoomPlayerSeat(room, 'old-p2', 'new-p2', (r, o, n) => {
    partyCalled = `${r.id}:${o}->${n}`;
  });

  assert.equal(migrated, true);
  assert.deepEqual(Object.keys(room.players), ['p1', 'new-p2', 'p3', 'p4']);
  assert.equal(room.players['new-p2'].id, 'new-p2');
  assert.equal(room.players['new-p2'].disconnected, false);
  assert.equal(room.hostId, 'new-p2');
  assert.equal(room.currentTurn, 'new-p2');
  assert.equal(room.lastCapturerId, 'new-p2');
  assert.equal(room.table[1].ownerId, 'new-p2');
  assert.equal(room.exchangeSelections['new-p2'], 'c-1');
  assert.equal(room.exchangeSelections['old-p2'], undefined);
  assert.equal(partyCalled, 'ZGVQ:old-p2->new-p2');
});

test('removeRoomPlayerSeat in 3-4P match advances turn and promotes connected host without ending match', () => {
  const room = {
    id: 'R3P',
    phase: 'playing',
    winner: null,
    isBotMatch: false,
    hasBots: false,
    hostId: 'p2',
    currentTurn: 'p2',
    hasDrawn: true,
    mustDiscard: true,
    players: {
      p1: { id: 'p1', name: 'Carlos', isBot: false, disconnected: false },
      p2: { id: 'p2', name: 'Llenn', isBot: false, disconnected: true },
      p3: { id: 'p3', name: 'Ariiii', isBot: false, disconnected: false }
    }
  };

  const res = removeRoomPlayerSeat(room, 'p2', 'Llenn no regresó a tiempo.');
  assert.equal(res.removed, true);
  assert.equal(res.shouldCloseRoom, false);
  assert.equal(res.matchEnded, false);
  assert.equal(res.turnAdvanced, true);
  assert.equal(room.hostId, 'p1');
  assert.equal(room.currentTurn, 'p3');
  assert.equal(room.hasDrawn, false);
  assert.equal(room.mustDiscard, false);
});

test('removeRoomPlayerSeat completes exchange phase if remaining players already chose cards', () => {
  const room = {
    id: 'REX',
    phase: 'exchange',
    winner: null,
    isBotMatch: false,
    hasBots: false,
    hostId: 'p1',
    exchangeSelections: { p1: 'oros-1', p3: 'copas-7' },
    players: {
      p1: { id: 'p1', name: 'Carlos', isBot: false, hand: [{ id: 'oros-1' }, { id: 'bastos-2' }] },
      p2: { id: 'p2', name: 'Llenn', isBot: false, hand: [{ id: 'espadas-5' }] },
      p3: { id: 'p3', name: 'Ariiii', isBot: false, hand: [{ id: 'copas-7' }, { id: 'oros-3' }] }
    }
  };

  const res = removeRoomPlayerSeat(room, 'p2', 'Abandonó');
  assert.equal(res.exchangeCompleted, true);
  assert.equal(room.phase, 'playing');
  assert.deepEqual(room.players.p1.hand.map((c) => c.id), ['bastos-2', 'copas-7']);
  assert.deepEqual(room.players.p3.hand.map((c) => c.id), ['oros-3', 'oros-1']);
});

test('removeRoomPlayerSeat ends 2P human match cleanly and closes room when last human leaves', () => {
  const room = {
    id: 'R2P',
    phase: 'playing',
    winner: null,
    isBotMatch: false,
    hasBots: false,
    hostId: 'p1',
    players: {
      p1: { id: 'p1', name: 'Carlos', isBot: false },
      p2: { id: 'p2', name: 'Jan', isBot: false }
    }
  };

  const firstOut = removeRoomPlayerSeat(room, 'p2', 'Jan no regresó a tiempo.');
  assert.equal(firstOut.matchEnded, true);
  assert.equal(firstOut.shouldCloseRoom, false);
  assert.equal(room.winner, 'p1');

  const lastOut = removeRoomPlayerSeat(room, 'p1', 'Abandonó');
  assert.equal(lastOut.shouldCloseRoom, true);
});

test('listOpenRooms hides ghost lobbies where all humans are disconnected', () => {
  const rooms = {
    ALIVE: {
      id: 'ALIVE',
      gameType: 'domino',
      isPublic: true,
      phase: 'lobby',
      maxPlayers: 4,
      hostId: 'p1',
      players: { p1: { name: 'Carlos', isBot: false, disconnected: false } }
    },
    GHOST: {
      id: 'GHOST',
      gameType: 'domino',
      isPublic: true,
      phase: 'lobby',
      maxPlayers: 4,
      hostId: 'p2',
      players: { p2: { name: 'Ariiii', isBot: false, disconnected: true } }
    }
  };
  const open = listOpenRooms(rooms);
  assert.deepEqual(open.map((r) => r.id), ['ALIVE']);
});

test('migrateRoomPlayerSeat and removeRoomPlayerSeat keep Conquian offer queue and nextDrawerId valid', () => {
  const room = {
    id: 'OFFER4',
    phase: 'playing',
    gameMode: 'classic',
    winner: null,
    isBotMatch: false,
    hasBots: false,
    hostId: 'p1',
    currentTurn: 'p2',
    nextDrawerId: 'p2',
    discardOpen: true,
    discardPendingQueue: ['p2', 'p3', 'p4'],
    discard: [{ id: 'oros-5', suit: 'oros', value: 5 }],
    deck: [{ id: 'copas-1', suit: 'copas', value: 1 }],
    players: {
      p1: { id: 'p1', name: 'Carlos', isBot: false },
      p2: { id: 'p2', name: 'Ariiii', isBot: false },
      p3: { id: 'p3', name: 'Jan', isBot: false },
      p4: { id: 'p4', name: 'Llenn', isBot: false }
    }
  };

  migrateRoomPlayerSeat(room, 'p3', 'p3-new');
  assert.deepEqual(room.discardPendingQueue, ['p2', 'p3-new', 'p4']);

  migrateRoomPlayerSeat(room, 'p2', 'p2-new');
  assert.equal(room.nextDrawerId, 'p2-new');
  assert.deepEqual(room.discardPendingQueue, ['p2-new', 'p3-new', 'p4']);

  // Leaving mid-offer removes that seat cleanly while keeping remaining queue intact
  const resMid = removeRoomPlayerSeat(room, 'p3-new', 'Salió');
  assert.equal(resMid.turnAdvanced, false);
  assert.deepEqual(room.discardPendingQueue, ['p2-new', 'p4']);
  assert.equal(room.discardOpen, true);

  // Simulate p2-new passed and p4 disconnects as the last pending responder
  room.discardPendingQueue = ['p4'];
  room.currentTurn = 'p4';
  const resLast = removeRoomPlayerSeat(room, 'p4', 'No regresó');
  assert.equal(resLast.turnAdvanced, true);
  assert.equal(room.discardOpen, false);
  assert.deepEqual(room.discardPendingQueue, []);
  assert.equal(room.nextDrawerId, null);
  assert.equal(room.currentTurn, 'p2-new');
});

test('pushRoomActionLog trims to 8 entries and deduplicates matching actionIds', () => {
  const room = { actionLog: [] };
  for (let i = 1; i <= 10; i++) {
    pushRoomActionLog(room, `Acción ${i}`, 'info', 8, `act-${i}`);
  }
  pushRoomActionLog(room, 'Acción 10 duplicada', 'info', 8, 'act-10');

  assert.equal(room.actionLog.length, 8);
  assert.equal(room.actionLog[0].id, 'act-3');
  assert.equal(room.actionLog[7].id, 'act-10');
  assert.equal(room.actionLog[7].text, 'Acción 10');
});

test('initRoomSeries, recordSeriesRoundResult, and migrateRoomPlayerSeat handle bo3 and points100 series', () => {
  const bo3Room = {
    gameType: 'conquian',
    gameId: 'g1',
    winner: 'p1',
    series: initRoomSeries('bo3', 'conquian'),
    players: {
      p1: { id: 'p1', name: 'Carlos', isBot: false },
      p2: { id: 'p2', name: 'Ana', isBot: false }
    }
  };

  assert.equal(bo3Room.series.mode, 'bo3');
  assert.equal(bo3Room.series.targetWins, 2);

  const r1 = recordSeriesRoundResult(bo3Room);
  assert.equal(r1.recorded, true);
  assert.equal(r1.seriesWinnerId, null);
  // Idempotent on same gameId
  assert.equal(recordSeriesRoundResult(bo3Room).recorded, false);

  // Migrate winner seat before 2nd round
  migrateRoomPlayerSeat(bo3Room, 'p1', 'p1-rejoined');
  assert.equal(bo3Room.series.scores['p1'], undefined);
  assert.equal(bo3Room.series.scores['p1-rejoined'].wins, 1);

  bo3Room.gameId = 'g2';
  bo3Room.winner = 'p1-rejoined';
  const r2 = recordSeriesRoundResult(bo3Room);
  assert.equal(r2.recorded, true);
  assert.equal(r2.seriesWinnerId, 'p1-rejoined');

  const ptsRoom = {
    gameType: 'brisca',
    gameId: 'b1',
    winner: 'p1',
    series: initRoomSeries('points100', 'brisca'),
    players: {
      p1: { id: 'p1', name: 'Carlos', isBot: false, points: 70 },
      p2: { id: 'p2', name: 'Ana', isBot: false, points: 50 }
    }
  };
  assert.equal(recordSeriesRoundResult(ptsRoom).seriesWinnerId, null);
  ptsRoom.gameId = 'b2';
  ptsRoom.players.p1.points = 40;
  ptsRoom.players.p2.points = 80;
  ptsRoom.winner = 'p2';
  const rPts = recordSeriesRoundResult(ptsRoom);
  assert.equal(rPts.seriesWinnerId, 'p2');
});

test('takeoverSeatWithBot replaces an active 3P human seat with a bot while preserving turn/ownership', () => {
  const room = {
    id: 'TK1',
    phase: 'playing',
    hostId: 'p1',
    currentTurn: 'p1',
    table: [{ ownerId: 'p1', cards: [{ id: 'oros-1' }] }],
    players: {
      p1: { id: 'p1', name: 'Carlos', isBot: false, disconnected: false },
      p2: { id: 'p2', name: 'Ana', isBot: false, disconnected: false },
      p3: { id: 'p3', name: 'Beto', isBot: false, disconnected: false }
    }
  };

  const tk = takeoverSeatWithBot(room, 'p1');
  assert.equal(tk.takenOver, true);
  assert.ok(tk.botId.startsWith('bot_takeover_'));
  assert.equal(room.hasBots, true);
  assert.equal(room.hostId, 'p2');
  assert.equal(room.currentTurn, tk.botId);
  assert.equal(room.table[0].ownerId, tk.botId);
  assert.equal(room.players[tk.botId].isBot, true);
  assert.deepEqual(Object.keys(room.players), [tk.botId, 'p2', 'p3']);
});
