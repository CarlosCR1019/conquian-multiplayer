import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bot,
  Check,
  Copy,
  LogOut,
  Moon,
  Palette,
  RotateCcw,
  SkipForward,
  Star,
  Sun,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { playSfx } from '../audio';
import { OnlineRoomsPanel, OnlineWaitingRoom } from './OnlineRoomsPanel';
import { TableSocialBar } from './TableSocialBar';
import { VictoryConfetti } from './TableFx';
import { DIFFICULTIES } from '../utils/gameHelpers';
import {
  chooseDominoAIMove,
  dealDominoGame,
  findDominoStarter,
  getChainEnds,
  getPlayableDominoSides,
  placeDominoTile,
  resolveBlockedDomino,
  sumDominoPips
} from '../utils/mexicanGames';

const EXTRA_BOTS = ['Bot Sofía', 'Bot Mateo', 'Bot Luna'];

const PIP_POSITIONS = {
  0: [],
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8]
};

const DominoHalf = ({ pips }) => {
  const active = PIP_POSITIONS[pips] || [];
  return (
    <div className="domino-half">
      <div className="domino-pips">
        {Array.from({ length: 9 }, (_, i) => (
          <span key={i} className={`domino-pip ${active.includes(i) ? `on pip-v${pips}` : ''}`} />
        ))}
      </div>
    </div>
  );
};

const DominoTileView = ({
  tile,
  horizontal = false,
  selected = false,
  playable = false,
  compact = false,
  onClick,
  disabled = false
}) => (
  <motion.button
    type="button"
    layout
    initial={{ opacity: 0, scale: 0.72, y: -12 }}
    animate={{ opacity: 1, scale: selected ? 1.06 : 1, y: selected ? -8 : 0 }}
    whileHover={!disabled ? { y: selected ? -10 : -5, scale: 1.05 } : undefined}
    whileTap={!disabled ? { scale: 0.94 } : undefined}
    transition={{ type: 'spring', stiffness: 360, damping: 24 }}
    disabled={disabled}
    onClick={onClick}
    className={`domino-tile ${horizontal ? 'horizontal' : 'vertical'} ${selected ? 'selected' : ''} ${playable ? 'playable' : ''} ${compact ? 'compact' : ''}`}
  >
    <DominoHalf pips={tile.left} />
    <span className="domino-divider">
      <span className="domino-spinner" />
    </span>
    <DominoHalf pips={tile.right} />
  </motion.button>
);

export const DominoGame = ({
  socket,
  myId,
  playerName,
  playerToken,
  onlineRoom = null,
  setRoom,
  theme,
  onToggleTheme,
  muted,
  onToggleMute,
  coins,
  onChangeCoins,
  onRecordGameResult,
  difficulty,
  onSelectDifficulty,
  roomInput = '',
  onChangeRoomInput,
  onOpenShop,
  onOpenGuide,
  onBackToHub,
  onLeaveRoom,
  equippedTable = 'emerald',
  addToast
}) => {
  const [phase, setPhase] = useState('lobby'); // lobby | playing | finished (local only)
  const [botCount, setBotCount] = useState(3);
  const [seats, setSeats] = useState([]);
  const [chain, setChain] = useState([]);
  const [boneyard, setBoneyard] = useState([]);
  const [turnIdx, setTurnIdx] = useState(0);
  const [pendingTile, setPendingTile] = useState(null);
  const [passStreak, setPassStreak] = useState(0);
  const [statusText, setStatusText] = useState('Coloca tu ficha de dominó');
  const [finishInfo, setFinishInfo] = useState(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [coinFx, setCoinFx] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const timerRef = useRef(null);
  const activeRef = useRef(false);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const isOnline = Boolean(onlineRoom && onlineRoom.gameType === 'domino');
  const selectedDiff = DIFFICULTIES.find(d => d.id === difficulty) || DIFFICULTIES[1];
  const scaledReward = Math.round(selectedDiff.reward * (1 + (botCount - 1) * 0.45));
  const scaledXpWin = Math.round(selectedDiff.xpWin * (1 + (botCount - 1) * 0.25));

  const showCoinFx = (text, kind) => {
    const id = Date.now() + Math.random();
    setCoinFx({ id, text, kind });
    setTimeout(() => setCoinFx((c) => (c?.id === id ? null : c)), 1600);
  };

  /* --- ONLINE ROOM HANDLERS --- */
  const handleCreateOnlineRoom = ({ maxPlayers = 4, isPublic = true, turnTimerSec = 0, seriesMode = 'single' } = {}) => {
    if (!socket) return;
    const roomId = 'DM-' + Math.random().toString(36).substring(2, 6).toUpperCase();
    socket.emit(
      'createPartyRoom',
      { gameType: 'domino', roomId, playerName, maxPlayers, isPublic, difficulty, turnTimerSec, seriesMode, playerToken },
      (res) => {
        if (res?.success) {
          localStorage.setItem('conquian_active_room', JSON.stringify({ roomId, isBotMatch: false }));
          setRoom?.(res.room);
          addToast?.(`Sala de Dominó ${roomId} (${maxPlayers}P) creada.`, 'success');
        } else {
          addToast?.(res?.error || 'No se pudo crear la sala.', 'error');
        }
      }
    );
  };

  const handleJoinOnlineRoom = (code) => {
    if (!socket || !code) return addToast?.('Ingresa un código válido.', 'warning');
    socket.emit('joinRoom', { roomId: code, playerName, playerToken }, (res) => {
      if (res?.success) {
        localStorage.setItem('conquian_active_room', JSON.stringify({ roomId: code, isBotMatch: false }));
        setRoom?.(res.room);
        addToast?.(`Te uniste a la sala ${code}.`, 'success');
      } else {
        addToast?.(res?.error || 'No se pudo unir a la sala.', 'error');
      }
    });
  };

  const copyOnlineCode = () => {
    if (!onlineRoom?.id) return;
    navigator.clipboard?.writeText(onlineRoom.id).then(() => {
      setCopiedCode(true);
      addToast?.(`Código ${onlineRoom.id} copiado.`, 'success');
      setTimeout(() => setCopiedCode(false), 1800);
    }).catch(() => {});
  };

  /* --- LOCAL VS BOTS ENGINE --- */
  const concludeMatch = ({ finalSeats, winnerId, reason, blockedTotals = null }) => {
    activeRef.current = false;
    setPhase('finished');
    setTurnIdx(-1);

    const totals = blockedTotals || finalSeats.map(s => ({
      id: s.id,
      name: s.name,
      pips: sumDominoPips(s.hand),
      count: s.hand.length
    })).sort((a, b) => a.pips - b.pips);

    const isWin = winnerId === 'player';
    const isDraw = winnerId === 'empate';
    if (isWin) {
      onChangeCoins((prev) => prev + scaledReward);
      showCoinFx(`+${scaledReward}`, 'win');
      playSfx('win');
      onRecordGameResult({ won: true, draw: false, xpGain: scaledXpWin });
    } else if (isDraw) {
      onChangeCoins((prev) => prev + selectedDiff.stake);
      showCoinFx(`+${selectedDiff.stake}`, 'draw');
      playSfx('coin');
      onRecordGameResult({ won: false, draw: true, xpGain: selectedDiff.xpLoss });
    } else {
      playSfx('lose');
      onRecordGameResult({ won: false, draw: false, xpGain: selectedDiff.xpLoss });
    }
    setFinishInfo({ winnerId, reason, totals });
  };

  const stepTurn = ({ nextSeats, nextChain, nextBoneyard, nextPassStreak, nextIdx }) => {
    if (!activeRef.current) return;
    const actor = nextSeats[nextIdx];
    setTurnIdx(nextIdx);
    setPassStreak(nextPassStreak);

    if (!actor.isBot) {
      const hasMove = actor.hand.some(t => getPlayableDominoSides(t, nextChain).length > 0);
      setStatusText(
        hasMove
          ? 'Tu turno — Selecciona una ficha resaltada para poner en mesa'
          : nextBoneyard.length > 0
            ? `No tienes jugada — Roba del pozo (${nextBoneyard.length} disponibles)`
            : 'No tienes jugada y el pozo está vacío — Pulsa "Pasar Turno"'
      );
      playSfx('turn');
      return;
    }

    setStatusText(`${actor.name} está analizando sus fichas...`);
    timerRef.current = setTimeout(() => {
      if (!activeRef.current) return;
      const workingHand = [...actor.hand];
      const workingBoneyard = [...nextBoneyard];
      let move = chooseDominoAIMove(workingHand, nextChain, selectedDiff.id);
      while (!move && workingBoneyard.length > 0) {
        workingHand.push(workingBoneyard.shift());
        move = chooseDominoAIMove(workingHand, nextChain, selectedDiff.id);
      }

      if (move) {
        const { nextChain: updatedChain } = placeDominoTile(nextChain, move.tile, move.side);
        const updatedHand = workingHand.filter(t => t.id !== move.tile.id);
        const updatedSeats = nextSeats.map((s, i) => (i === nextIdx ? { ...s, hand: updatedHand } : s));
        setChain(updatedChain);
        setBoneyard(workingBoneyard);
        setSeats(updatedSeats);
        playSfx('play');
        setStatusText(`${actor.name} puso [${move.tile.left}|${move.tile.right}]`);

        if (updatedHand.length === 0) {
          concludeMatch({
            finalSeats: updatedSeats,
            winnerId: actor.id,
            reason: `¡${actor.name} se quedó sin fichas y gritó Dominó!`
          });
          return;
        }
        stepTurn({
          nextSeats: updatedSeats,
          nextChain: updatedChain,
          nextBoneyard: workingBoneyard,
          nextPassStreak: 0,
          nextIdx: (nextIdx + 1) % updatedSeats.length
        });
        return;
      }

      const updatedSeats = nextSeats.map((s, i) => (i === nextIdx ? { ...s, hand: workingHand } : s));
      const newStreak = nextPassStreak + 1;
      setBoneyard(workingBoneyard);
      setSeats(updatedSeats);
      setStatusText(`${actor.name} pasó el turno (sin fichas jugables)`);

      if (newStreak >= updatedSeats.length) {
        const blocked = resolveBlockedDomino(updatedSeats);
        const winnerName = blocked.winnerId === 'empate'
          ? 'Empate técnico'
          : updatedSeats.find(s => s.id === blocked.winnerId)?.name || 'Ganador';
        concludeMatch({
          finalSeats: updatedSeats,
          winnerId: blocked.winnerId,
          reason: `¡Juego trancado! Gana por menor puntaje: ${winnerName}`,
          blockedTotals: blocked.totals
        });
        return;
      }
      stepTurn({
        nextSeats: updatedSeats,
        nextChain,
        nextBoneyard: workingBoneyard,
        nextPassStreak: newStreak,
        nextIdx: (nextIdx + 1) % updatedSeats.length
      });
    }, 680);
  };

  const startMatch = () => {
    if (timerRef.current) clearTimeout(timerRef.current);

    const needsRescue = coins < selectedDiff.stake;
    onChangeCoins((prev) => {
      const base = prev < selectedDiff.stake ? prev + 500 : prev;
      return base - selectedDiff.stake;
    });
    if (needsRescue) {
      playSfx('coin');
      addToast?.('¡Rescate del banco! +500 🪙 para seguir jugando.', 'success');
    } else {
      showCoinFx(`-${selectedDiff.stake}`, 'lose');
    }

    const totalPlayers = 1 + botCount;
    const { hands, boneyard: initialBoneyard } = dealDominoGame(totalPlayers);
    const { starterIdx } = findDominoStarter(hands);
    const initSeats = [{ id: 'player', name: playerName, isBot: false, hand: hands[0] }];
    for (let i = 0; i < botCount; i++) {
      initSeats.push({
        id: `bot_${i + 1}`,
        name: i === 0 ? selectedDiff.botName : EXTRA_BOTS[i - 1],
        isBot: true,
        hand: hands[i + 1]
      });
    }

    activeRef.current = true;
    setSeats(initSeats);
    setChain([]);
    setBoneyard(initialBoneyard);
    setPendingTile(null);
    setPassStreak(0);
    setFinishInfo(null);
    setPhase('playing');
    playSfx('deal');

    stepTurn({
      nextSeats: initSeats,
      nextChain: [],
      nextBoneyard: initialBoneyard,
      nextPassStreak: 0,
      nextIdx: starterIdx
    });
  };

  const playPlayerTileOnSide = (tile, side) => {
    if (isOnline) {
      socket.emit('playDominoTile', { roomId: onlineRoom.id, tileId: tile.id, side }, (res) => {
        if (res?.success) {
          setPendingTile(null);
          playSfx('play');
        } else if (res?.error) {
          playSfx('error');
          addToast?.(res.error, 'warning');
        }
      });
      return;
    }

    if (phase !== 'playing' || turnIdx !== 0) return;
    const { nextChain } = placeDominoTile(chain, tile, side);
    const updatedHand = seats[0].hand.filter(t => t.id !== tile.id);
    const updatedSeats = seats.map((s, i) => (i === 0 ? { ...s, hand: updatedHand } : s));
    setChain(nextChain);
    setSeats(updatedSeats);
    setPendingTile(null);
    playSfx('play');

    if (updatedHand.length === 0) {
      concludeMatch({
        finalSeats: updatedSeats,
        winnerId: 'player',
        reason: '¡DOMINÓ! Colocaste tu última ficha antes que la mesa.'
      });
      return;
    }
    stepTurn({ nextSeats: updatedSeats, nextChain, nextBoneyard: boneyard, nextPassStreak: 0, nextIdx: 1 % updatedSeats.length });
  };

  const activeChain = isOnline ? (onlineRoom.chain || []) : chain;
  const isMyTurn = isOnline
    ? (!onlineRoom.isSpectator && onlineRoom.phase === 'playing' && !onlineRoom.winner && onlineRoom.currentTurn === myId)
    : (phase === 'playing' && turnIdx === 0);

  const handleTileClick = (tile) => {
    if (!isMyTurn) return;
    const sides = getPlayableDominoSides(tile, activeChain);
    if (sides.length === 0) return;
    if (sides.length === 1) {
      playPlayerTileOnSide(tile, sides[0]);
      return;
    }
    playSfx('select');
    setPendingTile(pendingTile?.id === tile.id ? null : tile);
  };

  const handleDrawFromBoneyard = () => {
    if (!isMyTurn) return;
    if (isOnline) {
      socket.emit('drawDominoBoneyard', { roomId: onlineRoom.id }, (res) => {
        if (res?.success) playSfx('flip');
        else if (res?.error) addToast?.(res.error, 'warning');
      });
      return;
    }

    if (boneyard.length === 0) return;
    const drawn = boneyard[0];
    const restBoneyard = boneyard.slice(1);
    const updatedSeats = seats.map((s, i) => (i === 0 ? { ...s, hand: [...s.hand, drawn] } : s));
    setBoneyard(restBoneyard);
    setSeats(updatedSeats);
    playSfx('flip');
    setStatusText(
      getPlayableDominoSides(drawn, chain).length > 0
        ? `Robaste [${drawn.left}|${drawn.right}] — ¡Sí te sirve! Colócalo en mesa.`
        : restBoneyard.length > 0
          ? `Robaste [${drawn.left}|${drawn.right}] — Sigue robando hasta encontrar ficha.`
          : 'Pozo vacío — Pulsa "Pasar Turno" si no puedes tirar.'
    );
  };

  const handleHumanPass = () => {
    if (!isMyTurn) return;
    setPendingTile(null);
    playSfx('select');
    if (isOnline) {
      socket.emit('passDominoTurn', { roomId: onlineRoom.id }, (res) => {
        if (!res?.success && res?.error) addToast?.(res.error, 'warning');
      });
      return;
    }

    if (boneyard.length > 0) return;
    const newStreak = passStreak + 1;
    if (newStreak >= seats.length) {
      const blocked = resolveBlockedDomino(seats);
      const winnerName = blocked.winnerId === 'empate'
        ? 'Empate técnico'
        : seats.find(s => s.id === blocked.winnerId)?.name || 'Ganador';
      concludeMatch({
        finalSeats: seats,
        winnerId: blocked.winnerId,
        reason: `¡Juego trancado! Gana por menor puntaje: ${winnerName}`,
        blockedTotals: blocked.totals
      });
      return;
    }
    stepTurn({ nextSeats: seats, nextChain: chain, nextBoneyard: boneyard, nextPassStreak: newStreak, nextIdx: 1 % seats.length });
  };

  const openDominoGuide = () => {
    if (onOpenGuide) onOpenGuide('domino');
    else setRulesOpen(true);
  };

  const DominoRules = (
    <AnimatePresence>
      {rulesOpen && (
        <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setRulesOpen(false)}>
          <motion.div className="modal-card glass rules-modal" initial={{ scale: 0.92 }} animate={{ scale: 1 }} onClick={(e) => e.stopPropagation()}>
            <div className="rules-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <BookOpen size={22} color="#fbbf24" />
                <h2 style={{ margin: 0 }}>Cómo Jugar Dominó Mexicano</h2>
              </div>
              <button className="ghost-icon-btn" onClick={() => setRulesOpen(false)}><X size={20} /></button>
            </div>
            <div className="rules-grid">
              <div className="rule-card">
                <h4>1. Cadena Doble 6</h4>
                <p>Cada jugador recibe <strong>7 fichas</strong>. Inicia quien tenga la mula más alta (6-6). Enlaza fichas cuyo número coincida con un extremo.</p>
              </div>
              <div className="rule-card">
                <h4>2. Dominó o Trancado</h4>
                <p>Gana quien quede sin fichas o quien sume <strong>menos puntos</strong> al trancarse. Juega en línea hasta 4 personas o contra bots.</p>
              </div>
            </div>
            <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn btn-gold" onClick={() => setRulesOpen(false)}>¡Entendido!</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (isOnline && !onlineRoom.isSpectator && onlineRoom.phase === 'lobby') {
    return (
      <div className="app-container casino-hub-shell" data-theme={theme} data-table={equippedTable}>
        <OnlineWaitingRoom
          room={onlineRoom}
          myId={myId}
          onCopyCode={copyOnlineCode}
          copiedCode={copiedCode}
          onAddBot={() => socket.emit('addBotToRoom', { roomId: onlineRoom.id, difficulty })}
          onStartMatch={() => socket.emit('startDominoRoom', { roomId: onlineRoom.id }, (res) => {
            if (!res?.success && res?.error) addToast?.(res.error, 'warning');
          })}
          onLeaveRoom={onLeaveRoom}
          title="🁣 Sala Online de Dominó"
        />
      </div>
    );
  }

  if (!isOnline && phase === 'lobby') {
    return (
      <div className="app-container casino-hub-shell" data-theme={theme} data-table={equippedTable}>
        {DominoRules}
        <div className="lobby lobby-scrollable">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="lobby-dashboard glass">
            <div className="lobby-header">
              <div style={{ textAlign: 'left' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <button className="btn btn-ghost" style={{ padding: '6px 12px' }} onClick={onBackToHub}>
                    <ArrowLeft size={16} /> Juegos
                  </button>
                  <h1 className="lobby-title" style={{ margin: 0, fontSize: '2rem' }}>🁣 Dominó Mexicano</h1>
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '6px' }}>
                  Doble 6 clásico contra bots o en Salas Online (2–4 jugadores)
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div className="stat-pill coins-pill"><span>🪙</span><strong>{coins}</strong></div>
                <button className="icon-btn" onClick={onOpenShop}><Palette size={18} color="#fbbf24" /></button>
                <button className="icon-btn" onClick={openDominoGuide} title="Guía y Reglas"><BookOpen size={18} /></button>
                <button className="icon-btn" onClick={onToggleMute}>{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
                <button className="icon-btn" onClick={onToggleTheme}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
              </div>
            </div>

            <div className="section-block">
              <div className="section-label"><Bot size={15} /> Partida Rápida vs Bots</div>
              <div className="difficulty-grid">
                {DIFFICULTIES.map((diff) => {
                  const active = difficulty === diff.id;
                  return (
                    <motion.button
                      key={diff.id}
                      type="button"
                      whileHover={{ y: -3 }}
                      className={`diff-card ${active ? 'active' : ''}`}
                      onClick={() => onSelectDifficulty(diff.id)}
                      style={{ '--diff-color': diff.color }}
                    >
                      <div className="diff-card-header">
                        <span className="diff-title">{diff.avatar} {diff.label}</span>
                        <span className="diff-stars" style={{ color: diff.color }}>
                          {Array.from({ length: diff.stars }).map((_, i) => <Star key={i} size={13} fill={diff.color} />)}
                        </span>
                      </div>
                      <p className="diff-desc">{diff.description}</p>
                      <div className="diff-economy">
                        <span>Apuesta: <strong>🪙 {diff.stake}</strong></span>
                        <span style={{ color: '#10b981' }}>
                          Premio: <strong>🪙 {Math.round(diff.reward * (1 + (botCount - 1) * 0.45))}</strong>
                        </span>
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              <div className="bot-count-selector">
                <span className="bot-count-label">Jugadores en mesa:</span>
                <div className="bot-count-pills">
                  {[
                    { count: 1, label: '1 Bot (2P)' },
                    { count: 2, label: '2 Bots (3P)' },
                    { count: 3, label: '3 Bots (4P · Clásico)' }
                  ].map((opt) => (
                    <button
                      key={opt.count}
                      type="button"
                      className={`bot-count-pill ${botCount === opt.count ? 'active' : ''}`}
                      onClick={() => setBotCount(opt.count)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <button className="btn btn-emerald" style={{ width: '100%', justifyContent: 'center', marginTop: '12px' }} onClick={startMatch}>
                <Swords size={18} />
                Jugar Dominó vs Bots ({1 + botCount}P) · Apuesta 🪙 {selectedDiff.stake} · Premio 🪙 {scaledReward}
              </button>
            </div>

            {socket && (
              <div className="section-block">
                <OnlineRoomsPanel
                  socket={socket}
                  gameType="domino"
                  maxPlayersOptions={[2, 3, 4]}
                  defaultMaxPlayers={4}
                  onCreateOnlineRoom={handleCreateOnlineRoom}
                  onJoinOnlineRoom={handleJoinOnlineRoom}
                  roomInput={roomInput}
                  onChangeRoomInput={onChangeRoomInput}
                  allowTurnTimer={true}
                  allowSeries={true}
                  allowPoints100={true}
                />
              </div>
            )}
          </motion.div>
        </div>
      </div>
    );
  }

  const displaySeats = isOnline ? Object.values(onlineRoom.players || {}) : seats;
  const selfSeat = isOnline
    ? (onlineRoom.players?.[myId] || { id: myId, name: playerName, hand: [] })
    : (seats[0] || { id: 'player', name: playerName, hand: [] });
  const oppSeats = isOnline ? (onlineRoom.isSpectator ? displaySeats : displaySeats.filter(s => s.id !== myId)) : seats.slice(1);
  const displayBoneyardCount = isOnline ? (onlineRoom.boneyardCount ?? 0) : boneyard.length;
  const { leftEnd, rightEnd } = getChainEnds(activeChain);
  const humanHasMove = (selfSeat.hand || []).some(t => getPlayableDominoSides(t, activeChain).length > 0);
  const displayFinished = isOnline ? Boolean(onlineRoom.winner) : (phase === 'finished' && Boolean(finishInfo));
  const isWin = isOnline ? onlineRoom.winner === myId : finishInfo?.winnerId === 'player';
  const isDraw = isOnline ? onlineRoom.winner === 'empate' : finishInfo?.winnerId === 'empate';
  const myIdKey = isOnline ? myId : 'player';
  const totalsList = isOnline
    ? (onlineRoom.blockedTotals || displaySeats.map(p => ({ id: p.id, name: p.name, count: p.tileCount ?? p.hand?.length ?? 0, pips: sumDominoPips(p.hand || []) })))
    : (finishInfo?.totals || []);

  return (
    <div className="app-container" data-theme={theme} data-table={equippedTable}>
      {DominoRules}
      <div className="game-table">
        <header className="top-bar glass" style={{ borderRadius: 0 }}>
          <div className="top-bar-left">
            {isOnline ? (
              <button className="btn btn-danger-soft" style={{ padding: '7px 12px' }} onClick={onLeaveRoom}>
                <LogOut size={16} /> <span className="hide-xs">Salir</span>
              </button>
            ) : (
              <button
                className="btn btn-ghost"
                style={{ padding: '7px 12px' }}
                onClick={() => {
                  if (timerRef.current) clearTimeout(timerRef.current);
                  activeRef.current = false;
                  setPhase('lobby');
                }}
              >
                <ArrowLeft size={16} /> <span className="hide-xs">Salir</span>
              </button>
            )}
            {isOnline && (
              <button className="room-code-pill" onClick={copyOnlineCode}>
                <span>Sala: <strong>{onlineRoom.id}</strong></span>
                {copiedCode ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
              </button>
            )}
            <strong style={{ color: 'var(--gold)' }}>
              🁣 Dominó{isOnline ? ` Online · ${displaySeats.length}P` : ` • ${1 + botCount}P`}
            </strong>
            <div className="coin-counter-wrap">
              <div className="stat-pill coins-pill"><span>🪙</span><strong>{coins}</strong></div>
              <AnimatePresence>
                {coinFx && (
                  <motion.span
                    key={coinFx.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: -16 }}
                    exit={{ opacity: 0 }}
                    className={`coin-popup ${coinFx.kind === 'lose' ? 'coin-loss' : ''}`}
                  >
                    {coinFx.text} 🪙
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="top-bar-right">
            <span className="count-chip score-chip">Pozo: {displayBoneyardCount}</span>
            <button className="icon-btn" onClick={onOpenShop}><Palette size={17} color="#fbbf24" /></button>
            <button className="icon-btn" onClick={openDominoGuide}><BookOpen size={17} /></button>
            <button className="icon-btn" onClick={onToggleMute}>{muted ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>
            <button className="icon-btn" onClick={onToggleTheme}>{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
          </div>
        </header>

        {isOnline && <TableSocialBar socket={socket} room={onlineRoom} />}

        <div className="action-banner-slot">
          <div className="action-banner">
            {isOnline ? (onlineRoom.lastAction?.text || (isMyTurn ? 'Tu turno — Toca una ficha resaltada' : 'Esperando jugada...')) : statusText}
          </div>
        </div>

        <AnimatePresence>
          {displayFinished && (
            <motion.div className="modal-backdrop gameover-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <VictoryConfetti active={isWin} />
              <motion.div className="modal-card glass gameover-card" initial={{ scale: 0.9 }} animate={{ scale: 1 }}>
                <div className="gameover-badge"><Trophy size={40} color={isWin ? '#fbbf24' : '#94a3b8'} /></div>
                <h1 style={{ fontSize: '2.3rem', color: isWin ? '#10b981' : isDraw ? '#eab308' : '#ef4444' }}>
                  {isWin ? '¡DOMINÓ! GANASTE' : isDraw ? 'EMPATE' : 'DERROTA'}
                </h1>
                <p style={{ color: 'var(--text-muted)', marginBottom: '12px' }}>
                  {isOnline ? onlineRoom.winReason : finishInfo?.reason}
                </p>

                <div className="standings-list">
                  {totalsList.map((t, idx) => (
                    <div key={t.id} className={`standing-row ${t.id === myIdKey ? 'me' : ''}`}>
                      <span>#{idx + 1} {t.id === myIdKey ? '🙋 ' : '👤 '}{t.name}</span>
                      <strong>{t.count} fichas · {t.pips} pts</strong>
                    </div>
                  ))}
                </div>

                <div className="gameover-rewards" style={{ marginTop: '14px' }}>
                  <div className="reward-box">
                    <span className="reward-label">Monedas</span>
                    <strong style={{ color: isWin ? '#fbbf24' : isDraw ? '#eab308' : '#f87171' }}>
                      🪙 {isOnline
                        ? (isWin ? `+${onlineRoom.reward}` : isDraw ? `+${onlineRoom.stake}` : `-${onlineRoom.stake}`)
                        : (isWin ? `+${scaledReward}` : isDraw ? `+${selectedDiff.stake}` : `-${selectedDiff.stake}`)}
                    </strong>
                  </div>
                  <div className="reward-box">
                    <span className="reward-label">Experiencia</span>
                    <strong style={{ color: '#60a5fa' }}>
                      ✨ +{isOnline ? (isWin ? onlineRoom.xpWin : onlineRoom.xpLoss) : (isWin ? scaledXpWin : selectedDiff.xpLoss)} XP
                    </strong>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '18px' }}>
                  {isOnline ? (
                    <>
                      {!onlineRoom.isSpectator && (
                        <button className="btn btn-gold" onClick={() => socket.emit('startDominoRoom', { roomId: onlineRoom.id })}>
                          <RotateCcw size={16} /> Revancha
                        </button>
                      )}
                      <button className="btn btn-ghost" onClick={onLeaveRoom}>Salir de Sala</button>
                    </>
                  ) : (
                    <>
                      <button className="btn btn-gold" onClick={startMatch}><RotateCcw size={16} /> Jugar Otra</button>
                      <button className="btn btn-ghost" onClick={() => setPhase('lobby')}>Volver</button>
                    </>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* OPPONENTS ROW */}
        <section className="opponent-area">
          <div className={`opponents-grid opponents-count-${Math.min(3, Math.max(1, oppSeats.length))}`}>
            {oppSeats.map((opp, idx) => {
              const isTurn = isOnline ? (onlineRoom.currentTurn === opp.id && !onlineRoom.winner) : (turnIdx === idx + 1);
              const count = opp.tileCount ?? (opp.hand || []).length;
              return (
                <div key={opp.id} className={`opponent-card glass ${isTurn ? 'turn-active' : ''}`}>
                  <div className="opponent-card-top">
                    <div className="opponent-badge">
                      {opp.isBot ? <Bot size={15} color="#fbbf24" /> : <span className="opp-dot" />}
                      <strong>{opp.name}</strong>
                      <span className="count-chip score-chip">{count} fichas</span>
                    </div>
                    {isTurn && <span className="thinking-badge">En turno</span>}
                  </div>
                  <div className="domino-back-fan">
                    {Array.from({ length: count }, (_, i) => (
                      <span key={i} className="domino-back-tile" />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* DOMINO BOARD CHAIN */}
        <div className="melds-area glass" style={{ minHeight: '190px', justifyContent: 'center' }}>
          <div className="melds-header" style={{ width: '100%' }}>
            <span>Mesa de Dominó ({activeChain.length} / 28 fichas colocadas)</span>
            {activeChain.length > 0 && (
              <div style={{ display: 'flex', gap: '8px' }}>
                <span className="count-chip selected-chip">Extremo Izq: {leftEnd}</span>
                <span className="count-chip selected-chip">Extremo Der: {rightEnd}</span>
              </div>
            )}
          </div>

          <div className="domino-board">
            {activeChain.length === 0 ? (
              <div className="siete-placeholder">La mesa está limpia — coloca la primera ficha</div>
            ) : (
              <AnimatePresence>
                {activeChain.map((tile) => (
                  <DominoTileView
                    key={tile.id}
                    tile={tile}
                    horizontal={!tile.isDouble}
                    compact={true}
                    disabled={true}
                  />
                ))}
              </AnimatePresence>
            )}
          </div>

          {pendingTile && isMyTurn && (
            <div className="domino-side-picker">
              <span>Elige en qué punta colocar [{pendingTile.left}|{pendingTile.right}]:</span>
              <button className="btn btn-gold" onClick={() => playPlayerTileOnSide(pendingTile, 'left')}>
                <ArrowLeft size={16} /> Izquierda ({leftEnd})
              </button>
              <button className="btn btn-gold" onClick={() => playPlayerTileOnSide(pendingTile, 'right')}>
                Derecha ({rightEnd}) <ArrowRight size={16} />
              </button>
            </div>
          )}
        </div>

        {/* ACTION BAR WHEN STUCK */}
        {isMyTurn && !humanHasMove && (
          <div className="action-bar sticky-action-bar glass">
            {displayBoneyardCount > 0 ? (
              <button className="btn btn-gold pulse-btn" onClick={handleDrawFromBoneyard}>
                Robar del Pozo ({displayBoneyardCount} disponibles)
              </button>
            ) : (
              <button className="btn btn-amber pulse-btn" onClick={handleHumanPass}>
                <SkipForward size={16} /> Pasar Turno (Pozo vacío)
              </button>
            )}
          </div>
        )}

        {/* PLAYER HAND */}
        {isOnline && onlineRoom.isSpectator ? (
          <section className="player-area glass">
            <div className="player-area-header">
              <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--gold)' }}>👁️ Modo Espectador</h3>
              <span className="count-chip">Siguiendo la partida en vivo</span>
            </div>
          </section>
        ) : (
        <section className={`player-area glass ${isMyTurn ? 'my-turn-glow' : ''}`}>
          <div className="player-area-header">
            <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
              Tus Fichas ({selfSeat.name}) — {(selfSeat.hand || []).length} fichas ({sumDominoPips(selfSeat.hand || [])} pts)
            </h3>
          </div>
          <div className="domino-hand-row domino-hand-rack">
            {(selfSeat.hand || []).map((tile) => {
              const sides = getPlayableDominoSides(tile, activeChain);
              const canPlay = isMyTurn && sides.length > 0;
              return (
                <DominoTileView
                  key={tile.id}
                  tile={tile}
                  selected={pendingTile?.id === tile.id}
                  playable={canPlay}
                  disabled={!canPlay}
                  onClick={() => handleTileClick(tile)}
                />
              );
            })}
          </div>
        </section>
        )}
      </div>
    </div>
  );
};
