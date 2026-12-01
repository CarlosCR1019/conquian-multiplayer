process.env.CONQUIAN_DISABLE_PERSISTENCE = '1';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { io: ioc } = require('../client/node_modules/socket.io-client');
const { server, io, rooms } = require('./index');
const { serializeRooms, saveRoomsSnapshot, loadRoomsSnapshot } = require('./roomStore');

let baseUrl = '';
const openSockets = [];

const connectClient = () =>
  new Promise((resolve, reject) => {
    const client = ioc(baseUrl, {
      transports: ['websocket'],
      reconnection: false,
      forceNew: true
    });
    const timer = setTimeout(() => reject(new Error('Socket connect timeout')), 5000);
    client.once('connect', () => {
      clearTimeout(timer);
      openSockets.push(client);
      resolve(client);
    });
    client.once('connect_error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });

const emitAck = (socket, event, payload) =>
  new Promise((resolve) => {
    socket.emit(event, payload, (res) => resolve(res));
  });

const waitForRoomUpdate = (socket, roomId, predicate, timeoutMs = 4000) =>
  new Promise((resolve, reject) => {
    const checkExisting = () => {
      const handler = (room) => {
        if (!room || room.id !== roomId) return;
        if (predicate(room)) {
          clearTimeout(timer);
          socket.off('roomUpdated', handler);
          resolve(room);
        }
      };
      const timer = setTimeout(() => {
        socket.off('roomUpdated', handler);
        reject(new Error(`Timed out waiting for roomUpdated on ${roomId}`));
      }, timeoutMs);
      socket.on('roomUpdated', handler);
    };
    checkExisting();
  });

test.before(async () => {
  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  for (const sock of openSockets) {
    try {
      if (sock.connected) sock.disconnect();
    } catch {
      // ignore cleanup error
    }
  }
  await new Promise((resolve) => {
    io.close(() => {
      if (server.listening) server.close(() => resolve());
      else resolve();
    });
  });
});

test('roomStore persists active rooms without timer handles and restores them cleanly', () => {
  const prevFlag = process.env.CONQUIAN_DISABLE_PERSISTENCE;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'conquian-store-'));
  const snapshotPath = path.join(tmpDir, 'rooms-snapshot.json');

  try {
    process.env.CONQUIAN_DISABLE_PERSISTENCE = '0';

    const timerHandle = setTimeout(() => {}, 5000);
    timerHandle.unref?.();

    const sampleRooms = {
      ACTIVE1: {
        id: 'ACTIVE1',
        gameType: 'conquian',
        phase: 'playing',
        winner: null,
        updatedAt: Date.now(),
        aiThinking: true,
        trickResolving: true,
        botTimer: timerHandle,
        callerInterval: timerHandle,
        disconnectTimers: { tok1: timerHandle },
        players: {
          s1: { id: 's1', token: 'tok1', name: 'Carlos', isBot: false, hand: [{ id: 'oros-1', suit: 'oros', value: 1 }] }
        }
      },
      STALE_WIN: {
        id: 'STALE_WIN',
        gameType: 'brisca',
        phase: 'finished',
        winner: 's2',
        updatedAt: Date.now() - 20 * 60 * 1000,
        players: {
          s2: { id: 's2', token: 'tok2', name: 'Ana', isBot: false, hand: [] }
        }
      }
    };

    const serialized = serializeRooms(sampleRooms);
    assert.ok(serialized.ACTIVE1);
    assert.equal(serialized.STALE_WIN, undefined);
    assert.equal(serialized.ACTIVE1.aiThinking, false);
    assert.equal(serialized.ACTIVE1.trickResolving, false);
    assert.deepEqual(serialized.ACTIVE1.disconnectTimers, {});

    assert.equal(saveRoomsSnapshot(sampleRooms, snapshotPath), true);
    const loaded = loadRoomsSnapshot(snapshotPath);
    assert.ok(loaded.ACTIVE1);
    assert.equal(loaded.ACTIVE1.players.s1.token, 'tok1');
    assert.equal(loaded.ACTIVE1.players.s1.hand.length, 1);

    clearTimeout(timerHandle);
  } finally {
    process.env.CONQUIAN_DISABLE_PERSISTENCE = prevFlag;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('E2E 4P Conquián offer round blocks deck draw until every player passes, and supports mid-match reconnect', async () => {
  const [p1, p2, p3, p4] = await Promise.all([
    connectClient(),
    connectClient(),
    connectClient(),
    connectClient()
  ]);

  const roomId = `E2E-CQ-${Date.now().toString(36).toUpperCase()}`;
  const clients = [
    { socket: p1, name: 'Ana', token: 'tok-e2e-p1' },
    { socket: p2, name: 'Beto', token: 'tok-e2e-p2' },
    { socket: p3, name: 'Carla', token: 'tok-e2e-p3' },
    { socket: p4, name: 'Diego', token: 'tok-e2e-p4' }
  ];

  const createRes = await emitAck(p1, 'createRoom', {
    roomId,
    playerName: clients[0].name,
    isBotMatch: false,
    maxPlayers: 4,
    isPublic: false,
    gameMode: 'classic',
    playerToken: clients[0].token
  });
  assert.equal(createRes.success, true);

  for (let i = 1; i < clients.length; i++) {
    const joinRes = await emitAck(clients[i].socket, 'joinRoom', {
      roomId,
      playerName: clients[i].name,
      playerToken: clients[i].token
    });
    assert.equal(joinRes.success, true);
  }

  // Deal cards and exchange initial card from each of the 4 players
  const exchangePromise = waitForRoomUpdate(p1, roomId, (r) => r.phase === 'exchange');
  p1.emit('dealCards', { roomId });
  const dealtRoom = await exchangePromise;
  assert.equal(dealtRoom.phase, 'exchange');

  const playingPromise = waitForRoomUpdate(p1, roomId, (r) => r.phase === 'playing');
  const getHandFirstCard = async (c) => {
    const roomObj = rooms[roomId];
    return roomObj.players[c.socket.id].hand[0].id;
  };
  for (const c of clients) {
    const cardId = await getHandFirstCard(c);
    c.socket.emit('selectExchangeCard', { roomId, cardId });
  }
  const playingRoom = await playingPromise;
  assert.equal(playingRoom.currentTurn, p1.id);

  // P1 draws from deck and passes the active offer card
  const draw1 = await emitAck(p1, 'drawFromDeck', { roomId });
  assert.equal(draw1.success, true);
  const p2TurnOfferPromise = waitForRoomUpdate(p2, roomId, (r) => r.currentTurn === p2.id && r.discardOpen);
  const pass1 = await emitAck(p1, 'passTurn', { roomId });
  assert.equal(pass1.success, true);
  const roomForP2Offer = await p2TurnOfferPromise;
  assert.equal(roomForP2Offer.canDrawFromDeck, false);

  // P2 tries to draw while offer round is still active -> MUST FAIL
  const blockedDraw = await emitAck(p2, 'drawFromDeck', { roomId });
  assert.equal(blockedDraw.success, false);

  // P2 -> P3 -> P4 reject offer, then card burns and P2 CAN draw from deck
  const p3TurnPromise = waitForRoomUpdate(p3, roomId, (r) => r.currentTurn === p3.id);
  assert.equal((await emitAck(p2, 'passTurn', { roomId })).success, true);
  await p3TurnPromise;

  const p4TurnPromise = waitForRoomUpdate(p4, roomId, (r) => r.currentTurn === p4.id);
  assert.equal((await emitAck(p3, 'passTurn', { roomId })).success, true);
  await p4TurnPromise;

  const burnedForP2Promise = waitForRoomUpdate(
    p2,
    roomId,
    (r) => r.currentTurn === p2.id && !r.discardOpen && r.canDrawFromDeck === true
  );
  assert.equal((await emitAck(p4, 'passTurn', { roomId })).success, true);
  const burnedRoom = await burnedForP2Promise;
  assert.equal(burnedRoom.canDrawFromDeck, true);

  // P2 draws from deck, then disconnects mid-turn and rejoins with a new socket
  const expectedHandCount = rooms[roomId].players[p2.id].hand.length;
  const p2Draw = await emitAck(p2, 'drawFromDeck', { roomId });
  assert.equal(p2Draw.success, true);

  const oldP2Id = p2.id;
  const disconnectedNotice = waitForRoomUpdate(p1, roomId, (r) => r.players?.[oldP2Id]?.disconnected === true);
  p2.disconnect();
  await disconnectedNotice;

  const p2New = await connectClient();
  const rejoinRes = await emitAck(p2New, 'rejoinRoom', {
    roomId,
    playerToken: clients[1].token
  });
  assert.equal(rejoinRes.success, true);
  assert.equal(rejoinRes.room.viewerId, p2New.id);
  assert.equal(rejoinRes.room.currentTurn, p2New.id);
  assert.equal(rejoinRes.room.hasDrawn, true);
  assert.equal(rejoinRes.room.players[p2New.id].hand.length, expectedHandCount);

  p1.emit('leaveRoom', { roomId });
  p2New.emit('leaveRoom', { roomId });
  p3.emit('leaveRoom', { roomId });
  p4.emit('leaveRoom', { roomId });
});

test('E2E 2P Brisca completes trick resolution and handles null trumpCard on final tricks', async () => {
  const [p1, p2] = await Promise.all([connectClient(), connectClient()]);
  const roomId = `E2E-BR-${Date.now().toString(36).toUpperCase()}`;

  const createRes = await emitAck(p1, 'createPartyRoom', {
    gameType: 'brisca',
    roomId,
    playerName: 'Jugador1',
    maxPlayers: 2,
    isPublic: false,
    playerToken: 'tok-br-1'
  });
  assert.equal(createRes.success, true);

  const joinRes = await emitAck(p2, 'joinRoom', {
    roomId,
    playerName: 'Jugador2',
    playerToken: 'tok-br-2'
  });
  assert.equal(joinRes.success, true);

  const startRes = await emitAck(p1, 'startBriscaRoom', { roomId });
  assert.equal(startRes.success, true);

  const playOneTrick = async () => {
    const live = rooms[roomId];
    const firstId = live.currentTurn;
    const firstClient = firstId === p1.id ? p1 : p2;
    const secondClient = firstId === p1.id ? p2 : p1;

    const afterFirstPromise = waitForRoomUpdate(secondClient, roomId, (r) => r.currentTurn === secondClient.id);
    const firstCard = live.players[firstId].hand[0].id;
    const r1 = await emitAck(firstClient, 'playBriscaCard', { roomId, cardId: firstCard });
    assert.equal(r1.success, true);
    await afterFirstPromise;

    const afterTrickPromise = waitForRoomUpdate(
      p1,
      roomId,
      (r) => Boolean(r.winner) || (Array.isArray(r.trickPlays) && r.trickPlays.length === 0 && r.lastAction?.type !== 'play')
    );
    const secondCard = rooms[roomId].players[secondClient.id].hand[0].id;
    const r2 = await emitAck(secondClient, 'playBriscaCard', { roomId, cardId: secondCard });
    assert.equal(r2.success, true);
    return afterTrickPromise;
  };

  // Play trick 1 with full deck and verify draw occurred
  const initialDeckLen = rooms[roomId].deck.length;
  await playOneTrick();
  assert.equal(rooms[roomId].deck.length, initialDeckLen - 2);
  assert.ok(rooms[roomId].trumpCard);
  const expectedTrumpSuit = rooms[roomId].trumpSuit;

  // Keep 1 card in deck (+ 1 trumpCard = 2 cards total, matching 2 players evenly) so Trick 2
  // draws the last deck card AND trumpCard (setting trumpCard = null while preserving trumpSuit),
  // then finish the remaining 3-card endgame cleanly over Socket.IO.
  rooms[roomId].deck = rooms[roomId].deck.slice(0, 1);
  let safety = 0;
  while (!rooms[roomId].winner && safety < 6) {
    safety++;
    await playOneTrick();
  }

  const finalRoom = rooms[roomId];
  assert.ok(finalRoom.winner, 'Brisca match should finish with a winner or empate');
  assert.equal(finalRoom.trumpCard, null);
  assert.equal(finalRoom.trumpSuit, expectedTrumpSuit);
  const totalPts = Object.values(finalRoom.players).reduce((s, p) => s + (p.points || 0), 0);
  assert.ok(totalPts >= 0 && totalPts <= 120);

  p1.emit('leaveRoom', { roomId });
  p2.emit('leaveRoom', { roomId });
});
