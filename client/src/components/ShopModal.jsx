import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Palette, Sparkles, X } from 'lucide-react';
import { CARD_BACKS, LOTERIA_MARKERS, PROFILE_AVATARS, PROFILE_FRAMES, TABLE_THEMES } from '../utils/gameHelpers';

export const ShopModal = ({
  open,
  onClose,
  coins,
  unlockedItems,
  equippedBack,
  equippedTable,
  equippedAvatar = 'crown',
  equippedFrame = 'classic',
  equippedLoteriaMarker = 'frijol',
  onPurchaseOrEquip
}) => {
  const [tab, setTab] = useState('backs');

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="modal-card glass shop-modal"
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 20 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="rules-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Palette size={22} color="#fbbf24" />
                <h2 style={{ margin: 0, fontSize: '1.4rem' }}>Taller & Colección</h2>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span className="stat-pill coins-pill">
                  <span>🪙</span>
                  <strong>{coins}</strong>
                </span>
                <button className="ghost-icon-btn" onClick={onClose} aria-label="Cerrar">
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="shop-tabs">
              <button
                type="button"
                className={`shop-tab ${tab === 'backs' ? 'active' : ''}`}
                onClick={() => setTab('backs')}
              >
                🎴 Reversos
              </button>
              <button
                type="button"
                className={`shop-tab ${tab === 'tables' ? 'active' : ''}`}
                onClick={() => setTab('tables')}
              >
                🟩 Tapetes
              </button>
              <button
                type="button"
                className={`shop-tab ${tab === 'profile' ? 'active' : ''}`}
                onClick={() => setTab('profile')}
              >
                👑 Perfil
              </button>
              <button
                type="button"
                className={`shop-tab ${tab === 'loteria' ? 'active' : ''}`}
                onClick={() => setTab('loteria')}
              >
                🫘 Lotería
              </button>
            </div>

            <div className="shop-grid">
              {tab === 'backs' &&
                CARD_BACKS.map((item) => {
                  const owned = item.price === 0 || unlockedItems.includes(`back:${item.id}`);
                  const equipped = equippedBack === item.id;
                  const canAfford = coins >= item.price;

                  return (
                    <div key={item.id} className={`shop-card ${equipped ? 'equipped' : ''}`}>
                      <div className={`shop-back-preview back-${item.id}`}>
                        {item.image && (
                          <img src={item.image} alt={item.name} className="shop-back-img" />
                        )}
                        <span className="shop-badge">{item.badge}</span>
                      </div>

                      <div className="shop-card-body">
                        <strong>{item.name}</strong>
                        <p>{item.description}</p>
                      </div>

                      <button
                        type="button"
                        className={`btn ${equipped ? 'btn-emerald' : owned ? 'btn-ghost' : 'btn-gold'}`}
                        disabled={!owned && !canAfford}
                        style={{ width: '100%', justifyContent: 'center', opacity: !owned && !canAfford ? 0.5 : 1 }}
                        onClick={() => onPurchaseOrEquip('back', item)}
                      >
                        {equipped ? (
                          <><Check size={16} /> Equipado</>
                        ) : owned ? (
                          'Equipar'
                        ) : (
                          <><Sparkles size={15} /> Desbloquear 🪙 {item.price}</>
                        )}
                      </button>
                    </div>
                  );
                })}

              {tab === 'tables' &&
                TABLE_THEMES.map((item) => {
                  const owned = item.price === 0 || unlockedItems.includes(`table:${item.id}`);
                  const equipped = equippedTable === item.id;
                  const canAfford = coins >= item.price;

                  return (
                    <div key={item.id} className={`shop-card ${equipped ? 'equipped' : ''}`}>
                      <div className="shop-table-preview" style={{ background: item.preview }}>
                        <span className="shop-badge">{item.badge}</span>
                      </div>

                      <div className="shop-card-body">
                        <strong>{item.name}</strong>
                        <p>{item.description}</p>
                      </div>

                      <button
                        type="button"
                        className={`btn ${equipped ? 'btn-emerald' : owned ? 'btn-ghost' : 'btn-gold'}`}
                        disabled={!owned && !canAfford}
                        style={{ width: '100%', justifyContent: 'center', opacity: !owned && !canAfford ? 0.5 : 1 }}
                        onClick={() => onPurchaseOrEquip('table', item)}
                      >
                        {equipped ? (
                          <><Check size={16} /> Equipado</>
                        ) : owned ? (
                          'Equipar'
                        ) : (
                          <><Sparkles size={15} /> Desbloquear 🪙 {item.price}</>
                        )}
                      </button>
                    </div>
                  );
                })}

              {tab === 'profile' && [
                ...PROFILE_AVATARS.map((item) => ({ ...item, _kind: 'avatar' })),
                ...PROFILE_FRAMES.map((item) => ({ ...item, _kind: 'frame' }))
              ].map((item) => {
                const owned = item.price === 0 || unlockedItems.includes(`${item._kind}:${item.id}`);
                const equipped = item._kind === 'avatar' ? equippedAvatar === item.id : equippedFrame === item.id;
                const canAfford = coins >= item.price;
                return (
                  <div key={`${item._kind}-${item.id}`} className={`shop-card ${equipped ? 'equipped' : ''}`}>
                    <div className="shop-profile-preview">
                      {item._kind === 'avatar' ? (
                        <div className={`avatar-badge frame-${equippedFrame}`}>{item.emoji}</div>
                      ) : (
                        <div className={`avatar-badge frame-${item.id}`}>👑</div>
                      )}
                      <span className="shop-badge">{item.badge}</span>
                    </div>
                    <div className="shop-card-body">
                      <strong>{item.name}</strong>
                      <p>{item.description}</p>
                    </div>
                    <button
                      type="button"
                      className={`btn ${equipped ? 'btn-emerald' : owned ? 'btn-ghost' : 'btn-gold'}`}
                      disabled={!owned && !canAfford}
                      style={{ width: '100%', justifyContent: 'center', opacity: !owned && !canAfford ? 0.5 : 1 }}
                      onClick={() => onPurchaseOrEquip(item._kind, item)}
                    >
                      {equipped ? <><Check size={16} /> Equipado</> : owned ? 'Equipar' : <><Sparkles size={15} /> 🪙 {item.price}</>}
                    </button>
                  </div>
                );
              })}

              {tab === 'loteria' &&
                LOTERIA_MARKERS.map((item) => {
                  const owned = item.price === 0 || unlockedItems.includes(`marker:${item.id}`);
                  const equipped = equippedLoteriaMarker === item.id;
                  const canAfford = coins >= item.price;
                  return (
                    <div key={item.id} className={`shop-card ${equipped ? 'equipped' : ''}`}>
                      <div className="shop-profile-preview">
                        <span style={{ fontSize: '2.4rem' }}>{item.emoji}</span>
                        <span className="shop-badge">{item.badge}</span>
                      </div>
                      <div className="shop-card-body">
                        <strong>{item.name}</strong>
                        <p>{item.description}</p>
                      </div>
                      <button
                        type="button"
                        className={`btn ${equipped ? 'btn-emerald' : owned ? 'btn-ghost' : 'btn-gold'}`}
                        disabled={!owned && !canAfford}
                        style={{ width: '100%', justifyContent: 'center', opacity: !owned && !canAfford ? 0.5 : 1 }}
                        onClick={() => onPurchaseOrEquip('marker', item)}
                      >
                        {equipped ? <><Check size={16} /> Equipado</> : owned ? 'Equipar' : <><Sparkles size={15} /> 🪙 {item.price}</>}
                      </button>
                    </div>
                  );
                })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
