/* ===========================
   DOMINÓ MEXICANO (DOBLE 6)
   =========================== */
export const createDominoSet = () => {
  const tiles = [];
  for (let a = 0; a <= 6; a++) {
    for (let b = a; b <= 6; b++) {
      tiles.push({ id: `${a}-${b}`, left: a, right: b });
    }
  }
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  return tiles;
};

export const dealDominoGame = (playerCount = 4) => {
  const count = Math.max(2, Math.min(4, Number(playerCount) || 4));
  const set = createDominoSet();
  const hands = Array.from({ length: count }, () => set.splice(0, 7));
  return { hands, boneyard: set };
};

export const findDominoStarter = (hands) => {
  if (!Array.isArray(hands) || hands.length === 0) return { starterIdx: 0, tileId: null };

  for (let d = 6; d >= 0; d--) {
    for (let sIdx = 0; sIdx < hands.length; sIdx++) {
      const doubleTile = hands[sIdx].find(t => t.left === d && t.right === d);
      if (doubleTile) return { starterIdx: sIdx, tileId: doubleTile.id };
    }
  }

  let bestSeat = 0;
  let bestTile = null;
  let bestScore = -1;
  for (let sIdx = 0; sIdx < hands.length; sIdx++) {
    for (const t of hands[sIdx]) {
      const score = t.left + t.right;
      if (score > bestScore) {
        bestScore = score;
        bestSeat = sIdx;
        bestTile = t;
      }
    }
  }
  return { starterIdx: bestSeat, tileId: bestTile?.id || null };
};

export const getChainEnds = (chain) => {
  if (!Array.isArray(chain) || chain.length === 0) {
    return { leftEnd: null, rightEnd: null };
  }
  return {
    leftEnd: chain[0].left,
    rightEnd: chain[chain.length - 1].right
  };
};

export const getPlayableDominoSides = (tile, chain) => {
  if (!tile) return [];
  if (!Array.isArray(chain) || chain.length === 0) return ['left'];
  const { leftEnd, rightEnd } = getChainEnds(chain);
  const sides = [];
  if (tile.left === leftEnd || tile.right === leftEnd) sides.push('left');
  if (tile.left === rightEnd || tile.right === rightEnd) sides.push('right');
  return sides;
};

export const placeDominoTile = (chain, tile, side = 'right') => {
  if (!tile) return { nextChain: chain, placedTile: null };
  if (!Array.isArray(chain) || chain.length === 0) {
    const placedTile = { ...tile, isDouble: tile.left === tile.right };
    return { nextChain: [placedTile], placedTile };
  }

  const { leftEnd, rightEnd } = getChainEnds(chain);
  if (side === 'left') {
    const needsFlip = tile.right !== leftEnd;
    const placedTile = {
      ...tile,
      left: needsFlip ? tile.right : tile.left,
      right: needsFlip ? tile.left : tile.right,
      isDouble: tile.left === tile.right
    };
    return { nextChain: [placedTile, ...chain], placedTile };
  }

  const needsFlip = tile.left !== rightEnd;
  const placedTile = {
    ...tile,
    left: needsFlip ? tile.right : tile.left,
    right: needsFlip ? tile.left : tile.right,
    isDouble: tile.left === tile.right
  };
  return { nextChain: [...chain, placedTile], placedTile };
};

export const sumDominoPips = (hand) => {
  if (!Array.isArray(hand)) return 0;
  return hand.reduce((sum, t) => sum + t.left + t.right, 0);
};

export const resolveBlockedDomino = (seats) => {
  if (!Array.isArray(seats) || seats.length === 0) {
    return { winnerId: 'empate', totals: [] };
  }
  const totals = seats.map((s) => ({
    id: s.id,
    name: s.name,
    pips: sumDominoPips(s.hand),
    count: (s.hand || []).length
  }));
  totals.sort((a, b) => (a.pips !== b.pips ? a.pips - b.pips : a.count - b.count));

  const best = totals[0];
  const tied = totals.filter(t => t.pips === best.pips);
  return {
    winnerId: tied.length === 1 ? best.id : 'empate',
    totals
  };
};

export const chooseDominoAIMove = (hand, chain, difficulty = 'medium') => {
  if (!Array.isArray(hand) || hand.length === 0) return null;

  const legalMoves = [];
  for (const tile of hand) {
    const sides = getPlayableDominoSides(tile, chain);
    for (const side of sides) {
      legalMoves.push({ tile, side });
    }
  }
  if (legalMoves.length === 0) return null;

  if (difficulty === 'easy') {
    return legalMoves[Math.floor(Math.random() * legalMoves.length)];
  }

  if (difficulty === 'medium') {
    legalMoves.sort((a, b) => (b.tile.left + b.tile.right) - (a.tile.left + a.tile.right));
    return legalMoves[0];
  }

  // Hard: shed doubles & high pips while preserving exposed ends we still hold in remaining hand
  let bestMove = legalMoves[0];
  let bestScore = -Infinity;

  for (const move of legalMoves) {
    const { tile, side } = move;
    const isDouble = tile.left === tile.right;
    const pipWeight = (tile.left + tile.right) * 2.1 + (isDouble ? 5 : 0);

    const { nextChain } = placeDominoTile(chain, tile, side);
    const { leftEnd, rightEnd } = getChainEnds(nextChain);
    const remaining = hand.filter(t => t.id !== tile.id);
    const matchCount = remaining.filter(
      t => t.left === leftEnd || t.right === leftEnd || t.left === rightEnd || t.right === rightEnd
    ).length;

    const score = pipWeight + matchCount * 3.5;
    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }

  return bestMove;
};

/* ===========================
   LOTERÍA MEXICANA (54 CARTAS)
   =========================== */
export const LOTERIA_CARDS = [
  { id: 1, name: 'El Gallo', emoji: '🐓', verso: '¡El que la cantó a San Pedro!', bg: '#fef3c7', accent: '#b91c1c' },
  { id: 2, name: 'El Diablito', emoji: '😈', verso: 'Pórtate bien cuatito, si no te lleva el coloradito.', bg: '#fee2e2', accent: '#991b1b' },
  { id: 3, name: 'La Dama', emoji: '💃', verso: 'Puliendo el paso, por toda la calle real.', bg: '#fce7f3', accent: '#9d174d' },
  { id: 4, name: 'El Catrín', emoji: '🎩', verso: 'Don Ferruco en la alameda, su bastón quería tirar.', bg: '#e0e7ff', accent: '#312e81' },
  { id: 5, name: 'El Paraguas', emoji: '☂️', verso: 'Para el sol y para el agua.', bg: '#cffafe', accent: '#0e7490' },
  { id: 6, name: 'La Sirena', emoji: '🧜‍♀️', verso: 'Con los cantos de sirena, no te vayas a marear.', bg: '#ccfbf1', accent: '#0f766e' },
  { id: 7, name: 'La Escalera', emoji: '🪜', verso: 'Súbeme paso a pasito, no quieras pegar brinquitos.', bg: '#fef9c3', accent: '#854d0e' },
  { id: 8, name: 'La Botella', emoji: '🍾', verso: 'La herramienta del borracho.', bg: '#dcfce7', accent: '#166534' },
  { id: 9, name: 'El Barril', emoji: '🛢️', verso: 'Tanto bebió el albañil, que quedó como barril.', bg: '#ffedd5', accent: '#9a3412' },
  { id: 10, name: 'El Árbol', emoji: '🌳', verso: 'El que a buen árbol se arrima, buena sombra le cobija.', bg: '#dcfce7', accent: '#14532d' },
  { id: 11, name: 'El Melón', emoji: '🍈', verso: 'Me lo das o me lo quitas.', bg: '#ecfccb', accent: '#3f6212' },
  { id: 12, name: 'El Valiente', emoji: '🗡️', verso: 'Por qué le corres cobarde, trayendo tan buen puñal.', bg: '#ffe4e6', accent: '#881337' },
  { id: 13, name: 'El Gorrito', emoji: '🧢', verso: 'Ponle su gorrito al nene, no se nos vaya a resfriar.', bg: '#dbeafe', accent: '#1e3a8a' },
  { id: 14, name: 'La Muerte', emoji: '💀', verso: 'La muerte tilica y flaca.', bg: '#f1f5f9', accent: '#0f172a' },
  { id: 15, name: 'La Pera', emoji: '🍐', verso: 'El que espera, desespera.', bg: '#f7fee7', accent: '#365314' },
  { id: 16, name: 'La Bandera', emoji: '🇲🇽', verso: 'Verde, blanco y colorado, la bandera del soldado.', bg: '#d1fae5', accent: '#065f46' },
  { id: 17, name: 'El Bandolón', emoji: '🎸', verso: 'Tocando su bandolón, está el mariachi Simón.', bg: '#fef3c7', accent: '#92400e' },
  { id: 18, name: 'El Violoncello', emoji: '🎻', verso: 'Creciendo se fue hasta el cielo, y como no fue violín, tuvo que ser violoncello.', bg: '#ffedd5', accent: '#7c2d12' },
  { id: 19, name: 'La Garza', emoji: '🦢', verso: 'Al otro lado del río tengo mi banco de arena.', bg: '#e0f2fe', accent: '#0369a1' },
  { id: 20, name: 'El Pájaro', emoji: '🐦', verso: 'Tú me traes a puros brincos, como pájaro en la rama.', bg: '#bae6fd', accent: '#075985' },
  { id: 21, name: 'La Mano', emoji: '✋', verso: 'La mano de un criminal.', bg: '#fde68a', accent: '#78350f' },
  { id: 22, name: 'La Bota', emoji: '🥾', verso: 'Una bota igual que l’otra.', bg: '#fed7aa', accent: '#9a3412' },
  { id: 23, name: 'La Luna', emoji: '🌙', verso: 'El farol de los enamorados.', bg: '#ede9fe', accent: '#4c1d95' },
  { id: 24, name: 'El Cotorro', emoji: '🦜', verso: 'Cotorro da acá la pata, y empiézame a platicar.', bg: '#d9f99d', accent: '#166534' },
  { id: 25, name: 'El Borracho', emoji: '🍺', verso: '¡Ah qué borracho tan necio, ya no lo puedo aguantar!', bg: '#fef08a', accent: '#854d0e' },
  { id: 26, name: 'El Negrito', emoji: '🕺', verso: 'El que se comió el azúcar.', bg: '#e2e8f0', accent: '#1e293b' },
  { id: 27, name: 'El Corazón', emoji: '❤️', verso: 'No me extrañes corazón, que regreso en el camión.', bg: '#fecdd3', accent: '#9f1239' },
  { id: 28, name: 'La Sandía', emoji: '🍉', verso: 'La barriga que Juan tenía, era empacho de sandía.', bg: '#dcfce7', accent: '#be123c' },
  { id: 29, name: 'El Tambor', emoji: '🥁', verso: 'No te arrugues cuero viejo, que te quiero pa’ tambor.', bg: '#fee2e2', accent: '#b45309' },
  { id: 30, name: 'El Camarón', emoji: '🦐', verso: 'Camarón que se duerme, se lo lleva la corriente.', bg: '#ffedd5', accent: '#c2410c' },
  { id: 31, name: 'Las Jaras', emoji: '🏹', verso: 'Las jaras o no las jaras.', bg: '#fef3c7', accent: '#713f12' },
  { id: 32, name: 'El Músico', emoji: '🎺', verso: 'El músico trompa de hule, ya no me quiere tocar.', bg: '#dbeafe', accent: '#1d4ed8' },
  { id: 33, name: 'La Araña', emoji: '🕷️', verso: 'Atarántamela a palos, no me la dejes llegar.', bg: '#f3e8ff', accent: '#581c87' },
  { id: 34, name: 'El Soldado', emoji: '🪖', verso: 'Uno, dos y tres, el soldado p’al cuartel.', bg: '#dcfce7', accent: '#14532d' },
  { id: 35, name: 'La Estrella', emoji: '⭐', verso: 'La guía de los marineros.', bg: '#fef9c3', accent: '#a16207' },
  { id: 36, name: 'El Cazo', emoji: '🥘', verso: 'El caso que te hago es poco.', bg: '#ffedd5', accent: '#9a3412' },
  { id: 37, name: 'El Mundo', emoji: '🌎', verso: 'Este mundo es una bola, y nosotros un balón.', bg: '#cffafe', accent: '#0369a1' },
  { id: 38, name: 'El Apache', emoji: '🪶', verso: '¡Ah Chihuahua! cuánto apache con pantalón y huarache.', bg: '#fde68a', accent: '#991b1b' },
  { id: 39, name: 'El Nopal', emoji: '🌵', verso: 'Al nopal lo van a ver, nomás cuando tiene tunas.', bg: '#bbf7d0', accent: '#15803d' },
  { id: 40, name: 'El Alacrán', emoji: '🦂', verso: 'El que con la cola pica, le dan una paliza.', bg: '#fef3c7', accent: '#92400e' },
  { id: 41, name: 'La Rosa', emoji: '🌹', verso: 'Rosita, Rosaura, ven que te quiero ahora.', bg: '#ffe4e6', accent: '#be123c' },
  { id: 42, name: 'La Calavera', emoji: '☠️', verso: 'Al pasar por el panteón, me encontré un calaverón.', bg: '#e2e8f0', accent: '#0f172a' },
  { id: 43, name: 'La Campana', emoji: '🔔', verso: 'Tú con la campana y yo con tu hermana.', bg: '#fef08a', accent: '#a16207' },
  { id: 44, name: 'El Cantarito', emoji: '🏺', verso: 'Tanto va el cántaro al agua, que se quiebra y te moja las enaguas.', bg: '#fed7aa', accent: '#9a3412' },
  { id: 45, name: 'El Venado', emoji: '🦌', verso: 'Saltando va buscando, pero no ve nada el venado.', bg: '#fef3c7', accent: '#78350f' },
  { id: 46, name: 'El Sol', emoji: '☀️', verso: 'La cobija de los pobres.', bg: '#fef08a', accent: '#ca8a04' },
  { id: 47, name: 'La Corona', emoji: '👑', verso: 'El sombrero de los reyes.', bg: '#fef3c7', accent: '#b45309' },
  { id: 48, name: 'La Chalupa', emoji: '🚣', verso: 'Rema que rema Lupita, sentada en su chalupita.', bg: '#ccfbf1', accent: '#0f766e' },
  { id: 49, name: 'El Pino', emoji: '🌲', verso: 'Fresco y oloroso, en todo tiempo hermoso.', bg: '#d1fae5', accent: '#065f46' },
  { id: 50, name: 'El Pescado', emoji: '🐟', verso: 'El que por la boca muere, aunque mudo fuere.', bg: '#dbeafe', accent: '#1e40af' },
  { id: 51, name: 'La Palma', emoji: '🌴', verso: 'Palmero, sube a la palma y bájame un coco real.', bg: '#ecfccb', accent: '#365314' },
  { id: 52, name: 'La Maceta', emoji: '🪴', verso: 'El que nace pa’ maceta, del corredor no pasa.', bg: '#ffedd5', accent: '#15803d' },
  { id: 53, name: 'El Arpa', emoji: '🎵', verso: 'Arpa vieja de mi suegra, ya no sirves pa’ tocar.', bg: '#ede9fe', accent: '#6d28d9' },
  { id: 54, name: 'La Rana', emoji: '🐸', verso: 'Al ver a la verde rana, ¡qué brinco pegó tu hermana!', bg: '#dcfce7', accent: '#15803d' }
];

export const LOTERIA_WIN_MODES = [
  { id: 'linea', label: 'Línea (Fila / Col / Diag)', stake: 20, reward: 65, xp: 45 },
  { id: 'cuatro_esquinas', label: '4 Esquinas', stake: 25, reward: 80, xp: 55 },
  { id: 'centro', label: '4 del Centro', stake: 25, reward: 80, xp: 55 },
  { id: 'llena', label: 'Tabla Llena (16)', stake: 40, reward: 150, xp: 100 }
];

const LINEA_PATTERNS = [
  [0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11], [12, 13, 14, 15],
  [0, 4, 8, 12], [1, 5, 9, 13], [2, 6, 10, 14], [3, 7, 11, 15],
  [0, 5, 10, 15], [3, 6, 9, 12]
];

export const createShuffledLoteriaDeck = () => {
  const copy = [...LOTERIA_CARDS];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

export const generateLoteriaTabla = () => createShuffledLoteriaDeck().slice(0, 16);

export const checkLoteriaWin = (markedIndices, mode = 'linea') => {
  const marked = markedIndices instanceof Set ? markedIndices : new Set(markedIndices || []);
  if (mode === 'cuatro_esquinas') {
    return [0, 3, 12, 15].every(i => marked.has(i));
  }
  if (mode === 'centro') {
    return [5, 6, 9, 10].every(i => marked.has(i));
  }
  if (mode === 'llena') {
    return marked.size >= 16;
  }
  return LINEA_PATTERNS.some(pattern => pattern.every(i => marked.has(i)));
};
