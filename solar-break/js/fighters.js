// SOLAR BREAK — Fighter Roster, Frame Data & Arenas
// Owned by Neon (Captain · Filament)

export const ARENAS = [
  {
    id: 'rooftop-kiln',
    name: 'ROOFTOP KILN',
    subtitle: 'Dusk Skyline · Rain-Slicked Glass Dojo',
    accent: '#f26430'
  },
  {
    id: 'thunder-citadel',
    name: 'THUNDER CITADEL',
    subtitle: 'High-Altitude Storm Bridge · Lightning Spire',
    accent: '#2de2e6'
  }
];

export const FIGHTERS = [
  {
    id: 'kaze',
    name: 'KAZE',
    title: 'Glass-Blade Ronin',
    archetype: 'Balanced Shoto',
    summary: 'Crisp sword-and-palm fundamentals, Solar Wave fireball, and Rising Crescent anti-air.',
    colors: {
      primary: '#f26430',
      secondary: '#ffd166',
      accent: '#ff9f1c',
      aura: '#ff6b35',
      skin: '#f0c7a4',
      dark: '#191d2b'
    },
    stats: {
      maxHp: 1000,
      walkSpeed: 6.2,
      dashSpeed: 13.5,
      jumpVel: -18.8,
      weight: 1.0,
      power: 8,
      speed: 8,
      range: 8
    },
    winQuotes: [
      'Clean glass never flinches before the flame.',
      'Your stance broke before your guard did.',
      'One breath. One cut. Solar stillness.'
    ],
    moves: {
      lp: {
        name: 'Ember Jab', startup: 4, active: 4, recovery: 7,
        damage: 42, hitstun: 14, blockstun: 10, knockbackX: 5.5, knockbackY: 0,
        rangeX: 98, rangeY: 75, height: 'high', meterGain: 6, cancelable: true
      },
      hp: {
        name: 'Kiln Slash', startup: 8, active: 5, recovery: 14,
        damage: 92, hitstun: 22, blockstun: 15, knockbackX: 11.5, knockbackY: -3.5,
        rangeX: 138, rangeY: 90, height: 'mid', meterGain: 11, cancelable: true
      },
      lk: {
        name: 'Low Shin Snap', startup: 5, active: 4, recovery: 9,
        damage: 48, hitstun: 15, blockstun: 11, knockbackX: 6.0, knockbackY: 0,
        rangeX: 108, rangeY: 55, height: 'low', meterGain: 7, cancelable: true
      },
      hk: {
        name: 'Horizon Sweep', startup: 10, active: 6, recovery: 17,
        damage: 102, hitstun: 26, blockstun: 16, knockbackX: 12.5, knockbackY: -8.5,
        rangeX: 142, rangeY: 65, height: 'low', knockdown: true, meterGain: 12, cancelable: false
      },
      spNeutral: {
        name: 'SOLAR WAVE', type: 'projectile', projType: 'wave',
        startup: 11, active: 6, recovery: 18,
        damage: 85, hitstun: 20, blockstun: 14, knockbackX: 9.5, knockbackY: -2,
        projSpeed: 12.5, projRadius: 28, meterGain: 10, chip: 14
      },
      spForward: {
        name: 'CRIMSON LUNGE', type: 'rush',
        startup: 9, active: 10, recovery: 15,
        damage: 115, hitstun: 24, blockstun: 14, knockbackX: 13.5, knockbackY: -5.5,
        rangeX: 135, rangeY: 90, lungeVx: 13.5, height: 'mid', meterGain: 14, chip: 18
      },
      spUp: {
        name: 'RISING CRESCENT', type: 'antiair',
        startup: 5, active: 11, recovery: 20,
        damage: 125, hitstun: 28, blockstun: 16, knockbackX: 8.5, knockbackY: -13.5,
        rangeX: 118, rangeY: 145, riseVy: -15.2, lungeVx: 5.0, invuln: 8, knockdown: true,
        height: 'mid', meterGain: 15, chip: 20
      },
      superMove: {
        name: 'ECLIPSE SLASH', type: 'slash',
        startup: 8, active: 26, recovery: 20,
        damage: 255, hits: 5, hitstun: 36, blockstun: 20, knockbackX: 16.5, knockbackY: -12.0,
        rangeX: 195, rangeY: 130, lungeVx: 18.0, knockdown: true, chip: 42
      },
      throwMove: {
        name: 'Shoulder Toss', startup: 5, active: 4, recovery: 16,
        damage: 110, rangeX: 92, knockbackX: 14, knockbackY: -9.5, knockdown: true, meterGain: 12
      }
    }
  },
  {
    id: 'volt',
    name: 'VOLT',
    title: 'Storm-Breaker',
    archetype: 'Rushdown & Beam',
    summary: 'Blistering combo speed, Arc Blitz lightning rush, and a full-screen DBZ Supernova Beam.',
    colors: {
      primary: '#2de2e6',
      secondary: '#fff3b0',
      accent: '#3a86ff',
      aura: '#00f5d4',
      skin: '#e6b89c',
      dark: '#111827'
    },
    stats: {
      maxHp: 940,
      walkSpeed: 7.4,
      dashSpeed: 16.0,
      jumpVel: -19.8,
      weight: 0.92,
      power: 8,
      speed: 10,
      range: 7
    },
    winQuotes: [
      'Blink again and you will miss Round Two.',
      'Too much voltage for one arena!',
      'Feel that static? That was your opening.'
    ],
    moves: {
      lp: {
        name: 'Spark Jab', startup: 3, active: 4, recovery: 6,
        damage: 36, hitstun: 13, blockstun: 9, knockbackX: 4.8, knockbackY: 0,
        rangeX: 92, rangeY: 72, height: 'high', meterGain: 6, cancelable: true
      },
      hp: {
        name: 'Volt Hook', startup: 7, active: 5, recovery: 12,
        damage: 84, hitstun: 21, blockstun: 14, knockbackX: 10.5, knockbackY: -4.0,
        rangeX: 118, rangeY: 85, height: 'mid', meterGain: 10, cancelable: true
      },
      lk: {
        name: 'Flash Kick', startup: 4, active: 4, recovery: 7,
        damage: 42, hitstun: 14, blockstun: 10, knockbackX: 5.5, knockbackY: 0,
        rangeX: 102, rangeY: 60, height: 'low', meterGain: 7, cancelable: true
      },
      hk: {
        name: 'Cyclone Heel', startup: 8, active: 6, recovery: 15,
        damage: 94, hitstun: 25, blockstun: 15, knockbackX: 11.8, knockbackY: -9.5,
        rangeX: 128, rangeY: 85, height: 'mid', knockdown: true, meterGain: 12, cancelable: false
      },
      spNeutral: {
        name: 'PLASMA BOLT', type: 'projectile', projType: 'orb',
        startup: 9, active: 5, recovery: 16,
        damage: 74, hitstun: 18, blockstun: 13, knockbackX: 8.5, knockbackY: -2,
        projSpeed: 15.0, projRadius: 24, meterGain: 10, chip: 12
      },
      spForward: {
        name: 'ARC BLITZ', type: 'rush',
        startup: 7, active: 12, recovery: 14,
        damage: 112, hitstun: 24, blockstun: 14, knockbackX: 12.0, knockbackY: -4.5,
        rangeX: 126, rangeY: 85, lungeVx: 16.5, height: 'mid', meterGain: 14, chip: 18
      },
      spUp: {
        name: 'THUNDER UPPER', type: 'antiair',
        startup: 5, active: 10, recovery: 18,
        damage: 116, hitstun: 26, blockstun: 15, knockbackX: 7.5, knockbackY: -14.2,
        rangeX: 110, rangeY: 145, riseVy: -16.0, lungeVx: 6.2, invuln: 7, knockdown: true,
        height: 'mid', meterGain: 14, chip: 18
      },
      superMove: {
        name: 'SUPERNOVA BEAM', type: 'beam',
        startup: 10, active: 34, recovery: 22,
        damage: 270, hits: 7, hitstun: 40, blockstun: 22, knockbackX: 18.0, knockbackY: -10.0,
        beamWidth: 960, beamHeight: 118, knockdown: true, chip: 48
      },
      throwMove: {
        name: 'Static Suplex', startup: 5, active: 4, recovery: 15,
        damage: 105, rangeX: 90, knockbackX: 13.5, knockbackY: -10.0, knockdown: true, meterGain: 12
      }
    }
  },
  {
    id: 'mortar',
    name: 'MORTAR',
    title: 'Kiln Colossus',
    archetype: 'Heavy Grappler',
    summary: 'Massive HP, earth-shattering Anvil Slam, brutal Iron Grapple, and Crucible Meteor finisher.',
    colors: {
      primary: '#d97724',
      secondary: '#ff4d4d',
      accent: '#ffb703',
      aura: '#ff5400',
      skin: '#c68b67',
      dark: '#1f1714'
    },
    stats: {
      maxHp: 1180,
      walkSpeed: 4.8,
      dashSpeed: 11.2,
      jumpVel: -17.2,
      weight: 1.25,
      power: 10,
      speed: 5,
      range: 9
    },
    winQuotes: [
      'Iron bends. Glass shatters. The kiln remains.',
      'Next time, bring heavier armor.',
      'Ground shook before you even hit it.'
    ],
    moves: {
      lp: {
        name: 'Hammer Knuckle', startup: 6, active: 5, recovery: 9,
        damage: 58, hitstun: 16, blockstun: 12, knockbackX: 7.5, knockbackY: 0,
        rangeX: 112, rangeY: 85, height: 'high', meterGain: 8, cancelable: true
      },
      hp: {
        name: 'Forge Cleave', startup: 11, active: 6, recovery: 17,
        damage: 124, hitstun: 26, blockstun: 18, knockbackX: 15.0, knockbackY: -5.5,
        rangeX: 148, rangeY: 98, height: 'mid', meterGain: 14, cancelable: true
      },
      lk: {
        name: 'Iron Stomp', startup: 7, active: 5, recovery: 11,
        damage: 64, hitstun: 17, blockstun: 13, knockbackX: 7.8, knockbackY: 0,
        rangeX: 115, rangeY: 65, height: 'low', meterGain: 8, cancelable: true
      },
      hk: {
        name: 'Seismic Boot', startup: 12, active: 7, recovery: 19,
        damage: 132, hitstun: 28, blockstun: 18, knockbackX: 16.5, knockbackY: -9.5,
        rangeX: 150, rangeY: 82, height: 'mid', knockdown: true, meterGain: 15, cancelable: false
      },
      spNeutral: {
        name: 'ANVIL WAVE', type: 'projectile', projType: 'wave',
        startup: 13, active: 6, recovery: 20,
        damage: 108, hitstun: 24, blockstun: 16, knockbackX: 12.0, knockbackY: -7.5,
        projSpeed: 10.5, projRadius: 34, meterGain: 12, chip: 18
      },
      spForward: {
        name: 'IRON CHARGE', type: 'rush',
        startup: 10, active: 11, recovery: 18,
        damage: 138, hitstun: 28, blockstun: 16, knockbackX: 16.0, knockbackY: -7.0,
        rangeX: 142, rangeY: 96, lungeVx: 13.0, height: 'mid', knockdown: true, meterGain: 16, chip: 22
      },
      spUp: {
        name: 'MOLTEN UPPER', type: 'antiair',
        startup: 7, active: 11, recovery: 22,
        damage: 142, hitstun: 30, blockstun: 18, knockbackX: 9.0, knockbackY: -14.5,
        rangeX: 125, rangeY: 150, riseVy: -13.8, lungeVx: 4.0, invuln: 8, knockdown: true,
        height: 'mid', meterGain: 16, chip: 22
      },
      superMove: {
        name: 'CRUCIBLE METEOR', type: 'meteor',
        startup: 10, active: 28, recovery: 24,
        damage: 295, hits: 4, hitstun: 42, blockstun: 24, knockbackX: 18.5, knockbackY: -14.0,
        rangeX: 240, rangeY: 160, lungeVx: 14.5, knockdown: true, chip: 52
      },
      throwMove: {
        name: 'Kiln Pile-Driver', startup: 5, active: 5, recovery: 18,
        damage: 150, rangeX: 108, knockbackX: 15.5, knockbackY: -12.0, knockdown: true, meterGain: 16
      }
    }
  },
  {
    id: 'lyra',
    name: 'LYRA',
    title: 'Mirage Dancer',
    archetype: 'Trickster Zoner',
    summary: 'Long prism-ring normals, Phantom Step behind-the-back teleport, and Astral Barrage combos.',
    colors: {
      primary: '#b86bff',
      secondary: '#ff7eb6',
      accent: '#72efdd',
      aura: '#c77dff',
      skin: '#f2ccb7',
      dark: '#1b1329'
    },
    stats: {
      maxHp: 960,
      walkSpeed: 6.8,
      dashSpeed: 15.0,
      jumpVel: -19.2,
      weight: 0.94,
      power: 7,
      speed: 9,
      range: 10
    },
    winQuotes: [
      'You swung at the afterimage again.',
      'Light bends faster than steel.',
      'Beautiful form—just three steps behind.'
    ],
    moves: {
      lp: {
        name: 'Prism Flick', startup: 4, active: 4, recovery: 7,
        damage: 38, hitstun: 14, blockstun: 10, knockbackX: 5.5, knockbackY: 0,
        rangeX: 112, rangeY: 78, height: 'high', meterGain: 6, cancelable: true
      },
      hp: {
        name: 'Ribbon Lash', startup: 8, active: 6, recovery: 13,
        damage: 88, hitstun: 22, blockstun: 15, knockbackX: 11.5, knockbackY: -3.5,
        rangeX: 162, rangeY: 90, height: 'mid', meterGain: 11, cancelable: true
      },
      lk: {
        name: 'Mirage Low', startup: 5, active: 4, recovery: 8,
        damage: 44, hitstun: 15, blockstun: 11, knockbackX: 6.0, knockbackY: 0,
        rangeX: 118, rangeY: 58, height: 'low', meterGain: 7, cancelable: true
      },
      hk: {
        name: 'Crescent Arc', startup: 9, active: 6, recovery: 16,
        damage: 96, hitstun: 26, blockstun: 16, knockbackX: 13.0, knockbackY: -9.0,
        rangeX: 158, rangeY: 85, height: 'mid', knockdown: true, meterGain: 12, cancelable: false
      },
      spNeutral: {
        name: 'PRISM SNARE', type: 'projectile', projType: 'ring',
        startup: 10, active: 5, recovery: 16,
        damage: 78, hitstun: 22, blockstun: 14, knockbackX: 8.0, knockbackY: -3.0,
        projSpeed: 13.2, projRadius: 30, meterGain: 11, chip: 14
      },
      spForward: {
        name: 'PHANTOM STEP', type: 'teleport',
        startup: 7, active: 8, recovery: 13,
        damage: 98, hitstun: 24, blockstun: 14, knockbackX: 11.0, knockbackY: -5.5,
        rangeX: 132, rangeY: 92, height: 'mid', invuln: 9, meterGain: 14, chip: 15
      },
      spUp: {
        name: 'STARLIGHT SPIRAL', type: 'antiair',
        startup: 6, active: 10, recovery: 19,
        damage: 118, hitstun: 27, blockstun: 15, knockbackX: 8.5, knockbackY: -13.8,
        rangeX: 128, rangeY: 148, riseVy: -15.4, lungeVx: 5.5, invuln: 7, knockdown: true,
        height: 'mid', meterGain: 15, chip: 18
      },
      superMove: {
        name: 'ASTRAL BARRAGE', type: 'barrage',
        startup: 7, active: 30, recovery: 18,
        damage: 260, hits: 8, hitstun: 38, blockstun: 20, knockbackX: 15.5, knockbackY: -11.5,
        rangeX: 205, rangeY: 135, lungeVx: 17.0, knockdown: true, chip: 40
      },
      throwMove: {
        name: 'Veil Flip', startup: 5, active: 4, recovery: 15,
        damage: 108, rangeX: 98, knockbackX: 14.0, knockbackY: -9.5, knockdown: true, meterGain: 13
      }
    }
  }
];

export function getFighterById(id) {
  return FIGHTERS.find(f => f.id === id) || FIGHTERS[0];
}

export function getArenaById(id) {
  return ARENAS.find(a => a.id === id) || ARENAS[0];
}
