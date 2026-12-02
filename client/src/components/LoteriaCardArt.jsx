import React from 'react';

const INK = '#1e1b18';

function CardIllustration({ id }) {
  switch (id) {
    case 1: // El Gallo
      return (
        <g>
          <ellipse cx="50" cy="86" rx="22" ry="4" fill="rgba(0,0,0,0.14)" />
          <path d="M58 55 C72 42 84 44 82 58 C78 60 72 56 64 62 Z" fill="#15803d" stroke={INK} strokeWidth="2" />
          <path d="M60 51 C70 32 82 32 76 46 C70 46 66 49 62 54 Z" fill="#16a34a" stroke={INK} strokeWidth="2" />
          <ellipse cx="47" cy="60" rx="18" ry="14" fill="#ea580c" stroke={INK} strokeWidth="2" />
          <path d="M36 53 C34 40 37 32 42 30 C48 31 47 42 46 52 Z" fill="#f59e0b" stroke={INK} strokeWidth="2" />
          <path d="M35 28 C33 21 38 18 40 23 C42 17 47 18 46 25 C49 21 53 24 49 30 Z" fill="#dc2626" stroke={INK} strokeWidth="1.8" />
          <polygon points="34,35 26,38 35,41" fill="#facc15" stroke={INK} strokeWidth="1.6" />
          <ellipse cx="38" cy="43" rx="3" ry="4" fill="#dc2626" stroke={INK} strokeWidth="1.4" />
          <circle cx="40" cy="34" r="2" fill={INK} />
          <path d="M43 74 L41 84 M41 84 L35 86 M41 84 L46 86" stroke="#ca8a04" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M52 74 L54 84 M54 84 L49 86 M54 84 L60 86" stroke="#ca8a04" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      );
    case 2: // El Diablito
      return (
        <g>
          <path d="M62 66 C78 66 80 46 72 44" fill="none" stroke="#b91c1c" strokeWidth="3" strokeLinecap="round" />
          <polygon points="72,41 77,46 68,47" fill="#b91c1c" stroke={INK} strokeWidth="1.5" />
          <line x1="25" y1="26" x2="34" y2="85" stroke="#78350f" strokeWidth="3" strokeLinecap="round" />
          <path d="M18 22 L20 31 L29 30 L27 21 M23 19 L25 30" fill="none" stroke="#475569" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="50" cy="60" rx="14" ry="16" fill="#dc2626" stroke={INK} strokeWidth="2" />
          <circle cx="50" cy="36" r="11" fill="#ef4444" stroke={INK} strokeWidth="2" />
          <path d="M41 28 L37 16 L46 25 M59 28 L63 16 L54 25" fill="#fef08a" stroke={INK} strokeWidth="1.8" />
          <circle cx="46" cy="34" r="1.8" fill={INK} />
          <circle cx="54" cy="34" r="1.8" fill={INK} />
          <path d="M45 41 Q50 45 55 41" fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M44 75 L41 86 M56 75 L59 86" stroke="#b91c1c" strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    case 3: // La Dama
      return (
        <g>
          <path d="M30 86 L41 53 L59 53 L70 86 Z" fill="#be123c" stroke={INK} strokeWidth="2" />
          <rect x="44" y="45" width="12" height="10" rx="4" fill="#fde68a" stroke={INK} strokeWidth="1.6" />
          <circle cx="50" cy="35" r="10" fill="#fed7aa" stroke={INK} strokeWidth="1.8" />
          <ellipse cx="50" cy="24" rx="22" ry="6" fill="#1e293b" stroke={INK} strokeWidth="2" />
          <path d="M39 22 C41 13 59 13 61 22 Z" fill="#334155" stroke={INK} strokeWidth="1.8" />
          <circle cx="62" cy="21" r="4" fill="#fb7185" stroke={INK} strokeWidth="1.5" />
          <circle cx="46.5" cy="34" r="1.4" fill={INK} />
          <circle cx="53.5" cy="34" r="1.4" fill={INK} />
          <path d="M48 39 Q50 41 52 39" stroke="#9f1239" strokeWidth="1.6" fill="none" />
          <path d="M41 54 L50 61 L59 54" fill="#fef3c7" stroke={INK} strokeWidth="1.5" />
        </g>
      );
    case 4: // El Catrín
      return (
        <g>
          <path d="M32 86 L38 54 L62 54 L68 86 Z" fill="#1e293b" stroke={INK} strokeWidth="2" />
          <polygon points="45,54 50,70 55,54" fill="#f8fafc" stroke={INK} strokeWidth="1.5" />
          <polygon points="45,56 50,59 55,56 50,53" fill="#dc2626" stroke={INK} strokeWidth="1.2" />
          <circle cx="50" cy="40" r="11" fill="#fde68a" stroke={INK} strokeWidth="1.8" />
          <ellipse cx="50" cy="30" rx="18" ry="4" fill="#0f172a" stroke={INK} strokeWidth="1.8" />
          <rect x="40" y="13" width="20" height="16" rx="2" fill="#1e293b" stroke={INK} strokeWidth="1.8" />
          <rect x="40" y="25" width="20" height="3.5" fill="#dc2626" />
          <circle cx="54" cy="39" r="3.6" fill="rgba(255,255,255,0.45)" stroke="#d97706" strokeWidth="1.6" />
          <path d="M42 44 Q46 42 50 44 Q54 42 58 44" fill="none" stroke="#451a03" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );
    case 5: // El Paraguas
      return (
        <g>
          <path d="M50 20 L50 78 C50 85 60 85 60 78" fill="none" stroke="#78350f" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M16 48 C18 24 82 24 84 48 Q72 44 62 49 Q50 44 38 49 Q27 44 16 48 Z" fill="#dc2626" stroke={INK} strokeWidth="2" />
          <path d="M38 49 C40 31 46 27 50 26 C54 27 60 31 62 49 Q50 44 38 49 Z" fill="#facc15" stroke={INK} strokeWidth="1.8" />
          <circle cx="50" cy="21" r="2.5" fill="#d97706" stroke={INK} strokeWidth="1.4" />
        </g>
      );
    case 6: // La Sirena
      return (
        <g>
          <path d="M14 78 Q32 72 50 78 Q68 84 86 78 L86 88 L14 88 Z" fill="#0284c7" opacity="0.7" />
          <path d="M46 58 C56 60 66 68 72 78 C64 81 56 76 48 68 Z" fill="#0d9488" stroke={INK} strokeWidth="2" />
          <polygon points="71,77 83,70 80,84" fill="#14b8a6" stroke={INK} strokeWidth="1.8" />
          <path d="M42 41 L54 41 L52 59 L42 59 Z" fill="#fed7aa" stroke={INK} strokeWidth="1.8" />
          <circle cx="48" cy="30" r="9" fill="#fed7aa" stroke={INK} strokeWidth="1.8" />
          <path d="M39 27 C37 36 33 44 37 50 M56 26 C60 35 61 42 57 48" stroke="#ca8a04" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <circle cx="44" cy="48" r="2.5" fill="#a855f7" />
          <circle cx="51" cy="48" r="2.5" fill="#a855f7" />
          <circle cx="30" cy="44" r="5" fill="#e0f2fe" stroke="#b45309" strokeWidth="2" />
        </g>
      );
    case 7: // La Escalera
      return (
        <g>
          <line x1="34" y1="86" x2="42" y2="14" stroke="#92400e" strokeWidth="4.5" strokeLinecap="round" />
          <line x1="60" y1="86" x2="66" y2="14" stroke="#78350f" strokeWidth="4.5" strokeLinecap="round" />
          {[22, 33, 44, 55, 66, 77].map((y, i) => (
            <line key={y} x1={41 - i * 1.1} y1={y} x2={65 - i * 0.9} y2={y} stroke="#b45309" strokeWidth="3.4" strokeLinecap="round" />
          ))}
        </g>
      );
    case 8: // La Botella
      return (
        <g>
          <ellipse cx="50" cy="87" rx="18" ry="4" fill="rgba(0,0,0,0.16)" />
          <path d="M44 16 L56 16 L56 28 L64 40 L64 82 C64 85 36 85 36 82 L36 40 L44 28 Z" fill="#15803d" stroke={INK} strokeWidth="2.2" />
          <rect x="45" y="11" width="10" height="6" rx="2" fill="#d97706" stroke={INK} strokeWidth="1.6" />
          <rect x="39" y="48" width="22" height="22" rx="3" fill="#fef3c7" stroke={INK} strokeWidth="1.6" />
          <circle cx="50" cy="59" r="5" fill="#dc2626" />
          <line x1="41" y1="44" x2="41" y2="78" stroke="rgba(255,255,255,0.35)" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case 9: // El Barril
      return (
        <g>
          <ellipse cx="50" cy="85" rx="22" ry="4" fill="rgba(0,0,0,0.16)" />
          <path d="M31 24 C23 44 23 60 31 80 L69 80 C77 60 77 44 69 24 Z" fill="#b45309" stroke={INK} strokeWidth="2.2" />
          <ellipse cx="50" cy="24" rx="19" ry="5" fill="#d97706" stroke={INK} strokeWidth="2" />
          <path d="M27 37 Q50 42 73 37" fill="none" stroke="#334155" strokeWidth="3.6" />
          <path d="M27 66 Q50 71 73 66" fill="none" stroke="#334155" strokeWidth="3.6" />
          <line x1="41" y1="29" x2="39" y2="79" stroke="#78350f" strokeWidth="1.6" />
          <line x1="59" y1="29" x2="61" y2="79" stroke="#78350f" strokeWidth="1.6" />
          <circle cx="50" cy="52" r="3.5" fill="#1e293b" />
        </g>
      );
    case 10: // El Árbol
      return (
        <g>
          <ellipse cx="50" cy="86" rx="22" ry="4" fill="rgba(0,0,0,0.15)" />
          <path d="M44 52 L41 85 L59 85 L56 52 Z" fill="#78350f" stroke={INK} strokeWidth="2" />
          <circle cx="36" cy="44" r="15" fill="#16a34a" stroke={INK} strokeWidth="2" />
          <circle cx="64" cy="44" r="15" fill="#15803d" stroke={INK} strokeWidth="2" />
          <circle cx="50" cy="30" r="17" fill="#22c55e" stroke={INK} strokeWidth="2" />
          <circle cx="41" cy="35" r="3.2" fill="#dc2626" />
          <circle cx="58" cy="32" r="3.2" fill="#dc2626" />
          <circle cx="50" cy="45" r="3.2" fill="#dc2626" />
        </g>
      );
    case 11: // El Melón
      return (
        <g>
          <circle cx="42" cy="48" r="20" fill="#eab308" stroke={INK} strokeWidth="2" />
          <path d="M28 34 Q42 48 56 34 M24 52 Q42 58 60 52 M42 28 L42 68" stroke="#a16207" strokeWidth="1.2" fill="none" opacity="0.65" />
          <path d="M36 66 C48 86 78 82 82 54 Z" fill="#16a34a" stroke={INK} strokeWidth="2" />
          <path d="M40 66 C49 80 73 76 76 56 Z" fill="#fb923c" stroke="#c2410c" strokeWidth="1.6" />
          <circle cx="57" cy="64" r="1.4" fill="#fef3c7" />
          <circle cx="63" cy="62" r="1.4" fill="#fef3c7" />
        </g>
      );
    case 12: // El Valiente
      return (
        <g>
          <path d="M68 58 L83 22 L87 24 L72 60 Z" fill="#cbd5e1" stroke={INK} strokeWidth="1.8" />
          <path d="M36 86 L40 54 L60 54 L64 86 Z" fill="#b91c1c" stroke={INK} strokeWidth="2" />
          <path d="M41 55 L59 55 L56 76 L44 76 Z" fill="#facc15" opacity="0.85" />
          <circle cx="50" cy="40" r="10" fill="#fed7aa" stroke={INK} strokeWidth="1.8" />
          <ellipse cx="50" cy="29" rx="22" ry="5.5" fill="#78350f" stroke={INK} strokeWidth="2" />
          <path d="M42 27 L45 16 L55 16 L58 27 Z" fill="#92400e" stroke={INK} strokeWidth="1.8" />
          <path d="M43 44 Q46 41 50 44 Q54 41 57 44" stroke="#1e293b" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </g>
      );
    case 13: // El Gorrito
      return (
        <g>
          <path d="M24 58 C24 30 76 30 76 58 L74 66 L26 66 Z" fill="#2563eb" stroke={INK} strokeWidth="2" />
          <rect x="24" y="57" width="52" height="10" rx="5" fill="#fef3c7" stroke={INK} strokeWidth="2" />
          <path d="M35 37 C37 50 37 57 37 57 M50 34 L50 57 M65 37 C63 50 63 57 63 57" stroke="#facc15" strokeWidth="2.4" fill="none" />
          <circle cx="50" cy="27" r="6" fill="#dc2626" stroke={INK} strokeWidth="1.8" />
          <path d="M35 67 L32 82 M65 67 L68 82" stroke="#facc15" strokeWidth="2.6" strokeLinecap="round" />
        </g>
      );
    case 14: // La Muerte
      return (
        <g>
          <line x1="25" y1="86" x2="36" y2="20" stroke="#78350f" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M36 20 C56 14 76 20 82 32 C64 26 48 27 36 30 Z" fill="#cbd5e1" stroke={INK} strokeWidth="1.8" />
          <path d="M34 86 L40 46 L64 46 L70 86 Z" fill="#1e293b" stroke={INK} strokeWidth="2" />
          <circle cx="52" cy="36" r="10.5" fill="#f8fafc" stroke={INK} strokeWidth="2" />
          <circle cx="48" cy="35" r="2.5" fill={INK} />
          <circle cx="56" cy="35" r="2.5" fill={INK} />
          <rect x="48" y="42" width="8" height="3" fill={INK} />
        </g>
      );
    case 15: // La Pera
      return (
        <g>
          <path d="M50 26 C57 26 60 36 62 46 C70 55 70 76 50 82 C30 76 30 55 38 46 C40 36 43 26 50 26 Z" fill="#84cc16" stroke={INK} strokeWidth="2.2" />
          <path d="M50 26 L53 15" stroke="#78350f" strokeWidth="3" strokeLinecap="round" />
          <path d="M52 19 C63 14 69 20 62 27 C57 27 54 24 52 19 Z" fill="#16a34a" stroke={INK} strokeWidth="1.6" />
          <ellipse cx="42" cy="58" rx="4" ry="8" fill="rgba(255,255,255,0.32)" />
        </g>
      );
    case 16: // La Bandera
      return (
        <g>
          <line x1="24" y1="16" x2="24" y2="86" stroke="#78350f" strokeWidth="3.8" strokeLinecap="round" />
          <circle cx="24" cy="15" r="3.5" fill="#eab308" stroke={INK} strokeWidth="1.5" />
          <path d="M26 22 Q48 16 80 24 L80 62 Q48 54 26 60 Z" fill="#ffffff" stroke={INK} strokeWidth="2" />
          <path d="M26 22 L44 20 L44 58 L26 60 Z" fill="#15803d" stroke={INK} strokeWidth="1.5" />
          <path d="M62 20.5 L80 24 L80 62 L62 58.5 Z" fill="#dc2626" stroke={INK} strokeWidth="1.5" />
          <circle cx="53" cy="40" r="5" fill="#a16207" />
        </g>
      );
    case 17: // El Bandolón
      return (
        <g transform="rotate(24 50 50)">
          <ellipse cx="50" cy="64" rx="18" ry="21" fill="#b45309" stroke={INK} strokeWidth="2" />
          <rect x="46" y="16" width="8" height="32" fill="#78350f" stroke={INK} strokeWidth="1.8" />
          <rect x="43" y="11" width="14" height="8" rx="2" fill="#451a03" stroke={INK} strokeWidth="1.6" />
          <circle cx="50" cy="58" r="5.5" fill="#1e1b18" stroke="#fef3c7" strokeWidth="1.4" />
          <line x1="48" y1="18" x2="48" y2="75" stroke="#e2e8f0" strokeWidth="1" />
          <line x1="52" y1="18" x2="52" y2="75" stroke="#e2e8f0" strokeWidth="1" />
        </g>
      );
    case 18: // El Violoncello
      return (
        <g>
          <path d="M36 42 C28 45 31 56 38 58 C29 62 29 79 50 81 C71 79 71 62 62 58 C69 56 72 45 64 42 C60 36 40 36 36 42 Z" fill="#c2410c" stroke={INK} strokeWidth="2" />
          <rect x="47" y="14" width="6" height="28" fill="#7c2d12" stroke={INK} strokeWidth="1.6" />
          <circle cx="50" cy="12" r="4" fill="#7c2d12" stroke={INK} strokeWidth="1.6" />
          <line x1="48" y1="14" x2="48" y2="74" stroke="#fef3c7" strokeWidth="1" />
          <line x1="52" y1="14" x2="52" y2="74" stroke="#fef3c7" strokeWidth="1" />
          <line x1="20" y1="74" x2="82" y2="38" stroke="#fef3c7" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      );
    case 19: // La Garza
      return (
        <g>
          <path d="M20 82 Q50 78 80 82" stroke="#0284c7" strokeWidth="3" fill="none" />
          <ellipse cx="48" cy="54" rx="14" ry="10" fill="#f8fafc" stroke={INK} strokeWidth="2" />
          <path d="M58 50 C64 40 60 28 52 24" fill="none" stroke="#f8fafc" strokeWidth="5.5" strokeLinecap="round" />
          <path d="M58 50 C64 40 60 28 52 24" fill="none" stroke={INK} strokeWidth="1.4" />
          <circle cx="52" cy="23" r="4.5" fill="#f8fafc" stroke={INK} strokeWidth="1.8" />
          <polygon points="56,22 72,24 56,25" fill="#ea580c" stroke={INK} strokeWidth="1.4" />
          <path d="M48 64 L48 82 M46 64 L40 73 L46 75" stroke="#d97706" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </g>
      );
    case 20: // El Pájaro
      return (
        <g>
          <line x1="20" y1="74" x2="82" y2="54" stroke="#78350f" strokeWidth="3.6" strokeLinecap="round" />
          <ellipse cx="47" cy="48" rx="16" ry="12" transform="rotate(-18 47 48)" fill="#0284c7" stroke={INK} strokeWidth="2" />
          <polygon points="33,53 18,62 28,64" fill="#1d4ed8" stroke={INK} strokeWidth="1.8" />
          <circle cx="58" cy="36" r="8" fill="#0ea5e9" stroke={INK} strokeWidth="2" />
          <ellipse cx="49" cy="50" rx="8" ry="6" fill="#facc15" />
          <polygon points="65,35 74,38 65,40" fill="#f59e0b" stroke={INK} strokeWidth="1.4" />
          <circle cx="60" cy="34" r="1.8" fill={INK} />
        </g>
      );
    case 21: // La Mano
      return (
        <g>
          <path d="M35 84 L35 58 C27 56 21 48 25 44 C29 41 34 48 36 52 L36 25 C36 21 42 21 42 25 L43 44 L46 18 C46 14 52 14 52 18 L52 44 L56 21 C56 17 62 17 62 21 L60 47 L66 28 C66 24 72 25 71 29 L65 62 L63 84 Z" fill="#fdba74" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <path d="M40 60 Q50 54 60 62 M43 68 Q52 63 58 70" stroke="#9a3412" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </g>
      );
    case 22: // La Bota
      return (
        <g>
          <ellipse cx="52" cy="85" rx="24" ry="4" fill="rgba(0,0,0,0.16)" />
          <path d="M32 22 L56 22 L56 62 L76 69 C80 73 79 81 74 82 L30 82 L30 75 L34 74 Z" fill="#991b1b" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="30" y="76" width="12" height="6" fill="#1e293b" stroke={INK} strokeWidth="1.5" />
          <rect x="32" y="20" width="24" height="7" rx="2" fill="#f59e0b" stroke={INK} strokeWidth="1.8" />
          <circle cx="27" cy="74" r="4" fill="#facc15" stroke={INK} strokeWidth="1.4" />
        </g>
      );
    case 23: // La Luna
      return (
        <g>
          <circle cx="50" cy="50" r="32" fill="#1e1b4b" />
          <path d="M58 22 C35 23 24 44 33 64 C41 78 60 80 71 70 C54 71 45 58 47 44 C48 33 54 26 58 22 Z" fill="#fde047" stroke="#ca8a04" strokeWidth="2" />
          <circle cx="38" cy="46" r="1.8" fill="#713f12" />
          <circle cx="24" cy="30" r="1.5" fill="#fef08a" />
          <circle cx="72" cy="34" r="2" fill="#fef08a" />
          <circle cx="70" cy="60" r="1.5" fill="#fef08a" />
        </g>
      );
    case 24: // El Cotorro
      return (
        <g>
          <circle cx="52" cy="64" r="16" fill="none" stroke="#d97706" strokeWidth="3.5" />
          <ellipse cx="48" cy="48" rx="12" ry="19" transform="rotate(-10 48 48)" fill="#16a34a" stroke={INK} strokeWidth="2" />
          <circle cx="48" cy="27" r="9" fill="#22c55e" stroke={INK} strokeWidth="2" />
          <path d="M44 20 Q49 15 53 20" fill="#dc2626" />
          <path d="M56 26 C64 26 63 36 56 34 Z" fill="#facc15" stroke={INK} strokeWidth="1.8" />
          <circle cx="50" cy="26" r="1.8" fill={INK} />
          <path d="M43 65 L40 85 L49 85 L49 65 Z" fill="#15803d" stroke={INK} strokeWidth="1.8" />
        </g>
      );
    case 25: // El Borracho
      return (
        <g>
          <path d="M30 86 L42 52 L60 52 L66 86 Z" fill="#334155" stroke={INK} strokeWidth="2" />
          <circle cx="52" cy="38" r="10" fill="#fca5a5" stroke={INK} strokeWidth="1.8" />
          <ellipse cx="52" cy="28" rx="14" ry="4" fill="#0f172a" />
          <path d="M43 28 C44 19 60 19 61 28 Z" fill="#1e293b" stroke={INK} strokeWidth="1.6" />
          <rect x="65" y="42" width="10" height="24" rx="3" transform="rotate(20 65 42)" fill="#15803d" stroke={INK} strokeWidth="1.8" />
          <circle cx="48" cy="37" r="1.6" fill={INK} />
          <circle cx="56" cy="37" r="1.6" fill={INK} />
          <circle cx="55" cy="43" r="2.2" fill="#dc2626" />
        </g>
      );
    case 26: // El Negrito
      return (
        <g>
          <path d="M32 86 L38 54 L62 54 L68 86 Z" fill="#f8fafc" stroke={INK} strokeWidth="2" />
          <polygon points="44,57 56,57 50,62" fill="#dc2626" stroke={INK} strokeWidth="1.4" />
          <circle cx="50" cy="40" r="11" fill="#78350f" stroke={INK} strokeWidth="2" />
          <ellipse cx="50" cy="29" rx="17" ry="4.5" fill="#fef3c7" stroke={INK} strokeWidth="1.8" />
          <rect x="40" y="19" width="20" height="10" rx="2" fill="#fde68a" stroke={INK} strokeWidth="1.8" />
          <rect x="40" y="25" width="20" height="3.5" fill="#dc2626" />
          <circle cx="46" cy="39" r="1.8" fill="#ffffff" />
          <circle cx="54" cy="39" r="1.8" fill="#ffffff" />
          <path d="M45 45 Q50 49 55 45" stroke="#ffffff" strokeWidth="2" fill="none" strokeLinecap="round" />
        </g>
      );
    case 27: // El Corazón
      return (
        <g>
          <line x1="18" y1="80" x2="82" y2="22" stroke="#d97706" strokeWidth="3.5" strokeLinecap="round" />
          <polygon points="84,20 75,22 81,29" fill="#facc15" stroke={INK} strokeWidth="1.4" />
          <path d="M50 78 C24 62 18 39 29 29 C38 21 48 27 50 35 C52 27 62 21 71 29 C82 39 76 62 50 78 Z" fill="#dc2626" stroke={INK} strokeWidth="2.2" />
          <ellipse cx="36" cy="38" rx="4" ry="7" transform="rotate(-25 36 38)" fill="rgba(255,255,255,0.32)" />
        </g>
      );
    case 28: // La Sandía
      return (
        <g>
          <path d="M16 42 A34 34 0 0 0 84 42 Z" fill="#15803d" stroke={INK} strokeWidth="2.2" />
          <path d="M21 42 A29 29 0 0 0 79 42 Z" fill="#fef3c7" />
          <path d="M24 42 A26 26 0 0 0 76 42 Z" fill="#ef4444" stroke="#991b1b" strokeWidth="1.4" />
          <circle cx="40" cy="52" r="1.8" fill={INK} />
          <circle cx="50" cy="58" r="1.8" fill={INK} />
          <circle cx="60" cy="52" r="1.8" fill={INK} />
          <circle cx="45" cy="48" r="1.5" fill={INK} />
          <circle cx="55" cy="48" r="1.5" fill={INK} />
        </g>
      );
    case 29: // El Tambor
      return (
        <g>
          <rect x="22" y="34" width="56" height="42" rx="6" fill="#dc2626" stroke={INK} strokeWidth="2.2" />
          <ellipse cx="50" cy="34" rx="28" ry="8" fill="#fef3c7" stroke={INK} strokeWidth="2" />
          <path d="M24 38 L37 74 L50 38 L63 74 L76 38" fill="none" stroke="#facc15" strokeWidth="2.8" strokeLinejoin="round" />
          <line x1="30" y1="16" x2="54" y2="33" stroke="#78350f" strokeWidth="3" strokeLinecap="round" />
          <line x1="70" y1="16" x2="46" y2="33" stroke="#78350f" strokeWidth="3" strokeLinecap="round" />
          <circle cx="54" cy="33" r="3.5" fill="#fde68a" stroke={INK} strokeWidth="1.2" />
          <circle cx="46" cy="33" r="3.5" fill="#fde68a" stroke={INK} strokeWidth="1.2" />
        </g>
      );
    case 30: // El Camarón
      return (
        <g>
          <path d="M36 30 C20 22 14 28 18 34 M42 26 C26 14 14 18 16 25" fill="none" stroke="#ea580c" strokeWidth="2" strokeLinecap="round" />
          <path d="M34 32 C62 20 80 42 70 64 C63 76 48 76 43 68 C52 66 58 55 52 46 C46 39 36 41 34 32 Z" fill="#f97316" stroke={INK} strokeWidth="2.2" />
          <polygon points="43,68 29,76 36,83 47,73" fill="#ea580c" stroke={INK} strokeWidth="1.8" />
          <circle cx="38" cy="34" r="2" fill={INK} />
        </g>
      );
    case 31: // Las Jaras
      return (
        <g>
          <line x1="22" y1="78" x2="78" y2="22" stroke="#78350f" strokeWidth="3.5" strokeLinecap="round" />
          <polygon points="81,19 71,21 79,29" fill="#cbd5e1" stroke={INK} strokeWidth="1.6" />
          <polygon points="22,78 16,72 22,70 28,72" fill="#dc2626" stroke={INK} strokeWidth="1.4" />
          <line x1="78" y1="78" x2="22" y2="22" stroke="#78350f" strokeWidth="3.5" strokeLinecap="round" />
          <polygon points="19,19 29,21 21,29" fill="#cbd5e1" stroke={INK} strokeWidth="1.6" />
          <polygon points="78,78 72,72 78,70 84,72" fill="#16a34a" stroke={INK} strokeWidth="1.4" />
          <circle cx="50" cy="50" r="6" fill="#eab308" stroke={INK} strokeWidth="1.6" />
        </g>
      );
    case 32: // El Músico
      return (
        <g>
          <path d="M32 86 L38 54 L62 54 L68 86 Z" fill="#1d4ed8" stroke={INK} strokeWidth="2" />
          <circle cx="48" cy="38" r="10" fill="#fed7aa" stroke={INK} strokeWidth="1.8" />
          <ellipse cx="48" cy="28" rx="18" ry="4.5" fill="#b45309" stroke={INK} strokeWidth="1.8" />
          <path d="M40 27 L44 17 L52 17 L56 27 Z" fill="#92400e" stroke={INK} strokeWidth="1.6" />
          <polygon points="56,43 79,34 79,52 56,46" fill="#eab308" stroke={INK} strokeWidth="1.8" />
          <text x="68" y="25" fontSize="14" fill={INK} fontWeight="800">♪</text>
        </g>
      );
    case 33: // La Araña
      return (
        <g>
          <line x1="50" y1="10" x2="50" y2="42" stroke="#64748b" strokeWidth="1.6" strokeDasharray="2 2" />
          <path d="M36 46 L18 32 M36 52 L14 48 M36 58 L16 68 M39 62 L24 80" stroke={INK} strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M64 46 L82 32 M64 52 L86 48 M64 58 L84 68 M61 62 L76 80" stroke={INK} strokeWidth="3" strokeLinecap="round" fill="none" />
          <circle cx="50" cy="56" r="13" fill="#1e293b" stroke={INK} strokeWidth="2" />
          <circle cx="50" cy="40" r="8" fill="#334155" stroke={INK} strokeWidth="2" />
          <circle cx="47" cy="38" r="1.5" fill="#ef4444" />
          <circle cx="53" cy="38" r="1.5" fill="#ef4444" />
        </g>
      );
    case 34: // El Soldado
      return (
        <g>
          <line x1="70" y1="18" x2="70" y2="85" stroke="#475569" strokeWidth="3" strokeLinecap="round" />
          <polygon points="70,13 67,20 73,20" fill="#cbd5e1" stroke={INK} strokeWidth="1.3" />
          <path d="M34 86 L39 54 L61 54 L66 86 Z" fill="#15803d" stroke={INK} strokeWidth="2" />
          <line x1="40" y1="68" x2="60" y2="68" stroke="#78350f" strokeWidth="4" />
          <circle cx="50" cy="39" r="10" fill="#fed7aa" stroke={INK} strokeWidth="1.8" />
          <path d="M39 33 L42 20 L58 20 L61 33 Z" fill="#166534" stroke={INK} strokeWidth="1.8" />
          <rect x="39" y="31" width="22" height="4" rx="1" fill="#0f172a" />
          <circle cx="46" cy="39" r="1.5" fill={INK} />
          <circle cx="54" cy="39" r="1.5" fill={INK} />
        </g>
      );
    case 35: // La Estrella
      return (
        <g>
          <circle cx="50" cy="50" r="32" fill="#1e1b4b" />
          <polygon points="50,18 57,38 78,38 61,51 67,72 50,60 33,72 39,51 22,38 43,38" fill="#facc15" stroke="#ca8a04" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="50" cy="48" r="7" fill="#fef08a" />
          <circle cx="47.5" cy="47" r="1.4" fill={INK} />
          <circle cx="52.5" cy="47" r="1.4" fill={INK} />
        </g>
      );
    case 36: // El Cazo
      return (
        <g>
          <path d="M36 30 C36 18 64 18 64 30" fill="none" stroke="#475569" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M22 40 L78 40 L70 76 C68 82 32 82 30 76 Z" fill="#b45309" stroke={INK} strokeWidth="2.2" />
          <ellipse cx="50" cy="40" rx="28" ry="6" fill="#7c2d12" stroke={INK} strokeWidth="2" />
          <ellipse cx="38" cy="56" rx="4" ry="10" fill="rgba(255,255,255,0.25)" />
        </g>
      );
    case 37: // El Mundo
      return (
        <g>
          <circle cx="50" cy="42" r="24" fill="#0284c7" stroke={INK} strokeWidth="2.2" />
          <path d="M36 30 C44 26 52 34 48 44 C43 52 33 48 34 38 Z M56 36 C65 34 70 44 65 54 C59 59 54 48 56 36 Z" fill="#16a34a" stroke={INK} strokeWidth="1.4" />
          <ellipse cx="50" cy="42" rx="24" ry="7" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.4" />
          <path d="M36 85 L44 68 L56 68 L64 85 Z" fill="#d97706" stroke={INK} strokeWidth="2" />
        </g>
      );
    case 38: // El Apache
      return (
        <g>
          <path d="M34 86 L40 56 L60 56 L66 86 Z" fill="#b45309" stroke={INK} strokeWidth="2" />
          <circle cx="50" cy="42" r="10.5" fill="#d97706" stroke={INK} strokeWidth="1.8" />
          <path d="M40 34 L34 19 M45 31 L42 15 M51 30 L51 14 M57 32 L61 17 M60 36 L68 23" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" />
          <rect x="38" y="31" width="24" height="5" rx="2" fill="#facc15" stroke={INK} strokeWidth="1.4" />
          <circle cx="46" cy="42" r="1.6" fill={INK} />
          <circle cx="54" cy="42" r="1.6" fill={INK} />
        </g>
      );
    case 39: // El Nopal
      return (
        <g>
          <ellipse cx="50" cy="86" rx="24" ry="4" fill="#92400e" />
          <ellipse cx="50" cy="68" rx="11" ry="17" fill="#16a34a" stroke={INK} strokeWidth="2" />
          <ellipse cx="32" cy="50" rx="9" ry="13" transform="rotate(-20 32 50)" fill="#15803d" stroke={INK} strokeWidth="2" />
          <ellipse cx="68" cy="48" rx="9" ry="13" transform="rotate(20 68 48)" fill="#16a34a" stroke={INK} strokeWidth="2" />
          <ellipse cx="48" cy="36" rx="10" ry="13" fill="#22c55e" stroke={INK} strokeWidth="2" />
          <circle cx="30" cy="36" r="4" fill="#e11d48" stroke={INK} strokeWidth="1.4" />
          <circle cx="70" cy="34" r="4" fill="#e11d48" stroke={INK} strokeWidth="1.4" />
          <circle cx="48" cy="21" r="4.2" fill="#e11d48" stroke={INK} strokeWidth="1.4" />
        </g>
      );
    case 40: // El Alacrán
      return (
        <g>
          <ellipse cx="46" cy="60" rx="11" ry="16" fill="#ca8a04" stroke={INK} strokeWidth="2" />
          <path d="M46 76 C56 84 74 78 76 58 C78 44 68 38 64 44" fill="none" stroke="#b45309" strokeWidth="5" strokeLinecap="round" />
          <polygon points="62,46 66,38 60,41" fill="#1e293b" />
          <path d="M38 46 C26 42 22 30 30 24 M54 46 C66 42 70 30 62 24" fill="none" stroke="#ca8a04" strokeWidth="4" strokeLinecap="round" />
          <path d="M35 55 L22 52 M35 61 L22 62 M36 67 L24 72" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M57 55 L70 52 M57 61 L70 62 M56 67 L68 72" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
        </g>
      );
    case 41: // La Rosa
      return (
        <g>
          <line x1="50" y1="54" x2="50" y2="85" stroke="#15803d" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M50 70 C62 65 66 72 56 76 Z" fill="#16a34a" stroke={INK} strokeWidth="1.5" />
          <path d="M50 64 C38 59 34 66 44 70 Z" fill="#22c55e" stroke={INK} strokeWidth="1.5" />
          <circle cx="50" cy="40" r="19" fill="#e11d48" stroke={INK} strokeWidth="2" />
          <path d="M40 38 C40 30 60 30 60 38 C60 47 43 49 45 39 C47 34 54 35 53 41" fill="none" stroke="#881337" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      );
    case 42: // La Calavera
      return (
        <g>
          <line x1="22" y1="78" x2="78" y2="30" stroke="#f8fafc" strokeWidth="6" strokeLinecap="round" />
          <line x1="22" y1="30" x2="78" y2="78" stroke="#f8fafc" strokeWidth="6" strokeLinecap="round" />
          <circle cx="50" cy="45" r="20" fill="#fef3c7" stroke={INK} strokeWidth="2.2" />
          <rect x="41" y="59" width="18" height="10" rx="3" fill="#fef3c7" stroke={INK} strokeWidth="2" />
          <circle cx="42" cy="44" r="4.5" fill={INK} />
          <circle cx="58" cy="44" r="4.5" fill={INK} />
          <polygon points="50,49 47,55 53,55" fill={INK} />
          <line x1="46" y1="59" x2="46" y2="69" stroke={INK} strokeWidth="1.6" />
          <line x1="50" y1="59" x2="50" y2="69" stroke={INK} strokeWidth="1.6" />
          <line x1="54" y1="59" x2="54" y2="69" stroke={INK} strokeWidth="1.6" />
        </g>
      );
    case 43: // La Campana
      return (
        <g>
          <rect x="34" y="18" width="32" height="8" rx="3" fill="#78350f" stroke={INK} strokeWidth="1.8" />
          <path d="M50 26 C36 26 32 42 30 60 L22 72 L78 72 L70 60 C68 42 64 26 50 26 Z" fill="#eab308" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="50" cy="76" r="5" fill="#92400e" stroke={INK} strokeWidth="1.8" />
          <path d="M38 35 C35 45 34 55 32 62" stroke="#fef08a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </g>
      );
    case 44: // El Cantarito
      return (
        <g>
          <ellipse cx="50" cy="85" rx="18" ry="4" fill="rgba(0,0,0,0.16)" />
          <path d="M62 34 C76 34 78 56 64 58" fill="none" stroke="#c2410c" strokeWidth="5" strokeLinecap="round" />
          <path d="M38 24 L62 24 L59 34 C72 44 72 72 58 82 L42 82 C28 72 28 44 41 34 Z" fill="#ea580c" stroke={INK} strokeWidth="2.2" />
          <ellipse cx="50" cy="24" rx="12" ry="3.5" fill="#7c2d12" stroke={INK} strokeWidth="1.8" />
          <path d="M33 54 Q50 60 67 54" stroke="#fef3c7" strokeWidth="2.5" fill="none" />
          <circle cx="50" cy="64" r="3.5" fill="#16a34a" />
        </g>
      );
    case 45: // El Venado
      return (
        <g>
          <ellipse cx="50" cy="54" rx="19" ry="11" fill="#b45309" stroke={INK} strokeWidth="2" />
          <path d="M63 49 L68 34 L58 34 L56 46 Z" fill="#b45309" stroke={INK} strokeWidth="1.8" />
          <circle cx="65" cy="31" r="6" fill="#d97706" stroke={INK} strokeWidth="1.8" />
          <path d="M62 25 L54 14 M58 20 L51 20 M66 25 L73 14 M69 20 L76 19" stroke="#fef3c7" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M36 62 L32 82 M45 64 L47 82 M58 63 L64 82 M64 61 L72 78" stroke="#92400e" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="67" cy="30" r="1.4" fill={INK} />
        </g>
      );
    case 46: // El Sol
      return (
        <g>
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
            <line
              key={deg}
              x1="50"
              y1="50"
              x2={50 + 36 * Math.cos((deg * Math.PI) / 180)}
              y2={50 + 36 * Math.sin((deg * Math.PI) / 180)}
              stroke="#ea580c"
              strokeWidth="4"
              strokeLinecap="round"
            />
          ))}
          <circle cx="50" cy="50" r="21" fill="#facc15" stroke="#b45309" strokeWidth="2.2" />
          <circle cx="44" cy="46" r="2" fill={INK} />
          <circle cx="56" cy="46" r="2" fill={INK} />
          <path d="M44 55 Q50 59 56 55" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" />
        </g>
      );
    case 47: // La Corona
      return (
        <g>
          <path d="M22 68 L18 34 L36 48 L50 26 L64 48 L82 34 L78 68 Z" fill="#facc15" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="22" y="64" width="56" height="10" rx="3" fill="#ca8a04" stroke={INK} strokeWidth="2" />
          <circle cx="18" cy="32" r="3" fill="#fef08a" stroke={INK} strokeWidth="1.4" />
          <circle cx="50" cy="24" r="3.5" fill="#fef08a" stroke={INK} strokeWidth="1.4" />
          <circle cx="82" cy="32" r="3" fill="#fef08a" stroke={INK} strokeWidth="1.4" />
          <circle cx="36" cy="69" r="2.6" fill="#dc2626" />
          <circle cx="50" cy="69" r="2.6" fill="#16a34a" />
          <circle cx="64" cy="69" r="2.6" fill="#2563eb" />
        </g>
      );
    case 48: // La Chalupa
      return (
        <g>
          <path d="M12 72 Q50 68 88 72 L88 86 L12 86 Z" fill="#0284c7" opacity="0.7" />
          <path d="M18 62 L82 62 L72 74 L28 74 Z" fill="#ca8a04" stroke={INK} strokeWidth="2" />
          <circle cx="46" cy="42" r="7" fill="#fed7aa" stroke={INK} strokeWidth="1.8" />
          <ellipse cx="46" cy="36" rx="12" ry="3.5" fill="#d97706" stroke={INK} strokeWidth="1.5" />
          <path d="M36 62 L40 49 L52 49 L56 62 Z" fill="#dc2626" stroke={INK} strokeWidth="1.8" />
          <circle cx="28" cy="57" r="4" fill="#f43f5e" />
          <circle cx="68" cy="57" r="4" fill="#a855f7" />
          <line x1="48" y1="53" x2="72" y2="82" stroke="#78350f" strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case 49: // El Pino
      return (
        <g>
          <rect x="44" y="69" width="12" height="16" fill="#78350f" stroke={INK} strokeWidth="1.8" />
          <polygon points="50,15 30,42 70,42" fill="#22c55e" stroke={INK} strokeWidth="2" />
          <polygon points="50,30 25,58 75,58" fill="#16a34a" stroke={INK} strokeWidth="2" />
          <polygon points="50,44 20,72 80,72" fill="#15803d" stroke={INK} strokeWidth="2" />
        </g>
      );
    case 50: // El Pescado
      return (
        <g>
          <ellipse cx="46" cy="52" rx="26" ry="15" fill="#0d9488" stroke={INK} strokeWidth="2.2" />
          <polygon points="69,52 86,39 83,65" fill="#f97316" stroke={INK} strokeWidth="2" />
          <path d="M38 38 L46 27 L54 38 Z" fill="#f97316" stroke={INK} strokeWidth="1.6" />
          <circle cx="30" cy="49" r="2.6" fill="#ffffff" stroke={INK} strokeWidth="1.2" />
          <circle cx="30" cy="49" r="1.1" fill={INK} />
          <path d="M40 46 Q46 52 40 58 M48 45 Q54 52 48 59 M56 46 Q62 52 56 58" stroke="#fef3c7" strokeWidth="1.6" fill="none" />
          <circle cx="17" cy="42" r="2.2" fill="#38bdf8" />
          <circle cx="13" cy="34" r="1.6" fill="#38bdf8" />
        </g>
      );
    case 51: // La Palma
      return (
        <g>
          <path d="M46 85 C46 66 54 50 50 36 L55 36 C60 52 52 68 53 85 Z" fill="#92400e" stroke={INK} strokeWidth="1.8" />
          <path d="M52 36 C38 22 22 28 18 38" fill="none" stroke="#16a34a" strokeWidth="5.5" strokeLinecap="round" />
          <path d="M52 36 C42 18 56 14 66 20" fill="none" stroke="#22c55e" strokeWidth="5.5" strokeLinecap="round" />
          <path d="M52 36 C66 24 80 30 84 40" fill="none" stroke="#15803d" strokeWidth="5.5" strokeLinecap="round" />
          <path d="M52 36 C36 36 28 46 30 56" fill="none" stroke="#15803d" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="49" cy="40" r="3.5" fill="#78350f" />
          <circle cx="56" cy="40" r="3.5" fill="#78350f" />
        </g>
      );
    case 52: // La Maceta
      return (
        <g>
          <circle cx="42" cy="27" r="9" fill="#e11d48" stroke={INK} strokeWidth="1.8" />
          <circle cx="58" cy="25" r="8" fill="#f59e0b" stroke={INK} strokeWidth="1.8" />
          <circle cx="50" cy="36" r="8" fill="#a855f7" stroke={INK} strokeWidth="1.8" />
          <path d="M35 48 C26 36 32 30 42 44 M65 48 C74 36 68 30 58 44" stroke="#16a34a" strokeWidth="4" fill="none" strokeLinecap="round" />
          <polygon points="31,49 69,49 62,84 38,84" fill="#c2410c" stroke={INK} strokeWidth="2.2" />
          <rect x="28" y="45" width="44" height="8" rx="2" fill="#ea580c" stroke={INK} strokeWidth="2" />
        </g>
      );
    case 53: // El Arpa
      return (
        <g>
          <path d="M32 82 L32 22 C44 16 68 24 72 34 L46 78 Z" fill="none" />
          <line x1="34" y1="22" x2="34" y2="82" stroke="#eab308" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M34 23 C46 17 63 26 70 30 L45 78" fill="none" stroke="#b45309" strokeWidth="5.5" strokeLinecap="round" />
          <rect x="28" y="78" width="24" height="7" rx="2" fill="#ca8a04" stroke={INK} strokeWidth="1.8" />
          {[40, 45, 50, 55, 60].map((x, idx) => (
            <line key={x} x1={x} y1={24 + idx * 1.4} x2={34 + idx * 2.5} y2={78} stroke="#fef3c7" strokeWidth="1.2" />
          ))}
        </g>
      );
    case 54: // La Rana
    default:
      return (
        <g>
          <ellipse cx="50" cy="78" rx="30" ry="7" fill="#16a34a" stroke={INK} strokeWidth="1.8" />
          <ellipse cx="50" cy="54" rx="18" ry="15" fill="#4ade80" stroke={INK} strokeWidth="2" />
          <ellipse cx="50" cy="58" rx="12" ry="9" fill="#fef08a" />
          <circle cx="41" cy="38" r="6" fill="#22c55e" stroke={INK} strokeWidth="1.8" />
          <circle cx="59" cy="38" r="6" fill="#22c55e" stroke={INK} strokeWidth="1.8" />
          <circle cx="41" cy="38" r="2.4" fill={INK} />
          <circle cx="59" cy="38" r="2.4" fill={INK} />
          <path d="M40 50 Q50 56 60 50" stroke={INK} strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <path d="M33 62 C25 65 24 75 33 76 M67 62 C75 65 76 75 67 76" stroke="#16a34a" strokeWidth="4" fill="none" strokeLinecap="round" />
        </g>
      );
  }
}

export function LoteriaArtwork({ id, bg = '#fff7ed', accent = '#9a3412', compact = false }) {
  return (
    <div
      className={`loteria-art-canvas ${compact ? 'compact' : ''}`}
      style={{ '--loteria-bg': bg, '--loteria-accent': accent }}
    >
      <svg viewBox="0 0 100 100" className="loteria-art-svg" aria-hidden="true">
        <rect x="3" y="3" width="94" height="94" rx="8" fill={bg} stroke={accent} strokeWidth="2.5" strokeDasharray="3 2" opacity="0.55" />
        <circle cx="50" cy="50" r="36" fill="rgba(255,255,255,0.42)" />
        <CardIllustration id={id} />
      </svg>
    </div>
  );
}

export function LoteriaBeanStamp({ markerId = 'frijol' }) {
  if (markerId === 'ficha_oro') {
    return (
      <svg viewBox="0 0 64 64" className="loteria-bean-svg" aria-hidden="true">
        <ellipse cx="32" cy="54" rx="18" ry="5" fill="rgba(0,0,0,0.4)" />
        <circle cx="32" cy="31" r="20" fill="#d97706" stroke="#fde68a" strokeWidth="3" />
        <circle cx="32" cy="31" r="14" fill="none" stroke="#fef3c7" strokeWidth="2" strokeDasharray="4 3" />
        <text x="32" y="36" textAnchor="middle" fontSize="14" fontWeight="900" fill="#fef3c7">★</text>
      </svg>
    );
  }
  if (markerId === 'moneda_plata') {
    return (
      <svg viewBox="0 0 64 64" className="loteria-bean-svg" aria-hidden="true">
        <ellipse cx="32" cy="54" rx="18" ry="5" fill="rgba(0,0,0,0.4)" />
        <circle cx="32" cy="31" r="20" fill="#94a3b8" stroke="#f8fafc" strokeWidth="3" />
        <circle cx="32" cy="31" r="13" fill="#64748b" stroke="#e2e8f0" strokeWidth="1.5" />
        <text x="32" y="36" textAnchor="middle" fontSize="14" fontWeight="900" fill="#f8fafc">$</text>
      </svg>
    );
  }
  if (markerId === 'corcholata') {
    return (
      <svg viewBox="0 0 64 64" className="loteria-bean-svg" aria-hidden="true">
        <ellipse cx="32" cy="54" rx="18" ry="5" fill="rgba(0,0,0,0.4)" />
        <circle cx="32" cy="31" r="20" fill="#dc2626" stroke="#fca5a5" strokeWidth="3" strokeDasharray="5 2" />
        <circle cx="32" cy="31" r="13" fill="#b91c1c" stroke="#fef2f2" strokeWidth="2" />
        <circle cx="32" cy="31" r="5" fill="#fef3c7" />
      </svg>
    );
  }
  if (markerId === 'jade') {
    return (
      <svg viewBox="0 0 64 64" className="loteria-bean-svg" aria-hidden="true">
        <ellipse cx="32" cy="54" rx="18" ry="5" fill="rgba(0,0,0,0.4)" />
        <polygon points="32,10 50,24 44,48 20,48 14,24" fill="#10b981" stroke="#a7f3d0" strokeWidth="2.8" />
        <polygon points="32,18 42,27 38,42 26,42 22,27" fill="#047857" stroke="#6ee7b7" strokeWidth="1.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" className="loteria-bean-svg" aria-hidden="true">
      <ellipse cx="32" cy="52" rx="18" ry="6" fill="rgba(0,0,0,0.45)" />
      <path
        d="M17 31 C15 16 32 10 45 19 C56 27 52 44 37 47 C24 49 27 39 21 37 C18 36 17 33 17 31 Z"
        fill="#7c2d12"
        stroke="#431407"
        strokeWidth="2.5"
      />
      <path d="M27 20 C35 17 42 20 44 25" fill="none" stroke="rgba(254, 215, 170, 0.5)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="38" cy="31" r="2.2" fill="#431407" opacity="0.5" />
      <circle cx="33" cy="38" r="1.8" fill="#431407" opacity="0.45" />
    </svg>
  );
}
