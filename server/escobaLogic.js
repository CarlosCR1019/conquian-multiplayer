const getEscobaValue = (card) => {
  if (!card) return 0;
  if (card.value >= 1 && card.value <= 7) return card.value;
  if (card.value === 10) return 8;
  if (card.value === 11) return 9;
  if (card.value === 12) return 10;
  return 0;
};

const isValidCapture = (handCard, selectedTableCards) => {
  if (!handCard || !Array.isArray(selectedTableCards) || selectedTableCards.length === 0) {
    return false;
  }
  const seen = new Set([handCard.id]);
  let total = getEscobaValue(handCard);
  if (total <= 0) return false;

  for (const tc of selectedTableCards) {
    if (!tc || !tc.id || seen.has(tc.id)) return false;
    const v = getEscobaValue(tc);
    if (v <= 0) return false;
    seen.add(tc.id);
    total += v;
  }

  return total === 15;
};

const scoreCaptureOption = (handCard, captureCards, totalTableCount) => {
  const all = [handCard, ...captureCards];
  const isEscoba = captureCards.length === totalTableCount && totalTableCount > 0;
  const hasSieteDeOros = all.some(c => c.id === 'oros-7');
  const sietesCount = all.filter(c => c.value === 7).length;
  const orosCount = all.filter(c => c.suit === 'oros').length;

  return {
    isEscoba,
    hasSieteDeOros,
    sietesCount,
    orosCount,
    cardCount: all.length
  };
};

const findCapturesForCard = (handCard, tableCards) => {
  if (!handCard || !Array.isArray(tableCards) || tableCards.length === 0) return [];
  const target = 15 - getEscobaValue(handCard);
  if (target <= 0) return [];

  const results = [];
  const current = [];

  const dfs = (startIdx, remaining) => {
    if (remaining === 0 && current.length > 0) {
      results.push([...current]);
      return;
    }
    if (remaining <= 0) return;

    for (let i = startIdx; i < tableCards.length; i++) {
      const card = tableCards[i];
      const val = getEscobaValue(card);
      if (val > remaining) continue;
      current.push(card);
      dfs(i + 1, remaining - val);
      current.pop();
    }
  };

  dfs(0, target);

  results.sort((a, b) => {
    const sa = scoreCaptureOption(handCard, a, tableCards.length);
    const sb = scoreCaptureOption(handCard, b, tableCards.length);

    if (sa.isEscoba !== sb.isEscoba) return sb.isEscoba ? 1 : -1;
    if (sa.hasSieteDeOros !== sb.hasSieteDeOros) return sb.hasSieteDeOros ? 1 : -1;
    if (sa.sietesCount !== sb.sietesCount) return sb.sietesCount - sa.sietesCount;
    if (sa.orosCount !== sb.orosCount) return sb.orosCount - sa.orosCount;
    return sb.cardCount - sa.cardCount;
  });

  return results;
};

const awardMajorityPoint = (rows, countKey, pointKey) => {
  if (!Array.isArray(rows) || rows.length < 2) return;
  let maxVal = -1;
  let leaders = [];
  for (const row of rows) {
    const val = row[countKey] || 0;
    if (val > maxVal) {
      maxVal = val;
      leaders = [row];
    } else if (val === maxVal) {
      leaders.push(row);
    }
  }
  if (maxVal > 0 && leaders.length === 1) {
    leaders[0][pointKey] = 1;
  }
};

const scoreEscobaRound = (playersMap) => {
  const entries = Object.values(playersMap || {});
  if (entries.length === 0) return { byPlayer: {}, winner: 'empate' };

  const raw = {};
  for (const p of entries) {
    const captured = Array.isArray(p.captured) ? p.captured : [];
    const escobas = p.escobas || 0;
    const sieteDeOros = captured.some(c => c.id === 'oros-7') ? 1 : 0;
    const sietesCount = captured.filter(c => c.value === 7).length;
    const orosCount = captured.filter(c => c.suit === 'oros').length;
    const cardsCount = captured.length;

    raw[p.id] = {
      id: p.id,
      name: p.name,
      escobas,
      sieteDeOros,
      sietesCount,
      orosCount,
      cardsCount,
      sietesPoint: 0,
      orosPoint: 0,
      cardsPoint: 0,
      totalPoints: 0
    };
  }

  const rows = Object.values(raw);
  if (rows.length >= 2) {
    awardMajorityPoint(rows, 'sietesCount', 'sietesPoint');
    awardMajorityPoint(rows, 'orosCount', 'orosPoint');
    awardMajorityPoint(rows, 'cardsCount', 'cardsPoint');
  }

  let bestScore = -1;
  let winner = 'empate';
  let tie = false;

  for (const stats of Object.values(raw)) {
    stats.totalPoints =
      stats.escobas +
      stats.sieteDeOros +
      stats.sietesPoint +
      stats.orosPoint +
      stats.cardsPoint;

    if (stats.totalPoints > bestScore) {
      bestScore = stats.totalPoints;
      winner = stats.id;
      tie = false;
    } else if (stats.totalPoints === bestScore) {
      tie = true;
    }
  }

  return {
    byPlayer: raw,
    winner: tie ? 'empate' : winner
  };
};

const chooseEscobaAIMove = (hand, tableCards, difficulty = 'medium') => {
  if (!Array.isArray(hand) || hand.length === 0) return null;

  const allCaptures = [];
  for (const handCard of hand) {
    const opts = findCapturesForCard(handCard, tableCards);
    for (const capture of opts) {
      allCaptures.push({
        handCard,
        tableCards: capture,
        meta: scoreCaptureOption(handCard, capture, tableCards.length)
      });
    }
  }

  allCaptures.sort((a, b) => {
    if (a.meta.isEscoba !== b.meta.isEscoba) return b.meta.isEscoba ? 1 : -1;
    if (a.meta.hasSieteDeOros !== b.meta.hasSieteDeOros) return b.meta.hasSieteDeOros ? 1 : -1;
    if (a.meta.sietesCount !== b.meta.sietesCount) return b.meta.sietesCount - a.meta.sietesCount;
    if (a.meta.orosCount !== b.meta.orosCount) return b.meta.orosCount - a.meta.orosCount;
    return b.meta.cardCount - a.meta.cardCount;
  });

  if (difficulty === 'easy') {
    if (allCaptures.length > 0 && Math.random() < 0.6) {
      const picked = allCaptures[Math.floor(Math.random() * allCaptures.length)];
      return { handCard: picked.handCard, tableCards: picked.tableCards };
    }
    const randomCard = hand[Math.floor(Math.random() * hand.length)];
    return { handCard: randomCard, tableCards: [] };
  }

  if (allCaptures.length > 0) {
    const best = allCaptures[0];
    return { handCard: best.handCard, tableCards: best.tableCards };
  }

  // No capture available -> choose least risky card to drop on table
  const currentTableSum = (tableCards || []).reduce((s, c) => s + getEscobaValue(c), 0);

  let bestDrop = hand[0];
  let lowestRisk = Infinity;

  for (const card of hand) {
    const val = getEscobaValue(card);
    let risk = 0;

    if (card.id === 'oros-7') risk += 50;
    else if (card.value === 7) risk += 15;
    if (card.suit === 'oros') risk += 8;

    const newSum = currentTableSum + val;
    if (difficulty === 'hard') {
      // Avoid leaving table sum between 5..14 where a single card (1..10) sweeps an Escoba
      if (newSum >= 5 && newSum <= 14) {
        risk += 40;
      } else if (newSum < 5) {
        risk += 12;
      }
      // Prefer dropping lower value when safe
      risk += val * 0.4;
    } else {
      risk += val * 0.3;
    }

    if (risk < lowestRisk) {
      lowestRisk = risk;
      bestDrop = card;
    }
  }

  return { handCard: bestDrop, tableCards: [] };
};

module.exports = {
  getEscobaValue,
  isValidCapture,
  findCapturesForCard,
  scoreEscobaRound,
  chooseEscobaAIMove
};
