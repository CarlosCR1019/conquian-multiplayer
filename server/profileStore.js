const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const DEFAULT_PROFILES_PATH = path.join(__dirname, 'data', 'profiles.json');
const isPersistenceDisabled = () => process.env.CONQUIAN_DISABLE_PERSISTENCE === '1';

const hashPin = (pin, salt = crypto.randomBytes(16).toString('hex')) => {
  const hash = crypto.scryptSync(String(pin), salt, 32).toString('hex');
  return `${salt}:${hash}`;
};

const verifyPin = (pin, stored) => {
  if (!stored || typeof stored !== 'string' || !stored.includes(':')) return false;
  const [salt, expectedHex] = stored.split(':');
  const candidate = crypto.scryptSync(String(pin), salt, 32);
  const expected = Buffer.from(expectedHex, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
};

class ProfileStore {
  constructor(filePath = DEFAULT_PROFILES_PATH) {
    this.filePath = filePath;
    this.profiles = {};
    this.loaded = false;
  }

  ensureLoaded() {
    if (this.loaded) return;
    this.loaded = true;
    if (isPersistenceDisabled() || !fs.existsSync(this.filePath)) return;
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.profiles === 'object' && parsed.profiles) {
        this.profiles = parsed.profiles;
      }
    } catch (err) {
      console.error('[profileStore] Error loading profiles:', err.message);
    }
  }

  save() {
    if (isPersistenceDisabled()) return false;
    try {
      const dir = path.dirname(this.filePath);
      fs.mkdirSync(dir, { recursive: true });
      const tmp = `${this.filePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify({ updatedAt: Date.now(), profiles: this.profiles }), 'utf8');
      fs.renameSync(tmp, this.filePath);
      return true;
    } catch (err) {
      console.error('[profileStore] Error saving profiles:', err.message);
      return false;
    }
  }

  toPublicProfile(profile) {
    if (!profile) return null;
    return {
      name: profile.name,
      coins: profile.coins ?? 500,
      xp: profile.xp ?? 0,
      wins: profile.wins ?? 0,
      losses: profile.losses ?? 0,
      streak: profile.streak ?? 0,
      bestStreak: profile.bestStreak ?? 0,
      equippedAvatar: profile.equippedAvatar || 'crown',
      equippedFrame: profile.equippedFrame || 'classic',
      equippedBack: profile.equippedBack || 'classic',
      equippedTable: profile.equippedTable || 'emerald',
      equippedLoteriaMarker: profile.equippedLoteriaMarker || 'frijol',
      unlockedItems: Array.isArray(profile.unlockedItems) ? profile.unlockedItems : [],
      hasPin: Boolean(profile.pinHash),
      updatedAt: profile.updatedAt || Date.now()
    };
  }

  syncProfile(payload = {}) {
    this.ensureLoaded();
    const token = String(payload.token || '').trim();
    const name = String(payload.name || '').trim().slice(0, 24);
    if (!token || !name) return null;

    const existing = this.profiles[token] || {};
    const coins = Math.max(0, Math.min(9999999, Math.floor(Number(payload.coins ?? existing.coins ?? 500) || 0)));
    const xp = Math.max(0, Math.min(9999999, Math.floor(Number(payload.xp ?? existing.xp ?? 0) || 0)));
    const wins = Math.max(0, Math.floor(Number(payload.wins ?? existing.wins ?? 0) || 0));
    const losses = Math.max(0, Math.floor(Number(payload.losses ?? existing.losses ?? 0) || 0));
    const streak = Math.max(0, Math.floor(Number(payload.streak ?? existing.streak ?? 0) || 0));
    const bestStreak = Math.max(streak, existing.bestStreak || 0, Math.floor(Number(payload.bestStreak || 0) || 0));

    const mergedUnlocked = new Set([
      ...(Array.isArray(existing.unlockedItems) ? existing.unlockedItems : []),
      ...(Array.isArray(payload.unlockedItems) ? payload.unlockedItems : [])
    ]);

    this.profiles[token] = {
      ...existing,
      token,
      name,
      coins: Math.max(0, coins),
      xp: Math.max(existing.xp || 0, xp),
      wins: Math.max(existing.wins || 0, wins),
      losses: Math.max(existing.losses || 0, losses),
      streak,
      bestStreak,
      unlockedItems: [...mergedUnlocked],
      equippedBack: payload.equippedBack || existing.equippedBack || 'classic',
      equippedTable: payload.equippedTable || existing.equippedTable || 'emerald',
      equippedAvatar: payload.equippedAvatar || existing.equippedAvatar || 'crown',
      equippedFrame: payload.equippedFrame || existing.equippedFrame || 'classic',
      equippedLoteriaMarker: payload.equippedLoteriaMarker || existing.equippedLoteriaMarker || 'frijol',
      pinHash: existing.pinHash || null,
      updatedAt: Date.now()
    };

    this.save();
    return this.toPublicProfile(this.profiles[token]);
  }

  setProfilePin(token, pin) {
    this.ensureLoaded();
    const cleanToken = String(token || '').trim();
    const cleanPin = String(pin || '').trim();
    if (!cleanToken || !this.profiles[cleanToken]) {
      return { success: false, error: 'Sincroniza tu perfil primero jugando o guardando tu nombre.' };
    }
    if (!/^\d{4}$/.test(cleanPin)) {
      return { success: false, error: 'El PIN debe tener exactamente 4 dígitos.' };
    }
    this.profiles[cleanToken].pinHash = hashPin(cleanPin);
    this.profiles[cleanToken].updatedAt = Date.now();
    this.save();
    return { success: true, hasPin: true };
  }

  recoverProfileByPin(name, pin) {
    this.ensureLoaded();
    const cleanName = String(name || '').trim().toLowerCase();
    const cleanPin = String(pin || '').trim();
    if (!cleanName || !/^\d{4}$/.test(cleanPin)) {
      return { success: false, error: 'Ingresa tu nombre exacto y PIN de 4 dígitos.' };
    }

    const candidates = Object.values(this.profiles)
      .filter((p) => p && p.pinHash && String(p.name || '').trim().toLowerCase() === cleanName)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

    for (const candidate of candidates) {
      if (verifyPin(cleanPin, candidate.pinHash)) {
        return {
          success: true,
          token: candidate.token,
          profile: this.toPublicProfile(candidate)
        };
      }
    }
    return { success: false, error: 'Nombre o PIN incorrecto.' };
  }

  getLeaderboard({ sortBy = 'wins', limit = 25 } = {}) {
    this.ensureLoaded();
    const maxItems = Math.max(1, Math.min(50, Number(limit) || 25));
    const list = Object.values(this.profiles)
      .filter((p) => p && p.name)
      .map((p) => ({
        name: p.name,
        coins: p.coins ?? 500,
        xp: p.xp ?? 0,
        wins: p.wins ?? 0,
        losses: p.losses ?? 0,
        streak: p.streak ?? 0,
        bestStreak: p.bestStreak ?? 0,
        equippedAvatar: p.equippedAvatar || 'crown',
        equippedFrame: p.equippedFrame || 'classic',
        updatedAt: p.updatedAt || 0
      }));

    list.sort((a, b) => {
      if (sortBy === 'xp') return (b.xp - a.xp) || (b.wins - a.wins);
      if (sortBy === 'bestStreak') return (b.bestStreak - a.bestStreak) || (b.wins - a.wins);
      if (sortBy === 'coins') return (b.coins - a.coins) || (b.wins - a.wins);
      return (b.wins - a.wins) || (b.xp - a.xp);
    });

    return list.slice(0, maxItems);
  }
}

const defaultProfileStore = new ProfileStore();

module.exports = {
  ProfileStore,
  defaultProfileStore,
  syncProfile: (payload) => defaultProfileStore.syncProfile(payload),
  setProfilePin: (token, pin) => defaultProfileStore.setProfilePin(token, pin),
  recoverProfileByPin: (name, pin) => defaultProfileStore.recoverProfileByPin(name, pin),
  getLeaderboard: (opts) => defaultProfileStore.getLeaderboard(opts)
};
