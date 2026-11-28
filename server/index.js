const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const {
  getDifficultyConfig,
  generateDeck,
  isValidMeld,
  canExtendMeld,
  findExactMeldPartition,
  canDeclareConquian,
  validateTableRemeld,
  chooseExchangeCard,
  planAITurn
} = require('./gameLogic');
const {
  isValidCapture,
  scoreEscobaRound,
  chooseEscobaAIMove
} = require('./escobaLogic');

const app = express();
app.use(cors());

// Servir archivos estáticos del cliente en producción
app.use(express.static(path.join(__dirname, '../client/dist')));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

const PORT = process.env.PORT || 3001;
const RECONNECT_GRACE_MS = 45000;
const ALLOWED_REACTIONS = new Set(['🔥', '😮', '👏', '😂', '😅', '👑']);
const rooms = {};

const formatMeldLabel = (meldType, cards) => {
  if (!cards || cards.length === 0) return 'un grupo';
  if (meldType === 'tercia') {
    const label = cards.length === 4 ? 'Cuarteto' : 'Tercia';
    return `${label} de ${cards[0].value}`;
  }
  if (meldType === 'corrida') {
    return `Corrida de ${cards[0].suit}`;
  }
  return `un grupo (${cards.length} cartas)`;
};

const clearRoomDisconnectTimers = (room) => {
  if (!room?.disconnectTimers) return;
  for (const timer of Object.values(room.disconnectTimers)) {
    clearTimeout(timer);
  }
  room.disconnectTimers = {};
};

const sanitizeRoomForPlayer = (room, viewerId) => {
  const gameType = room.gameType || 'conquian';
  const sanitizedPlayers = {};
  for (const [playerId, player] of Object.entries(room.players)) {
    const revealHand = playerId === viewerId || Boolean(room.winner);
    sanitizedPlayers[playerId] = {
      id: player.id,
      name: player.name,
      isBot: Boolean(player.isBot),
      disconnected: Boolean(player.disconnected),
      handCount: player.hand.length,
      hand: revealHand
        ? player.hand
        : player.hand.map((_, idx) => ({ id: `hidden-${playerId}-${idx}`, hidden: true }))
    };
    if (gameType === 'escoba') {
      sanitizedPlayers[playerId].escobas = player.escobas || 0;
      sanitizedPlayers[playerId].capturedCount = (player.captured || []).length;
      sanitizedPlayers[playerId].captured = room.winner ? (player.captured || []) : [];
    }
  }

  const sanitizedExchange = {};
  if (room.exchangeSelections) {
    for (const [playerId, cardId] of Object.entries(room.exchangeSelections)) {
      sanitizedExchange[playerId] = playerId === viewerId ? cardId : true;
    }
  }

  const deckLen = room.deck.length;
  const sanitizedDeck = room.deck.map((_, idx) => ({
    id: `deck-${deckLen - idx}`,
    hidden: true
  }));

  const payload = {
    id: room.id,
    gameType,
    isBotMatch: room.isBotMatch,
    difficulty: room.difficulty,
    gameMode: room.gameMode,
    stake: room.stake,
    reward: room.reward,
    xpWin: room.xpWin,
    xpLoss: room.xpLoss,
    players: sanitizedPlayers,
    deck: sanitizedDeck,
    deckCount: deckLen,
    discard: room.discard,
    table: room.table,
    currentTurn: room.currentTurn,
    hasDrawn: room.hasDrawn,
    mustDiscard: room.mustDiscard,
    winner: room.winner,
    winReason: room.winReason,
    phase: room.phase,
    exchangeSelections: sanitizedExchange,
    lastAction: room.lastAction,
    aiThinking: room.aiThinking,
    turnNumber: room.turnNumber,
    gameId: room.gameId
  };

  if (gameType === 'escoba') {
    payload.tableCards = room.tableCards || [];
    payload.scoreBreakdown = room.scoreBreakdown || null;
    payload.lastCapturerId = room.lastCapturerId || null;
  }

  return payload;
};

const emitRoomState = (roomId) => {
  const room = rooms[roomId];
  if (!room) return;
  for (const playerId of Object.keys(room.players)) {
    if (playerId.startsWith('bot_')) continue;
    io.to(playerId).emit('roomUpdated', sanitizeRoomForPlayer(room, playerId));
  }
};

const applyWinningPartition = (room, playerId, melds, popDiscard = false) => {
  const otherMelds = room.table.filter(g => g.ownerId !== playerId);
  const winningMelds = melds.map(m => ({
    ownerId: playerId,
    type: m.type,
    cards: m.cards
  }));
  room.table = [...otherMelds, ...winningMelds];
  if (room.players[playerId]) {
    room.players[playerId].hand = [];
  }
  if (popDiscard && room.discard.length > 0) {
    room.discard.pop();
  }
  room.winner = playerId;
  room.winReason = '¡CONQUIÁN! Completó 9 cartas válidas en mesa.';
  room.aiThinking = false;
  room.mustDiscard = false;
  room.lastAction = {
    id: Date.now(),
    type: 'conquian',
    actorId: playerId,
    text: `¡CONQUIÁN de ${room.players[playerId]?.name || 'Jugador'}!`
  };
};

const checkWinnerForPlayer = (room, playerId) => {
  const tableCards = room.table
    .filter(g => g.ownerId === playerId)
    .reduce((sum, g) => sum + g.cards.length, 0);

  if (tableCards >= 9) {
    room.winner = playerId;
    room.winReason = '¡Completó 9 cartas en la mesa!';
    room.aiThinking = false;
    room.mustDiscard = false;
    return true;
  }

  if (room.gameMode === 'classic') {
    const player = room.players[playerId];
    const ownTableCards = room.table
      .filter(g => g.ownerId === playerId)
      .flatMap(g => g.cards);
    if (player && ownTableCards.length + player.hand.length >= 9) {
      const partition = findExactMeldPartition([...ownTableCards, ...player.hand]);
      if (partition) {
        applyWinningPartition(room, playerId, partition, false);
        return true;
      }
    }
  }

  return false;
};

const advanceTurn = (room, actorId, customAction) => {
  const playerIds = Object.keys(room.players);
  const nextTurn = playerIds.find(id => id !== actorId) || actorId;

  if (room.deck.length === 0 && room.discard.length === 0) {
    room.winner = 'empate';
    room.winReason = 'Se agotaron todas las cartas del mazo.';
    room.aiThinking = false;
  } else {
    room.currentTurn = nextTurn;
    room.hasDrawn = false;
    room.mustDiscard = false;
    room.turnNumber = (room.turnNumber || 1) + 1;
  }

  if (customAction) {
    room.lastAction = customAction;
  }
};

const runAITurn = (roomId) => {
  const initialRoom = rooms[roomId];
  if (!initialRoom || !initialRoom.isBotMatch || initialRoom.winner) return;

  const botId = Object.keys(initialRoom.players).find(id => id.startsWith('bot_'));
  if (!botId) return;

  const currentGameId = initialRoom.gameId;
  const isTurnStillValid = () => {
    const r = rooms[roomId];
    return Boolean(r && r.gameId === currentGameId && !r.winner && r.players[botId] && r.currentTurn === botId);
  };

  const bot = initialRoom.players[botId];
  const plan = planAITurn(initialRoom, botId);
  if (!plan) return;

  initialRoom.aiThinking = true;
  initialRoom.lastAction = {
    id: Date.now(),
    type: 'ai',
    actorId: botId,
    text: `${bot.name} está pensando su jugada...`
  };
  emitRoomState(roomId);

  // Step 1: Draw from deck or announce taking from discard
  setTimeout(() => {
    if (!isTurnStillValid()) return;
    const room = rooms[roomId];

    if (plan.usedDiscard && plan.meldAction && plan.meldAction.sourceCard) {
      const sc = plan.meldAction.sourceCard;
      room.lastAction = {
        id: Date.now(),
        type: 'take',
        actorId: botId,
        text: `${bot.name} toma del pozo (${sc.value} de ${sc.suit})`
      };
      emitRoomState(roomId);
    } else if (!plan.usedDiscard && plan.drawnCard && room.deck.length > 0) {
      const drawn = room.deck.shift();
      plan.drawnCard = drawn;
      room.discard.push(drawn);
      room.lastAction = {
        id: Date.now(),
        type: 'draw',
        actorId: botId,
        text: `${bot.name} sacó del mazo (${drawn.value} de ${drawn.suit})`
      };
      emitRoomState(roomId);
    }

    // Step 2: Meld, extend, or declare Conquián
    setTimeout(() => {
      if (!isTurnStillValid()) return;
      const roomAfterDraw = rooms[roomId];
      const botPlayer = roomAfterDraw.players[botId];

      if (plan.meldAction) {
        if (plan.meldAction.type === 'conquian') {
          const popDiscard = Boolean(
            plan.meldAction.sourceCard &&
            roomAfterDraw.discard.length > 0 &&
            roomAfterDraw.discard[roomAfterDraw.discard.length - 1].id === plan.meldAction.sourceCard.id
          );
          applyWinningPartition(roomAfterDraw, botId, plan.meldAction.melds, popDiscard);
          emitRoomState(roomId);
          return;
        }

        if (plan.meldAction.sourceCard && roomAfterDraw.discard.length > 0) {
          const top = roomAfterDraw.discard[roomAfterDraw.discard.length - 1];
          if (top.id === plan.meldAction.sourceCard.id) {
            roomAfterDraw.discard.pop();
          }
        }

        const usedIds = new Set(plan.meldAction.cards.map(c => c.id));
        botPlayer.hand = botPlayer.hand.filter(c => !usedIds.has(c.id));

        if (plan.meldAction.type === 'new') {
          roomAfterDraw.table.push({
            ownerId: botId,
            type: plan.meldAction.meldType,
            cards: plan.meldAction.cards
          });
        } else if (
          plan.meldAction.type === 'extend' &&
          roomAfterDraw.table[plan.meldAction.targetTableIdx]
        ) {
          roomAfterDraw.table[plan.meldAction.targetTableIdx].cards = plan.meldAction.cards;
          roomAfterDraw.table[plan.meldAction.targetTableIdx].type = plan.meldAction.meldType;
        }

        const label = formatMeldLabel(plan.meldAction.meldType, plan.meldAction.cards);
        roomAfterDraw.lastAction = {
          id: Date.now(),
          type: 'meld',
          actorId: botId,
          text: `${botPlayer.name} bajó ${label}`
        };

        if (checkWinnerForPlayer(roomAfterDraw, botId)) {
          emitRoomState(roomId);
          return;
        }
        emitRoomState(roomId);
      }

      // Step 3: Discard (if from hand) & return turn to human
      setTimeout(() => {
        if (!isTurnStillValid()) return;
        const roomFinal = rooms[roomId];
        const botFinal = roomFinal.players[botId];

        let discardActionText = `${botFinal.name} terminó su turno`;
        if (plan.discardCard) {
          const idxInHand = botFinal.hand.findIndex(c => c.id === plan.discardCard.id);
          if (idxInHand !== -1) {
            const [discarded] = botFinal.hand.splice(idxInHand, 1);
            roomFinal.discard.push(discarded);
            discardActionText = `${botFinal.name} descartó ${discarded.value} de ${discarded.suit}`;
          } else {
            discardActionText = `${botFinal.name} dejó ${plan.discardCard.value} de ${plan.discardCard.suit} en el pozo`;
          }
        }

        roomFinal.aiThinking = false;
        if (!plan.meldAction && roomFinal.deck.length === 0) {
          if (roomFinal.discard.length === 0) {
            roomFinal.winner = 'empate';
            roomFinal.winReason = 'Se agotaron las cartas del mazo.';
          }
        }

        if (!roomFinal.winner) {
          advanceTurn(roomFinal, botId, {
            id: Date.now(),
            type: plan.meldAction ? 'meld' : 'turn',
            actorId: botId,
            text: plan.meldAction ? `${roomFinal.lastAction.text} y cedió turno` : discardActionText
          });
        }
        emitRoomState(roomId);
      }, 600);
    }, 700);
  }, 650);
};

const applyEscobaMove = (room, actorId, handCard, selectedTableCards = []) => {
  const actor = room.players[actorId];
  if (!actor) return;

  actor.hand = actor.hand.filter(c => c.id !== handCard.id);

  if (selectedTableCards.length > 0) {
    const capturedIds = new Set(selectedTableCards.map(c => c.id));
    room.tableCards = room.tableCards.filter(c => !capturedIds.has(c.id));
    actor.captured = [...(actor.captured || []), handCard, ...selectedTableCards];
    room.lastCapturerId = actorId;

    if (room.tableCards.length === 0) {
      actor.escobas = (actor.escobas || 0) + 1;
      room.lastAction = {
        id: Date.now(),
        type: 'escoba',
        actorId,
        text: `🧹 ¡ESCOBA de ${actor.name}! (+1 punto)`
      };
    } else {
      room.lastAction = {
        id: Date.now(),
        type: 'meld',
        actorId,
        text: `${actor.name} capturó ${1 + selectedTableCards.length} cartas (15)`
      };
    }
  } else {
    room.tableCards.push(handCard);
    room.lastAction = {
      id: Date.now(),
      type: 'discard',
      actorId,
      text: `${actor.name} soltó ${handCard.value} de ${handCard.suit} en la mesa`
    };
  }
};

const finishEscobaTurn = (room, actorId) => {
  const playerIds = Object.keys(room.players);
  const nextTurn = playerIds.find(id => id !== actorId) || actorId;
  const allHandsEmpty = Object.values(room.players).every(p => p.hand.length === 0);

  if (allHandsEmpty) {
    if (room.deck.length >= 6) {
      for (const pid of playerIds) {
        for (let i = 0; i < 3; i++) {
          if (room.deck.length > 0) room.players[pid].hand.push(room.deck.shift());
        }
      }
      room.currentTurn = nextTurn;
      room.turnNumber = (room.turnNumber || 1) + 1;
      room.lastAction = {
        id: Date.now(),
        type: 'deal',
        text: `${room.lastAction?.text || 'Tanda completa'} • Nueva mano de 3 cartas (${room.deck.length} en mazo)`
      };
    } else {
      if (room.tableCards.length > 0 && room.lastCapturerId && room.players[room.lastCapturerId]) {
        room.players[room.lastCapturerId].captured = [
          ...(room.players[room.lastCapturerId].captured || []),
          ...room.tableCards
        ];
        room.tableCards = [];
      }
      const scored = scoreEscobaRound(room.players);
      room.scoreBreakdown = scored.byPlayer;
      room.winner = scored.winner;
      room.aiThinking = false;
      if (scored.winner === 'empate') {
        room.winReason = 'Empate en puntuación final de Escoba del 15.';
      } else {
        const w = scored.byPlayer[scored.winner];
        room.winReason = `${w.name} ganó con ${w.totalPoints} puntos en Escoba del 15.`;
      }
      room.lastAction = {
        id: Date.now(),
        type: 'conquian',
        text: room.winReason
      };
    }
  } else {
    room.currentTurn = nextTurn;
    room.turnNumber = (room.turnNumber || 1) + 1;
  }
};

const runEscobaAITurn = (roomId) => {
  const initialRoom = rooms[roomId];
  if (!initialRoom || initialRoom.gameType !== 'escoba' || !initialRoom.isBotMatch || initialRoom.winner) return;

  const botId = Object.keys(initialRoom.players).find(id => id.startsWith('bot_'));
  if (!botId) return;

  const currentGameId = initialRoom.gameId;
  const bot = initialRoom.players[botId];
  if (!bot || bot.hand.length === 0) return;

  initialRoom.aiThinking = true;
  initialRoom.lastAction = {
    id: Date.now(),
    type: 'ai',
    actorId: botId,
    text: `${bot.name} está buscando suma 15...`
  };
  emitRoomState(roomId);

  setTimeout(() => {
    const room = rooms[roomId];
    if (!room || room.gameId !== currentGameId || room.winner || room.currentTurn !== botId) return;
    const botPlayer = room.players[botId];
    if (!botPlayer || botPlayer.hand.length === 0) return;

    const move = chooseEscobaAIMove(botPlayer.hand, room.tableCards, room.difficulty);
    if (move && move.handCard) {
      applyEscobaMove(room, botId, move.handCard, move.tableCards || []);
    }
    room.aiThinking = false;
    finishEscobaTurn(room, botId);
    emitRoomState(roomId);
  }, 850);
};

io.on('connection', (socket) => {
  socket.on('createRoom', ({ roomId, playerName, isBotMatch, difficulty = 'medium', gameMode = 'classic', playerToken }, callback) => {
    if (!roomId || rooms[roomId]) {
      return callback?.({ success: false, error: 'La sala ya existe o es inválida' });
    }

    const diffCfg = getDifficultyConfig(difficulty);
    const normalizedMode = gameMode === 'sandbox' ? 'sandbox' : 'classic';

    rooms[roomId] = {
      id: roomId,
      gameType: 'conquian',
      isBotMatch: Boolean(isBotMatch),
      difficulty: diffCfg.id,
      gameMode: normalizedMode,
      stake: isBotMatch ? diffCfg.stake : 50,
      reward: isBotMatch ? diffCfg.reward : 100,
      xpWin: isBotMatch ? diffCfg.xpWin : 80,
      xpLoss: isBotMatch ? diffCfg.xpLoss : 25,
      players: {},
      deck: [],
      discard: [],
      table: [],
      currentTurn: null,
      hasDrawn: false,
      mustDiscard: false,
      winner: null,
      winReason: null,
      phase: 'lobby',
      exchangeSelections: {},
      lastAction: null,
      aiThinking: false,
      turnNumber: 1,
      gameId: null,
      disconnectTimers: {}
    };

    socket.join(roomId);
    rooms[roomId].players[socket.id] = {
      id: socket.id,
      token: playerToken || socket.id,
      name: playerName || 'Jugador 1',
      isBot: false,
      disconnected: false,
      hand: []
    };

    if (isBotMatch) {
      rooms[roomId].players['bot_1'] = {
        id: 'bot_1',
        token: 'bot_1',
        name: diffCfg.botName,
        isBot: true,
        disconnected: false,
        hand: []
      };
    }

    callback?.({ success: true, room: sanitizeRoomForPlayer(rooms[roomId], socket.id) });
  });

  socket.on('createEscobaRoom', ({ roomId, playerName, isBotMatch, difficulty = 'medium', playerToken }, callback) => {
    if (!roomId || rooms[roomId]) {
      return callback?.({ success: false, error: 'La sala ya existe o es inválida' });
    }

    const diffCfg = getDifficultyConfig(difficulty);
    rooms[roomId] = {
      id: roomId,
      gameType: 'escoba',
      isBotMatch: Boolean(isBotMatch),
      difficulty: diffCfg.id,
      gameMode: 'escoba',
      stake: isBotMatch ? diffCfg.stake : 50,
      reward: isBotMatch ? diffCfg.reward : 100,
      xpWin: isBotMatch ? diffCfg.xpWin : 80,
      xpLoss: isBotMatch ? diffCfg.xpLoss : 25,
      players: {},
      deck: [],
      tableCards: [],
      discard: [],
      table: [],
      currentTurn: null,
      hasDrawn: false,
      mustDiscard: false,
      winner: null,
      winReason: null,
      phase: 'lobby',
      exchangeSelections: {},
      lastCapturerId: null,
      scoreBreakdown: null,
      lastAction: null,
      aiThinking: false,
      turnNumber: 1,
      gameId: null,
      disconnectTimers: {}
    };

    socket.join(roomId);
    rooms[roomId].players[socket.id] = {
      id: socket.id,
      token: playerToken || socket.id,
      name: playerName || 'Jugador 1',
      isBot: false,
      disconnected: false,
      hand: [],
      captured: [],
      escobas: 0
    };

    if (isBotMatch) {
      rooms[roomId].players['bot_1'] = {
        id: 'bot_1',
        token: 'bot_1',
        name: diffCfg.botName,
        isBot: true,
        disconnected: false,
        hand: [],
        captured: [],
        escobas: 0
      };
    }

    callback?.({ success: true, room: sanitizeRoomForPlayer(rooms[roomId], socket.id) });
  });

  socket.on('joinRoom', ({ roomId, playerName, playerToken }, callback) => {
    const room = rooms[roomId];
    if (room && Object.keys(room.players).length < 2 && !room.isBotMatch) {
      room.players[socket.id] = {
        id: socket.id,
        token: playerToken || socket.id,
        name: playerName || 'Jugador 2',
        isBot: false,
        disconnected: false,
        hand: [],
        captured: [],
        escobas: 0
      };
      socket.join(roomId);
      callback?.({ success: true, room: sanitizeRoomForPlayer(room, socket.id) });
      emitRoomState(roomId);
    } else {
      callback?.({ success: false, error: 'Sala llena o no encontrada' });
    }
  });

  socket.on('rejoinRoom', ({ roomId, playerToken }, callback) => {
    const room = rooms[roomId];
    if (!room || !playerToken) {
      return callback?.({ success: false, error: 'Sala no disponible para reconexión.' });
    }

    const entry = Object.entries(room.players).find(([, p]) => !p.isBot && p.token === playerToken);
    if (!entry) {
      return callback?.({ success: false, error: 'Sesión no encontrada en esta sala.' });
    }

    const [oldSocketId, player] = entry;
    if (room.disconnectTimers?.[playerToken]) {
      clearTimeout(room.disconnectTimers[playerToken]);
      delete room.disconnectTimers[playerToken];
    }

    if (oldSocketId !== socket.id) {
      delete room.players[oldSocketId];
      room.players[socket.id] = {
        ...player,
        id: socket.id,
        disconnected: false
      };

      for (const group of room.table) {
        if (group.ownerId === oldSocketId) group.ownerId = socket.id;
      }
      if (room.currentTurn === oldSocketId) room.currentTurn = socket.id;
      if (room.winner === oldSocketId) room.winner = socket.id;
      if (room.lastCapturerId === oldSocketId) room.lastCapturerId = socket.id;
      if (room.exchangeSelections && Object.prototype.hasOwnProperty.call(room.exchangeSelections, oldSocketId)) {
        room.exchangeSelections[socket.id] = room.exchangeSelections[oldSocketId];
        delete room.exchangeSelections[oldSocketId];
      }
    } else {
      player.disconnected = false;
    }

    socket.join(roomId);
    room.lastAction = {
      id: Date.now(),
      type: 'info',
      actorId: socket.id,
      text: `${player.name} se reconectó a la mesa`
    };
    callback?.({ success: true, room: sanitizeRoomForPlayer(room, socket.id) });
    emitRoomState(roomId);
  });

  socket.on('leaveRoom', ({ roomId }) => {
    const room = rooms[roomId];
    if (!room) return;

    const leavingPlayer = room.players[socket.id];
    if (leavingPlayer?.token && room.disconnectTimers?.[leavingPlayer.token]) {
      clearTimeout(room.disconnectTimers[leavingPlayer.token]);
      delete room.disconnectTimers[leavingPlayer.token];
    }

    delete room.players[socket.id];
    socket.leave(roomId);

    const remainingIds = Object.keys(room.players);
    if (remainingIds.length === 0 || (remainingIds.length === 1 && room.isBotMatch)) {
      clearRoomDisconnectTimers(room);
      delete rooms[roomId];
    } else {
      clearRoomDisconnectTimers(room);
      room.winner = remainingIds[0];
      room.winReason = 'Tu oponente abandonó la sala.';
      room.aiThinking = false;
      emitRoomState(roomId);
    }
  });

  socket.on('dealCards', ({ roomId }) => {
    const room = rooms[roomId];
    if (!room) return;
    if (Object.keys(room.players).length < 2 && !room.isBotMatch) return;

    room.deck = generateDeck();
    room.discard = [];
    room.table = [];
    room.currentTurn = Object.keys(room.players).find(id => !id.startsWith('bot_')) || Object.keys(room.players)[0];
    room.winner = null;
    room.winReason = null;
    room.hasDrawn = false;
    room.mustDiscard = false;
    room.aiThinking = false;
    room.turnNumber = 1;
    room.phase = 'exchange';
    room.exchangeSelections = {};
    room.gameId = Date.now();
    room.lastAction = {
      id: Date.now(),
      type: 'deal',
      text: 'Cartas repartidas — Elige 1 carta para intercambiar'
    };

    for (const playerId of Object.keys(room.players)) {
      room.players[playerId].hand = [];
      for (let i = 0; i < 8; i++) {
        room.players[playerId].hand.push(room.deck.shift());
      }
    }

    if (room.isBotMatch) {
      const botId = Object.keys(room.players).find(id => id.startsWith('bot_'));
      if (botId) {
        const chosen = chooseExchangeCard(room.players[botId].hand, room.difficulty);
        if (chosen) {
          room.exchangeSelections[botId] = chosen.id;
        }
      }
    }

    emitRoomState(roomId);
  });

  socket.on('selectExchangeCard', ({ roomId, cardId }) => {
    const room = rooms[roomId];
    if (!room || room.phase !== 'exchange') return;
    const player = room.players[socket.id];
    if (!player || !player.hand.some(c => c.id === cardId)) return;

    room.exchangeSelections[socket.id] = cardId;

    if (Object.keys(room.exchangeSelections).length === 2) {
      const pIds = Object.keys(room.players);
      const id1 = pIds[0];
      const id2 = pIds[1];

      const p1Hand = room.players[id1].hand;
      const p2Hand = room.players[id2].hand;

      const idx1 = p1Hand.findIndex(c => c.id === room.exchangeSelections[id1]);
      const idx2 = p2Hand.findIndex(c => c.id === room.exchangeSelections[id2]);

      if (idx1 !== -1 && idx2 !== -1) {
        const c1 = p1Hand.splice(idx1, 1)[0];
        const c2 = p2Hand.splice(idx2, 1)[0];
        p1Hand.push(c2);
        p2Hand.push(c1);
      }

      room.phase = 'playing';
      room.exchangeSelections = {};
      room.lastAction = {
        id: Date.now(),
        type: 'phase',
        text: '¡Intercambio listo! Roba del mazo o baja tu juego'
      };
    }

    emitRoomState(roomId);
  });

  socket.on('drawFromDeck', ({ roomId }, callback) => {
    const room = rooms[roomId];
    if (!room || room.phase !== 'playing' || room.winner) {
      return callback?.({ success: false, error: 'La partida no está activa.' });
    }
    if (room.currentTurn !== socket.id) {
      return callback?.({ success: false, error: '¡Espera tu turno!' });
    }
    if (room.mustDiscard) {
      return callback?.({ success: false, error: 'Primero descarta una carta para cerrar tu jugada.' });
    }
    if (room.hasDrawn) {
      return callback?.({ success: false, error: 'Ya robaste una carta en este turno.' });
    }
    if (room.deck.length === 0) {
      return callback?.({ success: false, error: 'El mazo está vacío.' });
    }

    const drawn = room.deck.shift();
    room.discard.push(drawn);
    room.hasDrawn = true;

    const actorName = room.players[socket.id]?.name || 'Jugador';
    room.lastAction = {
      id: Date.now(),
      type: 'draw',
      actorId: socket.id,
      text: `${actorName} sacó ${drawn.value} de ${drawn.suit}`
    };

    emitRoomState(roomId);
    callback?.({ success: true, card: drawn });
  });

  socket.on('declareConquian', ({ roomId }, callback) => {
    const room = rooms[roomId];
    if (!room || room.phase !== 'playing' || room.winner) {
      return callback?.({ success: false, error: 'La partida no está activa.' });
    }
    if (room.currentTurn !== socket.id && room.gameMode === 'classic') {
      return callback?.({ success: false, error: '¡Espera tu turno!' });
    }
    const player = room.players[socket.id];
    if (!player) return callback?.({ success: false, error: 'Jugador no encontrado.' });

    const ownTableCards = room.table
      .filter(g => g.ownerId === socket.id)
      .flatMap(g => g.cards);
    const topDiscard = !room.mustDiscard && room.discard.length > 0
      ? room.discard[room.discard.length - 1]
      : null;

    const check = canDeclareConquian(ownTableCards, player.hand, topDiscard);
    if (!check.valid) {
      return callback?.({ success: false, error: 'Aún no tienes 9 cartas válidas combinables en mesa.' });
    }

    applyWinningPartition(room, socket.id, check.melds, check.useTopDiscard);
    emitRoomState(roomId);
    callback?.({ success: true });
  });

  socket.on('submitMeld', ({ roomId, cardIds = [], tableCardIds = [], includeTopDiscard = false }, callback) => {
    const room = rooms[roomId];
    if (!room || room.phase !== 'playing' || room.winner) {
      return callback?.({ success: false, error: 'La partida no está activa.' });
    }
    if (room.currentTurn !== socket.id && room.gameMode === 'classic') {
      return callback?.({ success: false, error: '¡Espera tu turno!' });
    }
    if (room.mustDiscard) {
      return callback?.({ success: false, error: 'Ya bajaste cartas en esta jugada; descarta una carta.' });
    }

    const player = room.players[socket.id];
    if (!player) return callback?.({ success: false, error: 'Jugador no encontrado.' });

    const uniqueHandIds = [...new Set(cardIds)];
    const handCards = uniqueHandIds
      .map(id => player.hand.find(c => c.id === id))
      .filter(Boolean);

    if (handCards.length !== uniqueHandIds.length) {
      return callback?.({ success: false, error: 'Alguna carta seleccionada no está en tu mano.' });
    }

    const uniqueTableIds = [...new Set(tableCardIds)];
    const ownTableCards = room.table
      .filter(g => g.ownerId === socket.id)
      .flatMap(g => g.cards);
    const selectedTableCards = uniqueTableIds
      .map(id => ownTableCards.find(c => c.id === id))
      .filter(Boolean);

    if (selectedTableCards.length !== uniqueTableIds.length) {
      return callback?.({ success: false, error: 'Alguna carta seleccionada de la mesa no te pertenece.' });
    }

    const topDiscard = includeTopDiscard && room.discard.length > 0
      ? room.discard[room.discard.length - 1]
      : null;

    if (includeTopDiscard && !topDiscard) {
      return callback?.({ success: false, error: 'No hay carta en el pozo.' });
    }

    const combinedCards = [
      ...selectedTableCards,
      ...handCards,
      ...(topDiscard ? [topDiscard] : [])
    ];
    if (combinedCards.length === 0) {
      return callback?.({ success: false, error: 'Selecciona cartas para bajar.' });
    }

    // Reacomodo de cartas propias en mesa + mano/pozo
    if (selectedTableCards.length > 0 && room.gameMode === 'classic') {
      const meldCheck = isValidMeld(combinedCards);
      if (!meldCheck.valid) {
        return callback?.({
          success: false,
          error: 'Las cartas seleccionadas deben formar una Tercia o Corrida válida.'
        });
      }

      const remainingTableCards = ownTableCards.filter(c => !uniqueTableIds.includes(c.id));
      let remainingPartition = [];
      if (remainingTableCards.length > 0) {
        remainingPartition = findExactMeldPartition(remainingTableCards);
        if (!remainingPartition) {
          return callback?.({
            success: false,
            error: 'Al tomar esas cartas de tu mesa, los juegos restantes no quedan válidos.'
          });
        }
      }

      const usedHandIds = new Set(handCards.map(c => c.id));
      player.hand = player.hand.filter(c => !usedHandIds.has(c.id));
      if (topDiscard) {
        room.discard.pop();
      }

      const otherMelds = room.table.filter(g => g.ownerId !== socket.id);
      const rebuiltMelds = [
        ...remainingPartition.map(m => ({ ownerId: socket.id, type: m.type, cards: m.cards })),
        { ownerId: socket.id, type: meldCheck.type, cards: meldCheck.sortedCards }
      ];
      room.table = [...otherMelds, ...rebuiltMelds];

      const label = formatMeldLabel(meldCheck.type, meldCheck.sortedCards);
      room.lastAction = {
        id: Date.now(),
        type: 'meld',
        actorId: socket.id,
        text: `${player.name} reacomodó y bajó ${label}`
      };

      const won = checkWinnerForPlayer(room, socket.id);
      if (!won && topDiscard && player.hand.length > 0) {
        room.mustDiscard = true;
      }

      emitRoomState(roomId);
      return callback?.({ success: true, meldType: meldCheck.type });
    }

    let meldType = 'custom';
    let sortedCards = combinedCards;

    if (room.gameMode === 'classic') {
      const check = isValidMeld(combinedCards);
      if (!check.valid) {
        return callback?.({
          success: false,
          error: 'En modo Clásico necesitas una Tercia (3-4 del mismo valor) o Corrida (3+ consecutivas del mismo palo).'
        });
      }
      meldType = check.type;
      sortedCards = check.sortedCards;
    }

    // Apply meld
    const usedHandIds = new Set(handCards.map(c => c.id));
    player.hand = player.hand.filter(c => !usedHandIds.has(c.id));
    if (topDiscard) {
      room.discard.pop();
    }

    room.table.push({
      ownerId: socket.id,
      type: meldType,
      cards: sortedCards
    });

    const label = formatMeldLabel(meldType, sortedCards);
    room.lastAction = {
      id: Date.now(),
      type: 'meld',
      actorId: socket.id,
      text: `${player.name} bajó ${label}`
    };

    const won = checkWinnerForPlayer(room, socket.id);
    if (!won && topDiscard && player.hand.length > 0) {
      room.mustDiscard = true;
    }

    emitRoomState(roomId);
    callback?.({ success: true, meldType });
  });

  socket.on('extendMeld', ({ roomId, cardId, fromZone = 'hand', targetTableIdx }, callback) => {
    const room = rooms[roomId];
    if (!room || room.phase !== 'playing' || room.winner) {
      return callback?.({ success: false, error: 'La partida no está activa.' });
    }
    if (room.currentTurn !== socket.id && room.gameMode === 'classic') {
      return callback?.({ success: false, error: '¡Espera tu turno!' });
    }
    if (room.mustDiscard) {
      return callback?.({ success: false, error: 'Descarta una carta para cerrar tu jugada.' });
    }

    const player = room.players[socket.id];
    const group = room.table[targetTableIdx];
    if (!player || !group) {
      return callback?.({ success: false, error: 'Grupo no encontrado en la mesa.' });
    }
    if (room.gameMode === 'classic' && group.ownerId !== socket.id) {
      return callback?.({ success: false, error: 'Solo puedes extender tus propios juegos.' });
    }

    let card = null;
    if (fromZone === 'hand') {
      card = player.hand.find(c => c.id === cardId);
    } else if (fromZone === 'discard' && room.discard.length > 0) {
      const top = room.discard[room.discard.length - 1];
      if (!cardId || top.id === cardId) card = top;
    }

    if (!card) {
      return callback?.({ success: false, error: 'Carta no disponible.' });
    }

    let nextCards = [...group.cards, card];
    let nextType = group.type || 'custom';

    if (room.gameMode === 'classic') {
      const check = canExtendMeld(group.cards, card);
      if (!check.valid) {
        return callback?.({ success: false, error: 'Esa carta no encaja en este juego.' });
      }
      nextCards = check.sortedCards;
      nextType = check.type;
    }

    if (fromZone === 'hand') {
      player.hand = player.hand.filter(c => c.id !== card.id);
    } else {
      room.discard.pop();
    }

    group.cards = nextCards;
    group.type = nextType;

    room.lastAction = {
      id: Date.now(),
      type: 'meld',
      actorId: socket.id,
      text: `${player.name} extendió su juego con ${card.value} de ${card.suit}`
    };

    const won = checkWinnerForPlayer(room, socket.id);
    if (!won && fromZone === 'discard' && player.hand.length > 0) {
      room.mustDiscard = true;
    }

    emitRoomState(roomId);
    callback?.({ success: true });
  });

  socket.on('discardCard', ({ roomId, cardId }, callback) => {
    const room = rooms[roomId];
    if (!room || room.phase !== 'playing' || room.winner) {
      return callback?.({ success: false, error: 'La partida no está activa.' });
    }
    if (room.currentTurn !== socket.id && room.gameMode === 'classic') {
      return callback?.({ success: false, error: '¡Espera tu turno!' });
    }
    if (room.gameMode === 'classic' && !room.mustDiscard) {
      return callback?.({
        success: false,
        error: 'En modo Clásico solo descartas tras bajar con el pozo o mazo. Usa "Pasar Turno" si no bajaste.'
      });
    }

    const player = room.players[socket.id];
    const idx = player?.hand.findIndex(c => c.id === cardId) ?? -1;
    if (idx === -1) {
      return callback?.({ success: false, error: 'Carta no encontrada en tu mano.' });
    }

    const [discarded] = player.hand.splice(idx, 1);
    room.discard.push(discarded);

    advanceTurn(room, socket.id, {
      id: Date.now(),
      type: 'discard',
      actorId: socket.id,
      text: `${player.name} descartó ${discarded.value} de ${discarded.suit}`
    });

    emitRoomState(roomId);
    callback?.({ success: true });

    if (room.isBotMatch && room.currentTurn !== socket.id && !room.winner) {
      runAITurn(roomId);
    }
  });

  socket.on('moveCard', ({ roomId, cardId, fromZone, toZone }) => {
    const room = rooms[roomId];
    if (!room || room.phase !== 'playing' || room.winner) return;

    const player = room.players[socket.id];
    if (!player) return;

    if (room.gameMode === 'classic' && room.currentTurn !== socket.id) {
      socket.emit('actionError', { message: '¡Espera tu turno!' });
      return;
    }

    if (room.gameMode === 'classic') {
      if ((fromZone === 'deck' || fromZone === 'discard') && toZone === 'hand') {
        socket.emit('actionError', {
          message: 'Regla de Conquián: las cartas robadas no van a tu mano; bájalas en la mesa o déjalas en el pozo.'
        });
        return;
      }
      if (fromZone === 'deck' && toZone === 'discard') {
        if (room.mustDiscard) {
          socket.emit('actionError', { message: 'Primero descarta una carta de tu mano.' });
          return;
        }
        if (room.hasDrawn) {
          socket.emit('actionError', { message: 'Ya robaste una carta en este turno.' });
          return;
        }
        if (room.deck.length === 0) return;
        const drawn = room.deck.shift();
        room.discard.push(drawn);
        room.hasDrawn = true;
        room.lastAction = {
          id: Date.now(),
          type: 'draw',
          actorId: socket.id,
          text: `${player.name} sacó ${drawn.value} de ${drawn.suit}`
        };
        emitRoomState(roomId);
        return;
      }
      if (toZone === 'table-new') {
        socket.emit('actionError', {
          message: 'En modo Clásico selecciona 3 o más cartas válidas y pulsa "Bajar Juego".'
        });
        return;
      }
      if (toZone.startsWith('table-')) {
        const idx = parseInt(toZone.split('-')[1], 10);
        const group = room.table[idx];
        if (!group) return;
        if (group.ownerId !== socket.id) {
          socket.emit('actionError', { message: 'Solo puedes añadir cartas a tus propios juegos.' });
          return;
        }
        let dragCard = null;
        if (fromZone === 'hand') dragCard = player.hand.find(c => c.id === cardId);
        if (fromZone === 'discard' && room.discard.length > 0) {
          const top = room.discard[room.discard.length - 1];
          if (top.id === cardId) dragCard = top;
        }
        if (!dragCard) return;

        const check = canExtendMeld(group.cards, dragCard);
        if (!check.valid) {
          socket.emit('actionError', { message: 'Esa carta no forma Tercia ni Corrida con ese grupo.' });
          return;
        }
        if (fromZone === 'hand') {
          player.hand = player.hand.filter(c => c.id !== dragCard.id);
        } else {
          room.discard.pop();
        }
        group.cards = check.sortedCards;
        group.type = check.type;
        room.lastAction = {
          id: Date.now(),
          type: 'meld',
          actorId: socket.id,
          text: `${player.name} extendió su juego con ${dragCard.value} de ${dragCard.suit}`
        };
        const won = checkWinnerForPlayer(room, socket.id);
        if (!won && fromZone === 'discard' && player.hand.length > 0) {
          room.mustDiscard = true;
        }
        emitRoomState(roomId);
        return;
      }
      if (fromZone === 'hand' && toZone === 'discard') {
        if (!room.mustDiscard) {
          socket.emit('actionError', {
            message: 'En modo Clásico usa "Pasar Turno" si no bajaste cartas; solo descartas tras bajar con pozo/mazo.'
          });
          return;
        }
        const idx = player.hand.findIndex(c => c.id === cardId);
        if (idx === -1) return;
        const [discarded] = player.hand.splice(idx, 1);
        room.discard.push(discarded);
        advanceTurn(room, socket.id, {
          id: Date.now(),
          type: 'discard',
          actorId: socket.id,
          text: `${player.name} descartó ${discarded.value} de ${discarded.suit}`
        });
        emitRoomState(roomId);
        if (room.isBotMatch && room.currentTurn !== socket.id && !room.winner) {
          runAITurn(roomId);
        }
        return;
      }
      return;
    }

    // Sandbox mode: free movement
    let card = null;
    if (fromZone === 'deck') {
      if (room.hasDrawn && toZone === 'discard') return;
      card = room.deck.shift();
      if (toZone === 'discard' && card) room.hasDrawn = true;
    } else if (fromZone === 'discard') {
      card = room.discard.find(c => c.id === cardId);
      room.discard = room.discard.filter(c => c.id !== cardId);
    } else if (fromZone === 'hand') {
      card = player.hand.find(c => c.id === cardId);
      player.hand = player.hand.filter(c => c.id !== cardId);
    } else if (fromZone.startsWith('table-')) {
      const idx = parseInt(fromZone.split('-')[1], 10);
      if (room.table[idx]) {
        card = room.table[idx].cards.find(c => c.id === cardId);
        room.table[idx].cards = room.table[idx].cards.filter(c => c.id !== cardId);
        if (room.table[idx].cards.length === 0) room.table.splice(idx, 1);
      }
    }

    if (!card) return;

    if (toZone === 'deck') {
      room.deck.unshift(card);
    } else if (toZone === 'discard') {
      room.discard.push(card);
    } else if (toZone === 'hand') {
      player.hand.push(card);
    } else if (toZone === 'table-new') {
      room.table.push({ ownerId: socket.id, type: 'custom', cards: [card] });
    } else if (toZone.startsWith('table-')) {
      const idx = parseInt(toZone.split('-')[1], 10);
      if (!isNaN(idx) && room.table[idx]) {
        room.table[idx].cards.push(card);
      }
    }

    const won = checkWinnerForPlayer(room, socket.id);

    if (!won && toZone === 'discard' && fromZone === 'hand') {
      advanceTurn(room, socket.id, {
        id: Date.now(),
        type: 'discard',
        actorId: socket.id,
        text: `${player.name} descartó ${card.value} de ${card.suit}`
      });
    } else if (!won && room.deck.length === 0 && room.discard.length === 0) {
      room.winner = 'empate';
      room.winReason = 'Se agotaron las cartas del mazo.';
    }

    emitRoomState(roomId);

    if (room.isBotMatch && room.currentTurn !== socket.id && !room.winner) {
      runAITurn(roomId);
    }
  });

  socket.on('passTurn', ({ roomId }, callback) => {
    const room = rooms[roomId];
    if (!room || room.phase !== 'playing' || room.winner) return;
    if (room.currentTurn !== socket.id) {
      return callback?.({ success: false, error: 'No es tu turno.' });
    }
    if (room.gameMode === 'classic' && room.mustDiscard) {
      return callback?.({ success: false, error: 'Debes descartar una carta de tu mano antes de terminar el turno.' });
    }

    const player = room.players[socket.id];
    if (room.deck.length === 0 && !room.hasDrawn) {
      room.winner = 'empate';
      room.winReason = 'Se agotaron las cartas del mazo.';
      emitRoomState(roomId);
      return callback?.({ success: true });
    }

    advanceTurn(room, socket.id, {
      id: Date.now(),
      type: 'turn',
      actorId: socket.id,
      text: `${player?.name || 'Jugador'} pasó el turno`
    });

    emitRoomState(roomId);
    callback?.({ success: true });

    if (room.isBotMatch && !room.winner) {
      runAITurn(roomId);
    }
  });

  socket.on('dealEscoba', ({ roomId }) => {
    const room = rooms[roomId];
    if (!room || room.gameType !== 'escoba') return;
    if (Object.keys(room.players).length < 2 && !room.isBotMatch) return;

    room.deck = generateDeck();
    room.tableCards = [];
    room.winner = null;
    room.winReason = null;
    room.scoreBreakdown = null;
    room.lastCapturerId = null;
    room.aiThinking = false;
    room.turnNumber = 1;
    room.phase = 'playing';
    room.gameId = Date.now();
    room.currentTurn = Object.keys(room.players).find(id => !id.startsWith('bot_')) || Object.keys(room.players)[0];

    for (const pid of Object.keys(room.players)) {
      room.players[pid].hand = [];
      room.players[pid].captured = [];
      room.players[pid].escobas = 0;
      for (let i = 0; i < 3; i++) {
        room.players[pid].hand.push(room.deck.shift());
      }
    }

    for (let i = 0; i < 4; i++) {
      room.tableCards.push(room.deck.shift());
    }

    room.lastAction = {
      id: Date.now(),
      type: 'deal',
      text: '¡Cartas repartidas! Captura cartas en mesa que sumen 15'
    };

    emitRoomState(roomId);
  });

  socket.on('playEscobaCard', ({ roomId, cardId, tableCardIds = [] }, callback) => {
    const room = rooms[roomId];
    if (!room || room.gameType !== 'escoba' || room.phase !== 'playing' || room.winner) {
      return callback?.({ success: false, error: 'La partida de Escoba no está activa.' });
    }
    if (room.currentTurn !== socket.id) {
      return callback?.({ success: false, error: '¡Espera tu turno!' });
    }

    const player = room.players[socket.id];
    const handCard = player?.hand.find(c => c.id === cardId);
    if (!handCard) {
      return callback?.({ success: false, error: 'Carta no encontrada en tu mano.' });
    }

    const uniqueTableIds = [...new Set(tableCardIds)];
    const selectedTableCards = uniqueTableIds
      .map(id => room.tableCards.find(c => c.id === id))
      .filter(Boolean);

    if (selectedTableCards.length !== uniqueTableIds.length) {
      return callback?.({ success: false, error: 'Alguna carta seleccionada ya no está en la mesa.' });
    }

    if (selectedTableCards.length > 0 && !isValidCapture(handCard, selectedTableCards)) {
      return callback?.({
        success: false,
        error: 'La suma de tu carta más las seleccionadas debe dar exactamente 15.'
      });
    }

    applyEscobaMove(room, socket.id, handCard, selectedTableCards);
    finishEscobaTurn(room, socket.id);
    emitRoomState(roomId);
    callback?.({ success: true });

    if (room.isBotMatch && !room.winner && room.currentTurn !== socket.id) {
      runEscobaAITurn(roomId);
    }
  });

  socket.on('sendReaction', ({ roomId, emoji }) => {
    const room = rooms[roomId];
    const player = room?.players?.[socket.id];
    if (!room || !player || !ALLOWED_REACTIONS.has(emoji)) return;

    io.to(roomId).emit('reaction', {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: socket.id,
      senderName: player.name,
      emoji
    });
  });

  socket.on('disconnect', () => {
    for (const roomId of Object.keys(rooms)) {
      const room = rooms[roomId];
      const player = room.players[socket.id];
      if (!player) continue;

      if (room.isBotMatch || room.phase === 'lobby' || room.winner) {
        delete room.players[socket.id];
        const remainingIds = Object.keys(room.players);
        if (remainingIds.length === 0 || (remainingIds.length === 1 && room.isBotMatch)) {
          clearRoomDisconnectTimers(room);
          delete rooms[roomId];
        } else {
          room.winner = remainingIds[0];
          room.winReason = 'El oponente se desconectó.';
          room.aiThinking = false;
          emitRoomState(roomId);
        }
        continue;
      }

      // PvP active match: grace period for automatic reconnect
      player.disconnected = true;
      const token = player.token;
      room.lastAction = {
        id: Date.now(),
        type: 'info',
        text: `${player.name} se desconectó — esperando reconexión (45s)...`
      };
      emitRoomState(roomId);

      if (room.disconnectTimers[token]) {
        clearTimeout(room.disconnectTimers[token]);
      }

      const disconnectedId = socket.id;
      room.disconnectTimers[token] = setTimeout(() => {
        const latestRoom = rooms[roomId];
        if (!latestRoom || latestRoom.winner) return;
        const stillDisconnected = latestRoom.players[disconnectedId];
        if (!stillDisconnected || !stillDisconnected.disconnected) return;

        delete latestRoom.players[disconnectedId];
        delete latestRoom.disconnectTimers[token];
        const remaining = Object.keys(latestRoom.players);
        if (remaining.length === 0) {
          clearRoomDisconnectTimers(latestRoom);
          delete rooms[roomId];
        } else {
          latestRoom.winner = remaining[0];
          latestRoom.winReason = `${stillDisconnected.name} no regresó a tiempo.`;
          latestRoom.aiThinking = false;
          emitRoomState(roomId);
        }
      }, RECONNECT_GRACE_MS);
    }
  });
});

app.use((req, res) => {
  res.sendFile(path.join(__dirname, '../client/dist/index.html'));
});

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
