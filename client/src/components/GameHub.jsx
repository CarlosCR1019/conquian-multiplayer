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

const SPANISH_GAMES = [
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
    badge: '1v1 Online + IA',
    badgeType: 'emerald',
    tags: ['1v1 Online', '3 Niveles IA', 'Suma 15'],
    description: 'Captura cartas sumando exactamente 15 puntos y barre el paño para hacer Escobas.',
    cta: 'Entrar a Escoba'
  },
  {
    id: 'brisca',
    title: 'Brisca',
    icon: '⚔️',
    badge: '¡Nuevo!',
    badgeType: 'emerald',
    tags: ['3 Niveles IA', 'Triunfo', '120 Puntos'],
    description: 'Clásico español de bazas y palo de triunfo. Junta más de 60 puntos para ganar.',
    cta: 'Jugar Brisca'
  },
  {
    id: 'siete',
    title: 'Siete y Medio',
    icon: '🃏',
    badge: 'Express 2.5x',
    badgeType: 'blue',
    tags: ['vs Banca', 'Figuras 0.5', 'Pago 2.5x'],
    description: 'Acércate a 7.5 sin pasarte y vence a la Banca con Siete y Medio Real.',
    cta: 'Jugar Ahora'
  }
];

const ENGLISH_GAMES = [
  {
    id: 'blackjack',
    title: 'Blackjack 21',
    icon: '♠️',
    badge: '¡Nuevo! • Casino',
    badgeType: 'gold',
    tags: ['Ases 1/11', 'Doblar 2x', 'Natural 2.5x'],
    description: 'Alcanza 21 antes que el crupier sin pasarte. Incluye Doblar y Blackjack 3:2.',
    cta: 'Jugar 21'
  },
  {
    id: 'poker',
    title: "Texas Hold'em",
    icon: '🤠',
    badge: '¡Nuevo! • 1v1 IA',
    badgeType: 'emerald',
    tags: ['Heads-Up', '3 Niveles IA', 'Sin Límite'],
    description: 'Duelo de póker No-Limit frente a la IA con ciegas, subidas, All-In y Showdown.',
    cta: 'Ir a la Mesa'
  },
  {
    id: 'videopoker',
    title: 'Video Poker',
    icon: '🎰',
    badge: '¡Nuevo! • 250x',
    badgeType: 'blue',
    tags: ['Jotas o Mejor', 'Guardar Cartas', 'Tabla 250x'],
    description: 'Conserva tus mejores cartas, cambia el resto y cobra premios hasta Escalera Real.',
    cta: 'Jugar Video Poker'
  },
  {
    id: 'solitaire',
    title: 'Solitario Klondike',
    icon: '🂡',
    badge: '¡Nuevo! • Clásico',
    badgeType: 'emerald',
    tags: ['7 Columnas', 'Auto-Base', '+150 🪙'],
    description: 'Ordena las 52 cartas en las 4 bases del As al Rey. Incluye botón Auto-Base.',
    cta: 'Jugar Solitario'
  },
  {
    id: 'hilo',
    title: 'Mayor o Menor',
    icon: '📈',
    badge: '¡Nuevo! • Racha',
    badgeType: 'gold',
    tags: ['Multiplicador Dinámico', 'Hasta 6x', 'Cash-Out'],
    description: 'Adivina si la siguiente carta será mayor o menor, multiplica tu bote y cobra a tiempo.',
    cta: 'Probar Suerte'
  }
];

const UPCOMING_GAMES = [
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
  const [deckFilter, setDeckFilter] = useState('all'); // all | spanish | english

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
            style={{ maxWidth: '450px' }}
          >
            <div className="lobby-emblem">🪙 ♠ ♥ ♦ ♣</div>
            <h1 className="lobby-title" style={{ fontSize: '3rem', marginBottom: '6px' }}>Salón Clásico</h1>
            <p style={{ color: 'var(--text-muted)', marginBottom: '12px' }}>
              9 Juegos de Baraja Española e Inglesa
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

  const renderGameCard = (game) => (
    <motion.div key={game.id} whileHover={{ y: -4 }} className="game-card">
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
        className={`btn ${game.badgeType === 'gold' ? 'btn-gold' : game.badgeType === 'emerald' ? 'btn-emerald' : ''}`}
        style={{ width: '100%', justifyContent: 'center', marginTop: 'auto' }}
        onClick={() => onSelectGame(game.id)}
      >
        <span>{game.cta}</span>
        <ArrowRight size={16} />
      </button>
    </motion.div>
  );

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
                <span className="pill-badge">9 Juegos Disponibles</span>
              </div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', marginTop: '4px' }}>
                Baraja Española e Inglesa — tus monedas, XP y colección se comparten en todo el salón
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

          {/* Deck Filter Tabs */}
          <div className="hub-tabs">
            <button
              type="button"
              className={`hub-tab ${deckFilter === 'all' ? 'active' : ''}`}
              onClick={() => setDeckFilter('all')}
            >
              Todos (9)
            </button>
            <button
              type="button"
              className={`hub-tab ${deckFilter === 'spanish' ? 'active' : ''}`}
              onClick={() => setDeckFilter('spanish')}
            >
              🪙 Baraja Española (4)
            </button>
            <button
              type="button"
              className={`hub-tab ${deckFilter === 'english' ? 'active' : ''}`}
              onClick={() => setDeckFilter('english')}
            >
              ♠️ Baraja Inglesa (5)
            </button>
          </div>

          {(deckFilter === 'all' || deckFilter === 'spanish') && (
            <div className="section-block">
              <div className="section-label">
                <Crown size={15} /> Baraja Española (40 Cartas)
              </div>
              <div className="hub-grid">
                {SPANISH_GAMES.map(renderGameCard)}
              </div>
            </div>
          )}

          {(deckFilter === 'all' || deckFilter === 'english') && (
            <div className="section-block">
              <div className="section-label">
                <span>♠️</span> Baraja Inglesa (52 Cartas)
              </div>
              <div className="hub-grid">
                {ENGLISH_GAMES.map(renderGameCard)}
              </div>
            </div>
          )}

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
