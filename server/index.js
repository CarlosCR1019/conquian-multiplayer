const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const {
  getDifficultyConfig,
  getConquianVariantConfig,
  generateDeck,
  isValidMeld,
  canExtendMeld,
  findExactMeldPartition,
  canDeclareConquian,
  validateTableRemeld,
  chooseExchangeCard,
  pickCardToDiscard,
  planAITurn,
  canPlayerDrawFromDeck,
  openDiscardOfferRound,
  consumeOpenDiscardState,
  recycleDiscardIntoDeck,
  resolveOfferPass
} = require('./gameLogic');
const {
  isValidCapture,
  scoreEscobaRound,
  chooseEscobaAIMove
} = require('./escobaLogic');
const {
  generateLoteriaTablaIds,
  sanitizePartyRoom,
  cleanupPartyRoomTimers,
  migratePartyPlayerId,
  resumePartyRoom,
  autoPlayPartyTimeout,
  listOpenRooms,
  registerMultiGameHandlers
} = require('./multiGameRooms');
const {
  getReconnectGraceMs,
  migrateRoomPlayerSeat,
  removeRoomPlayerSeat,
  pruneDisconnectedHumans,
  pushRoomActionLog,
  initRoomSeries,
  recordSeriesRoundResult,
  takeoverSeatWithBot
} = require('./roomSessionHelpers');
const {
  loadRoomsSnapshot,
  saveRoomsSnapshot
} = require('./roomStore');
const {
  syncProfile,
  setProfilePin,
  recoverProfileByPin,
  getLeaderboard
} = require('./profileStore');

const app = express();
app.use(cors());

// Servir archivos estáticos del cliente en producción
app.use(express.static(path.join(__dirname, '../client/dist')));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
  pingInterval: 20000,
  pingTimeout: 45000
});

const PORT = process.env.PORT || 3001;
const ALLOWED_REACTIONS = new Set(['🔥', '😮', '👏', '😂', '😅', '👑']);
const ALLOWED_QUICK_CHATS = new Set([
  '¡Buena jugada!',
  '¡Conquián!',
  '¡Corre y se va!',
  '¡Aguas con esa!',
  '¡Revancha!',
  '¡Qué suerte!',
  '¡Vamos!',
  'GG'
]);
const BOT_ROSTER = {
  easy: ['Bot Novato', 'Bot Luna', 'Bot Mateo'],
  medium: ['Bot Táctico', 'Bot Sofía', 'Bot Diego'],
  hard: ['Maestro Conquián', 'Maestra Valeria', 'Maestro Emiliano']
};
const rooms = {};

let roomsSaveTimer = null;
const scheduleRoomsSave = () => {
  if (process.env.CONQUIAN_DISABLE_PERSISTENCE === '1') return;
  if (roomsSaveTimer) return;
  roomsSaveTimer = setTimeout(() => {
    roomsSaveTimer = null;
    saveRoomsSnapshot(rooms);
  }, 500);
  roomsSaveTimer.unref?.();
};

const logEvent = (event, meta = {}) => {
  const detail = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';
  console.log(`[${new Date().toISOString()}] [conquian] ${event}${detail}`);
};

const clampBotCount = (val) => Math.max(1, Math.min(3, Number(val) || 1));

const scaleBotRewards = (diffCfg, botCount) => ({
  reward: Math.round(diffCfg.reward * (1 + (botCount - 1) * 0.45)),
  xpWin: Math.round(diffCfg.xpWin * (1 + (botCount - 1) * 0.25))
});

const getBotName = (difficulty, index) => {
  const roster = BOT_ROSTER[difficulty] || BOT_ROSTER.medium;
  return roster[index] || `${roster[0]} #${index + 1}`;
};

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
  if (room?.turnTimer) {
    clearTimeout(room.turnTimer);
    room.turnTimer = null;
  }
  if (!room?.disconnectTimers) return;
  for (const timer of Object.values(room.disconnectTimers)) {
    clearTimeout(timer);
  }
  room.disconnectTimers = {};
};

const sanitizeRoomForPlayer = (room, viewerId) => {
  const gameType = room.gameType || 'conquian';
  if (['brisca', 'domino', 'loteria', 'poker'].includes(gameType)) {
    return sanitizePartyRoom(room, viewerId);
  }
  const isSpectator = Boolean(!room.players?.[viewerId] && room.spectators?.[viewerId]);
  const sanitizedPlayers = {};
  for (const [playerId, player] of Object.entries(room.players)) {
    const revealHand = (!isSpectator && playerId === viewerId) || Boolean(room.winner);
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
      sanitizedExchange[playerId] = (!isSpectator && playerId === viewerId) ? cardId : true;
    }
  }

  const deckLen = room.deck.length;
  const sanitizedDeck = room.deck.map((_, idx) => ({
    id: `deck-${deckLen - idx}`,
    hidden: true
  }));

  const payload = {
    id: room.id,
    viewerId: isSpectator ? null : viewerId,
    isSpectator,
    spectatorCount: Object.keys(room.spectators || {}).length,
    gameType,
    hostId: room.hostId || null,
    isPublic: Boolean(room.isPublic),
    isBotMatch: room.isBotMatch,
    hasBots: Boolean(room.hasBots),
    botCount: Object.values(room.players).filter(p => p.isBot).length,
    maxPlayers: room.maxPlayers || 2,
    difficulty: room.difficulty,
    gameMode: room.gameMode,
    conquianVariant: room.conquianVariant || 'classic9',
    handSize: room.handSize || 8,
    winTarget: room.winTarget || 9,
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
    discardOpen: Boolean(room.discardOpen),
    discardPendingQueue: room.discardPendingQueue || [],
    nextDrawerId: room.nextDrawerId || null,
    canDrawFromDeck: !isSpectator && canPlayerDrawFromDeck(room, viewerId),
    turnTimerSec: room.turnTimerSec || 0,
    turnDeadline: room.turnDeadline || null,
    series: room.series || null,
    actionLog: Array.isArray(room.actionLog) ? room.actionLog : [],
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

const finalizeSeriesIfWinner = (room) => {
  if (!room || !room.winner || room.winner === 'empate') return;
  const res = recordSeriesRoundResult(room);
  if (res.recorded && room.series?.mode !== 'single' && res.seriesWinnerId === room.winner) {
    if (!room.seriesBonusApplied) {
      room.reward = Math.round((room.reward || 100) * (room.series.bonusMultiplier || 1.75));
      room.seriesBonusApplied = true;
    }
    const champName = room.players?.[room.winner]?.name || 'Campeón';
    room.winReason = `${room.winReason || ''} 🏆 ¡${champName} gana la serie!`.trim();
  }
};

const clearTurnTimer = (room) => {
  if (!room) return;
  if (room.turnTimer) {
    clearTimeout(room.turnTimer);
    room.turnTimer = null;
  }
  room.turnDeadline = null;
  room.turnTimerKey = null;
};

let armRoomTurnTimer = () => {};

const emitRoomState = (roomId) => {
  const room = rooms[roomId];
  if (!room) return;
  room.updatedAt = Date.now();
  if (room.lastAction?.text) {
    pushRoomActionLog(room, room.lastAction.text, room.lastAction.type, 8, room.lastAction.id);
  }
  if (room.winner) {
    finalizeSeriesIfWinner(room);
  }
  armRoomTurnTimer(roomId);
  for (const playerId of Object.keys(room.players || {})) {
    if (playerId.startsWith('bot_')) continue;
    io.to(playerId).emit('roomUpdated', sanitizeRoomForPlayer(room, playerId));
  }
  for (const specId of Object.keys(room.spectators || {})) {
    io.to(specId).emit('roomUpdated', sanitizeRoomForPlayer(room, specId));
  }
  scheduleRoomsSave();
};

const SERVER_BOOT_ID = Date.now().toString(36);

const emitMissingRoom = (socket, roomId, callback) => {
  const message = 'La sala caducó o el servidor se actualizó. Inicia una nueva partida.';
  socket.emit('roomExpired', { roomId, message });
  callback?.({ success: false, error: message });
};

const broadcastRoomsList = () => {
  io.emit('roomsListUpdated', { rooms: listOpenRooms(rooms) });
  scheduleRoomsSave();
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
    consumeOpenDiscardState(room);
  }
  const targetCards = room.winTarget || 9;
  room.winner = playerId;
  room.winReason = `¡CONQUIÁN! Completó ${targetCards} cartas válidas en mesa.`;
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
  const targetCards = room.winTarget || 9;
  const tableCards = room.table
    .filter(g => g.ownerId === playerId)
    .reduce((sum, g) => sum + g.cards.length, 0);

  if (tableCards >= targetCards) {
    room.winner = playerId;
    room.winReason = `¡Completó ${targetCards} cartas en la mesa!`;
    room.aiThinking = false;
    room.mustDiscard = false;
    return true;
  }

  if (room.gameMode === 'classic') {
    const player = room.players[playerId];
    const ownTableCards = room.table
      .filter(g => g.ownerId === playerId)
      .flatMap(g => g.cards);
    if (player && ownTableCards.length + player.hand.length >= targetCards) {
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
  const idx = playerIds.indexOf(actorId);
  const nextTurn = idx === -1 ? playerIds[0] : playerIds[(idx + 1) % playerIds.length];

  if (room.deck.length === 0 && room.discard.length === 0) {
    room.winner = 'empate';
    room.winReason = 'Se agotaron todas las cartas del mazo.';
    room.aiThinking = false;
  } else {
    room.currentTurn = nextTurn;
    room.hasDrawn = false;
    room.mustDiscard = false;
    room.discardOpen = false;
    room.discardPendingQueue = [];
    room.nextDrawerId = null;
    room.turnNumber = (room.turnNumber || 1) + 1;
  }

  if (customAction) {
    room.lastAction = customAction;
  }
};

const runForcedBotDiscard = (roomId, botId) => {
  const initialRoom = rooms[roomId];
  if (!initialRoom || initialRoom.phase !== 'playing' || initialRoom.winner) return;
  if (initialRoom.currentTurn !== botId || !initialRoom.mustDiscard) return;
  if (!botId || !botId.startsWith('bot_') || !initialRoom.players[botId]) return;

  const currentGameId = initialRoom.gameId;
  const expectedTurnNumber = initialRoom.turnNumber || 1;
  initialRoom.aiThinking = true;

  setTimeout(() => {
    const room = rooms[roomId];
    if (
      !room ||
      room.phase !== 'playing' ||
      room.winner ||
      room.gameId !== currentGameId ||
      room.currentTurn !== botId ||
      !room.mustDiscard ||
      (room.turnNumber || 1) !== expectedTurnNumber
    ) {
      return;
    }

    const bot = room.players[botId];
    if (!bot) return;

    room.aiThinking = false;
    room.emptyPasses = 0;

    if (bot.hand.length > 0) {
      const difficulty = room.difficulty || 'medium';
      const discard = pickCardToDiscard(botId, room, bot.hand, difficulty) || bot.hand[0];
      bot.hand = bot.hand.filter(c => c.id !== discard.id);
      room.discard.push(discard);
      if (room.gameMode === 'classic') {
        openDiscardOfferRound(room, botId);
        const nextName = room.players[room.currentTurn]?.name || 'siguiente jugador';
        room.lastAction = {
          id: Date.now(),
          type: 'discard',
          actorId: botId,
          text: `${bot.name} fue forzado y pagó ${discard.value} de ${discard.suit} al Pozo — turno de ${nextName}`
        };
      } else {
        advanceTurn(room, botId, {
          id: Date.now(),
          type: 'discard',
          actorId: botId,
          text: `${bot.name} fue forzado y descartó ${discard.value} de ${discard.suit}`
        });
      }
    } else {
      advanceTurn(room, botId, {
        id: Date.now(),
        type: 'pass',
        actorId: botId,
        text: `${bot.name} completó jugada forzada`
      });
    }

    if (room.winner) {
      logEvent('match_winner', { roomId, gameType: 'conquian', winnerId: room.winner });
    }
    emitRoomState(roomId);

    if (!room.winner && room.currentTurn && room.currentTurn.startsWith('bot_')) {
      setTimeout(() => runAITurn(roomId), 450);
    }
  }, 700);
};

const applyExtendOrForceMeld = (room, actorId, { cardId, fromZone = 'hand', targetTableIdx }) => {
  if (!room || room.phase !== 'playing' || room.winner) {
    return { success: false, error: 'La partida no está activa.' };
  }
  if (room.currentTurn !== actorId && room.gameMode === 'classic') {
    return { success: false, error: '¡Espera tu turno!' };
  }

  const player = room.players[actorId];
  const group = room.table[targetTableIdx];
  if (!player || !group) {
    return { success: false, error: 'Grupo no encontrado en la mesa.' };
  }

  const isOwnGroup = group.ownerId === actorId;

  if (room.gameMode === 'classic') {
    if (isOwnGroup && room.mustDiscard) {
      return {
        success: false,
        error: 'Debes descartar 1 carta al Pozo (o forzarla al juego de un rival si encaja).'
      };
    }
    if (!isOwnGroup) {
      if (room.mustDiscard && fromZone !== 'hand') {
        return { success: false, error: 'Descarta 1 carta de tu mano (al Pozo o forzada al rival).' };
      }
      if (!room.mustDiscard && fromZone !== 'discard') {
        return {
          success: false,
          error: 'Solo puedes forzar al rival la carta del Pozo (o tu carta de descarte tras bajar).'
        };
      }
    }
  } else if (room.mustDiscard && isOwnGroup) {
    return { success: false, error: 'Descarta una carta para cerrar tu jugada.' };
  }

  let card = null;
  if (fromZone === 'hand') {
    card = player.hand.find(c => c.id === cardId);
  } else if (fromZone === 'discard' && room.discard.length > 0) {
    if (room.gameMode === 'classic' && !room.discardOpen) {
      return { success: false, error: 'La carta del Pozo ya fue rechazada por todos (cerrada). Roba del Mazo.' };
    }
    const top = room.discard[room.discard.length - 1];
    if (!cardId || top.id === cardId) card = top;
  }

  if (!card) {
    return { success: false, error: 'Carta no disponible.' };
  }

  let nextCards = [...group.cards, card];
  let nextType = group.type || 'custom';

  if (room.gameMode === 'classic') {
    const check = canExtendMeld(group.cards, card);
    if (!check.valid) {
      return {
        success: false,
        error: isOwnGroup
          ? 'Esa carta no encaja en este juego.'
          : 'Esa carta no forma Tercia ni Corrida con el juego del rival.'
      };
    }
    nextCards = check.sortedCards;
    nextType = check.type;
  }

  if (fromZone === 'hand') {
    player.hand = player.hand.filter(c => c.id !== card.id);
  } else {
    room.discard.pop();
    consumeOpenDiscardState(room);
  }

  group.cards = nextCards;
  group.type = nextType;
  room.emptyPasses = 0;

  if (isOwnGroup) {
    room.lastAction = {
      id: Date.now(),
      type: 'meld',
      actorId,
      text: `${player.name} extendió su juego con ${card.value} de ${card.suit}`
    };

    const won = checkWinnerForPlayer(room, actorId);
    if (won) {
      logEvent('match_winner', { roomId: room.id, gameType: 'conquian', winnerId: actorId });
    } else if (fromZone === 'discard' && player.hand.length > 0) {
      room.mustDiscard = true;
    }
  } else {
    const targetOwner = room.players[group.ownerId];
    const targetName = targetOwner ? targetOwner.name : 'su rival';
    room.lastAction = {
      id: Date.now(),
      type: 'force',
      actorId,
      targetId: group.ownerId,
      text: `${player.name} forzó ${card.value} de ${card.suit} en el juego de ${targetName}`
    };

    const targetWon = checkWinnerForPlayer(room, group.ownerId);
    if (targetWon) {
      logEvent('match_winner', {
        roomId: room.id,
        gameType: 'conquian',
        winnerId: group.ownerId,
        reason: 'forced_conquian'
      });
    } else if (room.gameMode === 'classic' && targetOwner) {
      if (targetOwner.hand.length > 0) {
        room.currentTurn = group.ownerId;
        room.mustDiscard = true;
        room.hasDrawn = false;
        room.turnNumber = (room.turnNumber || 1) + 1;
        if (group.ownerId.startsWith('bot_')) {
          runForcedBotDiscard(room.id, group.ownerId);
        } else {
          room.aiThinking = false;
        }
      } else {
        room.mustDiscard = false;
      }
    }
  }

  emitRoomState(room.id);
  return { success: true, forced: !isOwnGroup };
};

const runAITurn = (roomId) => {
  const initialRoom = rooms[roomId];
  if (!initialRoom || (!initialRoom.isBotMatch && !initialRoom.hasBots) || initialRoom.winner) return;

  const botId = initialRoom.currentTurn;
  if (!botId || !botId.startsWith('bot_') || !initialRoom.players[botId]) return;

  if (initialRoom.mustDiscard) {
    return runForcedBotDiscard(roomId, botId);
  }

  const currentGameId = initialRoom.gameId;
  const isTurnStillValid = () => {
    const r = rooms[roomId];
    return Boolean(r && r.gameId === currentGameId && !r.winner && r.players[botId] && r.currentTurn === botId);
  };

  const bot = initialRoom.players[botId];
  const plan = planAITurn(initialRoom, botId);
  if (!plan) return;

  if (plan.passOfferOnly) {
    initialRoom.aiThinking = true;
    initialRoom.lastAction = {
      id: Date.now(),
      type: 'ai',
      actorId: botId,
      text: `${bot.name} está revisando la carta del Pozo...`
    };
    emitRoomState(roomId);

    setTimeout(() => {
      if (!isTurnStillValid()) return;
      const room = rooms[roomId];
      room.aiThinking = false;
      if (room.gameMode === 'classic' && room.discardOpen && Array.isArray(room.discardPendingQueue) && room.discardPendingQueue.length > 0) {
        const passRes = resolveOfferPass(room, botId);
        if (passRes.drawGame) {
          logEvent('match_winner', { roomId, gameType: 'conquian', winnerId: 'empate' });
        } else {
          const nextName = room.players[passRes.nextTurn]?.name || 'siguiente jugador';
          room.lastAction = {
            id: Date.now(),
            type: 'turn',
            actorId: botId,
            text: passRes.recycled
              ? `♻️ Se barajaron ${passRes.recycledCount} cartas del pozo al mazo — turno de ${nextName}`
              : passRes.burned
                ? `Nadie tomó la carta (cerrada) — turno de ${nextName} para robar del Mazo`
                : `${bot.name} pasó la carta — turno de ${nextName}`
          };
        }
      } else {
        advanceTurn(room, botId, {
          id: Date.now(),
          type: 'turn',
          actorId: botId,
          text: `${bot.name} pasó el turno`
        });
      }
      emitRoomState(roomId);

      if (!room.winner && room.currentTurn && room.currentTurn.startsWith('bot_')) {
        setTimeout(() => runAITurn(roomId), 240);
      }
    }, 320);
    return;
  }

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
      room.emptyPasses = 0;
      room.discard.push(drawn);
      room.discardOpen = true;
      room.discardPendingQueue = [];
      room.nextDrawerId = null;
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
        roomAfterDraw.emptyPasses = 0;
        if (plan.meldAction.type === 'conquian') {
          const popDiscard = Boolean(
            plan.meldAction.sourceCard &&
            roomAfterDraw.discard.length > 0 &&
            roomAfterDraw.discard[roomAfterDraw.discard.length - 1].id === plan.meldAction.sourceCard.id
          );
          applyWinningPartition(roomAfterDraw, botId, plan.meldAction.melds, popDiscard);
          logEvent('match_winner', { roomId, gameType: 'conquian', winnerId: botId, reason: 'conquian' });
          emitRoomState(roomId);
          return;
        }

        if (plan.meldAction.sourceCard && roomAfterDraw.discard.length > 0) {
          const top = roomAfterDraw.discard[roomAfterDraw.discard.length - 1];
          if (top.id === plan.meldAction.sourceCard.id) {
            roomAfterDraw.discard.pop();
            consumeOpenDiscardState(roomAfterDraw);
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
          logEvent('match_winner', { roomId, gameType: 'conquian', winnerId: botId });
          emitRoomState(roomAfterDraw.id);
          return;
        }
        emitRoomState(roomId);
      }

      // Step 3: Discard (if from hand) & return turn cleanly
      setTimeout(() => {
        if (!isTurnStillValid()) return;
        const roomFinal = rooms[roomId];
        const botFinal = roomFinal.players[botId];

        let paidCard = null;
        let discardActionText = `${botFinal.name} terminó su turno`;
        if (plan.discardCard) {
          const idxInHand = botFinal.hand.findIndex(c => c.id === plan.discardCard.id);
          if (idxInHand !== -1) {
            const [discarded] = botFinal.hand.splice(idxInHand, 1);
            roomFinal.discard.push(discarded);
            paidCard = discarded;
            discardActionText = `${botFinal.name} descartó ${discarded.value} de ${discarded.suit}`;
          } else {
            discardActionText = `${botFinal.name} dejó ${plan.discardCard.value} de ${plan.discardCard.suit} en el pozo`;
          }
        }

        roomFinal.aiThinking = false;
        const playerCount = Object.keys(roomFinal.players).length;
        let botRecycleNotice = null;
        if (!plan.meldAction && !plan.drawnCard && roomFinal.deck.length === 0) {
          const recycleRes = recycleDiscardIntoDeck(roomFinal);
          if (recycleRes.recycled) {
            botRecycleNotice = `♻️ Se barajaron ${recycleRes.count} cartas del pozo al mazo — turno del siguiente jugador`;
          } else {
            roomFinal.emptyPasses = (roomFinal.emptyPasses || 0) + 1;
            if (roomFinal.discard.length === 0 || roomFinal.emptyPasses >= playerCount) {
              roomFinal.winner = 'empate';
              roomFinal.winReason = 'Se agotó el mazo y ningún jugador pudo bajar.';
            }
          }
        }

        if (!roomFinal.winner) {
          if (roomFinal.gameMode === 'classic' && (paidCard || (!plan.meldAction && plan.drawnCard))) {
            openDiscardOfferRound(roomFinal, botId);
            const nextName = roomFinal.players[roomFinal.currentTurn]?.name || 'siguiente jugador';
            roomFinal.lastAction = {
              id: Date.now(),
              type: paidCard ? 'discard' : 'turn',
              actorId: botId,
              text: paidCard
                ? `${plan.meldAction ? `${roomFinal.lastAction.text} y pagó` : `${botFinal.name} pagó`} ${paidCard.value} de ${paidCard.suit} al Pozo — turno de ${nextName}`
                : `${botFinal.name} pasó ${plan.drawnCard.value} de ${plan.drawnCard.suit} — turno de ${nextName}`
            };
          } else {
            advanceTurn(roomFinal, botId, {
              id: Date.now(),
              type: botRecycleNotice ? 'recycle' : (plan.meldAction ? 'meld' : 'turn'),
              actorId: botId,
              text: botRecycleNotice || (plan.meldAction ? `${roomFinal.lastAction.text} y cedió turno` : discardActionText)
            });
          }
        } else {
          logEvent('match_winner', { roomId, gameType: 'conquian', winnerId: roomFinal.winner });
        }
        emitRoomState(roomId);

        if (!roomFinal.winner && roomFinal.currentTurn && roomFinal.currentTurn.startsWith('bot_')) {
          setTimeout(() => runAITurn(roomId), 450);
        }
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
  const idx = playerIds.indexOf(actorId);
  const nextTurn = idx === -1 ? playerIds[0] : playerIds[(idx + 1) % playerIds.length];
  const allHandsEmpty = Object.values(room.players).every(p => p.hand.length === 0);

  if (allHandsEmpty) {
    const cardsNeeded = playerIds.length * 3;
    if (room.deck.length >= cardsNeeded) {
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
      logEvent('match_winner', { roomId: room.id, gameType: 'escoba', winnerId: room.winner });
    }
  } else {
    room.currentTurn = nextTurn;
    room.turnNumber = (room.turnNumber || 1) + 1;
  }
};

const runEscobaAITurn = (roomId) => {
  const initialRoom = rooms[roomId];
  if (!initialRoom || initialRoom.gameType !== 'escoba' || (!initialRoom.isBotMatch && !initialRoom.hasBots) || initialRoom.winner) return;

  const botId = initialRoom.currentTurn;
  if (!botId || !botId.startsWith('bot_') || !initialRoom.players[botId]) return;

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

    if (!room.winner && room.currentTurn && room.currentTurn.startsWith('bot_')) {
      setTimeout(() => runEscobaAITurn(roomId), 450);
    }
  }, 850);
};

const runAutoTurnTimeout = (roomId, expectedKey) => {
  const room = rooms[roomId];
  if (!room || room.winner || room.turnTimerKey !== expectedKey) return;
  const actorId = room.currentTurn;
  const actor = room.players?.[actorId];
  clearTurnTimer(room);
  if (!actorId || !actor || actorId.startsWith('bot_')) return;

  logEvent('turn_timeout', { roomId, gameType: room.gameType, actorName: actor.name });

  if (room.gameType === 'conquian' && room.phase === 'playing') {
    if (room.mustDiscard && actor.hand.length > 0) {
      const discard = pickCardToDiscard(actorId, room, actor.hand, room.difficulty) || actor.hand[0];
      actor.hand = actor.hand.filter((c) => c.id !== discard.id);
      room.discard.push(discard);
      room.emptyPasses = 0;
      if (room.gameMode === 'classic') {
        openDiscardOfferRound(room, actorId);
        const nextName = room.players[room.currentTurn]?.name || 'siguiente jugador';
        room.lastAction = {
          id: Date.now(),
          type: 'discard',
          actorId,
          text: `⏱️ ${actor.name} pagó ${discard.value} de ${discard.suit} por tiempo — turno de ${nextName}`
        };
      } else {
        advanceTurn(room, actorId, {
          id: Date.now(),
          type: 'discard',
          actorId,
          text: `⏱️ ${actor.name} descartó ${discard.value} de ${discard.suit} por tiempo`
        });
      }
    } else if (room.gameMode === 'classic') {
      if (room.hasDrawn) {
        const topCard = room.discard[room.discard.length - 1];
        openDiscardOfferRound(room, actorId);
        const nextName = room.players[room.currentTurn]?.name || 'siguiente jugador';
        room.emptyPasses = 0;
        room.lastAction = {
          id: Date.now(),
          type: 'turn',
          actorId,
          text: topCard
            ? `⏱️ ${actor.name} pasó ${topCard.value} de ${topCard.suit} por tiempo — turno de ${nextName}`
            : `⏱️ ${actor.name} pasó turno por tiempo`
        };
      } else if (room.discardOpen && Array.isArray(room.discardPendingQueue) && room.discardPendingQueue.length > 0) {
        const res = resolveOfferPass(room, actorId);
        if (res.drawGame) {
          logEvent('match_winner', { roomId, gameType: 'conquian', winnerId: 'empate' });
        } else {
          const nextName = room.players[res.nextTurn]?.name || 'siguiente jugador';
          room.lastAction = {
            id: Date.now(),
            type: 'turn',
            actorId,
            text: `⏱️ ${actor.name} pasó la carta por tiempo — turno de ${nextName}`
          };
        }
      } else {
        if (room.deck.length === 0) recycleDiscardIntoDeck(room);
        if (room.deck.length > 0) {
          const drawn = room.deck.shift();
          room.discard.push(drawn);
          room.emptyPasses = 0;
          openDiscardOfferRound(room, actorId);
          const nextName = room.players[room.currentTurn]?.name || 'siguiente jugador';
          room.lastAction = {
            id: Date.now(),
            type: 'turn',
            actorId,
            text: `⏱️ ${actor.name} sacó y pasó ${drawn.value} de ${drawn.suit} por tiempo — turno de ${nextName}`
          };
        } else {
          room.winner = 'empate';
          room.winReason = 'Se agotó el mazo y ningún jugador pudo bajar.';
        }
      }
    } else {
      advanceTurn(room, actorId, {
        id: Date.now(),
        type: 'turn',
        actorId,
        text: `⏱️ ${actor.name} pasó turno por tiempo`
      });
    }

    emitRoomState(roomId);
    if ((room.isBotMatch || room.hasBots) && !room.winner && room.currentTurn?.startsWith('bot_')) {
      runAITurn(roomId);
    }
    return;
  }

  if (room.gameType === 'escoba' && room.phase === 'playing' && actor.hand.length > 0) {
    const move = chooseEscobaAIMove(actor.hand, room.tableCards, 'easy');
    const handCard = move?.handCard || actor.hand[0];
    const captures = move?.tableCards || [];
    applyEscobaMove(room, actorId, handCard, captures);
    if (room.lastAction?.text) {
      room.lastAction.text = `⏱️ ${room.lastAction.text} (tiempo)`;
    }
    finishEscobaTurn(room, actorId);
    emitRoomState(roomId);
    if ((room.isBotMatch || room.hasBots) && !room.winner && room.currentTurn?.startsWith('bot_')) {
      runEscobaAITurn(roomId);
    }
    return;
  }

  if (['brisca', 'domino', 'poker'].includes(room.gameType)) {
    autoPlayPartyTimeout(roomId);
  }
};

armRoomTurnTimer = (roomId) => {
  const room = rooms[roomId];
  if (!room) return;
  const isPlayablePhase = room.phase === 'playing' || (room.gameType === 'poker' && room.phase === 'betting');
  if (
    !isPlayablePhase ||
    room.winner ||
    !room.turnTimerSec ||
    room.turnTimerSec <= 0 ||
    !room.currentTurn ||
    room.currentTurn.startsWith('bot_') ||
    room.trickResolving ||
    room.aiThinking
  ) {
    clearTurnTimer(room);
    return;
  }

  const nextKey = `${room.gameId}:${room.phase}:${room.turnNumber || 0}:${room.currentTurn}:${room.hasDrawn ? 1 : 0}:${room.mustDiscard ? 1 : 0}:${(room.trickPlays || []).length}:${(room.discardPendingQueue || []).length}`;
  if (room.turnTimer && room.turnTimerKey === nextKey && room.turnDeadline && room.turnDeadline > Date.now()) {
    return;
  }

  clearTurnTimer(room);
  room.turnTimerKey = nextKey;
  room.turnDeadline = Date.now() + room.turnTimerSec * 1000;
  room.turnTimer = setTimeout(() => runAutoTurnTimeout(roomId, nextKey), room.turnTimerSec * 1000);
  room.turnTimer.unref?.();
};

const handleSeatDeparture = (roomId, seatId, leaveReason, closeReason) => {
  const room = rooms[roomId];
  if (!room || !room.players?.[seatId]) return;

  const isActiveMulti = room.phase !== 'lobby' && !room.winner && Object.keys(room.players).length >= 3;
  const otherHumans = Object.entries(room.players).filter(([id, p]) => id !== seatId && !p.isBot);
  if (isActiveMulti && otherHumans.length >= 1) {
    const tk = takeoverSeatWithBot(room, seatId, migratePartyPlayerId);
    if (tk.takenOver) {
      logEvent('bot_takeover', { roomId, gameType: room.gameType, oldName: tk.oldName, botId: tk.botId });
      emitRoomState(roomId);
      broadcastRoomsList();
      if (!room.winner && room.phase === 'playing' && room.currentTurn?.startsWith('bot_') && !room.aiThinking) {
        if (room.gameType === 'escoba') runEscobaAITurn(roomId);
        else if (room.gameType === 'conquian') runAITurn(roomId);
      }
      if (!room.winner && ['brisca', 'domino', 'poker'].includes(room.gameType)) {
        resumePartyRoom(roomId);
      }
      return;
    }
  }

  const depResult = removeRoomPlayerSeat(room, seatId, leaveReason);
  if (!depResult.removed) return;

  if (depResult.shouldCloseRoom) {
    clearRoomDisconnectTimers(room);
    cleanupPartyRoomTimers(room);
    delete rooms[roomId];
    logEvent('room_expired', { roomId, reason: closeReason });
    broadcastRoomsList();
  } else {
    if (depResult.matchEnded) {
      cleanupPartyRoomTimers(room);
    }
    room.aiThinking = false;
    emitRoomState(roomId);
    broadcastRoomsList();

    if ((room.isBotMatch || room.hasBots) && !room.winner && room.phase === 'playing' && room.currentTurn?.startsWith('bot_') && !room.aiThinking) {
      if (room.gameType === 'escoba') {
        runEscobaAITurn(roomId);
      } else if (room.gameType === 'conquian') {
        runAITurn(roomId);
      }
    }
    if (!room.winner && ['brisca', 'domino', 'poker'].includes(room.gameType)) {
      resumePartyRoom(roomId);
    }
  }
};

const scheduleDisconnectExpiry = (roomId, disconnectedId, token, graceMs) => {
  const room = rooms[roomId];
  if (!room) return;
  if (!room.disconnectTimers) room.disconnectTimers = {};
  if (room.disconnectTimers[token]) {
    clearTimeout(room.disconnectTimers[token]);
  }
  const timer = setTimeout(() => {
    const latestRoom = rooms[roomId];
    if (!latestRoom) return;
    const stillDisconnected = latestRoom.players[disconnectedId];
    if (!stillDisconnected || !stillDisconnected.disconnected) return;

    delete latestRoom.disconnectTimers[token];
    handleSeatDeparture(
      roomId,
      disconnectedId,
      `${stillDisconnected.name} no regresó a tiempo.`,
      'reconnect_timeout'
    );
  }, graceMs);
  timer.unref?.();
  room.disconnectTimers[token] = timer;
};

const restorePersistedRooms = () => {
  if (process.env.CONQUIAN_DISABLE_PERSISTENCE === '1') return;
  const loaded = loadRoomsSnapshot();
  let restoredCount = 0;
  for (const [roomId, room] of Object.entries(loaded)) {
    room.aiThinking = false;
    room.trickResolving = false;
    room.turnTimer = null;
    room.turnDeadline = null;
    room.spectators = {};
    room.disconnectTimers = room.disconnectTimers || {};
    rooms[roomId] = room;
    restoredCount++;
    for (const [pid, player] of Object.entries(room.players || {})) {
      if (pid.startsWith('bot_') || player.isBot) continue;
      player.disconnected = true;
      player.disconnectedAt = Date.now();
      scheduleDisconnectExpiry(roomId, pid, player.token || pid, 180000);
    }
  }
  if (restoredCount > 0) {
    logEvent('rooms_restored', { count: restoredCount });
  }
};
restorePersistedRooms();

io.on('connection', (socket) => {
  socket.emit('serverInfo', { bootId: SERVER_BOOT_ID });

  registerMultiGameHandlers({
    io,
    socket,
    rooms,
    emitRoomState,
    broadcastRoomsList,
    logEvent,
    getDifficultyConfig,
    getBotName
  });

  socket.on('createRoom', ({
    roomId,
    playerName,
    isBotMatch,
    botCount = 1,
    maxPlayers = 2,
    isPublic,
    difficulty = 'medium',
    gameMode = 'classic',
    conquianVariant = 'classic9',
    turnTimerSec = 0,
    seriesMode = 'single',
    playerToken
  }, callback) => {
    if (!roomId || rooms[roomId]) {
      return callback?.({ success: false, error: 'La sala ya existe o es inválida' });
    }

    const diffCfg = getDifficultyConfig(difficulty);
    const variantCfg = getConquianVariantConfig(conquianVariant);
    const normalizedMode = gameMode === 'sandbox' ? 'sandbox' : 'classic';
    const bots = isBotMatch ? clampBotCount(botCount) : 0;
    const scaled = isBotMatch
      ? scaleBotRewards(diffCfg, bots)
      : { reward: 100, xpWin: 80 };
    const effectiveMaxPlayers = isBotMatch
      ? bots + 1
      : Math.max(2, Math.min(4, Number(maxPlayers) || 2));
    const roomPublic = typeof isPublic === 'boolean' ? isPublic : !isBotMatch;
    const allowedTimers = [0, 15, 30, 45];
    const cleanTimerSec = allowedTimers.includes(Number(turnTimerSec)) ? Number(turnTimerSec) : 0;

    rooms[roomId] = {
      id: roomId,
      gameType: 'conquian',
      hostId: socket.id,
      isPublic: roomPublic,
      isBotMatch: Boolean(isBotMatch),
      hasBots: Boolean(isBotMatch),
      botCount: bots,
      maxPlayers: effectiveMaxPlayers,
      difficulty: diffCfg.id,
      gameMode: normalizedMode,
      conquianVariant: variantCfg.id,
      handSize: variantCfg.handSize,
      winTarget: variantCfg.winTarget,
      stake: isBotMatch ? diffCfg.stake : 50,
      reward: scaled.reward,
      xpWin: scaled.xpWin,
      xpLoss: isBotMatch ? diffCfg.xpLoss : 25,
      players: {},
      spectators: {},
      deck: [],
      discard: [],
      table: [],
      currentTurn: null,
      hasDrawn: false,
      mustDiscard: false,
      discardOpen: false,
      discardPendingQueue: [],
      nextDrawerId: null,
      emptyPasses: 0,
      deckRecycles: 0,
      winner: null,
      winReason: null,
      phase: 'lobby',
      exchangeSelections: {},
      lastAction: null,
      actionLog: [],
      aiThinking: false,
      turnNumber: 1,
      gameId: null,
      turnTimerSec: cleanTimerSec,
      turnDeadline: null,
      series: initRoomSeries(isBotMatch ? 'single' : seriesMode, 'conquian'),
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

    for (let i = 0; i < bots; i++) {
      const botId = `bot_${i + 1}`;
      rooms[roomId].players[botId] = {
        id: botId,
        token: botId,
        name: getBotName(diffCfg.id, i),
        isBot: true,
        disconnected: false,
        hand: []
      };
    }

    logEvent('room_created', { roomId, gameType: 'conquian', isBotMatch: Boolean(isBotMatch), maxPlayers: effectiveMaxPlayers, isPublic: roomPublic });
    broadcastRoomsList();
    callback?.({ success: true, room: sanitizeRoomForPlayer(rooms[roomId], socket.id) });
  });

  socket.on('createEscobaRoom', ({
    roomId,
    playerName,
    isBotMatch,
    botCount = 1,
    maxPlayers = 2,
    isPublic,
    difficulty = 'medium',
    turnTimerSec = 0,
    seriesMode = 'single',
    playerToken
  }, callback) => {
    if (!roomId || rooms[roomId]) {
      return callback?.({ success: false, error: 'La sala ya existe o es inválida' });
    }

    const diffCfg = getDifficultyConfig(difficulty);
    const bots = isBotMatch ? clampBotCount(botCount) : 0;
    const scaled = isBotMatch
      ? scaleBotRewards(diffCfg, bots)
      : { reward: 100, xpWin: 80 };
    const effectiveMaxPlayers = isBotMatch
      ? bots + 1
      : Math.max(2, Math.min(4, Number(maxPlayers) || 2));
    const roomPublic = typeof isPublic === 'boolean' ? isPublic : !isBotMatch;
    const allowedTimers = [0, 15, 30, 45];
    const cleanTimerSec = allowedTimers.includes(Number(turnTimerSec)) ? Number(turnTimerSec) : 0;

    rooms[roomId] = {
      id: roomId,
      gameType: 'escoba',
      hostId: socket.id,
      isPublic: roomPublic,
      isBotMatch: Boolean(isBotMatch),
      hasBots: Boolean(isBotMatch),
      botCount: bots,
      maxPlayers: effectiveMaxPlayers,
      difficulty: diffCfg.id,
      gameMode: 'escoba',
      stake: isBotMatch ? diffCfg.stake : 50,
      reward: scaled.reward,
      xpWin: scaled.xpWin,
      xpLoss: isBotMatch ? diffCfg.xpLoss : 25,
      players: {},
      spectators: {},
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
      actionLog: [],
      aiThinking: false,
      turnNumber: 1,
      gameId: null,
      turnTimerSec: cleanTimerSec,
      turnDeadline: null,
      series: initRoomSeries(isBotMatch ? 'single' : seriesMode, 'escoba'),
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

    for (let i = 0; i < bots; i++) {
      const botId = `bot_${i + 1}`;
      rooms[roomId].players[botId] = {
        id: botId,
        token: botId,
        name: getBotName(diffCfg.id, i),
        isBot: true,
        disconnected: false,
        hand: [],
        captured: [],
        escobas: 0
      };
    }

    logEvent('room_created', { roomId, gameType: 'escoba', isBotMatch: Boolean(isBotMatch), maxPlayers: effectiveMaxPlayers, isPublic: roomPublic });
    broadcastRoomsList();
    callback?.({ success: true, room: sanitizeRoomForPlayer(rooms[roomId], socket.id) });
  });

  const reclaimSeatForSocket = (roomId, room, oldSocketId, player, { silentIfAlreadyConnected = false } = {}) => {
    if (player?.token && room.disconnectTimers?.[player.token]) {
      clearTimeout(room.disconnectTimers[player.token]);
      delete room.disconnectTimers[player.token];
    }

    const wasOfflineOrMigrated = Boolean(player?.disconnected || oldSocketId !== socket.id);
    migrateRoomPlayerSeat(room, oldSocketId, socket.id, migratePartyPlayerId);
    socket.join(roomId);

    if (wasOfflineOrMigrated || !silentIfAlreadyConnected) {
      if (room.phase !== 'lobby' && !room.winner) {
        room.lastAction = {
          id: Date.now(),
          type: 'info',
          actorId: socket.id,
          text: `${player.name} se reconectó a la mesa`
        };
      }
      logEvent('rejoin_success', { roomId, gameType: room.gameType, isBotMatch: room.isBotMatch });
    }

    emitRoomState(roomId);
    broadcastRoomsList();

    if ((room.isBotMatch || room.hasBots) && !room.winner && room.phase === 'playing' && room.currentTurn?.startsWith('bot_') && !room.aiThinking) {
      if (room.gameType === 'escoba') {
        runEscobaAITurn(roomId);
      } else if (room.gameType === 'conquian') {
        runAITurn(roomId);
      }
    }
    if (!room.winner && ['brisca', 'domino', 'poker'].includes(room.gameType)) {
      resumePartyRoom(roomId);
    }
  };

  socket.on('joinRoom', ({ roomId, playerName, playerToken, allowSpectate = false }, callback) => {
    const room = rooms[roomId];
    if (room && playerToken) {
      const existingEntry = Object.entries(room.players).find(([, p]) => !p.isBot && p.token === playerToken);
      if (existingEntry) {
        const [oldSocketId, existingPlayer] = existingEntry;
        reclaimSeatForSocket(roomId, room, oldSocketId, existingPlayer, { silentIfAlreadyConnected: true });
        callback?.({ success: true, room: sanitizeRoomForPlayer(room, socket.id), rejoined: true });
        return;
      }
    }
    if (room && Object.keys(room.players).length < (room.maxPlayers || 2) && !room.isBotMatch && room.phase === 'lobby') {
      const nextSeat = Object.keys(room.players).length + 1;
      room.players[socket.id] = {
        id: socket.id,
        token: playerToken || socket.id,
        name: playerName || `Jugador ${nextSeat}`,
        isBot: false,
        disconnected: false,
        hand: [],
        captured: [],
        escobas: 0,
        points: 0,
        stack: 500,
        bet: 0,
        tablaIds: room.gameType === 'loteria' ? generateLoteriaTablaIds() : [],
        markedIndices: []
      };
      socket.join(roomId);
      logEvent('room_joined', { roomId, gameType: room.gameType, playerCount: Object.keys(room.players).length });
      callback?.({ success: true, room: sanitizeRoomForPlayer(room, socket.id) });
      emitRoomState(roomId);
      broadcastRoomsList();
    } else if (room && allowSpectate && !room.isBotMatch) {
      if (!room.spectators) room.spectators = {};
      room.spectators[socket.id] = {
        id: socket.id,
        name: playerName || 'Espectador',
        joinedAt: Date.now()
      };
      socket.join(roomId);
      logEvent('spectator_joined', { roomId, gameType: room.gameType, spectatorCount: Object.keys(room.spectators).length });
      callback?.({ success: true, spectating: true, room: sanitizeRoomForPlayer(room, socket.id) });
      emitRoomState(roomId);
    } else {
      callback?.({ success: false, error: 'Sala llena, ya iniciada o no encontrada' });
    }
  });

  socket.on('spectateRoom', ({ roomId, playerName }, callback) => {
    const room = rooms[roomId];
    if (!room) {
      return callback?.({ success: false, error: 'Sala no encontrada.' });
    }
    if (room.players?.[socket.id]) {
      return callback?.({ success: true, spectating: false, room: sanitizeRoomForPlayer(room, socket.id) });
    }
    if (!room.spectators) room.spectators = {};
    room.spectators[socket.id] = {
      id: socket.id,
      name: playerName || 'Espectador',
      joinedAt: Date.now()
    };
    socket.join(roomId);
    logEvent('spectator_joined', { roomId, gameType: room.gameType, spectatorCount: Object.keys(room.spectators).length });
    callback?.({ success: true, spectating: true, room: sanitizeRoomForPlayer(room, socket.id) });
    emitRoomState(roomId);
  });

  socket.on('rejoinRoom', ({ roomId, playerToken }, callback) => {
    const room = rooms[roomId];
    if (!room || !playerToken) {
      logEvent('rejoin_failed', { roomId, reason: 'room_not_found' });
      return callback?.({ success: false, error: 'Sala no disponible para reconexión.' });
    }

    const entry = Object.entries(room.players).find(([, p]) => !p.isBot && p.token === playerToken);
    if (!entry) {
      logEvent('rejoin_failed', { roomId, reason: 'session_not_found' });
      return callback?.({ success: false, error: 'Sesión no encontrada en esta sala.' });
    }

    const [oldSocketId, player] = entry;
    reclaimSeatForSocket(roomId, room, oldSocketId, player, { silentIfAlreadyConnected: true });
    callback?.({ success: true, room: sanitizeRoomForPlayer(room, socket.id) });
  });

  socket.on('leaveRoom', ({ roomId }) => {
    const room = rooms[roomId];
    if (!room) return;

    if (room.spectators?.[socket.id] && !room.players?.[socket.id]) {
      delete room.spectators[socket.id];
      socket.leave(roomId);
      emitRoomState(roomId);
      return;
    }

    const leavingPlayer = room.players[socket.id];
    if (leavingPlayer?.token && room.disconnectTimers?.[leavingPlayer.token]) {
      clearTimeout(room.disconnectTimers[leavingPlayer.token]);
      delete room.disconnectTimers[leavingPlayer.token];
    }

    socket.leave(roomId);
    handleSeatDeparture(roomId, socket.id, 'Tu oponente abandonó la sala.', 'leave');
  });

  const advanceSeriesBeforeRedeal = (room) => {
    if (!room?.series) return;
    if (room.series.seriesWinnerId) {
      room.series = initRoomSeries(room.series.mode, room.gameType);
      room.seriesBonusApplied = false;
    } else if (room.winner && room.winner !== 'empate' && room.series.mode !== 'single') {
      room.series.roundNumber = (room.series.roundNumber || 1) + 1;
      room.series.lastRecordedGameId = null;
    }
  };

  socket.on('dealCards', ({ roomId }) => {
    const room = rooms[roomId];
    if (!room) return emitMissingRoom(socket, roomId);
    pruneDisconnectedHumans(room);
    if (Object.keys(room.players).length < 2) return;

    advanceSeriesBeforeRedeal(room);
    room.deck = generateDeck();
    room.discard = [];
    room.table = [];
    room.currentTurn = Object.keys(room.players).find(id => !id.startsWith('bot_')) || Object.keys(room.players)[0];
    room.winner = null;
    room.winReason = null;
    room.hasDrawn = false;
    room.mustDiscard = false;
    room.discardOpen = false;
    room.discardPendingQueue = [];
    room.nextDrawerId = room.currentTurn;
    room.emptyPasses = 0;
    room.deckRecycles = 0;
    room.aiThinking = false;
    room.turnNumber = 1;
    room.phase = 'exchange';
    room.exchangeSelections = {};
    room.gameId = Date.now();
    const dealCount = room.handSize || 8;
    room.lastAction = {
      id: Date.now(),
      type: 'deal',
      text: `Cartas repartidas (${dealCount}) — Elige 1 carta para intercambiar`
    };

    for (const playerId of Object.keys(room.players)) {
      room.players[playerId].hand = [];
      for (let i = 0; i < dealCount; i++) {
        if (room.deck.length > 0) room.players[playerId].hand.push(room.deck.shift());
      }
    }

    if (room.isBotMatch || room.hasBots) {
      for (const [botId, p] of Object.entries(room.players)) {
        if (!p.isBot) continue;
        const chosen = chooseExchangeCard(p.hand, room.difficulty);
        if (chosen) {
          room.exchangeSelections[botId] = chosen.id;
        }
      }
    }

    emitRoomState(roomId);
    broadcastRoomsList();
  });

  socket.on('selectExchangeCard', ({ roomId, cardId }) => {
    const room = rooms[roomId];
    if (!room) return emitMissingRoom(socket, roomId);
    if (room.phase !== 'exchange') return;
    const player = room.players[socket.id];
    if (!player || !player.hand.some(c => c.id === cardId)) return;

    room.exchangeSelections[socket.id] = cardId;

    const pIds = Object.keys(room.players);
    if (Object.keys(room.exchangeSelections).length === pIds.length) {
      const chosenCards = {};
      for (const pid of pIds) {
        const hand = room.players[pid].hand;
        const idx = hand.findIndex(c => c.id === room.exchangeSelections[pid]);
        if (idx !== -1) {
          chosenCards[pid] = hand.splice(idx, 1)[0];
        }
      }

      for (let i = 0; i < pIds.length; i++) {
        const nextPid = pIds[(i + 1) % pIds.length];
        if (chosenCards[pIds[i]]) {
          room.players[nextPid].hand.push(chosenCards[pIds[i]]);
        }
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
    if (!room) return emitMissingRoom(socket, roomId, callback);
    if (room.phase !== 'playing' || room.winner) {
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
    if (room.gameMode === 'classic' && !canPlayerDrawFromDeck(room, socket.id)) {
      return callback?.({
        success: false,
        error: 'Hay una carta activa en el Pozo: juégala, fuérzala o pulsa "Pasar Carta" para que los demás jugadores decidan.'
      });
    }
    if (room.deck.length === 0) {
      return callback?.({ success: false, error: 'El mazo está vacío.' });
    }

    const drawn = room.deck.shift();
    room.discard.push(drawn);
    room.hasDrawn = true;
    room.discardOpen = true;
    room.discardPendingQueue = [];
    room.nextDrawerId = null;
    room.emptyPasses = 0;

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
    if (!room) return emitMissingRoom(socket, roomId, callback);
    if (room.phase !== 'playing' || room.winner) {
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
    const topDiscard = !room.mustDiscard && room.discard.length > 0 && (room.gameMode !== 'classic' || room.discardOpen)
      ? room.discard[room.discard.length - 1]
      : null;

    const targetCards = room.winTarget || 9;
    const check = canDeclareConquian(ownTableCards, player.hand, topDiscard, targetCards);
    if (!check.valid) {
      return callback?.({ success: false, error: `Aún no tienes ${targetCards} cartas válidas combinables en mesa.` });
    }

    applyWinningPartition(room, socket.id, check.melds, check.useTopDiscard);
    emitRoomState(roomId);
    callback?.({ success: true });
  });

  socket.on('submitMeld', ({ roomId, cardIds = [], tableCardIds = [], includeTopDiscard = false }, callback) => {
    const room = rooms[roomId];
    if (!room) return emitMissingRoom(socket, roomId, callback);
    if (room.phase !== 'playing' || room.winner) {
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
    if (includeTopDiscard && room.gameMode === 'classic' && !room.discardOpen) {
      return callback?.({ success: false, error: 'La carta del Pozo ya fue rechazada por todos (cerrada). Roba del Mazo.' });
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
        consumeOpenDiscardState(room);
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
      room.emptyPasses = 0;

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
      consumeOpenDiscardState(room);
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
    room.emptyPasses = 0;

    const won = checkWinnerForPlayer(room, socket.id);
    if (!won && topDiscard && player.hand.length > 0) {
      room.mustDiscard = true;
    }

    emitRoomState(roomId);
    callback?.({ success: true, meldType });
  });

  socket.on('extendMeld', ({ roomId, cardId, fromZone = 'hand', targetTableIdx }, callback) => {
    const room = rooms[roomId];
    if (!room) return emitMissingRoom(socket, roomId, callback);
    const result = applyExtendOrForceMeld(room, socket.id, {
      cardId,
      fromZone,
      targetTableIdx
    });
    callback?.(result);
  });

  socket.on('discardCard', ({ roomId, cardId }, callback) => {
    const room = rooms[roomId];
    if (!room) return emitMissingRoom(socket, roomId, callback);
    if (room.phase !== 'playing' || room.winner) {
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
    room.emptyPasses = 0;

    if (room.gameMode === 'classic') {
      openDiscardOfferRound(room, socket.id);
      const nextName = room.players[room.currentTurn]?.name || 'siguiente jugador';
      room.lastAction = {
        id: Date.now(),
        type: 'discard',
        actorId: socket.id,
        text: `${player.name} pagó ${discarded.value} de ${discarded.suit} al Pozo — turno de ${nextName}`
      };
    } else {
      advanceTurn(room, socket.id, {
        id: Date.now(),
        type: 'discard',
        actorId: socket.id,
        text: `${player.name} descartó ${discarded.value} de ${discarded.suit}`
      });
    }

    emitRoomState(roomId);
    callback?.({ success: true });

    if ((room.isBotMatch || room.hasBots) && !room.winner && room.currentTurn?.startsWith('bot_')) {
      runAITurn(roomId);
    }
  });

  socket.on('moveCard', ({ roomId, cardId, fromZone, toZone }) => {
    const room = rooms[roomId];
    if (!room) return emitMissingRoom(socket, roomId);
    if (room.phase !== 'playing' || room.winner) return;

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
        if (!canPlayerDrawFromDeck(room, socket.id)) {
          socket.emit('actionError', {
            message: 'Hay una carta activa en el Pozo: juégala, fuérzala o pulsa "Pasar Carta" para que los demás jugadores decidan.'
          });
          return;
        }
        if (room.deck.length === 0) return;
        const drawn = room.deck.shift();
        room.discard.push(drawn);
        room.hasDrawn = true;
        room.discardOpen = true;
        room.discardPendingQueue = [];
        room.nextDrawerId = null;
        room.emptyPasses = 0;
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
        const result = applyExtendOrForceMeld(room, socket.id, {
          cardId,
          fromZone,
          targetTableIdx: idx
        });
        if (!result.success && result.error) {
          socket.emit('actionError', { message: result.error });
        }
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
        room.emptyPasses = 0;
        openDiscardOfferRound(room, socket.id);
        const nextName = room.players[room.currentTurn]?.name || 'siguiente jugador';
        room.lastAction = {
          id: Date.now(),
          type: 'discard',
          actorId: socket.id,
          text: `${player.name} pagó ${discarded.value} de ${discarded.suit} al Pozo — turno de ${nextName}`
        };
        emitRoomState(roomId);
        if ((room.isBotMatch || room.hasBots) && !room.winner && room.currentTurn?.startsWith('bot_')) {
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

    if ((room.isBotMatch || room.hasBots) && !room.winner && room.currentTurn?.startsWith('bot_')) {
      runAITurn(roomId);
    }
  });

  socket.on('passTurn', ({ roomId }, callback) => {
    const room = rooms[roomId];
    if (!room) return emitMissingRoom(socket, roomId, callback);
    if (room.phase !== 'playing' || room.winner) return;
    if (room.currentTurn !== socket.id) {
      return callback?.({ success: false, error: 'No es tu turno.' });
    }
    if (room.gameMode === 'classic' && room.mustDiscard) {
      return callback?.({ success: false, error: 'Debes descartar una carta de tu mano antes de terminar el turno.' });
    }

    const player = room.players[socket.id];
    if (room.gameMode === 'classic') {
      if (room.hasDrawn) {
        const topCard = room.discard[room.discard.length - 1];
        openDiscardOfferRound(room, socket.id);
        const nextName = room.players[room.currentTurn]?.name || 'siguiente jugador';
        room.emptyPasses = 0;
        room.lastAction = {
          id: Date.now(),
          type: 'turn',
          actorId: socket.id,
          text: topCard
            ? `${player?.name || 'Jugador'} pasó ${topCard.value} de ${topCard.suit} — turno de ${nextName}`
            : `${player?.name || 'Jugador'} pasó el turno a ${nextName}`
        };
      } else if (room.discardOpen && Array.isArray(room.discardPendingQueue) && room.discardPendingQueue.length > 0) {
        const res = resolveOfferPass(room, socket.id);
        if (res.drawGame) {
          logEvent('match_winner', { roomId, gameType: 'conquian', winnerId: 'empate' });
        } else {
          const nextName = room.players[res.nextTurn]?.name || 'siguiente jugador';
          room.lastAction = {
            id: Date.now(),
            type: 'turn',
            actorId: socket.id,
            text: res.recycled
              ? `♻️ Se barajaron ${res.recycledCount} cartas del pozo al mazo — turno de ${nextName}`
              : res.burned
                ? `Nadie tomó la carta (cerrada) — turno de ${nextName} para robar del Mazo`
                : `${player?.name || 'Jugador'} pasó la carta — turno de ${nextName}`
          };
        }
      } else if (room.deck.length > 0) {
        return callback?.({
          success: false,
          error: 'Es tu turno de robar una carta del Mazo (o bajar un juego de tu mano).'
        });
      } else {
        const recycleRes = recycleDiscardIntoDeck(room);
        if (recycleRes.recycled) {
          room.lastAction = {
            id: Date.now(),
            type: 'recycle',
            actorId: socket.id,
            text: `♻️ Se barajaron ${recycleRes.count} cartas del pozo al mazo — turno de ${player?.name || 'Jugador'}`
          };
          emitRoomState(roomId);
          return callback?.({
            success: true,
            recycled: true,
            message: 'Se barajaron las cartas del pozo al mazo. Ya puedes robar del Mazo.'
          });
        }
        room.winner = 'empate';
        room.winReason = 'Se agotó el mazo y ningún jugador pudo bajar.';
        logEvent('match_winner', { roomId, gameType: 'conquian', winnerId: 'empate' });
        emitRoomState(roomId);
        return callback?.({ success: true });
      }

      emitRoomState(roomId);
      callback?.({ success: true });

      if ((room.isBotMatch || room.hasBots) && !room.winner && room.currentTurn?.startsWith('bot_')) {
        runAITurn(roomId);
      }
      return;
    }

    const playerCount = Object.keys(room.players).length;
    if (room.deck.length === 0 && !room.hasDrawn) {
      room.emptyPasses = (room.emptyPasses || 0) + 1;
      if (room.discard.length === 0 || room.emptyPasses >= playerCount) {
        room.winner = 'empate';
        room.winReason = 'Se agotó el mazo y ningún jugador pudo bajar.';
        logEvent('match_winner', { roomId, gameType: 'conquian', winnerId: 'empate' });
        emitRoomState(roomId);
        return callback?.({ success: true });
      }
    } else {
      room.emptyPasses = 0;
    }

    advanceTurn(room, socket.id, {
      id: Date.now(),
      type: 'turn',
      actorId: socket.id,
      text: `${player?.name || 'Jugador'} pasó el turno`
    });

    emitRoomState(roomId);
    callback?.({ success: true });

    if ((room.isBotMatch || room.hasBots) && !room.winner && room.currentTurn?.startsWith('bot_')) {
      runAITurn(roomId);
    }
  });

  socket.on('dealEscoba', ({ roomId }) => {
    const room = rooms[roomId];
    if (!room) return emitMissingRoom(socket, roomId);
    if (room.gameType !== 'escoba') return;
    pruneDisconnectedHumans(room);
    if (Object.keys(room.players).length < 2) return;

    advanceSeriesBeforeRedeal(room);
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
    broadcastRoomsList();
  });

  socket.on('playEscobaCard', ({ roomId, cardId, tableCardIds = [] }, callback) => {
    const room = rooms[roomId];
    if (!room) return emitMissingRoom(socket, roomId, callback);
    if (room.gameType !== 'escoba' || room.phase !== 'playing' || room.winner) {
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

    if ((room.isBotMatch || room.hasBots) && !room.winner && room.currentTurn?.startsWith('bot_')) {
      runEscobaAITurn(roomId);
    }
  });

  socket.on('sendReaction', ({ roomId, emoji }) => {
    const room = rooms[roomId];
    const sender = room?.players?.[socket.id] || room?.spectators?.[socket.id];
    if (!room || !sender || !ALLOWED_REACTIONS.has(emoji)) return;

    io.to(roomId).emit('reaction', {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: socket.id,
      senderName: sender.name,
      emoji,
      text: null,
      isChat: false
    });
  });

  socket.on('sendQuickChat', ({ roomId, text }, callback) => {
    const room = rooms[roomId];
    const sender = room?.players?.[socket.id] || room?.spectators?.[socket.id];
    const cleanText = String(text || '').trim();
    if (!room || !sender || !ALLOWED_QUICK_CHATS.has(cleanText)) {
      return callback?.({ success: false, error: 'Mensaje rápido no válido.' });
    }

    io.to(roomId).emit('reaction', {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: socket.id,
      senderName: sender.name,
      emoji: null,
      text: cleanText,
      isChat: true
    });
    pushRoomActionLog(room, `💬 ${sender.name}: ${cleanText}`, 'info', 8);
    callback?.({ success: true });
  });

  socket.on('syncProfile', (payload, callback) => {
    const saved = syncProfile(payload);
    if (!saved) return callback?.({ success: false });
    callback?.({ success: true, profile: saved });
  });

  socket.on('setProfilePin', ({ token, pin }, callback) => {
    callback?.(setProfilePin(token, pin));
  });

  socket.on('recoverProfile', ({ name, pin }, callback) => {
    callback?.(recoverProfileByPin(name, pin));
  });

  socket.on('getLeaderboard', ({ sortBy = 'wins', limit = 25 } = {}, callback) => {
    callback?.({ success: true, leaderboard: getLeaderboard({ sortBy, limit }) });
  });

  socket.on('disconnect', () => {
    for (const roomId of Object.keys(rooms)) {
      const room = rooms[roomId];
      if (room.spectators?.[socket.id]) {
        delete room.spectators[socket.id];
        emitRoomState(roomId);
      }
      const player = room.players[socket.id];
      if (!player) continue;

      player.disconnected = true;
      const graceMs = getReconnectGraceMs(room);
      const graceText = graceMs >= 60000 ? `${Math.round(graceMs / 60000)} min` : `${Math.round(graceMs / 1000)}s`;
      const token = player.token;

      if (room.phase !== 'lobby' && !room.winner) {
        room.lastAction = {
          id: Date.now(),
          type: 'info',
          text: `${player.name} se desconectó — esperando reconexión (${graceText})...`
        };
      }

      logEvent('player_disconnected', {
        roomId,
        playerName: player.name,
        phase: room.phase,
        graceMs,
        isBotMatch: room.isBotMatch
      });
      emitRoomState(roomId);
      broadcastRoomsList();

      scheduleDisconnectExpiry(roomId, socket.id, token, graceMs);
    }
  });
});

app.get(['/api/leaderboard', '/conquian/api/leaderboard'], (req, res) => {
  const sortBy = String(req.query.sortBy || 'wins');
  const limit = Number(req.query.limit || 25);
  res.json({ success: true, leaderboard: getLeaderboard({ sortBy, limit }) });
});

app.use((req, res) => {
  res.sendFile(path.join(__dirname, '../client/dist/index.html'));
});

const flushRoomsOnExit = () => {
  if (roomsSaveTimer) {
    clearTimeout(roomsSaveTimer);
    roomsSaveTimer = null;
  }
  saveRoomsSnapshot(rooms);
};

if (require.main === module) {
  process.once('SIGINT', () => {
    flushRoomsOnExit();
    process.exit(0);
  });
  process.once('SIGTERM', () => {
    flushRoomsOnExit();
    process.exit(0);
  });

  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

module.exports = { app, server, io, rooms };
