import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  Bot,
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
import { DIFFICULTIES, SUIT_META } from '../utils/gameHelpers';
import {
  chooseBriscaAIMoveMulti,
  createBriscaDeckForPlayers,
  getBriscaPoints,
  resolveBriscaTrickMulti
} from '../utils/englishDeckGames';

const EXTRA_BOT_NAMES = ['Bot Sofía', 'Bot Mateo', 'Bot Luna'];

export const BriscaGame = ({
  playerName,
  theme,
  onToggleTheme,
  muted,
  onToggleMute,
  coins,
  onChangeCoins,
  onRecordGameResult,
  difficulty,
  onSelectDifficulty,
  onOpenShop,
  onBackToHub,
  equippedBack = 'classic',
  equippedTable = 'emerald',
  addToast
}) => {
  const [phase, setPhase] = useState('lobby'); // lobby | playing | finished
  const [botCount, setBotCount] = useState(1);
  const [deck, setDeck] = useState([]);
  const [trumpCard, setTrumpCard] = useState(null);
  const [seats, setSeats] = useState([]);
  const [trickPlays, setTrickPlays] = useState([]); // [{ actorId, card }]
  const [turnIdx, setTurnIdx] = useState(0);
  const [statusText, setStatusText] = useState('Pulsa una carta para jugar baza');
  const [rulesOpen, setRulesOpen] = useState(false);
  const [coinFx, setCoinFx] = useState(null);

  const timerRef = useRef(null);
  const activeMatchRef = useRef(false);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const selectedDiff = DIFFICULTIES.find(d => d.id === difficulty) || DIFFICULTIES[1];
  const scaledReward = Math.round(selectedDiff.reward * (1 + (botCount - 1) * 0.45));
  const scaledXpWin = Math.round(selectedDiff.xpWin * (1 + (botCount - 1) * 0.25));
  const trumpSuit = trumpCard?.suit || 'oros';
  const trumpMeta = SUIT_META[trumpSuit] || SUIT_META.oros;

  const showCoinFx = (text) => {
    const id = Date.now() + Math.random();
    setCoinFx({ id, text });
    setTimeout(() => setCoinFx((c) => (c?.id === id ? null : c)), 1600);
  };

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

  const stepNextActor = ({ nextSeats, nextPlays, currDeck, currTrump, nextActorIdx }) => {
    if (!activeMatchRef.current) return;

    if (nextPlays.length >= nextSeats.length) {
      concludeTrick({
        currSeats: nextSeats,
        completedPlays: nextPlays,
        currDeck,
        currTrump
      });
      return;
    }

    const nextSeat = nextSeats[nextActorIdx];
    setTurnIdx(nextActorIdx);

    if (!nextSeat.isBot) {
      const leadInfo = nextPlays.length > 0
        ? `Tu turno — Responde a la baza (${nextPlays.length}/${nextSeats.length})`
        : 'Tu turno — Abre la siguiente baza';
      setStatusText(leadInfo);
      playSfx('turn');
      return;
    }

    setStatusText(`${nextSeat.name} está eligiendo carta...`);
    timerRef.current = setTimeout(() => {
      if (!activeMatchRef.current) return;
      const aiCard = chooseBriscaAIMoveMulti(nextSeat.hand, nextPlays, currTrump.suit, selectedDiff.id);
      const updatedSeats = nextSeats.map((s, idx) =>
        idx === nextActorIdx ? { ...s, hand: s.hand.filter(c => c.id !== aiCard.id) } : s
      );
      const updatedPlays = [...nextPlays, { actorId: nextSeat.id, card: aiCard }];

      setSeats(updatedSeats);
      setTrickPlays(updatedPlays);
      playSfx('play');
      setStatusText(`${nextSeat.name} jugó ${aiCard.value} de ${SUIT_META[aiCard.suit].label}`);

      const followingIdx = (nextActorIdx + 1) % updatedSeats.length;
      stepNextActor({
        nextSeats: updatedSeats,
        nextPlays: updatedPlays,
        currDeck,
        currTrump,
        nextActorIdx: followingIdx
      });
    }, 620);
  };

  const concludeTrick = ({ currSeats, completedPlays, currDeck, currTrump }) => {
    setTurnIdx(-1);
    const resolved = resolveBriscaTrickMulti(completedPlays, currTrump.suit);
    const winnerIdx = currSeats.findIndex(s => s.id === resolved.winnerId);
    const winnerSeat = currSeats[winnerIdx];

    const scoredSeats = currSeats.map((s, idx) =>
      idx === winnerIdx ? { ...s, points: s.points + resolved.points } : s
    );
    setSeats(scoredSeats);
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

      // Clockwise draw starting from trick winner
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
    const newSeats = [
      { id: 'player', name: playerName, isBot: false, hand: fresh.splice(0, 3), points: 0 }
    ];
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
    setSeats(newSeats);
    setTrickPlays([]);
    setTurnIdx(0);
    setStatusText(`Triunfo: ${SUIT_META[muestra.suit].label} — Juega tu primera carta`);
    setPhase('playing');
    playSfx('deal');
  };

  const handlePlayPlayerCard = (card) => {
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
      nextActorIdx: 1 % updatedSeats.length
    });
  };

  const BriscaRules = (
    <AnimatePresence>
      {rulesOpen && (
        <motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setRulesOpen(false)}
        >
          <motion.div
            className="modal-card glass rules-modal"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.92 }}
            onClick={(e) => e.stopPropagation()}
          >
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
                <p><strong>As (1) = 11 pts</strong>, <strong>Tres (3) = 10 pts</strong>, <strong>Rey (12) = 4 pts</strong>, <strong>Caballo (11) = 3 pts</strong>, <strong>Sota (10) = 2 pts</strong>. El resto vale 0.</p>
              </div>
              <div className="rule-card">
                <h4>2. El Triunfo y Mesas Multi-Bot</h4>
                <p>El palo de la <strong>Muestra</strong> vence a cualquier otro palo. Juega mano a mano o contra <strong>2 o 3 Bots</strong> para multiplicar tu premio.</p>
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

  if (phase === 'lobby') {
    return (
      <div className="app-container" data-theme={theme} data-table={equippedTable}>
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
                  Clásico español de bazas y palo de triunfo (2 a 4 jugadores)
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div className="stat-pill coins-pill"><span>🪙</span><strong>{coins}</strong></div>
                <button className="icon-btn" onClick={onOpenShop}><Palette size={18} color="#fbbf24" /></button>
                <button className="icon-btn" onClick={() => setRulesOpen(true)}><BookOpen size={18} /></button>
                <button className="icon-btn" onClick={onToggleMute}>{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
                <button className="icon-btn" onClick={onToggleTheme}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
              </div>
            </div>

            <div className="section-block">
              <div className="section-label"><Bot size={15} /> Elige Nivel y Mesa</div>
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
                Jugar Brisca ({1 + botCount}P) · Apuesta 🪙 {selectedDiff.stake} · Premio 🪙 {scaledReward}
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  const playerSeat = seats[0] || { id: 'player', name: playerName, hand: [], points: 0 };
  const botSeats = seats.slice(1);
  const sortedStandings = [...seats].sort((a, b) => b.points - a.points);
  const topPts = sortedStandings[0]?.points ?? 0;
  const topWinners = sortedStandings.filter(s => s.points === topPts);
  const isWin = topWinners.length === 1 && topWinners[0].id === 'player';
  const isDraw = topWinners.length > 1 && topWinners.some(s => s.id === 'player');

  return (
    <div className="app-container" data-theme={theme} data-table={equippedTable}>
      {BriscaRules}
      <div className="game-table">
        <header className="top-bar glass" style={{ borderRadius: 0 }}>
          <div className="top-bar-left">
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
            <strong style={{ color: 'var(--gold)' }}>
              ⚔️ Brisca • {selectedDiff.label}{botCount > 1 ? ` · ${1 + botCount}P` : ''}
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
            <span className="count-chip score-chip">Triunfo: {trumpMeta.label}</span>
            <button className="icon-btn" onClick={onOpenShop}><Palette size={17} color="#fbbf24" /></button>
            <button className="icon-btn" onClick={() => setRulesOpen(true)}><BookOpen size={17} /></button>
            <button className="icon-btn" onClick={onToggleMute}>{muted ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>
            <button className="icon-btn" onClick={onToggleTheme}>{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
          </div>
        </header>

        <div className="action-banner-slot">
          <div className="action-banner">{statusText}</div>
        </div>

        {/* GAME OVER MODAL */}
        <AnimatePresence>
          {phase === 'finished' && (
            <motion.div className="modal-backdrop gameover-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.div className="modal-card glass gameover-card" initial={{ scale: 0.9 }} animate={{ scale: 1 }}>
                <div className="gameover-badge"><Trophy size={40} color={isWin ? '#fbbf24' : '#94a3b8'} /></div>
                <h1 style={{ fontSize: '2.4rem', color: isWin ? '#10b981' : isDraw ? '#eab308' : '#ef4444' }}>
                  {isWin ? '¡VICTORIA!' : isDraw ? 'EMPATE' : 'DERROTA'}
                </h1>

                <div className="standings-list">
                  {sortedStandings.map((s, idx) => (
                    <div key={s.id} className={`standing-row ${s.id === 'player' ? 'me' : ''}`}>
                      <span>#{idx + 1} {s.id === 'player' ? '🙋 ' : '🤖 '}{s.name}</span>
                      <strong>{s.points} pts</strong>
                    </div>
                  ))}
                </div>

                <div className="gameover-rewards" style={{ marginTop: '14px' }}>
                  <div className="reward-box">
                    <span className="reward-label">Monedas</span>
                    <strong style={{ color: isWin ? '#fbbf24' : isDraw ? '#eab308' : '#f87171' }}>
                      🪙 {isWin ? `+${scaledReward}` : isDraw ? `+${selectedDiff.stake}` : `-${selectedDiff.stake}`}
                    </strong>
                  </div>
                  <div className="reward-box">
                    <span className="reward-label">Experiencia</span>
                    <strong style={{ color: '#60a5fa' }}>✨ +{isWin ? scaledXpWin : selectedDiff.xpLoss} XP</strong>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '20px' }}>
                  <button className="btn btn-gold" onClick={startMatch}><RotateCcw size={16} /> Jugar de Nuevo</button>
                  <button className="btn btn-ghost" onClick={() => setPhase('lobby')}>Volver</button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* AI OPPONENTS */}
        <section className="opponent-area">
          <div className={`opponents-grid opponents-count-${botSeats.length}`}>
            {botSeats.map((bot, bIdx) => {
              const isTurn = turnIdx === bIdx + 1;
              return (
                <div key={bot.id} className={`opponent-card glass ${isTurn ? 'turn-active' : ''}`}>
                  <div className="opponent-card-top">
                    <div className="opponent-badge">
                      <Bot size={16} color="#fbbf24" />
                      <strong>{bot.name}</strong>
                      <span className="count-chip score-chip">{bot.points} pts</span>
                    </div>
                  </div>
                  <div className="opponent-fan">
                    {bot.hand.map((c, i) => (
                      <PlayingCard
                        key={c.id}
                        card={c}
                        faceDown={true}
                        cardBack={equippedBack}
                        compact={botSeats.length === 1}
                        mini={botSeats.length > 1}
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
                {deck.length > 0 ? (
                  <PlayingCard card={{ id: 'brisca-deck', hidden: true }} faceDown={true} cardBack={equippedBack} />
                ) : (
                  <span className="empty-pile-label">Mazo vacío</span>
                )}
              </div>
              <span className="pile-caption">Mazo ({deck.length})</span>
            </div>
            <div className="pile-column">
              <div className="pile-slot">
                {trumpCard ? (
                  <PlayingCard card={trumpCard} rotation={10} />
                ) : (
                  <span className="empty-pile-label">Triunfo: {trumpMeta.label}</span>
                )}
              </div>
              <span className="pile-caption">Muestra ({trumpMeta.label})</span>
            </div>
          </div>

          <div className="melds-area glass" style={{ justifyContent: 'center', alignItems: 'center' }}>
            <div className="melds-header" style={{ width: '100%' }}>
              <span>Baza en Curso ({trickPlays.length}/{seats.length})</span>
              <span className="count-chip selected-chip">Tus puntos: {playerSeat.points} / 120</span>
            </div>
            <div className="siete-cards-row" style={{ minHeight: '150px' }}>
              {trickPlays.length === 0 ? (
                <div className="siete-placeholder">Juega una carta de tu mano para iniciar la baza</div>
              ) : (
                trickPlays.map((play) => {
                  const actor = seats.find(s => s.id === play.actorId);
                  return (
                    <div key={play.card.id} className="escoba-card-wrap">
                      <PlayingCard card={play.card} compact={seats.length > 2} />
                      <span className="escoba-val-pill">{actor?.id === 'player' ? 'Tú' : actor?.name}</span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </main>

        {/* PLAYER HAND */}
        <section className={`player-area glass ${turnIdx === 0 ? 'my-turn-glow' : ''}`}>
          <div className="player-area-header">
            <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
              Tu Mano ({playerName}) — {turnIdx === 0 ? 'Tu turno' : 'Esperando baza'}
            </h3>
            <span className="count-chip score-chip">{playerSeat.points} pts</span>
          </div>
          <div className="hand-container">
            {playerSeat.hand.map((card, i) => {
              const pts = getBriscaPoints(card);
              return (
                <div key={card.id} className="escoba-card-wrap" style={{ marginLeft: i === 0 ? 0 : '-10px' }}>
                  <PlayingCard
                    card={card}
                    dealIndex={i}
                    disabled={turnIdx !== 0}
                    onClick={() => handlePlayPlayerCard(card)}
                  />
                  {pts > 0 && <span className="escoba-val-pill">+{pts} pts</span>}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
