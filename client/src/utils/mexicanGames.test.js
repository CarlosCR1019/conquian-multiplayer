import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDominoSet,
  dealDominoGame,
  findDominoStarter,
  getPlayableDominoSides,
  placeDominoTile,
  resolveBlockedDomino,
  chooseDominoAIMove,
  LOTERIA_CARDS,
  generateLoteriaTabla,
  createShuffledLoteriaDeck,
  checkLoteriaWin
} from './mexicanGames.js';

test('Domino set has 28 unique double-6 tiles and deals cleanly for 2-4 players', () => {
  const full = createDominoSet();
  assert.equal(full.length, 28);
  assert.equal(new Set(full.map(t => t.id)).size, 28);

  const d4 = dealDominoGame(4);
  assert.equal(d4.hands.length, 4);
  assert.ok(d4.hands.every(h => h.length === 7));
  assert.equal(d4.boneyard.length, 0);

  const d2 = dealDominoGame(2);
  assert.equal(d2.hands.length, 2);
  assert.equal(d2.boneyard.length, 14);
});

test('Domino starter, tile placement orientation, and blocked game lowest pips work', () => {
  const starter = findDominoStarter([
    [{ id: '0-3', left: 0, right: 3 }],
    [{ id: '5-5', left: 5, right: 5 }, { id: '6-6', left: 6, right: 6 }]
  ]);
  assert.equal(starter.starterIdx, 1);
  assert.equal(starter.tileId, '6-6');

  let { nextChain } = placeDominoTile([], { id: '6-6', left: 6, right: 6 }, 'left');
  assert.deepEqual(getPlayableDominoSides({ id: '2-6', left: 2, right: 6 }, nextChain), ['left', 'right']);

  ({ nextChain } = placeDominoTile(nextChain, { id: '2-6', left: 2, right: 6 }, 'right'));
  assert.equal(nextChain[1].left, 6);
  assert.equal(nextChain[1].right, 2);

  ({ nextChain } = placeDominoTile(nextChain, { id: '1-6', left: 1, right: 6 }, 'left'));
  assert.equal(nextChain[0].left, 1);
  assert.equal(nextChain[0].right, 6);

  const aiMove = chooseDominoAIMove(
    [{ id: '0-1', left: 0, right: 1 }, { id: '2-5', left: 2, right: 5 }],
    nextChain,
    'hard'
  );
  assert.equal(aiMove.tile.id, '2-5');
  assert.equal(aiMove.side, 'right');

  const blocked = resolveBlockedDomino([
    { id: 'player', name: 'Carlos', hand: [{ id: '1-2', left: 1, right: 2 }] },
    { id: 'bot_1', name: 'Bot', hand: [{ id: '6-6', left: 6, right: 6 }] }
  ]);
  assert.equal(blocked.winnerId, 'player');
});

test('Loteria deck has 54 unique cards, 4x4 tabla has 16 unique cards, and all 4 win modes validate', () => {
  assert.equal(LOTERIA_CARDS.length, 54);
  assert.equal(new Set(LOTERIA_CARDS.map(c => c.id)).size, 54);
  assert.equal(createShuffledLoteriaDeck().length, 54);

  const tabla = generateLoteriaTabla();
  assert.equal(tabla.length, 16);
  assert.equal(new Set(tabla.map(c => c.id)).size, 16);

  // Diagonal line
  assert.equal(checkLoteriaWin([0, 5, 10, 15], 'linea'), true);
  assert.equal(checkLoteriaWin([0, 1, 2], 'linea'), false);

  // 4 corners & center & full tabla
  assert.equal(checkLoteriaWin([0, 3, 12, 15], 'cuatro_esquinas'), true);
  assert.equal(checkLoteriaWin([5, 6, 9, 10], 'centro'), true);
  assert.equal(checkLoteriaWin(Array.from({ length: 16 }, (_, i) => i), 'llena'), true);
});
