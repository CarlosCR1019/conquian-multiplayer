import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Coins,
  Moon,
  Palette,
  RotateCcw,
  Star,
  Sun,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { playSfx } from '../audio';
import { EnglishCard } from './EnglishCard';
import { DIFFICULTIES } from '../utils/gameHelpers';
import {
  comparePokerHands,
  createEnglishDeck,
  decideHoldemAIMove,
  evaluateBestPokerHand
} from '../utils/englishDeckGames';

const STARTING_STACK = 500;
const SMALL_BLIND = 10;
const BIG_BLIND = 20;

export const TexasHoldemGame = ({
  playerName,
  theme,
  onToggleTheme,
  muted,
  onToggleMute,
  coins,
  onChangeCoins,
  onRecordGameResult,
  difficulty,
  onSelectDifficulty,
  onOpenShop,
  onBackToHub,
  equippedBack = 'classic',
  equippedTable = 'emerald',
  addToast
}) => {
  const [phase, setPhase] = useState('lobby'); // lobby | betting | showdown | matchOver
  const [street, setStreet] = useState('preflop'); // preflop | flop | turn | river
  const [deck, setDeck] = useState([]);
  const [playerHand, setPlayerHand] = useState([]);
  const [aiHand, setAiHand] = useState([]);
  const [community, setCommunity] = useState([]);
  const [playerStack, setPlayerStack] = useState(STARTING_STACK);
  const [aiStack, setAiStack] = useState(STARTING_STACK);
  const [pot, setPot] = useState(0);
  const [playerBet, setPlayerBet] = useState(0);
  const [aiBet, setAiBet] = useState(0);
  const [turn, setTurn] = useState('player'); // player | ai
  const [raiseAmt, setRaiseAmt] = useState(40);
  const [statusText, setStatusText] = useState('');
  const [handResult, setHandResult] = useState(null);
  const [rulesOpen, setRulesOpen] = useState(false);

  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const selectedDiff = DIFFICULTIES.find(d => d.id === difficulty) || DIFFICULTIES[1];
  const myBestHand = evaluateBestPokerHand([...playerHand, ...community]);

  const startMatch = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const needsRescue = coins < selectedDiff.stake;
    onChangeCoins((prev) => {
      const base = prev < selectedDiff.stake ? prev + 500 : prev;
      return base - selectedDiff.stake;
    });
    if (needsRescue) {
      playSfx('coin');
      addToast?.('¡Rescate del banco! +500 🪙 para entrar a la mesa.', 'success');
    }

    dealNewHand(STARTING_STACK, STARTING_STACK);
  };

  const finishMatchCheck = (nextPStack, nextAStack) => {
    if (nextPStack <= 0 || nextAStack <= 0) {
      const wonMatch = nextAStack <= 0;
      setPhase('matchOver');
      if (wonMatch) {
        onChangeCoins((prev) => prev + selectedDiff.reward);
        playSfx('win');
        onRecordGameResult({ won: true, draw: false, xpGain: selectedDiff.xpWin });
      } else {
        playSfx('lose');
        onRecordGameResult({ won: false, draw: false, xpGain: selectedDiff.xpLoss });
      }
      return true;
    }
    return false;
  };

  const dealNewHand = (pStackVal, aStackVal) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const d = createEnglishDeck();
    const pCards = [d.shift(), d.shift()];
    const aCards = [d.shift(), d.shift()];

    const sb = Math.min(SMALL_BLIND, pStackVal);
    const bb = Math.min(BIG_BLIND, aStackVal);

    setDeck(d);
    setPlayerHand(pCards);
    setAiHand(aCards);
    setCommunity([]);
    setPlayerStack(pStackVal - sb);
    setAiStack(aStackVal - bb);
    setPot(sb + bb);
    setPlayerBet(sb);
    setAiBet(bb);
    setStreet('preflop');
    setHandResult(null);
    setPhase('betting');
    setTurn('player');
    setStatusText(`Preflop: Ciegas ${sb}/${bb}. Tu turno (${bb - sb} para igualar).`);
    playSfx('deal');
  };

  const resolveShowdown = ({
    pCards,
    aCards,
    commCards,
    currPot,
    pStackVal,
    aStackVal,
    foldedBy = null
  }) => {
    setPhase('showdown');
    let nextP = pStackVal;
    let nextA = aStackVal;
    let summary;

    if (foldedBy === 'player') {
      nextA += currPot;
      summary = {
        winner: 'ai',
        title: `Te retiraste — ${selectedDiff.botName} gana $${currPot}`,
        pHandName: myBestHand.name,
        aHandName: 'Oculta'
      };
      playSfx('lose');
    } else if (foldedBy === 'ai') {
      nextP += currPot;
      summary = {
        winner: 'player',
        title: `¡${selectedDiff.botName} se retiró! Ganas el bote ($${currPot})`,
        pHandName: myBestHand.name,
        aHandName: 'Se retiró'
      };
      playSfx('win');
    } else {
      const pEval = evaluateBestPokerHand([...pCards, ...commCards]);
      const aEval = evaluateBestPokerHand([...aCards, ...commCards]);
      const cmp = comparePokerHands(pEval, aEval);

      if (cmp > 0) {
        nextP += currPot;
        summary = {
          winner: 'player',
          title: `¡Ganas $${currPot} con ${pEval.name}!`,
          pHandName: pEval.name,
          aHandName: aEval.name
        };
        playSfx('win');
      } else if (cmp < 0) {
        nextA += currPot;
        summary = {
          winner: 'ai',
          title: `${selectedDiff.botName} gana $${currPot} con ${aEval.name}`,
          pHandName: pEval.name,
          aHandName: aEval.name
        };
        playSfx('lose');
      } else {
        const half = Math.floor(currPot / 2);
        nextP += half;
        nextA += currPot - half;
        summary = {
          winner: 'tie',
          title: `¡Empate! Se reparte el bote ($${currPot})`,
          pHandName: pEval.name,
          aHandName: aEval.name
        };
        playSfx('coin');
      }
    }

    setPlayerStack(nextP);
    setAiStack(nextA);
    setHandResult(summary);
    setStatusText(summary.title);
    finishMatchCheck(nextP, nextA);
  };

  const advanceStreet = ({
    currStreet,
    currDeck,
    currComm,
    currPot,
    pStackVal,
    aStackVal,
    pCards,
    aCards
  }) => {
    if (currStreet === 'river') {
      resolveShowdown({
        pCards,
        aCards,
        commCards: currComm,
        currPot,
        pStackVal,
        aStackVal
      });
      return;
    }

    const d = [...currDeck];
    let nextComm = [...currComm];
    let nextStreet = 'flop';

    if (currStreet === 'preflop') {
      nextComm = [d.shift(), d.shift(), d.shift()];
      nextStreet = 'flop';
    } else if (currStreet === 'flop') {
      nextComm = [...currComm, d.shift()];
      nextStreet = 'turn';
    } else if (currStreet === 'turn') {
      nextComm = [...currComm, d.shift()];
      nextStreet = 'river';
    }

    setDeck(d);
    setCommunity(nextComm);
    setStreet(nextStreet);
    setPlayerBet(0);
    setAiBet(0);
    playSfx('flip');

    // If either player is All-In, run out remaining streets automatically
    if (pStackVal === 0 || aStackVal === 0) {
      setTurn('ai');
      setStatusText(`All-In: revelando ${nextStreet.toUpperCase()}...`);
      timerRef.current = setTimeout(() => {
        advanceStreet({
          currStreet: nextStreet,
          currDeck: d,
          currComm: nextComm,
          currPot,
          pStackVal,
          aStackVal,
          pCards,
          aCards
        });
      }, 900);
      return;
    }

    setTurn('player');
    setStatusText(`${nextStreet.toUpperCase()} en mesa — Tu turno`);
  };

  const triggerAITurn = ({
    currStreet,
    currDeck,
    currComm,
    currPot,
    pStackVal,
    aStackVal,
    pBetVal,
    aBetVal,
    playerAlreadyActed
  }) => {
    setTurn('ai');
    setStatusText(`${selectedDiff.botName} está pensando...`);

    timerRef.current = setTimeout(() => {
      const toCall = Math.max(0, pBetVal - aBetVal);
      const decision = decideHoldemAIMove({
        aiCards: aiHand,
        community: currComm,
        pot: currPot,
        toCall,
        aiStack: aStackVal,
        difficulty: selectedDiff.id
      });

      if (decision.action === 'fold' && toCall > 0) {
        resolveShowdown({
          pCards: playerHand,
          aCards: aiHand,
          commCards: currComm,
          currPot,
          pStackVal,
          aStackVal,
          foldedBy: 'ai'
        });
        return;
      }

      if (decision.action === 'raise' && aStackVal > toCall) {
        const pay = Math.min(aStackVal, decision.amount || (toCall + 20));
        const nextAStack = aStackVal - pay;
        const nextABet = aBetVal + pay;
        const nextPot = currPot + pay;

        setAiStack(nextAStack);
        setAiBet(nextABet);
        setPot(nextPot);
        playSfx('coin');
        setTurn('player');
        setStatusText(`${selectedDiff.botName} subió a $${nextABet} — Tu turno`);
        return;
      }

      // Check or Call
      const pay = Math.min(aStackVal, toCall);
      const nextAStack = aStackVal - pay;
      const nextABet = aBetVal + pay;
      const nextPot = currPot + pay;

      setAiStack(nextAStack);
      setAiBet(nextABet);
      setPot(nextPot);
      if (pay > 0) playSfx('coin');
      else playSfx('select');

      if (playerAlreadyActed || nextABet === pBetVal) {
        advanceStreet({
          currStreet,
          currDeck,
          currComm,
          currPot: nextPot,
          pStackVal,
          aStackVal: nextAStack,
          pCards: playerHand,
          aCards: aiHand
        });
      } else {
        setTurn('player');
      }
    }, 700);
  };

  const toCall = Math.max(0, aiBet - playerBet);

  const handleCheckOrCall = () => {
    if (phase !== 'betting' || turn !== 'player') return;
    const pay = Math.min(playerStack, toCall);
    const nextPStack = playerStack - pay;
    const nextPBet = playerBet + pay;
    const nextPot = pot + pay;

    setPlayerStack(nextPStack);
    setPlayerBet(nextPBet);
    setPot(nextPot);
    if (pay > 0) playSfx('coin');
    else playSfx('select');

    // If player called an AI raise/bet (toCall > 0 and not preflop SB vs BB start), street ends!
    if (toCall > 0 && !(street === 'preflop' && playerBet === SMALL_BLIND && aiBet === BIG_BLIND)) {
      advanceStreet({
        currStreet: street,
        currDeck: deck,
        currComm: community,
        currPot: nextPot,
        pStackVal: nextPStack,
        aStackVal: aiStack,
        pCards: playerHand,
        aCards: aiHand
      });
      return;
    }

    triggerAITurn({
      currStreet: street,
      currDeck: deck,
      currComm: community,
      currPot: nextPot,
      pStackVal: nextPStack,
      aStackVal: aiStack,
      pBetVal: nextPBet,
      aBetVal: aiBet,
      playerAlreadyActed: true
    });
  };

  const handleRaise = (customAmt) => {
    if (phase !== 'betting' || turn !== 'player' || playerStack <= toCall) return;
    const desiredExtra = customAmt ?? raiseAmt;
    const totalPay = Math.min(playerStack, toCall + desiredExtra);
    const nextPStack = playerStack - totalPay;
    const nextPBet = playerBet + totalPay;
    const nextPot = pot + totalPay;

    setPlayerStack(nextPStack);
    setPlayerBet(nextPBet);
    setPot(nextPot);
    playSfx('coin');

    triggerAITurn({
      currStreet: street,
      currDeck: deck,
      currComm: community,
      currPot: nextPot,
      pStackVal: nextPStack,
      aStackVal: aiStack,
      pBetVal: nextPBet,
      aBetVal: aiBet,
      playerAlreadyActed: true
    });
  };

  const handleFold = () => {
    if (phase !== 'betting' || turn !== 'player') return;
    resolveShowdown({
      pCards: playerHand,
      aCards: aiHand,
      commCards: community,
      currPot: pot,
      pStackVal: playerStack,
      aStackVal: aiStack,
      foldedBy: 'player'
    });
  };

  const HoldemRules = (
    <AnimatePresence>
      {rulesOpen && (
        <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setRulesOpen(false)}>
          <motion.div className="modal-card glass rules-modal" initial={{ scale: 0.92 }} animate={{ scale: 1 }} onClick={(e) => e.stopPropagation()}>
            <div className="rules-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <BookOpen size={22} color="#fbbf24" />
                <h2 style={{ margin: 0 }}>Texas Hold&rsquo;em Poker (1v1)</h2>
              </div>
              <button className="ghost-icon-btn" onClick={() => setRulesOpen(false)}><X size={20} /></button>
            </div>
            <div className="rules-grid">
              <div className="rule-card">
                <h4>Cómo se Juega</h4>
                <p>Cada jugador recibe <strong>2 cartas privadas</strong> y comparte <strong>5 comunitarias</strong> (Flop, Turn y River). Arma la mejor mano de 5 cartas.</p>
              </div>
              <div className="rule-card">
                <h4>Duelo Heads-Up</h4>
                <p>Empiezas con <strong>$500 fichas</strong> de mesa frente a la IA. Quien deje sin fichas al rival gana la partida y cobra el premio en 🪙.</p>
              </div>
            </div>
            <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn btn-gold" onClick={() => setRulesOpen(false)}>¡Entendido!</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (phase === 'lobby') {
    return (
      <div className="app-container" data-theme={theme} data-table={equippedTable}>
        {HoldemRules}
        <div className="lobby lobby-scrollable">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="lobby-dashboard glass">
            <div className="lobby-header">
              <div style={{ textAlign: 'left' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <button className="btn btn-ghost" style={{ padding: '6px 12px' }} onClick={onBackToHub}>
                    <ArrowLeft size={16} /> Juegos
                  </button>
                  <h1 className="lobby-title" style={{ margin: 0, fontSize: '2rem' }}>🤠 Texas Hold&rsquo;em</h1>
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '6px' }}>
                  Póker Heads-Up sin límite con 3 niveles de IA
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <div className="stat-pill coins-pill"><span>🪙</span><strong>{coins}</strong></div>
                <button className="icon-btn" onClick={onOpenShop}><Palette size={18} color="#fbbf24" /></button>
                <button className="icon-btn" onClick={() => setRulesOpen(true)}><BookOpen size={18} /></button>
                <button className="icon-btn" onClick={onToggleMute}>{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
                <button className="icon-btn" onClick={onToggleTheme}>{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
              </div>
            </div>

            <div className="section-block">
              <div className="section-label"><Bot size={15} /> Elige Nivel del Rival</div>
              <div className="difficulty-grid">
                {DIFFICULTIES.map((diff) => {
                  const active = difficulty === diff.id;
                  return (
                    <motion.button
                      key={diff.id}
                      type="button"
                      whileHover={{ y: -3 }}
                      className={`diff-card ${active ? 'active' : ''}`}
                      onClick={() => onSelectDifficulty(diff.id)}
                      style={{ '--diff-color': diff.color }}
                    >
                      <div className="diff-card-header">
                        <span className="diff-title">{diff.avatar} {diff.label}</span>
                        <span className="diff-stars" style={{ color: diff.color }}>
                          {Array.from({ length: diff.stars }).map((_, i) => <Star key={i} size={13} fill={diff.color} />)}
                        </span>
                      </div>
                      <p className="diff-desc">{diff.description}</p>
                      <div className="diff-economy">
                        <span>Entrada: <strong>🪙 {diff.stake}</strong></span>
                        <span style={{ color: '#10b981' }}>Premio: <strong>🪙 {diff.reward}</strong></span>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
              <button className="btn btn-emerald" style={{ width: '100%', justifyContent: 'center', marginTop: '12px' }} onClick={startMatch}>
                <Swords size={18} /> Sentarse a la Mesa (🪙 {selectedDiff.stake})
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container" data-theme={theme} data-table={equippedTable}>
      {HoldemRules}
      <div className="game-table">
        <header className="top-bar glass" style={{ borderRadius: 0 }}>
          <div className="top-bar-left">
            <button className="btn btn-ghost" style={{ padding: '7px 12px' }} onClick={() => setPhase('lobby')}>
              <ArrowLeft size={16} /> <span className="hide-xs">Salir</span>
            </button>
            <strong style={{ color: 'var(--gold)' }}>🤠 Hold&rsquo;em • {selectedDiff.label}</strong>
            <div className="stat-pill coins-pill"><span>🪙</span><strong>{coins}</strong></div>
          </div>

          <div className="top-bar-right">
            <span className="count-chip score-chip">Bote: ${pot}</span>
            <button className="icon-btn" onClick={onOpenShop}><Palette size={17} color="#fbbf24" /></button>
            <button className="icon-btn" onClick={() => setRulesOpen(true)}><BookOpen size={17} /></button>
            <button className="icon-btn" onClick={onToggleMute}>{muted ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>
            <button className="icon-btn" onClick={onToggleTheme}>{theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
          </div>
        </header>

        <div className="action-banner-slot">
          <div className="action-banner">{statusText}</div>
        </div>

        <AnimatePresence>
          {phase === 'matchOver' && (
            <motion.div className="modal-backdrop gameover-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.div className="modal-card glass gameover-card" initial={{ scale: 0.9 }} animate={{ scale: 1 }}>
                <div className="gameover-badge"><Trophy size={40} color={aiStack <= 0 ? '#fbbf24' : '#94a3b8'} /></div>
                <h1 style={{ fontSize: '2.3rem', color: aiStack <= 0 ? '#10b981' : '#ef4444' }}>
                  {aiStack <= 0 ? '¡GANASTE LA MESA!' : 'SIN FICHAS'}
                </h1>
                <p style={{ color: 'var(--text-muted)', marginBottom: '16px' }}>
                  {aiStack <= 0
                    ? `Eliminaste a ${selectedDiff.botName}. Cobras +${selectedDiff.reward} 🪙`
                    : `${selectedDiff.botName} se llevó las fichas de esta mesa.`}
                </p>
                <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                  <button className="btn btn-gold" onClick={startMatch}><RotateCcw size={16} /> Jugar Otra</button>
                  <button className="btn btn-ghost" onClick={() => setPhase('lobby')}>Volver</button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="siete-board" style={{ maxWidth: '900px' }}>
          {/* AI OPPONENT */}
          <div className="siete-zone glass" style={{ minHeight: '150px' }}>
            <div className="siete-zone-header">
              <span>🤖 {selectedDiff.botName} · Fichas: <strong>${aiStack}</strong></span>
              <span className="count-chip">Apuesta: ${aiBet}</span>
            </div>
            <div className="siete-cards-row" style={{ minHeight: '110px' }}>
              {aiHand.map((c, i) => (
                <EnglishCard
                  key={c.id}
                  card={c}
                  faceDown={phase === 'betting' || handResult?.winner === 'player' && handResult?.aHandName === 'Se retiró'}
                  cardBack={equippedBack}
                  compact={true}
                  dealIndex={i}
                />
              ))}
            </div>
          </div>

          {/* COMMUNITY BOARD */}
          <div className="siete-zone glass" style={{ minHeight: '175px' }}>
            <div className="siete-zone-header">
              <span>🃏 Mesa ({street.toUpperCase()})</span>
              <span className="siete-pot-pill" style={{ padding: '4px 12px', fontSize: '0.88rem' }}>
                <Coins size={14} color="#fbbf24" /> Bote: <strong>${pot}</strong>
              </span>
            </div>
            <div className="siete-cards-row">
              {community.length === 0 ? (
                <div className="siete-placeholder">Cartas comunitarias aparecerán en el Flop</div>
              ) : (
                community.map((c, i) => (
                  <EnglishCard key={c.id} card={c} cardBack={equippedBack} dealIndex={i} />
                ))
              )}
            </div>
          </div>

          {/* PLAYER HAND */}
          <div className="siete-zone glass" style={{ minHeight: '165px' }}>
            <div className="siete-zone-header">
              <span>🙋 {playerName} · Fichas: <strong>${playerStack}</strong></span>
              <span className="count-chip selected-chip">Tu mano: {myBestHand.name}</span>
            </div>
            <div className="siete-cards-row" style={{ minHeight: '120px' }}>
              {playerHand.map((c, i) => (
                <EnglishCard key={c.id} card={c} cardBack={equippedBack} dealIndex={i} />
              ))}
            </div>
          </div>

          {/* ACTIONS */}
          <div className="action-bar glass" style={{ margin: 0 }}>
            {phase === 'showdown' ? (
              <button className="btn btn-gold" onClick={() => dealNewHand(playerStack, aiStack)}>
                <RotateCcw size={16} /> Siguiente Mano
              </button>
            ) : (
              <>
                <button className="btn btn-danger-soft" onClick={handleFold} disabled={turn !== 'player'}>
                  Retirarse
                </button>
                <button className="btn btn-emerald" onClick={handleCheckOrCall} disabled={turn !== 'player'}>
                  {toCall > 0 ? `Igualar ($${Math.min(playerStack, toCall)})` : 'Pasar (Check)'}
                </button>
                <button
                  className="btn btn-gold"
                  onClick={() => handleRaise(raiseAmt)}
                  disabled={turn !== 'player' || playerStack <= toCall}
                >
                  Subir +${raiseAmt}
                </button>
                <select
                  className="input-field"
                  value={raiseAmt}
                  onChange={(e) => setRaiseAmt(Number(e.target.value))}
                  style={{ width: 'auto', padding: '8px 10px' }}
                >
                  <option value={20}>$20</option>
                  <option value={40}>$40</option>
                  <option value={80}>$80</option>
                  <option value={150}>$150</option>
                </select>
                <button
                  className="btn btn-amber"
                  onClick={() => handleRaise(playerStack)}
                  disabled={turn !== 'player' || playerStack <= toCall}
                >
                  All-In (${playerStack})
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
