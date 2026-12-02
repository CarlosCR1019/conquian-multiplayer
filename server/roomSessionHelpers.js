const RECONNECT_GRACE_ACTIVE_MS = 180000;
const RECONNECT_GRACE_IDLE_MS = 90000;
const RECONNECT_GRACE_BOT_IDLE_MS = 30000;

const getReconnectGraceMs = (room) => {
  if (room && room.phase !== 'lobby' && !room.winner) {
    return RECONNECT_GRACE_ACTIVE_MS;
  }
  return room?.isBotMatch ? RECONNECT_GRACE_BOT_IDLE_MS : RECONNECT_GRACE_IDLE_MS;
};

const migrateRoomPlayerSeat = (room, oldSocketId, newSocketId, migratePartyPlayerId) => {
  if (!room || !room.players?.[oldSocketId]) return false;

  if (oldSocketId !== newSocketId) {
    const player = room.players[oldSocketId];
    const orderedPlayers = {};
    for (const [id, p] of Object.entries(room.players)) {
      if (id === oldSocketId) {
        orderedPlayers[newSocketId] = {
          ...player,
          id: newSocketId,
          disconnected: false
        };
      } else {
        orderedPlayers[id] = p;
      }
    }
    room.players = orderedPlayers;

    if (room.hostId === oldSocketId) room.hostId = newSocketId;
    for (const group of room.table || []) {
      if (group.ownerId === oldSocketId) group.ownerId = newSocketId;
    }
    if (room.currentTurn === oldSocketId) room.currentTurn = newSocketId;
    if (room.winner === oldSocketId) room.winner = newSocketId;
    if (room.lastCapturerId === oldSocketId) room.lastCapturerId = newSocketId;
    if (room.nextDrawerId === oldSocketId) room.nextDrawerId = newSocketId;
    if (Array.isArray(room.discardPendingQueue)) {
      room.discardPendingQueue = room.discardPendingQueue.map((id) => (id === oldSocketId ? newSocketId : id));
    }
    if (room.exchangeSelections && Object.prototype.hasOwnProperty.call(room.exchangeSelections, oldSocketId)) {
      room.exchangeSelections[newSocketId] = room.exchangeSelections[oldSocketId];
      delete room.exchangeSelections[oldSocketId];
    }
    if (room.series?.scores && Object.prototype.hasOwnProperty.call(room.series.scores, oldSocketId)) {
      const prevScore = room.series.scores[oldSocketId];
      room.series.scores[newSocketId] = { ...prevScore, id: newSocketId };
      delete room.series.scores[oldSocketId];
      if (room.series.seriesWinnerId === oldSocketId) {
        room.series.seriesWinnerId = newSocketId;
      }
    }
    migratePartyPlayerId?.(room, oldSocketId, newSocketId);
  } else {
    room.players[oldSocketId].disconnected = false;
  }

  return true;
};

const pushRoomActionLog = (room, text, type = 'info', maxItems = 8, actionId = null) => {
  if (!room || !text) return;
  if (!Array.isArray(room.actionLog)) room.actionLog = [];
  const key = actionId || `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  if (actionId && room.actionLog.some((entry) => entry.id === actionId)) return;
  room.actionLog.push({ id: key, text, type, at: Date.now() });
  if (room.actionLog.length > maxItems) {
    room.actionLog.splice(0, room.actionLog.length - maxItems);
  }
};

const initRoomSeries = (seriesMode = 'single', gameType = 'conquian') => {
  const normalizedMode = (seriesMode === 'bo3' || (seriesMode === 'points100' && (gameType === 'domino' || gameType === 'brisca')))
    ? seriesMode
    : 'single';
  return {
    mode: normalizedMode,
    targetWins: normalizedMode === 'bo3' ? 2 : normalizedMode === 'single' ? 1 : 0,
    targetPoints: normalizedMode === 'points100' ? 100 : 0,
    roundNumber: 1,
    scores: {},
    seriesWinnerId: null,
    lastRecordedGameId: null,
    bonusMultiplier: normalizedMode === 'points100' ? 2 : normalizedMode === 'bo3' ? 1.75 : 1
  };
};

const ensureSeriesScoresInitialized = (room) => {
  if (!room?.series) return;
  if (!room.series.scores) room.series.scores = {};
  for (const [pid, player] of Object.entries(room.players || {})) {
    if (!room.series.scores[pid]) {
      room.series.scores[pid] = {
        id: pid,
        name: player.name,
        isBot: Boolean(player.isBot),
        wins: 0,
        points: 0
      };
    } else {
      room.series.scores[pid].name = player.name;
      room.series.scores[pid].isBot = Boolean(player.isBot);
    }
  }
};

const recordSeriesRoundResult = (room) => {
  if (!room?.series || !room.winner || room.winner === 'empate') {
    return { recorded: false, seriesWinnerId: room?.series?.seriesWinnerId || null };
  }
  const gid = room.gameId || 'round';
  if (room.series.lastRecordedGameId === gid) {
    return { recorded: false, seriesWinnerId: room.series.seriesWinnerId || null };
  }
  ensureSeriesScoresInitialized(room);
  room.series.lastRecordedGameId = gid;

  const winnerId = room.winner;
  if (!room.series.scores[winnerId]) {
    const wp = room.players?.[winnerId];
    room.series.scores[winnerId] = {
      id: winnerId,
      name: wp?.name || 'Ganador',
      isBot: Boolean(wp?.isBot),
      wins: 0,
      points: 0
    };
  }
  room.series.scores[winnerId].wins += 1;

  if (room.gameType === 'brisca') {
    for (const [pid, player] of Object.entries(room.players || {})) {
      if (!room.series.scores[pid]) continue;
      room.series.scores[pid].points = (room.series.scores[pid].points || 0) + (player.points || 0);
    }
  } else if (room.gameType === 'domino') {
    let oppPips = 0;
    for (const [pid, player] of Object.entries(room.players || {})) {
      if (pid === winnerId) continue;
      for (const tile of player.hand || []) {
        oppPips += (tile.left || 0) + (tile.right || 0);
      }
    }
    room.series.scores[winnerId].points = (room.series.scores[winnerId].points || 0) + Math.max(oppPips, 10);
  } else if (room.gameType === 'escoba' && room.scoreBreakdown?.[winnerId]) {
    room.series.scores[winnerId].points =
      (room.series.scores[winnerId].points || 0) + (room.scoreBreakdown[winnerId].totalPoints || 0);
  }

  if (room.series.mode === 'points100') {
    const contenders = Object.values(room.series.scores)
      .filter((s) => (s.points || 0) >= (room.series.targetPoints || 100))
      .sort((a, b) => (b.points || 0) - (a.points || 0) || (b.wins || 0) - (a.wins || 0));
    if (contenders.length > 0) {
      room.series.seriesWinnerId = contenders[0].id;
    }
  } else if (room.series.targetWins > 0) {
    if ((room.series.scores[winnerId]?.wins || 0) >= room.series.targetWins) {
      room.series.seriesWinnerId = winnerId;
    }
  }

  return { recorded: true, seriesWinnerId: room.series.seriesWinnerId || null };
};

const takeoverSeatWithBot = (room, removedId, migratePartyPlayerId) => {
  const player = room?.players?.[removedId];
  if (!room || !player || player.isBot) {
    return { takenOver: false, botId: null, oldName: null, shouldCloseRoom: false };
  }

  const remainingHumans = Object.entries(room.players)
    .filter(([id, p]) => id !== removedId && !p.isBot)
    .map(([, p]) => p);

  if (remainingHumans.length === 0) {
    return { takenOver: false, botId: null, oldName: player.name, shouldCloseRoom: true };
  }

  const suffix = `${Date.now().toString(36).slice(-3)}${Math.random().toString(36).slice(2, 5)}`;
  const botId = `bot_takeover_${suffix}`;
  const oldName = player.name;
  const botName = oldName.endsWith('(Bot)') ? oldName : `${oldName} (Bot)`;

  const orderedPlayers = {};
  for (const [id, p] of Object.entries(room.players)) {
    if (id === removedId) {
      orderedPlayers[botId] = {
        ...p,
        id: botId,
        token: botId,
        name: botName,
        isBot: true,
        disconnected: false
      };
    } else {
      orderedPlayers[id] = p;
    }
  }
  room.players = orderedPlayers;
  room.hasBots = true;

  if (room.hostId === removedId || !room.players[room.hostId] || room.players[room.hostId]?.isBot) {
    const nextHost = remainingHumans.find((p) => !p.disconnected) || remainingHumans[0];
    room.hostId = nextHost.id;
  }

  for (const group of room.table || []) {
    if (group.ownerId === removedId) group.ownerId = botId;
  }
  if (room.currentTurn === removedId) room.currentTurn = botId;
  if (room.winner === removedId) room.winner = botId;
  if (room.lastCapturerId === removedId) room.lastCapturerId = botId;
  if (room.nextDrawerId === removedId) room.nextDrawerId = botId;
  if (Array.isArray(room.discardPendingQueue)) {
    room.discardPendingQueue = room.discardPendingQueue.map((id) => (id === removedId ? botId : id));
  }
  if (room.series?.scores && Object.prototype.hasOwnProperty.call(room.series.scores, removedId)) {
    const prev = room.series.scores[removedId];
    room.series.scores[botId] = { ...prev, id: botId, name: botName, isBot: true };
    delete room.series.scores[removedId];
    if (room.series.seriesWinnerId === removedId) {
      room.series.seriesWinnerId = botId;
    }
  }

  if (room.phase === 'exchange') {
    const hand = room.players[botId]?.hand || [];
    if (hand.length > 0 && !room.exchangeSelections?.[botId]) {
      room.exchangeSelections = room.exchangeSelections || {};
      room.exchangeSelections[botId] = hand[0].id;
    }
    if (room.exchangeSelections && Object.prototype.hasOwnProperty.call(room.exchangeSelections, removedId)) {
      room.exchangeSelections[botId] = room.exchangeSelections[removedId];
      delete room.exchangeSelections[removedId];
    }
    completeExchangeIfReady(room);
  } else if (room.exchangeSelections && Object.prototype.hasOwnProperty.call(room.exchangeSelections, removedId)) {
    delete room.exchangeSelections[removedId];
  }

  migratePartyPlayerId?.(room, removedId, botId);

  room.lastAction = {
    id: Date.now(),
    type: 'ai',
    actorId: botId,
    text: `🤖 ${botName} tomó el asiento de ${oldName} para continuar la partida`
  };

  return { takenOver: true, botId, oldName, botName, shouldCloseRoom: false };
};

const completeExchangeIfReady = (room) => {
  if (!room || room.phase !== 'exchange') return false;
  const pIds = Object.keys(room.players || {});
  if (pIds.length < 2) return false;
  if (!pIds.every((pid) => Boolean(room.exchangeSelections?.[pid]))) return false;

  const chosenCards = {};
  for (const pid of pIds) {
    const hand = room.players[pid]?.hand;
    if (!Array.isArray(hand)) continue;
    const idx = hand.findIndex((c) => c.id === room.exchangeSelections[pid]);
    if (idx !== -1) {
      chosenCards[pid] = hand.splice(idx, 1)[0];
    }
  }

  for (let i = 0; i < pIds.length; i++) {
    const nextPid = pIds[(i + 1) % pIds.length];
    if (chosenCards[pIds[i]] && Array.isArray(room.players[nextPid]?.hand)) {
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
  return true;
};

const removeRoomPlayerSeat = (room, removedId, reasonLabel = 'Salió de la mesa.') => {
  const oldIds = Object.keys(room?.players || {});
  const removedIndex = oldIds.indexOf(removedId);
  const removedPlayer = room?.players?.[removedId];
  if (!room || !removedPlayer) {
    return {
      removed: false,
      removedPlayer: null,
      shouldCloseRoom: false,
      matchEnded: false,
      turnAdvanced: false,
      exchangeCompleted: false
    };
  }

  delete room.players[removedId];
  if (room.exchangeSelections) {
    delete room.exchangeSelections[removedId];
  }

  const remainingHumans = Object.values(room.players).filter((p) => !p.isBot);
  if (remainingHumans.length === 0) {
    return {
      removed: true,
      removedPlayer,
      shouldCloseRoom: true,
      matchEnded: false,
      turnAdvanced: false,
      exchangeCompleted: false
    };
  }

  if (room.hostId === removedId || (room.hostId && !room.players[room.hostId])) {
    const nextHost = remainingHumans.find((p) => !p.disconnected) || remainingHumans[0];
    room.hostId = nextHost.id;
  }

  let matchEnded = false;
  let turnAdvanced = false;
  let exchangeCompleted = false;

  if (!room.winner && room.phase !== 'lobby') {
    if (remainingHumans.length === 1 && !room.isBotMatch && !room.hasBots) {
      room.winner = remainingHumans[0].id;
      room.winReason = reasonLabel;
      room.aiThinking = false;
      matchEnded = true;
    } else {
      exchangeCompleted = completeExchangeIfReady(room);
      if (Array.isArray(room.discardPendingQueue)) {
        room.discardPendingQueue = room.discardPendingQueue.filter(
          (id) => id !== removedId && Boolean(room.players[id])
        );
      }
      const nextIds = Object.keys(room.players);
      if (room.nextDrawerId === removedId) {
        room.nextDrawerId = nextIds.length > 0 ? nextIds[Math.max(0, removedIndex) % nextIds.length] : null;
      }
      if (
        room.discardOpen &&
        Array.isArray(room.discardPendingQueue) &&
        room.discardPendingQueue.length === 0 &&
        !room.hasDrawn &&
        !room.mustDiscard
      ) {
        room.discardOpen = false;
        if (room.nextDrawerId && room.players[room.nextDrawerId]) {
          room.currentTurn = room.nextDrawerId;
        }
        room.nextDrawerId = null;
        turnAdvanced = true;
      }
      if ((room.currentTurn === removedId || (room.currentTurn && !room.players[room.currentTurn])) && nextIds.length > 0) {
        room.currentTurn = nextIds[Math.max(0, removedIndex) % nextIds.length];
        room.hasDrawn = false;
        room.mustDiscard = false;
        room.aiThinking = false;
        turnAdvanced = true;
        room.lastAction = {
          id: Date.now(),
          type: 'info',
          text: `${removedPlayer.name} salió de la mesa — turno de ${room.players[room.currentTurn]?.name || 'siguiente jugador'}`
        };
      } else if (turnAdvanced) {
        room.hasDrawn = false;
        room.mustDiscard = false;
        room.aiThinking = false;
        room.lastAction = {
          id: Date.now(),
          type: 'info',
          text: `${removedPlayer.name} salió de la mesa — turno de ${room.players[room.currentTurn]?.name || 'siguiente jugador'}`
        };
      }
      if (room.gameType === 'poker' && room.phase === 'betting' && Array.isArray(room.actedIds)) {
        room.actedIds = room.actedIds.filter((id) => id !== removedId);
      }
    }
  }

  return {
    removed: true,
    removedPlayer,
    shouldCloseRoom: false,
    matchEnded,
    turnAdvanced,
    exchangeCompleted
  };
};

const pruneDisconnectedHumans = (room) => {
  const removed = [];
  if (!room || !room.players) return removed;

  for (const [id, player] of Object.entries(room.players)) {
    if (player.isBot || !player.disconnected) continue;
    if (player.token && room.disconnectTimers?.[player.token]) {
      clearTimeout(room.disconnectTimers[player.token]);
      delete room.disconnectTimers[player.token];
    }
    delete room.players[id];
    if (room.exchangeSelections) delete room.exchangeSelections[id];
    removed.push(player);
  }

  if (removed.length > 0) {
    const humans = Object.values(room.players).filter((p) => !p.isBot);
    if (humans.length > 0 && (!room.hostId || !room.players[room.hostId])) {
      room.hostId = (humans.find((p) => !p.disconnected) || humans[0]).id;
    }
  }
  return removed;
};

module.exports = {
  RECONNECT_GRACE_ACTIVE_MS,
  RECONNECT_GRACE_IDLE_MS,
  RECONNECT_GRACE_BOT_IDLE_MS,
  getReconnectGraceMs,
  migrateRoomPlayerSeat,
  completeExchangeIfReady,
  removeRoomPlayerSeat,
  pruneDisconnectedHumans,
  pushRoomActionLog,
  initRoomSeries,
  ensureSeriesScoresInitialized,
  recordSeriesRoundResult,
  takeoverSeatWithBot
};
