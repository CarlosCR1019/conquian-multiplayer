import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Bot,
  BookOpen,
  Edit3,
  Flame,
  LogIn,
  Moon,
  Palette,
  Sparkles,
  Star,
  Sun,
  Trophy,
  Volume2,
  VolumeX
} from 'lucide-react';
import { OnlineRoomsPanel } from './OnlineRoomsPanel';
import { CONQUIAN_VARIANTS, DIFFICULTIES, GAME_MODES, PROFILE_AVATARS, getPlayerProgress } from '../utils/gameHelpers';

export const Lobby = ({
  socket,
  playerName,
  onSaveName,
  theme,
  onToggleTheme,
  muted,
  onToggleMute,
  coins,
  stats,
  xp,
  difficulty,
  onSelectDifficulty,
  botCount = 1,
  onSelectBotCount,
  gameMode,
  onSelectGameMode,
  conquianVariant = 'classic9',
  onSelectConquianVariant,
  roomInput,
  onChangeRoomInput,
  onCreateBotMatch,
  onCreateRoom,
  onJoinRoom,
  onOpenRules,
  onOpenShop,
  onBackToHub,
  equippedTable = 'emerald',
  equippedAvatar = 'crown',
  equippedFrame = 'classic'
}) => {
  const avatarEmoji = PROFILE_AVATARS.find((a) => a.id === equippedAvatar)?.emoji || '👑';
  const [tempName, setTempName] = useState(playerName || '');
  const [editingName, setEditingName] = useState(false);

  const progress = getPlayerProgress(xp);
  const selectedDiff = DIFFICULTIES.find(d => d.id === difficulty) || DIFFICULTIES[1];
  const scaledReward = Math.round(selectedDiff.reward * (1 + (botCount - 1) * 0.45));

  const handleConfirmName = () => {
    const trimmed = tempName.trim();
    if (trimmed) {
      onSaveName(trimmed);
      setEditingName(false);
    }
  };

  if (!playerName) {
    return (
      <div className="app-container casino-hub-shell" data-theme={theme} data-table={equippedTable}>
        <div className="lobby">
          <motion.div
            initial={{ opacity: 0.85, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.2 }}
            className="lobby-box glass"
            style={{ maxWidth: '430px' }}
          >
            <div className="lobby-emblem">♦ ♣ ♥ ♠</div>
            <h1 className="lobby-title" style={{ fontSize: '3.2rem', marginBottom: '6px' }}>Conquián</h1>
            <p style={{ color: 'var(--text-muted)', marginBottom: '12px' }}>
              Baraja Española • Estrategia clásica renovada
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <input
                type="text"
                className="input-field"
                placeholder="¿Cuál es tu nombre en la mesa?"
                value={tempName}
                onChange={(e) => setTempName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleConfirmName();
                }}
                style={{ textAlign: 'center', fontSize: '1.15rem' }}
                maxLength={22}
                autoFocus
              />
              <button
                className="btn btn-gold"
                onClick={handleConfirmName}
                style={{ justifyContent: 'center', fontSize: '1.05rem' }}
              >
                <LogIn size={20} />
                Entrar al Salón
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container casino-hub-shell" data-theme={theme} data-table={equippedTable}>
      <div className="lobby lobby-scrollable">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="lobby-dashboard glass"
        >
          {/* Header */}
          <div className="lobby-header">
            <div style={{ textAlign: 'left' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                {onBackToHub && (
                  <button className="btn btn-ghost" style={{ padding: '6px 12px' }} onClick={onBackToHub}>
                    <ArrowLeft size={16} /> Juegos
                  </button>
                )}
                <h1 className="lobby-title" style={{ margin: 0 }}>Conquián</h1>
                <span className="pill-badge">Baraja Española</span>
              </div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', marginTop: '4px' }}>
                Forma 9 cartas en Tercias y Corridas antes que tu rival
              </p>
            </div>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <button className="icon-btn" onClick={onOpenShop} title="Tienda de Reversos y Tapetes">
                <Palette size={18} color="#fbbf24" />
                <span className="hide-xs">Tienda</span>
              </button>
              <button className="icon-btn" onClick={onOpenRules} title="Cómo Jugar">
                <BookOpen size={18} />
                <span className="hide-xs">Reglas</span>
              </button>
              <button className="icon-btn" onClick={onToggleMute} title={muted ? 'Activar Sonido' : 'Silenciar'}>
                {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
              <button
                className="icon-btn"
                onClick={onToggleTheme}
                title={theme === 'dark' ? 'Tema Claro' : 'Tema Oscuro'}
              >
                {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </button>
            </div>
          </div>

          {/* Player Profile & Level Progress */}
          <div className="profile-strip">
            <div className="profile-identity">
              <div className={`avatar-badge frame-${equippedFrame}`} title={playerName}>{avatarEmoji}</div>
              <div style={{ textAlign: 'left', flex: 1 }}>
                {editingName ? (
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    <input
                      type="text"
                      className="input-field"
                      value={tempName}
                      onChange={(e) => setTempName(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleConfirmName()}
                      style={{ padding: '6px 10px', fontSize: '0.95rem', maxWidth: '180px' }}
                      maxLength={22}
                      autoFocus
                    />
                    <button className="btn" style={{ padding: '6px 12px', fontSize: '0.85rem' }} onClick={handleConfirmName}>
                      OK
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <strong style={{ fontSize: '1.1rem', color: 'var(--text-main)' }}>{playerName}</strong>
                    <button
                      className="ghost-icon-btn"
                      onClick={() => {
                        setTempName(playerName);
                        setEditingName(true);
                      }}
                      title="Cambiar nombre"
                    >
                      <Edit3 size={14} />
                    </button>
                  </div>
                )}

                <div className="xp-row">
                  <span className="rank-tag">
                    <Sparkles size={13} /> Nv. {progress.level} • {progress.rank}
                  </span>
                  <span className="xp-numbers">{progress.currentXp} / {progress.nextLevelXp} XP</span>
                </div>
                <div className="xp-bar-track">
                  <motion.div
                    className="xp-bar-fill"
                    initial={{ width: 0 }}
                    animate={{ width: `${progress.percent}%` }}
                    transition={{ duration: 0.6 }}
                  />
                </div>
              </div>
            </div>

            <div className="profile-stats">
              <div className="stat-pill coins-pill">
                <span>🪙</span>
                <strong>{coins}</strong>
              </div>
              <div className="stat-pill" style={{ color: '#10b981' }}>
                <Trophy size={15} />
                <strong>{stats.wins}</strong>
              </div>
              <div className="stat-pill" style={{ color: '#ef4444' }}>
                <span>💀</span>
                <strong>{stats.losses}</strong>
              </div>
              {stats.streak > 0 && (
                <div className="stat-pill" style={{ color: '#f59e0b' }} title="Racha de victorias">
                  <Flame size={15} />
                  <strong>{stats.streak}</strong>
                </div>
              )}
            </div>
          </div>

          {/* Game Mode Switcher */}
          <div className="section-block">
            <div className="section-label">
              ⚖️ Modo de Reglas
            </div>
            <div className="mode-grid">
              {GAME_MODES.map((m) => {
                const active = gameMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={`mode-card ${active ? 'active' : ''}`}
                    onClick={() => onSelectGameMode(m.id)}
                  >
                    <div className="mode-card-title">
                      <span>{m.id === 'classic' ? '👑' : '🧪'} {m.label}</span>
                      {active && <span className="active-dot" />}
                    </div>
                    <p>{m.description}</p>
                  </button>
                );
              })}
            </div>

            {onSelectConquianVariant && (
              <div className="bot-count-selector" style={{ marginTop: '12px' }}>
                <span className="bot-count-label">Modalidad de mano:</span>
                <div className="bot-count-pills">
                  {CONQUIAN_VARIANTS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      className={`bot-count-pill ${conquianVariant === v.id ? 'active' : ''}`}
                      onClick={() => onSelectConquianVariant(v.id)}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* AI Difficulty Levels */}
          <div className="section-block">
            <div className="section-label">
              <Bot size={15} /> Desafío vs Máquina (Elige Nivel)
            </div>
            <div className="difficulty-grid">
              {DIFFICULTIES.map((diff) => {
                const active = difficulty === diff.id;
                return (
                  <motion.button
                    key={diff.id}
                    type="button"
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.98 }}
                    className={`diff-card ${active ? 'active' : ''}`}
                    onClick={() => onSelectDifficulty(diff.id)}
                    style={{ '--diff-color': diff.color }}
                  >
                    <div className="diff-card-header">
                      <span className="diff-title">{diff.avatar} {diff.label}</span>
                      <span className="diff-stars" style={{ color: diff.color }}>
                        {Array.from({ length: diff.stars }).map((_, idx) => (
                          <Star key={idx} size={13} fill={diff.color} />
                        ))}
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

            {onSelectBotCount && (
              <div className="bot-count-selector">
                <span className="bot-count-label">Jugadores en mesa:</span>
                <div className="bot-count-pills">
                  {[
                    { count: 1, label: '1 Bot (Mano a Mano)' },
                    { count: 2, label: '2 Bots (Mesa de 3)' },
                    { count: 3, label: '3 Bots (Mesa de 4)' }
                  ].map((opt) => (
                    <button
                      key={opt.count}
                      type="button"
                      className={`bot-count-pill ${botCount === opt.count ? 'active' : ''}`}
                      onClick={() => onSelectBotCount(opt.count)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              className="btn btn-emerald"
              style={{ width: '100%', justifyContent: 'center', marginTop: '12px', fontSize: '1.05rem' }}
              onClick={onCreateBotMatch}
            >
              <Bot size={20} />
              {botCount === 1
                ? `Jugar vs ${selectedDiff.botName} (${selectedDiff.label}) · 🪙 ${scaledReward}`
                : `Jugar Mesa de ${botCount + 1} vs ${botCount} Bots (${selectedDiff.label}) · 🪙 ${scaledReward}`}
            </button>
          </div>

          {/* Multiplayer Online Rooms */}
          <div className="section-block">
            <OnlineRoomsPanel
              socket={socket}
              gameType="conquian"
              maxPlayersOptions={[2, 3, 4]}
              defaultMaxPlayers={2}
              onCreateOnlineRoom={onCreateRoom}
              onJoinOnlineRoom={onJoinRoom}
              roomInput={roomInput}
              onChangeRoomInput={onChangeRoomInput}
              allowTurnTimer={true}
              allowSeries={true}
            />
          </div>
        </motion.div>
      </div>
    </div>
  );
};
