export const GAME_GUIDES = {
  conquian: {
    id: 'conquian',
    title: 'Conquián Mexicano',
    category: 'spanish',
    categoryLabel: 'Baraja Española',
    icon: '👑',
    players: '2 a 4 jugadores (Online o vs Bots)',
    modeBadge: 'Salas Online + IA',
    deck: 'Baraja Española de 40 cartas (sin 8 ni 9)',
    duration: '8 – 15 min por mano',
    summary: 'El juego de naipes tradicional por excelencia en México. Combina estrategia, lectura del rival y reacomodo de juegos hasta bajar 9 cartas válidas en tu mesa.',
    objective: 'Ser el primer jugador en reunir al menos 9 cartas bajadas sobre tu mesa organizadas en Tercias, Cuartetos o Corridas válidas.',
    setup: 'Cada jugador recibe 8 cartas al inicio y el resto forma el Mazo central. Antes de comenzar el primer turno, cada jugador elige 1 carta de su mano para intercambiarla en sentido horario.',
    howToPlay: [
      'En tu turno tienes dos caminos principales: usar la carta superior del Pozo para bajar o extender una jugada, o tocar el Mazo para voltear una carta nueva.',
      'Las cartas sacadas del Mazo o del Pozo nunca entran a tu mano: o se bajan inmediatamente en combinación en tu mesa, o quedan sobre el Pozo.',
      'Forzar al rival (meter carta): si una carta del Pozo (o la carta de tu mano al momento de descartar) encaja en una Tercia o Corrida abierta del rival, puedes forzarla en su mesa — ¡quedará obligado a descartar 1 carta!',
      'Si bajas una combinación usando carta del Pozo/Mazo y aún te quedan cartas en mano, debes descartar 1 carta al Pozo (o forzarla en un rival) para cerrar tu turno.',
      'Reacomodo estratégico: puedes tocar cartas ya bajadas en tu mesa para dividir un Cuarteto o Corrida de 4 y formar una nueva Tercia o Corrida válida.',
      'Cuando tus cartas en mesa + mano (+ Pozo opcional) formen una partición exacta de 9 o más cartas, pulsa "¡CONQUIÁN! (Ganar)" para llevarte la partida.'
    ],
    scoringTable: [
      { item: 'Tercia / Cuarteto', value: '3 o 4 cartas', note: 'Mismo número y palos distintos (ej. 7 Oros, 7 Copas, 7 Espadas).' },
      { item: 'Corrida Española', value: '3+ consecutivas', note: 'Mismo palo en orden 1-2-3-4-5-6-7-10-11-12 (el 7 enlaza directo al 10).' },
      { item: 'Salas Multi-Jugador', value: '2 a 4 jugadores', note: 'Puedes abrir sala online por código o enfrentar hasta 3 Bots.' }
    ],
    proTips: [
      'Observa las cartas que tus rivales ya bajaron en mesa antes de descartar: nunca sueltes la carta que cierra su Tercia o extiende su Corrida.',
      'Conserva comodines naturales de secuencia como el 7 y la Sota (10), ya que conectan la parte baja con las figuras.',
      'Aprovecha el botón "Reacomodar" cuando tengas una Corrida de 4 cartas: separar un extremo suele desbloquear una Tercia ganadora.'
    ],
    faq: [
      { q: '¿Por qué no existe el 8 ni el 9 en Conquián?', a: 'La baraja española clásica de 40 naipes salta del 7 directamente a la Sota (10), el Caballo (11) y el Rey (12), por lo que 6-7-10 y 7-10-11 son corridas válidas.' },
      { q: '¿Cómo funciona el intercambio con 3 o 4 jugadores?', a: 'Cada jugador selecciona 1 carta boca abajo; al confirmarse todas, cada carta pasa al jugador siguiente en orden de mesa.' }
    ]
  },
  escoba: {
    id: 'escoba',
    title: 'Escoba del 15',
    category: 'spanish',
    categoryLabel: 'Baraja Española',
    icon: '🧹',
    players: '2 a 4 jugadores (Online o vs Bots)',
    modeBadge: 'Salas Online + IA',
    deck: 'Baraja Española de 40 cartas',
    duration: '6 – 12 min',
    summary: 'Agilidad mental y cálculo rápido: captura naipes del centro sumando exactamente 15 puntos y barre la mesa entera para anotar una Escoba.',
    objective: 'Acumular más puntos de ronda al terminar el mazo mediante Escobas, el 7 de Oros (Guindis) y las mayorías de sietes, oros y cartas totales.',
    setup: 'Se colocan 4 cartas boca arriba en el tapete y cada jugador recibe 3 cartas en mano. Cuando todos vacían su mano se reparten nuevas rondas de 3 cartas hasta agotar las 40.',
    howToPlay: [
      'En tu turno selecciona 1 carta de tu mano.',
      'Si junto con una o más cartas del centro suman exactamente 15 puntos, pulsa "Capturar (Suma 15)" para guardarlas en tu pila.',
      'Si ninguna combinación suma 15, elige tu carta y pulsa "Soltar Carta en Mesa".',
      'Si al capturar dejas la mesa completamente vacía, consigues una 🧹 ¡ESCOBA! que vale +1 punto directo.',
      'Al agotarse el mazo, quien realizó la última captura se lleva las cartas sobrantes del tapete y se calcula el marcador.'
    ],
    scoringTable: [
      { item: 'Escoba (limpiar la mesa)', value: '+1 punto', note: 'Se acumula cada vez que dejas el tapete vacío.' },
      { item: '7 de Oros (Guindis)', value: '+1 punto', note: 'Punto único para quien capture específicamente el 7🪙.' },
      { item: 'Mayoría de Sietes', value: '+1 punto', note: 'Para el líder único con más 7s capturados.' },
      { item: 'Mayoría de Oros / Cartas', value: '+1 pt c/u', note: '1 pt por más oros y 1 pt por más cartas totales (si hay empate, nadie suma).' },
      { item: 'Valor de Figuras', value: 'Sota=8, Cab=9, Rey=10', note: 'Del 1 al 7 conservan su valor numérico natural.' }
    ],
    proTips: [
      'Evita dejar cartas en mesa que sumen entre 5 y 14 puntos totales si el rival podría barrer con una figura o As.',
      'Prioriza siempre capturar el 7 de Oros y los sietes de otros palos: aseguran hasta 2 puntos de ronda.'
    ],
    faq: [
      { q: '¿Cuánto vale el Rey en Escoba del 15?', a: 'La Sota (10) vale 8, el Caballo (11) vale 9 y el Rey (12) vale 10 puntos para hacer sumas de 15.' },
      { q: '¿En qué se diferencia en mesas de 3 o 4 jugadores?', a: 'Las mayorías de Sietes, Oros y Cartas solo se asignan si hay un líder estricto sin empate.' }
    ]
  },
  brisca: {
    id: 'brisca',
    title: 'Brisca Española',
    category: 'spanish',
    categoryLabel: 'Baraja Española',
    icon: '⚔️',
    players: '2 a 4 jugadores (Online o vs Bots)',
    modeBadge: 'Salas Online + IA',
    deck: 'Baraja Española (40 cartas; 39 en mesa de 3P)',
    duration: '6 – 10 min',
    summary: 'Duelo táctico de bazas y cartas de triunfo con 120 puntos totales en juego. No estás obligado a seguir el palo, lo que permite guardar tus triunfos para el momento decisivo.',
    objective: 'Sumar más puntos que tus rivales en las cartas ganadas dentro de las bazas (en duelo 1v1 necesitas superar 60 puntos).',
    setup: 'Cada jugador recibe 3 cartas y se coloca una carta boca arriba bajo el mazo llamada "Muestra", que define el palo de Triunfo. En mesas de 3 jugadores se retira el 2 de Oros (0 pts) para repartir exacto.',
    howToPlay: [
      'Quien abre la baza tira 1 carta; el resto de la mesa responde en orden horario.',
      'A diferencia de otros juegos, en Brisca puedes tirar cualquier carta de tu mano aunque no sea del mismo palo.',
      'Gana la baza quien tire el Triunfo más alto; si no hay triunfos, gana la carta más alta del palo de salida.',
      'Al cerrar la baza, el ganador suma sus puntos y roba primero del mazo, seguido por los demás jugadores.',
      'La carta Muestra de triunfo siempre es la última carta que se roba del mazo.'
    ],
    scoringTable: [
      { item: 'As (1)', value: '11 puntos', note: 'Carta más fuerte del palo.' },
      { item: 'Tres (3)', value: '10 puntos', note: 'Segunda más fuerte (¡vence al Rey!).' },
      { item: 'Rey (12)', value: '4 puntos', note: 'Tercera en fuerza.' },
      { item: 'Caballo (11) / Sota (10)', value: '3 pts / 2 pts', note: 'Figuras intermedias.' },
      { item: 'Cartas blancas (2, 4, 5, 6, 7)', value: '0 puntos', note: 'Útiles para descartar en bazas perdidas o arrastrar con triunfo.' }
    ],
    proTips: [
      'No gastes Ases o Treses de palo normal al abrir bazas cuando sabes que el rival puede fallar con triunfo.',
      'Guarda un triunfo pequeño (como un 2 o 4) para cazar bazas donde ya cayeron un As o un Tres.'
    ],
    faq: [
      { q: '¿Por qué el 3 vale 10 puntos y gana al 12?', a: 'Es una regla histórica tradicional de la Brisca española e italiana que hace impredecible el cierre de bazas.' },
      { q: '¿Qué pasa si hay empate a 60 puntos en 1v1?', a: 'La partida se declara empate y recuperas tu apuesta.' }
    ]
  },
  siete: {
    id: 'siete',
    title: 'Siete y Medio (7.5)',
    category: 'spanish',
    categoryLabel: 'Baraja Española',
    icon: '🃏',
    players: '1 a 4 jugadores / bots vs La Banca',
    modeBadge: 'Casino Español • 1–4P',
    deck: 'Baraja Española (40 cartas / doble zapato)',
    duration: '1 – 3 min por ronda',
    summary: 'La versión tradicional hispana del Blackjack jugada con naipes españoles: acércate a 7.5 puntos sin pasarte, solo o en mesa de hasta 4 jugadores.',
    objective: 'Lograr una puntuación más cercana a 7.5 que la Banca sin superar el límite de 7.5.',
    setup: 'Antes de entrar eliges cuántos asientos participan (locales o Bots). Luego cada jugador ajusta su ficha y recibe 1 carta boca arriba.',
    howToPlay: [
      'Del 1 al 7 suman su número exacto; todas las figuras (Sota 10, Caballo 11, Rey 12) valen 0.5 puntos.',
      'Pulsa "Pedir Carta" para sumar más puntos o "Plantarse" cuando estés satisfecho con tu total.',
      'Si superas 7.5 pierdes automáticamente tu apuesta de la ronda.',
      'Cuando te plantas, la Banca descubre su juego y pide cartas hasta superarte (o plantarse en empate desde 6 puntos).'
    ],
    scoringTable: [
      { item: 'Siete y Medio Real (2 cartas: 7 + figura)', value: 'Pago 2.5x', note: 'Gana directo +150% neto sobre tu apuesta.' },
      { item: 'Victoria normal contra la Banca', value: 'Pago 2.0x', note: 'Recuperas tu apuesta + ganancia 1:1.' },
      { item: 'Empate exacto sin pasarse', value: 'Reembolso 1x', note: 'La apuesta regresa íntegra a tu saldo.' },
      { item: 'Pasarse (> 7.5)', value: 'Derrota', note: 'Se pierde la ficha apostada en la ronda.' }
    ],
    proTips: [
      'Con un 7 en mano vale la pena plantarse frente a cartas medianas de la Banca, pero pedir con 4 o menos suele ser rentable porque las figuras (12 de 40 cartas) solo suman 0.5.',
      'Nunca dividas mentalmente tu banca total en apuestas únicas: alterna fichas de 10, 25 y 50 para aguantar rachas.'
    ],
    faq: [
      { q: '¿Qué es Siete y Medio Real?', a: 'Se logra con exactamente 2 cartas: un 7 natural más cualquier figura (10, 11 o 12) sumando 7.5, y paga 2.5x.' }
    ]
  },
  burro: {
    id: 'burro',
    title: 'Burro Castigado',
    category: 'spanish',
    categoryLabel: 'Baraja Española',
    icon: '🐴',
    players: '2 a 8 jugadores (Solo Local en 1 dispositivo)',
    modeBadge: '🏠 Solo Local • Fiesta',
    deck: 'Baraja Española de 40 cartas',
    duration: '10 – 25 min',
    summary: 'El juego de fiesta por excelencia para pasar el teléfono en reuniones: suelta cartas por palo o valor, lanza cartas de castigo y evita completar la palabra B-U-R-R-O.',
    objective: 'Quedarte sin cartas en cada ronda. Quien termine con más cartas al cierre recibe una letra de B-U-R-R-O y cumple castigo.',
    setup: 'Solo disponible en modo local (2 a 8 personas). Eligen paquete de castigos (Fiesta, Convivio +18 o Personalizado) y se activa la pantalla privada entre turnos para evitar que alguien vea las cartas del anterior.',
    howToPlay: [
      'Cada jugador recibe 5 cartas (o 4 si son 7–8 jugadores) y queda una carta descubierta en el Pozo.',
      'En tu turno tira una carta que coincida en palo o número con el Pozo, o juega un Rey (12) como comodín.',
      'Si no tienes carta válida, toca el Mazo para robar. Si robas 3 veces seguidas en un mismo turno, cumples un mini-castigo de mala suerte.',
      'Las cartas 1 (As), 10 (Sota), 11 (Caballo) y 12 (Rey) activan efectos especiales y castigos instantáneos.',
      'Cuando alguien vacía su mano se termina la ronda, el que quedó con más cartas suma letra de B-U-R-R-O y aparece su tarjeta de castigo.'
    ],
    scoringTable: [
      { item: 'As (1)', value: '+2 Cartas', note: 'El siguiente jugador roba 2 cartas automáticamente y pierde su turno.' },
      { item: 'Sota (10)', value: 'Castigo Directo', note: 'Quien la tira elige libremente a cualquier rival para cumplir reto.' },
      { item: 'Caballo (11)', value: 'Reversa', note: 'Invierte el sentido de giro de toda la mesa.' },
      { item: 'Rey (12)', value: 'Comodín + 1 Carta', note: 'Cambia el palo activo y manda +1 carta al jugador elegido.' },
      { item: 'Completar B-U-R-R-O', value: 'Gran Castigo', note: 'Al juntar todas las letras elegidas pierde la partida y cumple castigo final.' }
    ],
    proTips: [
      'Guarda una Sota o un Rey para tu penúltimo turno: te permite asegurar salida rápida mientras dejas un castigo en la mesa.',
      'Aprovecha el paquete Personalizado antes de empezar para escribir los retos internos de tu grupo de amigos.'
    ],
    faq: [
      { q: '¿Por qué Burro Castigado es únicamente local?', a: 'Porque gran parte de la diversión ocurre cara a cara al pasar el dispositivo y cumplir los castigos presenciales en la reunión.' }
    ]
  },
  blackjack: {
    id: 'blackjack',
    title: 'Blackjack 21',
    category: 'english',
    categoryLabel: 'Baraja Inglesa',
    icon: '♠️',
    players: '1 a 4 jugadores / bots vs Crupier',
    modeBadge: 'Casino • Dividir (Split)',
    deck: 'Zapato de 4 barajas inglesas (208 cartas)',
    duration: '1 – 3 min por mano',
    summary: 'El clásico de casino donde cada As vale 1 u 11, puedes Dividir pares en manos separadas, Doblar apuesta y cobrar 3:2 por Blackjack Natural.',
    objective: 'Vencer la mano del crupier sumando hasta 21 puntos sin pasarte, solo o compartiendo mesa con hasta 4 jugadores.',
    setup: 'Al entrar configuras de 1 a 4 asientos (locales o Bots). El crupier reparte 2 cartas visibles a cada asiento y 1 visible + 1 oculta para la Banca.',
    howToPlay: [
      'Las cartas del 2 al 10 valen su número; J, Q y K valen 10; el As vale 11 o se ajusta a 1 si te fueras a pasar.',
      'Pulsa "Pedir" (Hit) para tomar otra carta o "Plantarse" (Stand) para cerrar tu mano.',
      'Si recibes dos cartas del mismo valor (ej. 6-6, 8-8, A-A o Q-10), pulsa "✂️ Dividir" para separarlas en dos manos independientes.',
      'Con tus primeras 2 cartas puedes pulsar "Doblar (2x)" (incluso después de dividir): duplicas la ficha y recibes 1 carta final.',
      'El crupier está obligado a pedir cartas hasta alcanzar al menos 17.'
    ],
    scoringTable: [
      { item: 'Blackjack Natural (As + 10/J/Q/K inicial)', value: 'Pago 3:2 (2.5x)', note: 'Ganas 1.5 veces tu apuesta si el crupier no tiene Blackjack.' },
      { item: 'Dividir Pares (Split)', value: 'Hasta 4 manos', note: 'Cada mano separada juega y cobra por separado (un 21 dividido paga 2x).' },
      { item: 'Victoria regular', value: 'Pago 2.0x', note: 'Doblas tu ficha apostada.' },
      { item: 'Empate (Push)', value: 'Reembolso 1x', note: 'Recuperas tu apuesta exacta.' }
    ],
    proTips: [
      'Divide siempre los pares de Ases (A-A) y Ochos (8-8), y divide 6-6 o 7-7 cuando el crupier muestre una carta débil (2 a 7).',
      'Doblar (2x) cuando tienes 10 u 11 frente a una carta débil del crupier (4, 5 o 6) es una de las jugadas más rentables.'
    ],
    faq: [
      { q: '¿Qué cartas puedo dividir (Split)?', a: 'Cualquier par inicial del mismo valor en Blackjack (por ejemplo 6-6, A-A o incluso 10-Q porque ambos valen 10), siempre que tengas monedas suficientes.' }
    ]
  },
  poker: {
    id: 'poker',
    title: "Texas Hold'em Poker",
    category: 'english',
    categoryLabel: 'Baraja Inglesa',
    icon: '🤠',
    players: '2 a 6 jugadores (Online o vs Bots)',
    modeBadge: 'Salas Online + IA',
    deck: 'Baraja Inglesa de 52 cartas',
    duration: '8 – 18 min',
    summary: 'Póker No-Limit hasta 6 asientos en vivo o contra bots tácticos: administra tus $500 iniciales de mesa a lo largo de Preflop, Flop, Turn y River.',
    objective: 'Ganar el bote formando la mejor mano de 5 cartas (combinando tus 2 privadas con las 5 comunitarias) o haciendo que la mesa se retire.',
    setup: 'Cada jugador arranca con $500 en fichas de mesa y ciegas rotativas de $10 / $20 en sentido horario alrededor del botón Dealer (D).',
    howToPlay: [
      'Preflop: cada asiento recibe 2 cartas privadas y decide Retirarse (Fold), Igualar/Pasar o Subir.',
      'Flop (3 comunitarias), Turn (4ª) y River (5ª): en cada calle hay una ronda completa de apuestas.',
      'Si un jugador apuesta todo su stack (All-In), las cartas comunitarias restantes se revelan automáticamente.',
      'Al llegar al Showdown se comparan todas las manos vivas y gana la mejor combinación (dividiendo el bote en empates).'
    ],
    scoringTable: [
      { item: 'Escalera Real / Escalera de Color', value: 'Niveles 9 – 8', note: '10-J-Q-K-A o 5 consecutivas del mismo palo.' },
      { item: 'Póker / Full House', value: 'Niveles 7 – 6', note: '4 iguales, o Tercia + Par.' },
      { item: 'Color / Escalera', value: 'Niveles 5 – 4', note: '5 del mismo palo, o 5 seguidas (incluye A-2-3-4-5).' },
      { item: 'Tercia / Doble Par / Un Par', value: 'Niveles 3 – 1', note: 'Desempata siempre por valor más alto y kickers.' }
    ],
    proTips: [
      'En mesas de 4 o 6 jugadores sé más selectivo preflop: pares altos, As-Rey y cartas conectadas del mismo palo rinden mejor contra múltiples rivales.',
      'Usa las apuestas por valor en el River cuando tengas Tercia o mejor y evita pagar subidas enormes solo con Carta Alta.'
    ],
    faq: [
      { q: '¿Qué pasa si dos jugadores empatan en el Showdown?', a: 'El servidor o motor local divide exactamente el bote entre los ganadores.' }
    ]
  },
  videopoker: {
    id: 'videopoker',
    title: 'Video Poker (Jacks or Better)',
    category: 'english',
    categoryLabel: 'Baraja Inglesa',
    icon: '🎰',
    players: '1 a 4 jugadores / bots en mesa',
    modeBadge: 'Casino Arcade • 250x',
    deck: 'Baraja Inglesa de 52 cartas',
    duration: '1 – 3 min por mano',
    summary: 'Póker electrónico de 5 cartas: juega solo o compite contra amigos y bots eligiendo qué cartas congelar (HOLD) para cobrar premios hasta 250x.',
    objective: 'Armar al menos un Par de Jotas (J), Reinas (Q), Reyes (K) o Ases (A), o vencer a los demás jugadores de la mesa.',
    setup: 'Configuras de 1 a 4 asientos (locales o Bots), eliges ficha y cada jugador juega su turno de 5 cartas.',
    howToPlay: [
      'Toca las cartas que quieres conservar para marcarlas con HOLD.',
      'Pulsa "Cambiar No Guardadas" para descartar las no marcadas y recibir reemplazos del mazo.',
      'En mesas de 2 a 4 jugadores, al terminar todos los turnos se muestra un Marcador comparando la mejor mano.'
    ],
    scoringTable: [
      { item: 'Escalera Real', value: '250x', note: '10-J-Q-K-A del mismo palo.' },
      { item: 'Escalera de Color / Póker', value: '50x / 25x', note: 'Premios mayores.' },
      { item: 'Full House / Color / Escalera', value: '9x / 6x / 4x', note: 'Retornos altos consistentes.' },
      { item: 'Tercia / Doble Par / Jotas+', value: '3x / 2x / 1x', note: 'Pares de 2 a 10 no pagan premio.' }
    ],
    proTips: [
      'Conserva siempre pares de Jotas o mayores antes que romperlos por proyectos abiertos.',
      'Con 4 cartas para Color o Escalera Real vale la pena tirar la quinta carta suelta.'
    ],
    faq: [
      { q: '¿Un par de 10s paga en Video Poker?', a: 'No; como indica el nombre "Jotas o Mejor", el premio mínimo comienza desde un par de Jotas (J).' }
    ]
  },
  solitaire: {
    id: 'solitaire',
    title: 'Solitario Klondike',
    category: 'english',
    categoryLabel: 'Baraja Inglesa',
    icon: '🂡',
    players: '1 a 4 jugadores (Duelo o Carrera vs Bots)',
    modeBadge: 'Paciencia • Duelo Misma Baraja',
    deck: 'Baraja Inglesa de 52 cartas',
    duration: '5 – 12 min',
    summary: 'El clásico atemporal de paciencia: ordena las 52 cartas por palo del As al Rey solo, en Duelo por turnos con la misma baraja o en Carrera contra Bots.',
    objective: 'Mover todas las cartas a las 4 bases superiores (Picas, Corazones, Diamantes, Tréboles) en orden ascendente A → K.',
    setup: 'Eliges modo Solo (1P), Duelo Local (2–4 jugadores con idéntica baraja inicial) o Carrera vs Bots.',
    howToPlay: [
      'En las 7 columnas ordena en forma descendente (K → 2) alternando colores rojo y negro.',
      'Las bases superiores reciben cartas del mismo palo empezando por el As (A) hasta el Rey (K).',
      'Solo un Rey (K) o una escalera encabezada por Rey puede colocarse en una columna vacía.',
      'En Duelo Local puedes pulsar "Terminar y Pasar Turno" para comparar cuántas cartas subió cada jugador con la misma baraja.'
    ],
    scoringTable: [
      { item: 'Completar las 4 Bases (52 cartas)', value: '+150 🪙 y +80 XP', note: 'Recompensa garantizada al completar la mesa.' },
      { item: 'Podio de Duelo Misma Baraja', value: '+50 🪙 extra', note: 'Gana quien coloque más cartas en menos movimientos y tiempo.' }
    ],
    proTips: [
      'Destapa siempre primero las columnas con más cartas boca abajo para maximizar opciones.',
      'No muevas un 2 o 3 a las bases si todavía lo necesitas como puente para acomodar cartas rojas/negras abajo.'
    ],
    faq: [
      { q: '¿Qué hace exactamente el botón Auto-Base?', a: 'Busca de forma segura si alguna carta disponible arriba de tus columnas o descarte encaja en una de las 4 bases y la sube automáticamente.' }
    ]
  },
  hilo: {
    id: 'hilo',
    title: 'Mayor o Menor (Hi-Lo)',
    category: 'english',
    categoryLabel: 'Baraja Inglesa',
    icon: '📈',
    players: '1 a 6 jugadores / bots (Duelo de Racha)',
    modeBadge: 'Multiplicador hasta 6x',
    deck: 'Baraja Inglesa de 52 cartas',
    duration: '30 seg – 3 min',
    summary: 'Juego ágil de rachas y nervios de acero: predice si la siguiente carta será Mayor o Menor solo o compite por el mejor bote contra amigos y bots.',
    objective: 'Encadenar aciertos consecutivos multiplicando tu bote según la probabilidad matemática de cada carta y cobrar a tiempo.',
    setup: 'Eliges de 1 a 6 jugadores, apuestas ficha y cada asiento juega su racha por turno.',
    howToPlay: [
      'Compara la Carta Actual (el 2 es la más baja, el As A es la más alta).',
      'Pulsa "Mayor" o "Menor": los multiplicadores cambian dinámicamente según cuántas cartas favorecen cada lado (hasta 6x en jugadas extremas).',
      'Si sale exactamente el mismo rango, el empate conserva intacto tu bote actual.',
      'Después de cualquier acierto puedes pulsar "Cobrar Bote" (Cash-Out) o seguir arriesgando.'
    ],
    scoringTable: [
      { item: 'Jugadas probables (ej. Mayor con un 3)', value: '1.12x – 1.4x', note: 'Multiplicador seguro para construir racha.' },
      { item: 'Jugadas intermedias (7 u 8)', value: '~1.7x – 2.0x', note: 'Balance entre riesgo y recompensa.' },
      { item: 'Jugadas arriesgadas (ej. Menor con un 4)', value: 'Hasta 6.0x', note: 'Paga enorme cuando aciertas contra pronóstico.' }
    ],
    proTips: [
      'Cobra cuando tu racha llegue a un 7 u 8 en medio de una ganancia grande; es el punto de mayor incertidumbre (50/50).'
    ],
    faq: [
      { q: '¿Qué pasa si sale una carta del mismo valor?', a: 'Cuenta como empate: no pierdes ni ganas multiplicador y tu racha y bote continúan vivos.' }
    ]
  },
  domino: {
    id: 'domino',
    title: 'Dominó Mexicano',
    category: 'mexican',
    categoryLabel: 'Mesa Mexicana',
    icon: '🁣',
    players: '2 a 4 jugadores (Online o vs Bots)',
    modeBadge: 'Salas Online + IA',
    deck: '28 fichas Doble 6 (del 0-0 al 6-6)',
    duration: '5 – 12 min',
    summary: 'El tradicional dominó mexicano de 28 fichas con mulas verticales, pozo para robar cuando falta ficha y resolución de juego trancado.',
    objective: 'Colocar todas tus fichas sobre la cadena de la mesa antes que nadie, o tener la menor suma de puntos si el juego se tranca.',
    setup: 'Cada jugador recibe 7 fichas (en 2P o 3P las sobrantes van al Pozo). Abre quien posea la mula más alta (normalmente 6-6).',
    howToPlay: [
      'En tu turno toca una ficha resaltada cuyo número coincida con el Extremo Izquierdo o Extremo Derecho de la cadena.',
      'Si una ficha entra por ambos extremos, el juego te deja elegir en cuál de las dos puntas colocarla.',
      'Si no tienes ficha compatible, robas del Pozo (si queda) o pasas el turno.',
      'Si todos los jugadores de la mesa pasan de forma consecutiva sin fichas jugables, el juego queda Trancado y gana quien sume menos puntos en su mano.'
    ],
    scoringTable: [
      { item: 'Ganar por Dominó', value: '0 fichas en mano', note: 'Victoria inmediata al colocar tu última ficha.' },
      { item: 'Juego Trancado', value: 'Menor suma de pips', note: 'Se suman todos los puntos restantes de cada mano; el menor total gana.' }
    ],
    proTips: [
      'Juega tus mulas altas (6-6, 5-5) temprano antes de quedar trancado con ellas en mano.',
      'Si llevas varios números iguales, intenta conservar uno abierto en una punta para forzar al rival a robar del pozo.'
    ],
    faq: [
      { q: '¿Qué pasa si dos jugadores empatan en puntos al trancarse?', a: 'La regla del salón declara empate y devuelve la apuesta cuando el puntaje más bajo está empatado.' }
    ]
  },
  loteria: {
    id: 'loteria',
    title: 'Lotería Mexicana',
    category: 'mexican',
    categoryLabel: 'Mesa Mexicana',
    icon: '🎺',
    players: '2 a 8 jugadores (Salas Online o vs Bots)',
    modeBadge: 'Salas hasta 8P + Voz',
    deck: '54 cartas tradicionales con versos',
    duration: '3 – 6 min',
    summary: '"¡Corre y se va corriendo!" Las 54 cartas tradicionales mexicanas cantadas en voz alta en salas online de hasta 8 jugadores o partidas rápidas contra bots.',
    objective: 'Colocar tus frijolitos 🫘 en las cartas de tu tabla 4×4 conforme salen del cantador y presionar "¡GRITAR LOTERÍA!" antes que los demás.',
    setup: 'Cada jugador tiene una tabla de 16 cartas aleatorias (puedes cambiar de tabla antes de iniciar). El anfitrión o tú eligen el patrón ganador y la velocidad del cantador.',
    howToPlay: [
      'Al iniciar, el Cantador anuncia carta por carta (con verso y narración de voz opcional).',
      'Toca tus cartas en la tabla para ponerles frijolito 🫘 — el sistema valida que esa carta realmente haya salido.',
      'En cuanto completes el patrón elegido (Línea, 4 Esquinas, 4 del Centro o Tabla Llena), pulsa el botón dorado "¡GRITAR LOTERÍA!".'
    ],
    scoringTable: [
      { item: 'Línea (Horizontal, Vertical o Diagonal)', value: '4 en raya', note: 'Partida rápida clásica.' },
      { item: '4 Esquinas / 4 del Centro', value: '4 posiciones clave', note: 'Requiere las 4 esquinas exteriores o el cuadro interior 2×2.' },
      { item: 'Tabla Llena', value: '16 de 16 casillas', note: 'Premio mayor de hasta +160 🪙.' }
    ],
    proTips: [
      'Antes de empezar revisa tu tabla con "Cambiar Tabla" si ves demasiadas cartas repetidas de partidas recientes o si prefieres distribuir figuras en las esquinas.',
      'Mantente atento al botón dorado: cuando salga tu última carta, marca el frijolito rápido y grita ¡Lotería! antes de que un rival reclame.'
    ],
    faq: [
      { q: '¿Se puede marcar una carta antes de que la canten?', a: 'No: tanto en partidas contra bots como en Salas Online el sistema verifica que la carta ya haya sido cantada por el servidor.' }
    ]
  }
};

export const GAME_GUIDES_LIST = Object.values(GAME_GUIDES);
