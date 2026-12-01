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
    migratePartyPlayerId?.(room, oldSocketId, newSocketId);
  } else {
    room.players[oldSocketId].disconnected = false;
  }

  return true;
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
  pruneDisconnectedHumans
};
