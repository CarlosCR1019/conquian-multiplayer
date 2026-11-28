import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Moon,
  Palette,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Sun,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { playSfx } from '../audio';
import { EnglishCard } from './EnglishCard';
import { TableSeatsSetup } from './TableSeatsSetup';
import { VictoryConfetti, TableStamp } from './TableFx';
import {
  ENGLISH_SUITS,
  ENGLISH_SUIT_META,
  buildNextSeat,
  canMoveToFoundation,
  canMoveToTableau,
  cloneKlondikeBoard,
  dealKlondike
} from '../utils/englishDeckGames';

const countFoundations = (foundations) =>
  ENGLISH_SUITS.reduce((sum, s) => sum + (foundations?.[s]?.length || 0), 0);

export const SolitaireGame = ({
  playerName = 'Jugador 1',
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
  const [screen, setScreen] = useState('setup');
  const [setupSeats, setSetupSeats] = useState(() => [
    { id: 'p1', name: playerName || 'Jugador 1', isBot: false }
  ]);
  const [seats, setSeats] = useState([]);
  const [masterDeal, setMasterDeal] = useState(() => dealKlondike());
  const [board, setBoard] = useState(() => cloneKlondikeBoard(masterDeal));
  const [selected, setSelected] = useState(null);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [activeHumanIdx, setActiveHumanIdx] = useState(0);
  const [humanResults, setHumanResults] = useState([]);
  const [botProgress, setBotProgress] = useState([]);
  const [won, setWon] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [stamp, setStamp] = useState(null);

  const botRaceAlertedRef = useRef(false);
  const stampTimerRef = useRef(null);

  useEffect(() => () => {
    if (stampTimerRef.current) clearTimeout(stampTimerRef.current);
  }, []);

  const triggerStamp = (text, tone = 'gold') => {
    const id = Date.now() + Math.random();
    setStamp({ id, text, tone });
    if (stampTimerRef.current) clearTimeout(stampTimerRef.current);
    stampTimerRef.current = setTimeout(() => setStamp(null), 1900);
  };

  useEffect(() => {
    setSetupSeats((prev) =>
      prev.map((s, idx) => (idx === 0 ? { ...s, name: playerName || 'Jugador 1' } : s))
    );
  }, [playerName]);

  useEffect(() => {
    if (screen !== 'table' || won) return undefined;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [screen, won]);

  // Bot Race simulation when AI bots are in the table
  useEffect(() => {
    if (screen !== 'table' || won || botProgress.length === 0) return undefined;
    const t = setInterval(() => {
      setBotProgress((prev) =>
        prev.map((bot) => {
          if (bot.progress >= 52) return bot;
          const step = Math.random() < 0.72 ? 1 : 0;
          const nextProg = Math.min(52, bot.progress + step);
          if (nextProg === 52 && !botRaceAlertedRef.current) {
            botRaceAlertedRef.current = true;
            addToast?.(`🤖 ${bot.name} completó las 52 bases primero.`, 'warning');
          }
          return { ...bot, progress: nextProg };
        })
      );
    }, 1550);
    return () => clearInterval(t);
  }, [screen, won, botProgress.length, addToast]);

  const humanSeats = seats.filter((s) => !s.isBot);
  const botSeats = seats.filter((s) => s.isBot);

  const startTableMatch = (roster) => {
    const freshMaster = dealKlondike();
    const bots = roster.filter((s) => s.isBot).map((b) => ({
      id: b.id,
      name: b.name,
      progress: 0
    }));
    botRaceAlertedRef.current = false;
    setSeats(roster);
    setMasterDeal(freshMaster);
    setBoard(cloneKlondikeBoard(freshMaster));
    setSelected(null);
    setMoves(0);
    setSeconds(0);
    setActiveHumanIdx(0);
    setHumanResults([]);
    setBotProgress(bots);
    setWon(false);
    setScreen('table');
    playSfx('deal');
  };

  const resetGame = () => {
    startTableMatch(seats.length > 0 ? seats : setupSeats);
  };

  const finalizeDuel = (allHumanResults) => {
    setWon(true);
    const sorted = [...allHumanResults].sort((a, b) => {
      if (b.foundationCount !== a.foundationCount) return b.foundationCount - a.foundationCount;
      if (a.moves !== b.moves) return a.moves - b.moves;
      return a.seconds - b.seconds;
    });
    const p0Result = allHumanResults[0];
    const p0Completed = p0Result?.foundationCount === 52;
    const isDuelWin = sorted[0]?.id === p0Result?.id && (allHumanResults.length > 1 || botProgress.length > 0);
    const botBeatUs = botProgress.some((b) => b.progress >= 52) && !p0Completed;

    const prize = (p0Completed ? 150 : 0) + (isDuelWin && !botBeatUs && p0Completed ? 50 : 0);
    if (prize > 0) {
      onChangeCoins((prev) => prev + prize);
      playSfx('win');
      addToast?.(`🎉 ¡Solitario completado! +${prize} 🪙.`, 'success');
    } else if (isDuelWin && allHumanResults.length > 1) {
      onChangeCoins((prev) => prev + 40);
      playSfx('win');
    }
    onRecordGameResult({
      won: p0Completed || isDuelWin,
      draw: false,
      xpGain: p0Completed ? 80 : 18
    });
  };

  const finishCurrentHumanTurn = (currFoundations, currMoves, currSecs) => {
    const currHuman = humanSeats[activeHumanIdx] || { id: 'p1', name: playerName || 'Jugador 1' };
    const count = countFoundations(currFoundations);
    const entry = {
      id: currHuman.id,
      name: currHuman.name,
      foundationCount: count,
      moves: currMoves,
      seconds: currSecs,
      completed: count === 52
    };
    const nextResults = [...humanResults, entry];
    setHumanResults(nextResults);

    if (activeHumanIdx + 1 < humanSeats.length) {
      const nextIdx = activeHumanIdx + 1;
      setActiveHumanIdx(nextIdx);
      setBoard(cloneKlondikeBoard(masterDeal));
      setSelected(null);
      setMoves(0);
      setSeconds(0);
      playSfx('deal');
      addToast?.(`Turno de ${humanSeats[nextIdx].name} — ¡misma baraja inicial!`, 'info');
      return;
    }

    finalizeDuel(nextResults);
  };

  const checkVictory = (nextFoundations, nextMoves) => {
    const total = countFoundations(nextFoundations);
    if (total === 52 && !won) {
      finishCurrentHumanTurn(nextFoundations, nextMoves, seconds);
    }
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

    const nextMoves = moves + 1;
    setSelected(null);
    setMoves(nextMoves);
    playSfx('meld');
    checkVictory(nextFoundations, nextMoves);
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
      const nextMoves = moves + 1;
      setSelected(null);
      setMoves(nextMoves);
      playSfx('meld');
      checkVictory(nextFoundations, nextMoves);
    }
  };

  const handleAutoBaseAll = () => {
    if (won) return;
    let changed = true;
    let movedAny = false;
    const nextBoard = {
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
      const nextMoves = moves + 1;
      setBoard(nextBoard);
      setSelected(null);
      setMoves(nextMoves);
      playSfx('meld');
      triggerStamp('⚡ ¡Auto-Base completada!', 'emerald');
      checkVictory(nextBoard.foundations, nextMoves);
    } else {
      playSfx('select');
      addToast?.('No hay cartas listas para subir a las bases.', 'info');
    }
  };

  const handleColumnClick = (targetColIdx, clickedCardIdx = null) => {
    if (won) return;
    const targetCol = board.columns[targetColIdx];

    if (!selected) {
      if (clickedCardIdx !== null && targetCol[clickedCardIdx]?.faceUp) {
        playSfx('select');
        setSelected({ source: 'col', colIdx: targetColIdx, cardIdx: clickedCardIdx });
      }
      return;
    }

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

    if (clickedCardIdx !== null && targetCol[clickedCardIdx]?.faceUp) {
      playSfx('select');
      setSelected({ source: 'col', colIdx: targetColIdx, cardIdx: clickedCardIdx });
    } else {
      playSfx('error');
      setSelected(null);
    }
  };

  if (screen === 'setup') {
    const p1 = { id: 'p1', name: playerName || 'Jugador 1', isBot: false };
    const presets = [
      { id: 'solo', label: 'Solo Clásico (1P)', active: setupSeats.length === 1, buildSeats: () => [p1] },
      {
        id: 'duel2p',
        label: 'Duelo 2 Jugadores (Misma Baraja)',
        active: setupSeats.length === 2 && !setupSeats[1]?.isBot,
        buildSeats: () => [p1, { id: 'p2', name: 'Jugador 2', isBot: false }]
      },
      {
        id: 'race1bot',
        label: 'Carrera vs 1 Bot',
        active: setupSeats.length === 2 && setupSeats[1]?.isBot,
        buildSeats: () => [p1, buildNextSeat([p1], { isBot: true })]
      },
      {
        id: 'race3bots',
        label: 'Carrera vs 3 Bots',
        active: setupSeats.length === 4,
        buildSeats: () => {
          const list = [p1];
          for (let i = 0; i < 3; i++) list.push(buildNextSeat(list, { isBot: true }));
          return list;
        }
      }
    ];

    return (
      <TableSeatsSetup
        title="🂡 Solitario Klondike"
        subtitle="Juega solo (+150 🪙), reta a amigos en Duelo con exactamente la misma baraja o corre contra Bots"
        badgeText="1–4 Jugadores · Duelo"
        maxSeats={4}
        seats={setupSeats}
        onChangeSeats={setSetupSeats}
        presets={presets}
        onStart={startTableMatch}
        startLabel={`Empezar Solitario (${setupSeats.length} ${setupSeats.length === 1 ? 'jugador' : 'jugadores'})`}
        theme={theme}
        equippedTable={equippedTable}
        coins={coins}
        muted={muted}
        onToggleMute={onToggleMute}
        onToggleTheme={onToggleTheme}
        onOpenShop={onOpenShop}
        onOpenGuide={() => (onOpenGuide ? onOpenGuide('solitaire') : setRulesOpen(true))}
        onBackToHub={onBackToHub}
      />
    );
  }

  const mins = String(Math.floor(seconds / 60)).padStart(2, '0');
  const secs = String(seconds % 60).padStart(2, '0');
  const myFoundCount = countFoundations(board.foundations);
  const currentHumanSeat = humanSeats[activeHumanIdx];
  const duelRanking = [...humanResults].sort((a, b) => (
    b.foundationCount !== a.foundationCount
      ? b.foundationCount - a.foundationCount
      : a.moves !== b.moves
        ? a.moves - b.moves
        : a.seconds - b.seconds
  ));
  const selectedCardForFound =
    selected?.source === 'waste' && board.waste.length > 0
      ? board.waste[board.waste.length - 1]
      : selected?.source === 'col' && board.columns[selected.colIdx]?.length - 1 === selected.cardIdx
        ? board.columns[selected.colIdx][selected.cardIdx]
        : null;

  return (
    <div className="app-container" data-theme={theme} data-table={equippedTable}>
      <VictoryConfetti active={won && (myFoundCount === 52 || duelRanking[0]?.id === humanSeats[0]?.id)} />
      <TableStamp stamp={stamp} />
      <div className="game-table">
        <header className="top-bar glass" style={{ borderRadius: 0 }}>
          <div className="top-bar-left">
            <button className="btn btn-ghost" style={{ padding: '7px 12px' }} onClick={onBackToHub}>
              <ArrowLeft size={16} /> <span className="hide-xs">Juegos</span>
            </button>
            <strong style={{ color: 'var(--gold)' }}>🂡 Solitario Klondike</strong>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ padding: '6px 10px', fontSize: '0.82rem' }}
              onClick={() => setScreen('setup')}
            >
              <Users size={15} /> Jugadores ({seats.length})
            </button>
            <div className="stat-pill coins-pill"><span>🪙</span><strong>{coins}</strong></div>
            <span className="count-chip">⏱ {mins}:{secs} · {moves} mov. · {myFoundCount}/52</span>
          </div>

          <div className="top-bar-right">
            {humanSeats.length > 1 && !won && (
              <button
                type="button"
                className="btn btn-amber"
                style={{ padding: '7px 12px', fontSize: '0.84rem' }}
                onClick={() => finishCurrentHumanTurn(board.foundations, moves, seconds)}
              >
                <Check size={15} /> {activeHumanIdx + 1 < humanSeats.length ? 'Terminar y Pasar Turno' : 'Finalizar Duelo'}
              </button>
            )}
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
                    <p>Ordena en orden descendente alternando color. Solo el <strong>Rey (K)</strong> va en columnas vacías.</p>
                  </div>
                  <div className="rule-card">
                    <h4>2. Bases, Carrera y Duelo</h4>
                    <p>Sube cartas del As al Rey. En Duelo Local todos juegan el <strong>mismo reparto exacto</strong>.</p>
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
                <h1 style={{ fontSize: '2rem', color: '#10b981' }}>
                  {duelRanking.length > 1 ? `¡GANADOR: ${duelRanking[0]?.name}!` : '¡SOLITARIO COMPLETADO!'}
                </h1>

                {duelRanking.length > 1 ? (
                  <div className="standings-list" style={{ margin: '12px 0' }}>
                    {duelRanking.map((r, pos) => (
                      <div key={r.id} className="standing-row">
                        <span>#{pos + 1} {r.name}</span>
                        <span>{r.foundationCount}/52 · {r.moves} mov. · {r.seconds}s</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p style={{ color: 'var(--text-muted)', marginBottom: '16px' }}>
                    Tiempo: <strong>{mins}:{secs}</strong> · Movimientos: <strong>{moves}</strong>
                  </p>
                )}

                <div className="gameover-rewards">
                  <div className="reward-box"><span className="reward-label">Bases</span><strong style={{ color: '#fbbf24' }}>{myFoundCount}/52</strong></div>
                  <div className="reward-box"><span className="reward-label">Experiencia</span><strong style={{ color: '#60a5fa' }}>✨ +{myFoundCount === 52 ? 80 : 18} XP</strong></div>
                </div>
                <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '20px' }}>
                  <button className="btn btn-gold" onClick={resetGame}>Jugar Otro</button>
                  <button className="btn btn-ghost" onClick={onBackToHub}>Volver al Menú</button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {(humanSeats.length > 1 || botSeats.length > 0) && (
          <div className="solitaire-race-bar glass">
            {humanSeats.length > 1 && currentHumanSeat && (
              <span className="count-chip selected-chip">
                🙋 Turno: <strong>{currentHumanSeat.name}</strong> ({activeHumanIdx + 1}/{humanSeats.length})
              </span>
            )}
            <span className="count-chip score-chip">🙋 {currentHumanSeat?.name || playerName}: {myFoundCount}/52</span>
            {botProgress.map((b) => (
              <span key={b.id} className="count-chip">
                🤖 {b.name}: <strong>{b.progress}/52</strong>
              </span>
            ))}
          </div>
        )}

        <div className="solitaire-board">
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
                const isReadyFound = Boolean(
                  selectedCardForFound &&
                  selectedCardForFound.suit === suitKey &&
                  canMoveToFoundation(selectedCardForFound, pile)
                );
                return (
                  <div
                    key={suitKey}
                    className={`solitaire-slot foundation-slot ${isReadyFound ? 'foundation-ready' : ''}`}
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
