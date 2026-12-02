export const SUITS = ['oros', 'copas', 'espadas', 'bastos'];
export const VALUES = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];

export const SUIT_META = {
  oros: { label: 'Oros', color: '#b45309', accent: '#fef3c7', pintaCuts: 0 },
  copas: { label: 'Copas', color: '#b91c1c', accent: '#fee2e2', pintaCuts: 1 },
  espadas: { label: 'Espadas', color: '#1e3a8a', accent: '#dbeafe', pintaCuts: 2 },
  bastos: { label: 'Bastos', color: '#166534', accent: '#dcfce7', pintaCuts: 3 }
};

export const DIFFICULTIES = [
  {
    id: 'easy',
    label: 'Principiante',
    botName: 'Bot Novato',
    avatar: '🌱',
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
    avatar: '⚔️',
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
    avatar: '👑',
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
    description: 'Reglas oficiales: Tercias, Corridas, reacomodo y victoria al juntar 9 cartas.'
  },
  {
    id: 'sandbox',
    label: 'Sandbox Libre',
    description: 'Mesa libre: mueve y agrupa cartas a tu manera sin validación estricta.'
  }
];

export const CARD_BACKS = [
  {
    id: 'classic',
    name: 'Azul Real Clásico',
    price: 0,
    badge: 'Gratis',
    description: 'Reverso tradicional azul profundo con rombo dorado.'
  },
  {
    id: 'talavera',
    name: 'Talavera Poblana',
    price: 150,
    badge: 'Arte',
    image: './art/back-talavera.png',
    description: 'Porcelana cobalto, blanco marfil y filigrana dorada artesanal.'
  },
  {
    id: 'cantina',
    name: 'Cantina Carmesí',
    price: 250,
    badge: 'Elegante',
    description: 'Terciopelo rojo oscuro con marco de filigrana dorada.'
  },
  {
    id: 'azteca',
    name: 'Oro Imperial',
    price: 400,
    badge: 'Élite',
    description: 'Obsidiana nocturna con geometría solar dorada.'
  }
];

export const TABLE_THEMES = [
  {
    id: 'emerald',
    name: 'Fieltro Monte Carlo',
    price: 0,
    badge: 'Gratis',
    preview: 'radial-gradient(circle at 50% 35%, #116244, #05261a 75%, #020e09 100%)',
    description: 'Paño verde casino profesional con iluminación cenital dorada.'
  },
  {
    id: 'royal',
    name: 'Azul Mónaco VIP',
    price: 200,
    badge: 'VIP',
    preview: 'radial-gradient(circle at 50% 35%, #1e3f8f, #0b1636 75%, #040918 100%)',
    description: 'Tapete azul medianoche de club privado con acentos zafiro y oro.'
  },
  {
    id: 'cantina',
    name: 'Terciopelo Burdeos',
    price: 300,
    badge: 'Clásico',
    preview: 'radial-gradient(circle at 50% 35%, #7c1824, #2b070c 75%, #130305 100%)',
    description: 'Paño rojo imperial de salón alto con reflejos champán.'
  },
  {
    id: 'talavera',
    name: 'Turquesa Riviera',
    price: 450,
    badge: 'Élite',
    preview: 'radial-gradient(circle at 50% 35%, #0e6378, #062834 75%, #021218 100%)',
    description: 'Azul petróleo exclusivo con filo dorado ceremonial.'
  }
];

export const REACTION_EMOJIS = ['🔥', '😮', '👏', '😂', '😅', '👑'];

export const QUICK_CHAT_PHRASES = [
  '¡Buena jugada!',
  '¡Conquián!',
  '¡Corre y se va!',
  '¡Aguas con esa!',
  '¡Revancha!',
  '¡Qué suerte!',
  '¡Vamos!',
  'GG'
];

export const CONQUIAN_VARIANTS = [
  { id: 'classic9', handSize: 8, winTarget: 9, label: 'Clásico (9 Cartas)' },
  { id: 'ten10', handSize: 9, winTarget: 10, label: 'Reto 10 Cartas' }
];

export const TURN_TIMER_OPTIONS = [
  { id: 0, label: 'Sin reloj' },
  { id: 15, label: '15s' },
  { id: 30, label: '30s' },
  { id: 45, label: '45s' }
];

export const SERIES_MODES = [
  { id: 'single', label: '1 Mano' },
  { id: 'bo3', label: 'Mejor de 3' },
  { id: 'points100', label: 'A 100 pts' }
];

export const PROFILE_AVATARS = [
  { id: 'crown', name: 'Corona VIP', emoji: '👑', price: 0, badge: 'Gratis', description: 'Emblema clásico de los salones dorados.' },
  { id: 'jaguar', name: 'Jaguar Dorado', emoji: '🐆', price: 180, badge: 'México', description: 'Espíritu veloz y audaz de mesa alta.' },
  { id: 'catrina', name: 'Catrina Gala', emoji: '💀', price: 240, badge: 'Arte', description: 'Tradición elegante de medianoche.' },
  { id: 'mariachi', name: 'Rey Charro', emoji: '🤠', price: 300, badge: 'VIP', description: 'Presencia de cantina y serenata.' },
  { id: 'dragon', name: 'As Imperial', emoji: '🐉', price: 420, badge: 'Élite', description: 'Distintivo reservado para leyendas del club.' }
];

export const PROFILE_FRAMES = [
  { id: 'classic', name: 'Marco Dorado', price: 0, badge: 'Gratis', description: 'Aro limpio dorado de club privado.' },
  { id: 'jade', name: 'Marco Jade Real', price: 220, badge: 'Esmeralda', description: 'Brillo esmeralda con reflejos de fieltro.' },
  { id: 'ruby', name: 'Marco Rubí Imperial', price: 320, badge: 'VIP', description: 'Resplandor carmesí de salón exclusivo.' },
  { id: 'obsidian', name: 'Obsidiana & Oro', price: 460, badge: 'Élite', description: 'Doble halo oscuro con destello áureo.' }
];

export const LOTERIA_MARKERS = [
  { id: 'frijol', name: 'Frijol Pinto', emoji: '🫘', price: 0, badge: 'Gratis', description: 'El tradicional frijolito de toda la vida.' },
  { id: 'ficha_oro', name: 'Ficha Dorada', emoji: '🏅', price: 160, badge: 'Casino', description: 'Ficha grabada de oro macizo.' },
  { id: 'moneda_plata', name: 'Moneda de Plata', emoji: '🪙', price: 220, badge: 'Clásico', description: 'Reluciente moneda acuñada para tu tabla.' },
  { id: 'corcholata', name: 'Corcholata Roja', emoji: '🔴', price: 260, badge: 'Cantina', description: 'Sello nostálgico de sobremesa mexicana.' },
  { id: 'jade', name: 'Gema de Jade', emoji: '💎', price: 380, badge: 'Élite', description: 'Piedra tallada ceremonial verde esmeralda.' }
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

export const findAllValidMelds = (cards, requiredCard = null) => {
  const pool = requiredCard
    ? [...cards.filter(c => c.id !== requiredCard.id), requiredCard]
    : [...cards];

  const results = [];
  const seenKeys = new Set();

  const addResult = (type, sortedCards) => {
    if (requiredCard && !sortedCards.some(c => c.id === requiredCard.id)) return;
    const key = `${type}:${sortedCards.map(c => c.id).join(',')}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    results.push({ type, cards: sortedCards });
  };

  const byValue = {};
  for (const c of pool) {
    if (!byValue[c.value]) byValue[c.value] = [];
    byValue[c.value].push(c);
  }
  for (const val of Object.keys(byValue)) {
    const group = byValue[val];
    if (group.length === 4) {
      const res4 = isValidMeld(group);
      if (res4.valid) addResult(res4.type, res4.sortedCards);
    }
    if (group.length >= 3) {
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          for (let k = j + 1; k < group.length; k++) {
            const res3 = isValidMeld([group[i], group[j], group[k]]);
            if (res3.valid) addResult(res3.type, res3.sortedCards);
          }
        }
      }
    }
  }

  for (const suit of SUITS) {
    const suitCards = pool
      .filter(c => c.suit === suit)
      .sort((a, b) => getSequenceIndex(a.value) - getSequenceIndex(b.value));
    if (suitCards.length < 3) continue;

    for (let start = 0; start < suitCards.length; start++) {
      const run = [suitCards[start]];
      for (let end = start + 1; end < suitCards.length; end++) {
        const prevIdx = getSequenceIndex(run[run.length - 1].value);
        const curIdx = getSequenceIndex(suitCards[end].value);
        if (curIdx === prevIdx + 1) {
          run.push(suitCards[end]);
          if (run.length >= 3) {
            const res = isValidMeld(run);
            if (res.valid) addResult(res.type, res.sortedCards);
          }
        } else {
          break;
        }
      }
    }
  }

  results.sort((a, b) => {
    if (b.cards.length !== a.cards.length) return b.cards.length - a.cards.length;
    if (a.type === b.type) return 0;
    return a.type === 'corrida' ? -1 : 1;
  });

  return results;
};

export const findExactMeldPartition = (cards) => {
  if (!Array.isArray(cards) || cards.length < 3) return null;
  const uniqueIds = new Set(cards.map(c => c?.id));
  if (uniqueIds.size !== cards.length) return null;

  const solve = (remaining) => {
    if (remaining.length === 0) return [];
    if (remaining.length < 3) return null;

    const first = remaining[0];
    const candidates = findAllValidMelds(remaining, first);
    for (const meld of candidates) {
      const used = new Set(meld.cards.map(c => c.id));
      const nextRemaining = remaining.filter(c => !used.has(c.id));
      const rest = solve(nextRemaining);
      if (rest !== null) return [meld, ...rest];
    }
    return null;
  };

  return solve(cards);
};

export const canDeclareConquian = (ownTableCards, handCards, topDiscard = null, targetCards = 9) => {
  const baseTable = Array.isArray(ownTableCards) ? ownTableCards : [];
  const baseHand = Array.isArray(handCards) ? handCards : [];

  if (baseTable.length + baseHand.length >= targetCards) {
    const noDiscard = findExactMeldPartition([...baseTable, ...baseHand]);
    if (noDiscard) {
      return { valid: true, useTopDiscard: false, melds: noDiscard };
    }
  }

  if (topDiscard && baseTable.length + baseHand.length + 1 >= targetCards) {
    const withDiscard = findExactMeldPartition([...baseTable, ...baseHand, topDiscard]);
    if (withDiscard) {
      return { valid: true, useTopDiscard: true, melds: withDiscard };
    }
  }

  return { valid: false, useTopDiscard: false, melds: null };
};

export const findSuggestedMove = (ownTableCards, handCards, topDiscard, ownTableGroups = [], targetCards = 9) => {
  const conq = canDeclareConquian(ownTableCards, handCards, topDiscard, targetCards);
  if (conq.valid) {
    return {
      type: 'conquian',
      label: conq.useTopDiscard
        ? '¡Pista: toma el Pozo y pulsa "¡CONQUIÁN!" para ganar!'
        : `¡Pista: ya tienes ${targetCards} cartas válidas — pulsa "¡CONQUIÁN!"!`
    };
  }

  if (topDiscard) {
    const meldsWithDiscard = findAllValidMelds(handCards, topDiscard);
    if (meldsWithDiscard.length > 0) {
      const best = meldsWithDiscard[0];
      return {
        type: 'meld',
        includeTopDiscard: true,
        handCardIds: best.cards.filter(c => c.id !== topDiscard.id).map(c => c.id),
        label: `Pista: puedes bajar ${best.type === 'tercia' ? 'Tercia' : 'Corrida'} usando el Pozo`
      };
    }

    for (const group of ownTableGroups) {
      if (canExtendMeld(group.cards, topDiscard).valid) {
        return {
          type: 'extend',
          includeTopDiscard: true,
          handCardIds: [],
          tableIdx: group.tableIdx,
          label: 'Pista: la carta del Pozo extiende uno de tus juegos'
        };
      }
    }
  }

  const handMelds = findAllValidMelds(handCards, null);
  if (handMelds.length > 0) {
    const best = handMelds[0];
    return {
      type: 'meld',
      includeTopDiscard: false,
      handCardIds: best.cards.map(c => c.id),
      label: `Pista: tienes ${best.type === 'tercia' ? 'una Tercia' : 'una Corrida'} en tu mano`
    };
  }

  for (const card of handCards) {
    for (const group of ownTableGroups) {
      if (canExtendMeld(group.cards, card).valid) {
        return {
          type: 'extend',
          includeTopDiscard: false,
          handCardIds: [card.id],
          tableIdx: group.tableIdx,
          label: `Pista: ${card.value} de ${SUIT_META[card.suit]?.label || card.suit} extiende tu juego`
        };
      }
    }
  }

  return null;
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

export const createSpanishDeck = () => {
  const deck = [];
  for (const suit of SUITS) {
    for (const value of VALUES) {
      deck.push({ id: `${suit}-${value}`, suit, value });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
};

export const getEscobaValue = (card) => {
  if (!card) return 0;
  if (card.value >= 1 && card.value <= 7) return card.value;
  if (card.value === 10) return 8;
  if (card.value === 11) return 9;
  if (card.value === 12) return 10;
  return 0;
};

export const findEscobaCaptureHint = (hand, tableCards) => {
  if (!Array.isArray(hand) || !Array.isArray(tableCards) || tableCards.length === 0) return null;

  const candidates = [];
  for (const handCard of hand) {
    const target = 15 - getEscobaValue(handCard);
    if (target <= 0) continue;

    const current = [];
    const dfs = (startIdx, remaining) => {
      if (remaining === 0 && current.length > 0) {
        const all = [handCard, ...current];
        const isEscoba = current.length === tableCards.length;
        const hasSevenOros = all.some(c => c.id === 'oros-7');
        const orosCount = all.filter(c => c.suit === 'oros').length;
        candidates.push({
          handCardId: handCard.id,
          tableCardIds: current.map(c => c.id),
          isEscoba,
          hasSevenOros,
          orosCount,
          count: all.length
        });
        return;
      }
      if (remaining <= 0) return;
      for (let i = startIdx; i < tableCards.length; i++) {
        const val = getEscobaValue(tableCards[i]);
        if (val > remaining) continue;
        current.push(tableCards[i]);
        dfs(i + 1, remaining - val);
        current.pop();
      }
    };
    dfs(0, target);
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => {
    if (a.isEscoba !== b.isEscoba) return b.isEscoba ? 1 : -1;
    if (a.hasSevenOros !== b.hasSevenOros) return b.hasSevenOros ? 1 : -1;
    if (a.orosCount !== b.orosCount) return b.orosCount - a.orosCount;
    return b.count - a.count;
  });
  return candidates[0];
};

export const getSieteYMedioValue = (card) => {
  if (!card) return 0;
  if (card.value >= 1 && card.value <= 7) return card.value;
  if (card.value >= 10 && card.value <= 12) return 0.5;
  return 0;
};

