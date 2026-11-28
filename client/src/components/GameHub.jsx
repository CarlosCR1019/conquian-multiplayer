import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Clock,
  Crown,
  Edit3,
  Flame,
  LogIn,
  Moon,
  Palette,
  Sparkles,
  Sun,
  Trophy,
  Volume2,
  VolumeX
} from 'lucide-react';
import { getPlayerProgress } from '../utils/gameHelpers';

const PLAYABLE_GAMES = [
  {
    id: 'conquian',
    title: 'Conquián',
    icon: '👑',
    badge: 'Clásico • Popular',
    badgeType: 'gold',
    tags: ['1v1 Online', '3 Niveles IA', 'Reacomodo'],
    description: 'Forma Tercias y Corridas hasta reunir 9 cartas válidas en mesa antes que tu rival.',
    cta: 'Entrar a Conquián'
  },
  {
    id: 'escoba',
    title: 'Escoba del 15',
    icon: '🧹',
    badge: '¡Nuevo!',
    badgeType: 'emerald',
    tags: ['1v1 Online', '3 Niveles IA', 'Suma 15'],
    description: 'Captura cartas de la mesa sumando exactamente 15 puntos y barre el paño para hacer Escobas.',
    cta: 'Entrar a Escoba'
  },
  {
    id: 'siete',
    title: 'Siete y Medio',
    icon: '🃏',
    badge: '¡Nuevo! • Express',
    badgeType: 'blue',
    tags: ['vs Banca', 'Apuestas 2.5x', 'Partida Rápida'],
    description: 'Acércate a 7.5 sin pasarte usando figuras de medio punto y vence a la Banca.',
    cta: 'Jugar Ahora'
  }
];

const UPCOMING_GAMES = [
  {
    id: 'brisca',
    title: 'Brisca',
    icon: '⚔️',
    subtitle: 'Bazas y Palo de Triunfo',
    description: 'Estrategia clásica española por puntos y arrastre.'
  },
  {
    id: 'domino',
    title: 'Dominó Mexicano',
    icon: '🁣',
    subtitle: 'Doble 6 • Tradicional',
    description: 'Acomoda fichas en cadena y cierra la mesa.'
  },
  {
    id: 'loteria',
    title: 'Lotería Mexicana',
    icon: '🎺',
    subtitle: 'Modo Fiesta • Tablas',
    description: 'Cantador en vivo para jugar en grupo por código.'
  }
];

export const GameHub = ({
  playerName,
  onSaveName,
  theme,
  onToggleTheme,
  muted,
  onToggleMute,
  coins,
  stats,
  xp,
  onSelectGame,
  onOpenShop,
  equippedTable = 'emerald',
  onNotifyComingSoon
}) => {
  const [tempName, setTempName] = useState(playerName || '');
  const [editingName, setEditingName] = useState(false);

  const progress = getPlayerProgress(xp);

  const handleConfirmName = () => {
    const trimmed = tempName.trim();
    if (trimmed) {
      onSaveName(trimmed);
      setEditingName(false);
    }
  };

  if (!playerName) {
    return (
      <div className="app-container" data-theme={theme} data-table={equippedTable}>
        <div className="lobby">
          <motion.div
            initial={{ opacity: 0.85, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.2 }}
            className="lobby-box glass"
            style={{ maxWidth: '440px' }}
          >
            <div className="lobby-emblem">🪙 🏆 ⚔️ 🌿</div>
            <h1 className="lobby-title" style={{ fontSize: '3rem', marginBottom: '6px' }}>Salón Clásico</h1>
            <p style={{ color: 'var(--text-muted)', marginBottom: '12px' }}>
              Conquián • Escoba del 15 • Siete y Medio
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
    <div className="app-container" data-theme={theme} data-table={equippedTable}>
      <div className="lobby lobby-scrollable">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28 }}
          className="lobby-dashboard glass hub-dashboard"
        >
          {/* Header */}
          <div className="lobby-header">
            <div style={{ textAlign: 'left' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <h1 className="lobby-title" style={{ margin: 0 }}>Salón Clásico</h1>
                <span className="pill-badge">Baraja Española</span>
              </div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', marginTop: '4px' }}>
                Elige un juego de mesa — tus monedas, XP y colección se comparten en todo el salón
              </p>
            </div>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <button className="icon-btn" onClick={onOpenShop} title="Tienda de Reversos y Tapetes">
                <Palette size={18} color="#fbbf24" />
                <span className="hide-xs">Tienda</span>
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

          {/* Unified Player Profile */}
          <div className="profile-strip">
            <div className="profile-identity">
              <div className="avatar-badge">{playerName.charAt(0).toUpperCase()}</div>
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

          {/* Playable Games */}
          <div className="section-block">
            <div className="section-label">
              <Crown size={15} /> Juegos Disponibles
            </div>
            <div className="hub-grid">
              {PLAYABLE_GAMES.map((game) => (
                <motion.div
                  key={game.id}
                  whileHover={{ y: -4 }}
                  className="game-card"
                >
                  <div className="game-card-top">
                    <span className="game-card-icon">{game.icon}</span>
                    <span className={`game-badge game-badge-${game.badgeType}`}>{game.badge}</span>
                  </div>

                  <h3 className="game-card-title">{game.title}</h3>
                  <p className="game-card-desc">{game.description}</p>

                  <div className="game-tags">
                    {game.tags.map((tag) => (
                      <span key={tag} className="count-chip">{tag}</span>
                    ))}
                  </div>

                  <button
                    type="button"
                    className={`btn ${game.id === 'conquian' ? 'btn-gold' : game.id === 'escoba' ? 'btn-emerald' : ''}`}
                    style={{ width: '100%', justifyContent: 'center', marginTop: 'auto' }}
                    onClick={() => onSelectGame(game.id)}
                  >
                    <span>{game.cta}</span>
                    <ArrowRight size={16} />
                  </button>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Upcoming Games */}
          <div className="section-block">
            <div className="section-label">
              <Clock size={15} /> Próximamente en el Salón
            </div>
            <div className="hub-upcoming-grid">
              {UPCOMING_GAMES.map((game) => (
                <button
                  key={game.id}
                  type="button"
                  className="game-card-coming"
                  onClick={() => onNotifyComingSoon?.(game.title)}
                >
                  <div className="coming-header">
                    <span style={{ fontSize: '1.35rem' }}>{game.icon}</span>
                    <div>
                      <strong>{game.title}</strong>
                      <div className="coming-sub">{game.subtitle}</div>
                    </div>
                    <span className="coming-pill">Pronto</span>
                  </div>
                  <p>{game.description}</p>
                </button>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
