import { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import { Swords, Plus, LogIn, LogOut, Sun, Moon } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { playSfx } from './audio';
import './index.css';

const SOCKET_URL = import.meta.env.PROD ? '/' : 'http://localhost:3001';
const socket = io(SOCKET_URL);

const SuitIcon = ({ suit }) => {
  if (suit === 'oros') return (
    <svg width="48" height="48" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ filter: 'drop-shadow(0px 4px 6px rgba(0,0,0,0.3))' }}>
      <circle cx="50" cy="50" r="45" fill="url(#goldGrad)" stroke="#B45309" strokeWidth="3"/>
      <circle cx="50" cy="50" r="35" stroke="#FBBF24" strokeWidth="2" strokeDasharray="4 4"/>
      <path d="M50 20 L55 45 L80 50 L55 55 L50 80 L45 55 L20 50 L45 45 Z" fill="#FEF08A"/>
      <circle cx="50" cy="50" r="15" fill="#F59E0B" stroke="#B45309" strokeWidth="2"/>
      <defs>
        <linearGradient id="goldGrad" x1="5" y1="5" x2="95" y2="95" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FDE68A"/>
          <stop offset="0.5" stopColor="#F59E0B"/>
          <stop offset="1" stopColor="#B45309"/>
        </linearGradient>
      </defs>
    </svg>
  );
  if (suit === 'copas') return (
    <svg width="48" height="48" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ filter: 'drop-shadow(0px 4px 6px rgba(0,0,0,0.3))' }}>
      <path d="M20 20 C 20 50, 40 60, 50 65 C 60 60, 80 50, 80 20 Z" fill="url(#cupGrad)" stroke="#7F1D1D" strokeWidth="2"/>
      <path d="M50 65 L50 85" stroke="#B45309" strokeWidth="6"/>
      <path d="M35 85 L65 85 L70 95 L30 95 Z" fill="url(#goldGrad)" stroke="#B45309" strokeWidth="2"/>
      <path d="M30 25 Q 50 35 70 25" stroke="#FCA5A5" strokeWidth="2" fill="none"/>
      <defs>
        <linearGradient id="cupGrad" x1="20" y1="20" x2="80" y2="65" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F87171"/>
          <stop offset="0.5" stopColor="#DC2626"/>
          <stop offset="1" stopColor="#991B1B"/>
        </linearGradient>
      </defs>
    </svg>
  );
  if (suit === 'espadas') return (
    <svg width="48" height="48" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ filter: 'drop-shadow(0px 4px 6px rgba(0,0,0,0.3))', transform: 'rotate(45deg)' }}>
      <path d="M48 10 L52 10 L55 60 L45 60 Z" fill="url(#bladeGrad)"/>
      <path d="M50 10 L55 60 L50 60 Z" fill="#94A3B8"/>
      <path d="M30 60 L70 60 L65 68 L35 68 Z" fill="url(#goldGrad)" stroke="#B45309" strokeWidth="2"/>
      <path d="M45 68 L55 68 L52 90 L48 90 Z" fill="#475569" stroke="#1E293B" strokeWidth="2"/>
      <circle cx="50" cy="90" r="5" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1"/>
      <defs>
        <linearGradient id="bladeGrad" x1="45" y1="10" x2="55" y2="60" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F8FAFC"/>
          <stop offset="1" stopColor="#CBD5E1"/>
        </linearGradient>
      </defs>
    </svg>
  );
  if (suit === 'bastos') return (
    <svg width="48" height="48" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ filter: 'drop-shadow(0px 4px 6px rgba(0,0,0,0.3))', transform: 'rotate(15deg)' }}>
      <path d="M40 90 C 35 60, 30 30, 40 10 C 50 5, 60 5, 65 15 C 70 30, 60 60, 60 90 Z" fill="url(#woodGrad)" stroke="#451A03" strokeWidth="2"/>
      <path d="M45 20 Q 55 40 45 60" stroke="#78350F" strokeWidth="2" fill="none"/>
      <path d="M55 30 Q 45 50 60 70" stroke="#78350F" strokeWidth="2" fill="none"/>
      <path d="M35 30 Q 20 20 25 10 Z" fill="#22C55E" stroke="#14532D" strokeWidth="1"/>
      <path d="M65 50 Q 80 40 75 30 Z" fill="#22C55E" stroke="#14532D" strokeWidth="1"/>
      <path d="M35 70 Q 20 60 25 50 Z" fill="#22C55E" stroke="#14532D" strokeWidth="1"/>
      <defs>
        <linearGradient id="woodGrad" x1="35" y1="10" x2="65" y2="90" gradientUnits="userSpaceOnUse">
          <stop stopColor="#B45309"/>
          <stop offset="0.5" stopColor="#92400E"/>
          <stop offset="1" stopColor="#78350F"/>
        </linearGradient>
      </defs>
    </svg>
  );
  return null;
};

const Card = ({ card, faceDown, onDragStart, onClick, style }) => {
  if (faceDown) {
    return (
      <motion.div 
        layout
        initial={{ opacity: 0, scale: 0.8, y: -20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.8 }}
        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        className="playing-card facedown"
        draggable="true"
        onDragStart={onDragStart}
        onClick={onClick}
        style={style}
      ></motion.div>
    );
  }

  return (
    <motion.div 
      layout
      initial={{ opacity: 0, scale: 0.8, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.8 }}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
      className="playing-card"
      draggable="true"
      onDragStart={onDragStart}
      onClick={onClick}
      style={style}
    >
      <div className="card-value" style={{ color: card.suit === 'oros' || card.suit === 'copas' ? '#ef4444' : '#1e293b' }}>
        {card.value}
      </div>
      <div className="card-suit">
        <SuitIcon suit={card.suit} />
      </div>
      <div className="card-suit large">
        <SuitIcon suit={card.suit} />
      </div>
      <div className="card-value bottom-right" style={{ color: card.suit === 'oros' || card.suit === 'copas' ? '#ef4444' : '#1e293b' }}>
        {card.value}
      </div>
    </motion.div>
  );
};

function App() {
  const [inLobby, setInLobby] = useState(true);
  const [room, setRoom] = useState(null);
  const [playerName, setPlayerName] = useState(() => localStorage.getItem('conquian_username') || '');
  const [tempName, setTempName] = useState('');
  const [roomInput, setRoomInput] = useState('');
  const [myId, setMyId] = useState('');
  const [coins, setCoins] = useState(() => parseInt(localStorage.getItem('conquian_coins') || '500'));
  const [stats, setStats] = useState(() => ({
    wins: parseInt(localStorage.getItem('conquian_wins') || '0'),
    losses: parseInt(localStorage.getItem('conquian_losses') || '0')
  }));
  const [theme, setTheme] = useState(() => localStorage.getItem('conquian_theme') || 'dark');
  const [awardedGameId, setAwardedGameId] = useState(null);

  useEffect(() => {
    localStorage.setItem('conquian_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('conquian_coins', coins.toString());
  }, [coins]);

  useEffect(() => {
    localStorage.setItem('conquian_wins', stats.wins.toString());
    localStorage.setItem('conquian_losses', stats.losses.toString());
  }, [stats]);

  useEffect(() => {
    socket.on('connect', () => {
      setMyId(socket.id);
    });

    socket.on('roomUpdated', (updatedRoom) => {
      setRoom(updatedRoom);
      
      // Manejar fin de partida
      if (updatedRoom.winner && updatedRoom.gameId !== awardedGameId) {
        setAwardedGameId(updatedRoom.gameId);
        
        if (updatedRoom.winner === socket.id) {
          setCoins(c => c + 100);
          setStats(s => ({ ...s, wins: s.wins + 1 }));
          playSfx('win');
        } else if (updatedRoom.winner !== 'empate') {
          setStats(s => ({ ...s, losses: s.losses + 1 }));
        }
      }
    });

    return () => {
      socket.off('connect');
      socket.off('roomUpdated');
    };
  }, [awardedGameId]);

  const createRoom = () => {
    if (!playerName) return alert('Ingresa tu nombre');
    const roomId = Math.random().toString(36).substring(2, 6).toUpperCase();
    socket.emit('createRoom', { roomId, playerName }, (res) => {
      if (res.success) {
        setRoom(res.room);
        setInLobby(false);
      }
    });
  };

  const joinRoom = () => {
    if (!playerName) return alert('Ingresa tu nombre');
    if (!roomInput) return alert('Ingresa el código de la sala');
    socket.emit('joinRoom', { roomId: roomInput, playerName }, (res) => {
      if (res.success) {
        setRoom(res.room);
        setInLobby(false);
      } else {
        alert(res.error);
      }
    });
  };

  const leaveRoom = () => {
    const isGameStarted = me?.hand?.length > 0 || room.table.length > 0;
    if (isGameStarted && !room.winner) {
      if (!window.confirm('¿Estás seguro que quieres abandonar la partida en curso? Perderás tu progreso.')) {
        return;
      }
    }
    socket.emit('leaveRoom', { roomId: room.id });
    setRoom(null);
    setInLobby(true);
  };

  const dealCards = () => {
    if (room) {
      if (coins < 50) {
        alert('¡Te quedaste sin monedas! El banco te ha regalado 500 🪙 para que sigas jugando.');
        setCoins(500);
        return;
      }
      
      const isGameStarted = me?.hand?.length > 0 || room.table.length > 0;
      if (isGameStarted && !room.winner) {
        if (!window.confirm('¿Estás seguro que quieres volver a repartir? Perderás tus cartas actuales.')) {
          return;
        }
      }
      
      setCoins(c => c - 50);
      playSfx('deal');
      socket.emit('dealCards', { roomId: room.id });
    }
  };

  const handleDragStart = (e, card, fromZone) => {
    e.dataTransfer.setData('card', JSON.stringify(card));
    e.dataTransfer.setData('fromZone', fromZone);
  };

  const handleDrop = (e, toZone) => {
    e.preventDefault();
    try {
      if (room.phase !== 'playing') {
        alert('El juego aún no ha empezado.');
        return;
      }
      const card = JSON.parse(e.dataTransfer.getData('card'));
      const fromZone = e.dataTransfer.getData('fromZone');
      const cardId = card.id;
      
      // Regla de Conquián: No puedes llevar cartas del mazo o descarte a tu mano
      if ((fromZone === 'deck' || fromZone === 'discard') && toZone === 'hand') {
        alert('Regla de Conquián: Las cartas robadas del mazo o descarte no pueden ir a tu mano. Debes bajarlas en la mesa o pasarlas (dejarlas en el pozo).');
        return;
      }

      socket.emit('moveCard', {
        roomId: room.id,
        cardId,
        fromZone,
        toZone
      });
      playSfx('play');
    } catch (err) {
      console.error('Error dropping card', err);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  if (!playerName) {
    return (
      <div className="app-container" data-theme={theme} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="lobby-box glass" style={{ textAlign: 'center' }}>
          <h1 className="lobby-title" style={{ fontSize: '3rem', marginBottom: '10px' }}>Conquián</h1>
          <p style={{ color: 'var(--text-muted)', marginBottom: '30px' }}>Bienvenido al juego clásico renovado</p>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            <input 
              type="text" 
              className="input-field" 
              placeholder="¿Cuál es tu nombre?" 
              value={tempName}
              onChange={(e) => setTempName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && tempName.trim()) {
                  const name = tempName.trim();
                  setPlayerName(name);
                  localStorage.setItem('conquian_username', name);
                }
              }}
              style={{ textAlign: 'center', fontSize: '1.2rem' }}
            />
            <button 
              className="btn" 
              style={{ background: 'var(--primary)' }}
              onClick={() => {
                if (tempName.trim()) {
                  const name = tempName.trim();
                  setPlayerName(name);
                  localStorage.setItem('conquian_username', name);
                }
              }}
            >
              <LogIn size={20} style={{ marginRight: '8px' }}/>
              Entrar a Jugar
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (inLobby) {
    return (
      <div className="app-container" data-theme={theme}>
        <div className="lobby">
          <div className="lobby-box glass">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h1 className="lobby-title" style={{ margin: 0 }}>Conquián</h1>
                <p style={{ color: 'var(--primary)', margin: 0, fontWeight: 'bold' }}>Jugador: {playerName}</p>
              </div>
              <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
                <button 
                  className="btn" 
                  style={{ background: 'transparent', padding: '8px', color: 'var(--text-main)' }} 
                  onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                  title="Cambiar Tema"
                >
                  {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
                </button>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', background: 'rgba(0,0,0,0.4)', padding: '5px 15px', borderRadius: '20px' }}>
                  <span style={{ color: '#FBBF24', fontSize: '1.5rem' }}>🪙</span>
                  <strong style={{ color: 'white', fontSize: '1.2rem' }}>{coins}</strong>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(0,0,0,0.4)', padding: '5px 15px', borderRadius: '20px' }}>
                  <span style={{ color: '#10B981', fontSize: '1.2rem' }}>🏆 {stats.wins}</span>
                  <span style={{ color: '#EF4444', fontSize: '1.2rem' }}>💀 {stats.losses}</span>
                </div>
              </div>
            </div>
            <p style={{ color: 'var(--text-muted)' }}>Mesa Sandbox - Juega a tu manera</p>
            
            <input 
              type="text" 
              className="input-field" 
              placeholder="Tu Nombre" 
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
            />
            
            <div style={{ height: '20px' }}></div>
            
            <button className="btn" onClick={createRoom}>
              <Plus size={18} /> Crear Nueva Sala
            </button>
            
            <button className="btn" style={{ background: '#047857', marginTop: '10px' }} onClick={() => {
              if (!playerName) return alert('Ingresa tu nombre');
              const roomId = 'BOT-' + Math.random().toString(36).substring(2, 6).toUpperCase();
              socket.emit('createRoom', { roomId, playerName, isBotMatch: true }, (res) => {
                if (res.success) {
                  setRoom(res.room);
                  setInLobby(false);
                }
              });
            }}>
              🤖 Jugar vs Máquina
            </button>
            
            <div style={{ margin: '20px 0', borderBottom: '1px solid var(--border-color)' }}></div>
            
            <input 
              type="text" 
              className="input-field" 
              placeholder="Código de la Sala" 
              value={roomInput}
              onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
            />
            <button className="btn" style={{ background: 'var(--accent)' }} onClick={joinRoom}>
              <LogIn size={18} /> Unirse a Sala
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!room) return null;

  const me = room.players[myId];
  const opponentId = Object.keys(room.players).find(id => id !== myId);
  const opponent = opponentId ? room.players[opponentId] : null;

  return (
    <div className="app-container" data-theme={theme}>
      <div className="game-table">
        {/* TOP BAR */}
        <div className="top-bar glass" style={{ borderRadius: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
            <button 
              className="btn" 
              style={{ padding: '6px 12px', background: 'rgba(239, 68, 68, 0.2)', color: '#EF4444' }}
              onClick={leaveRoom}
              title="Salir de la Sala"
            >
              <LogOut size={16} /> Salir
            </button>
            <strong style={{ color: 'var(--primary)' }}>Sala: {room.id}</strong>
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', background: 'rgba(0,0,0,0.4)', padding: '4px 10px', borderRadius: '12px' }}>
              <span style={{ color: '#FBBF24', fontSize: '1.2rem' }}>🪙</span>
              <strong style={{ color: 'white' }}>{coins}</strong>
            </div>
            <div style={{ display: 'flex', gap: '10px', fontSize: '0.9rem', color: 'var(--text-muted)', background: 'rgba(255,255,255,0.05)', padding: '4px 10px', borderRadius: '8px' }}>
              <span style={{ color: '#10B981' }}>🏆 {stats.wins}</span>
              <span style={{ color: '#EF4444' }}>💀 {stats.losses}</span>
            </div>
            <button 
              className="btn" 
              style={{ background: 'transparent', padding: '6px', color: 'var(--text-main)', marginLeft: 'auto' }} 
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              title="Cambiar Tema"
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            {room.currentTurn && (
              <span style={{ 
                background: room.currentTurn === socket.id ? 'var(--accent)' : 'var(--bg-dark)', 
                padding: '4px 12px', 
                borderRadius: '12px',
                fontSize: '0.9rem',
                color: room.currentTurn === socket.id ? '#000' : 'var(--text-muted)'
              }}>
                {room.currentTurn === socket.id ? '✅ TU TURNO' : '⏳ Turno del Oponente'}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button className="btn" onClick={() => socket.emit('passTurn', { roomId: room.id })} style={{ padding: '8px 16px', fontSize: '0.9rem', background: '#eab308' }}>
               Pasar Turno
            </button>
            <button 
              className="btn" 
              onClick={dealCards} 
              disabled={Object.keys(room.players).length < 2 && !room.isBotMatch}
              style={{ 
                padding: '8px 16px', 
                fontSize: '0.9rem',
                opacity: (Object.keys(room.players).length < 2 && !room.isBotMatch) ? 0.5 : 1,
                cursor: (Object.keys(room.players).length < 2 && !room.isBotMatch) ? 'not-allowed' : 'pointer'
              }}
            >
              <Swords size={16} /> Repartir Cartas
            </button>
          </div>
        </div>

        {/* GAME OVER MODAL */}
        {room.winner && (
          <div style={{
            position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(0,0,0,0.8)', zIndex: 100,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'
          }}>
            <h1 style={{ color: room.winner === socket.id ? '#10b981' : room.winner === 'empate' ? '#eab308' : '#ef4444', fontSize: '4rem', marginBottom: '20px' }}>
              {room.winner === socket.id ? '¡GANASTE!' : room.winner === 'empate' ? 'EMPATE' : 'PERDISTE'}
            </h1>
            <p style={{ color: 'white', fontSize: '1.2rem', marginBottom: '40px' }}>
              {room.winner === socket.id ? '¡Has formado 9 cartas!' : room.winner === 'empate' ? 'Se han agotado las cartas del mazo.' : 'El oponente ha formado 9 cartas.'}
            </p>
            <button className="btn" onClick={dealCards} style={{ fontSize: '1.5rem', padding: '15px 40px' }}>
              Jugar de Nuevo
            </button>
          </div>
        )}

        {/* OPPONENT AREA */}
        <div className="opponent-area">
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px', color: 'var(--text-muted)' }}>
            <span>{opponent ? opponent.name : 'Esperando oponente...'}</span>
            {opponent && (
              <div style={{ display: 'flex' }}>
                {opponent.hand.map((_, i) => (
                  <Card key={i} faceDown={true} style={{ transform: 'scale(0.5)', marginLeft: '-60px' }} />
                ))}
              </div>
            )}
          </div>
          {/* OPPONENT MELDS */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '15px', marginTop: '10px' }}>
            {room.table.map((group, idx) => group.ownerId !== socket.id && (
              <div 
                key={idx}
                className="drop-zone glass"
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, `table-${idx}`)}
                style={{ display: 'flex', minWidth: '150px', padding: '15px', gap: '5px', border: '2px solid rgba(239, 68, 68, 0.4)' }}
              >
                {group.cards.map(card => (
                  <Card 
                    key={card.id} 
                    card={card} 
                    onDragStart={(e) => handleDragStart(e, card, `table-${idx}`)}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* CENTER TABLE (DECK & DISCARD) */}
        <div className="center-area" style={{ justifyContent: 'flex-start', padding: '40px 20px' }}>
          <div className="deck-area">
            <div 
              className="drop-zone" 
              onDragOver={handleDragOver} 
              onDrop={(e) => handleDrop(e, 'deck')}
              style={{ position: 'relative', width: '100px', height: '150px' }}
            >
              {room.deck.length === 0 ? 'Mazo vacío' : (
                room.deck.map((card, i) => {
                  const isTop = i === 0;
                  return (
                    <Card 
                      key={card.id} 
                      card={card} 
                      faceDown={true} 
                      style={{ position: 'absolute', top: -i * 1.5, left: -i * 1.5, zIndex: room.deck.length - i }}
                      onDragStart={isTop ? ((e) => handleDragStart(e, card, 'deck')) : undefined}
                      onClick={() => {
                        if (isTop) {
                          if (room.phase !== 'playing') {
                            alert('Espera a que termine el intercambio.');
                            return;
                          }
                          if (room.currentTurn !== socket.id) {
                            alert('¡Espera tu turno!');
                            return;
                          }
                          playSfx('draw');
                          socket.emit('moveCard', { roomId: room.id, cardId: card.id, fromZone: 'deck', toZone: 'discard' });
                        }
                      }}
                    />
                  );
                })
              )}
            </div>
            
            <div 
              className="drop-zone"
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, 'discard')}
              style={{ position: 'relative', width: '100px', height: '150px' }}
            >
              {room.discard.length === 0 ? 'Pozo' : (
                <AnimatePresence>
                  {room.discard.map((card, i) => (
                    <Card 
                      key={card.id} 
                      card={card} 
                      style={{ position: 'absolute', top: 0, left: 0, zIndex: i }}
                      onDragStart={(e) => handleDragStart(e, card, 'discard')}
                    />
                  ))}
                </AnimatePresence>
              )}
            </div>
          </div>
        </div>

        {/* PLAYER MELDS */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '15px', padding: '20px' }}>
          <div 
            className="melds-area"
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, 'table-new')}
            style={{ border: '2px dashed rgba(255,255,255,0.2)', borderRadius: '12px', minHeight: '180px', width: '100%', display: 'flex', flexWrap: 'wrap', gap: '15px', padding: '15px', alignItems: 'center' }}
          >
            {room.table.filter(g => g.ownerId === socket.id).length === 0 && (
              <div style={{ color: 'var(--text-muted)', margin: 'auto' }}>Arrastra cartas aquí para bajarlas (Crear nuevo grupo)</div>
            )}
            
            {room.table.map((group, idx) => group.ownerId === socket.id && (
              <div 
                key={idx}
                className="drop-zone glass"
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, `table-${idx}`)}
                style={{ display: 'flex', minWidth: '150px', padding: '15px', gap: '5px', border: '2px solid rgba(59, 130, 246, 0.4)' }}
              >
                <AnimatePresence>
                  {group.cards.map(card => (
                    <Card 
                      key={card.id} 
                      card={card} 
                      onDragStart={(e) => handleDragStart(e, card, `table-${idx}`)}
                    />
                  ))}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </div>

        {/* PLAYER HAND */}
        <div 
          className="player-area glass"
          onDragOver={handleDragOver}
          onDrop={(e) => handleDrop(e, 'hand')}
          style={{ padding: '20px', marginTop: 'auto', borderTop: '1px solid rgba(255,255,255,0.1)', background: 'rgba(15, 23, 42, 0.9)', position: 'relative' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
            <h3 style={{ margin: 0, color: 'var(--text-light)' }}>Tu Mano ({me?.name})</h3>
            <span style={{ color: 'var(--text-muted)' }}>{me?.hand?.length} cartas</span>
          </div>
          
          {/* OVERLAY DE INTERCAMBIO */}
          {room.phase === 'exchange' && !room.exchangeSelections[socket.id] && (
            <div style={{
              position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
              background: 'rgba(0,0,0,0.6)', zIndex: 10,
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyItems: 'center',
              pointerEvents: 'none', borderTop: '2px dashed var(--accent)'
            }}>
              <h2 style={{ color: 'var(--accent)', textShadow: '0 2px 4px rgba(0,0,0,0.8)', marginTop: '20px' }}>SELECCIONA UNA CARTA PARA PASAR</h2>
            </div>
          )}
          {room.phase === 'exchange' && room.exchangeSelections[socket.id] && (
            <div style={{
              position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
              background: 'rgba(0,0,0,0.6)', zIndex: 10,
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyItems: 'center',
              pointerEvents: 'none'
            }}>
              <h2 style={{ color: 'var(--primary)', textShadow: '0 2px 4px rgba(0,0,0,0.8)', marginTop: '20px' }}>Esperando al oponente...</h2>
            </div>
          )}

          <div className="hand-container" style={{ display: 'flex', alignItems: 'flex-end', minHeight: '160px', position: 'relative', zIndex: 11 }}>
            <AnimatePresence>
              {me?.hand.map((card, i) => {
                const isSelectedForExchange = room.exchangeSelections && room.exchangeSelections[socket.id] === card.id;
                return (
                  <Card 
                    key={card.id} 
                    card={card} 
                    style={{
                      marginLeft: i === 0 ? '0px' : '-40px',
                      transform: isSelectedForExchange ? 'translateY(-20px)' : 'none',
                      opacity: room.phase === 'exchange' && room.exchangeSelections[socket.id] && !isSelectedForExchange ? 0.5 : 1,
                      transition: 'all 0.3s'
                    }}
                    onDragStart={(e) => {
                      if (room.phase === 'playing') handleDragStart(e, card, 'hand');
                      else e.preventDefault();
                    }}
                    onClick={() => {
                      if (room.phase === 'exchange' && !room.exchangeSelections[socket.id]) {
                        socket.emit('selectExchangeCard', { roomId: room.id, cardId: card.id });
                      }
                    }}
                  />
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
