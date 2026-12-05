/**
 * Living Room Xbox Arcade — Consoles & Game Catalog
 * Shared by index.html (Console Home -> Game Shelf) and play.html (Console Stage)
 */
(function () {
  'use strict';

  const CONSOLES = [
    {
      id: 'nes',
      name: 'Nintendo',
      shortName: 'NES',
      fullName: 'Nintendo Entertainment System',
      era: '8-Bit · 1985',
      tagline: 'Classic 8-bit arcade action, platformers & run-and-gun legends',
      imageUrl: 'art/console-nes.png',
      accent: '#ef4444',
      glow: 'rgba(239, 68, 68, 0.36)',
      spotlight: 'radial-gradient(circle at 50% 48%, rgba(239, 68, 68, 0.34) 0%, rgba(255, 255, 255, 0.08) 42%, rgba(8, 11, 18, 0) 76%)',
      bgTint: 'radial-gradient(circle at 28% 26%, rgba(239, 68, 68, 0.24) 0%, rgba(245, 158, 11, 0.07) 42%, rgba(7, 9, 14, 0) 72%)'
    },
    {
      id: 'snes',
      name: 'Super Nintendo',
      shortName: 'SNES',
      fullName: 'Super Nintendo Entertainment System',
      era: '16-Bit · 1991',
      tagline: 'Golden-era 16-bit fighters, grand adventures & timeless classics',
      imageUrl: 'art/console-snes.png',
      accent: '#8b5cf6',
      glow: 'rgba(139, 92, 246, 0.38)',
      spotlight: 'radial-gradient(circle at 50% 48%, rgba(139, 92, 246, 0.36) 0%, rgba(255, 255, 255, 0.1) 42%, rgba(8, 11, 18, 0) 76%)',
      bgTint: 'radial-gradient(circle at 50% 26%, rgba(139, 92, 246, 0.25) 0%, rgba(99, 102, 241, 0.08) 44%, rgba(7, 9, 14, 0) 72%)'
    },
    {
      id: 'genesis',
      name: 'Sega Genesis',
      shortName: 'GENESIS',
      fullName: 'Sega Genesis · 16-Bit',
      era: '16-Bit · 1989',
      tagline: 'Blast-processing speed, arcade beat-em-ups & couch co-op hits',
      imageUrl: 'art/console-genesis.png',
      accent: '#3b82f6',
      glow: 'rgba(59, 130, 246, 0.4)',
      spotlight: 'radial-gradient(circle at 50% 48%, rgba(59, 130, 246, 0.44) 0%, rgba(147, 197, 253, 0.18) 44%, rgba(8, 11, 18, 0) 76%)',
      bgTint: 'radial-gradient(circle at 72% 26%, rgba(59, 130, 246, 0.28) 0%, rgba(56, 189, 248, 0.08) 44%, rgba(7, 9, 14, 0) 72%)'
    }
  ];

  const GAMES = [
    {
      id: 'contra',
      consoleId: 'nes',
      title: 'Contra',
      shortTitle: 'CONTRA',
      subtitle: '1987 · Konami · Run & Gun Classic',
      console: 'NES',
      year: '1987',
      players: '1–2P Co-op',
      core: 'nestopia',
      profile: 'nes',
      romUrl: 'roms/Contra.nes',
      coverUrl: 'art/contra.jpg',
      ejsOptions: {
        'nestopia_aspect': '4:3',
        'nestopia_region': 'Auto'
      },
      accent: '#ef4444',
      accent2: '#f59e0b',
      glow: 'rgba(239, 68, 68, 0.36)',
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
      ]
    },
    {
      id: 'sf2t',
      consoleId: 'snes',
      title: 'Street Fighter II Turbo',
      shortTitle: 'SF II TURBO',
      subtitle: '1993 · Capcom · Hyper Fighting',
      console: 'SNES',
      year: '1993',
      players: '1–2P Versus',
      core: 'snes',
      profile: 'snes-fighter',
      romUrl: 'roms/StreetFighter2Turbo.sfc',
      coverUrl: 'art/sf2t.jpg',
      ejsOptions: {
        'snes9x_aspect': '4:3',
        'snes9x_region': 'Auto'
      },
      accent: '#f59e0b',
      accent2: '#dc2626',
      glow: 'rgba(245, 158, 11, 0.36)',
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
      hasMoveList: true
    },
    {
      id: 'zelda',
      consoleId: 'snes',
      title: 'A Link to the Past',
      shortTitle: 'ZELDA: LINK',
      subtitle: '1991 · Nintendo · The Legend of Zelda',
      console: 'SNES',
      year: '1991',
      players: '1P Adventure',
      core: 'snes',
      profile: 'snes-adventure',
      romUrl: 'roms/ZeldaLinkToThePast.sfc',
      coverUrl: 'art/zelda.jpg',
      ejsOptions: {
        'snes9x_aspect': '4:3',
        'snes9x_region': 'Auto'
      },
      accent: '#eab308',
      accent2: '#10b981',
      glow: 'rgba(234, 179, 8, 0.36)',
      bgTint: 'radial-gradient(circle at 60% 24%, rgba(234, 179, 8, 0.22) 0%, rgba(16, 185, 129, 0.12) 42%, rgba(7, 9, 14, 0) 72%)',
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
      ]
    },
    {
      id: 'sonic2',
      consoleId: 'genesis',
      title: 'Sonic the Hedgehog 2',
      shortTitle: 'SONIC 2',
      subtitle: '1992 · Sega · 16-Bit High-Speed Classic',
      console: 'GENESIS',
      year: '1992',
      players: '1–2P Co-op / VS',
      core: 'genesis_plus_gx',
      profile: 'genesis',
      romUrl: 'roms/Sonic2.md',
      coverUrl: 'art/sonic2.jpg',
      ejsOptions: {
        'genesis_plus_gx_aspect': '4:3',
        'genesis_plus_gx_region': 'Auto'
      },
      accent: '#3b82f6',
      accent2: '#facc15',
      glow: 'rgba(59, 130, 246, 0.38)',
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
      ]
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

  window.XBOX_ARCADE_CONSOLES = CONSOLES;
  window.XBOX_ARCADE_CONSOLE_MAP = Object.fromEntries(CONSOLES.map(c => [c.id, c]));
  window.XBOX_ARCADE_GAMES = GAMES;
  window.XBOX_ARCADE_GAME_MAP = Object.fromEntries(GAMES.map(g => [g.id, g]));
  window.SF2_FIGHTERS = SF2_FIGHTERS;
})();
