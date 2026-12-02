import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  ArrowDownUp,
  BookOpen,
  Bot,
  Check,
  Copy,
  Layers,
  Lightbulb,
  LogOut,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  SkipForward,
  Sparkles,
  Sun,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  Zap
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { playSfx } from '../audio';
import { PlayingCard } from './PlayingCard';
import { Lobby } from './Lobby';
import { OnlineWaitingRoom } from './OnlineRoomsPanel';
import { GameOverModal } from './GameModals';
import { TableSocialBar } from './TableSocialBar';
import {
  REACTION_EMOJIS,
  canDeclareConquian,
  canExtendMeld,
  findSuggestedMove,
  getDifficultyMeta,
  isValidMeld,
  sortHand
} from '../utils/gameHelpers';

const getCardRotation = (cardId) => {
  if (!cardId) return 0;
  let hash = 0;
  for (let i = 0; i < cardId.length; i++) {
    hash = (hash * 31 + cardId.charCodeAt(i)) % 997;
  }
  return (hash % 9) - 4;
};

export const ConquianGame = ({
  socket,
  room,
  myId,
  playerName,
  theme,
  onToggleTheme,
  muted,
  onToggleMute,
  coins,
  stats,
  xp,
  difficulty,
  onSelectDifficulty,
  botCount,
  onSelectBotCount,
  gameMode,
  onSelectGameMode,
  conquianVariant,
  onSelectConquianVariant,
  roomInput,
  onChangeRoomInput,
  onSaveName,
  onCreateBotMatch,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  performLeaveRoom,
  onDealCards,
  onOpenShop,
  onOpenGuide,
  onBackToHub,
  equippedBack,
  equippedTable,
  equippedAvatar,
  equippedFrame,
  addToast,
  reactions,
  meldStamp,
  coinPopup,
  xpSnapshot,
  lastTurnCueAtRef
}) => {
  const [selectedHandIds, setSelectedHandIds] = useState([]);
  const [selectedTableIds, setSelectedTableIds] = useState([]);
  const [selectedDiscard, setSelectedDiscard] = useState(false);
  const [sortMode, setSortMode] = useState('suit');
  const [dragOverZone, setDragOverZone] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const prevMustDecideOfferRef = useRef(false);

  useEffect(() => {
    setSelectedHandIds([]);
    setSelectedTableIds([]);
    setSelectedDiscard(false);
  }, [room?.id, room?.gameId]);

  useEffect(() => {
    if (!room) return;
    const activeId = room.isSpectator
      ? null
      : (room.players?.[myId] ? myId : (room.viewerId && room.players?.[room.viewerId] ? room.viewerId : null));
    const myPlayer = activeId ? room.players?.[activeId] : null;
    if (myPlayer?.hand) {
      const myIds = new Set(myPlayer.hand.map((c) => c.id));
      setSelectedHandIds((prev) => prev.filter((id) => myIds.has(id)));
    }
    if (room.table && activeId) {
      const myTableIds = new Set(
        room.table.filter((g) => g.ownerId === activeId).flatMap((g) => g.cards.map((c) => c.id))
      );
      setSelectedTableIds((prev) => prev.filter((id) => myTableIds.has(id)));
    }
    if (
      !activeId ||
      room.currentTurn !== activeId ||
      room.phase !== 'playing' ||
      (room.gameMode === 'classic' && !room.discardOpen)
    ) {
      setSelectedDiscard(false);
    }
  }, [room, myId]);

  const effectiveMyId = useMemo(() => {
    if (!room || room.isSpectator) return null;
    if (room.players?.[myId]) return myId;
    if (room.viewerId && room.players?.[room.viewerId]) return room.viewerId;
    return null;
  }, [room, myId]);

  const isSpectator = Boolean(room?.isSpectator);
  const winTarget = room?.winTarget || 9;
  const nearWinTarget = Math.max(7, winTarget - 2);

  const me = effectiveMyId ? room?.players?.[effectiveMyId] : null;
  const opponents = useMemo(
    () => (room ? Object.values(room.players || {}).filter((p) => p.id !== effectiveMyId) : []),
    [room, effectiveMyId]
  );
  const isMyTurn = Boolean(room && effectiveMyId && !isSpectator && room.phase === 'playing' && room.currentTurn === effectiveMyId && !room.winner);

  const sortedHand = useMemo(() => {
    if (!me?.hand) return [];
    return sortHand(me.hand, sortMode);
  }, [me?.hand, sortMode]);

  const myTableGroups = useMemo(() => {
    if (!room?.table || !effectiveMyId) return [];
    return room.table
      .map((group, tableIdx) => ({ ...group, tableIdx }))
      .filter((g) => g.ownerId === effectiveMyId);
  }, [room?.table, effectiveMyId]);

  const myTableCardsList = useMemo(() => myTableGroups.flatMap((g) => g.cards), [myTableGroups]);
  const selectedTableCards = useMemo(
    () => myTableCardsList.filter((c) => selectedTableIds.includes(c.id)),
    [myTableCardsList, selectedTableIds]
  );

  const topDiscard = room?.discard?.length > 0 ? room.discard[room.discard.length - 1] : null;
  const isDiscardOpen = Boolean(topDiscard && (room?.gameMode === 'sandbox' || room?.discardOpen !== false));
  const usableTopDiscard = isDiscardOpen ? topDiscard : null;
  const canDrawDeck = Boolean(
    isMyTurn &&
    !room?.hasDrawn &&
    !room?.mustDiscard &&
    room?.deck?.length > 0 &&
    (room?.gameMode === 'sandbox' || room?.canDrawFromDeck !== false)
  );
  const mustDecideOnOffer = Boolean(
    isMyTurn &&
    room?.gameMode === 'classic' &&
    !room?.hasDrawn &&
    !room?.mustDiscard &&
    isDiscardOpen &&
    !canDrawDeck
  );

  useEffect(() => {
    if (mustDecideOnOffer && !prevMustDecideOfferRef.current) {
      const lastCue = lastTurnCueAtRef?.current || 0;
      if (Date.now() - lastCue > 150) {
        playSfx('turn');
        if (lastTurnCueAtRef) lastTurnCueAtRef.current = Date.now();
      }
    }
    prevMustDecideOfferRef.current = mustDecideOnOffer;
  }, [mustDecideOnOffer, lastTurnCueAtRef]);

  const canPassTurn = Boolean(
    isMyTurn &&
    !room?.mustDiscard &&
    (room?.gameMode === 'sandbox' || room?.hasDrawn || isDiscardOpen || room?.deck?.length === 0)
  );
  const selectedHandCards = sortedHand.filter((c) => selectedHandIds.includes(c.id));
  const combinedSelection = [
    ...selectedTableCards,
    ...selectedHandCards,
    ...(selectedDiscard && usableTopDiscard ? [usableTopDiscard] : [])
  ];

  const meldCheck = isValidMeld(combinedSelection);
  const canSubmitMeld = Boolean(
    isMyTurn &&
    !room?.mustDiscard &&
    (room?.gameMode === 'sandbox' ? combinedSelection.length >= 1 : meldCheck.valid)
  );

  const conquianCheck = useMemo(() => {
    if (!room || !isMyTurn || room.gameMode !== 'classic') {
      return { valid: false, useTopDiscard: false, melds: null };
    }
    return canDeclareConquian(
      myTableCardsList,
      me?.hand || [],
      !room.mustDiscard ? usableTopDiscard : null,
      winTarget
    );
  }, [room, isMyTurn, myTableCardsList, me?.hand, usableTopDiscard, winTarget]);

  const singleExtendCandidate = useMemo(() => {
    if (!room || !isMyTurn || selectedTableCards.length > 0) return null;
    if (room.mustDiscard) {
      if (selectedHandCards.length === 1 && !selectedDiscard) {
        return { card: selectedHandCards[0], fromZone: 'hand' };
      }
      return null;
    }
    if (selectedHandCards.length === 1 && !selectedDiscard) {
      return { card: selectedHandCards[0], fromZone: 'hand' };
    }
    if (selectedDiscard && selectedHandCards.length === 0 && usableTopDiscard) {
      return { card: usableTopDiscard, fromZone: 'discard' };
    }
    return null;
  }, [room, isMyTurn, selectedHandCards, selectedDiscard, selectedTableCards.length, usableTopDiscard]);

  const canTargetGroupWithCandidate = useCallback((group, candidate) => {
    if (!candidate || !room || !effectiveMyId) return false;
    const isOwn = group.ownerId === effectiveMyId;
    if (room.gameMode === 'classic') {
      if (room.mustDiscard) {
        if (isOwn || candidate.fromZone !== 'hand') return false;
      } else if (!isOwn && candidate.fromZone !== 'discard') {
        return false;
      }
      return canExtendMeld(group.cards, candidate.card).valid;
    }
    return !room.mustDiscard || !isOwn;
  }, [room, effectiveMyId]);

  const matchingOwnExtendIdx = useMemo(() => {
    if (!singleExtendCandidate || !room?.table || !effectiveMyId) return -1;
    return room.table.findIndex(
      (group) => group.ownerId === effectiveMyId && canTargetGroupWithCandidate(group, singleExtendCandidate)
    );
  }, [singleExtendCandidate, room?.table, effectiveMyId, canTargetGroupWithCandidate]);

  const oppForceCandidate = useMemo(() => {
    if (singleExtendCandidate) return singleExtendCandidate;
    if (
      room &&
      isMyTurn &&
      !room.mustDiscard &&
      selectedHandCards.length === 0 &&
      selectedTableCards.length === 0 &&
      usableTopDiscard
    ) {
      return { card: usableTopDiscard, fromZone: 'discard' };
    }
    return null;
  }, [singleExtendCandidate, room, isMyTurn, selectedHandCards.length, selectedTableCards.length, usableTopDiscard]);

  const matchingOppForce = useMemo(() => {
    if (!oppForceCandidate || !room?.table || !effectiveMyId) return null;
    const idx = room.table.findIndex(
      (group) => group.ownerId !== effectiveMyId && canTargetGroupWithCandidate(group, oppForceCandidate)
    );
    if (idx === -1) return null;
    const group = room.table[idx];
    return {
      idx,
      ownerName: room.players?.[group.ownerId]?.name || 'Rival'
    };
  }, [oppForceCandidate, room?.table, room?.players, effectiveMyId, canTargetGroupWithCandidate]);

  const myTableCount = myTableCardsList.length;

  const copyRoomCode = (urlOverride = null) => {
    if (!room?.id) return;
    if (typeof urlOverride === 'string' && urlOverride.startsWith('http')) {
      setCopiedCode(true);
      addToast('Enlace de invitación copiado.', 'success');
      setTimeout(() => setCopiedCode(false), 1800);
      return;
    }
    navigator.clipboard?.writeText(room.id).then(() => {
      setCopiedCode(true);
      addToast(`Código ${room.id} copiado al portapapeles.`, 'success');
      setTimeout(() => setCopiedCode(false), 1800);
    }).catch(() => {
      addToast(`Código de sala: ${room.id}`, 'info');
    });
  };

  const handleDragStart = (e, card, fromZone) => {
    e.dataTransfer.setData('card', JSON.stringify(card));
    e.dataTransfer.setData('fromZone', fromZone);
  };

  const handleDragOver = (e, zoneKey) => {
    e.preventDefault();
    e.stopPropagation();
    if (dragOverZone !== zoneKey) setDragOverZone(zoneKey);
  };

  const handleDragLeave = () => {
    setDragOverZone(null);
  };

  const handleDrop = (e, toZone) => {
    e.preventDefault();
    setDragOverZone(null);
    if (!room || isSpectator) return;

    try {
      if (room.phase !== 'playing') {
        playSfx('error');
        addToast('Espera a que termine el intercambio inicial.', 'warning');
        return;
      }
      const card = JSON.parse(e.dataTransfer.getData('card'));
      const fromZone = e.dataTransfer.getData('fromZone');
      if (!card || !fromZone) return;

      if ((fromZone === 'deck' || fromZone === 'discard') && toZone === 'hand') {
        playSfx('error');
        addToast('Regla de Conquián: las cartas robadas no van a tu mano.', 'warning');
        return;
      }

      socket.emit('moveCard', {
        roomId: room.id,
        cardId: card.id,
        fromZone,
        toZone
      });
      playSfx('play');
    } catch (err) {
      console.error('Error dropping card', err);
    }
  };

  const handleDrawFromDeck = () => {
    if (!room || isSpectator || room.phase !== 'playing') {
      playSfx('error');
      return addToast('Reparte e intercambia antes de robar del mazo.', 'info');
    }
    if (!isMyTurn) {
      playSfx('error');
      return addToast('¡Espera tu turno!', 'warning');
    }
    if (room.mustDiscard) {
      playSfx('error');
      return addToast('Primero descarta 1 carta de tu mano.', 'warning');
    }
    if (room.hasDrawn) {
      playSfx('error');
      return addToast('Ya robaste una carta en este turno.', 'warning');
    }
    if (!canDrawDeck) {
      playSfx('error');
      return addToast('Hay una carta activa en el Pozo: juégala, fuérzala o pulsa "Pasar Carta".', 'warning');
    }
    socket.emit('drawFromDeck', { roomId: room.id }, (res) => {
      if (res?.success) {
        playSfx('flip');
      } else if (res?.error) {
        playSfx('error');
        addToast(res.error, 'warning');
      }
    });
  };

  const handleDeclareConquian = () => {
    if (!room || !conquianCheck.valid) return;
    socket.emit('declareConquian', { roomId: room.id }, (res) => {
      if (res?.success) {
        setSelectedHandIds([]);
        setSelectedTableIds([]);
        setSelectedDiscard(false);
        playSfx('conquian');
      } else if (res?.error) {
        playSfx('error');
        addToast(res.error, 'warning');
      }
    });
  };

  const handleSubmitMeld = () => {
    if (!room || !canSubmitMeld) return;
    socket.emit(
      'submitMeld',
      {
        roomId: room.id,
        cardIds: selectedHandCards.map((c) => c.id),
        tableCardIds: selectedTableCards.map((c) => c.id),
        includeTopDiscard: selectedDiscard
      },
      (res) => {
        if (res?.success) {
          setSelectedHandIds([]);
          setSelectedTableIds([]);
          setSelectedDiscard(false);
          playSfx('meld');
        } else if (res?.error) {
          playSfx('error');
          addToast(res.error, 'warning');
        }
      }
    );
  };

  const handleExtendMeld = (targetIdx, candidateOverride = null) => {
    const candidate = candidateOverride || singleExtendCandidate;
    if (!room || !candidate) return;
    socket.emit(
      'extendMeld',
      {
        roomId: room.id,
        cardId: candidate.card.id,
        fromZone: candidate.fromZone,
        targetTableIdx: targetIdx
      },
      (res) => {
        if (res?.success) {
          setSelectedHandIds([]);
          setSelectedTableIds([]);
          setSelectedDiscard(false);
          playSfx('meld');
        } else if (res?.error) {
          playSfx('error');
          addToast(res.error, 'warning');
        }
      }
    );
  };

  const handleDiscardSelected = () => {
    if (!room || selectedHandCards.length !== 1) return;
    const card = selectedHandCards[0];
    if (room.gameMode === 'sandbox') {
      socket.emit('moveCard', {
        roomId: room.id,
        cardId: card.id,
        fromZone: 'hand',
        toZone: 'discard'
      });
      setSelectedHandIds([]);
      playSfx('play');
      return;
    }
    socket.emit('discardCard', { roomId: room.id, cardId: card.id }, (res) => {
      if (res?.success) {
        setSelectedHandIds([]);
        playSfx('play');
      } else if (res?.error) {
        playSfx('error');
        addToast(res.error, 'warning');
      }
    });
  };

  const handlePassTurn = () => {
    if (!room) return;
    socket.emit('passTurn', { roomId: room.id }, (res) => {
      if (res?.success) {
        setSelectedHandIds([]);
        setSelectedTableIds([]);
        setSelectedDiscard(false);
        playSfx('play');
      } else if (res?.error) {
        playSfx('error');
        addToast(res.error, 'warning');
      }
    });
  };

  const handleHint = () => {
    if (!room || !isMyTurn || room.mustDiscard) return;
    const suggestion = findSuggestedMove(
      myTableCardsList,
      me?.hand || [],
      usableTopDiscard,
      myTableGroups,
      winTarget
    );
    if (!suggestion) {
      playSfx('select');
      return addToast('No hay juego listo aún — roba del mazo o pasa turno.', 'info');
    }
    playSfx('select');
    if (suggestion.handCardIds) {
      setSelectedHandIds(suggestion.handCardIds);
    }
    setSelectedTableIds([]);
    setSelectedDiscard(Boolean(suggestion.includeTopDiscard));
    addToast(suggestion.label, 'success');
  };

  const handleSendReaction = (emoji) => {
    if (!room) return;
    socket.emit('sendReaction', { roomId: room.id, emoji });
  };

  const toggleHandCardSelection = (cardId) => {
    if (!room || isSpectator) return;
    if (room.phase === 'exchange') {
      if (effectiveMyId && !room.exchangeSelections?.[effectiveMyId]) {
        playSfx('select');
        socket.emit('selectExchangeCard', { roomId: room.id, cardId });
      }
      return;
    }
    if (room.phase !== 'playing') return;

    playSfx('select');
    setSelectedHandIds((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
    );
  };

  const toggleTableCardSelection = (cardId) => {
    if (!room || isSpectator || room.phase !== 'playing' || !isMyTurn) return;
    playSfx('select');
    setSelectedTableIds((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
    );
  };

  if (!room) {
    return (
      <Lobby
        socket={socket}
        playerName={playerName}
        onSaveName={onSaveName}
        theme={theme}
        onToggleTheme={onToggleTheme}
        muted={muted}
        onToggleMute={onToggleMute}
        coins={coins}
        stats={stats}
        xp={xp}
        difficulty={difficulty}
        onSelectDifficulty={onSelectDifficulty}
        botCount={botCount}
        onSelectBotCount={onSelectBotCount}
        gameMode={gameMode}
        onSelectGameMode={onSelectGameMode}
        conquianVariant={conquianVariant}
        onSelectConquianVariant={onSelectConquianVariant}
        roomInput={roomInput}
        onChangeRoomInput={onChangeRoomInput}
        onCreateBotMatch={onCreateBotMatch}
        onCreateRoom={onCreateRoom}
        onJoinRoom={onJoinRoom}
        onOpenRules={() => onOpenGuide('conquian')}
        onOpenShop={onOpenShop}
        onBackToHub={onBackToHub}
        equippedTable={equippedTable}
        equippedAvatar={equippedAvatar}
        equippedFrame={equippedFrame}
      />
    );
  }

  if (!room.isBotMatch && !isSpectator && room.phase === 'lobby') {
    return (
      <div className="app-container casino-hub-shell" data-theme={theme} data-table={equippedTable}>
        <OnlineWaitingRoom
          room={room}
          myId={effectiveMyId}
          onCopyCode={copyRoomCode}
          copiedCode={copiedCode}
          onAddBot={() => socket.emit('addBotToRoom', { roomId: room.id, difficulty }, (res) => {
            if (!res?.success && res?.error) addToast(res.error, 'warning');
          })}
          onStartMatch={onDealCards}
          onLeaveRoom={onLeaveRoom}
          title={`👑 Sala Online de Conquián (${winTarget} cartas)`}
        />
      </div>
    );
  }

  const diffMeta = getDifficultyMeta(room?.difficulty || difficulty);

  return (
    <div className="app-container" data-theme={theme} data-table={equippedTable}>
      <div className="game-table">
        <header className="top-bar glass" style={{ borderRadius: 0 }}>
          <div className="top-bar-left">
            <button className="btn btn-danger-soft" onClick={onLeaveRoom} title="Salir de la Sala">
              <LogOut size={16} /> <span className="hide-xs">Salir</span>
            </button>

            <button className="room-code-pill" onClick={() => copyRoomCode()} title="Copiar código de sala">
              <span>Sala: <strong>{room.id}</strong></span>
              {copiedCode ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
            </button>

            <span className="mode-badge">
              {room.gameMode === 'classic' ? `👑 Clásico (${winTarget})` : '🧪 Sandbox'}
              {room.isBotMatch ? ` • ${diffMeta.label}${(room.botCount || 1) > 1 ? ` · ${room.botCount + 1}P` : ''}` : ''}
            </span>

            <div className="coin-counter-wrap">
              <div className="stat-pill coins-pill">
                <span>🪙</span>
                <strong>{coins}</strong>
              </div>
              <AnimatePresence>
                {coinPopup && (
                  <motion.span
                    key={coinPopup.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: -14 }}
                    exit={{ opacity: 0, y: -24 }}
                    className="coin-popup"
                  >
                    {coinPopup.delta} 🪙
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="top-bar-right">
            {room.phase === 'playing' && room.currentTurn && (
              <motion.span
                key={room.currentTurn}
                initial={{ scale: 0.9, opacity: 0.7 }}
                animate={{ scale: 1, opacity: 1 }}
                className={`turn-pill ${isMyTurn ? 'my-turn' : 'opp-turn'}`}
              >
                {isSpectator
                  ? `👁️ Turno de ${room.players?.[room.currentTurn]?.name || 'Jugador'}`
                  : isMyTurn
                    ? (room.mustDiscard ? '⚠️ Descarta 1 carta (o fuerza al rival)' : '✅ TU TURNO')
                    : (room.aiThinking ? `🤖 ${room.players?.[room.currentTurn]?.name || 'IA'}...` : '⏳ Turno rival')}
              </motion.span>
            )}

            <button className="icon-btn" onClick={onOpenShop} title="Taller de Reversos y Tapetes">
              <Palette size={17} color="#fbbf24" />
            </button>
            <button className="icon-btn" onClick={() => onOpenGuide('conquian')} title="Guía y Reglas del Conquián">
              <BookOpen size={17} />
            </button>
            <button className="icon-btn" onClick={onToggleMute} title={muted ? 'Activar Sonido' : 'Silenciar'}>
              {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </button>
            <button className="icon-btn" onClick={onToggleTheme} title="Cambiar Tema">
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>

            {!isSpectator && (
              <button
                className="btn btn-gold"
                onClick={onDealCards}
                disabled={Object.keys(room.players).length < 2}
                style={{
                  padding: '8px 14px',
                  fontSize: '0.88rem',
                  opacity: Object.keys(room.players).length < 2 ? 0.5 : 1,
                  cursor: Object.keys(room.players).length < 2 ? 'not-allowed' : 'pointer'
                }}
              >
                <Swords size={16} />
                <span>{room.phase === 'lobby' ? `Repartir (🪙 ${room.stake || 50})` : 'Nueva Mano'}</span>
              </button>
            )}
          </div>
        </header>

        <TableSocialBar socket={socket} room={room} />

        {/* REACTIONS & MELD STAMP FLOATING LAYER */}
        <div className="floating-table-fx" aria-live="polite">
          <AnimatePresence>
            {reactions.map((r) => (
              <motion.div
                key={r.id}
                initial={{ opacity: 0, y: 20, scale: 0.7 }}
                animate={{ opacity: 1, y: -12, scale: 1 }}
                exit={{ opacity: 0, y: -42, scale: 0.8 }}
                className={`reaction-bubble ${r.isChat ? 'chat-bubble' : ''}`}
              >
                <span className="reaction-emoji">{r.isChat ? `💬 ${r.text}` : r.emoji}</span>
                <span className="reaction-sender">{r.senderName}</span>
              </motion.div>
            ))}
          </AnimatePresence>

          <AnimatePresence>
            {meldStamp && (
              <motion.div
                key={meldStamp.id}
                initial={{ opacity: 0, scale: 1.5, rotate: -6 }}
                animate={{ opacity: 1, scale: 1, rotate: -2 }}
                exit={{ opacity: 0, scale: 0.85 }}
                transition={{ type: 'spring', stiffness: 360, damping: 20 }}
                className="meld-stamp-banner"
              >
                {meldStamp.text}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ACTION BANNER */}
        <div className="action-banner-slot">
          <AnimatePresence mode="wait">
            {room.lastAction && (
              <motion.div
                key={room.lastAction.id}
                initial={{ opacity: 0, y: -10, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.96 }}
                transition={{ duration: 0.22 }}
                className={`action-banner action-${room.lastAction.type || 'info'} ${mustDecideOnOffer ? 'offer-decision-banner' : ''}`}
              >
                <Sparkles size={14} />
                <span>{room.lastAction.text}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <AnimatePresence>
          {room.winner && (
            <GameOverModal
              room={room}
              myId={effectiveMyId}
              xpBefore={xpSnapshot.before}
              xpAfter={xpSnapshot.after}
              onPlayAgain={onDealCards}
              onBackToLobby={performLeaveRoom}
            />
          )}
        </AnimatePresence>

        {/* OPPONENTS */}
        <section className="opponent-area">
          {opponents.length === 0 ? (
            <div className="opponent-header">
              <div className="opponent-badge">
                <span className="opp-dot" />
                <strong>Esperando oponente...</strong>
              </div>
            </div>
          ) : (
            <div className={`opponents-grid opponents-count-${Math.min(3, opponents.length)}`}>
              {opponents.map((opp) => {
                const oppMelds = (room.table || [])
                  .map((group, idx) => ({ ...group, tableIdx: idx }))
                  .filter((g) => g.ownerId === opp.id);
                const oppMeldCardsCount = oppMelds.reduce((sum, g) => sum + g.cards.length, 0);
                const isOppTurn = room.phase === 'playing' && !room.winner && room.currentTurn === opp.id;

                return (
                  <div key={opp.id} className={`opponent-card glass ${isOppTurn ? 'turn-active' : ''}`}>
                    <div className="opponent-card-top">
                      <div className="opponent-badge">
                        {opp.isBot ? <Bot size={16} color="#fbbf24" /> : <span className="opp-dot" />}
                        <strong>{opp.name}</strong>
                        {opp.disconnected && <span className="danger-chip">Reconectando...</span>}
                        <span className="count-chip">{opp.hand?.length || 0} cartas</span>
                        <span className={`count-chip score-chip ${oppMeldCardsCount >= nearWinTarget ? 'near-win-chip' : ''}`}>
                          {oppMeldCardsCount}/{winTarget} en mesa {oppMeldCardsCount >= nearWinTarget ? '🔥' : ''}
                        </span>
                      </div>

                      {isOppTurn && room.aiThinking && (
                        <span className="thinking-badge">Pensando...</span>
                      )}
                    </div>

                    <div className="opponent-fan">
                      {(opp.hand || []).map((card, i) => (
                        <PlayingCard
                          key={card.id || i}
                          card={card}
                          faceDown={!room.winner}
                          cardBack={equippedBack}
                          compact={opponents.length === 1}
                          mini={opponents.length > 1}
                          dealIndex={i}
                          style={{ marginLeft: i === 0 ? 0 : opponents.length > 1 ? '-26px' : '-34px' }}
                        />
                      ))}
                    </div>

                    {oppMelds.length > 0 && (
                      <div className="opponent-melds">
                        {oppMelds.map((group) => {
                          const canForceThis = canTargetGroupWithCandidate(group, oppForceCandidate);
                          return (
                            <div
                              key={`opp-meld-${group.tableIdx}`}
                              className={`meld-group opp-meld ${canForceThis ? 'meld-forceable' : ''} ${dragOverZone === `table-${group.tableIdx}` ? 'drop-active' : ''}`}
                              onDragOver={(e) => handleDragOver(e, `table-${group.tableIdx}`)}
                              onDragLeave={handleDragLeave}
                              onDrop={(e) => handleDrop(e, `table-${group.tableIdx}`)}
                            >
                              <div className="meld-top-row">
                                <span className="meld-tag">
                                  {group.type === 'tercia' ? 'Tercia' : group.type === 'corrida' ? 'Corrida' : 'Grupo'}
                                </span>
                                {canForceThis && (
                                  <button
                                    className="extend-mini-btn force-mini-btn"
                                    onClick={() => handleExtendMeld(group.tableIdx, oppForceCandidate)}
                                    title={`Forzar carta en este juego de ${opp.name} (deberá descartar)`}
                                  >
                                    <Zap size={12} /> Forzar
                                  </button>
                                )}
                              </div>
                              <div className="meld-cards-row">
                                {group.cards.map((card) => (
                                  <PlayingCard
                                    key={card.id}
                                    card={card}
                                    compact={opponents.length === 1}
                                    mini={opponents.length > 1}
                                    onDragStart={(e) => handleDragStart(e, card, `table-${group.tableIdx}`)}
                                  />
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* CENTER TABLE */}
        <main className="table-middle">
          <div className="deck-discard-panel glass">
            <div className="pile-column">
              <div
                className={`drop-zone pile-slot ${canDrawDeck ? 'pile-ready' : ''} ${dragOverZone === 'deck' ? 'drop-active' : ''}`}
                onDragOver={(e) => handleDragOver(e, 'deck')}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, 'deck')}
                onClick={handleDrawFromDeck}
              >
                {room.deck.length === 0 ? (
                  <span className="empty-pile-label">Mazo vacío</span>
                ) : (
                  room.deck.slice(0, 6).map((card, i) => {
                    const isTop = i === 0;
                    return (
                      <PlayingCard
                        key={card.id}
                        card={card}
                        faceDown={true}
                        cardBack={equippedBack}
                        highlighted={isTop && canDrawDeck}
                        style={{ position: 'absolute', top: -i * 1.6, left: -i * 1.4, zIndex: 10 - i }}
                        onDragStart={isTop && !isSpectator ? (e) => handleDragStart(e, card, 'deck') : undefined}
                        onClick={isTop && !isSpectator ? (e) => {
                          e.stopPropagation();
                          handleDrawFromDeck();
                        } : undefined}
                      />
                    );
                  })
                )}
              </div>
              <span className="pile-caption">Mazo ({room.deckCount ?? room.deck.length})</span>
            </div>

            <div className="pile-column">
              <div
                className={`drop-zone pile-slot ${selectedDiscard ? 'pile-selected' : ''} ${mustDecideOnOffer ? 'offer-active-ring' : ''} ${dragOverZone === 'discard' ? 'drop-active' : ''}`}
                onDragOver={(e) => handleDragOver(e, 'discard')}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, 'discard')}
              >
                {room.discard.length === 0 ? (
                  <span className="empty-pile-label">Pozo vacío</span>
                ) : (
                  <AnimatePresence>
                    {room.discard.slice(-3).map((card, i, arr) => {
                      const isTop = i === arr.length - 1;
                      return (
                        <PlayingCard
                          key={card.id}
                          card={card}
                          selected={isTop && selectedDiscard}
                          highlighted={isTop && isMyTurn && !room.mustDiscard && isDiscardOpen}
                          rotation={isTop && selectedDiscard ? 0 : getCardRotation(card.id)}
                          style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            zIndex: i + 1,
                            opacity: isTop && !isDiscardOpen && room.gameMode === 'classic' ? 0.58 : 1
                          }}
                          onDragStart={isTop && isDiscardOpen && !isSpectator ? (e) => handleDragStart(e, card, 'discard') : undefined}
                          onClick={isTop && !isSpectator ? () => {
                            if (!isMyTurn) {
                              playSfx('error');
                              return addToast('Espera tu turno para usar el pozo.', 'info');
                            }
                            if (room.mustDiscard) {
                              playSfx('error');
                              return addToast('Primero descarta 1 carta de tu mano.', 'warning');
                            }
                            if (room.gameMode === 'classic' && !isDiscardOpen) {
                              playSfx('error');
                              return addToast('Esa carta ya fue cerrada por todos. Roba del Mazo.', 'info');
                            }
                            playSfx('select');
                            setSelectedDiscard((prev) => !prev);
                          } : undefined}
                        />
                      );
                    })}
                  </AnimatePresence>
                )}
              </div>
              <span className="pile-caption">
                {selectedDiscard
                  ? 'Pozo seleccionado ✓'
                  : mustDecideOnOffer
                    ? 'Carta activa (jugar o pasar)'
                    : topDiscard && !isDiscardOpen && room.gameMode === 'classic'
                      ? 'Pozo (cerrada)'
                      : `Pozo (${room.discard.length})`}
              </span>
            </div>
          </div>

          {!isSpectator && (
            <div
              className={`melds-area glass ${dragOverZone === 'table-new' ? 'drop-active' : ''}`}
              onDragOver={(e) => handleDragOver(e, 'table-new')}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, 'table-new')}
            >
              <div className="melds-header">
                <span>
                  <Layers size={15} /> Tus Juegos en Mesa
                  {isMyTurn && myTableGroups.length > 0 && (
                    <span className="remeld-hint">• Toca cartas en mesa para reacomodar</span>
                  )}
                </span>
                <span className={`count-chip score-chip ${myTableCount >= nearWinTarget ? 'near-win-chip' : ''}`}>
                  {myTableCount} / {winTarget} cartas {myTableCount >= nearWinTarget ? '🔥 ¡A nada!' : 'para ganar'}
                </span>
              </div>

              {myTableGroups.length === 0 ? (
                <div className="empty-melds-hint">
                  {room.phase === 'lobby'
                    ? 'Pulsa "Repartir" en la barra superior para iniciar la partida.'
                    : 'Selecciona 3 o más cartas que formen Tercia o Corrida (puedes incluir la carta del Pozo) y pulsa "Bajar Juego".'}
                </div>
              ) : (
                <div className="melds-list">
                  {myTableGroups.map((group) => {
                    const idx = group.tableIdx;
                    const canExtendThis = canTargetGroupWithCandidate(group, singleExtendCandidate);
                    return (
                      <motion.div
                        layout
                        key={`my-meld-${idx}`}
                        className={`meld-group my-meld ${canExtendThis ? 'meld-extendable' : ''} ${dragOverZone === `table-${idx}` ? 'drop-active' : ''}`}
                        onDragOver={(e) => handleDragOver(e, `table-${idx}`)}
                        onDragLeave={handleDragLeave}
                        onDrop={(e) => handleDrop(e, `table-${idx}`)}
                      >
                        <div className="meld-top-row">
                          <span className="meld-tag">
                            {group.type === 'tercia' ? 'Tercia' : group.type === 'corrida' ? 'Corrida' : 'Grupo'}
                          </span>
                          {canExtendThis && (
                            <button
                              className="extend-mini-btn"
                              onClick={() => handleExtendMeld(idx)}
                              title="Añadir carta seleccionada a este juego"
                            >
                              <Plus size={13} /> Añadir
                            </button>
                          )}
                        </div>
                        <div className="meld-cards-row">
                          <AnimatePresence>
                            {group.cards.map((card) => (
                              <PlayingCard
                                key={card.id}
                                card={card}
                                compact={true}
                                selected={selectedTableIds.includes(card.id)}
                                onClick={() => toggleTableCardSelection(card.id)}
                                onDragStart={(e) => handleDragStart(e, card, `table-${idx}`)}
                              />
                            ))}
                          </AnimatePresence>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </main>

        {/* ACTION BAR */}
        {!isSpectator && room.phase === 'playing' && !room.winner && (
          <div className="action-bar glass">
            {conquianCheck.valid && (
              <button className="btn btn-gold pulse-btn" onClick={handleDeclareConquian}>
                <Trophy size={16} />
                ¡CONQUIÁN! (Ganar)
              </button>
            )}

            <button
              className="btn btn-emerald"
              onClick={handleSubmitMeld}
              disabled={!canSubmitMeld}
              style={{ opacity: canSubmitMeld ? 1 : 0.45 }}
            >
              <Layers size={16} />
              {meldCheck.valid
                ? (selectedTableCards.length > 0
                  ? `Reacomodar ${meldCheck.type === 'tercia' ? 'Tercia' : 'Corrida'}`
                  : `Bajar ${meldCheck.type === 'tercia' ? 'Tercia' : 'Corrida'}`)
                : 'Bajar Juego'}
            </button>

            {matchingOwnExtendIdx !== -1 && (
              <button className="btn btn-gold" onClick={() => handleExtendMeld(matchingOwnExtendIdx)}>
                <Plus size={16} /> Añadir a Mi Juego
              </button>
            )}

            {matchingOppForce && (
              <button
                className="btn btn-amber pulse-btn"
                onClick={() => handleExtendMeld(matchingOppForce.idx, oppForceCandidate)}
                title="Mete esta carta en el juego de tu rival para obligarlo a descartar"
              >
                <Zap size={16} /> Forzar en {matchingOppForce.ownerName}
              </button>
            )}

            <button
              className={`btn ${room.mustDiscard && selectedHandCards.length === 1 ? 'btn-gold pulse-btn' : 'btn-danger-soft'}`}
              onClick={handleDiscardSelected}
              disabled={!isMyTurn || selectedHandCards.length !== 1}
              style={{ opacity: isMyTurn && selectedHandCards.length === 1 ? 1 : 0.45 }}
            >
              Descartar al Pozo
            </button>

            <button
              className="btn"
              onClick={handleDrawFromDeck}
              disabled={!canDrawDeck}
              style={{ opacity: canDrawDeck ? 1 : 0.45 }}
            >
              Robar Mazo
            </button>

            <button
              className={`btn ${mustDecideOnOffer ? 'btn-gold pulse-btn' : 'btn-amber'}`}
              onClick={handlePassTurn}
              disabled={!canPassTurn}
              style={{ opacity: canPassTurn ? 1 : 0.45 }}
            >
              <SkipForward size={16} /> {mustDecideOnOffer ? 'Pasar Carta' : 'Pasar Turno'}
            </button>

            {room.gameMode === 'classic' && (
              <button
                className="btn btn-ghost"
                onClick={handleHint}
                disabled={!isMyTurn || room.mustDiscard}
                style={{ opacity: isMyTurn && !room.mustDiscard ? 1 : 0.45 }}
                title="Buscar jugada disponible"
              >
                <Lightbulb size={15} color="#fbbf24" /> Pista
              </button>
            )}

            {(selectedHandIds.length > 0 || selectedTableIds.length > 0 || selectedDiscard) && (
              <button
                className="btn btn-ghost"
                onClick={() => {
                  setSelectedHandIds([]);
                  setSelectedTableIds([]);
                  setSelectedDiscard(false);
                }}
              >
                <RotateCcw size={15} /> Limpiar ({combinedSelection.length})
              </button>
            )}
          </div>
        )}

        {/* PLAYER HAND OR SPECTATOR BANNER */}
        {isSpectator ? (
          <section className="player-area glass" style={{ textAlign: 'center', padding: '14px' }}>
            <strong style={{ color: '#fbbf24' }}>👁️ Estás viendo esta partida en vivo como Espectador</strong>
            <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Las cartas privadas permanecen ocultas hasta el final de la ronda. Puedes usar el Chat rápido o ver el Historial.
            </p>
          </section>
        ) : (
          <section
            className={`player-area glass ${dragOverZone === 'hand' ? 'drop-active' : ''}`}
            onDragOver={(e) => handleDragOver(e, 'hand')}
            onDragLeave={handleDragLeave}
            onDrop={(e) => handleDrop(e, 'hand')}
          >
            <div className="player-area-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0, fontSize: '1.05rem' }}>Tu Mano ({me?.name})</h3>
                <span className="count-chip">{me?.hand?.length || 0} cartas</span>
                {(selectedHandIds.length > 0 || selectedTableIds.length > 0) && (
                  <span className="count-chip selected-chip">
                    {selectedHandIds.length + selectedTableIds.length} seleccionada{(selectedHandIds.length + selectedTableIds.length) > 1 ? 's' : ''}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div className="reaction-bar" aria-label="Reacciones rápidas">
                  {REACTION_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      className="reaction-btn"
                      onClick={() => handleSendReaction(emoji)}
                      title={`Enviar ${emoji}`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <button
                  className="sort-btn"
                  onClick={() => setSortMode((m) => (m === 'suit' ? 'value' : 'suit'))}
                  title="Cambiar orden de cartas"
                >
                  <ArrowDownUp size={14} />
                  Orden: {sortMode === 'suit' ? 'Palo' : 'Valor'}
                </button>
              </div>
            </div>

            {room.phase === 'exchange' && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="exchange-banner"
              >
                {effectiveMyId && !room.exchangeSelections?.[effectiveMyId] ? (
                  <span>🔄 <strong>Intercambio inicial:</strong> Toca 1 carta de tu mano para pasarla a la derecha</span>
                ) : (
                  <span>⏳ Carta elegida. Esperando al resto de la mesa...</span>
                )}
              </motion.div>
            )}

            <div className="hand-container conquian-hand">
              <AnimatePresence>
                {sortedHand.map((card, i) => {
                  const isSelectedForExchange =
                    room.phase === 'exchange' && Boolean(effectiveMyId && room.exchangeSelections?.[effectiveMyId] === card.id);
                  const isSelected = selectedHandIds.includes(card.id) || isSelectedForExchange;
                  const mid = (sortedHand.length - 1) / 2;
                  const fanAngle = sortedHand.length > 1 ? (i - mid) * 1.6 : 0;

                  return (
                    <PlayingCard
                      key={card.id}
                      card={card}
                      selected={isSelected}
                      dealIndex={i}
                      fanAngle={fanAngle}
                      disabled={
                        room.phase === 'exchange' &&
                        Boolean(effectiveMyId && room.exchangeSelections?.[effectiveMyId]) &&
                        !isSelectedForExchange
                      }
                      style={{ zIndex: isSelected ? 50 + i : i + 1 }}
                      onDragStart={(e) => {
                        if (room.phase === 'playing') handleDragStart(e, card, 'hand');
                        else e.preventDefault();
                      }}
                      onClick={() => toggleHandCardSelection(card.id)}
                    />
                  );
                })}
              </AnimatePresence>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
