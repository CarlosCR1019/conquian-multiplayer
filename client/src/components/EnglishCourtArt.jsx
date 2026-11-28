import { useId } from 'react';

const SUIT_PALETTES = {
  spades: {
    primary: '#0f172a',
    secondary: '#1d4ed8',
    metal: '#cbd5e1',
    trim: '#e2e8f0',
    bgLight: '#f1f5f9',
    emblemFill: '#0f172a',
    gem: '#38bdf8',
    hair: '#1e293b'
  },
  hearts: {
    primary: '#991b1b',
    secondary: '#dc2626',
    metal: '#fbbf24',
    trim: '#fde68a',
    bgLight: '#fef2f2',
    emblemFill: '#b91c1c',
    gem: '#ef4444',
    hair: '#451a03'
  },
  diamonds: {
    primary: '#ea580c',
    secondary: '#b91c1c',
    metal: '#f59e0b',
    trim: '#fef08a',
    bgLight: '#fffbeb',
    emblemFill: '#dc2626',
    gem: '#facc15',
    hair: '#78350f'
  },
  clubs: {
    primary: '#14532d',
    secondary: '#0f172a',
    metal: '#ca8a04',
    trim: '#fde047',
    bgLight: '#f0fdf4',
    emblemFill: '#0f172a',
    gem: '#22c55e',
    hair: '#27272a'
  }
};

const SuitVector = ({ suit, cx, cy, scale = 1, fill, stroke = 'none', strokeWidth = 0 }) => {
  const transform = `translate(${cx}, ${cy}) scale(${scale})`;
  if (suit === 'spades') {
    return (
      <path
        transform={transform}
        d="M0 -12 C-7 -4 -12 1 -10 7 C-8 11 -3 11 -1 8 C-1 11 -3 13 -5 14 L5 14 C3 13 1 11 1 8 C3 11 8 11 10 7 C12 1 -7 -4 0 -12 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  }
  if (suit === 'hearts') {
    return (
      <path
        transform={transform}
        d="M0 11 C-2 9 -12 2 -12 -5 C-12 -10 -7 -13 -3 -11 C-1 -10 0 -8 0 -6 C0 -8 1 -10 3 -11 C7 -13 12 -10 12 -5 C12 2 2 9 0 11 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  }
  if (suit === 'diamonds') {
    return (
      <path
        transform={transform}
        d="M0 -13 L10 0 L0 13 L-10 0 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  }
  return (
    <g transform={transform} fill={fill} stroke={stroke} strokeWidth={strokeWidth}>
      <circle cx="0" cy="-6" r="5.5" />
      <circle cx="-5.8" cy="2.5" r="5.5" />
      <circle cx="5.8" cy="2.5" r="5.5" />
      <path d="M-2 4 L-5 13 L5 13 L2 4 Z" />
    </g>
  );
};

const CourtBackdrop = ({ suit, palette, gradId }) => (
  <g>
    <rect x="2" y="2" width="116" height="166" rx="7" fill={`url(#${gradId})`} />
    {suit === 'diamonds' && (
      <g opacity="0.22" fill={palette.metal}>
        <polygon points="24,22 30,30 24,38 18,30" />
        <polygon points="96,22 102,30 96,38 90,30" />
        <polygon points="20,136 26,144 20,152 14,144" />
        <polygon points="100,136 106,144 100,152 94,144" />
      </g>
    )}
    {suit === 'spades' && (
      <path
        d="M14 18 L106 18 M14 152 L106 152"
        stroke={palette.secondary}
        strokeWidth="1.2"
        strokeDasharray="3 3"
        opacity="0.45"
      />
    )}
    {suit === 'hearts' && (
      <g opacity="0.2" fill={palette.secondary}>
        <circle cx="20" cy="26" r="4" />
        <circle cx="100" cy="26" r="4" />
      </g>
    )}
    {suit === 'clubs' && (
      <path
        d="M14 26 Q60 10 106 26"
        fill="none"
        stroke={palette.primary}
        strokeWidth="1.6"
        opacity="0.35"
      />
    )}
  </g>
);

const JackFigure = ({ suit, p }) => (
  <g>
    {/* Plume + Noble Beret */}
    <path d="M68 24 Q88 12 96 24 Q84 30 72 32 Z" fill={p.metal} stroke="#0f172a" strokeWidth="1.2" />
    <ellipse cx="60" cy="36" rx="22" ry="9" fill={p.primary} stroke="#0f172a" strokeWidth="1.5" />
    <path d="M39 38 Q60 30 81 38 L78 44 Q60 39 42 44 Z" fill={p.secondary} stroke="#0f172a" strokeWidth="1.2" />
    {/* Hair */}
    <path d="M42 44 C36 52 38 66 43 71 L47 64 Z" fill={p.hair} />
    <path d="M78 44 C84 52 82 66 77 71 L73 64 Z" fill={p.hair} />
    {/* Head */}
    <ellipse cx="60" cy="57" rx="15" ry="17" fill="#fde2c4" stroke="#0f172a" strokeWidth="1.5" />
    {/* Features */}
    <circle cx="54" cy="55" r="1.7" fill="#0f172a" />
    <circle cx="66" cy="55" r="1.7" fill="#0f172a" />
    <path d="M51 51 Q54 49 57 51 M63 51 Q66 49 69 51" fill="none" stroke={p.hair} strokeWidth="1.2" />
    <path d="M59 56 L58 61 L61 62" fill="none" stroke="#9a6b4c" strokeWidth="1.2" />
    <path d="M56 66 Q60 69 64 66" fill="none" stroke="#991b1b" strokeWidth="1.4" strokeLinecap="round" />

    {/* Slashed Renaissance Tunic */}
    <path d="M30 148 L36 86 Q48 76 60 76 Q72 76 84 86 L90 148 Z" fill={p.primary} stroke="#0f172a" strokeWidth="1.6" />
    <path d="M44 79 L60 110 L76 79" fill={p.secondary} stroke="#0f172a" strokeWidth="1.3" />
    <path d="M60 77 L60 148" stroke={p.trim} strokeWidth="2.4" />
    {/* Gold Collar */}
    <path d="M43 78 L60 88 L77 78 L72 73 L60 78 L48 73 Z" fill={p.metal} stroke="#0f172a" strokeWidth="1.2" />
    {suit === 'diamonds' && (
      <g fill={p.trim} opacity="0.9">
        <polygon points="48,108 54,116 48,124 42,116" />
        <polygon points="72,108 78,116 72,124 66,116" />
      </g>
    )}
    {suit === 'clubs' && (
      <g fill={p.trim} opacity="0.88">
        <circle cx="48" cy="116" r="3" />
        <circle cx="72" cy="116" r="3" />
      </g>
    )}

    {/* Unique Prop per Suit */}
    {suit === 'spades' && (
      <g>
        <line x1="25" y1="22" x2="31" y2="146" stroke="#475569" strokeWidth="3.2" />
        <path d="M25 14 C16 26 14 36 25 41 C36 36 34 26 25 14 Z" fill={p.metal} stroke="#0f172a" strokeWidth="1.4" />
        <ellipse cx="29" cy="108" rx="6" ry="5" fill="#fde2c4" stroke="#0f172a" strokeWidth="1.3" />
      </g>
    )}
    {suit === 'hearts' && (
      <g>
        <path d="M89 56 Q99 78 92 104" fill="none" stroke="#15803d" strokeWidth="2.8" />
        <ellipse cx="96" cy="70" rx="6" ry="3.2" transform="rotate(-25 96 70)" fill="#22c55e" stroke="#14532d" strokeWidth="1" />
        <path d="M88 46 L94 68 L83 68 Z" fill={p.metal} stroke="#0f172a" strokeWidth="1.2" />
        <circle cx="91" cy="106" r="5.5" fill="#fde2c4" stroke="#0f172a" strokeWidth="1.3" />
      </g>
    )}
    {suit === 'diamonds' && (
      <g>
        <line x1="26" y1="26" x2="32" y2="144" stroke="#78350f" strokeWidth="3" />
        <polygon points="26,12 34,26 26,40 18,26" fill={p.metal} stroke="#0f172a" strokeWidth="1.4" />
        <ellipse cx="30" cy="106" rx="5.5" ry="5" fill="#fde2c4" stroke="#0f172a" strokeWidth="1.3" />
      </g>
    )}
    {suit === 'clubs' && (
      <g>
        <line x1="92" y1="30" x2="88" y2="144" stroke="#78350f" strokeWidth="3.4" />
        <circle cx="92" cy="27" r="5" fill={p.metal} stroke="#0f172a" strokeWidth="1.2" />
        <circle cx="86" cy="31" r="4.5" fill="#22c55e" stroke="#14532d" strokeWidth="1.1" />
        <circle cx="98" cy="31" r="4.5" fill="#22c55e" stroke="#14532d" strokeWidth="1.1" />
        <circle cx="89" cy="106" r="5.5" fill="#fde2c4" stroke="#0f172a" strokeWidth="1.3" />
      </g>
    )}
  </g>
);

const QueenFigure = ({ suit, p }) => (
  <g>
    {/* Veil behind head */}
    <path d="M40 38 Q30 78 33 118 L46 112 L46 46 Z" fill={p.secondary} stroke="#0f172a" strokeWidth="1.2" />
    <path d="M80 38 Q90 78 87 118 L74 112 L74 46 Z" fill={p.secondary} stroke="#0f172a" strokeWidth="1.2" />
    {/* Coronet */}
    <path d="M42 38 L44 21 L52 30 L60 16 L68 30 L76 21 L78 38 Z" fill={p.metal} stroke="#0f172a" strokeWidth="1.4" />
    <circle cx="60" cy="16" r="2.6" fill={p.gem} />
    <circle cx="44" cy="21" r="2" fill={p.trim} />
    <circle cx="76" cy="21" r="2" fill={p.trim} />
    {/* Hair */}
    <path d="M43 39 Q60 34 77 39 Q81 55 75 69 L45 69 Q39 55 43 39 Z" fill={p.hair} />
    {/* Face */}
    <ellipse cx="60" cy="55" rx="14" ry="16" fill="#fde2c4" stroke="#0f172a" strokeWidth="1.5" />
    <circle cx="54.5" cy="53" r="1.6" fill="#0f172a" />
    <circle cx="65.5" cy="53" r="1.6" fill="#0f172a" />
    <circle cx="50" cy="59" r="2.2" fill="#f87171" opacity="0.45" />
    <circle cx="70" cy="59" r="2.2" fill="#f87171" opacity="0.45" />
    <path d="M56 64 Q60 67 64 64" fill="none" stroke="#be123c" strokeWidth="1.5" strokeLinecap="round" />
    {/* Pearl Necklace */}
    <path d="M47 74 Q60 82 73 74" fill="none" stroke="#f8fafc" strokeWidth="2.8" strokeDasharray="1 4" strokeLinecap="round" />

    {/* Gown & Bodice */}
    <path d="M28 148 L37 82 Q48 76 60 76 Q72 76 83 82 L92 148 Z" fill={p.primary} stroke="#0f172a" strokeWidth="1.6" />
    <path d="M46 82 L60 148 L74 82 Q60 87 46 82 Z" fill={p.secondary} stroke={p.trim} strokeWidth="1.4" />
    <path d="M42 81 L60 92 L78 81" fill="none" stroke={p.metal} strokeWidth="2.4" />

    {/* Unique Prop held by Queen */}
    {suit === 'spades' && (
      <g>
        <line x1="90" y1="36" x2="86" y2="142" stroke={p.metal} strokeWidth="3.4" />
        <SuitVector suit="spades" cx={90} cy={30} scale={0.78} fill={p.primary} stroke={p.metal} strokeWidth={1.3} />
        <circle cx="88" cy="106" r="5" fill="#fde2c4" stroke="#0f172a" strokeWidth="1.2" />
      </g>
    )}
    {suit === 'hearts' && (
      <g>
        <line x1="88" y1="62" x2="85" y2="112" stroke="#166534" strokeWidth="2.8" />
        <circle cx="88" cy="53" r="8.5" fill="#e11d48" stroke="#881337" strokeWidth="1.4" />
        <path d="M84 52 Q88 47 92 52 Q89 57 84 52 Z" fill="#fda4af" />
        <circle cx="86" cy="102" r="5" fill="#fde2c4" stroke="#0f172a" strokeWidth="1.2" />
      </g>
    )}
    {suit === 'diamonds' && (
      <g transform="translate(88, 56)">
        <line x1="0" y1="8" x2="-2" y2="56" stroke="#78350f" strokeWidth="2.6" />
        <circle cx="0" cy="0" r="10" fill={p.metal} stroke="#0f172a" strokeWidth="1.3" />
        <polygon points="0,-12 7,0 0,12 -7,0" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1" />
        <circle cx="-2" cy="46" r="5" fill="#fde2c4" stroke="#0f172a" strokeWidth="1.2" />
      </g>
    )}
    {suit === 'clubs' && (
      <g>
        <line x1="88" y1="62" x2="86" y2="112" stroke="#166534" strokeWidth="2.8" />
        <SuitVector suit="clubs" cx={88} cy={53} scale={0.85} fill="#22c55e" stroke="#0f172a" strokeWidth={1.2} />
        <circle cx="86" cy="102" r="5" fill="#fde2c4" stroke="#0f172a" strokeWidth="1.2" />
      </g>
    )}
  </g>
);

const KingFigure = ({ suit, p }) => (
  <g>
    {/* Crown */}
    <path d="M40 36 L41 18 L51 27 L60 12 L69 27 L79 18 L80 36 Z" fill={p.metal} stroke="#0f172a" strokeWidth="1.5" />
    <path d="M42 35 Q60 27 78 35 Z" fill={p.primary} />
    <circle cx="60" cy="12" r="3" fill={p.gem} />
    <circle cx="49" cy="31" r="2" fill={p.gem} />
    <circle cx="71" cy="31" r="2" fill={p.gem} />

    {/* Sword behind head specifically for classic King of Hearts */}
    {suit === 'hearts' && (
      <g>
        <polygon points="10,44 38,44 38,38 42,38 42,50 38,50 38,44" fill={p.metal} stroke="#0f172a" strokeWidth="1.2" />
        <rect x="8" y="42" width="102" height="4.5" rx="2" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.2" />
      </g>
    )}

    {/* Hair & Face */}
    <path d="M40 38 C36 48 36 62 41 68 L79 68 C84 62 84 48 80 38 Z" fill={p.hair} />
    <ellipse cx="60" cy="54" rx="15" ry="16" fill="#fde2c4" stroke="#0f172a" strokeWidth="1.5" />
    {/* Royal Beard & Mustache */}
    <path d="M46 56 Q60 80 74 56 Q72 74 60 77 Q48 74 46 56 Z" fill={p.hair} stroke="#0f172a" strokeWidth="1.2" />
    <path d="M51 58 Q60 54 69 58 Q65 62 60 60 Q55 62 51 58 Z" fill={p.hair} />
    <circle cx="54" cy="50" r="1.7" fill="#0f172a" />
    <circle cx="66" cy="50" r="1.7" fill="#0f172a" />

    {/* Royal Mantle & Ermine */}
    <path d="M24 148 L31 82 Q45 72 60 72 Q75 72 89 82 L96 148 Z" fill={p.primary} stroke="#0f172a" strokeWidth="1.6" />
    <path d="M43 82 L60 148 L77 82 Z" fill={p.secondary} stroke={p.trim} strokeWidth="1.4" />
    {/* Ermine Cape */}
    <path d="M31 82 Q44 72 60 74 Q76 72 89 82 L84 96 Q60 90 36 96 Z" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.4" />
    <g fill="#0f172a">
      <circle cx="42" cy="85" r="1.4" />
      <circle cx="52" cy="83" r="1.4" />
      <circle cx="68" cy="83" r="1.4" />
      <circle cx="78" cy="85" r="1.4" />
    </g>
    {/* Royal Chain Collar */}
    <path d="M42 78 Q60 90 78 78" fill="none" stroke={p.metal} strokeWidth="3.2" />

    {/* Unique Prop per Suit */}
    {suit === 'spades' && (
      <g>
        <polygon points="24,14 28,22 28,96 20,96 20,22" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.4" />
        <rect x="14" y="96" width="20" height="4.5" rx="2" fill={p.metal} stroke="#0f172a" strokeWidth="1.2" />
        <line x1="24" y1="100" x2="24" y2="114" stroke="#78350f" strokeWidth="4" />
        <circle cx="24" cy="107" r="5.5" fill="#fde2c4" stroke="#0f172a" strokeWidth="1.3" />
      </g>
    )}
    {suit === 'diamonds' && (
      <g>
        <line x1="25" y1="20" x2="29" y2="132" stroke="#78350f" strokeWidth="3.5" />
        <path d="M25 22 L11 16 Q8 32 13 46 L25 38 Z" fill={p.metal} stroke="#0f172a" strokeWidth="1.4" />
        <path d="M26 24 L36 28 L26 34 Z" fill={p.metal} stroke="#0f172a" strokeWidth="1.1" />
        <circle cx="28" cy="106" r="5.5" fill="#fde2c4" stroke="#0f172a" strokeWidth="1.3" />
      </g>
    )}
    {suit === 'clubs' && (
      <g>
        <line x1="90" y1="62" x2="90" y2="74" stroke={p.metal} strokeWidth="2.6" />
        <line x1="85" y1="67" x2="95" y2="67" stroke={p.metal} strokeWidth="2.4" />
        <circle cx="90" cy="86" r="12" fill={p.metal} stroke="#0f172a" strokeWidth="1.5" />
        <path d="M78 86 L102 86 M90 74 L90 98" stroke="#78350f" strokeWidth="1.6" />
        <circle cx="88" cy="102" r="5.5" fill="#fde2c4" stroke="#0f172a" strokeWidth="1.3" />
      </g>
    )}
    {suit === 'hearts' && (
      <circle cx="90" cy="104" r="5.5" fill="#fde2c4" stroke="#0f172a" strokeWidth="1.3" />
    )}
  </g>
);

export const EnglishCourtArt = ({ rank, suit }) => {
  const uid = useId().replace(/:/g, '');
  const p = SUIT_PALETTES[suit] || SUIT_PALETTES.spades;
  const gradId = `engCourtBg-${uid}`;

  return (
    <svg
      viewBox="0 0 120 170"
      className="english-court-art-svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={p.bgLight} />
          <stop offset="100%" stopColor="#ffffff" />
        </linearGradient>
      </defs>

      <CourtBackdrop suit={suit} palette={p} gradId={gradId} />

      {rank === 11 && <JackFigure suit={suit} p={p} />}
      {rank === 12 && <QueenFigure suit={suit} p={p} />}
      {rank === 13 && <KingFigure suit={suit} p={p} />}

      {/* Lower-center heraldic suit medallion so every figure shows its suit unmistakably */}
      <g transform="translate(60, 146)">
        <rect
          x="-19"
          y="-15"
          width="38"
          height="28"
          rx="8"
          fill="#ffffff"
          fillOpacity="0.92"
          stroke={p.metal}
          strokeWidth="1.5"
        />
        <SuitVector suit={suit} cx={0} cy={-1} scale={0.85} fill={p.emblemFill} />
      </g>
    </svg>
  );
};
