import { useId } from 'react';
import { motion } from 'framer-motion';
import { SUIT_META, getCardShortLabel } from '../utils/gameHelpers';

const COURT_RANK_KEY = {
  10: 'sota',
  11: 'caballo',
  12: 'rey'
};

const getSpanishCourtArt = (value, suit) => {
  const rankKey = COURT_RANK_KEY[value];
  if (!rankKey || !suit) return null;
  return `./art/spanish/${rankKey}-${suit}.webp`;
};

export const SuitIcon = ({ suit, size = 44 }) => {
  const uid = useId().replace(/:/g, '');
  const goldId = `goldGrad-${uid}`;
  const cupId = `cupGrad-${uid}`;
  const bladeId = `bladeGrad-${uid}`;
  const woodId = `woodGrad-${uid}`;

  if (suit === 'oros') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ filter: 'drop-shadow(0px 2px 3px rgba(0,0,0,0.22))' }}
      >
        <defs>
          <linearGradient id={goldId} x1="5" y1="5" x2="95" y2="95" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FEF08A" />
            <stop offset="0.5" stopColor="#F59E0B" />
            <stop offset="1" stopColor="#92400E" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r="44" fill={`url(#${goldId})`} stroke="#78350F" strokeWidth="3" />
        <circle cx="50" cy="50" r="34" stroke="#FEF9C3" strokeWidth="2.4" strokeDasharray="5 4" />
        <path d="M50 18 L56 44 L82 50 L56 56 L50 82 L44 56 L18 50 L44 44 Z" fill="#FEF9C3" />
        <circle cx="50" cy="50" r="14" fill="#F59E0B" stroke="#78350F" strokeWidth="2" />
      </svg>
    );
  }

  if (suit === 'copas') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ filter: 'drop-shadow(0px 2px 3px rgba(0,0,0,0.22))' }}
      >
        <defs>
          <linearGradient id={cupId} x1="20" y1="18" x2="80" y2="66" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FCA5A5" />
            <stop offset="0.45" stopColor="#DC2626" />
            <stop offset="1" stopColor="#7F1D1D" />
          </linearGradient>
          <linearGradient id={goldId} x1="30" y1="75" x2="70" y2="95" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FDE68A" />
            <stop offset="1" stopColor="#B45309" />
          </linearGradient>
        </defs>
        <path d="M18 18 C 18 52, 38 62, 50 66 C 62 62, 82 52, 82 18 Z" fill={`url(#${cupId})`} stroke="#7F1D1D" strokeWidth="2.5" />
        <path d="M50 66 L50 85" stroke="#B45309" strokeWidth="7" strokeLinecap="round" />
        <path d="M32 85 L68 85 L74 95 L26 95 Z" fill={`url(#${goldId})`} stroke="#78350F" strokeWidth="2" />
        <path d="M28 26 Q 50 36 72 26" stroke="#FECACA" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </svg>
    );
  }

  if (suit === 'espadas') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ filter: 'drop-shadow(0px 2px 3px rgba(0,0,0,0.22))', transform: 'rotate(38deg)' }}
      >
        <defs>
          <linearGradient id={bladeId} x1="43" y1="8" x2="57" y2="62" gradientUnits="userSpaceOnUse">
            <stop stopColor="#F8FAFC" />
            <stop offset="0.55" stopColor="#CBD5E1" />
            <stop offset="1" stopColor="#475569" />
          </linearGradient>
          <linearGradient id={goldId} x1="28" y1="58" x2="72" y2="70" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FDE68A" />
            <stop offset="1" stopColor="#B45309" />
          </linearGradient>
        </defs>
        <path d="M50 8 L57 20 L55 60 L45 60 L43 20 Z" fill={`url(#${bladeId})`} stroke="#1E293B" strokeWidth="1.5" />
        <path d="M50 10 L50 60" stroke="#94A3B8" strokeWidth="1.5" />
        <path d="M26 59 L74 59 L68 68 L32 68 Z" fill={`url(#${goldId})`} stroke="#78350F" strokeWidth="2" />
        <path d="M45 68 L55 68 L53 88 L47 88 Z" fill="#1E3A8A" stroke="#0F172A" strokeWidth="1.5" />
        <circle cx="50" cy="90" r="6" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1.5" />
      </svg>
    );
  }

  if (suit === 'bastos') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ filter: 'drop-shadow(0px 2px 3px rgba(0,0,0,0.22))', transform: 'rotate(14deg)' }}
      >
        <defs>
          <linearGradient id={woodId} x1="34" y1="10" x2="66" y2="90" gradientUnits="userSpaceOnUse">
            <stop stopColor="#D97706" />
            <stop offset="0.5" stopColor="#92400E" />
            <stop offset="1" stopColor="#451A03" />
          </linearGradient>
        </defs>
        <path d="M41 92 C 37 64, 31 34, 39 12 C 47 6, 61 7, 65 18 C 69 34, 60 64, 59 92 Z" fill={`url(#${woodId})`} stroke="#451A03" strokeWidth="2.5" />
        <path d="M44 24 Q 54 42 44 62" stroke="#78350F" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M55 34 Q 46 52 57 72" stroke="#78350F" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M35 32 Q 18 22 25 11 Z" fill="#22C55E" stroke="#14532D" strokeWidth="1.5" />
        <path d="M64 52 Q 82 42 75 31 Z" fill="#22C55E" stroke="#14532D" strokeWidth="1.5" />
        <path d="M37 72 Q 20 62 27 51 Z" fill="#22C55E" stroke="#14532D" strokeWidth="1.5" />
      </svg>
    );
  }

  return null;
};

// Classic Spanish pip positions (normalized x%, y%, flipped)
const PIP_LAYOUTS = {
  2: [
    { x: 50, y: 24, flip: false },
    { x: 50, y: 76, flip: true }
  ],
  3: [
    { x: 50, y: 20, flip: false },
    { x: 50, y: 50, flip: false },
    { x: 50, y: 80, flip: true }
  ],
  4: [
    { x: 29, y: 24, flip: false },
    { x: 71, y: 24, flip: false },
    { x: 29, y: 76, flip: true },
    { x: 71, y: 76, flip: true }
  ],
  5: [
    { x: 29, y: 22, flip: false },
    { x: 71, y: 22, flip: false },
    { x: 50, y: 50, flip: false },
    { x: 29, y: 78, flip: true },
    { x: 71, y: 78, flip: true }
  ],
  6: [
    { x: 29, y: 20, flip: false },
    { x: 71, y: 20, flip: false },
    { x: 29, y: 50, flip: false },
    { x: 71, y: 50, flip: false },
    { x: 29, y: 80, flip: true },
    { x: 71, y: 80, flip: true }
  ],
  7: [
    { x: 29, y: 18, flip: false },
    { x: 71, y: 18, flip: false },
    { x: 50, y: 36, flip: false },
    { x: 29, y: 54, flip: false },
    { x: 71, y: 54, flip: false },
    { x: 29, y: 82, flip: true },
    { x: 71, y: 82, flip: true }
  ]
};

const PintaBar = ({ cuts, position, color }) => {
  const segments = cuts + 1;
  return (
    <div className={`pinta-bar pinta-${position}`} aria-hidden="true">
      {Array.from({ length: segments }).map((_, i) => (
        <span key={i} className="pinta-seg" style={{ backgroundColor: color }} />
      ))}
    </div>
  );
};

export const PlayingCard = ({
  card,
  faceDown = false,
  cardBack = 'classic',
  selected = false,
  highlighted = false,
  disabled = false,
  compact = false,
  mini = false,
  dealIndex = 0,
  fanAngle = 0,
  rotation = 0,
  onDragStart,
  onClick,
  style = {}
}) => {
  const isHidden = faceDown || !card || card.hidden;
  const delay = Math.min(dealIndex * 0.032, 0.28);
  const sizeClass = mini ? 'card-mini' : compact ? 'card-compact' : '';

  if (isHidden) {
    return (
      <motion.div
        layout
        initial={{ opacity: 0, scale: 0.78, y: -18 }}
        animate={{ opacity: 1, scale: 1, y: 0, rotate: fanAngle || rotation }}
        exit={{ opacity: 0, scale: 0.75 }}
        transition={{ type: 'spring', stiffness: 320, damping: 22, delay }}
        className={`playing-card facedown back-${cardBack} ${sizeClass} ${highlighted ? 'card-highlighted' : ''}`}
        draggable={Boolean(onDragStart) && !disabled}
        onDragStart={onDragStart}
        onClick={onClick}
        style={style}
      >
        {cardBack === 'talavera' && (
          <img
            src="./art/back-talavera.png"
            alt=""
            className="card-back-art"
            draggable={false}
          />
        )}
      </motion.div>
    );
  }

  const suitInfo = SUIT_META[card.suit] || { color: '#1e293b', label: card.suit, pintaCuts: 0 };
  const figureTag = getCardShortLabel(card.value);
  const courtSrc = getSpanishCourtArt(card.value, card.suit);
  const isSmallCard = compact || mini;
  const pips = PIP_LAYOUTS[card.value];
  const targetRotation = selected ? 0 : (fanAngle || rotation);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.82, y: 24, rotateY: 70 }}
      animate={{
        opacity: disabled ? 0.55 : 1,
        scale: selected ? 1.04 : 1,
        y: selected ? -18 : 0,
        rotate: targetRotation,
        rotateY: 0
      }}
      whileHover={!disabled && onClick ? { y: selected ? -22 : -10, scale: 1.05 } : undefined}
      exit={{ opacity: 0, scale: 0.78, y: -16 }}
      transition={{ type: 'spring', stiffness: 340, damping: 24, delay }}
      className={`playing-card spanish-card suit-${card.suit} ${courtSrc ? 'is-court' : ''} ${sizeClass} ${selected ? 'card-selected' : ''} ${highlighted ? 'card-highlighted' : ''}`}
      draggable={Boolean(onDragStart) && !disabled}
      onDragStart={onDragStart}
      onClick={!disabled ? onClick : undefined}
      style={{
        ...style,
        cursor: disabled ? 'default' : onClick || onDragStart ? 'pointer' : 'default'
      }}
      title={`${card.value} de ${suitInfo.label}`}
    >
      {/* Marco interno con pinta española */}
      <div className="spanish-inner-frame">
        <PintaBar cuts={suitInfo.pintaCuts ?? 0} position="top" color={suitInfo.color} />
        <PintaBar cuts={suitInfo.pintaCuts ?? 0} position="bottom" color={suitInfo.color} />
      </div>

      {/* Esquina superior izquierda */}
      <div className="card-corner top-left" style={{ color: suitInfo.color }}>
        <span className="card-value">{card.value}</span>
        {figureTag && !isSmallCard && <span className="card-figure-tag">{figureTag}</span>}
        <span className="card-mini-suit">
          <SuitIcon suit={card.suit} size={mini ? 9 : compact ? 10 : 13} />
        </span>
      </div>

      {/* Centro artístico según carta */}
      {courtSrc ? (
        <div
          className="court-art-wrap"
          style={{
            borderColor: suitInfo.color,
            backgroundColor: '#faf6ee'
          }}
        >
          <img
            src={courtSrc}
            alt={figureTag ? `${figureTag} de ${suitInfo.label}` : ''}
            className="court-art-img"
            draggable={false}
            decoding="async"
          />
          <span className="court-suit-medallion" style={{ borderColor: suitInfo.color }}>
            <SuitIcon suit={card.suit} size={mini ? 12 : compact ? 14 : 18} />
          </span>
        </div>
      ) : !isSmallCard && pips ? (
        <div className="pips-area" aria-hidden="true">
          {pips.map((pip, idx) => (
            <span
              key={idx}
              className="pip-item"
              style={{
                left: `${pip.x}%`,
                top: `${pip.y}%`,
                transform: `translate(-50%, -50%) ${pip.flip ? 'rotate(180deg)' : ''}`
              }}
            >
              <SuitIcon suit={card.suit} size={card.value >= 6 ? 15 : 17} />
            </span>
          ))}
        </div>
      ) : (
        <div className="card-suit">
          {card.value === 1 && !isSmallCard && <span className="ace-halo" style={{ borderColor: suitInfo.color }} />}
          <SuitIcon suit={card.suit} size={mini ? 20 : compact ? 24 : 46} />
        </div>
      )}

      {/* Esquina inferior derecha */}
      <div className="card-corner bottom-right" style={{ color: suitInfo.color }}>
        <span className="card-value">{card.value}</span>
        <span className="card-mini-suit">
          <SuitIcon suit={card.suit} size={mini ? 8 : compact ? 9 : 12} />
        </span>
      </div>
    </motion.div>
  );
};
