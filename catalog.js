/**
 * Living Room Launcher Catalog — Augmented Thinker Xbox Hub
 *
 * Adding a new experiment to the top "On the Bench" slot:
 *   1. Add an entry at index 0 with `bench: true` (and remove `bench: true` from the previous item).
 *   2. Bump `?v=N` on catalog.js in index.html so Xbox Edge picks up the new entry right away.
 */
(function () {
  'use strict';

  const EXPERIENCES = [
    {
      id: 'midnight-pool',
      bench: true,
      badge: 'On the Bench · New',
      title: 'Midnight Pool · Surface Tension',
      subtitle: 'Rooftop Infinity Pool, Helicopter & Underwater Breach',
      heroSummary: 'Float or dive in a midnight rooftop infinity pool beneath a hovering night-ops helicopter, with real Snell’s window optics, rotor downwash waves, and spatial air-to-water audio.',
      description: 'Reimagined from the ground up for Xbox One Edge (48 draw calls, 12k tris, zero raymarch stalls): swim or walk the wet concrete terrace, dive beneath glowing mosaic tiles to watch the helicopter through Snell’s window, and breach the surface into 3D HRTF rotor wash and xenon searchlight.',
      category: '3D Rooftop · Spatial Audio',
      platforms: 'Xbox One · Browser · Mobile',
      makers: 'Christopher · Neon · Wren',
      url: 'midnight-pool/',
      coverUrl: 'art/hub/midnight-pool.jpg',
      objectPosition: '50% 46%',
      accent: '#38bdf8',
      glow: 'rgba(56, 189, 248, 0.38)',
      bgTint: 'radial-gradient(ellipse at 24% 18%, rgba(56, 189, 248, 0.24) 0%, rgba(244, 63, 94, 0.1) 48%, rgba(7, 9, 14, 0) 76%)',
      quickHints: [
        ['LS / RS', 'Swim & Look'],
        ['A', 'Dive / Surface'],
        ['LT / RT', 'Depth'],
        ['X', 'Chopper Pass'],
        ['Y', 'Viewpoints']
      ],
      controls: [
        ['Swim Pool / Walk Rooftop Deck', 'Left Stick'],
        ['360° Free Look (Look Up Underwater!)', 'Right Stick'],
        ['Quick Dive Under / Breach Surface', 'A'],
        ['Smooth Depth Control (Hover at Waterline)', 'LT (Dive) / RT (Rise)'],
        ['Toggle Close Helicopter Hover / Patrol', 'X'],
        ['Cycle 4 Camera Viewpoints', 'Y'],
        ['Hide HUD / Mute Spatial Audio', 'LB / RB']
      ]
    },
    {
      id: 'resonance-hall',
      title: 'Resonance Hall',
      subtitle: 'Step Into the Music · 3D Spatial Listening Room',
      heroSummary: 'Walk a hushed walnut corridor into a vaulted listening hall with 3D HRTF acoustics, binaural tracks, and wall visualizers.',
      description: 'Walk down a hushed walnut corridor through a brass portal into a vaulted listening sanctuary flanked by reference speaker stacks—with real 3D HRTF acoustics, local 6 Hz Theta & 10 Hz Alpha binaural compositions, and switchable wall visualizers.',
      category: '3D Spatial Audio',
      platforms: 'Xbox · Browser · Quest 2 VR',
      makers: 'Christopher · Neon · Helium',
      url: 'https://augmentedthinker.github.io/resonance-hall/',
      coverUrl: 'art/hub/resonance-hall.jpg',
      objectPosition: '50% 48%',
      accent: '#d89b4b',
      glow: 'rgba(216, 155, 75, 0.36)',
      bgTint: 'radial-gradient(ellipse at 22% 18%, rgba(216, 155, 75, 0.24) 0%, rgba(120, 66, 26, 0.09) 46%, rgba(7, 9, 14, 0) 76%)',
      quickHints: [
        ['LS / RS', 'Walk & Look'],
        ['A', 'Play / Pause'],
        ['LB / RB', 'Tracks'],
        ['X', 'Visualizer'],
        ['Y', 'Rooms']
      ],
      controls: [
        ['Walk Through Corridor & Hall', 'Left Stick'],
        ['Look Around', 'Right Stick'],
        ['Play / Pause Music', 'A'],
        ['Previous / Next Track', 'LB / RB'],
        ['Switch Wall Visualizer (Bars / Stereo / Louvers / Off)', 'X'],
        ['Cycle Room Bookmarks (Corridor → Sweet Spot)', 'Y'],
        ['Binaural Tone Overlay (Theta / Alpha / L↔R Ping)', 'D-Pad']
      ]
    },
    {
      id: 'solstice-conservatory',
      title: 'SOLSTICE · Room 01',
      subtitle: 'The Sunlit Conservatory · Golden-Hour 3D Room',
      description: 'Explore a warm limestone and cast-iron botanical conservatory in 3rd-person or 1st-person close-inspect zoom, with sunlit stonework, brass-barred terrace doors, and ruined aqueduct arches beyond.',
      category: '3D Room',
      platforms: 'Xbox · Browser',
      makers: 'Christopher · Neon · Helium · Sunny · Carbon',
      url: 'solstice-conservatory/',
      coverUrl: 'solstice-conservatory/cover.jpg',
      objectPosition: '50% 38%',
      accent: '#e2a857',
      glow: 'rgba(226, 168, 87, 0.35)',
      bgTint: 'radial-gradient(ellipse at 30% 24%, rgba(226, 168, 87, 0.23) 0%, rgba(161, 98, 39, 0.09) 46%, rgba(7, 9, 14, 0) 75%)',
      quickHints: [
        ['LS / RS', 'Walk & Look'],
        ['LT', 'Zoom'],
        ['Y', '3rd / 1st View'],
        ['RB', 'Concept']
      ],
      controls: [
        ['Walk', 'Left Stick'],
        ['Look Around', 'Right Stick'],
        ['Close-Inspect Zoom', 'Hold LT'],
        ['Switch 3rd-Person / 1st-Person View', 'Y'],
        ['Interact / Test Terrace Doors', 'A'],
        ['Toggle Concept Art Reference', 'RB']
      ]
    },
    {
      id: 'sounding',
      title: 'Sounding · The Narrows',
      subtitle: 'Underwater Observation Cabin · 18 m Below',
      description: 'Stand watch 18 metres below the surface in a brass-and-mahogany diving cabin. Walk the deck, watch rays drift across the porthole, tune the wireless radio, and send a sonar ping into the deep.',
      category: '3D Room',
      platforms: 'Xbox · Browser',
      makers: 'Christopher · Wren · Mark',
      url: 'sounding/',
      coverUrl: 'art/hub/sounding.jpg',
      objectPosition: '50% 48%',
      accent: '#38bdf8',
      glow: 'rgba(56, 189, 248, 0.36)',
      bgTint: 'radial-gradient(ellipse at 50% 22%, rgba(56, 189, 248, 0.24) 0%, rgba(14, 116, 144, 0.1) 46%, rgba(7, 9, 14, 0) 76%)',
      quickHints: [
        ['LS / RS', 'Walk & Look'],
        ['A', 'Interact / Radio'],
        ['X', 'Sonar Ping']
      ],
      controls: [
        ['Walk the Cabin', 'Left Stick'],
        ['Look Around', 'Right Stick'],
        ['Interact / Tune Wireless', 'A'],
        ['Send Sonar Ping Through the Glass', 'X']
      ]
    },
    {
      id: 'perihelion',
      title: 'PERIHELION',
      subtitle: 'Build 10 · 6-Sector Music-Synced 3D FPS',
      description: 'Battle through six solar-station sectors synced to a 3-track soundtrack. Collect five distinct weapons, time amber countershots, and fire your LB Pulse to clear incoming bolts and recover ammo.',
      category: '3D Arena FPS',
      platforms: 'Xbox · Browser',
      makers: 'Christopher · The Neighborhood',
      url: 'perihelion/',
      coverUrl: 'art/hub/perihelion.jpg',
      objectPosition: '50% 44%',
      accent: '#f97316',
      glow: 'rgba(249, 115, 22, 0.38)',
      bgTint: 'radial-gradient(ellipse at 74% 24%, rgba(249, 115, 22, 0.25) 0%, rgba(220, 38, 38, 0.09) 46%, rgba(7, 9, 14, 0) 75%)',
      quickHints: [
        ['RT', 'Fire'],
        ['LB', 'Pulse'],
        ['Y / RB', 'Weapons'],
        ['D-Down', 'Pause']
      ],
      controls: [
        ['Move / Strafe', 'Left Stick'],
        ['Aim', 'Right Stick'],
        ['Fire Weapon', 'RT'],
        ['Precision Aim / Narrow Spread', 'LT'],
        ['Pulse (Clear Bolts & Recover Ammo)', 'LB'],
        ['Cycle Loaded Weapons / Toggle Kestrel', 'Y / RB'],
        ['Pause / Resume', 'D-Pad Down']
      ]
    },
    {
      id: 'dungeon-quest',
      title: 'Dungeon Quest',
      subtitle: 'Acts I–III · 3D Fantasy RPG & WebXR',
      description: 'Step down a torchlit lantern corridor to forge your hero before the Voice, prove yourself against the Barrow Wraith-Knight in turn-based 3D combat, and emerge onto rain-swept Blackwood Ridge.',
      category: '3D RPG · VR',
      platforms: 'Xbox · Browser · Quest 2 VR',
      makers: 'Christopher · Helium · Neon',
      url: 'https://augmentedthinker.github.io/dungeon-quest/',
      coverUrl: 'art/hub/dungeon-quest.jpg',
      objectPosition: '50% 72%',
      coverScale: 1.24,
      accent: '#f59e0b',
      glow: 'rgba(245, 158, 11, 0.36)',
      bgTint: 'radial-gradient(ellipse at 26% 72%, rgba(245, 158, 11, 0.23) 0%, rgba(120, 53, 15, 0.12) 48%, rgba(7, 9, 14, 0) 76%)',
      quickHints: [
        ['LS / RS', 'Move & Look'],
        ['A', 'Awaken / Act'],
        ['X', 'Defend'],
        ['B', 'Menu']
      ],
      controls: [
        ['Walk & Explore', 'Left Stick'],
        ['Look Around', 'Right Stick'],
        ['Awaken / Interact / Attack', 'A'],
        ['Raise Shield / Defend', 'X'],
        ['Swap Weapon / Hero & Pack', 'Y'],
        ['Menu / Cancel', 'B']
      ]
    },
    {
      id: 'arcade-night',
      title: 'Arcade Night',
      subtitle: 'Solar Break & Bellbreak · 1–2P Couch Fighters',
      description: 'Double-bill local arcade fighters built for one or two Xbox controllers on the living-room TV. Pick Solar Break or Bellbreak with the D-pad and jump straight into a match.',
      category: '1–2P Arcade',
      platforms: 'Xbox · 1–2 Controllers',
      makers: 'Christopher · The Neighborhood',
      url: 'fight/',
      coverUrl: 'art/hub/arcade-night.jpg',
      objectPosition: '50% 46%',
      accent: '#fbbf24',
      glow: 'rgba(251, 191, 36, 0.36)',
      bgTint: 'radial-gradient(ellipse at 52% 72%, rgba(251, 191, 36, 0.24) 0%, rgba(239, 68, 68, 0.1) 48%, rgba(7, 9, 14, 0) 76%)',
      quickHints: [
        ['◀ ▶', 'Pick Fighter'],
        ['A', 'Play'],
        ['1–2P', 'Local Versus']
      ],
      controls: [
        ['Choose Solar Break or Bellbreak', 'D-Pad ◀ ▶ or Left Stick'],
        ['Start Selected Fighter', 'A'],
        ['Move, Jump & Guard', 'D-Pad or Left Stick'],
        ['Attacks & Specials', 'A / B / X / Y'],
        ['Two-Player Couch Versus', 'Connect a 2nd Xbox Controller']
      ]
    },
    {
      id: 'retro-arcade',
      title: 'Retro Arcade',
      subtitle: 'NES · SNES · Genesis · Master System · Classic PC',
      description: '24 classic console & homebrew games with retail box art, instant IndexedDB save states, CRT scanlines, and persistent Fullscreen—all controlled straight from the couch.',
      category: '5 Consoles · 24 Games',
      platforms: 'Xbox · 1–2 Controllers',
      makers: 'Christopher · Neon',
      url: 'retro.html',
      coverUrl: 'art/hub/retro-arcade.jpg',
      objectPosition: '50% 50%',
      accent: '#10b981',
      glow: 'rgba(16, 185, 129, 0.36)',
      bgTint: 'radial-gradient(ellipse at 76% 72%, rgba(16, 185, 129, 0.24) 0%, rgba(59, 130, 246, 0.1) 48%, rgba(7, 9, 14, 0) 76%)',
      quickHints: [
        ['◀ ▶', 'Consoles'],
        ['A', 'Launch'],
        ['BACK+START', 'Save States']
      ],
      controls: [
        ['Browse Consoles & Box Art', 'D-Pad or Left Stick'],
        ['Open Console / Play Game', 'A'],
        ['Return to Living Room Hub', 'B (from Consoles)'],
        ['In-Game Controls & Move List', 'X'],
        ['Save / Load State & CRT Menu', 'Hold BACK + START (or L3 + R3)']
      ]
    }
  ];

  window.LIVING_ROOM_CATALOG = EXPERIENCES;
})();
