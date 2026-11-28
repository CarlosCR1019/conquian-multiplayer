import { motion, AnimatePresence } from 'framer-motion';

const CONFETTI_PIECES = Array.from({ length: 28 }, (_, idx) => ({
  id: idx,
  left: ((idx * 37) % 94) + 3,
  delay: (idx % 7) * 0.08,
  duration: 1.85 + (idx % 5) * 0.32,
  color: ['#fbbf24', '#10b981', '#ef4444', '#60a5fa', '#f472b6'][idx % 5],
  rotate: (idx * 55) % 360,
  driftX: (idx % 2 === 0 ? 1 : -1) * (10 + (idx % 4) * 6)
}));

export const VictoryConfetti = ({ active = true }) => {
  if (!active) return null;
  return (
    <div className="confetti-layer" aria-hidden="true">
      {CONFETTI_PIECES.map((piece) => (
        <motion.span
          key={piece.id}
          className="confetti-piece"
          style={{ left: `${piece.left}%`, backgroundColor: piece.color }}
          initial={{ y: -30, x: 0, opacity: 1, rotate: piece.rotate }}
          animate={{
            y: '105vh',
            x: [0, piece.driftX, -piece.driftX * 0.5, 0],
            opacity: [1, 1, 0],
            rotate: piece.rotate + 380
          }}
          transition={{ duration: piece.duration, delay: piece.delay, repeat: Infinity, ease: 'linear' }}
        />
      ))}
    </div>
  );
};

export const TableStamp = ({ stamp }) => {
  const toneClass = stamp?.tone ? `stamp-${stamp.tone}` : 'stamp-gold';
  return (
    <div className="floating-table-fx" aria-live="polite">
      <AnimatePresence>
        {stamp && (
          <motion.div
            key={stamp.id}
            initial={{ opacity: 0, scale: 0.72, y: 12 }}
            animate={{ opacity: 1, scale: 1.05, y: 0 }}
            exit={{ opacity: 0, scale: 0.88, y: -14 }}
            transition={{ type: 'spring', stiffness: 360, damping: 22 }}
            className={`meld-stamp-banner ${toneClass}`}
          >
            {stamp.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
