/**
 * TETRIS LUMINA — 12 Handcrafted, Zero-Duplicate Audiovisual Worlds
 * Each theme has:
 *  - Unique GLSL Shader World (sceneId 0..11) — zero shared backdrops!
 *  - Unique 3D GPU Particle Physics & Particle Shape (bubbles, petals, snowflakes,
 *    matrix glyphs, fireflies, sand streaks, black-hole orbit, star flares, etc.)
 *  - Bespoke Block Art Style ('crystal' | 'neon' | 'retro89' | 'matte' | 'plasma')
 *  - Unique Cohesive Piece Palette & Procedural Musical Identity
 */
(function (global) {
  'use strict';

  const THEMES = [
    {
      id: 'deep-sea',
      sceneId: 0,
      blockStyle: 'crystal',
      name: 'Derin Okyanus',
      subtitle: 'Sualtı Işık Huzmeleri & Kabarcıklar',
      accent: '#22e6ff',
      accent2: '#4f46e5',
      glow: 'rgba(34, 230, 255, 0.52)',
      bgColors: [[0.008, 0.032, 0.095], [0.02, 0.14, 0.28], [0.10, 0.62, 0.78]],
      particlePalette: [[0.25, 0.96, 1.00], [0.35, 0.68, 1.00], [0.65, 1.00, 0.92], [0.45, 0.42, 1.00]],
      flowSpeed: 1.0, turbulence: 1.15, pointScale: 1.18,
      pieceColors: {
        I: '#33f6ff', O: '#8ef5ff', T: '#7c6bff',
        S: '#2bf2b3', Z: '#ff5c93', J: '#3d8bff', L: '#ffb057'
      },
      music: {
        bpm: 108, rootMidi: 50,
        scale: [0, 2, 3, 7, 9, 12, 14, 15, 19, 21, 24],
        chords: [[0, 3, 7, 10], [-2, 2, 5, 9], [-4, 0, 3, 7], [-5, -2, 2, 7]],
        arpPattern: [0, 2, 4, 5, 4, 2, 3, 1],
        bassPattern: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0],
        kickPattern: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
        hatPattern:  [0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 1, 1, 0],
        padFilter: 950
      }
    },
    {
      id: 'starlight',
      sceneId: 1,
      blockStyle: 'crystal',
      name: 'Yıldız Tozu',
      subtitle: 'Sarmal Galaksi & Kozmos',
      accent: '#d966ff',
      accent2: '#38bdf8',
      glow: 'rgba(217, 102, 255, 0.55)',
      bgColors: [[0.022, 0.012, 0.075], [0.13, 0.038, 0.25], [0.55, 0.22, 0.68]],
      particlePalette: [[0.96, 0.52, 1.00], [0.46, 0.78, 1.00], [1.00, 0.90, 0.70], [0.70, 0.36, 1.00]],
      flowSpeed: 1.12, turbulence: 0.9, pointScale: 1.08,
      pieceColors: {
        I: '#64f0ff', O: '#ffe485', T: '#e26bff',
        S: '#66ffd1', Z: '#ff5296', J: '#6e8cff', L: '#ff9b61'
      },
      music: {
        bpm: 118, rootMidi: 48,
        scale: [0, 2, 3, 5, 7, 10, 12, 14, 15, 19, 22, 24],
        chords: [[0, 3, 7, 12], [-4, 0, 3, 8], [-2, 2, 5, 10], [-5, -2, 2, 7]],
        arpPattern: [0, 1, 2, 4, 6, 4, 2, 1],
        bassPattern: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 0, 1],
        kickPattern: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
        hatPattern:  [0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 1],
        padFilter: 1200
      }
    },
    {
      id: 'sakura-zen',
      sceneId: 2,
      blockStyle: 'matte',
      name: 'Sakura Gecesi',
      subtitle: 'Dolunay, Dağlar & Kiraz Yaprakları',
      accent: '#ff8ec2',
      accent2: '#ffd180',
      glow: 'rgba(255, 142, 194, 0.52)',
      bgColors: [[0.06, 0.018, 0.055], [0.22, 0.06, 0.14], [0.72, 0.34, 0.48]],
      particlePalette: [[1.00, 0.68, 0.84], [1.00, 0.88, 0.94], [1.00, 0.78, 0.42], [0.96, 0.38, 0.56]],
      flowSpeed: 0.92, turbulence: 1.35, pointScale: 1.32,
      pieceColors: {
        I: '#a8f0ff', O: '#ffe28a', T: '#ff80c4',
        S: '#8cf2b8', Z: '#ff5978', J: '#96a8ff', L: '#ffb478'
      },
      music: {
        bpm: 100, rootMidi: 53,
        scale: [0, 2, 5, 7, 9, 12, 14, 17, 19, 21, 24],
        chords: [[0, 5, 7, 12], [-3, 2, 5, 9], [-5, 0, 4, 7], [-7, -3, 0, 5]],
        arpPattern: [0, 2, 3, 5, 4, 3, 2, 1],
        bassPattern: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0],
        kickPattern: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
        hatPattern:  [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0],
        padFilter: 1050
      }
    },
    {
      id: 'solar-flare',
      sceneId: 3,
      blockStyle: 'plasma',
      name: 'Güneş Tutulması',
      subtitle: 'Alevli Korona & Yükselen Korlar',
      accent: '#ff8a24',
      accent2: '#ff2e4c',
      glow: 'rgba(255, 138, 36, 0.58)',
      bgColors: [[0.06, 0.012, 0.01], [0.22, 0.045, 0.018], [0.92, 0.38, 0.08]],
      particlePalette: [[1.00, 0.84, 0.28], [1.00, 0.44, 0.10], [1.00, 0.18, 0.22], [1.00, 0.96, 0.80]],
      flowSpeed: 1.48, turbulence: 1.5, pointScale: 1.12,
      pieceColors: {
        I: '#ffea75', O: '#ffc43d', T: '#ff5277',
        S: '#ff9a36', Z: '#ff3640', J: '#ff6e42', L: '#ffd24d'
      },
      music: {
        bpm: 126, rootMidi: 45,
        scale: [0, 1, 4, 5, 7, 8, 10, 12, 13, 16, 19, 24],
        chords: [[0, 4, 7, 12], [-2, 1, 5, 10], [-4, 0, 4, 8], [-5, -1, 2, 7]],
        arpPattern: [0, 3, 2, 5, 4, 6, 5, 3],
        bassPattern: [1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0],
        kickPattern: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1],
        hatPattern:  [0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1],
        padFilter: 1500
      }
    },
    {
      id: 'cyber-pulse',
      sceneId: 4,
      blockStyle: 'neon',
      name: 'Dijital Yağmur',
      subtitle: 'Matris Kodları & Altıgen Ağ',
      accent: '#00ff9d',
      accent2: '#00d9ff',
      glow: 'rgba(0, 255, 157, 0.56)',
      bgColors: [[0.006, 0.032, 0.024], [0.015, 0.12, 0.09], [0.06, 0.62, 0.42]],
      particlePalette: [[0.08, 1.00, 0.58], [0.45, 1.00, 0.80], [0.05, 0.85, 1.00], [0.85, 1.00, 0.92]],
      flowSpeed: 1.45, turbulence: 0.6, pointScale: 1.05,
      pieceColors: {
        I: '#00ffd5', O: '#c8ff3d', T: '#a259ff',
        S: '#00ff7b', Z: '#ff3366', J: '#00b8ff', L: '#ffaa22'
      },
      music: {
        bpm: 132, rootMidi: 47,
        scale: [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24],
        chords: [[0, 3, 7, 10], [-2, 3, 5, 10], [-4, 0, 3, 7], [-5, -2, 2, 7]],
        arpPattern: [0, 2, 4, 5, 7, 5, 4, 2],
        bassPattern: [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0],
        kickPattern: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
        hatPattern:  [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
        padFilter: 1700
      }
    },
    {
      id: 'noir-1989',
      sceneId: 5,
      blockStyle: 'retro89',
      isNoir: true,
      name: '◐ Siyah Beyaz',
      subtitle: '1989 Monokrom Sahne & Spot Işığı',
      accent: '#f5f8ff',
      accent2: '#98a3b8',
      glow: 'rgba(255, 255, 255, 0.48)',
      bgColors: [[0.01, 0.01, 0.014], [0.08, 0.085, 0.095], [0.58, 0.60, 0.64]],
      particlePalette: [[1.00, 1.00, 1.00], [0.82, 0.85, 0.90], [0.60, 0.63, 0.70], [0.95, 0.96, 1.00]],
      flowSpeed: 1.0, turbulence: 0.95, pointScale: 1.08,
      pieceColors: {
        I: '#ffffff', O: '#e2e6ef', T: '#bbc3d4',
        S: '#d6dce8', Z: '#8a93a6', J: '#a3adc2', L: '#eff3fa'
      },
      music: {
        bpm: 116, rootMidi: 52,
        scale: [0, 2, 3, 5, 7, 8, 11, 12, 14, 15, 17, 19, 24],
        chords: [[0, 3, 7, 12], [-5, -1, 2, 7], [-4, 0, 3, 8], [-5, -1, 2, 7]],
        arpPattern: [0, 4, 2, 3, 4, 5, 4, 2],
        bassPattern: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
        kickPattern: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
        hatPattern:  [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0],
        padFilter: 1150
      }
    },
    {
      id: 'aurora-arctic',
      sceneId: 6,
      blockStyle: 'crystal',
      name: 'Kuzey Işıkları',
      subtitle: 'Kutup Aurora Perdeleri & Kar Taneleri',
      accent: '#5effe2',
      accent2: '#60a5fa',
      glow: 'rgba(94, 255, 226, 0.54)',
      bgColors: [[0.01, 0.025, 0.075], [0.03, 0.16, 0.24], [0.18, 0.82, 0.65]],
      particlePalette: [[0.88, 0.98, 1.00], [0.45, 1.00, 0.88], [0.60, 0.84, 1.00], [1.00, 1.00, 1.00]],
      flowSpeed: 0.85, turbulence: 1.2, pointScale: 1.26,
      pieceColors: {
        I: '#80fff2', O: '#e6f7ff', T: '#a594ff',
        S: '#57ffb8', Z: '#ff70a6', J: '#5cb2ff', L: '#75e6ff'
      },
      music: {
        bpm: 106, rootMidi: 55,
        scale: [0, 2, 4, 6, 7, 9, 11, 12, 14, 16, 19, 24],
        chords: [[0, 4, 7, 11], [2, 6, 9, 14], [-3, 0, 4, 9], [-5, -1, 2, 7]],
        arpPattern: [0, 2, 4, 6, 5, 4, 2, 1],
        bassPattern: [1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 1, 0],
        kickPattern: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
        hatPattern:  [0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 0, 1],
        padFilter: 1100
      }
    },
    {
      id: 'emerald-forest',
      sceneId: 7,
      blockStyle: 'matte',
      name: 'Büyülü Orman',
      subtitle: 'Sisli Ağaçlar & Ateş Böcekleri',
      accent: '#6ee755',
      accent2: '#fde047',
      glow: 'rgba(110, 231, 85, 0.52)',
      bgColors: [[0.012, 0.042, 0.022], [0.038, 0.15, 0.075], [0.46, 0.72, 0.22]],
      particlePalette: [[0.98, 0.94, 0.36], [0.52, 1.00, 0.48], [0.85, 1.00, 0.65], [0.32, 0.92, 0.62]],
      flowSpeed: 0.78, turbulence: 1.5, pointScale: 1.24,
      pieceColors: {
        I: '#6cf5c8', O: '#fff06b', T: '#c299ff',
        S: '#5ff270', Z: '#ff6e75', J: '#59b2ff', L: '#ffbc57'
      },
      music: {
        bpm: 104, rootMidi: 52,
        scale: [0, 2, 3, 7, 9, 12, 14, 15, 19, 21, 24],
        chords: [[0, 3, 7, 10], [-2, 2, 5, 9], [-5, -2, 2, 7], [-4, 0, 3, 7]],
        arpPattern: [0, 1, 3, 4, 5, 3, 2, 1],
        bassPattern: [1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0],
        kickPattern: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0],
        hatPattern:  [0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0],
        padFilter: 980
      }
    },
    {
      id: 'desert-mirage',
      sceneId: 8,
      blockStyle: 'matte',
      name: 'Çöl Piramitleri',
      subtitle: 'Kızıl Gün Batımı & Kum Rüzgârı',
      accent: '#ff9e44',
      accent2: '#f43f5e',
      glow: 'rgba(255, 158, 68, 0.55)',
      bgColors: [[0.08, 0.022, 0.032], [0.34, 0.11, 0.065], [0.95, 0.48, 0.18]],
      particlePalette: [[1.00, 0.78, 0.42], [1.00, 0.52, 0.30], [1.00, 0.92, 0.68], [0.95, 0.34, 0.42]],
      flowSpeed: 1.55, turbulence: 1.2, pointScale: 1.15,
      pieceColors: {
        I: '#ffd980', O: '#ffb84d', T: '#e8669b',
        S: '#78e8a8', Z: '#ff4f5e', J: '#5ec2e8', L: '#ff8533'
      },
      music: {
        bpm: 114, rootMidi: 50,
        scale: [0, 1, 4, 5, 7, 8, 10, 12, 13, 16, 17, 19, 24],
        chords: [[0, 4, 7, 10], [1, 5, 8, 12], [-2, 1, 5, 10], [0, 4, 7, 12]],
        arpPattern: [0, 2, 4, 3, 5, 4, 2, 1],
        bassPattern: [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1],
        kickPattern: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0],
        hatPattern:  [0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1],
        padFilter: 1250
      }
    },
    {
      id: 'synthwave-84',
      sceneId: 9,
      blockStyle: 'neon',
      name: 'Retro 1984',
      subtitle: 'Outrun Güneşi & Lazer Izgara',
      accent: '#ff2e97',
      accent2: '#00f0ff',
      glow: 'rgba(255, 46, 151, 0.58)',
      bgColors: [[0.045, 0.008, 0.095], [0.22, 0.025, 0.28], [0.95, 0.16, 0.58]],
      particlePalette: [[1.00, 0.22, 0.65], [0.05, 0.94, 1.00], [1.00, 0.78, 0.24], [0.74, 0.28, 1.00]],
      flowSpeed: 1.55, turbulence: 0.75, pointScale: 1.08,
      pieceColors: {
        I: '#00f5ff', O: '#ffea3d', T: '#ff2e97',
        S: '#2effb0', Z: '#ff3b5c', J: '#5975ff', L: '#ff8a24'
      },
      music: {
        bpm: 124, rootMidi: 46,
        scale: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 19, 22, 24],
        chords: [[0, 3, 7, 10], [-4, 0, 3, 7], [-2, 2, 5, 10], [-5, -2, 2, 7]],
        arpPattern: [0, 2, 4, 7, 4, 2, 3, 5],
        bassPattern: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        kickPattern: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
        hatPattern:  [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 1],
        padFilter: 1550
      }
    },
    {
      id: 'abyssal-void',
      sceneId: 10,
      blockStyle: 'plasma',
      name: 'Kara Delik',
      subtitle: 'Gargantua Olay Ufku & Akresyon',
      accent: '#ff6b4a',
      accent2: '#9333ea',
      glow: 'rgba(255, 107, 74, 0.56)',
      bgColors: [[0.012, 0.006, 0.022], [0.10, 0.022, 0.14], [1.00, 0.44, 0.18]],
      particlePalette: [[1.00, 0.62, 0.28], [0.74, 0.30, 1.00], [1.00, 0.88, 0.72], [1.00, 0.26, 0.46]],
      flowSpeed: 1.4, turbulence: 1.1, pointScale: 1.1,
      pieceColors: {
        I: '#ffbe73', O: '#ff8a47', T: '#b55cff',
        S: '#66d9ff', Z: '#ff3864', J: '#7c6bff', L: '#ff5e3a'
      },
      music: {
        bpm: 130, rootMidi: 44,
        scale: [0, 1, 3, 5, 7, 8, 10, 12, 13, 15, 19, 24],
        chords: [[0, 3, 7, 12], [1, 5, 8, 12], [-2, 1, 5, 10], [-4, 0, 3, 7]],
        arpPattern: [0, 1, 4, 3, 5, 4, 2, 1],
        bassPattern: [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1],
        kickPattern: [1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 1, 0],
        hatPattern:  [1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1],
        padFilter: 1450
      }
    },
    {
      id: 'celestial-gold',
      sceneId: 11,
      blockStyle: 'crystal',
      name: 'Altın Mandala',
      subtitle: 'Kutsal Geometri & Işık Sütunları',
      accent: '#ffdf6b',
      accent2: '#f59e0b',
      glow: 'rgba(255, 223, 107, 0.56)',
      bgColors: [[0.045, 0.032, 0.012], [0.18, 0.12, 0.032], [0.96, 0.74, 0.24]],
      particlePalette: [[1.00, 0.90, 0.48], [1.00, 0.98, 0.88], [0.98, 0.68, 0.18], [1.00, 0.82, 0.36]],
      flowSpeed: 0.95, turbulence: 0.85, pointScale: 1.18,
      pieceColors: {
        I: '#fff5b8', O: '#ffd64d', T: '#e89bff',
        S: '#78f5b8', Z: '#ff6e7a', J: '#7ab8ff', L: '#ffaa38'
      },
      music: {
        bpm: 112, rootMidi: 57,
        scale: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24],
        chords: [[0, 4, 7, 12], [-3, 0, 4, 9], [-7, -3, 0, 5], [-5, -1, 2, 7]],
        arpPattern: [0, 2, 3, 4, 5, 4, 3, 2],
        bassPattern: [1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0],
        kickPattern: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
        hatPattern:  [0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0],
        padFilter: 1200
      }
    }
  ];

  const NOIR_THEME = THEMES.find(t => t.id === 'noir-1989');

  global.TETRIS_FX = global.TETRIS_FX || {};
  global.TETRIS_FX.THEMES = THEMES;
  global.TETRIS_FX.NOIR_THEME = NOIR_THEME;
})(window);
