const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());

// Servir archivos estáticos del cliente en producción
app.use(express.static(path.join(__dirname, '../client/dist')));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

const PORT = process.env.PORT || 3001;
const rooms = {};

const generateDeck = () => {
  const suits = ['oros', 'copas', 'espadas', 'bastos'];
  const values = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];
  const deck = [];
  suits.forEach(suit => {
    values.forEach(value => {
      deck.push({ id: `${suit}-${value}`, suit, value });
    });
  });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
};

const getSequenceIndex = (val) => {
  if (val <= 7) return val;
  if (val === 10) return 8;
  if (val === 11) return 9;
  if (val === 12) return 10;
  return -1;
};

const findBestMeld = (hand, optionalCard) => {
  const cardsToEvaluate = optionalCard ? [...hand, optionalCard] : [...hand];
  
  // Buscar Tercias
  const valueCounts = {};
  cardsToEvaluate.forEach(c => {
    if (!valueCounts[c.value]) valueCounts[c.value] = [];
    valueCounts[c.value].push(c);
  });
  
  for (let val in valueCounts) {
    if (valueCounts[val].length >= 3) {
      const meld = valueCounts[val].slice(0, 3);
      if (optionalCard && !meld.find(c => c.id === optionalCard.id)) continue;
      return meld;
    }
  }

  // Buscar Corridas
  const suits = ['oros', 'copas', 'espadas', 'bastos'];
  for (let suit of suits) {
    const suitCards = cardsToEvaluate.filter(c => c.suit === suit).sort((a, b) => getSequenceIndex(a.value) - getSequenceIndex(b.value));
    if (suitCards.length >= 3) {
      for (let i = 0; i <= suitCards.length - 3; i++) {
        const c1 = suitCards[i];
        const c2 = suitCards[i+1];
        const c3 = suitCards[i+2];
        if (
          getSequenceIndex(c2.value) === getSequenceIndex(c1.value) + 1 &&
          getSequenceIndex(c3.value) === getSequenceIndex(c2.value) + 1
        ) {
          const meld = [c1, c2, c3];
          if (optionalCard && !meld.find(c => c.id === optionalCard.id)) continue;
          return meld;
        }
      }
    }
  }
  return null;
};

const getSequenceNeighbors = (val) => {
  if (val === 1) return [2];
  if (val === 2) return [1, 3];
  if (val === 3) return [2, 4];
  if (val === 4) return [3, 5];
  if (val === 5) return [4, 6];
  if (val === 6) return [5, 7];
  if (val === 7) return [6, 10];
  if (val === 10) return [7, 11];
  if (val === 11) return [10, 12];
  if (val === 12) return [11];
  return [];
};

const pickCardToDiscard = (botId, room, botHand) => {
  if (botHand.length === 1) return botHand.splice(0, 1)[0];
  
  const opponentId = Object.keys(room.players).find(id => id !== botId);
  const opponentMelds = room.table.filter(g => g.ownerId === opponentId).map(g => g.cards);
  
  // Encontrar cartas peligrosas (que extiendan los juegos del oponente)
  const dangerousCards = new Set();
  
  opponentMelds.forEach(meld => {
    // Si es tercia
    if (meld[0].value === meld[1].value) {
      dangerousCards.add(`${meld[0].value}`); // Cualquier carta de este valor es peligrosa
    } else {
      // Si es corrida
      const suit = meld[0].suit;
      const values = meld.map(c => c.value);
      const minVal = Math.min(...values);
      const maxVal = Math.max(...values);
      
      const neighborsOfMin = getSequenceNeighbors(minVal);
      const neighborsOfMax = getSequenceNeighbors(maxVal);
      
      neighborsOfMin.forEach(v => dangerousCards.add(`${suit}-${v}`));
      neighborsOfMax.forEach(v => dangerousCards.add(`${suit}-${v}`));
    }
  });

  // Filtrar mano
  const safeCards = botHand.filter(c => !dangerousCards.has(c.id) && !dangerousCards.has(`${c.value}`));
  
  let targetArray = safeCards.length > 0 ? safeCards : botHand;
  
  // Escoger aleatorio dentro del target (podría mejorarse para buscar lo que le sirve a la IA, pero esto previene regalar cartas)
  const discardCard = targetArray[Math.floor(Math.random() * targetArray.length)];
  const idx = botHand.findIndex(c => c.id === discardCard.id);
  return botHand.splice(idx, 1)[0];
};

const runAITurn = (roomId) => {
  const room = rooms[roomId];
  if (!room || !room.isBotMatch) return;
  const botId = Object.keys(room.players).find(id => id.startsWith('bot_'));
  if (!botId) return;
  
  const bot = room.players[botId];

  console.log(`AI Turn in room ${roomId}...`);
  setTimeout(() => {
    let playedFromDiscard = false;
    let cardToDiscard = null;

    // 1. Intentar robar del pozo de descarte primero
    if (room.discard.length > 0) {
      const topDiscard = room.discard[room.discard.length - 1];
      const meldWithDiscard = findBestMeld(bot.hand, topDiscard);
      
      if (meldWithDiscard) {
        // Tomar del pozo
        room.discard.pop();
        room.table.push({ ownerId: botId, cards: meldWithDiscard });
        
        // Quitar las cartas de la mano que se usaron en el juego (excluyendo la del pozo)
        const meldIds = meldWithDiscard.map(c => c.id);
        bot.hand = bot.hand.filter(c => !meldIds.includes(c.id));
        playedFromDiscard = true;
        console.log('AI formó juego robando del pozo!', meldWithDiscard);
        
        // Descartar una carta
        if (bot.hand.length > 0) {
           cardToDiscard = pickCardToDiscard(botId, room, bot.hand);
        }
      }
    }

    // 2. Si no pudo usar el pozo, roba del mazo
    if (!playedFromDiscard && room.deck.length > 0) {
      const drawnCard = room.deck.shift();
      const meldWithDeck = findBestMeld(bot.hand, drawnCard);
      
      if (meldWithDeck) {
         room.table.push({ ownerId: botId, cards: meldWithDeck });
         const meldIds = meldWithDeck.map(c => c.id);
         bot.hand = bot.hand.filter(c => !meldIds.includes(c.id));
         console.log('AI formó juego robando del mazo!', meldWithDeck);
         
         if (bot.hand.length > 0) {
           cardToDiscard = pickCardToDiscard(botId, room, bot.hand);
         }
      } else {
         // No le sirvió, la descarta
         cardToDiscard = drawnCard;
      }
    }

    if (cardToDiscard) {
      room.discard.push(cardToDiscard);
    }

    // Check Win Condition for Bot
    const botTableCards = room.table.filter(g => g.ownerId === botId).reduce((sum, g) => sum + g.cards.length, 0);
    if (botTableCards === 9) {
      room.winner = botId;
    } else if (room.deck.length === 0 && room.discard.length === 0) {
      room.winner = 'empate';
    }

    const playerIds = Object.keys(room.players);
    room.currentTurn = playerIds.find(id => id !== botId); // Return turn to human
    room.hasDrawn = false; // Reset hasDrawn for human
    io.to(roomId).emit('roomUpdated', room);
  }, 1500);
};

io.on('connection', (socket) => {
  socket.on('createRoom', ({ roomId, playerName, isBotMatch }, callback) => {
    if (rooms[roomId]) return callback({ error: 'Room already exists' });
    
    rooms[roomId] = {
      id: roomId,
      isBotMatch: !!isBotMatch,
      players: {},
      deck: [],
      discard: [],
      table: [],
      currentTurn: null,
      hasDrawn: false,
      winner: null,
      phase: 'lobby',
      exchangeSelections: {}
    };
    
    socket.join(roomId);
    rooms[roomId].players[socket.id] = { id: socket.id, name: playerName || 'Player 1', hand: [] };
    
    if (isBotMatch) {
      rooms[roomId].players['bot_1'] = { id: 'bot_1', name: 'Máquina (Difícil)', hand: [] };
    }
    
    callback({ success: true, room: rooms[roomId] });
  });

  socket.on('joinRoom', ({ roomId, playerName }, callback) => {
    const room = rooms[roomId];
    if (room && Object.keys(room.players).length < 2 && !room.isBotMatch) {
      room.players[socket.id] = { id: socket.id, name: playerName, hand: [] };
      socket.join(roomId);
      callback({ success: true, room });
      io.to(roomId).emit('roomUpdated', room);
      console.log(`User ${socket.id} joined room ${roomId}`);
    } else {
      callback({ success: false, error: 'Sala llena o no encontrada' });
    }
  });

  socket.on('leaveRoom', ({ roomId }) => {
    const room = rooms[roomId];
    if (room) {
      delete room.players[socket.id];
      socket.leave(roomId);
      
      // Si la sala queda vacía, borrarla
      if (Object.keys(room.players).length === 0) {
        delete rooms[roomId];
        console.log(`Room ${roomId} deleted because it's empty.`);
      } else {
        // Notificar al otro jugador que ganaste por abandono (o resetear sala)
        room.winner = Object.keys(room.players)[0]; // El que queda gana
        io.to(roomId).emit('roomUpdated', room);
      }
    }
  });

  socket.on('dealCards', ({ roomId }) => {
    const room = rooms[roomId];
    if (!room) return;
    if (Object.keys(room.players).length < 2 && !room.isBotMatch) {
      return;
    }

    room.deck = generateDeck();
    room.discard = [];
    room.table = [];
    room.currentTurn = Object.keys(room.players)[0]; // Host starts
    room.winner = null;
    room.hasDrawn = false;
    room.phase = 'exchange';
    room.exchangeSelections = {};
    room.gameId = Date.now();

    for (const playerId in room.players) {
      room.players[playerId].hand = [];
      for (let i = 0; i < 8; i++) {
        room.players[playerId].hand.push(room.deck.shift());
      }
    }
    
    // Si es vs IA, la IA escoge una carta aleatoria de su mano inmediatamente
    if (room.isBotMatch) {
      const botId = Object.keys(room.players).find(id => id.startsWith('bot_'));
      const botHand = room.players[botId].hand;
      room.exchangeSelections[botId] = botHand[Math.floor(Math.random() * botHand.length)].id;
    }

    io.to(roomId).emit('roomUpdated', room);
  });

  socket.on('selectExchangeCard', ({ roomId, cardId }) => {
    const room = rooms[roomId];
    if (!room || room.phase !== 'exchange') return;

    room.exchangeSelections[socket.id] = cardId;

    // Si ambos ya seleccionaron
    if (Object.keys(room.exchangeSelections).length === 2) {
      const pIds = Object.keys(room.players);
      const id1 = pIds[0];
      const id2 = pIds[1];
      
      const cardId1 = room.exchangeSelections[id1];
      const cardId2 = room.exchangeSelections[id2];

      const p1Hand = room.players[id1].hand;
      const p2Hand = room.players[id2].hand;

      const idx1 = p1Hand.findIndex(c => c.id === cardId1);
      const idx2 = p2Hand.findIndex(c => c.id === cardId2);

      if (idx1 !== -1 && idx2 !== -1) {
        // Intercambiar las cartas
        const c1 = p1Hand.splice(idx1, 1)[0];
        const c2 = p2Hand.splice(idx2, 1)[0];
        p1Hand.push(c2);
        p2Hand.push(c1);
      }

      room.phase = 'playing';
      room.exchangeSelections = {};
    }

    io.to(roomId).emit('roomUpdated', room);
  });

  socket.on('moveCard', ({ roomId, cardId, fromZone, toZone }) => {
    const room = rooms[roomId];
    if (!room || room.phase !== 'playing') return;

    let card = null;

    if (fromZone === 'deck') {
      card = room.deck.find(c => c.id === cardId);
      room.deck = room.deck.filter(c => c.id !== cardId);
    } else if (fromZone === 'discard') {
      card = room.discard.find(c => c.id === cardId);
      room.discard = room.discard.filter(c => c.id !== cardId);
    } else if (fromZone === 'hand') {
      const player = room.players[socket.id];
      if (player) {
        card = player.hand.find(c => c.id === cardId);
        player.hand = player.hand.filter(c => c.id !== cardId);
      }
    } else if (fromZone.startsWith('table-')) {
      const idx = parseInt(fromZone.split('-')[1]);
      if (room.table[idx]) {
        card = room.table[idx].cards.find(c => c.id === cardId);
        room.table[idx].cards = room.table[idx].cards.filter(c => c.id !== cardId);
        if (room.table[idx].cards.length === 0) room.table.splice(idx, 1);
      }
    }

    if (!card) return;

    // Prevent drawing more than once per turn
    if (fromZone === 'deck' && toZone === 'discard') {
      if (room.hasDrawn) return; // Ya robó!
      room.hasDrawn = true;
    }

    if (toZone === 'deck') {
      room.deck.unshift(card);
    } else if (toZone === 'discard') {
      room.discard.push(card);
    } else if (toZone === 'hand') {
      const targetPlayer = room.players[socket.id];
      if (targetPlayer) targetPlayer.hand.push(card);
    } else if (toZone === 'table-new') {
      room.table.push({ ownerId: socket.id, cards: [card] });
    } else if (toZone.startsWith('table-')) {
      const idx = parseInt(toZone.split('-')[1]);
      if (!isNaN(idx) && room.table[idx]) {
        room.table[idx].cards.push(card);
      }
    }

    // Check Win Condition
    let winnerId = null;
    const myTableCards = room.table.filter(g => g.ownerId === socket.id).reduce((sum, g) => sum + g.cards.length, 0);
    if (myTableCards === 9) {
      winnerId = socket.id;
    }

    // Change turn if human discarded
    if (toZone === 'discard' && fromZone === 'hand') {
      const playerIds = Object.keys(room.players);
      room.currentTurn = playerIds.find(id => id !== socket.id);
      room.hasDrawn = false;
    }

    if (winnerId) {
      room.winner = winnerId;
    } else if (room.deck.length === 0 && room.discard.length === 0) {
      room.winner = 'empate';
    }

    io.to(roomId).emit('roomUpdated', room);

    // Trigger AI if it's AI's turn now
    if (room.isBotMatch && room.currentTurn !== socket.id && !room.winner) {
      runAITurn(roomId);
    }
  });

  socket.on('passTurn', ({ roomId }) => {
    const room = rooms[roomId];
    if (!room) return;
    
    // Only pass if it's your turn
    if (room.currentTurn !== socket.id) return;
    
    const playerIds = Object.keys(room.players);
    room.currentTurn = playerIds.find(id => id !== socket.id);
    room.hasDrawn = false;
    
    io.to(roomId).emit('roomUpdated', room);

    if (room.isBotMatch) {
      runAITurn(roomId);
    }
  });

  socket.on('disconnect', () => {
    for (const roomId in rooms) {
      const room = rooms[roomId];
      if (room.players[socket.id]) {
        delete room.players[socket.id];
        if (Object.keys(room.players).length === 0 || (Object.keys(room.players).length === 1 && room.isBotMatch)) {
          delete rooms[roomId];
          console.log(`Room ${roomId} deleted because it's empty.`);
        } else {
          // Si el jugador se desconectó a media partida, el oponente gana
          room.winner = Object.keys(room.players)[0];
          socket.to(roomId).emit('roomUpdated', room);
        }
      }
    }
  });
});

app.use((req, res) => {
  res.sendFile(path.join(__dirname, '../client/dist/index.html'));
});

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
