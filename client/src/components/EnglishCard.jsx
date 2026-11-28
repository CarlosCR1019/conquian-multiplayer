import { motion } from 'framer-motion';
import { ENGLISH_SUIT_META, getRankLabel } from '../utils/englishDeckGames';

const COURT_EMBLEM = {
  11: '⚔', // Jack
  12: '♛', // Queen
  13: '♔'  // King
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
  const delay = Math.min(dealIndex * 0.03, 0.25);
  const sizeClass = mini ? 'card-mini' : compact ? 'card-compact' : '';

  if (isHidden) {
    return (
      <motion.div
        layout
        initial={{ opacity: 0, scale: 0.8, y: -14 }}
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

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.85, y: 16 }}
      animate={{
        opacity: disabled ? 0.55 : 1,
        scale: selected ? 1.04 : 1,
        y: selected ? -14 : 0,
        rotate: selected ? 0 : rotation
      }}
      whileHover={!disabled && onClick ? { y: selected ? -18 : -7, scale: 1.04 } : undefined}
      exit={{ opacity: 0, scale: 0.8 }}
      transition={{ type: 'spring', stiffness: 340, damping: 24, delay }}
      className={`playing-card english-card ${sizeClass} ${selected ? 'card-selected' : ''} ${highlighted ? 'card-highlighted' : ''}`}
      onClick={!disabled ? onClick : undefined}
      onDoubleClick={!disabled ? onDoubleClick : undefined}
      style={{
        ...style,
        cursor: disabled ? 'default' : onClick ? 'pointer' : 'default'
      }}
      title={`${rankText} de ${meta.label}`}
    >
      <div className="english-corner top-left" style={{ color: meta.color }}>
        <span className="english-rank">{rankText}</span>
        <span className="english-suit-sm">{meta.symbol}</span>
      </div>

      <div className="english-center" style={{ color: meta.color }}>
        {isCourt ? (
          <div className="english-court-badge" style={{ borderColor: meta.color }}>
            <span className="english-court-icon">{COURT_EMBLEM[card.rank]}</span>
            <span className="english-court-suit">{meta.symbol}</span>
          </div>
        ) : (
          <span className={`english-suit-lg ${isAce ? 'ace-suit' : ''}`}>{meta.symbol}</span>
        )}
      </div>

      {!mini && (
        <div className="english-corner bottom-right" style={{ color: meta.color }}>
          <span className="english-rank">{rankText}</span>
          <span className="english-suit-sm">{meta.symbol}</span>
        </div>
      )}
    </motion.div>
  );
};
