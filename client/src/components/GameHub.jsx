import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Crown,
  Edit3,
  Flame,
  Globe,
  LogIn,
  Moon,
  Music,
  Palette,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  Trophy,
  Volume2,
  VolumeX
} from 'lucide-react';
import { PROFILE_AVATARS, getPlayerProgress } from '../utils/gameHelpers';
import { OnlineRoomsPanel } from './OnlineRoomsPanel';

const SPANISH_GAMES = [
  {
    id: 'conquian',
    title: 'Conquián',
    icon: '👑',
    badge: 'Salas 2–4P • Popular',
    badgeType: 'gold',
    tags: ['Salas 2–4P', '1 a 3 Bots', 'Reacomodo'],
    description: 'Forma Tercias y Corridas hasta reunir 9 cartas válidas en mesa antes que tus rivales.',
    cta: 'Entrar a Conquián'
  },
  {
    id: 'escoba',
    title: 'Escoba del 15',
    icon: '🧹',
    badge: 'Salas 2–4P • Online',
    badgeType: 'emerald',
    tags: ['Salas 2–4P', '1 a 3 Bots', 'Suma 15'],
    description: 'Captura cartas sumando exactamente 15 puntos y barre el paño para hacer Escobas.',
    cta: 'Entrar a Escoba'
  },
  {
    id: 'brisca',
    title: 'Brisca',
    icon: '⚔️',
    badge: 'Salas 2–4P • Triunfo',
    badgeType: 'emerald',
    tags: ['Salas 2–4P', '1 a 3 Bots', '120 Puntos'],
    description: 'Clásico español de bazas y palo de triunfo. Vence a la mesa sumando más puntos.',
    cta: 'Jugar Brisca'
  },
  {
    id: 'siete',
    title: 'Siete y Medio',
    icon: '🃏',
    badge: '1–4P • 2.5x',
    badgeType: 'blue',
    tags: ['1 a 4 Jugadores', 'Figuras 0.5', 'Pago 2.5x'],
    description: 'Acércate a 7.5 sin pasarte: juega solo o añade amigos y bots en la misma mesa.',
    cta: 'Jugar Ahora'
  },
  {
    id: 'burro',
    title: 'Burro Castigado',
    icon: '🐴',
    badge: '¡Nuevo! • Solo Local',
    badgeType: 'gold',
    tags: ['Solo Local', '2 a 8 Jugadores', 'Con Castigos'],
    description: 'Pasa el dispositivo entre amigos, evita juntar B-U-R-R-O y cumple los retos de la mesa.',
    cta: 'Jugar en Local'
  }
];

const ENGLISH_GAMES = [
  {
    id: 'blackjack',
    title: 'Blackjack 21',
    icon: '♠️',
    badge: '1–4P • Split ✂️',
    badgeType: 'gold',
    tags: ['Dividir Pares', 'Doblar 2x', '1 a 4 Jugadores'],
    description: 'Alcanza 21 antes que el crupier: divide pares, dobla tu apuesta y suma amigos o bots.',
    cta: 'Jugar 21'
  },
  {
    id: 'poker',
    title: "Texas Hold'em",
    icon: '🤠',
    badge: 'Salas 2–6P • IA',
    badgeType: 'emerald',
    tags: ['Salas 2–6P', '1 a 5 Bots', 'Sin Límite'],
    description: 'Mesa de póker No-Limit hasta 6 jugadores online o frente a bots con ciegas y Showdown.',
    cta: 'Ir a la Mesa'
  },
  {
    id: 'videopoker',
    title: 'Video Poker',
    icon: '🎰',
    badge: '1–4P • 250x',
    badgeType: 'blue',
    tags: ['1 a 4 Jugadores', 'Guardar Cartas', 'Tabla 250x'],
    description: 'Conserva tus mejores cartas, compite en mesa hasta 4P y cobra hasta Escalera Real.',
    cta: 'Jugar Video Poker'
  },
  {
    id: 'solitaire',
    title: 'Solitario Klondike',
    icon: '🂡',
    badge: '1–4P • Duelo',
    badgeType: 'emerald',
    tags: ['Misma Baraja', 'Carrera vs Bots', '+150 🪙'],
    description: 'Ordena las 52 cartas solo, en duelo por turnos con la misma baraja o en carrera contra bots.',
    cta: 'Jugar Solitario'
  },
  {
    id: 'hilo',
    title: 'Mayor o Menor',
    icon: '📈',
    badge: '1–6P • 6x',
    badgeType: 'gold',
    tags: ['1 a 6 Jugadores', 'Hasta 6x', 'Duelo de Racha'],
    description: 'Adivina Mayor o Menor solo o compite en turnos contra amigos y bots por el mejor bote.',
    cta: 'Probar Suerte'
  }
];

const MEXICAN_GAMES = [
  {
    id: 'domino',
    title: 'Dominó Mexicano',
    icon: '🁣',
    badge: 'Salas 2–4P • Bots',
    badgeType: 'gold',
    tags: ['Salas 2–4P', '1 a 3 Bots', 'Juego Trancado'],
    description: 'Acomoda fichas en cadena desde la mula más alta o gana por menos puntos si se tranca.',
    cta: 'Jugar Dominó'
  },
  {
    id: 'loteria',
    title: 'Lotería Mexicana',
    icon: '🎺',
    badge: 'Salas 2–8P • Bots',
    badgeType: 'emerald',
    tags: ['Salas 2–8P', 'Voz Cantador', '4 Modos'],
    description: 'Pon tus frijolitos al ritmo del cantador y grita ¡Lotería! en salas hasta 8 jugadores.',
    cta: '¡Corre y se va!'
  }
];

export const GameHub = ({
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
  roomInput = '',
  onChangeRoomInput,
  onJoinOnlineRoom,
  onSelectGame,
  onOpenGuide,
  onOpenGuidesCenter,
  onOpenShop,
  onOpenMusic,
  onOpenChallenges,
  onOpenLeaderboard,
  unclaimedChallenges = 0,
  equippedTable = 'emerald',
  equippedAvatar = 'crown',
  equippedFrame = 'classic'
}) => {
  const [tempName, setTempName] = useState(playerName || '');
  const [editingName, setEditingName] = useState(false);
  const [deckFilter, setDeckFilter] = useState('all'); // all | spanish | english | mexican
  const [showOpenRooms, setShowOpenRooms] = useState(false);

  const progress = getPlayerProgress(xp);
  const avatarEmoji = PROFILE_AVATARS.find((a) => a.id === equippedAvatar)?.emoji || '👑';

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
            className="lobby-box glass vip-gate-card"
            style={{ maxWidth: '460px' }}
          >
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <span className="pill-badge">GRAND SALÓN VIP</span>
            </div>
            <div className="lobby-emblem">♠ ♥ ♦ ♣</div>
            <h1 className="lobby-title" style={{ fontSize: '3rem', marginBottom: '4px' }}>Salón Clásico</h1>
            <p style={{ color: 'var(--text-muted)', marginBottom: '12px' }}>
              Mesas Privadas · Baraja Española, Inglesa y Clásicos Mexicanos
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
                Entrar al Casino VIP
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
        <span className="game-card-icon game-card-emblem">{game.icon}</span>
        <span className={`game-badge game-badge-${game.badgeType}`}>{game.badge}</span>
      </div>
      <h3 className="game-card-title">{game.title}</h3>
      <p className="game-card-desc">{game.description}</p>
      <div className="game-tags">
        {game.tags.map((tag) => (
          <span key={tag} className="count-chip">{tag}</span>
        ))}
      </div>
      <div className="game-card-actions">
        <button
          type="button"
          className={`btn ${game.badgeType === 'gold' ? 'btn-gold' : game.badgeType === 'emerald' ? 'btn-emerald' : ''}`}
          style={{ flex: 1, justifyContent: 'center' }}
          onClick={() => onSelectGame(game.id)}
        >
          <span>{game.cta}</span>
          <ArrowRight size={16} />
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          style={{ padding: '10px 12px' }}
          title={`Cómo jugar ${game.title}`}
          onClick={() => onOpenGuide?.(game.id)}
        >
          <BookOpen size={16} />
        </button>
      </div>
    </motion.div>
  );

  return (
    <div className="app-container casino-hub-shell" data-theme={theme} data-table={equippedTable}>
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
                <span className="pill-badge">Grand Casino VIP</span>
              </div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', marginTop: '4px' }}>
                Mesas VIP de Baraja Española, Inglesa y Clásicos Mexicanos — tu ficha, XP y colección se comparten en todo el club
              </p>
            </div>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              {onOpenChallenges && (
                <button
                  type="button"
                  className="icon-btn"
                  onClick={onOpenChallenges}
                  title="Retos Diarios y Rachas"
                  style={{ position: 'relative' }}
                >
                  <Target size={18} color="#f59e0b" />
                  <span className="hide-xs">Retos</span>
                  {unclaimedChallenges > 0 && <span className="nav-alert-dot">{unclaimedChallenges}</span>}
                </button>
              )}
              {onOpenLeaderboard && (
                <button
                  type="button"
                  className="icon-btn"
                  onClick={onOpenLeaderboard}
                  title="Tabla de Líderes y Respaldo con PIN"
                >
                  <Trophy size={18} color="#fbbf24" />
                  <span className="hide-xs">Ranking</span>
                </button>
              )}
              <button
                type="button"
                className={`icon-btn ${showOpenRooms ? 'active-chip' : ''}`}
                onClick={() => setShowOpenRooms((v) => !v)}
                title="Buscar Salas Online o entrar por código"
              >
                <Globe size={18} color="#34d399" />
                <span className="hide-xs">Salas Online</span>
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => onOpenGuidesCenter?.('conquian')}
                title="Centro de Guías y Reglas Completas"
              >
                <BookOpen size={18} color="#60a5fa" />
                <span className="hide-xs">Guías</span>
              </button>
              <button className="icon-btn" onClick={onOpenShop} title="Boutique VIP de Reversos y Tapetes">
                <Palette size={18} color="#fbbf24" />
                <span className="hide-xs">Tienda</span>
              </button>
              <button
                type="button"
                className="icon-btn"
                data-music-trigger="true"
                onClick={onOpenMusic}
                title="Música Lounge Casino VIP"
              >
                <Music size={18} color="#f5d061" />
                <span className="hide-xs">Música</span>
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

          {/* VIP Casino Hero Showcase */}
          <div className="casino-hero-banner">
            <div className="casino-hero-copy">
              <span className="casino-eyebrow">MONTE CARLO · CLUB PRIVÉ</span>
              <h2 className="casino-hero-heading">Mesas VIP de Cartas &amp; Clásicos</h2>
              <p>Acceso directo a las salas privadas de mayor prestigio sin esperar.</p>
            </div>
            <div className="vip-quick-strip">
              <button type="button" className="vip-quick-btn" onClick={() => onSelectGame('conquian')}>
                👑 Conquián
              </button>
              <button type="button" className="vip-quick-btn" onClick={() => onSelectGame('blackjack')}>
                ♠️ Blackjack 21
              </button>
              <button type="button" className="vip-quick-btn" onClick={() => onSelectGame('poker')}>
                🤠 Texas Hold&apos;em
              </button>
              <button type="button" className="vip-quick-btn" onClick={() => onSelectGame('videopoker')}>
                🎰 Video Poker
              </button>
            </div>
          </div>

          {/* Unified Player Profile */}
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
              {(stats.bestStreak || 0) > 0 && (
                <div className="stat-pill" style={{ color: '#a78bfa' }} title="Mejor racha histórica">
                  <span>🏅</span>
                  <strong>{stats.bestStreak}</strong>
                </div>
              )}
            </div>
          </div>

          {showOpenRooms && (
            <OnlineRoomsPanel
              socket={socket}
              gameType={null}
              roomInput={roomInput}
              onChangeRoomInput={onChangeRoomInput}
              onJoinOnlineRoom={onJoinOnlineRoom}
              showCreateControls={false}
            />
          )}

          {/* Deck Filter Tabs */}
          <div className="hub-tabs">
            <button
              type="button"
              className={`hub-tab ${deckFilter === 'all' ? 'active' : ''}`}
              onClick={() => setDeckFilter('all')}
            >
              Todos (12)
            </button>
            <button
              type="button"
              className={`hub-tab ${deckFilter === 'spanish' ? 'active' : ''}`}
              onClick={() => setDeckFilter('spanish')}
            >
              🪙 Baraja Española (5)
            </button>
            <button
              type="button"
              className={`hub-tab ${deckFilter === 'english' ? 'active' : ''}`}
              onClick={() => setDeckFilter('english')}
            >
              ♠️ Baraja Inglesa (5)
            </button>
            <button
              type="button"
              className={`hub-tab ${deckFilter === 'mexican' ? 'active' : ''}`}
              onClick={() => setDeckFilter('mexican')}
            >
              🇲🇽 Mesa Mexicana (2)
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

          {(deckFilter === 'all' || deckFilter === 'mexican') && (
            <div className="section-block">
              <div className="section-label">
                <span>🇲🇽</span> Mesa Tradicional Mexicana
              </div>
              <div className="hub-grid">
                {MEXICAN_GAMES.map(renderGameCard)}
              </div>
            </div>
          )}

          <footer className="site-footer">
            <div>
              <strong><BookOpen size={14} /> Acerca de Salón Clásico</strong>
              <p>
                Colección gratuita de juegos tradicionales de cartas y mesa. Las monedas virtuales se usan únicamente con fines recreativos y no representan dinero real ni apuestas.
              </p>
            </div>
            <div>
              <strong><ShieldCheck size={14} /> Juego Limpio y Privacidad</strong>
              <p>
                Tu perfil, XP y racha se guardan localmente en tu navegador (<code>localStorage</code>). Las salas online se ejecutan en memoria del servidor sin exponer cartas privadas de tus rivales.
              </p>
            </div>
            <div className="site-footer-links">
              <span>¿Necesitas aprender las reglas antes de entrar a una sala?</span>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ padding: '7px 14px', fontSize: '0.84rem' }}
                onClick={() => onOpenGuidesCenter?.('conquian')}
              >
                <BookOpen size={15} /> Abrir Centro de Guías y Reglas (12 juegos)
              </button>
            </div>
          </footer>
        </motion.div>
      </div>
    </div>
  );
};
