import { motion } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Moon,
  Palette,
  Play,
  Sun,
  Trash2,
  UserPlus,
  Users,
  Volume2,
  VolumeX
} from 'lucide-react';
import { TABLE_BOT_ROSTER, buildNextSeat } from '../utils/englishDeckGames';

export const TableSeatsSetup = ({
  title,
  subtitle,
  badgeText = 'Modo Local y Bots',
  maxSeats = 4,
  seats = [],
  onChangeSeats,
  onStart,
  startLabel,
  theme,
  equippedTable = 'emerald',
  coins,
  muted,
  onToggleMute,
  onToggleTheme,
  onOpenShop,
  onOpenGuide,
  onBackToHub,
  allowBots = true,
  allowLocalHumans = true,
  extraSection = null,
  presets = null
}) => {
  const handleAddSeat = (isBot) => {
    if (seats.length >= maxSeats) return;
    onChangeSeats([...seats, buildNextSeat(seats, { isBot })]);
  };

  const handleRenameSeat = (idx, nextName) => {
    onChangeSeats(seats.map((s, i) => (i === idx ? { ...s, name: nextName } : s)));
  };

  const handleToggleType = (idx) => {
    if (idx === 0 || !allowBots || !allowLocalHumans) return;
    onChangeSeats(
      seats.map((s, i) => {
        if (i !== idx) return s;
        const nextIsBot = !s.isBot;
        const defaultName = nextIsBot
          ? (TABLE_BOT_ROSTER[i - 1] || `Bot #${i}`)
          : `Jugador ${i + 1}`;
        return { ...s, isBot: nextIsBot, name: defaultName };
      })
    );
  };

  const handleRemoveSeat = (idx) => {
    if (idx === 0 || seats.length <= 1) return;
    onChangeSeats(seats.filter((_, i) => i !== idx));
  };

  const normalizedSeats = seats.map((s, i) => ({
    ...s,
    name: (s.name || '').trim() || (s.isBot ? (TABLE_BOT_ROSTER[i - 1] || `Bot #${i}`) : `Jugador ${i + 1}`)
  }));

  return (
    <div className="app-container" data-theme={theme} data-table={equippedTable}>
      <div className="lobby lobby-scrollable">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="lobby-dashboard glass"
          style={{ maxWidth: '860px' }}
        >
          <div className="lobby-header">
            <div style={{ textAlign: 'left' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <button className="btn btn-ghost" style={{ padding: '6px 12px' }} onClick={onBackToHub}>
                  <ArrowLeft size={16} /> Juegos
                </button>
                <h1 className="lobby-title" style={{ margin: 0, fontSize: '1.95rem' }}>{title}</h1>
                <span className="pill-badge">{badgeText}</span>
              </div>
              {subtitle && (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '6px' }}>
                  {subtitle}
                </p>
              )}
            </div>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <div className="stat-pill coins-pill"><span>🪙</span><strong>{coins}</strong></div>
              <button className="icon-btn" onClick={onOpenShop} title="Tienda"><Palette size={18} color="#fbbf24" /></button>
              {onOpenGuide && (
                <button className="icon-btn" onClick={onOpenGuide} title="Guía y Reglas"><BookOpen size={18} /></button>
              )}
              <button className="icon-btn" onClick={onToggleMute} title={muted ? 'Activar Sonido' : 'Silenciar'}>
                {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
              <button className="icon-btn" onClick={onToggleTheme} title="Cambiar Tema">
                {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </button>
            </div>
          </div>

          {Array.isArray(presets) && presets.length > 0 && (
            <div className="section-block">
              <div className="section-label">Configuración Rápida de Mesa</div>
              <div className="bot-count-pills">
                {presets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`bot-count-pill ${p.active ? 'active' : ''}`}
                    onClick={() => onChangeSeats(p.buildSeats())}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="section-block">
            <div className="section-label">
              <Users size={15} /> ¿Cuántos jugadores en la mesa? ({seats.length} / {maxSeats})
            </div>

            <div className="burro-roster-editor">
              {seats.map((seat, idx) => (
                <div key={seat.id} className="burro-roster-row">
                  <span className="count-chip">{idx === 0 ? 'Tú' : idx + 1}</span>
                  <input
                    type="text"
                    className="input-field"
                    value={seat.name}
                    maxLength={18}
                    disabled={idx === 0}
                    placeholder={seat.isBot ? `Bot #${idx}` : `Jugador ${idx + 1}`}
                    onChange={(e) => handleRenameSeat(idx, e.target.value)}
                    style={{ flex: 1, padding: '8px 12px', opacity: idx === 0 ? 0.85 : 1 }}
                  />
                  {idx > 0 && allowBots && allowLocalHumans && (
                    <button
                      type="button"
                      className={`bot-count-pill ${seat.isBot ? 'active' : ''}`}
                      onClick={() => handleToggleType(idx)}
                      title="Cambiar entre Humano Local y Bot IA"
                      style={{ whiteSpace: 'nowrap' }}
                    >
                      {seat.isBot ? '🤖 Bot' : '👥 Local'}
                    </button>
                  )}
                  {idx > 0 && (
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => handleRemoveSeat(idx)}
                      title="Quitar asiento"
                    >
                      <Trash2 size={15} color="#f87171" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {seats.length < maxSeats && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '12px' }}>
                {allowLocalHumans && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => handleAddSeat(false)}
                  >
                    <UserPlus size={16} /> + Añadir Jugador Local ({seats.length}/{maxSeats})
                  </button>
                )}
                {allowBots && (
                  <button
                    type="button"
                    className="btn btn-amber"
                    onClick={() => handleAddSeat(true)}
                  >
                    <Bot size={16} /> + Añadir Bot IA ({seats.length}/{maxSeats})
                  </button>
                )}
              </div>
            )}
          </div>

          {extraSection}

          <button
            type="button"
            className="btn btn-gold"
            style={{ width: '100%', justifyContent: 'center', marginTop: '14px', fontSize: '1.05rem' }}
            onClick={() => onStart(normalizedSeats)}
          >
            <Play size={18} />
            {startLabel || `Entrar a la Mesa (${seats.length} ${seats.length === 1 ? 'jugador' : 'jugadores'})`}
          </button>
        </motion.div>
      </div>
    </div>
  );
};
