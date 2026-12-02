import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Check,
  Copy,
  LogOut,
  Moon,
  Palette,
  RotateCcw,
  Star,
  Sun,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { playSfx } from '../audio';
import { PlayingCard } from './PlayingCard';
import { OnlineRoomsPanel, OnlineWaitingRoom } from './OnlineRoomsPanel';
import { TableSocialBar } from './TableSocialBar';
import { VictoryConfetti, TableStamp } from './TableFx';
import { DIFFICULTIES, SUIT_META } from '../utils/gameHelpers';
import {
  chooseBriscaAIMoveMulti,
  createBriscaDeckForPlayers,
  findAvailableBriscaCantos,
  getBriscaPoints,
  resolveBriscaTrickMulti
} from '../utils/englishDeckGames';

const EXTRA_BOT_NAMES = ['Bot Sofía', 'Bot Mateo', 'Bot Luna'];

export const BriscaGame = ({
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
  equippedBack = 'classic',
  equippedTable = 'emerald',
  addToast
}) => {
  const [phase, setPhase] = useState('lobby'); // lobby | playing | finished (local only)
  const [botCount, setBotCount] = useState(1);
  const [deck, setDeck] = useState([]);
  const [trumpCard, setTrumpCard] = useState(null);
  const [trumpSuit, setTrumpSuit] = useState('oros');
  const [seats, setSeats] = useState([]);
  const [trickPlays, setTrickPlays] = useState([]);
  const [turnIdx, setTurnIdx] = useState(0);
  const [declaredCantos, setDeclaredCantos] = useState([]);
  const [statusText, setStatusText] = useState('Pulsa una carta para jugar baza');
  const [rulesOpen, setRulesOpen] = useState(false);
  const [coinFx, setCoinFx] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [stamp, setStamp] = useState(null);

  const timerRef = useRef(null);
  const stampTimerRef = useRef(null);
  const activeMatchRef = useRef(false);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (stampTimerRef.current) clearTimeout(stampTimerRef.current);
    };
  }, []);

  const triggerStamp = (text, tone = 'gold') => {
    const id = Date.now() + Math.random();
    setStamp({ id, text, tone });
    if (stampTimerRef.current) clearTimeout(stampTimerRef.current);
    stampTimerRef.current = setTimeout(() => setStamp(null), 1900);
  };

  const isOnline = Boolean(onlineRoom && onlineRoom.gameType === 'brisca');
  const selectedDiff = DIFFICULTIES.find(d => d.id === difficulty) || DIFFICULTIES[1];
  const scaledReward = Math.round(selectedDiff.reward * (1 + (botCount - 1) * 0.45));
  const scaledXpWin = Math.round(selectedDiff.xpWin * (1 + (botCount - 1) * 0.25));

  const showCoinFx = (text) => {
    const id = Date.now() + Math.random();
    setCoinFx({ id, text });
    setTimeout(() => setCoinFx((c) => (c?.id === id ? null : c)), 1600);
  };

  /* --- ONLINE ROOM HANDLERS --- */
  const handleCreateOnlineRoom = ({ maxPlayers = 4, isPublic = true, turnTimerSec = 0, seriesMode = 'single' } = {}) => {
    if (!socket) return;
    const roomId = 'BR-' + Math.random().toString(36).substring(2, 6).toUpperCase();
    socket.emit(
      'createPartyRoom',
      { gameType: 'brisca', roomId, playerName, maxPlayers, isPublic, difficulty, turnTimerSec, seriesMode, playerToken },
      (res) => {
        if (res?.success) {
          localStorage.setItem('conquian_active_room', JSON.stringify({ roomId, isBotMatch: false }));
          setRoom?.(res.room);
          addToast?.(`Sala de Brisca ${roomId} (${maxPlayers}P) creada.`, 'success');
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
  const finishMatch = (finalSeats) => {
    activeMatchRef.current = false;
    setPhase('finished');

    const sorted = [...finalSeats].sort((a, b) => b.points - a.points);
    const maxPts = sorted[0]?.points ?? 0;
    const winners = sorted.filter(s => s.points === maxPts);
    const playerWonUnique = winners.length === 1 && winners[0].id === 'player';
    const playerTiedTop = winners.length > 1 && winners.some(w => w.id === 'player');

    if (playerWonUnique) {
      onChangeCoins((prev) => prev + scaledReward);
      showCoinFx(`+${scaledReward}`);
      playSfx('win');
      onRecordGameResult({ won: true, draw: false, xpGain: scaledXpWin });
    } else if (playerTiedTop) {
      onChangeCoins((prev) => prev + selectedDiff.stake);
      showCoinFx(`+${selectedDiff.stake}`);
      playSfx('coin');
      onRecordGameResult({ won: false, draw: true, xpGain: selectedDiff.xpLoss });
    } else {
      playSfx('lose');
      onRecordGameResult({ won: false, draw: false, xpGain: selectedDiff.xpLoss });
    }
  };

  const stepNextActor = ({ nextSeats, nextPlays, currDeck, currTrump, currTrumpSuit, nextActorIdx }) => {
    if (!activeMatchRef.current) return;
    const effectiveTrumpSuit = currTrumpSuit || currTrump?.suit || trumpSuit || 'oros';

    if (nextPlays.length >= nextSeats.length) {
      concludeTrick({
        currSeats: nextSeats,
        completedPlays: nextPlays,
        currDeck,
        currTrump,
        currTrumpSuit: effectiveTrumpSuit
      });
      return;
    }

    const nextSeat = nextSeats[nextActorIdx];
    setTurnIdx(nextActorIdx);

    if (!nextSeat.isBot) {
      setStatusText(
        nextPlays.length > 0
          ? `Tu turno — Responde a la baza (${nextPlays.length}/${nextSeats.length})`
          : 'Tu turno — Abre la siguiente baza'
      );
      playSfx('turn');
      return;
    }

    setStatusText(`${nextSeat.name} está eligiendo carta...`);
    timerRef.current = setTimeout(() => {
      if (!activeMatchRef.current) return;
      const aiCard = chooseBriscaAIMoveMulti(nextSeat.hand, nextPlays, effectiveTrumpSuit, selectedDiff.id);
      const updatedSeats = nextSeats.map((s, idx) =>
        idx === nextActorIdx ? { ...s, hand: s.hand.filter(c => c.id !== aiCard.id) } : s
      );
      const updatedPlays = [...nextPlays, { actorId: nextSeat.id, card: aiCard }];

      setSeats(updatedSeats);
      setTrickPlays(updatedPlays);
      playSfx('play');
      setStatusText(`${nextSeat.name} jugó ${aiCard.value} de ${SUIT_META[aiCard.suit].label}`);

      stepNextActor({
        nextSeats: updatedSeats,
        nextPlays: updatedPlays,
        currDeck,
        currTrump,
        currTrumpSuit: effectiveTrumpSuit,
        nextActorIdx: (nextActorIdx + 1) % updatedSeats.length
      });
    }, 620);
  };

  const concludeTrick = ({ currSeats, completedPlays, currDeck, currTrump, currTrumpSuit }) => {
    setTurnIdx(-1);
    const effectiveTrumpSuit = currTrumpSuit || currTrump?.suit || trumpSuit || 'oros';
    const resolved = resolveBriscaTrickMulti(completedPlays, effectiveTrumpSuit);
    const winnerIdx = currSeats.findIndex(s => s.id === resolved.winnerId);
    const winnerSeat = currSeats[winnerIdx];

    const scoredSeats = currSeats.map((s, idx) =>
      idx === winnerIdx ? { ...s, points: s.points + resolved.points } : s
    );
    setSeats(scoredSeats);
    if (resolved.points >= 10) {
      triggerStamp(
        winnerSeat?.id === 'player' ? `🏆 ¡Baza (+${resolved.points} pts)!` : `⚔️ ${winnerSeat?.name || 'Rival'} (+${resolved.points} pts)`,
        winnerSeat?.id === 'player' ? 'emerald' : 'gold'
      );
    }
    setStatusText(
      winnerSeat?.id === 'player'
        ? `¡Ganaste la baza! (+${resolved.points} pts)`
        : `${winnerSeat?.name || 'Bot'} se lleva la baza (+${resolved.points} pts)`
    );

    timerRef.current = setTimeout(() => {
      if (!activeMatchRef.current) return;
      const d = [...currDeck];
      let tCard = currTrump;
      const nextSeats = scoredSeats.map(s => ({ ...s, hand: [...s.hand] }));
      const drawOne = () => {
        if (d.length > 0) return d.shift();
        if (tCard) {
          const last = tCard;
          tCard = null;
          return last;
        }
        return null;
      };
      for (let offset = 0; offset < nextSeats.length; offset++) {
        const seatIdx = (winnerIdx + offset) % nextSeats.length;
        const drawn = drawOne();
        if (drawn) nextSeats[seatIdx].hand.push(drawn);
      }

      setDeck(d);
      setTrumpCard(tCard);
      setSeats(nextSeats);
      setTrickPlays([]);

      if (nextSeats.every(s => s.hand.length === 0)) {
        finishMatch(nextSeats);
        return;
      }
      stepNextActor({
        nextSeats,
        nextPlays: [],
        currDeck: d,
        currTrump: tCard,
        currTrumpSuit: effectiveTrumpSuit,
        nextActorIdx: winnerIdx
      });
    }, 950);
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
      showCoinFx(`-${selectedDiff.stake}`);
    }

    const totalPlayers = 1 + botCount;
    const fresh = createBriscaDeckForPlayers(totalPlayers);
    const newSeats = [{ id: 'player', name: playerName, isBot: false, hand: fresh.splice(0, 3), points: 0 }];
    for (let i = 0; i < botCount; i++) {
      newSeats.push({
        id: `bot_${i + 1}`,
        name: i === 0 ? selectedDiff.botName : EXTRA_BOT_NAMES[i - 1],
        isBot: true,
        hand: fresh.splice(0, 3),
        points: 0
      });
    }
    const muestra = fresh.pop();

    activeMatchRef.current = true;
    setDeck(fresh);
    setTrumpCard(muestra);
    setTrumpSuit(muestra.suit);
    setDeclaredCantos([]);
    setSeats(newSeats);
    setTrickPlays([]);
    setTurnIdx(0);
    setStatusText(`Triunfo: ${SUIT_META[muestra.suit].label} — Juega tu primera carta`);
    setPhase('playing');
    playSfx('deal');
  };

  const handlePlayCard = (card) => {
    if (isOnline) {
      if (onlineRoom.phase !== 'playing' || onlineRoom.currentTurn !== myId || onlineRoom.winner) return;
      socket.emit('playBriscaCard', { roomId: onlineRoom.id, cardId: card.id }, (res) => {
        if (res?.success) playSfx('play');
        else if (res?.error) {
          playSfx('error');
          addToast?.(res.error, 'warning');
        }
      });
      return;
    }

    if (phase !== 'playing' || turnIdx !== 0) return;
    playSfx('play');
    const updatedSeats = seats.map((s, idx) =>
      idx === 0 ? { ...s, hand: s.hand.filter(c => c.id !== card.id) } : s
    );
    const updatedPlays = [...trickPlays, { actorId: 'player', card }];
    setSeats(updatedSeats);
    setTrickPlays(updatedPlays);

    stepNextActor({
      nextSeats: updatedSeats,
      nextPlays: updatedPlays,
      currDeck: deck,
      currTrump: trumpCard,
      currTrumpSuit: trumpSuit,
      nextActorIdx: 1 % updatedSeats.length
    });
  };

  const openBriscaGuide = () => {
    if (onOpenGuide) onOpenGuide('brisca');
    else setRulesOpen(true);
  };

  const BriscaRules = (
    <AnimatePresence>
      {rulesOpen && (
        <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setRulesOpen(false)}>
          <motion.div className="modal-card glass rules-modal" initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} onClick={(e) => e.stopPropagation()}>
            <div className="rules-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <BookOpen size={22} color="#fbbf24" />
                <h2 style={{ margin: 0 }}>Cómo Jugar Brisca</h2>
              </div>
              <button className="ghost-icon-btn" onClick={() => setRulesOpen(false)}><X size={20} /></button>
            </div>
            <div className="rules-grid">
              <div className="rule-card">
                <h4>1. Puntos de las Cartas (120 en total)</h4>
                <p><strong>As (1) = 11 pts</strong>, <strong>Tres (3) = 10 pts</strong>, <strong>Rey (12) = 4 pts</strong>, <strong>Caballo (11) = 3 pts</strong>, <strong>Sota (10) = 2 pts</strong>.</p>
              </div>
              <div className="rule-card">
                <h4>2. El Triunfo y Salas Online</h4>
                <p>El palo de la <strong>Muestra</strong> vence a cualquier otro palo. Juega contra bots o en <strong>Salas Online (2–4 jugadores)</strong>.</p>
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
          onStartMatch={() => socket.emit('startBriscaRoom', { roomId: onlineRoom.id }, (res) => {
            if (!res?.success && res?.error) addToast?.(res.error, 'warning');
          })}
          onLeaveRoom={onLeaveRoom}
          title="⚔️ Sala Online de Brisca"
        />
      </div>
    );
  }

  if (!isOnline && phase === 'lobby') {
    return (
      <div className="app-container casino-hub-shell" data-theme={theme} data-table={equippedTable}>
        {BriscaRules}
        <div className="lobby lobby-scrollable">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="lobby-dashboard glass">
            <div className="lobby-header">
              <div style={{ textAlign: 'left' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <button className="btn btn-ghost" style={{ padding: '6px 12px' }} onClick={onBackToHub}>
                    <ArrowLeft size={16} /> Juegos
                  </button>
                  <h1 className="lobby-title" style={{ margin: 0, fontSize: '2rem' }}>⚔️ Brisca</h1>
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '6px' }}>
                  Clásico español de bazas y palo de triunfo (Salas Online y Bots 2–4P)
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div className="stat-pill coins-pill"><span>🪙</span><strong>{coins}</strong></div>
                <button className="icon-btn" onClick={onOpenShop}><Palette size={18} color="#fbbf24" /></button>
                <button className="icon-btn" onClick={openBriscaGuide} title="Guía y Reglas"><BookOpen size={18} /></button>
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
                    { count: 3, label: '3 Bots (4P)' }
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
                Jugar Brisca vs Bots ({1 + botCount}P) · Apuesta 🪙 {selectedDiff.stake} · Premio 🪙 {scaledReward}
              </button>
            </div>

            {socket && (
              <div className="section-block">
                <OnlineRoomsPanel
                  socket={socket}
                  gameType="brisca"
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

  // Unified Table Data (Online OR Local)
  const isSpectator = Boolean(isOnline && onlineRoom.isSpectator);
  const displaySeats = isOnline ? Object.values(onlineRoom.players || {}) : seats;
  const selfSeat = isOnline
    ? (isSpectator ? { id: null, name: 'Espectador', hand: [], points: 0 } : (onlineRoom.players?.[myId] || { id: myId, name: playerName, hand: [], points: 0 }))
    : (seats[0] || { id: 'player', name: playerName, hand: [], points: 0 });
  const oppSeats = isOnline
    ? (isSpectator ? displaySeats : displaySeats.filter(s => s.id !== myId))
    : seats.slice(1);
  const displayDeckCount = isOnline ? (onlineRoom.deckCount ?? 0) : deck.length;
  const displayTrumpCard = isOnline ? onlineRoom.trumpCard : trumpCard;
  const displayTrumpSuit = isOnline ? (onlineRoom.trumpSuit || 'oros') : trumpSuit;
  const displayTrumpMeta = SUIT_META[displayTrumpSuit] || SUIT_META.oros;
  const displayTrickPlays = isOnline ? (onlineRoom.trickPlays || []) : trickPlays;
  const isMyTurn = isOnline
    ? (!isSpectator && onlineRoom.phase === 'playing' && !onlineRoom.winner && onlineRoom.currentTurn === myId)
    : (phase === 'playing' && turnIdx === 0);
  const availableCantos = isOnline
    ? (isMyTurn ? (onlineRoom.availableCantos || []) : [])
    : (isMyTurn ? findAvailableBriscaCantos(selfSeat.hand || [], trumpSuit, declaredCantos) : []);

  const handleCanto = (canto) => {
    if (!canto || !isMyTurn) return;
    if (isOnline) {
      socket.emit('declareBriscaCanto', { roomId: onlineRoom.id, suit: canto.suit }, (res) => {
        if (res?.success) {
          playSfx('conquian');
          triggerStamp(`🎶 ¡${canto.points === 40 ? 'Las 40' : 'Las 20'}! (+${canto.points} pts)`, 'gold');
        } else if (res?.error) {
          playSfx('error');
          addToast?.(res.error, 'warning');
        }
      });
      return;
    }
    setDeclaredCantos((prev) => [...prev, canto.suit]);
    setSeats((prev) => prev.map((s) => (s.id === 'player' ? { ...s, points: (s.points || 0) + canto.points } : s)));
    playSfx('conquian');
    triggerStamp(`🎶 ¡${canto.points === 40 ? 'Las 40' : 'Las 20'}! (+${canto.points} pts)`, 'gold');
    setStatusText(`¡Cantaste ${canto.label} (+${canto.points} pts)!`);
  };
  const displayFinished = isOnline ? Boolean(onlineRoom.winner) : phase === 'finished';
  const displayStatus = isOnline ? (onlineRoom.lastAction?.text || `Triunfo: ${displayTrumpMeta.label}`) : statusText;

  const sortedStandings = [...displaySeats].sort((a, b) => (b.points || 0) - (a.points || 0));
  const topPts = sortedStandings[0]?.points ?? 0;
  const topWinners = sortedStandings.filter(s => (s.points || 0) === topPts);
  const myIdKey = isOnline ? myId : 'player';
  const isWin = isOnline
    ? onlineRoom.winner === myId
    : (topWinners.length === 1 && topWinners[0]?.id === 'player');
  const isDraw = isOnline
    ? onlineRoom.winner === 'empate'
    : (topWinners.length > 1 && topWinners.some(s => s.id === 'player'));

  return (
    <div className="app-container" data-theme={theme} data-table={equippedTable}>
      {BriscaRules}
      <VictoryConfetti active={displayFinished && isWin} />
      <TableStamp stamp={stamp} />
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
                  activeMatchRef.current = false;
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
              ⚔️ Brisca{isOnline ? ` Online · ${displaySeats.length}P` : ` • ${selectedDiff.label}`}
            </strong>
            <div className="coin-counter-wrap">
              <div className="stat-pill coins-pill"><span>🪙</span><strong>{coins}</strong></div>
              <AnimatePresence>
                {coinFx && (
                  <motion.span key={coinFx.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: -16 }} exit={{ opacity: 0 }} className="coin-popup">
                    {coinFx.text} 🪙
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="top-bar-right">
            <span className="count-chip score-chip">Triunfo: {displayTrumpMeta.label}</span>
            <button className="icon-btn" onClick={onOpenShop}><Palette size={17} color="#fbbf24" /></button>
            <button className="icon-btn" onClick={openBriscaGuide}><BookOpen size={17} /></button>
            <button className="icon-btn" onClick={onToggleMute}>{muted ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>
            <button className="icon-btn" onClick={onToggleTheme}>{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
          </div>
        </header>

        {isOnline && <TableSocialBar socket={socket} room={onlineRoom} />}

        <div className="action-banner-slot">
          <div className="action-banner">{displayStatus}</div>
        </div>

        {/* GAME OVER MODAL */}
        <AnimatePresence>
          {displayFinished && (
            <motion.div className="modal-backdrop gameover-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <VictoryConfetti active={isWin} />
              <motion.div className="modal-card glass gameover-card" initial={{ scale: 0.9 }} animate={{ scale: 1 }}>
                <div className="gameover-badge"><Trophy size={40} color={isWin ? '#fbbf24' : '#94a3b8'} /></div>
                <h1 style={{ fontSize: '2.4rem', color: isWin ? '#10b981' : isDraw ? '#eab308' : '#ef4444' }}>
                  {isWin ? '¡VICTORIA!' : isDraw ? 'EMPATE' : 'DERROTA'}
                </h1>

                <div className="standings-list">
                  {sortedStandings.map((s, idx) => (
                    <div key={s.id} className={`standing-row ${s.id === myIdKey ? 'me' : ''}`}>
                      <span>#{idx + 1} {s.id === myIdKey ? '🙋 ' : s.isBot ? '🤖 ' : '👤 '}{s.name}</span>
                      <strong>{s.points || 0} pts</strong>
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
                <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '20px' }}>
                  {isOnline ? (
                    <>
                      <button
                        className="btn btn-gold"
                        onClick={() => socket.emit('startBriscaRoom', { roomId: onlineRoom.id }, (res) => {
                          if (res && !res.success && res.error) addToast?.(res.error, 'warning');
                        })}
                      >
                        <RotateCcw size={16} /> Revancha
                      </button>
                      <button className="btn btn-ghost" onClick={onLeaveRoom}>Salir de Sala</button>
                    </>
                  ) : (
                    <>
                      <button className="btn btn-gold" onClick={startMatch}><RotateCcw size={16} /> Jugar de Nuevo</button>
                      <button className="btn btn-ghost" onClick={() => setPhase('lobby')}>Volver</button>
                    </>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* OPPONENTS */}
        <section className="opponent-area">
          <div className={`opponents-grid opponents-count-${Math.min(3, Math.max(1, oppSeats.length))}`}>
            {oppSeats.map((opp, idx) => {
              const isTurn = isOnline
                ? (onlineRoom.currentTurn === opp.id && !onlineRoom.winner)
                : (turnIdx === idx + 1);
              return (
                <div key={opp.id} className={`opponent-card glass ${isTurn ? 'turn-active' : ''}`}>
                  <div className="opponent-card-top">
                    <div className="opponent-badge">
                      {opp.isBot ? <Bot size={16} color="#fbbf24" /> : <span className="opp-dot" />}
                      <strong>{opp.name}</strong>
                      <span className="count-chip score-chip">{opp.points || 0} pts</span>
                    </div>
                  </div>
                  <div className="opponent-fan">
                    {(opp.hand || []).map((c, i) => (
                      <PlayingCard
                        key={c.id || i}
                        card={c}
                        faceDown={!displayFinished}
                        cardBack={equippedBack}
                        compact={oppSeats.length === 1}
                        mini={oppSeats.length > 1}
                        style={{ marginLeft: i === 0 ? 0 : '-24px' }}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* CENTER TRICK & TRUMP */}
        <main className="table-middle">
          <div className="deck-discard-panel glass">
            <div className="pile-column">
              <div className="pile-slot">
                {displayDeckCount > 0 ? (
                  <PlayingCard card={{ id: 'brisca-deck', hidden: true }} faceDown={true} cardBack={equippedBack} />
                ) : (
                  <span className="empty-pile-label">Mazo vacío</span>
                )}
              </div>
              <span className="pile-caption">Mazo ({displayDeckCount})</span>
            </div>
            <div className="pile-column">
              <div className={`pile-slot ${displayTrumpCard ? 'pile-ready' : ''}`}>
                {displayTrumpCard ? (
                  <PlayingCard card={displayTrumpCard} rotation={10} highlighted={true} />
                ) : (
                  <span className="empty-pile-label">Triunfo: {displayTrumpMeta.label}</span>
                )}
              </div>
              <span className="pile-caption">Muestra ({displayTrumpMeta.label})</span>
            </div>
          </div>

          <div className="melds-area glass" style={{ justifyContent: 'center', alignItems: 'center' }}>
            <div className="melds-header" style={{ width: '100%' }}>
              <span>Baza en Curso ({displayTrickPlays.length}/{displaySeats.length})</span>
              <span className="count-chip selected-chip">Tus puntos: {selfSeat.points || 0} / 120</span>
            </div>
            <div className="siete-cards-row" style={{ minHeight: '150px' }}>
              {displayTrickPlays.length === 0 ? (
                <div className="siete-placeholder">Juega una carta de tu mano para iniciar la baza</div>
              ) : (
                <AnimatePresence>
                  {displayTrickPlays.map((play, idx) => {
                    const actor = displaySeats.find(s => s.id === play.actorId);
                    return (
                      <motion.div
                        key={play.card.id}
                        initial={{ opacity: 0, scale: 0.78, y: 18 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.75 }}
                        transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                        className="escoba-card-wrap"
                      >
                        <PlayingCard card={play.card} compact={displaySeats.length > 2} dealIndex={idx} />
                        <span className="escoba-val-pill">{actor?.id === myIdKey ? 'Tú' : actor?.name}</span>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              )}
            </div>
          </div>
        </main>

        {/* PLAYER HAND */}
        {isSpectator ? (
          <section className="player-area glass" style={{ textAlign: 'center', padding: '14px' }}>
            <strong style={{ color: '#fbbf24' }}>👁️ Viendo Brisca en vivo (Modo Espectador)</strong>
          </section>
        ) : (
          <section className={`player-area glass ${isMyTurn ? 'my-turn-glow' : ''}`}>
            <div className="player-area-header">
              <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
                Tu Mano ({selfSeat.name}) — {isMyTurn ? 'Tu turno' : 'Esperando baza'}
              </h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {availableCantos.map((canto) => (
                  <button
                    key={canto.suit}
                    type="button"
                    className="btn btn-gold pulse-btn canto-btn"
                    onClick={() => handleCanto(canto)}
                  >
                    🎶 Cantar {canto.label} (+{canto.points})
                  </button>
                ))}
                <span className="count-chip score-chip">{selfSeat.points || 0} pts</span>
              </div>
            </div>
            <div className="hand-container">
              {(selfSeat.hand || []).map((card, i) => {
                const pts = getBriscaPoints(card);
                return (
                  <div key={card.id} className="escoba-card-wrap" style={{ marginLeft: i === 0 ? 0 : '-10px' }}>
                    <PlayingCard
                      card={card}
                      dealIndex={i}
                      disabled={!isMyTurn}
                      onClick={() => handlePlayCard(card)}
                    />
                    {pts > 0 && <span className="escoba-val-pill">+{pts} pts</span>}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
