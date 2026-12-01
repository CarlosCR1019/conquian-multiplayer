const fs = require('fs');
const path = require('path');

const DEFAULT_SNAPSHOT_PATH = path.join(__dirname, 'data', 'rooms-snapshot.json');
const DEFAULT_MAX_AGE_MS = 30 * 60 * 1000;
const FINISHED_ROOM_MAX_AGE_MS = 10 * 60 * 1000;

const isPersistenceDisabled = () => process.env.CONQUIAN_DISABLE_PERSISTENCE === '1';

const isTimerLikeKey = (key) => /(?:timer|interval)s?$/i.test(key);

const cloneSerializable = (value) => {
  if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'function' || typeof value === 'undefined' || typeof value === 'symbol') {
    return undefined;
  }
  if (Array.isArray(value)) {
    return value.map((item) => cloneSerializable(item)).filter((item) => item !== undefined);
  }
  if (typeof value === 'object') {
    if (typeof value.hasRef === 'function' || typeof value._onTimeout === 'function') {
      return undefined;
    }
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      if (key === 'disconnectTimers' || isTimerLikeKey(key)) {
        continue;
      }
      const cloned = cloneSerializable(val);
      if (cloned !== undefined) {
        out[key] = cloned;
      }
    }
    return out;
  }
  return undefined;
};

/**
 * Serializa solo salas con humanos activos o recién terminadas,
 * eliminando handles de timers no serializables.
 */
const serializeRooms = (rooms, now = Date.now()) => {
  const out = {};
  for (const [roomId, room] of Object.entries(rooms || {})) {
    if (!room || !room.players) continue;
    const humans = Object.values(room.players).filter((p) => p && !p.isBot);
    if (humans.length === 0) continue;

    const refTime = room.updatedAt || room.finishedAt || room.gameId || room.createdAt || now;
    if (room.winner && (now - refTime) > FINISHED_ROOM_MAX_AGE_MS) {
      continue;
    }

    const sanitized = cloneSerializable(room);
    if (!sanitized) continue;
    sanitized.disconnectTimers = {};
    sanitized.botTimer = null;
    sanitized.callerInterval = null;
    sanitized.aiThinking = false;
    sanitized.trickResolving = false;
    out[roomId] = sanitized;
  }
  return out;
};

/**
 * Escribe de forma atómica el estado actual de salas en disco.
 */
const saveRoomsSnapshot = (rooms, filePath = DEFAULT_SNAPSHOT_PATH) => {
  if (isPersistenceDisabled()) return false;
  try {
    const dir = path.dirname(filePath);
    fs.mkdirSync(dir, { recursive: true });
    const payload = {
      savedAt: Date.now(),
      rooms: serializeRooms(rooms)
    };
    const tmpPath = `${filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(payload), 'utf8');
    fs.renameSync(tmpPath, filePath);
    return true;
  } catch (err) {
    console.error('[roomStore] Error saving snapshot:', err.message);
    return false;
  }
};

/**
 * Carga salas persistidas en disco si no superan maxAgeMs.
 */
const loadRoomsSnapshot = (filePath = DEFAULT_SNAPSHOT_PATH, maxAgeMs = DEFAULT_MAX_AGE_MS) => {
  if (isPersistenceDisabled() || !fs.existsSync(filePath)) return {};
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.rooms !== 'object' || !parsed.rooms) return {};
    if (Date.now() - Number(parsed.savedAt || 0) > maxAgeMs) return {};

    const restored = {};
    for (const [roomId, room] of Object.entries(parsed.rooms)) {
      if (!room || !room.players) continue;
      restored[roomId] = {
        ...room,
        disconnectTimers: {},
        botTimer: null,
        callerInterval: null,
        aiThinking: false,
        trickResolving: false
      };
    }
    return restored;
  } catch (err) {
    console.error('[roomStore] Error loading snapshot:', err.message);
    return {};
  }
};

module.exports = {
  DEFAULT_SNAPSHOT_PATH,
  serializeRooms,
  saveRoomsSnapshot,
  loadRoomsSnapshot
};
