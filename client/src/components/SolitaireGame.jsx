import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  Moon,
  Palette,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { playSfx } from '../audio';
import { EnglishCard } from './EnglishCard';
import {
  ENGLISH_SUITS,
  ENGLISH_SUIT_META,
  canMoveToFoundation,
  canMoveToTableau,
  dealKlondike
} from '../utils/englishDeckGames';

export const SolitaireGame = ({
  theme,
  onToggleTheme,
  muted,
  onToggleMute,
  coins,
  onChangeCoins,
  onRecordGameResult,
  onOpenShop,
  onOpenGuide,
  onBackToHub,
  equippedBack = 'classic',
  equippedTable = 'emerald',
  addToast
}) => {
  const [board, setBoard] = useState(() => dealKlondike());
  const [selected, setSelected] = useState(null); // { source: 'waste' | 'col', colIdx?, cardIdx? }
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [won, setWon] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);

  useEffect(() => {
    if (won) return undefined;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [won]);

  const checkVictory = (nextFoundations) => {
    const total = ENGLISH_SUITS.reduce((sum, s) => sum + nextFoundations[s].length, 0);
    if (total === 52 && !won) {
      setWon(true);
      onChangeCoins((prev) => prev + 150);
      onRecordGameResult({ won: true, draw: false, xpGain: 80 });
      playSfx('win');
      addToast?.('🎉 ¡Solitario completado! +150 🪙 y +80 XP.', 'success');
    }
  };

  const resetGame = () => {
    setBoard(dealKlondike());
    setSelected(null);
    setMoves(0);
    setSeconds(0);
    setWon(false);
    playSfx('deal');
  };

  const handleDrawStock = () => {
    if (won) return;
    setSelected(null);
    setBoard((prev) => {
      if (prev.stock.length > 0) {
        const nextStock = [...prev.stock];
        const card = { ...nextStock.pop(), faceUp: true };
        return {
          ...prev,
          stock: nextStock,
          waste: [...prev.waste, card]
        };
      }
      if (prev.waste.length > 0) {
        const recycled = [...prev.waste].reverse().map(c => ({ ...c, faceUp: false }));
        return {
          ...prev,
          stock: recycled,
          waste: []
        };
      }
      return prev;
    });
    setMoves((m) => m + 1);
    playSfx('flip');
  };

  const flipTopIfNeeded = (col) => {
    if (col.length === 0) return col;
    const copy = [...col];
    if (!copy[copy.length - 1].faceUp) {
      copy[copy.length - 1] = { ...copy[copy.length - 1], faceUp: true };
    }
    return copy;
  };

  const tryMoveToFoundation = (suitKey) => {
    if (!selected || won) return;

    let card = null;
    if (selected.source === 'waste' && board.waste.length > 0) {
      card = board.waste[board.waste.length - 1];
    } else if (selected.source === 'col') {
      const col = board.columns[selected.colIdx];
      if (selected.cardIdx === col.length - 1) {
        card = col[col.length - 1];
      }
    }

    if (!card || card.suit !== suitKey || !canMoveToFoundation(card, board.foundations[suitKey])) {
      playSfx('error');
      setSelected(null);
      return;
    }

    const nextFoundations = {
      ...board.foundations,
      [suitKey]: [...board.foundations[suitKey], card]
    };

    if (selected.source === 'waste') {
      setBoard({
        ...board,
        waste: board.waste.slice(0, -1),
        foundations: nextFoundations
      });
    } else {
      const nextCols = board.columns.map((c, idx) =>
        idx === selected.colIdx ? flipTopIfNeeded(c.slice(0, -1)) : c
      );
      setBoard({
        ...board,
        columns: nextCols,
        foundations: nextFoundations
      });
    }

    setSelected(null);
    setMoves((m) => m + 1);
    playSfx('meld');
    checkVictory(nextFoundations);
  };

  const tryAutoMoveSingleCard = (source, colIdx = null) => {
    if (won) return;
    let card = null;
    if (source === 'waste' && board.waste.length > 0) {
      card = board.waste[board.waste.length - 1];
    } else if (source === 'col') {
      const col = board.columns[colIdx];
      if (col.length > 0 && col[col.length - 1].faceUp) {
        card = col[col.length - 1];
      }
    }
    if (!card) return;

    if (canMoveToFoundation(card, board.foundations[card.suit])) {
      const nextFoundations = {
        ...board.foundations,
        [card.suit]: [...board.foundations[card.suit], card]
      };
      if (source === 'waste') {
        setBoard({ ...board, waste: board.waste.slice(0, -1), foundations: nextFoundations });
      } else {
        const nextCols = board.columns.map((c, idx) =>
          idx === colIdx ? flipTopIfNeeded(c.slice(0, -1)) : c
        );
        setBoard({ ...board, columns: nextCols, foundations: nextFoundations });
      }
      setSelected(null);
      setMoves((m) => m + 1);
      playSfx('meld');
      checkVictory(nextFoundations);
    }
  };

  const handleAutoBaseAll = () => {
    if (won) return;
    let changed = true;
    let movedAny = false;
    let nextBoard = {
      ...board,
      columns: board.columns.map(c => [...c]),
      waste: [...board.waste],
      foundations: {
        spades: [...board.foundations.spades],
        hearts: [...board.foundations.hearts],
        diamonds: [...board.foundations.diamonds],
        clubs: [...board.foundations.clubs]
      }
    };

    while (changed) {
      changed = false;
      if (nextBoard.waste.length > 0) {
        const wTop = nextBoard.waste[nextBoard.waste.length - 1];
        if (canMoveToFoundation(wTop, nextBoard.foundations[wTop.suit])) {
          nextBoard.foundations[wTop.suit].push(wTop);
          nextBoard.waste.pop();
          changed = true;
          movedAny = true;
        }
      }
      for (let idx = 0; idx < 7; idx++) {
        const col = nextBoard.columns[idx];
        if (col.length === 0) continue;
        const top = col[col.length - 1];
        if (top.faceUp && canMoveToFoundation(top, nextBoard.foundations[top.suit])) {
          nextBoard.foundations[top.suit].push(top);
          col.pop();
          if (col.length > 0 && !col[col.length - 1].faceUp) {
            col[col.length - 1] = { ...col[col.length - 1], faceUp: true };
          }
          changed = true;
          movedAny = true;
        }
      }
    }

    if (movedAny) {
      setBoard(nextBoard);
      setSelected(null);
      setMoves((m) => m + 1);
      playSfx('meld');
      checkVictory(nextBoard.foundations);
    } else {
      playSfx('select');
      addToast?.('No hay cartas listas para subir a las bases.', 'info');
    }
  };

  const handleColumnClick = (targetColIdx, clickedCardIdx = null) => {
    if (won) return;
    const targetCol = board.columns[targetColIdx];

    // If nothing selected, select clicked faceUp card
    if (!selected) {
      if (clickedCardIdx !== null && targetCol[clickedCardIdx]?.faceUp) {
        playSfx('select');
        setSelected({ source: 'col', colIdx: targetColIdx, cardIdx: clickedCardIdx });
      }
      return;
    }

    // Clicking the same card deselects
    if (selected.source === 'col' && selected.colIdx === targetColIdx) {
      setSelected(null);
      return;
    }

    let movingCards = [];
    if (selected.source === 'waste' && board.waste.length > 0) {
      movingCards = [board.waste[board.waste.length - 1]];
    } else if (selected.source === 'col') {
      movingCards = board.columns[selected.colIdx].slice(selected.cardIdx);
    }

    if (movingCards.length === 0) {
      setSelected(null);
      return;
    }

    if (canMoveToTableau(movingCards[0], targetCol)) {
      const nextCols = board.columns.map((c, idx) => {
        if (idx === targetColIdx) return [...c, ...movingCards];
        if (selected.source === 'col' && idx === selected.colIdx) {
          return flipTopIfNeeded(c.slice(0, selected.cardIdx));
        }
        return c;
      });
      const nextWaste = selected.source === 'waste' ? board.waste.slice(0, -1) : board.waste;
      setBoard({ ...board, columns: nextCols, waste: nextWaste });
      setSelected(null);
      setMoves((m) => m + 1);
      playSfx('play');
      return;
    }

    // Otherwise switch selection if clicked card is faceUp
    if (clickedCardIdx !== null && targetCol[clickedCardIdx]?.faceUp) {
      playSfx('select');
      setSelected({ source: 'col', colIdx: targetColIdx, cardIdx: clickedCardIdx });
    } else {
      playSfx('error');
      setSelected(null);
    }
  };

  const mins = String(Math.floor(seconds / 60)).padStart(2, '0');
  const secs = String(seconds % 60).padStart(2, '0');

  return (
    <div className="app-container" data-theme={theme} data-table={equippedTable}>
      <div className="game-table">
        <header className="top-bar glass" style={{ borderRadius: 0 }}>
          <div className="top-bar-left">
            <button className="btn btn-ghost" style={{ padding: '7px 12px' }} onClick={onBackToHub}>
              <ArrowLeft size={16} /> <span className="hide-xs">Juegos</span>
            </button>
            <strong style={{ color: 'var(--gold)' }}>🂡 Solitario Klondike</strong>
            <div className="stat-pill coins-pill"><span>🪙</span><strong>{coins}</strong></div>
            <span className="count-chip">⏱ {mins}:{secs} · {moves} mov.</span>
          </div>

          <div className="top-bar-right">
            <button className="btn btn-emerald" style={{ padding: '7px 12px', fontSize: '0.84rem' }} onClick={handleAutoBaseAll}>
              <Sparkles size={15} /> Auto-Base
            </button>
            <button className="btn btn-gold" style={{ padding: '7px 12px', fontSize: '0.84rem' }} onClick={resetGame}>
              <RotateCcw size={15} /> Reiniciar
            </button>
            <button className="icon-btn" onClick={onOpenShop}><Palette size={17} color="#fbbf24" /></button>
            <button className="icon-btn" onClick={() => (onOpenGuide ? onOpenGuide('solitaire') : setRulesOpen(true))}><BookOpen size={17} /></button>
            <button className="icon-btn" onClick={onToggleMute}>{muted ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>
            <button className="icon-btn" onClick={onToggleTheme}>{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
          </div>
        </header>

        <AnimatePresence>
          {rulesOpen && (
            <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setRulesOpen(false)}>
              <motion.div className="modal-card glass rules-modal" initial={{ scale: 0.92 }} animate={{ scale: 1 }} onClick={(e) => e.stopPropagation()}>
                <div className="rules-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <BookOpen size={22} color="#fbbf24" />
                    <h2 style={{ margin: 0 }}>Cómo Jugar Solitario Klondike</h2>
                  </div>
                  <button className="ghost-icon-btn" onClick={() => setRulesOpen(false)}><X size={20} /></button>
                </div>
                <div className="rules-grid">
                  <div className="rule-card">
                    <h4>1. Armar las Columnas</h4>
                    <p>Ordena en orden descendente alternando color (rojo sobre negro, ej. <strong>7♥ sobre 8♠</strong>). Solo el <strong>Rey (K)</strong> va en columnas vacías.</p>
                  </div>
                  <div className="rule-card">
                    <h4>2. Subir a las 4 Bases</h4>
                    <p>Lleva las cartas por palo desde el <strong>As (A) hasta el Rey (K)</strong>. Puedes hacer doble clic en cualquier carta libre o pulsar <strong>Auto-Base</strong>. ¡Premio: <strong>+150 🪙</strong>!</p>
                  </div>
                </div>
                <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
                  <button className="btn btn-gold" onClick={() => setRulesOpen(false)}>¡Entendido!</button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {won && (
            <motion.div className="modal-backdrop gameover-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.div className="modal-card glass gameover-card" initial={{ scale: 0.9 }} animate={{ scale: 1 }}>
                <div className="gameover-badge"><Trophy size={42} color="#fbbf24" /></div>
                <h1 style={{ fontSize: '2.3rem', color: '#10b981' }}>¡SOLITARIO COMPLETADO!</h1>
                <p style={{ color: 'var(--text-muted)', marginBottom: '16px' }}>
                  Tiempo: <strong>{mins}:{secs}</strong> · Movimientos: <strong>{moves}</strong>
                </p>
                <div className="gameover-rewards">
                  <div className="reward-box"><span className="reward-label">Premio</span><strong style={{ color: '#fbbf24' }}>🪙 +150</strong></div>
                  <div className="reward-box"><span className="reward-label">Experiencia</span><strong style={{ color: '#60a5fa' }}>✨ +80 XP</strong></div>
                </div>
                <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '20px' }}>
                  <button className="btn btn-gold" onClick={resetGame}>Jugar Otro</button>
                  <button className="btn btn-ghost" onClick={onBackToHub}>Volver al Menú</button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="solitaire-board">
          {/* TOP ROW: STOCK / WASTE + 4 FOUNDATIONS */}
          <div className="solitaire-top-row">
            <div className="solitaire-stock-waste">
              <div className="solitaire-slot" onClick={handleDrawStock} title="Robar carta del mazo">
                {board.stock.length > 0 ? (
                  <EnglishCard card={{ id: 'sol-stock', hidden: true }} faceDown={true} cardBack={equippedBack} mini={true} onClick={handleDrawStock} />
                ) : (
                  <div className="solitaire-empty-slot">
                    <RefreshCw size={20} />
                    <span>{board.waste.length > 0 ? 'Reciclar' : 'Vacío'}</span>
                  </div>
                )}
              </div>

              <div className="solitaire-slot">
                {board.waste.length > 0 ? (
                  <EnglishCard
                    card={board.waste[board.waste.length - 1]}
                    mini={true}
                    selected={selected?.source === 'waste'}
                    onClick={() => {
                      playSfx('select');
                      setSelected((prev) => (prev?.source === 'waste' ? null : { source: 'waste' }));
                    }}
                    onDoubleClick={() => tryAutoMoveSingleCard('waste')}
                  />
                ) : (
                  <div className="solitaire-empty-slot"><span>Descarte</span></div>
                )}
              </div>
            </div>

            <div className="solitaire-foundations">
              {ENGLISH_SUITS.map((suitKey) => {
                const pile = board.foundations[suitKey];
                const meta = ENGLISH_SUIT_META[suitKey];
                const topCard = pile.length > 0 ? pile[pile.length - 1] : null;
                return (
                  <div
                    key={suitKey}
                    className="solitaire-slot foundation-slot"
                    onClick={() => tryMoveToFoundation(suitKey)}
                    title={`Base de ${meta.label}`}
                  >
                    {topCard ? (
                      <EnglishCard card={topCard} mini={true} onClick={() => tryMoveToFoundation(suitKey)} />
                    ) : (
                      <div className="solitaire-empty-slot" style={{ color: meta.color }}>
                        <span style={{ fontSize: '1.35rem' }}>{meta.symbol}</span>
                        <span>A</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 7 TABLEAU COLUMNS */}
          <div className="solitaire-columns">
            {board.columns.map((col, colIdx) => (
              <div
                key={`col-${colIdx}`}
                className="solitaire-column"
                onClick={() => {
                  if (col.length === 0) handleColumnClick(colIdx, null);
                }}
              >
                {col.length === 0 ? (
                  <div className="solitaire-empty-col">K</div>
                ) : (
                  col.map((card, cardIdx) => {
                    const isSelectedStack =
                      selected?.source === 'col' &&
                      selected.colIdx === colIdx &&
                      cardIdx >= selected.cardIdx;

                    return (
                      <div
                        key={card.id}
                        className="solitaire-stack-item"
                        style={{ top: `${cardIdx * 24}px`, zIndex: cardIdx + 1 }}
                      >
                        <EnglishCard
                          card={card}
                          faceDown={!card.faceUp}
                          cardBack={equippedBack}
                          mini={true}
                          selected={isSelectedStack}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleColumnClick(colIdx, cardIdx);
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            if (cardIdx === col.length - 1 && card.faceUp) {
                              tryAutoMoveSingleCard('col', colIdx);
                            }
                          }}
                        />
                      </div>
                    );
                  })
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
