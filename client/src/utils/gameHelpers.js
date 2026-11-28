export const SUITS = ['oros', 'copas', 'espadas', 'bastos'];
export const VALUES = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];

export const SUIT_META = {
  oros: { label: 'Oros', color: '#d97706', accent: '#fef3c7' },
  copas: { label: 'Copas', color: '#dc2626', accent: '#fee2e2' },
  espadas: { label: 'Espadas', color: '#1e3a8a', accent: '#dbeafe' },
  bastos: { label: 'Bastos', color: '#15803d', accent: '#dcfce7' }
};

export const DIFFICULTIES = [
  {
    id: 'easy',
    label: 'Principiante',
    botName: 'Bot Novato',
    stake: 25,
    reward: 50,
    xpWin: 35,
    xpLoss: 10,
    stars: 1,
    color: '#10b981',
    description: 'Ideal para aprender reglas. Juega relajado y comete descuidos.'
  },
  {
    id: 'medium',
    label: 'Intermedio',
    botName: 'Bot Táctico',
    stake: 50,
    reward: 110,
    xpWin: 70,
    xpLoss: 20,
    stars: 2,
    color: '#f59e0b',
    description: 'Arma corridas, extiende juegos y evita regalarte cartas.'
  },
  {
    id: 'hard',
    label: 'Maestro',
    botName: 'Maestro Conquián',
    stake: 100,
    reward: 240,
    xpWin: 130,
    xpLoss: 35,
    stars: 3,
    color: '#ef4444',
    description: 'Cuenta cartas vistas, protege tus juegos y castiga cada descarte.'
  }
];

export const GAME_MODES = [
  {
    id: 'classic',
    label: 'Clásico',
    description: 'Reglas oficiales: solo bajas Tercias o Corridas válidas y respetas turnos.'
  },
  {
    id: 'sandbox',
    label: 'Sandbox Libre',
    description: 'Mesa libre: mueve y agrupa cartas a tu manera sin validación estricta.'
  }
];

export const getDifficultyMeta = (id) => {
  return DIFFICULTIES.find(d => d.id === id) || DIFFICULTIES[1];
};

export const getCardLabel = (value) => {
  if (value === 1) return 'As';
  if (value === 10) return 'Sota';
  if (value === 11) return 'Caballo';
  if (value === 12) return 'Rey';
  return String(value);
};

export const getCardShortLabel = (value) => {
  if (value === 1) return 'AS';
  if (value === 10) return 'SOTA';
  if (value === 11) return 'CAB';
  if (value === 12) return 'REY';
  return null;
};

export const getSequenceIndex = (val) => {
  if (val >= 1 && val <= 7) return val;
  if (val === 10) return 8;
  if (val === 11) return 9;
  if (val === 12) return 10;
  return -1;
};

export const isValidMeld = (cards) => {
  if (!Array.isArray(cards) || cards.length < 3) {
    return { valid: false, type: null, sortedCards: null };
  }

  const uniqueIds = new Set(cards.map(c => c?.id));
  if (uniqueIds.size !== cards.length) {
    return { valid: false, type: null, sortedCards: null };
  }

  // Tercia (3 or 4 same value, distinct suits)
  if (cards.length <= 4) {
    const val = cards[0].value;
    const suits = new Set(cards.map(c => c.suit));
    if (cards.every(c => c.value === val) && suits.size === cards.length) {
      const suitOrder = { oros: 0, copas: 1, espadas: 2, bastos: 3 };
      const sortedCards = [...cards].sort((a, b) => suitOrder[a.suit] - suitOrder[b.suit]);
      return { valid: true, type: 'tercia', sortedCards };
    }
  }

  // Corrida (3+ same suit, consecutive sequence indices)
  const suit = cards[0].suit;
  if (cards.every(c => c.suit === suit && getSequenceIndex(c.value) !== -1)) {
    const sorted = [...cards].sort((a, b) => getSequenceIndex(a.value) - getSequenceIndex(b.value));
    let consecutive = true;
    for (let i = 1; i < sorted.length; i++) {
      if (getSequenceIndex(sorted[i].value) !== getSequenceIndex(sorted[i - 1].value) + 1) {
        consecutive = false;
        break;
      }
    }
    if (consecutive) {
      return { valid: true, type: 'corrida', sortedCards: sorted };
    }
  }

  return { valid: false, type: null, sortedCards: null };
};

export const canExtendMeld = (meldCards, card) => {
  if (!Array.isArray(meldCards) || meldCards.length < 3 || !card) {
    return { valid: false, type: null, sortedCards: null };
  }
  if (meldCards.some(c => c.id === card.id)) {
    return { valid: false, type: null, sortedCards: null };
  }
  return isValidMeld([...meldCards, card]);
};

export const sortHand = (hand, mode = 'suit') => {
  if (!Array.isArray(hand)) return [];
  const suitOrder = { oros: 0, copas: 1, espadas: 2, bastos: 3 };
  return [...hand].sort((a, b) => {
    if (mode === 'value') {
      const idxDiff = getSequenceIndex(a.value) - getSequenceIndex(b.value);
      if (idxDiff !== 0) return idxDiff;
      return (suitOrder[a.suit] ?? 9) - (suitOrder[b.suit] ?? 9);
    }
    const sDiff = (suitOrder[a.suit] ?? 9) - (suitOrder[b.suit] ?? 9);
    if (sDiff !== 0) return sDiff;
    return getSequenceIndex(a.value) - getSequenceIndex(b.value);
  });
};

const RANKS = [
  'Novato',
  'Aficionado',
  'Tahúr',
  'Jugador de Salón',
  'Veterano',
  'Maestro del Conquián',
  'Leyenda'
];

export const getPlayerProgress = (totalXp = 0) => {
  let remaining = Math.max(0, Math.floor(totalXp));
  let level = 1;
  let requiredForNext = 100;

  while (remaining >= requiredForNext) {
    remaining -= requiredForNext;
    level += 1;
    requiredForNext = 100 + (level - 1) * 50;
  }

  const rankIndex = Math.min(RANKS.length - 1, Math.floor((level - 1) / 2));
  const percent = Math.min(100, Math.round((remaining / requiredForNext) * 100));

  return {
    level,
    rank: RANKS[rankIndex],
    currentXp: remaining,
    nextLevelXp: requiredForNext,
    percent,
    totalXp
  };
};
