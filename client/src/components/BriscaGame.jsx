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
import { DIFFICULTIES, SUIT_META, createSpanishDeck } from '../utils/gameHelpers';
import {
  chooseBriscaAIMove,
  getBriscaPoints,
  resolveBriscaTrick
} from '../utils/englishDeckGames';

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
  const [deck, setDeck] = useState([]);
  const [trumpCard, setTrumpCard] = useState(null);
  const [playerHand, setPlayerHand] = useState([]);
  const [aiHand, setAiHand] = useState([]);
  const [playerPoints, setPlayerPoints] = useState(0);
  const [aiPoints, setAiPoints] = useState(0);
  const [trick, setTrick] = useState({ leadActor: 'player', leadCard: null, followCard: null });
  const [turn, setTurn] = useState('player'); // player | ai | resolving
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
  const trumpSuit = trumpCard?.suit || 'oros';
  const trumpMeta = SUIT_META[trumpSuit] || SUIT_META.oros;

  const showCoinFx = (text) => {
    const id = Date.now() + Math.random();
    setCoinFx({ id, text });
    setTimeout(() => setCoinFx((c) => (c?.id === id ? null : c)), 1600);
  };

  const finishMatch = (finalPlayerPts, finalAiPts) => {
    activeMatchRef.current = false;
    setPhase('finished');

    if (finalPlayerPts > finalAiPts) {
      onChangeCoins((prev) => prev + selectedDiff.reward);
      showCoinFx(`+${selectedDiff.reward}`);
      playSfx('win');
      onRecordGameResult({ won: true, draw: false, xpGain: selectedDiff.xpWin });
    } else if (finalPlayerPts === finalAiPts) {
      onChangeCoins((prev) => prev + selectedDiff.stake);
      showCoinFx(`+${selectedDiff.stake}`);
      playSfx('coin');
      onRecordGameResult({ won: false, draw: true, xpGain: selectedDiff.xpLoss });
    } else {
      playSfx('lose');
      onRecordGameResult({ won: false, draw: false, xpGain: selectedDiff.xpLoss });
    }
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

    const fresh = createSpanishDeck();
    const pHand = fresh.splice(0, 3);
    const bHand = fresh.splice(0, 3);
    const muestra = fresh.pop(); // Last card sits face up under deck

    activeMatchRef.current = true;
    setDeck(fresh);
    setTrumpCard(muestra);
    setPlayerHand(pHand);
    setAiHand(bHand);
    setPlayerPoints(0);
    setAiPoints(0);
    setTrick({ leadActor: 'player', leadCard: null, followCard: null });
    setTurn('player');
    setStatusText(`Triunfo: ${SUIT_META[muestra.suit].label} — Juega tu primera carta`);
    setPhase('playing');
    playSfx('deal');
  };

  const concludeTrick = ({
    leadActor,
    leadCard,
    followCard,
    nextPlayerHand,
    nextAiHand,
    currDeck,
    currTrump,
    currPlayerPts,
    currAiPts
  }) => {
    setTurn('resolving');
    const resolved = resolveBriscaTrick(leadCard, followCard, currTrump.suit);
    const trickWinner = resolved.winner === 'lead'
      ? leadActor
      : (leadActor === 'player' ? 'ai' : 'player');

    const newP = currPlayerPts + (trickWinner === 'player' ? resolved.points : 0);
    const newA = currAiPts + (trickWinner === 'ai' ? resolved.points : 0);

    setStatusText(
      trickWinner === 'player'
        ? `¡Ganaste la baza! (+${resolved.points} pts)`
        : `${selectedDiff.botName} se lleva la baza (+${resolved.points} pts)`
    );

    timerRef.current = setTimeout(() => {
      if (!activeMatchRef.current) return;

      setPlayerPoints(newP);
      setAiPoints(newA);

      // Draw replacements: winner draws first, loser draws second (last card is muestra!)
      const d = [...currDeck];
      let tCard = currTrump;
      const pHandNext = [...nextPlayerHand];
      const aHandNext = [...nextAiHand];

      const drawOne = () => {
        if (d.length > 0) return d.shift();
        if (tCard) {
          const last = tCard;
          tCard = null;
          return last;
        }
        return null;
      };

      if (trickWinner === 'player') {
        const c1 = drawOne();
        const c2 = drawOne();
        if (c1) pHandNext.push(c1);
        if (c2) aHandNext.push(c2);
      } else {
        const c1 = drawOne();
        const c2 = drawOne();
        if (c1) aHandNext.push(c1);
        if (c2) pHandNext.push(c2);
      }

      setDeck(d);
      setTrumpCard(tCard);
      setPlayerHand(pHandNext);
      setAiHand(aHandNext);
      setTrick({ leadActor: trickWinner, leadCard: null, followCard: null });

      if (pHandNext.length === 0 && aHandNext.length === 0) {
        finishMatch(newP, newA);
        return;
      }

      if (trickWinner === 'player') {
        setTurn('player');
        setStatusText('Tu turno — Abre la siguiente baza');
        playSfx('turn');
      } else {
        setTurn('ai');
        setStatusText(`${selectedDiff.botName} abre la baza...`);
        timerRef.current = setTimeout(() => {
          const aiCard = chooseBriscaAIMove(aHandNext, null, currTrump.suit, selectedDiff.id);
          const remainingAi = aHandNext.filter(c => c.id !== aiCard.id);
          setAiHand(remainingAi);
          setTrick({ leadActor: 'ai', leadCard: aiCard, followCard: null });
          setTurn('player');
          setStatusText(`${selectedDiff.botName} jugó ${aiCard.value} de ${SUIT_META[aiCard.suit].label} — Responde con tu carta`);
          playSfx('play');
        }, 650);
      }
    }, 900);
  };

  const handlePlayPlayerCard = (card) => {
    if (phase !== 'playing' || turn !== 'player') return;
    playSfx('play');

    const nextPlayerHand = playerHand.filter(c => c.id !== card.id);
    setPlayerHand(nextPlayerHand);

    // Player is following AI's lead card
    if (trick.leadActor === 'ai' && trick.leadCard) {
      setTrick({ ...trick, followCard: card });
      concludeTrick({
        leadActor: 'ai',
        leadCard: trick.leadCard,
        followCard: card,
        nextPlayerHand,
        nextAiHand: aiHand,
        currDeck: deck,
        currTrump: trumpCard,
        currPlayerPts: playerPoints,
        currAiPts: aiPoints
      });
      return;
    }

    // Player led; AI responds
    setTrick({ leadActor: 'player', leadCard: card, followCard: null });
    setTurn('ai');
    setStatusText(`${selectedDiff.botName} está pensando su respuesta...`);

    timerRef.current = setTimeout(() => {
      if (!activeMatchRef.current) return;
      const aiCard = chooseBriscaAIMove(aiHand, card, trumpSuit, selectedDiff.id);
      const nextAiHand = aiHand.filter(c => c.id !== aiCard.id);
      setAiHand(nextAiHand);
      setTrick({ leadActor: 'player', leadCard: card, followCard: aiCard });
      playSfx('play');

      concludeTrick({
        leadActor: 'player',
        leadCard: card,
        followCard: aiCard,
        nextPlayerHand,
        nextAiHand,
        currDeck: deck,
        currTrump: trumpCard,
        currPlayerPts: playerPoints,
        currAiPts: aiPoints
      });
    }, 700);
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
                <h4>2. El Triunfo (Muestra)</h4>
                <p>El palo de la carta boca arriba bajo el mazo es el <strong>Triunfo</strong> y vence a cualquier otro palo. En Brisca no es obligatorio asistir al palo. ¡Gana quien supere <strong>60 puntos</strong>!</p>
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
                  Clásico español de bazas y palo de triunfo (120 puntos en juego)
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
              <div className="section-label"><Bot size={15} /> Elige Nivel del Rival</div>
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
                        <span style={{ color: '#10b981' }}>Premio: <strong>🪙 {diff.reward}</strong></span>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
              <button className="btn btn-emerald" style={{ width: '100%', justifyContent: 'center', marginTop: '12px' }} onClick={startMatch}>
                <Swords size={18} /> Jugar Brisca vs {selectedDiff.botName} (🪙 {selectedDiff.stake})
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  const isWin = playerPoints > aiPoints;
  const isDraw = playerPoints === aiPoints;

  return (
    <div className="app-container" data-theme={theme} data-table={equippedTable}>
      {BriscaRules}
      <div className="game-table">
        <header className="top-bar glass" style={{ borderRadius: 0 }}>
          <div className="top-bar-left">
            <button className="btn btn-ghost" style={{ padding: '7px 12px' }} onClick={() => setPhase('lobby')}>
              <ArrowLeft size={16} /> <span className="hide-xs">Salir</span>
            </button>
            <strong style={{ color: 'var(--gold)' }}>⚔️ Brisca • {selectedDiff.label}</strong>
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
                <p style={{ color: 'var(--text-muted)', marginBottom: '16px' }}>
                  {playerName}: <strong>{playerPoints} pts</strong> vs {selectedDiff.botName}: <strong>{aiPoints} pts</strong>
                </p>
                <div className="gameover-rewards">
                  <div className="reward-box">
                    <span className="reward-label">Monedas</span>
                    <strong style={{ color: isWin ? '#fbbf24' : isDraw ? '#eab308' : '#f87171' }}>
                      🪙 {isWin ? `+${selectedDiff.reward}` : isDraw ? `+${selectedDiff.stake}` : `-${selectedDiff.stake}`}
                    </strong>
                  </div>
                  <div className="reward-box">
                    <span className="reward-label">Experiencia</span>
                    <strong style={{ color: '#60a5fa' }}>✨ +{isWin ? selectedDiff.xpWin : selectedDiff.xpLoss} XP</strong>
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

        {/* AI AREA */}
        <section className="opponent-area">
          <div className="opponent-header">
            <div className="opponent-badge">
              <Bot size={18} color="#fbbf24" />
              <strong>{selectedDiff.botName}</strong>
              <span className="count-chip score-chip">{aiPoints} pts</span>
            </div>
            <div className="opponent-fan">
              {aiHand.map((c, i) => (
                <PlayingCard key={c.id} card={c} faceDown={true} cardBack={equippedBack} compact={true} style={{ marginLeft: i === 0 ? 0 : '-26px' }} />
              ))}
            </div>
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
              <span>Baza en Curso</span>
              <span className="count-chip selected-chip">Tus puntos: {playerPoints} / 120</span>
            </div>
            <div className="siete-cards-row" style={{ minHeight: '150px' }}>
              {!trick.leadCard && !trick.followCard ? (
                <div className="siete-placeholder">Juega una carta de tu mano para iniciar la baza</div>
              ) : (
                <>
                  {trick.leadCard && (
                    <div className="escoba-card-wrap">
                      <PlayingCard card={trick.leadCard} />
                      <span className="escoba-val-pill">{trick.leadActor === 'player' ? 'Tú' : selectedDiff.botName}</span>
                    </div>
                  )}
                  {trick.followCard && (
                    <div className="escoba-card-wrap">
                      <PlayingCard card={trick.followCard} />
                      <span className="escoba-val-pill">{trick.leadActor === 'player' ? selectedDiff.botName : 'Tú'}</span>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </main>

        {/* PLAYER HAND */}
        <section className="player-area glass">
          <div className="player-area-header">
            <h3 style={{ margin: 0, fontSize: '1.05rem' }}>Tu Mano ({playerName}) — Toca una carta para jugarla</h3>
            <span className="count-chip score-chip">{playerPoints} pts</span>
          </div>
          <div className="hand-container">
            {playerHand.map((card, i) => {
              const pts = getBriscaPoints(card);
              return (
                <div key={card.id} className="escoba-card-wrap" style={{ marginLeft: i === 0 ? 0 : '-10px' }}>
                  <PlayingCard
                    card={card}
                    dealIndex={i}
                    disabled={turn !== 'player'}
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
