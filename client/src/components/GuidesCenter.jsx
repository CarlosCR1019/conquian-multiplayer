import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clock,
  HelpCircle,
  Layers,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Users
} from 'lucide-react';
import { GAME_GUIDES, GAME_GUIDES_LIST } from '../data/gameGuides';

export const GuidesCenter = ({
  initialGameId = 'conquian',
  theme,
  onToggleTheme,
  onBackToHub,
  onPlayGame
}) => {
  const [selectedId, setSelectedId] = useState(
    GAME_GUIDES[initialGameId] ? initialGameId : 'conquian'
  );
  const [catFilter, setCatFilter] = useState('all');

  const activeGuide = GAME_GUIDES[selectedId] || GAME_GUIDES.conquian;

  useEffect(() => {
    if (GAME_GUIDES[initialGameId]) {
      setSelectedId(initialGameId);
    }
  }, [initialGameId]);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = `Guía de ${activeGuide.title} — Salón Clásico`;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('guia', activeGuide.id);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history edge cases
    }
    return () => {
      document.title = prevTitle;
    };
  }, [activeGuide]);

  const filteredList = catFilter === 'all'
    ? GAME_GUIDES_LIST
    : GAME_GUIDES_LIST.filter(g => g.category === catFilter);

  return (
    <div className="app-container" data-theme={theme} data-table="emerald">
      <div className="lobby lobby-scrollable" style={{ alignItems: 'flex-start' }}>
        <div className="lobby-dashboard glass guides-shell">
          <header className="lobby-header">
            <div style={{ textAlign: 'left' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <button className="btn btn-ghost" style={{ padding: '6px 12px' }} onClick={onBackToHub}>
                  <ArrowLeft size={16} /> Volver al Salón
                </button>
                <h1 className="lobby-title" style={{ margin: 0, fontSize: '2rem' }}>
                  📚 Centro de Guías y Reglas
                </h1>
              </div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', marginTop: '6px' }}>
                Instrucciones detalladas, puntuación oficial y estrategia para los 12 juegos de Salón Clásico
              </p>
            </div>
            <button className="icon-btn" onClick={onToggleTheme} title="Cambiar tema">
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </header>

          <div className="hub-tabs">
            {[
              { id: 'all', label: `Todas (${GAME_GUIDES_LIST.length})` },
              { id: 'spanish', label: '🪙 Baraja Española (5)' },
              { id: 'english', label: '♠️ Baraja Inglesa (5)' },
              { id: 'mexican', label: '🇲🇽 Mesa Mexicana (2)' }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                className={`hub-tab ${catFilter === tab.id ? 'active' : ''}`}
                onClick={() => setCatFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="guides-layout">
            <aside className="guides-sidebar" aria-label="Índice de juegos">
              {filteredList.map(g => (
                <button
                  key={g.id}
                  type="button"
                  className={`guide-nav-item ${g.id === activeGuide.id ? 'active' : ''}`}
                  onClick={() => setSelectedId(g.id)}
                >
                  <span style={{ fontSize: '1.25rem' }}>{g.icon}</span>
                  <div style={{ textAlign: 'left', flex: 1 }}>
                    <strong>{g.title}</strong>
                    <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>{g.players}</div>
                  </div>
                </button>
              ))}
            </aside>

            <article className="guide-article glass">
              <div className="guide-article-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ fontSize: '2.5rem' }}>{activeGuide.icon}</span>
                  <div>
                    <h2 style={{ margin: 0, fontFamily: 'Cinzel, serif', fontSize: '1.7rem' }}>
                      Cómo jugar {activeGuide.title}
                    </h2>
                    <p style={{ color: 'var(--text-muted)', marginTop: '4px', fontSize: '0.92rem' }}>
                      {activeGuide.summary}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-gold"
                  onClick={() => onPlayGame(activeGuide.id)}
                >
                  <span>Jugar {activeGuide.title}</span>
                  <ArrowRight size={16} />
                </button>
              </div>

              <div className="guide-meta-strip">
                <span className="count-chip"><Users size={14} /> {activeGuide.players}</span>
                <span className="count-chip"><Layers size={14} /> {activeGuide.deck}</span>
                <span className="count-chip"><Clock size={14} /> {activeGuide.duration}</span>
                <span className="count-chip score-chip">{activeGuide.modeBadge}</span>
              </div>

              <section className="guide-section">
                <h3>1. Objetivo y Preparación</h3>
                <p><strong>Objetivo del juego:</strong> {activeGuide.objective}</p>
                <p style={{ marginTop: '8px' }}><strong>Reparto e inicio:</strong> {activeGuide.setup}</p>
              </section>

              <section className="guide-section">
                <h3>2. Desarrollo del Turno (Paso a Paso)</h3>
                <ol className="guide-steps-ol">
                  {activeGuide.howToPlay.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </section>

              <section className="guide-section">
                <h3>3. Tabla de Puntuación, Pagos o Cartas Especiales</h3>
                <div className="escoba-table-wrap">
                  <table className="guide-table full">
                    <thead>
                      <tr>
                        <th>Elemento / Jugada</th>
                        <th>Valor / Regla</th>
                        <th>Detalle</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeGuide.scoringTable.map((row, idx) => (
                        <tr key={idx}>
                          <td><strong>{row.item}</strong></td>
                          <td className="guide-table-val">{row.value}</td>
                          <td>{row.note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="guide-section">
                <h3><Sparkles size={16} color="#fbbf24" /> 4. Consejos y Estrategia</h3>
                <div className="guide-tips-grid">
                  {activeGuide.proTips.map((tip, idx) => (
                    <div key={idx} className="rule-card">
                      <p>{tip}</p>
                    </div>
                  ))}
                </div>
              </section>

              {activeGuide.faq?.length > 0 && (
                <section className="guide-section">
                  <h3><HelpCircle size={16} color="#60a5fa" /> 5. Preguntas Frecuentes</h3>
                  <div className="guide-faq">
                    {activeGuide.faq.map((f, idx) => (
                      <details key={idx} open={idx === 0} className="guide-faq-item">
                        <summary><strong>{f.q}</strong></summary>
                        <p>{f.a}</p>
                      </details>
                    ))}
                  </div>
                </section>
              )}

              <footer className="site-footer">
                <div>
                  <strong><BookOpen size={14} /> Acerca de Salón Clásico</strong>
                  <p>
                    Salón Clásico reúne juegos de naipes y mesa tradicionales con monedas virtuales recreativas sin valor monetario real ni apuestas con dinero de verdad.
                  </p>
                </div>
                <div>
                  <strong><ShieldCheck size={14} /> Juego Limpio y Privacidad</strong>
                  <p>
                    Tu perfil, racha, XP y preferencias visuales se guardan localmente en tu navegador (<code>localStorage</code>) y las salas multijugador procesan sus mazos exclusivamente en memoria del servidor durante la partida activa.
                  </p>
                </div>
              </footer>
            </article>
          </div>
        </div>
      </div>
    </div>
  );
};
