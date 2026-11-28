import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  Dice5,
  Eye,
  Flame,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sun,
  Trash2,
  Users,
  Volume2,
  VolumeX
} from 'lucide-react';
import { playSfx } from '../audio';
import { PlayingCard } from './PlayingCard';
import { SUIT_META } from '../utils/gameHelpers';
import { VictoryConfetti, TableStamp } from './TableFx';
import {
  BURRO_LETTERS,
  PUNISHMENT_PACKS,
  canPlayBurroCard,
  dealBurroRound,
  findBurroRoundLoser,
  getBurroSpecialEffect,
  pickRandomPunishment
} from '../utils/burroLogic';

const TARGET_MODES = [
  { id: 1, label: 'Express (1 Ronda)' },
  { id: 3, label: '3 Letras (B-U-R)' },
  { id: 5, label: 'Clásico (B-U-R-R-O)' }
];

export const BurroCastigadoGame = ({
  playerName,
  theme,
  onToggleTheme,
  muted,
  onToggleMute,
  onOpenShop,
  onBackToHub,
  onOpenGuide,
  equippedBack = 'classic',
  equippedTable = 'emerald',
  addToast
}) => {
  const [phase, setPhase] = useState('lobby'); // lobby | playing | roundOver | matchOver
  const [rosterNames, setRosterNames] = useState([
    playerName || 'Jugador 1',
    'Jugador 2',
    'Jugador 3',
    'Jugador 4'
  ]);
  const [packId, setPackId] = useState('fiesta');
  const [customPunishments, setCustomPunishments] = useState(PUNISHMENT_PACKS.personalizado.items);
  const [customInput, setCustomInput] = useState('');
  const [targetLetters, setTargetLetters] = useState(5);
  const [privacyScreen, setPrivacyScreen] = useState(true);

  const [players, setPlayers] = useState([]);
  const [deck, setDeck] = useState([]);
  const [discardPile, setDiscardPile] = useState([]);
  const [activeSuit, setActiveSuit] = useState('oros');
  const [direction, setDirection] = useState(1); // 1 | -1
  const [turnIdx, setTurnIdx] = useState(0);
  const [awaitingReveal, setAwaitingReveal] = useState(false);
  const [consecutiveDraws, setConsecutiveDraws] = useState(0);
  const [statusText, setStatusText] = useState('Tira una carta del mismo palo o número');

  // Pending modals for King / Sota / Punishment Card / Round Summary
  const [kingModal, setKingModal] = useState(null); // { chosenSuit, targetIdx }
  const [sotaModal, setSotaModal] = useState(null); // { actorName }
  const [punishmentModal, setPunishmentModal] = useState(null); // { title, targetName, text, onAfter }
  const [recentPunishments, setRecentPunishments] = useState([]);
  const [roundSummary, setRoundSummary] = useState(null);
  const [stamp, setStamp] = useState(null);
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

  const currentPool = packId === 'personalizado'
    ? customPunishments
    : (PUNISHMENT_PACKS[packId]?.items || PUNISHMENT_PACKS.fiesta.items);

  const drawFromDeckWithReshuffle = (currDeck, currDiscard, count = 1) => {
    const d = [...currDeck];
    let disc = [...currDiscard];
    const pulled = [];

    for (let i = 0; i < count; i++) {
      if (d.length === 0 && disc.length > 1) {
        const top = disc[disc.length - 1];
        const recycled = disc.slice(0, -1);
        for (let k = recycled.length - 1; k > 0; k--) {
          const j = Math.floor(Math.random() * (k + 1));
          [recycled[k], recycled[j]] = [recycled[j], recycled[k]];
        }
        d.push(...recycled);
        disc = [top];
      }
      if (d.length > 0) pulled.push(d.shift());
    }
    return { pulled, nextDeck: d, nextDiscard: disc };
  };

  const openPunishmentCard = ({ title, targetName, onAfter }) => {
    const picked = pickRandomPunishment(currentPool, recentPunishments);
    setRecentPunishments(prev => [...prev.slice(-8), picked]);
    setPunishmentModal({ title, targetName, text: picked, onAfter });
    playSfx('conquian');
  };

  const startRoundWithPlayers = (basePlayers, firstIdx = 0) => {
    const { hands, deck: freshDeck, discardPile: freshDiscard, topCard, activeSuit: initSuit } = dealBurroRound(basePlayers.length);
    const updated = basePlayers.map((p, idx) => ({ ...p, hand: hands[idx] }));
    const idxClamped = firstIdx % updated.length;

    setPlayers(updated);
    setDeck(freshDeck);
    setDiscardPile(freshDiscard);
    setActiveSuit(initSuit);
    setDirection(1);
    setTurnIdx(idxClamped);
    setConsecutiveDraws(0);
    setRoundSummary(null);
    setKingModal(null);
    setSotaModal(null);
    setPunishmentModal(null);
    setAwaitingReveal(privacyScreen);
    setStatusText(`Carta inicial: ${topCard.value} de ${SUIT_META[initSuit].label}. Turno de ${updated[idxClamped].name}`);
    setPhase('playing');
    playSfx('deal');
  };

  const handleStartMatch = () => {
    const cleaned = rosterNames.map((n, i) => n.trim() || `Jugador ${i + 1}`);
    if (cleaned.length < 2) {
      addToast?.('Necesitas al menos 2 jugadores locales.', 'warning');
      return;
    }
    const initPlayers = cleaned.map((name, i) => ({
      id: `local-${i + 1}`,
      name,
      hand: [],
      letters: 0
    }));
    startRoundWithPlayers(initPlayers, 0);
  };

  const advanceLocalTurn = (nextPlayers, nextDeck, nextDiscard, nextDir, customNextIdx = null, notice = '') => {
    const len = nextPlayers.length;
    const targetIdx = customNextIdx !== null
      ? customNextIdx
      : (turnIdx + nextDir + len) % len;

    setPlayers(nextPlayers);
    setDeck(nextDeck);
    setDiscardPile(nextDiscard);
    setDirection(nextDir);
    setTurnIdx(targetIdx);
    setConsecutiveDraws(0);
    if (privacyScreen) setAwaitingReveal(true);
    setStatusText(notice || `Turno de ${nextPlayers[targetIdx].name}`);
  };

  const triggerRoundWin = (updatedPlayers, winnerIdx) => {
    const winner = updatedPlayers[winnerIdx];
    const { loserIds, maxCards } = findBurroRoundLoser(updatedPlayers);
    const nextPlayers = updatedPlayers.map(p => ({
      ...p,
      letters: loserIds.includes(p.id) ? p.letters + 1 : p.letters
    }));

    const burroCompleted = nextPlayers.filter(p => p.letters >= targetLetters);
    const loserNames = nextPlayers.filter(p => loserIds.includes(p.id)).map(p => p.name).join(' y ');
    setPlayers(nextPlayers);
    setRoundSummary({
      winnerName: winner.name,
      loserNames,
      maxCards,
      isFinalBurro: burroCompleted.length > 0,
      burroNames: burroCompleted.map(p => p.name).join(' y ')
    });

    openPunishmentCard({
      title: burroCompleted.length > 0 ? '🐴 ¡GRAN CASTIGO DEL BURRO!' : '🔥 Castigo de Fin de Ronda',
      targetName: loserNames || 'La mesa',
      onAfter: () => {
        setPhase(burroCompleted.length > 0 ? 'matchOver' : 'roundOver');
      }
    });
  };

  const handlePlayCard = (card) => {
    if (phase !== 'playing' || awaitingReveal || kingModal || sotaModal || punishmentModal) return;
    const topCard = discardPile[discardPile.length - 1];
    if (!canPlayBurroCard(card, topCard, activeSuit)) {
      playSfx('error');
      addToast?.(`Juega una carta de ${SUIT_META[activeSuit].label}, un ${topCard.value}, o un Rey (12).`, 'warning');
      return;
    }

    playSfx('play');
    const len = players.length;
    const nextDiscard = [...discardPile, card];
    let nextPlayers = players.map((p, idx) =>
      idx === turnIdx ? { ...p, hand: p.hand.filter(c => c.id !== card.id) } : p
    );

    if (nextPlayers[turnIdx].hand.length === 0) {
      setDiscardPile(nextDiscard);
      triggerRoundWin(nextPlayers, turnIdx);
      return;
    }

    const effect = getBurroSpecialEffect(card);

    if (effect?.kind === 'wild_king') {
      setPlayers(nextPlayers);
      setDiscardPile(nextDiscard);
      triggerStamp('👑 ¡EL REY MANDA!', 'gold');
      setKingModal({
        chosenSuit: card.suit,
        targetIdx: (turnIdx + direction + len) % len
      });
      return;
    }

    if (effect?.kind === 'punish') {
      setPlayers(nextPlayers);
      setDiscardPile(nextDiscard);
      setActiveSuit(card.suit);
      triggerStamp('⚔️ ¡SOTA DE CASTIGO!', 'crimson');
      setSotaModal({ actorName: players[turnIdx].name });
      return;
    }

    if (effect?.kind === 'reverse') {
      const nextDir = len === 2 ? direction : -direction;
      const nextIdx = len === 2 ? turnIdx : (turnIdx + nextDir + len) % len;
      setActiveSuit(card.suit);
      triggerStamp(`🐴 ¡REVERSA ${nextDir === 1 ? '↻' : '↺'}!`, 'emerald');
      addToast?.(`🐴 ¡Caballo Reversa! Cambio de sentido (${nextDir === 1 ? 'Horario' : 'Antihorario'}).`, 'info');
      advanceLocalTurn(
        nextPlayers,
        deck,
        nextDiscard,
        nextDir,
        nextIdx,
        `¡Caballo Reversa! Sigue ${nextPlayers[nextIdx].name}`
      );
      return;
    }

    if (effect?.kind === 'draw2') {
      const victimIdx = (turnIdx + direction + len) % len;
      const { pulled, nextDeck, nextDiscard: recDiscard } = drawFromDeckWithReshuffle(deck, nextDiscard, 2);
      nextPlayers = nextPlayers.map((p, i) =>
        i === victimIdx ? { ...p, hand: [...p.hand, ...pulled] } : p
      );
      setActiveSuit(card.suit);
      triggerStamp(`💥 ¡${nextPlayers[victimIdx].name} COME +${pulled.length}!`, 'crimson');
      addToast?.(`💥 ¡As Castigador! ${nextPlayers[victimIdx].name} robó +${pulled.length} cartas.`, 'warning');
      advanceLocalTurn(
        nextPlayers,
        nextDeck,
        recDiscard,
        direction,
        victimIdx,
        `${nextPlayers[victimIdx].name} comió +${pulled.length} cartas por el As`
      );
      return;
    }

    setActiveSuit(card.suit);
    advanceLocalTurn(nextPlayers, deck, nextDiscard, direction);
  };

  const handleDrawCard = () => {
    if (phase !== 'playing' || awaitingReveal || kingModal || sotaModal || punishmentModal) return;
    const { pulled, nextDeck, nextDiscard } = drawFromDeckWithReshuffle(deck, discardPile, 1);
    if (pulled.length === 0) {
      addToast?.('No quedan más cartas para robar — pasa al siguiente jugador.', 'info');
      advanceLocalTurn(players, nextDeck, nextDiscard, direction);
      return;
    }

    const updated = players.map((p, idx) =>
      idx === turnIdx ? { ...p, hand: [...p.hand, pulled[0]] } : p
    );
    const nextDraws = consecutiveDraws + 1;
    setPlayers(updated);
    setDeck(nextDeck);
    setDiscardPile(nextDiscard);
    setConsecutiveDraws(nextDraws);
    playSfx('flip');

    const topCard = nextDiscard[nextDiscard.length - 1];
    if (canPlayBurroCard(pulled[0], topCard, activeSuit)) {
      setStatusText(`¡Sacaste ${pulled[0].value} de ${SUIT_META[pulled[0].suit].label}! Puedes tirarla ahora.`);
    } else if (nextDraws >= 3) {
      openPunishmentCard({
        title: '😵 Castigo por Mala Suerte (3 robos)',
        targetName: players[turnIdx].name,
        onAfter: () => {
          advanceLocalTurn(updated, nextDeck, nextDiscard, direction);
        }
      });
    } else {
      setStatusText(`Robaste ${pulled[0].value} de ${SUIT_META[pulled[0].suit].label} — Puedes seguir robando o pasar`);
    }
  };

  const handleConfirmKing = () => {
    if (!kingModal) return;
    const { chosenSuit, targetIdx } = kingModal;
    const { pulled, nextDeck, nextDiscard } = drawFromDeckWithReshuffle(deck, discardPile, 1);
    const updated = players.map((p, i) =>
      i === targetIdx ? { ...p, hand: [...p.hand, ...pulled] } : p
    );
    setKingModal(null);
    setActiveSuit(chosenSuit);
    addToast?.(`👑 El Rey cambió el palo a ${SUIT_META[chosenSuit].label} y envió +1 carta a ${updated[targetIdx].name}.`, 'success');
    advanceLocalTurn(
      updated,
      nextDeck,
      nextDiscard,
      direction,
      null,
      `El Rey cambió a ${SUIT_META[chosenSuit].label} · Sigue ${updated[(turnIdx + direction + updated.length) % updated.length].name}`
    );
  };

  const handleConfirmSotaTarget = (victimIdx) => {
    const victimName = players[victimIdx]?.name || 'Jugador';
    setSotaModal(null);
    openPunishmentCard({
      title: '⚔️ ¡Sota de Castigo!',
      targetName: victimName,
      onAfter: () => {
        advanceLocalTurn(players, deck, discardPile, direction);
      }
    });
  };

  const handleAddCustomPunishment = () => {
    const trimmed = customInput.trim();
    if (!trimmed) return;
    setCustomPunishments(prev => [trimmed, ...prev]);
    setCustomInput('');
    playSfx('select');
  };

  if (phase === 'lobby') {
    return (
      <div className="app-container" data-theme={theme} data-table={equippedTable}>
        <div className="lobby lobby-scrollable">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="lobby-dashboard glass" style={{ maxWidth: '840px' }}>
            <div className="lobby-header">
              <div style={{ textAlign: 'left' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <button className="btn btn-ghost" style={{ padding: '6px 12px' }} onClick={onBackToHub}>
                    <ArrowLeft size={16} /> Juegos
                  </button>
                  <h1 className="lobby-title" style={{ margin: 0, fontSize: '2rem' }}>🐴 Burro Castigado</h1>
                  <span className="pill-badge">🏠 Solo Local • 2 a 8 Jugadores</span>
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '6px' }}>
                  Pasa el dispositivo con cartas de castigo (As, Sota, Caballo, Rey) y acumula letras de B-U-R-R-O
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <button className="icon-btn" onClick={onOpenShop}><Palette size={18} color="#fbbf24" /></button>
                <button className="icon-btn" onClick={() => onOpenGuide?.('burro')} title="Guía completa"><BookOpen size={18} /></button>
                <button className="icon-btn" onClick={onToggleMute}>{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
                <button className="icon-btn" onClick={onToggleTheme}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
              </div>
            </div>

            {/* Jugadores locales */}
            <div className="section-block">
              <div className="section-label"><Users size={15} /> Jugadores en el Mismo Dispositivo ({rosterNames.length} / 8)</div>
              <div className="burro-roster-editor">
                {rosterNames.map((name, idx) => (
                  <div key={idx} className="burro-roster-row">
                    <span className="count-chip">{idx + 1}</span>
                    <input
                      type="text"
                      className="input-field"
                      value={name}
                      maxLength={18}
                      onChange={(e) => {
                        const copy = [...rosterNames];
                        copy[idx] = e.target.value;
                        setRosterNames(copy);
                      }}
                    />
                    {rosterNames.length > 2 && (
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => setRosterNames(prev => prev.filter((_, i) => i !== idx))}
                        title="Quitar jugador"
                      >
                        <Trash2 size={15} color="#f87171" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {rosterNames.length < 8 && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ marginTop: '10px' }}
                  onClick={() => setRosterNames(prev => [...prev, `Jugador ${prev.length + 1}`])}
                >
                  <Plus size={16} /> Agregar Jugador ({rosterNames.length}/8)
                </button>
              )}
            </div>

            {/* Pack de Castigos y Reglas */}
            <div className="section-block">
              <div className="section-label"><Flame size={15} /> Paquete de Castigos y Meta</div>
              <div className="bot-count-pills" style={{ marginBottom: '12px' }}>
                {Object.values(PUNISHMENT_PACKS).map(pack => (
                  <button
                    key={pack.id}
                    type="button"
                    className={`bot-count-pill ${packId === pack.id ? 'active' : ''}`}
                    onClick={() => setPackId(pack.id)}
                  >
                    {pack.label}
                  </button>
                ))}
              </div>

              {packId === 'personalizado' && (
                <div className="burro-custom-box">
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="Escribe un nuevo castigo personalizado..."
                      value={customInput}
                      onChange={(e) => setCustomInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddCustomPunishment()}
                    />
                    <button type="button" className="btn btn-gold" onClick={handleAddCustomPunishment}>
                      <Plus size={16} /> Añadir
                    </button>
                  </div>
                  <div className="burro-custom-list">
                    {customPunishments.map((txt, idx) => (
                      <span key={idx} className="count-chip">
                        {txt}
                        {customPunishments.length > 1 && (
                          <button
                            type="button"
                            style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', marginLeft: '6px' }}
                            onClick={() => setCustomPunishments(prev => prev.filter((_, i) => i !== idx))}
                          >
                            ×
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="bot-count-pills" style={{ marginTop: '10px' }}>
                {TARGET_MODES.map(m => (
                  <button
                    key={m.id}
                    type="button"
                    className={`bot-count-pill ${targetLetters === m.id ? 'active' : ''}`}
                    onClick={() => setTargetLetters(m.id)}
                  >
                    {m.label}
                  </button>
                ))}
                <button
                  type="button"
                  className={`bot-count-pill ${privacyScreen ? 'active' : ''}`}
                  onClick={() => setPrivacyScreen(v => !v)}
                >
                  <ShieldCheck size={14} /> Pantalla Privada: {privacyScreen ? 'Sí' : 'No'}
                </button>
              </div>

              <button className="btn btn-gold" style={{ width: '100%', justifyContent: 'center', marginTop: '16px', fontSize: '1.05rem' }} onClick={handleStartMatch}>
                🐴 ¡Comenzar Burro Castigado Local! ({rosterNames.length} jugadores)
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  const activePlayer = players[turnIdx] || { name: 'Jugador', hand: [], letters: 0 };
  const topCard = discardPile[discardPile.length - 1];
  const suitMeta = SUIT_META[activeSuit] || SUIT_META.oros;
  const hasLegalPlay = activePlayer.hand.some(c => canPlayBurroCard(c, topCard, activeSuit));

  return (
    <div className="app-container" data-theme={theme} data-table={equippedTable}>
      <VictoryConfetti active={phase === 'roundOver' && !punishmentModal} />
      <TableStamp stamp={stamp} />
      <div className="game-table">
        <header className="top-bar glass" style={{ borderRadius: 0 }}>
          <div className="top-bar-left">
            <button className="btn btn-ghost" style={{ padding: '7px 12px' }} onClick={() => setPhase('lobby')}>
              <ArrowLeft size={16} /> <span className="hide-xs">Salir</span>
            </button>
            <strong style={{ color: 'var(--gold)' }}>🐴 Burro Local</strong>
            <span className="count-chip score-chip">
              Palo: {suitMeta.label} {direction === 1 ? '↻' : '↺'}
            </span>
          </div>
          <div className="top-bar-right">
            <span className="count-chip">Mazo: {deck.length}</span>
            <button className="btn btn-gold" style={{ padding: '6px 11px', fontSize: '0.82rem' }} onClick={handleStartMatch}>
              <RotateCcw size={14} /> Reiniciar
            </button>
            <button className="icon-btn" onClick={onOpenShop}><Palette size={17} color="#fbbf24" /></button>
            <button className="icon-btn" onClick={() => onOpenGuide?.('burro')}><BookOpen size={17} /></button>
            <button className="icon-btn" onClick={onToggleMute}>{muted ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>
            <button className="icon-btn" onClick={onToggleTheme}>{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
          </div>
        </header>

        <div className="action-banner-slot">
          <div className="action-banner">{statusText}</div>
        </div>

        {/* PRIVACY CURTAIN BETWEEN TURNS */}
        <AnimatePresence>
          {phase === 'playing' && awaitingReveal && !punishmentModal && !kingModal && !sotaModal && (
            <motion.div className="modal-backdrop burro-curtain-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.div className="modal-card glass burro-curtain" initial={{ scale: 0.92 }} animate={{ scale: 1 }}>
                <span style={{ fontSize: '2.6rem' }}>🫣</span>
                <h2 style={{ margin: '8px 0 4px' }}>Pasa el dispositivo a</h2>
                <h1 style={{ margin: '0 0 12px', color: 'var(--gold)', fontSize: '2.2rem' }}>{activePlayer.name}</h1>
                <p style={{ color: 'var(--text-muted)', marginBottom: '18px' }}>
                  Tienes <strong>{activePlayer.hand.length} cartas</strong> · Palo activo: <strong>{suitMeta.label}</strong>
                </p>
                <button className="btn btn-gold" onClick={() => { playSfx('select'); setAwaitingReveal(false); }}>
                  <Eye size={18} /> Ver mis cartas y jugar
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* REY WILDCARD SUIT + TARGET MODAL */}
        <AnimatePresence>
          {kingModal && (
            <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.div className="modal-card glass" initial={{ scale: 0.92 }} animate={{ scale: 1 }}>
                <h2 style={{ marginTop: 0 }}>👑 ¡El Rey Manda!</h2>
                <p style={{ color: 'var(--text-muted)' }}>Elige el nuevo palo y qué jugador recibe +1 carta:</p>
                <div className="bot-count-pills" style={{ marginBottom: '12px' }}>
                  {Object.entries(SUIT_META).map(([sKey, meta]) => (
                    <button
                      key={sKey}
                      type="button"
                      className={`bot-count-pill ${kingModal.chosenSuit === sKey ? 'active' : ''}`}
                      onClick={() => setKingModal(k => ({ ...k, chosenSuit: sKey }))}
                    >
                      {meta.label}
                    </button>
                  ))}
                </div>
                <div className="bot-count-pills" style={{ marginBottom: '16px' }}>
                  {players.map((p, idx) => idx !== turnIdx && (
                    <button
                      key={p.id}
                      type="button"
                      className={`bot-count-pill ${kingModal.targetIdx === idx ? 'active' : ''}`}
                      onClick={() => setKingModal(k => ({ ...k, targetIdx: idx }))}
                    >
                      +1 carta a {p.name}
                    </button>
                  ))}
                </div>
                <button className="btn btn-gold" style={{ width: '100%', justifyContent: 'center' }} onClick={handleConfirmKing}>
                  Confirmar Decreto del Rey
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* SOTA PUNISHMENT TARGET MODAL */}
        <AnimatePresence>
          {sotaModal && (
            <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.div className="modal-card glass" initial={{ scale: 0.92 }} animate={{ scale: 1 }}>
                <h2 style={{ marginTop: 0 }}>⚔️ ¡Sota de Castigo!</h2>
                <p style={{ color: 'var(--text-muted)' }}>
                  {sotaModal.actorName} bajó una Sota. Elige quién cumplirá un castigo del paquete:
                </p>
                <div className="standings-list" style={{ marginTop: '12px' }}>
                  {players.map((p, idx) => idx !== turnIdx && (
                    <button
                      key={p.id}
                      type="button"
                      className="btn btn-amber"
                      style={{ justifyContent: 'center' }}
                      onClick={() => handleConfirmSotaTarget(idx)}
                    >
                      🎯 Castigar a {p.name}
                    </button>
                  ))}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* PUNISHMENT CARD MODAL */}
        <AnimatePresence>
          {punishmentModal && (
            <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.div className="modal-card glass punishment-card" initial={{ scale: 0.9 }} animate={{ scale: 1 }}>
                <span style={{ fontSize: '2.4rem' }}>🔥</span>
                <h2 style={{ margin: '6px 0 4px', color: '#fbbf24' }}>{punishmentModal.title}</h2>
                <p style={{ margin: '0 0 12px', color: 'var(--text-muted)' }}>
                  Para: <strong style={{ color: 'var(--text-main)' }}>{punishmentModal.targetName}</strong>
                </p>
                <div className="punishment-text-box">
                  &ldquo;{punishmentModal.text}&rdquo;
                </div>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', marginTop: '16px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      const nextPick = pickRandomPunishment(currentPool, [...recentPunishments, punishmentModal.text]);
                      setRecentPunishments(prev => [...prev.slice(-8), nextPick]);
                      setPunishmentModal(pm => ({ ...pm, text: nextPick }));
                      playSfx('select');
                    }}
                  >
                    <Dice5 size={16} /> Otro Castigo
                  </button>
                  <button
                    type="button"
                    className="btn btn-emerald"
                    onClick={() => {
                      const cb = punishmentModal.onAfter;
                      setPunishmentModal(null);
                      playSfx('win');
                      cb?.();
                    }}
                  >
                    ✅ Castigo Cumplido
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ROUND / MATCH END MODAL */}
        <AnimatePresence>
          {(phase === 'roundOver' || phase === 'matchOver') && roundSummary && !punishmentModal && (
            <motion.div className="modal-backdrop gameover-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.div className="modal-card glass gameover-card" initial={{ scale: 0.9 }} animate={{ scale: 1 }}>
                <span style={{ fontSize: '2.6rem' }}>{roundSummary.isFinalBurro ? '🐴' : '🏆'}</span>
                <h1 style={{ margin: '6px 0', fontSize: '2rem', color: roundSummary.isFinalBurro ? '#f59e0b' : '#10b981' }}>
                  {roundSummary.isFinalBurro ? `¡${roundSummary.burroNames} ES EL BURRO!` : `¡${roundSummary.winnerName} ganó la ronda!`}
                </h1>
                <p style={{ color: 'var(--text-muted)', marginBottom: '12px' }}>
                  Letra asignada a <strong>{roundSummary.loserNames}</strong> ({roundSummary.maxCards} cartas restantes)
                </p>
                <div className="standings-list">
                  {players.map(p => (
                    <div key={p.id} className="standing-row">
                      <span>{p.name}</span>
                      <div className="burro-letters">
                        {BURRO_LETTERS.slice(0, targetLetters).map((l, idx) => (
                          <span key={idx} className={`burro-letter-pill ${idx < p.letters ? 'earned' : ''}`}>{l}</span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '18px' }}>
                  {phase === 'roundOver' ? (
                    <button
                      className="btn btn-gold"
                      onClick={() => startRoundWithPlayers(players, (turnIdx + 1) % players.length)}
                    >
                      <RotateCcw size={16} /> Siguiente Ronda
                    </button>
                  ) : (
                    <button className="btn btn-gold" onClick={handleStartMatch}>
                      <RotateCcw size={16} /> Nueva Partida
                    </button>
                  )}
                  <button className="btn btn-ghost" onClick={() => setPhase('lobby')}>Configurar Mesa</button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* PLAYERS STRIP */}
        <section className="burro-players-bar">
          {players.map((p, idx) => (
            <div key={p.id} className={`burro-player-pill glass ${idx === turnIdx ? 'active' : ''}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                <strong>{p.name}</strong>
                <span className="count-chip">{p.hand.length} 🃏</span>
              </div>
              <div className="burro-letters">
                {BURRO_LETTERS.slice(0, targetLetters).map((l, lIdx) => (
                  <span key={lIdx} className={`burro-letter-pill ${lIdx < p.letters ? 'earned' : ''}`}>{l}</span>
                ))}
              </div>
            </div>
          ))}
        </section>

        {/* CENTER DECK & POZO */}
        <main className="table-middle" style={{ justifyContent: 'center' }}>
          <div className="deck-discard-panel glass" style={{ width: '100%', maxWidth: '380px' }}>
            <div className="pile-column">
              <div className="pile-slot" onClick={handleDrawCard} style={{ cursor: 'pointer' }}>
                {deck.length > 0 ? (
                  <PlayingCard card={{ id: 'burro-deck', hidden: true }} faceDown={true} cardBack={equippedBack} highlighted={!hasLegalPlay} />
                ) : (
                  <span className="empty-pile-label">Reciclar</span>
                )}
              </div>
              <span className="pile-caption">Robar ({deck.length})</span>
            </div>
            <div className="pile-column">
              <div className="pile-slot">
                <AnimatePresence mode="popLayout">
                  {topCard && (
                    <PlayingCard key={`${topCard.id}-${discardPile.length}`} card={topCard} />
                  )}
                </AnimatePresence>
              </div>
              <span className="pile-caption">Pozo ({SUIT_META[activeSuit].label})</span>
            </div>
          </div>

          <div className="melds-area glass" style={{ maxWidth: '400px', justifyContent: 'center' }}>
            <div className="melds-header"><span>Cartas de Castigo</span></div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
              <strong>1 (As):</strong> Siguiente come +2 · <strong>10 (Sota):</strong> Castigo<br />
              <strong>11 (Caballo):</strong> Reversa · <strong>12 (Rey):</strong> Cambia palo y +1 carta
            </div>
          </div>
        </main>

        {/* ACTIVE PLAYER HAND */}
        <section className="player-area glass my-turn-glow">
          <div className="player-area-header">
            <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
              Mano de {activePlayer.name} ({activePlayer.hand.length} cartas)
            </h3>
            {!hasLegalPlay && (
              <button className="btn btn-gold pulse-btn" onClick={handleDrawCard}>
                Robar Carta (+1)
              </button>
            )}
          </div>
          <div className="hand-container">
            {!awaitingReveal && activePlayer.hand.map((card, i) => {
              const playable = canPlayBurroCard(card, topCard, activeSuit);
              return (
                <PlayingCard
                  key={card.id}
                  card={card}
                  highlighted={playable}
                  dealIndex={i}
                  style={{ marginLeft: i === 0 ? undefined : '-18px', opacity: playable ? 1 : 0.65 }}
                  onClick={() => handlePlayCard(card)}
                />
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
