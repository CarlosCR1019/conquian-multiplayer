export const MISSION_CATALOG = [
  {
    id: 'win_any_2',
    title: 'Calentando Mesa',
    description: 'Gana 2 partidas en cualquier juego del club',
    target: 2,
    rewardCoins: 80,
    rewardXp: 50,
    icon: '🏆',
    match: ({ won }) => (won ? 1 : 0)
  },
  {
    id: 'play_4',
    title: 'Noche de Salón',
    description: 'Completa 4 partidas (local o multijugador)',
    target: 4,
    rewardCoins: 90,
    rewardXp: 60,
    icon: '🃏',
    match: () => 1
  },
  {
    id: 'win_spanish',
    title: 'Maestro de Baraja Española',
    description: 'Gana 2 partidas en Conquián, Escoba, Brisca o Siete y Medio',
    target: 2,
    rewardCoins: 110,
    rewardXp: 70,
    icon: '🪙',
    match: ({ won, gameType }) => (won && ['conquian', 'escoba', 'brisca', 'siete'].includes(gameType) ? 1 : 0)
  },
  {
    id: 'win_english',
    title: 'Alta Escuela',
    description: 'Gana 2 rondas en Blackjack, Hold’em, Video Poker, Solitario o Mayor/Menor',
    target: 2,
    rewardCoins: 115,
    rewardXp: 75,
    icon: '♠️',
    match: ({ won, gameType }) => (won && ['blackjack', 'poker', 'videopoker', 'solitaire', 'hilo'].includes(gameType) ? 1 : 0)
  },
  {
    id: 'win_mexican',
    title: 'Tradición Mexicana',
    description: 'Gana 1 partida en Dominó Mexicano o Lotería',
    target: 1,
    rewardCoins: 95,
    rewardXp: 65,
    icon: '🎺',
    match: ({ won, gameType }) => (won && ['domino', 'loteria'].includes(gameType) ? 1 : 0)
  },
  {
    id: 'streak_2',
    title: 'Racha Imparable',
    description: 'Alcanza una racha de 2 victorias seguidas',
    target: 2,
    rewardCoins: 130,
    rewardXp: 85,
    icon: '🔥',
    setMode: true,
    match: ({ streak }) => Math.max(0, Number(streak) || 0)
  }
];

export const getDayKey = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const getDailyMissionsForDate = (dayKey = getDayKey()) => {
  let hash = 0;
  for (let i = 0; i < dayKey.length; i++) {
    hash = (hash * 31 + dayKey.charCodeAt(i)) >>> 0;
  }
  const picks = [];
  const pool = [...MISSION_CATALOG];
  let seed = hash;
  while (picks.length < 3 && pool.length > 0) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const idx = seed % pool.length;
    picks.push(pool.splice(idx, 1)[0]);
  }
  return picks;
};

export const createFreshDailyState = (dayKey = getDayKey()) => {
  const missions = getDailyMissionsForDate(dayKey);
  return {
    dayKey,
    missions: missions.map((m) => ({
      id: m.id,
      progress: 0,
      claimed: false
    }))
  };
};

export const normalizeDailyState = (raw, dayKey = getDayKey()) => {
  if (!raw || raw.dayKey !== dayKey || !Array.isArray(raw.missions) || raw.missions.length !== 3) {
    return createFreshDailyState(dayKey);
  }
  const catalogMap = Object.fromEntries(MISSION_CATALOG.map((m) => [m.id, m]));
  if (raw.missions.some((m) => !catalogMap[m.id])) {
    return createFreshDailyState(dayKey);
  }
  return raw;
};

export const recordMatchForChallenges = (state, result, dayKey = getDayKey()) => {
  const current = normalizeDailyState(state, dayKey);
  const catalogMap = Object.fromEntries(MISSION_CATALOG.map((m) => [m.id, m]));
  let newlyCompleted = 0;

  const updatedMissions = current.missions.map((entry) => {
    const def = catalogMap[entry.id];
    if (!def) return entry;
    const prev = entry.progress || 0;
    const deltaOrVal = def.match(result || {});
    const nextProgress = def.setMode
      ? Math.min(def.target, Math.max(prev, deltaOrVal))
      : Math.min(def.target, prev + Math.max(0, deltaOrVal));
    if (prev < def.target && nextProgress >= def.target) {
      newlyCompleted += 1;
    }
    return {
      ...entry,
      progress: nextProgress
    };
  });

  return {
    state: {
      dayKey,
      missions: updatedMissions
    },
    newlyCompleted
  };
};

export const claimDailyChallenge = (state, missionId, dayKey = getDayKey()) => {
  const current = normalizeDailyState(state, dayKey);
  const def = MISSION_CATALOG.find((m) => m.id === missionId);
  if (!def) return { claimed: false, rewardCoins: 0, rewardXp: 0, state: current };

  const targetEntry = current.missions.find((m) => m.id === missionId);
  if (!targetEntry || targetEntry.claimed || targetEntry.progress < def.target) {
    return { claimed: false, rewardCoins: 0, rewardXp: 0, state: current };
  }

  return {
    claimed: true,
    rewardCoins: def.rewardCoins,
    rewardXp: def.rewardXp,
    mission: def,
    state: {
      dayKey,
      missions: current.missions.map((m) => (m.id === missionId ? { ...m, claimed: true } : m))
    }
  };
};
