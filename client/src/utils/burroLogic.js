const SUITS = ['oros', 'copas', 'espadas', 'bastos'];
const VALUES = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];

export const BURRO_LETTERS = ['B', 'U', 'R', 'R', 'O'];

export const PUNISHMENT_PACKS = {
  fiesta: {
    id: 'fiesta',
    label: '🎉 Fiesta / Divertido',
    items: [
      'Imita a un gallo cantando durante 5 segundos.',
      'Di un trabalenguas rápido sin equivocarte.',
      'Haz 10 sentadillas o paga doble carta la próxima ronda.',
      'Habla como locutor de fútbol hasta tu siguiente turno.',
      'Cuenta un chiste corto; si nadie se ríe, cumples otro castigo.',
      'Mantén la cara seria durante 15 segundos mientras todos intentan hacerte reír.',
      'Nombra 5 estados de México en menos de 6 segundos.',
      'Canta el coro de tu canción favorita a capela (5 segundos).',
      'Juega tu próximo turno con una mano detrás de la espalda.',
      'Aplaude y felicita exageradamente al jugador que va ganando.',
      'Inventa un apodo épico para quien te echó este castigo.',
      'Di el abecedario desde la Z hasta la P sin trabarte.',
      'Haz un brindis dramático de película por tu suerte en las cartas.',
      'Imita la risa de algún jugador de la mesa.',
      'Quédate parado sin sentarte hasta que bajes tu siguiente carta.',
      'Menciona 4 frutas que empiecen con la letra M o P en 5 segundos.',
      'Haz una pose de superhéroe durante 10 segundos.',
      'Cambia de lugar en la mesa con el jugador de tu izquierda.'
    ]
  },
  convivio: {
    id: 'convivio',
    label: '🍻 Convivio (+18)',
    items: [
      'Toma 1 trago de tu bebida o roba 2 cartas extra del mazo.',
      'Verdad o trago: confiesa cuál ha sido tu peor jugada hoy.',
      'Elige a alguien de la mesa para que brinde contigo (ambos toman 1 trago).',
      'Quien te lanzó la Sota elige si tomas 2 tragos o respondes una pregunta.',
      'Cascada exprés: todos toman un sorbo al mismo tiempo.',
      'Sin decir sí ni no hasta tu próximo turno; si fallas, trago doble.',
      'Pon tu vaso al centro y todos deciden cuánto tomas (máx. 2 tragos).',
      'Envía un emoji misterioso al último chat que abriste o toma un trago.',
      'Cuenta una anécdota vergonzosa de una fiesta pasada.',
      'El jugador con menos cartas te asigna un reto de 10 segundos.',
      'Toma un sorbo por cada letra que ya tengas de B-U-R-R-O.',
      'Yo nunca nunca: todos levantan la mano si lo han hecho.',
      'Brinda de pie dedicando unas palabras al próximo "Burro" de la mesa.',
      'Doble o nada: si no puedes bajar carta en tu próximo turno, doble castigo.'
    ]
  },
  personalizado: {
    id: 'personalizado',
    label: '✍️ Personalizado',
    items: [
      'Lava los vasos al terminar la partida.',
      'Paga los tacos o botana de la siguiente reunión.',
      'El grupo decide tu castigo por votación en 5 segundos.',
      'Canta una estrofa de mariachi.',
      'Haz 15 lagartijas o cede tu mejor carta.',
      'El ganador elige tu nueva foto o apodo de la noche.'
    ]
  }
};

export const createSpanishDeckForBurro = () => {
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

export const dealBurroRound = (playerCount = 4) => {
  const count = Math.max(2, Math.min(8, Number(playerCount) || 4));
  const cardsPerPlayer = count >= 7 ? 4 : 5;
  const deck = createSpanishDeckForBurro();
  const hands = Array.from({ length: count }, () => deck.splice(0, cardsPerPlayer));

  let startIdx = deck.findIndex(c => c.value >= 2 && c.value <= 7);
  if (startIdx === -1) startIdx = 0;
  const topCard = deck.splice(startIdx, 1)[0];

  return {
    hands,
    deck,
    discardPile: [topCard],
    topCard,
    activeSuit: topCard.suit
  };
};

export const canPlayBurroCard = (card, topCard, activeSuit) => {
  if (!card || !topCard) return false;
  if (card.value === 12) return true; // Rey is wildcard!
  return card.suit === activeSuit || card.value === topCard.value;
};

export const getBurroSpecialEffect = (card) => {
  if (!card) return null;
  if (card.value === 1) {
    return { kind: 'draw2', label: '¡As Castigador! El siguiente come +2 cartas.' };
  }
  if (card.value === 10) {
    return { kind: 'punish', label: '¡Sota de Castigo! Elige quién cumple castigo.' };
  }
  if (card.value === 11) {
    return { kind: 'reverse', label: '¡Caballo Reversa! Cambia el sentido de la ronda.' };
  }
  if (card.value === 12) {
    return { kind: 'wild_king', label: '¡El Rey Manda! Cambia el palo y manda +1 carta.' };
  }
  return null;
};

export const pickRandomPunishment = (pool = [], recentList = []) => {
  if (!Array.isArray(pool) || pool.length === 0) {
    return '¡Cumple un reto elegido por el ganador de la ronda!';
  }
  const fresh = pool.filter(p => !recentList.includes(p));
  const source = fresh.length > 0 ? fresh : pool;
  return source[Math.floor(Math.random() * source.length)];
};

export const findBurroRoundLoser = (players = []) => {
  const nonWinners = players.filter(p => (p.hand || []).length > 0);
  if (nonWinners.length === 0) return { loserIds: [], maxCards: 0 };
  let maxCards = -1;
  let loserIds = [];
  for (const p of nonWinners) {
    const len = p.hand.length;
    if (len > maxCards) {
      maxCards = len;
      loserIds = [p.id];
    } else if (len === maxCards) {
      loserIds.push(p.id);
    }
  }
  return { loserIds, maxCards };
};
