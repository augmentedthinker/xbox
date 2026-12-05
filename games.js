/**
 * Living Room Xbox Arcade — Game Catalog & Bespoke Cover Art
 * Shared by index.html (Shelf) and play.html (Console Stage)
 */
(function () {
  'use strict';

  const GAMES = [
    {
      id: 'contra',
      title: 'Contra',
      shortTitle: 'CONTRA',
      subtitle: '1987 · Konami · Run & Gun Classic',
      console: 'NES',
      year: '1987',
      players: '1–2P Co-op',
      core: 'nestopia',
      profile: 'nes',
      romUrl: 'roms/Contra.nes',
      ejsOptions: {
        'nestopia_aspect': '4:3',
        'nestopia_region': 'Auto'
      },
      accent: '#ef4444',
      accent2: '#f59e0b',
      glow: 'rgba(239, 68, 68, 0.32)',
      bgTint: 'radial-gradient(circle at 26% 24%, rgba(239, 68, 68, 0.24) 0%, rgba(245, 158, 11, 0.08) 38%, rgba(7, 9, 14, 0) 70%)',
      legend: [
        ['A', 'Jump'],
        ['X / B', 'Fire'],
        ['Y', 'Turbo Fire'],
        ['BACK', 'Select'],
        ['START', 'Start']
      ],
      controlsDetail: [
        ['Move & 8-Way Aim', 'D-Pad or Left Stick'],
        ['Jump', 'A'],
        ['Fire Weapon', 'X or B'],
        ['Turbo Rapid Fire', 'Hold Y'],
        ['Select (1P / 2P)', 'Back / View'],
        ['Start / Pause', 'Start / Menu'],
        ['30 Lives Code', 'Title Screen: ↑ ↑ ↓ ↓ ← → ← → X A Start']
      ],
      artworkSvg: `
        <svg viewBox="0 0 360 440" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="ct-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#1a0b12"/>
              <stop offset="48%" stop-color="#4c101b"/>
              <stop offset="100%" stop-color="#0b090d"/>
            </linearGradient>
            <radialGradient id="ct-moon" cx="72%" cy="28%" r="32%">
              <stop offset="0%" stop-color="#fef08a"/>
              <stop offset="45%" stop-color="#f59e0b" stop-opacity="0.8"/>
              <stop offset="100%" stop-color="#ef4444" stop-opacity="0"/>
            </radialGradient>
            <linearGradient id="ct-beam" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#fef08a"/>
              <stop offset="50%" stop-color="#f97316"/>
              <stop offset="100%" stop-color="#ef4444" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <rect width="360" height="440" fill="url(#ct-sky)"/>
          <circle cx="262" cy="118" r="88" fill="url(#ct-moon)"/>
          <circle cx="262" cy="118" r="34" fill="#fde68a" opacity="0.9"/>
          <!-- Distant fortress / bridge silhouette -->
          <path d="M0 285 L52 246 L94 268 L144 222 L202 256 L268 205 L360 248 L360 440 L0 440 Z" fill="#180a10"/>
          <path d="M0 326 L360 326 L360 440 L0 440 Z" fill="#0d070b"/>
          <!-- Jungle palm fronds -->
          <path d="M-10 340 Q42 268 118 282 Q58 294 22 350 Z" fill="#090508"/>
          <path d="M370 320 Q306 254 242 276 Q304 286 348 338 Z" fill="#090508"/>
          <!-- Spread-gun energy bolts -->
          <g opacity="0.95">
            <line x1="154" y1="234" x2="342" y2="148" stroke="url(#ct-beam)" stroke-width="5" stroke-linecap="round"/>
            <line x1="154" y1="234" x2="352" y2="196" stroke="url(#ct-beam)" stroke-width="6" stroke-linecap="round"/>
            <line x1="154" y1="234" x2="346" y2="244" stroke="url(#ct-beam)" stroke-width="5" stroke-linecap="round"/>
            <circle cx="238" cy="196" r="7" fill="#fef08a"/>
            <circle cx="280" cy="212" r="8" fill="#fbbf24"/>
            <circle cx="246" cy="240" r="6" fill="#f97316"/>
            <circle cx="312" cy="164" r="6" fill="#fef08a"/>
          </g>
          <!-- Hero commando silhouette -->
          <g fill="#060407">
            <circle cx="104" cy="216" r="16"/>
            <path d="M88 214 L64 209 L68 218 L86 219 Z" fill="#ef4444"/>
            <path d="M88 234 L126 232 L144 246 L160 232 L166 240 L146 258 L124 252 L134 316 L156 364 L132 364 L112 316 L96 364 L72 364 L92 308 L80 264 Z"/>
            <rect x="114" y="230" width="54" height="10" rx="3" transform="rotate(-10 114 230)"/>
          </g>
          <!-- Emblem clean corner -->
        </svg>
      `
    },
    {
      id: 'sf2t',
      title: 'Street Fighter II Turbo',
      shortTitle: 'SF II TURBO',
      subtitle: '1993 · Capcom · Hyper Fighting',
      console: 'SNES',
      year: '1993',
      players: '1–2P Versus',
      core: 'snes',
      profile: 'snes-fighter',
      romUrl: 'roms/StreetFighter2Turbo.sfc',
      ejsOptions: {
        'snes9x_aspect': '4:3',
        'snes9x_region': 'Auto'
      },
      accent: '#f59e0b',
      accent2: '#dc2626',
      glow: 'rgba(245, 158, 11, 0.34)',
      bgTint: 'radial-gradient(circle at 42% 24%, rgba(245, 158, 11, 0.24) 0%, rgba(220, 38, 38, 0.12) 42%, rgba(7, 9, 14, 0) 72%)',
      legend: [
        ['X · Y · RB', 'Punches'],
        ['A · B · RT', 'Kicks'],
        ['START', 'Pause'],
        ['BACK+START', 'Moves & Menu']
      ],
      controlsDetail: [
        ['Move / Block / Special', 'D-Pad or Left Stick'],
        ['Light / Med / Heavy Punch', 'X · Y · RB (or LB)'],
        ['Light / Med / Heavy Kick', 'A · B · RT (or LT)'],
        ['Layout Toggle', 'Switch Xbox 6-Button / Classic SNES in Menu'],
        ['Start / Pause', 'Start / Menu'],
        ['2-Player Versus', 'Connect a 2nd Xbox controller anytime']
      ],
      hasMoveList: true,
      artworkSvg: `
        <svg viewBox="0 0 360 440" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="sf-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#1e0a0a"/>
              <stop offset="52%" stop-color="#5c1310"/>
              <stop offset="100%" stop-color="#0b0c14"/>
            </linearGradient>
            <radialGradient id="sf-hadou" cx="68%" cy="46%" r="36%">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="28%" stop-color="#7dd3fc"/>
              <stop offset="65%" stop-color="#2563eb" stop-opacity="0.72"/>
              <stop offset="100%" stop-color="#1d4ed8" stop-opacity="0"/>
            </radialGradient>
            <linearGradient id="sf-bolt" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#fef08a"/>
              <stop offset="55%" stop-color="#f59e0b"/>
              <stop offset="100%" stop-color="#dc2626"/>
            </linearGradient>
          </defs>
          <rect width="360" height="440" fill="url(#sf-bg)"/>
          <!-- Speed slash rays -->
          <polygon points="0,90 360,20 360,72 0,140" fill="#f59e0b" opacity="0.1"/>
          <polygon points="0,250 360,175 360,215 0,290" fill="#ef4444" opacity="0.14"/>
          <!-- Turbo lightning emblem -->
          <path d="M196 42 L114 198 L178 198 L138 342 L262 162 L192 162 Z" fill="url(#sf-bolt)" opacity="0.22"/>
          <!-- Hadouken energy sphere -->
          <circle cx="242" cy="204" r="102" fill="url(#sf-hadou)"/>
          <ellipse cx="236" cy="204" rx="46" ry="38" fill="#e0f2fe" opacity="0.95"/>
          <path d="M126 196 Q178 182 222 198 Q174 224 126 212 Z" fill="#93c5fd" opacity="0.85"/>
          <!-- Martial artist stance silhouette -->
          <g fill="#08070b">
            <circle cx="96" cy="176" r="17"/>
            <path d="M80 172 L46 164 L52 175 L82 178 Z" fill="#ef4444"/>
            <path d="M78 196 L116 192 L152 198 L152 214 L112 216 L124 276 L154 344 L126 344 L100 288 L72 344 L44 344 L76 268 L66 220 Z"/>
          </g>
          <!-- Dojo floor horizon -->
          <rect x="0" y="344" width="360" height="96" fill="#09070c"/>
          <line x1="0" y1="344" x2="360" y2="344" stroke="#f59e0b" stroke-width="2" opacity="0.45"/>
        </svg>
      `
    },
    {
      id: 'zelda',
      title: 'A Link to the Past',
      shortTitle: 'ZELDA: LINK',
      subtitle: '1991 · Nintendo · The Legend of Zelda',
      console: 'SNES',
      year: '1991',
      players: '1P Adventure',
      core: 'snes',
      profile: 'snes-adventure',
      romUrl: 'roms/ZeldaLinkToThePast.sfc',
      ejsOptions: {
        'snes9x_aspect': '4:3',
        'snes9x_region': 'Auto'
      },
      accent: '#10b981',
      accent2: '#eab308',
      glow: 'rgba(16, 185, 129, 0.32)',
      bgTint: 'radial-gradient(circle at 60% 24%, rgba(16, 185, 129, 0.24) 0%, rgba(234, 179, 8, 0.1) 42%, rgba(7, 9, 14, 0) 72%)',
      legend: [
        ['X', 'Sword'],
        ['A', 'Dash / Lift'],
        ['B', 'Interact'],
        ['Y', 'Item / Map'],
        ['START', 'Inventory']
      ],
      controlsDetail: [
        ['Move Link', 'D-Pad or Left Stick'],
        ['Sword Slash / Hold Spin', 'X (SNES Y)'],
        ['Action / Lift / Talk / Dash', 'A (SNES B) & B (SNES A)'],
        ['Use Equipped Item / Map', 'Y (SNES X)'],
        ['Inventory Screen', 'Start / Menu'],
        ['Save & Quit Menu', 'Back / View (or use Quick Menu Save State anytime!)']
      ],
      artworkSvg: `
        <svg viewBox="0 0 360 440" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="zl-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#051b14"/>
              <stop offset="52%" stop-color="#0a3a2a"/>
              <stop offset="100%" stop-color="#050b0a"/>
            </linearGradient>
            <radialGradient id="zl-glow" cx="50%" cy="40%" r="42%">
              <stop offset="0%" stop-color="#fef08a" stop-opacity="0.72"/>
              <stop offset="48%" stop-color="#eab308" stop-opacity="0.22"/>
              <stop offset="100%" stop-color="#10b981" stop-opacity="0"/>
            </radialGradient>
            <linearGradient id="zl-gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#fef9c3"/>
              <stop offset="50%" stop-color="#facc15"/>
              <stop offset="100%" stop-color="#b45309"/>
            </linearGradient>
          </defs>
          <rect width="360" height="440" fill="url(#zl-sky)"/>
          <circle cx="180" cy="172" r="145" fill="url(#zl-glow)"/>
          <!-- Hyrule forest canopy / misty hills -->
          <path d="M0 302 Q92 252 180 282 Q268 248 360 298 L360 440 L0 440 Z" fill="#062119"/>
          <path d="M0 342 Q118 312 180 330 Q262 308 360 340 L360 440 L0 440 Z" fill="#04110e"/>
          <!-- Triforce -->
          <g filter="drop-shadow(0 0 18px rgba(250,204,21,0.55))">
            <polygon points="180,82 138,154 222,154" fill="url(#zl-gold)"/>
            <polygon points="138,154 96,226 180,226" fill="url(#zl-gold)"/>
            <polygon points="222,154 180,226 264,226" fill="url(#zl-gold)"/>
          </g>
          <!-- Master Sword silhouette rising through center -->
          <g>
            <polygon points="180,156 172,182 174,312 186,312 188,182" fill="#e2e8f0" opacity="0.92"/>
            <line x1="180" y1="166" x2="180" y2="306" stroke="#94a3b8" stroke-width="2"/>
            <path d="M142 308 L180 296 L218 308 L208 320 L180 312 L152 320 Z" fill="#3b82f6"/>
            <rect x="175" y="312" width="10" height="34" rx="2" fill="#1e3a8a"/>
            <circle cx="180" cy="350" r="6" fill="#facc15"/>
          </g>
          <!-- Fireflies -->
          <circle cx="76" cy="136" r="2.5" fill="#fef08a" opacity="0.8"/>
          <circle cx="288" cy="150" r="2" fill="#6ee7b7" opacity="0.85"/>
          <circle cx="262" cy="264" r="2.5" fill="#fef08a" opacity="0.7"/>
          <circle cx="104" cy="252" r="2" fill="#6ee7b7" opacity="0.75"/>
        </svg>
      `
    },
    {
      id: 'sonic2',
      title: 'Sonic the Hedgehog 2',
      shortTitle: 'SONIC 2',
      subtitle: '1992 · Sega · 16-Bit High-Speed Classic',
      console: 'GENESIS',
      year: '1992',
      players: '1–2P Co-op / VS',
      core: 'genesis_plus_gx',
      profile: 'genesis',
      romUrl: 'roms/Sonic2.md',
      ejsOptions: {
        'genesis_plus_gx_aspect': '4:3',
        'genesis_plus_gx_region': 'Auto'
      },
      accent: '#3b82f6',
      accent2: '#facc15',
      glow: 'rgba(59, 130, 246, 0.36)',
      bgTint: 'radial-gradient(circle at 76% 24%, rgba(59, 130, 246, 0.28) 0%, rgba(250, 204, 21, 0.1) 42%, rgba(7, 9, 14, 0) 72%)',
      legend: [
        ['A / B / X', 'Jump · Spin Dash'],
        ['↓ + A', 'Spin Dash'],
        ['START', 'Start / Pause'],
        ['2P', 'Tails Co-op']
      ],
      controlsDetail: [
        ['Run & Duck', 'D-Pad or Left Stick'],
        ['Jump / Spin Attack', 'A, B, or X (Genesis A / B / C)'],
        ['Spin Dash', 'Hold ↓ then tap A repeatedly, release ↓'],
        ['Start / Pause', 'Start / Menu'],
        ['2-Player Co-op / VS', 'Player 2 controls Tails automatically']
      ],
      artworkSvg: `
        <svg viewBox="0 0 360 440" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="sn-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#071636"/>
              <stop offset="56%" stop-color="#1d4ed8"/>
              <stop offset="100%" stop-color="#081226"/>
            </linearGradient>
            <linearGradient id="sn-ring" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#fef9c3"/>
              <stop offset="50%" stop-color="#facc15"/>
              <stop offset="100%" stop-color="#d97706"/>
            </linearGradient>
            <pattern id="sn-check" width="24" height="24" patternUnits="userSpaceOnUse">
              <rect width="24" height="24" fill="#92400e"/>
              <rect width="12" height="12" fill="#b45309"/>
              <rect x="12" y="12" width="12" height="12" fill="#b45309"/>
            </pattern>
          </defs>
          <rect width="360" height="440" fill="url(#sn-sky)"/>
          <!-- Speed streaks -->
          <path d="M-20 132 L380 94" stroke="#60a5fa" stroke-width="3" opacity="0.35"/>
          <path d="M-20 164 L380 124" stroke="#93c5fd" stroke-width="2" opacity="0.25"/>
          <path d="M-20 226 L380 184" stroke="#38bdf8" stroke-width="4" opacity="0.28"/>
          <!-- Iconic loop-de-loop -->
          <circle cx="180" cy="206" r="106" fill="none" stroke="#1e3a8a" stroke-width="26" opacity="0.55"/>
          <circle cx="180" cy="206" r="106" fill="none" stroke="#22c55e" stroke-width="10" stroke-dasharray="14 0" opacity="0.72"/>
          <!-- Giant glowing Golden Ring -->
          <circle cx="180" cy="196" r="62" fill="none" stroke="url(#sn-ring)" stroke-width="16"/>
          <circle cx="180" cy="196" r="54" fill="none" stroke="#fef9c3" stroke-width="2" opacity="0.75"/>
          <!-- Electric cobalt sonic dash arc -->
          <path d="M44 260 Q148 258 214 190 Q244 156 276 156" fill="none" stroke="#38bdf8" stroke-width="12" stroke-linecap="round" opacity="0.9"/>
          <circle cx="278" cy="156" r="20" fill="#2563eb"/>
          <circle cx="278" cy="156" r="11" fill="#93c5fd"/>
          <!-- Emerald Hill checkered ground -->
          <rect x="0" y="336" width="360" height="104" fill="url(#sn-check)"/>
          <path d="M0 332 Q45 322 90 332 T180 332 T270 332 T360 332 L360 350 L0 350 Z" fill="#16a34a"/>
        </svg>
      `
    }
  ];

  const SF2_FIGHTERS = [
    ['RYU & KEN', [['Hadouken', '↓ ↘ → + P'], ['Shoryuken', '→ ↓ ↘ + P'], ['Hurricane Kick', '↓ ↙ ← + K']]],
    ['CHUN-LI', [['Kikoken', '← [hold] → + P'], ['Lightning Legs', 'Tap Kick'], ['Spinning Bird', '↓ [hold] ↑ + K']]],
    ['GUILE', [['Sonic Boom', '← [hold] → + P'], ['Flash Kick', '↓ [hold] ↑ + K']]],
    ['BLANKA', [['Electric Thunder', 'Tap Punch'], ['Rolling Attack', '← [hold] → + P'], ['Vertical Roll', '↓ [hold] ↑ + K']]],
    ['E. HONDA', [['Hundred Hand', 'Tap Punch'], ['Sumo Headbutt', '← [hold] → + P'], ['Sumo Smash', '↓ [hold] ↑ + K']]],
    ['ZANGIEF', [['Spinning Piledriver', '360° + P'], ['Double Lariat', '3P or 3K']]],
    ['DHALSIM', [['Yoga Fire', '↓ ↘ → + P'], ['Yoga Flame', '← ↙ ↓ ↘ → + P'], ['Yoga Teleport', '→ ↓ ↘ + 3P/3K']]],
    ['BALROG', [['Dash Straight', '← [hold] → + P'], ['Dash Upper', '← [hold] → + K'], ['Turn Punch', 'Hold 3P/3K']]],
    ['VEGA', [['Rolling Flash', '← [hold] → + P'], ['Barcelona', '↓ [hold] ↑ + K, P']]],
    ['SAGAT', [['Tiger Shot', '↓ ↘ → + P/K'], ['Tiger Uppercut', '→ ↓ ↘ + P'], ['Tiger Knee', '↓ ↘ → ↗ + K']]],
    ['M. BISON', [['Psycho Crusher', '← [hold] → + P'], ['Knee Press', '← [hold] → + K'], ['Head Press', '↓ [hold] ↑ + K']]]
  ];

  window.XBOX_ARCADE_GAMES = GAMES;
  window.XBOX_ARCADE_GAME_MAP = Object.fromEntries(GAMES.map(g => [g.id, g]));
  window.SF2_FIGHTERS = SF2_FIGHTERS;
})();
