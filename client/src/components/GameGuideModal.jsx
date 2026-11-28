import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, Clock, Layers, Sparkles, Users, X } from 'lucide-react';
import { GAME_GUIDES } from '../data/gameGuides';

export const GameGuideModal = ({ gameId, open, onClose, onOpenFullGuide }) => {
  const guide = GAME_GUIDES[gameId];
  if (!open || !guide) return null;

  return (
    <AnimatePresence>
      <motion.div
        className="modal-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.div
          className="modal-card glass rules-modal guide-modal"
          initial={{ opacity: 0, scale: 0.92, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, y: 18 }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="rules-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '1.7rem' }}>{guide.icon}</span>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.4rem' }}>Guía de {guide.title}</h2>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {guide.categoryLabel} · {guide.modeBadge}
                </span>
              </div>
            </div>
            <button className="ghost-icon-btn" onClick={onClose} aria-label="Cerrar">
              <X size={20} />
            </button>
          </div>

          <div className="guide-meta-strip">
            <span className="count-chip"><Users size={13} /> {guide.players}</span>
            <span className="count-chip"><Layers size={13} /> {guide.deck}</span>
            <span className="count-chip"><Clock size={13} /> {guide.duration}</span>
          </div>

          <div className="guide-modal-body">
            <div className="rule-card">
              <h4>Objetivo y Preparación</h4>
              <p><strong>Objetivo:</strong> {guide.objective}</p>
              <p style={{ marginTop: '6px' }}><strong>Inicio:</strong> {guide.setup}</p>
            </div>

            <div className="rule-card">
              <h4>Cómo Jugar Paso a Paso</h4>
              <ol className="guide-steps-ol">
                {guide.howToPlay.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>

            {guide.scoringTable?.length > 0 && (
              <div className="rule-card">
                <h4>Reglas Especiales y Puntuación</h4>
                <table className="guide-table">
                  <tbody>
                    {guide.scoringTable.map((row, idx) => (
                      <tr key={idx}>
                        <td><strong>{row.item}</strong></td>
                        <td className="guide-table-val">{row.value}</td>
                        <td>{row.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {guide.proTips?.length > 0 && (
              <div className="rule-card">
                <h4><Sparkles size={14} color="#fbbf24" /> Consejos de Estrategia</h4>
                <ul>
                  {guide.proTips.map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div style={{ marginTop: '14px', display: 'flex', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
            {onOpenFullGuide && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  onClose();
                  onOpenFullGuide(guide.id);
                }}
              >
                <BookOpen size={16} /> Abrir en Centro de Guías
              </button>
            )}
            <button type="button" className="btn btn-gold" style={{ marginLeft: 'auto' }} onClick={onClose}>
              ¡Entendido, a jugar!
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
