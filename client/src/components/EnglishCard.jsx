import { motion } from 'framer-motion';
import { ENGLISH_SUIT_META, getRankLabel } from '../utils/englishDeckGames';

const COURT_EMBLEM = {
  11: '⚔', // Jack
  12: '♛', // Queen
  13: '♔'  // King
};

const COURT_TAG = {
  11: 'SOTA',
  12: 'REINA',
  13: 'REY'
};

const ENGLISH_PIP_LAYOUTS = {
  2: [{ x: 50, y: 20 }, { x: 50, y: 80, flip: true }],
  3: [{ x: 50, y: 20 }, { x: 50, y: 50 }, { x: 50, y: 80, flip: true }],
  4: [{ x: 33, y: 21 }, { x: 67, y: 21 }, { x: 33, y: 79, flip: true }, { x: 67, y: 79, flip: true }],
  5: [
    { x: 33, y: 21 }, { x: 67, y: 21 },
    { x: 50, y: 50 },
    { x: 33, y: 79, flip: true }, { x: 67, y: 79, flip: true }
  ],
  6: [
    { x: 33, y: 20 }, { x: 67, y: 20 },
    { x: 33, y: 50 }, { x: 67, y: 50 },
    { x: 33, y: 80, flip: true }, { x: 67, y: 80, flip: true }
  ],
  7: [
    { x: 33, y: 20 }, { x: 67, y: 20 },
    { x: 50, y: 35 },
    { x: 33, y: 50 }, { x: 67, y: 50 },
    { x: 33, y: 80, flip: true }, { x: 67, y: 80, flip: true }
  ],
  8: [
    { x: 33, y: 20 }, { x: 67, y: 20 },
    { x: 50, y: 35 },
    { x: 33, y: 50 }, { x: 67, y: 50 },
    { x: 50, y: 65, flip: true },
    { x: 33, y: 80, flip: true }, { x: 67, y: 80, flip: true }
  ],
  9: [
    { x: 32, y: 17 }, { x: 68, y: 17 },
    { x: 32, y: 39 }, { x: 68, y: 39 },
    { x: 50, y: 50 },
    { x: 32, y: 61, flip: true }, { x: 68, y: 61, flip: true },
    { x: 32, y: 83, flip: true }, { x: 68, y: 83, flip: true }
  ],
  10: [
    { x: 32, y: 17 }, { x: 68, y: 17 },
    { x: 50, y: 28 },
    { x: 32, y: 39 }, { x: 68, y: 39 },
    { x: 32, y: 61, flip: true }, { x: 68, y: 61, flip: true },
    { x: 50, y: 72, flip: true },
    { x: 32, y: 83, flip: true }, { x: 68, y: 83, flip: true }
  ]
};

export const EnglishCard = ({
  card,
  faceDown = false,
  cardBack = 'classic',
  selected = false,
  highlighted = false,
  disabled = false,
  compact = false,
  mini = false,
  dealIndex = 0,
  rotation = 0,
  onClick,
  onDoubleClick,
  style = {}
}) => {
  const isHidden = faceDown || !card || card.hidden;
  const delay = Math.min(dealIndex * 0.032, 0.28);
  const sizeClass = mini ? 'card-mini' : compact ? 'card-compact' : '';

  if (isHidden) {
    return (
      <motion.div
        layout
        initial={{ opacity: 0, scale: 0.8, y: -16 }}
        animate={{ opacity: 1, scale: 1, y: 0, rotate: rotation }}
        exit={{ opacity: 0, scale: 0.78 }}
        transition={{ type: 'spring', stiffness: 320, damping: 22, delay }}
        className={`playing-card facedown back-${cardBack} ${sizeClass} ${highlighted ? 'card-highlighted' : ''}`}
        onClick={!disabled ? onClick : undefined}
        style={{ ...style, cursor: !disabled && onClick ? 'pointer' : 'default' }}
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

  const meta = ENGLISH_SUIT_META[card.suit] || ENGLISH_SUIT_META.spades;
  const rankText = getRankLabel(card.rank);
  const isCourt = card.rank >= 11 && card.rank <= 13;
  const isAce = card.rank === 14;
  const pips = !compact && !mini ? ENGLISH_PIP_LAYOUTS[card.rank] : null;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.84, y: 18, rotateY: 78 }}
      animate={{
        opacity: disabled ? 0.58 : 1,
        scale: selected ? 1.05 : 1,
        y: selected ? -14 : 0,
        rotate: selected ? 0 : rotation,
        rotateY: 0
      }}
      whileHover={!disabled && onClick ? { y: selected ? -18 : -7, scale: 1.04 } : undefined}
      whileTap={!disabled && onClick ? { scale: 0.96 } : undefined}
      exit={{ opacity: 0, scale: 0.8, y: -12 }}
      transition={{ type: 'spring', stiffness: 340, damping: 24, delay }}
      className={`playing-card english-card ${sizeClass} ${selected ? 'card-selected' : ''} ${highlighted ? 'card-highlighted' : ''}`}
      onClick={!disabled ? onClick : undefined}
      onDoubleClick={!disabled ? onDoubleClick : undefined}
      style={{
        ...style,
        cursor: disabled ? 'default' : onClick || onDoubleClick ? 'pointer' : 'default'
      }}
      title={`${rankText} de ${meta.label}`}
    >
      <div className="english-card-sheen" aria-hidden="true" />

      <div className="english-corner top-left" style={{ color: meta.color }}>
        <span className="english-rank">{rankText}</span>
        <span className="english-suit-sm">{meta.symbol}</span>
      </div>

      {isCourt ? (
        <div className="english-center" style={{ color: meta.color }}>
          <div className="english-court-badge" style={{ borderColor: meta.color }}>
            <span className="english-court-icon">{COURT_EMBLEM[card.rank]}</span>
            <span className="english-court-suit">{meta.symbol}</span>
            {!compact && !mini && (
              <span className="english-court-tag">{COURT_TAG[card.rank]}</span>
            )}
          </div>
        </div>
      ) : pips ? (
        <div className="english-pips-area" style={{ color: meta.color }} aria-hidden="true">
          {pips.map((pip, idx) => (
            <span
              key={idx}
              className={`english-pip ${card.rank >= 9 ? 'dense' : ''}`}
              style={{
                left: `${pip.x}%`,
                top: `${pip.y}%`,
                transform: `translate(-50%, -50%) ${pip.flip ? 'rotate(180deg)' : ''}`
              }}
            >
              {meta.symbol}
            </span>
          ))}
        </div>
      ) : (
        <div className="english-center" style={{ color: meta.color }}>
          {isAce && !mini && <span className="english-ace-halo" style={{ borderColor: meta.color }} />}
          <span className={`english-suit-lg ${isAce ? 'ace-suit' : ''}`}>{meta.symbol}</span>
        </div>
      )}

      {!mini && (
        <div className="english-corner bottom-right" style={{ color: meta.color }}>
          <span className="english-rank">{rankText}</span>
          <span className="english-suit-sm">{meta.symbol}</span>
        </div>
      )}
    </motion.div>
  );
};
