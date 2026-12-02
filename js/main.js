/**
 * TETRIS LUMINA — Ultra-Fluid Main Application Controller
 * Features:
 *  - Locked 60–144 FPS loop syncing Pure-GPU WebGL (15k–60k effects),
 *    Atlas-Cached HD Board Renderer & Studio Stereo Web Audio
 *  - Full Keybind Editor (primary + secondary keys, conflict handling, presets, persistence)
 *  - Tabbed Minimal Settings, Zero-Reflow mapping & Zero-Thrash HUD
 *  - Pro-tuned DAS / ARR / SDF + Web Gamepad API support
 */
(function (global) {
  'use strict';

  const { THEMES, NOIR_THEME, AudioEngine, WebGLFXEngine, TetrisCore, BoardRenderer } = global.TETRIS_FX;

  const STORAGE_KEY_SETTINGS = 'tetris_lumina_settings_v3';
  const STORAGE_KEY_SCORES   = 'tetris_lumina_highscores_v1';
  const STORAGE_KEY_BINDS    = 'tetris_lumina_keybinds_v1';

  const DEFAULT_SETTINGS = {
    particleCount: 25000,
    qualityScale: 1.0,
    dasMs: 130,
    arrMs: 22,
    sdfRate: 30,
    musicVol: 0.58,
    sfxVol: 0.80,
    fxScale: 1.0,
    enableShake: true,
    fluidMotion: true,
    showGhost: true,
    showStats: true,
    themeIndex: 0
  };

  const KEYBIND_ACTIONS = [
    { id: 'moveLeft',   label: 'Sola Hareket' },
    { id: 'moveRight',  label: 'Sağa Hareket' },
    { id: 'softDrop',   label: 'Yumuşak Düşür' },
    { id: 'hardDrop',   label: 'Sert Düşür (Hard Drop)' },
    { id: 'rotateCW',   label: 'Saat Yönünde Döndür' },
    { id: 'rotateCCW',  label: 'Ters Yönde Döndür' },
    { id: 'rotate180',  label: '180° Döndür' },
    { id: 'hold',       label: 'Parça Sakla (Hold)' },
    { id: 'zone',       label: 'ZONE Başlat' },
    { id: 'restart',    label: 'Hızlı Yeniden Başlat' },
    { id: 'cycleTheme', label: 'Tema Değiştir' }
  ];

  const PRESET_DEFAULT = {
    moveLeft:   ['ArrowLeft', 'KeyA'],
    moveRight:  ['ArrowRight', 'KeyD'],
    softDrop:   ['ArrowDown', 'KeyS'],
    hardDrop:   ['Space', ''],
    rotateCW:   ['ArrowUp', 'KeyX'],
    rotateCCW:  ['KeyZ', 'ControlLeft'],
    rotate180:  ['KeyQ', ''],
    hold:       ['KeyC', 'ShiftLeft'],
    zone:       ['KeyE', 'Enter'],
    restart:    ['KeyR', ''],
    cycleTheme: ['KeyT', '']
  };

  const PRESET_WASD = {
    moveLeft:   ['KeyA', 'ArrowLeft'],
    moveRight:  ['KeyD', 'ArrowRight'],
    softDrop:   ['KeyS', 'ArrowDown'],
    hardDrop:   ['Space', 'KeyW'],
    rotateCW:   ['KeyK', 'ArrowUp'],
    rotateCCW:  ['KeyJ', 'KeyZ'],
    rotate180:  ['KeyL', 'KeyQ'],
    hold:       ['ShiftLeft', 'KeyC'],
    zone:       ['KeyE', 'Enter'],
    restart:    ['KeyR', ''],
    cycleTheme: ['KeyT', '']
  };

  function cloneBinds(src) {
    const out = {};
    for (const a of KEYBIND_ACTIONS) {
      const pair = src[a.id] || ['', ''];
      out[a.id] = [pair[0] || '', pair[1] || ''];
    }
    return out;
  }

  function formatKeyCode(code) {
    if (!code) return '—';
    const map = {
      ArrowLeft: '←',
      ArrowRight: '→',
      ArrowUp: '↑',
      ArrowDown: '↓',
      Space: 'SPACE',
      ShiftLeft: 'L-SHIFT',
      ShiftRight: 'R-SHIFT',
      ControlLeft: 'L-CTRL',
      ControlRight: 'R-CTRL',
      AltLeft: 'L-ALT',
      AltRight: 'R-ALT',
      Enter: 'ENTER',
      Tab: 'TAB',
      Backquote: '`',
      Comma: ',',
      Period: '.',
      Slash: '/',
      Semicolon: ';',
      Quote: "'",
      BracketLeft: '[',
      BracketRight: ']'
    };
    if (map[code]) return map[code];
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    if (code.startsWith('Numpad')) return 'NUM ' + code.slice(6);
    return code.toUpperCase();
  }

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? { ...fallback, ...JSON.parse(raw) } : { ...fallback };
    } catch (_) {
      return { ...fallback };
    }
  }

  function saveJson(key, obj) {
    try {
      localStorage.setItem(key, JSON.stringify(obj));
    } catch (_) {}
  }

  function formatNumber(n) {
    return Math.floor(n).toLocaleString('tr-TR');
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${rem < 10 ? '0' : ''}${rem}`;
  }

  function formatStopwatch(sec) {
    const clamped = Math.max(0, sec);
    const m = Math.floor(clamped / 60);
    const s = Math.floor(clamped % 60);
    const tenths = Math.floor((clamped * 10) % 10);
    return `${m}:${s < 10 ? '0' : ''}${s}.${tenths}`;
  }

  class TetrisApp {
    constructor() {
      this.settings = loadJson(STORAGE_KEY_SETTINGS, DEFAULT_SETTINGS);
      this.highScores = loadJson(STORAGE_KEY_SCORES, {
        journey: 0, noir: 0, sprint: 0, master: 0, marathon: 0,
        purify: 0, mystery: 0, countdown: 0, overdrive: 0, ultra: 0, zen: 0
      });
      this.keybinds = cloneBinds(loadJson(STORAGE_KEY_BINDS, PRESET_DEFAULT));
      this.codeToAction = new Map();
      this._rebuildKeyLookup();

      this.listeningBind = null;

      this.currentThemeIndex = this.settings.themeIndex % THEMES.length;
      this.isNoirActive = false;
      this.selectedMode = 'journey';
      this.screen = 'title';
      this.prevScreenBeforePause = 'title';

      this.hudCache = {
        score: -1, best: '', level: -1, lines: -1,
        zonePct: -1, zoneBtnText: '', zoneReady: false,
        zoneActive: false, zoneLines: -1, timerStr: '', specialStr: ''
      };

      this.dom = {
        webglCanvas: document.getElementById('webgl-bg'),
        boardCanvas: document.getElementById('board-canvas'),
        holdCanvas: document.getElementById('hold-canvas'),
        nextCanvas: document.getElementById('next-canvas'),

        titleOverlay: document.getElementById('title-overlay'),
        pauseOverlay: document.getElementById('pause-overlay'),
        gameoverOverlay: document.getElementById('gameover-overlay'),
        hud: document.getElementById('game-hud'),

        scoreVal: document.getElementById('score-val'),
        bestVal: document.getElementById('best-val'),
        bestLabel: document.getElementById('best-label'),
        levelVal: document.getElementById('level-val'),
        linesVal: document.getElementById('lines-val'),
        timerBox: document.getElementById('timer-box'),
        timerLabel: document.getElementById('timer-label'),
        timerVal: document.getElementById('timer-val'),
        specialBox: document.getElementById('special-box'),
        specialLabel: document.getElementById('special-label'),
        specialVal: document.getElementById('special-val'),
        modeBadge: document.getElementById('mode-badge'),
        modeDescText: document.getElementById('mode-desc-text'),
        themeNameHud: document.getElementById('theme-name-hud'),
        hintHold: document.getElementById('hint-hold'),
        hintZone: document.getElementById('hint-zone'),

        zoneFill: document.getElementById('zone-fill'),
        zonePercent: document.getElementById('zone-percent'),
        zoneBtn: document.getElementById('zone-trigger-btn'),
        zoneBanner: document.getElementById('zone-active-banner'),
        zoneLineCount: document.getElementById('zone-line-count'),

        calloutContainer: document.getElementById('callout-container'),
        perfBadge: document.getElementById('perf-badge'),

        settingsHeading: document.getElementById('settings-heading'),
        pauseGameActions: document.getElementById('pause-game-actions'),
        keybindList: document.getElementById('keybind-list'),

        goTitle: document.getElementById('go-title'),
        goScore: document.getElementById('go-score'),
        goBest: document.getElementById('go-best'),
        goLines: document.getElementById('go-lines'),
        goLevel: document.getElementById('go-level'),
        goCombo: document.getElementById('go-combo'),
        goNewRecord: document.getElementById('go-new-record'),

        particleSelect: document.getElementById('set-particles'),
        qualitySelect: document.getElementById('set-quality'),
        dasSlider: document.getElementById('set-das'),
        dasOut: document.getElementById('out-das'),
        arrSlider: document.getElementById('set-arr'),
        arrOut: document.getElementById('out-arr'),
        sdfSlider: document.getElementById('set-sdf'),
        sdfOut: document.getElementById('out-sdf'),
        musicSlider: document.getElementById('set-music'),
        musicOut: document.getElementById('out-music'),
        sfxSlider: document.getElementById('set-sfx'),
        sfxOut: document.getElementById('out-sfx'),
        fxSlider: document.getElementById('set-fx'),
        fxOut: document.getElementById('out-fx'),
        shakeToggle: document.getElementById('set-shake'),
        fluidToggle: document.getElementById('set-fluid'),
        ghostToggle: document.getElementById('set-ghost'),
        statsToggle: document.getElementById('set-stats'),
        themePillsContainer: document.getElementById('theme-pills'),
        muteBtn: document.getElementById('btn-mute')
      };

      // Subsystems
      this.audio = new AudioEngine();
      this.webgl = new WebGLFXEngine(this.dom.webglCanvas, this.settings.particleCount);
      this.renderer = new BoardRenderer(
        this.dom.boardCanvas,
        this.dom.holdCanvas,
        this.dom.nextCanvas
      );
      this.core = new TetrisCore(this._createGameCallbacks());

      // Input state (pro DAS / ARR / SDF)
      this.keys = { left: false, right: false, down: false };
      this.horizDir = 0;
      this.dasTimer = 0;
      this.arrTimer = 0;
      this.softDropAccum = 0;

      // Gamepad state
      this.prevPadButtons = [];
      this.padHorizDir = 0;

      // FPS telemetry
      this.fpsFrames = 0;
      this.fpsLastCheck = performance.now();
      this.currentFps = 60;

      this._applySettingsToSystems();
      this._buildThemePills();
      this._renderKeybindList();
      this._syncHudKeyHints();
      this._bindUI();
      this._bindKeyboard();

      global.addEventListener('resize', () => {
        this.webgl.resize();
        this.renderer.resize();
      });

      this.lastFrameTime = performance.now();
      requestAnimationFrame(t => this._loop(t));
    }

    // ==================== KEYBIND SYSTEM ====================

    _rebuildKeyLookup() {
      this.codeToAction.clear();
      for (const action of KEYBIND_ACTIONS) {
        const slots = this.keybinds[action.id] || ['', ''];
        for (let s = 0; s < 2; s++) {
          if (slots[s]) {
            this.codeToAction.set(slots[s], action.id);
          }
        }
      }
    }

    _syncHudKeyHints() {
      const holdCode = this.keybinds.hold[0] || this.keybinds.hold[1];
      const zoneCode = this.keybinds.zone[0] || this.keybinds.zone[1];
      if (this.dom.hintHold) this.dom.hintHold.textContent = formatKeyCode(holdCode);
      if (this.dom.hintZone) this.dom.hintZone.textContent = formatKeyCode(zoneCode);
    }

    _renderKeybindList() {
      const container = this.dom.keybindList;
      container.innerHTML = '';

      KEYBIND_ACTIONS.forEach(action => {
        const slots = this.keybinds[action.id];
        const row = document.createElement('div');
        row.className = 'kb-row';

        const nameEl = document.createElement('span');
        nameEl.className = 'kb-name';
        nameEl.textContent = action.label;

        const slotsWrap = document.createElement('div');
        slotsWrap.className = 'kb-slots';

        for (let s = 0; s < 2; s++) {
          const btn = document.createElement('button');
          const code = slots[s];
          const isListening = this.listeningBind &&
            this.listeningBind.actionId === action.id &&
            this.listeningBind.slotIndex === s;

          btn.className = 'kb-btn' + (!code && !isListening ? ' empty' : '') + (isListening ? ' listening' : '');
          btn.textContent = isListening ? 'Tuşa bas...' : formatKeyCode(code);
          btn.title = s === 0 ? 'Birincil tuş (değiştirmek için tıkla)' : 'İkincil tuş (değiştirmek için tıkla)';
          btn.addEventListener('click', () => {
            this.audio.playUiClick(false);
            if (isListening) {
              this.listeningBind = null;
            } else {
              this.listeningBind = { actionId: action.id, slotIndex: s };
            }
            this._renderKeybindList();
          });
          slotsWrap.appendChild(btn);
        }

        row.appendChild(nameEl);
        row.appendChild(slotsWrap);
        container.appendChild(row);
      });
    }

    _assignKeybind(actionId, slotIndex, newCode) {
      // Remove newCode from any other slot so two actions never clash
      if (newCode) {
        for (const a of KEYBIND_ACTIONS) {
          for (let s = 0; s < 2; s++) {
            if (this.keybinds[a.id][s] === newCode) {
              this.keybinds[a.id][s] = '';
            }
          }
        }
      }
      this.keybinds[actionId][slotIndex] = newCode;
      // If primary became empty while secondary exists, promote secondary to primary
      if (!this.keybinds[actionId][0] && this.keybinds[actionId][1]) {
        this.keybinds[actionId][0] = this.keybinds[actionId][1];
        this.keybinds[actionId][1] = '';
      }

      this.listeningBind = null;
      this._rebuildKeyLookup();
      saveJson(STORAGE_KEY_BINDS, this.keybinds);
      this._renderKeybindList();
      this._syncHudKeyHints();
      this.audio.playUiClick(true);
    }

    _applyKeybindPreset(preset) {
      this.listeningBind = null;
      this.keybinds = cloneBinds(preset);
      this._rebuildKeyLookup();
      saveJson(STORAGE_KEY_BINDS, this.keybinds);
      this._renderKeybindList();
      this._syncHudKeyHints();
      this.audio.playUiClick(true);
    }

    // ==================== GAME CALLBACKS ====================

    _createGameCallbacks() {
      return {
        onMove: (dx, piece) => {
          this.audio.playMove(piece.x + 1.5);
          this.webgl.nudgeCamera(dx * 0.032, 0);
          if (this.dasTimer >= this.settings.dasMs) {
            const prevCells = this.core.getCells(piece.type, piece.rot, piece.x - dx, piece.y);
            this.renderer.addAfterimage(prevCells, piece.type, 0.24);
          }
          const [nx, ny] = this.renderer.gridToViewportUV(piece.x + 1.5, piece.y + 1.5);
          const col = this.currentTheme().pieceColors[piece.type];
          this.webgl.triggerBurst(nx, ny, 16, col, 0.42, 0.04, 0.04);
        },

        onWallBump: (dx) => {
          this.audio.playWallBump(dx);
          this.renderer.impulseWallBump(dx);
          this.webgl.nudgeCamera(dx * 0.055, 0);
        },

        onRotate: (piece, isTSpin) => {
          this.audio.playRotate(isTSpin, piece.x + 1.5);
          const cells = this.core.getActiveCells();
          this.renderer.addAfterimage(cells, piece.type, isTSpin ? 0.45 : 0.26);
          const [nx, ny] = this.renderer.gridToViewportUV(piece.x + 1.5, piece.y + 1.5);
          const col = this.currentTheme().pieceColors[piece.type];
          this.webgl.triggerBurst(nx, ny, isTSpin ? 220 : 52, col, isTSpin ? 1.2 : 0.65, 0.05, 0.05);
          if (isTSpin) {
            this.webgl.triggerShockwave(nx, ny, 0.72, col);
          }
        },

        onSoftDrop: (piece) => {
          this.audio.playSoftDrop(piece.x + 1.5);
          const [nx, ny] = this.renderer.gridToViewportUV(piece.x + 1.5, piece.y + 1.5);
          const col = this.currentTheme().pieceColors[piece.type];
          this.webgl.triggerBurst(nx, ny, 10, col, 0.34, 0.03, 0.03);
        },

        onHardDrop: ({ type, startY, endY, dropDist, cells }) => {
          let avgX = 0, maxY = 0;
          for (let i = 0; i < cells.length; i++) {
            avgX += cells[i][0];
            if (cells[i][1] > maxY) maxY = cells[i][1];
          }
          avgX /= cells.length;

          this.audio.playHardDrop(avgX);
          this.renderer.impulseHardDrop(cells, startY, endY, type);
          this.webgl.nudgeCamera(0, -Math.min(0.14, 0.04 + dropDist * 0.006));

          const [nx, ny] = this.renderer.gridToViewportUV(avgX + 0.5, maxY + 1);
          const col = this.currentTheme().pieceColors[type];
          this.webgl.triggerBurst(nx, ny, 95 + dropDist * 11, col, 0.88 + dropDist * 0.03, 0.11, 0.03);
        },

        onLock: ({ type, cells, wasHardDrop }) => {
          if (!wasHardDrop) {
            const avgX = cells.reduce((s, c) => s + c[0], 0) / cells.length;
            this.audio.playLock(avgX);
          }
          // Instant musical tempo surge on every placed block!
          this.audio.triggerPlacementRush(wasHardDrop);
          this.renderer.impulseLock(cells, type);
        },

        onHold: (heldType) => {
          this.audio.playHold();
          this.renderer.snapActiveVisual(this.core.active);
          const col = this.currentTheme().pieceColors[heldType] || '#ffffff';
          this.webgl.triggerBurst(0.26, 0.25, 95, col, 0.72, 0.05, 0.05);
        },

        onLineClear: ({ count, rows, label, tSpinType, isB2B, combo, perfectClear, points }) => {
          const isTSpin = tSpinType !== 'none';
          this.audio.playLineClear(count, Math.max(0, combo), isTSpin, isB2B);

          const power = (count >= 4 || isTSpin || perfectClear) ? 1.55 : (0.88 + count * 0.22);
          this.renderer.impulseLineClear(rows, power, false);

          const [leftUV, rightUV] = this.renderer.getBoardHorizontalUV();
          const themeCol = this.currentTheme().accent;
          const perRowParticles = count >= 4 ? 750 : (isTSpin ? 650 : 420);

          let midRowSum = 0;
          rows.forEach(r => {
            midRowSum += r.row;
            const [, ny] = this.renderer.gridToViewportUV(5, r.row + 0.5);
            this.webgl.triggerLineClearBeam(leftUV, rightUV, ny, perRowParticles, themeCol, power);
          });

          const avgRow = midRowSum / rows.length;
          const [cx, cy] = this.renderer.gridToViewportUV(5, avgRow + 0.5);
          this.webgl.triggerShockwave(cx, cy, power * (perfectClear ? 1.55 : 1.0), perfectClear ? '#ffffff' : themeCol);

          if (perfectClear) {
            this._spawnCallout('MÜKEMMEL TEMİZLİK!', `+${formatNumber(points)}`, 'gold');
          } else if (count >= 4 || isTSpin) {
            const sub = `${isB2B ? 'BACK-TO-BACK • ' : ''}+${formatNumber(points)}`;
            this._spawnCallout(label, sub, count >= 4 ? 'epic' : 'tspin');
          } else if (count >= 2) {
            this._spawnCallout(label, `+${formatNumber(points)}`, 'normal');
          }

          if (combo >= 1) {
            this._spawnCallout(`COMBO ×${combo}`, '', 'combo');
          }
        },

        onTSpinZero: ({ type, points }) => {
          this.audio.playRotate(true, 5);
          this._spawnCallout(type === 'full' ? 'T-SPIN!' : 'MINI T-SPIN', `+${formatNumber(points)}`, 'tspin');
        },

        onZoneStart: () => {
          this.audio.setZoneState(true);
          this.audio.playZoneStart();
          this.webgl.setZone(true);
          this.webgl.triggerShockwave(0.5, 0.5, 1.45, '#ffe066');
          this._spawnCallout('Z O N E', 'ZAMAN DURDU • SATIRLARI BİRİKTİR', 'gold');
          this.dom.zoneBanner.classList.add('visible');
        },

        onZoneLine: ({ count, totalZoneLines, rows }) => {
          this.audio.playLineClear(count, totalZoneLines, false, false);
          const [leftUV, rightUV] = this.renderer.getBoardHorizontalUV();
          rows.forEach(r => {
            const [, ny] = this.renderer.gridToViewportUV(5, r.row + 0.5);
            this.webgl.triggerLineClearBeam(leftUV, rightUV, ny, 520, '#ffe885', 1.15);
          });
          this.renderer.impulseLineClear(rows, 0.9, true);
          this._spawnCallout(`ZONE +${count}`, `TOPLAM ${totalZoneLines} SATIR`, 'gold');
        },

        onZoneEnd: ({ lines, title, bonus, rows, perfectClear }) => {
          this.audio.setZoneState(false);
          this.audio.playZoneFinish(lines);
          this.webgl.setZone(false);
          this.dom.zoneBanner.classList.remove('visible');

          if (lines > 0) {
            const power = Math.min(2.5, 1.25 + lines * 0.14);
            this.renderer.impulseLineClear(rows, power, true);

            const [leftUV, rightUV] = this.renderer.getBoardHorizontalUV();
            const perRow = Math.min(900, Math.floor(3800 / Math.max(1, rows.length)));
            rows.forEach(r => {
              const [, ny] = this.renderer.gridToViewportUV(5, r + 0.5);
              this.webgl.triggerLineClearBeam(leftUV, rightUV, ny, perRow, '#ffdf6b', power);
            });

            this.webgl.triggerShockwave(0.5, 0.62, power * 1.15, '#ffe066');
            setTimeout(() => {
              this.webgl.triggerShockwave(0.5, 0.5, power * 0.95, this.currentTheme().accent);
            }, 125);

            this._spawnCallout(title, `+${formatNumber(bonus)} BONUS`, 'gold');
            if (perfectClear) {
              setTimeout(() => this._spawnCallout('MÜKEMMEL TEMİZLİK!', 'EFSANEVİ!', 'epic'), 240);
            }
          }
        },

        onZenRelief: (rows) => {
          this.audio.playZoneFinish(6);
          this.renderer.impulseLineClear(rows, 1.25, true);
          this.webgl.triggerShockwave(0.5, 0.65, 1.45, this.currentTheme().accent);
          this._spawnCallout('ZEN ARINMA', 'AKIŞA DEVAM ET', 'normal');
        },

        onPurifyWaveClear: ({ wave, bonus }) => {
          this.audio.playZoneFinish(8);
          this.webgl.triggerShockwave(0.5, 0.55, 1.6, '#ffffff');
          this._spawnCallout(`DALGA ${wave} ARINDI!`, `+${formatNumber(bonus)} BONUS`, 'gold');
        },

        onMysteryEvent: (ev) => {
          this.audio.playLevelUp();
          this.webgl.triggerShockwave(0.5, 0.5, 1.15, this.currentTheme().accent);
          this._spawnCallout(ev.title, ev.sub, ev.style || 'epic');
        },

        onMysteryPurge: (rows) => {
          this.audio.playZoneFinish(6);
          this.renderer.impulseLineClear(rows, 1.35, true);
          const [leftUV, rightUV] = this.renderer.getBoardHorizontalUV();
          rows.forEach(r => {
            const [, ny] = this.renderer.gridToViewportUV(5, r + 0.5);
            this.webgl.triggerLineClearBeam(leftUV, rightUV, ny, 700, '#ffffff', 1.4);
          });
        },

        onCountdownDrop: ({ col, cells }) => {
          this.audio.playHardDrop(col);
          this.renderer.impulseLock(cells, 'I');
          const [nx, ny] = this.renderer.gridToViewportUV(col + 0.5, 18);
          this.webgl.triggerBurst(nx, ny, 150, this.currentTheme().accent, 1.0, 0.04, 0.14);
        },

        onLevelUp: (level) => {
          this.audio.setLevel(level);
          this.audio.playLevelUp();
          if (this.core.mode === 'journey') {
            const nextThemeIdx = (level - 1) % THEMES.length;
            this.setTheme(nextThemeIdx, false);
            const t = THEMES[nextThemeIdx];
            this._spawnCallout(`SEVİYE ${level}`, `${t.name.toUpperCase()} • ${t.subtitle}`, 'epic');
          } else {
            this._spawnCallout(`SEVİYE ${level}`, 'MÜZİK & HIZ ARTTI!', 'normal');
          }
          this.webgl.triggerShockwave(0.5, 0.5, 1.18, this.currentTheme().accent);
        },

        onGameOver: (summary) => {
          this.audio.playGameOver();
          this.audio.setPaused(true);
          this.webgl.setZone(false);
          this.dom.zoneBanner.classList.remove('visible');
          document.body.classList.remove('in-game');
          this._showGameOver(summary);
        }
      };
    }

    currentTheme() {
      return this.isNoirActive ? NOIR_THEME : THEMES[this.currentThemeIndex];
    }

    setNoirMode(enabled) {
      const noirIdx = THEMES.findIndex(t => t.isNoir);
      if (enabled && noirIdx >= 0) {
        this.setTheme(noirIdx, false);
        return;
      }
      this.isNoirActive = Boolean(enabled);
      document.body.classList.toggle('noir-mode', this.isNoirActive);
      this.webgl.setMonochrome(this.isNoirActive);
      const theme = this.currentTheme();
      this.audio.setTheme(theme);
      this.webgl.setTheme(theme);
      this.renderer.setTheme(theme);

      const rootStyle = document.documentElement.style;
      rootStyle.setProperty('--accent', theme.accent);
      rootStyle.setProperty('--accent-2', theme.accent2);
      rootStyle.setProperty('--accent-glow', theme.glow);
      if (this.dom.themeNameHud) {
        this.dom.themeNameHud.textContent = theme.name;
      }
    }

    setTheme(index, persist = true) {
      this.currentThemeIndex = ((index % THEMES.length) + THEMES.length) % THEMES.length;
      const chosen = THEMES[this.currentThemeIndex];

      // If in Noir game mode, keep monochrome active while cycling the 12 world geometries!
      if (this.screen === 'playing' && this.core.mode === 'noir' && !chosen.isNoir) {
        const noirVariant = { ...NOIR_THEME, sceneId: chosen.sceneId };
        this.webgl.setTheme(noirVariant);
        this.renderer.setTheme(noirVariant);
        return;
      }

      this.isNoirActive = Boolean(chosen.isNoir);
      document.body.classList.toggle('noir-mode', this.isNoirActive);
      this.webgl.setMonochrome(this.isNoirActive);

      const theme = chosen;
      this.audio.setTheme(theme);
      this.webgl.setTheme(theme);
      this.renderer.setTheme(theme);

      const rootStyle = document.documentElement.style;
      rootStyle.setProperty('--accent', theme.accent);
      rootStyle.setProperty('--accent-2', theme.accent2);
      rootStyle.setProperty('--accent-glow', theme.glow);

      if (this.dom.themeNameHud) {
        this.dom.themeNameHud.textContent = theme.name;
      }

      document.querySelectorAll('.theme-pill').forEach((el, idx) => {
        el.classList.toggle('active', idx === this.currentThemeIndex);
      });

      if (persist) {
        this.settings.themeIndex = this.currentThemeIndex;
        saveJson(STORAGE_KEY_SETTINGS, this.settings);
      }
    }

    _buildThemePills() {
      const container = this.dom.themePillsContainer;
      container.innerHTML = '';
      THEMES.forEach((t, idx) => {
        const btn = document.createElement('button');
        btn.className = `theme-pill ${idx === this.currentThemeIndex ? 'active' : ''}`;
        const swatchStyle = t.isNoir
          ? 'background:linear-gradient(90deg,#111 50%,#fff 50%); border:1px solid rgba(255,255,255,0.65);'
          : `background:${t.accent}; box-shadow:0 0 8px ${t.accent};`;
        btn.innerHTML = `<span class="swatch" style="${swatchStyle}"></span>${t.name}`;
        btn.addEventListener('click', () => {
          this.setTheme(idx, true);
          this.audio.playUiClick(true);
          this.webgl.triggerShockwave(0.5, 0.5, 0.85, t.accent);
        });
        container.appendChild(btn);
      });
    }

    _applySettingsToSystems() {
      const s = this.settings;
      this.webgl.setParticleCount(s.particleCount);
      this.webgl.setQuality(s.qualityScale);
      this.webgl.setFxScale(s.fxScale);
      this.renderer.fxScale = s.fxScale;
      this.renderer.enableShake = s.enableShake;
      this.renderer.fluidMotion = s.fluidMotion;
      this.renderer.showGhost = s.showGhost;
      this.audio.setVolumes(s.musicVol, s.sfxVol);
      this.setTheme(this.currentThemeIndex, false);

      this.dom.particleSelect.value = String(s.particleCount);
      this.dom.qualitySelect.value = String(s.qualityScale);
      this.dom.dasSlider.value = String(s.dasMs);
      this.dom.dasOut.textContent = `${s.dasMs} ms`;
      this.dom.arrSlider.value = String(s.arrMs);
      this.dom.arrOut.textContent = s.arrMs === 0 ? 'Anlık' : `${s.arrMs} ms`;
      this.dom.sdfSlider.value = String(s.sdfRate);
      this.dom.sdfOut.textContent = `${s.sdfRate}×`;
      this.dom.musicSlider.value = String(Math.round(s.musicVol * 100));
      this.dom.musicOut.textContent = `${Math.round(s.musicVol * 100)}%`;
      this.dom.sfxSlider.value = String(Math.round(s.sfxVol * 100));
      this.dom.sfxOut.textContent = `${Math.round(s.sfxVol * 100)}%`;
      this.dom.fxSlider.value = String(Math.round(s.fxScale * 100));
      this.dom.fxOut.textContent = `${Math.round(s.fxScale * 100)}%`;
      this.dom.shakeToggle.checked = s.enableShake;
      this.dom.fluidToggle.checked = s.fluidMotion;
      this.dom.ghostToggle.checked = s.showGhost;
      this.dom.statsToggle.checked = s.showStats;
      this.dom.perfBadge.style.display = s.showStats ? 'flex' : 'none';
    }

    _switchSettingsTab(tabId) {
      document.querySelectorAll('.sheet-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabId);
      });
      document.querySelectorAll('.tab-pane').forEach(pane => {
        pane.classList.toggle('active', pane.dataset.pane === tabId);
      });
      if (this.listeningBind) {
        this.listeningBind = null;
        this._renderKeybindList();
      }
    }

    _bindUI() {
      // Minimal Segmented Mode Bar
      document.querySelectorAll('.mode-tab').forEach(tab => {
        tab.addEventListener('click', () => {
          this.audio.playUiClick(false);
          document.querySelectorAll('.mode-tab').forEach(t => t.classList.remove('selected'));
          tab.classList.add('selected');
          this.selectedMode = tab.dataset.mode;
          if (this.dom.modeDescText) {
            this.dom.modeDescText.textContent = tab.dataset.desc || '';
          }
          // Live-preview pure monochrome cosmos when selecting Siyah Beyaz mode;
          // otherwise restore user's chosen theme (which itself can also be Siyah Beyaz!).
          if (this.selectedMode === 'noir') {
            this.setNoirMode(true);
          } else {
            this.setTheme(this.settings.themeIndex || 0, false);
          }
          this.webgl.triggerShockwave(0.5, 0.5, 0.72, this.currentTheme().accent);
        });
      });

      document.getElementById('btn-start-game').addEventListener('click', () => {
        this.audio.playUiClick(true);
        this.startGame(this.selectedMode);
      });

      document.getElementById('btn-open-keys').addEventListener('click', () => {
        this.audio.playUiClick(false);
        this._switchSettingsTab('controls');
        this.togglePause();
      });

      // Settings Tabs
      document.querySelectorAll('.sheet-tab').forEach(btn => {
        btn.addEventListener('click', () => {
          this.audio.playUiClick(false);
          this._switchSettingsTab(btn.dataset.tab);
        });
      });

      // Keybind Presets
      document.getElementById('btn-preset-default').addEventListener('click', () => {
        this._applyKeybindPreset(PRESET_DEFAULT);
      });
      document.getElementById('btn-preset-wasd').addEventListener('click', () => {
        this._applyKeybindPreset(PRESET_WASD);
      });

      document.getElementById('btn-pause').addEventListener('click', () => {
        this.audio.playUiClick(false);
        this.togglePause();
      });
      document.getElementById('btn-close-sheet').addEventListener('click', () => {
        this.audio.playUiClick(false);
        this.togglePause();
      });
      document.getElementById('btn-resume').addEventListener('click', () => {
        this.audio.playUiClick(true);
        this.togglePause();
      });
      document.getElementById('btn-restart-pause').addEventListener('click', () => {
        this.audio.playUiClick(true);
        this.startGame(this.core.mode);
      });
      document.getElementById('btn-menu-pause').addEventListener('click', () => {
        this.audio.playUiClick(false);
        this.returnToTitle();
      });

      document.getElementById('btn-retry').addEventListener('click', () => {
        this.audio.playUiClick(true);
        this.startGame(this.core.mode);
      });
      document.getElementById('btn-menu-go').addEventListener('click', () => {
        this.audio.playUiClick(false);
        this.returnToTitle();
      });

      this.dom.zoneBtn.addEventListener('click', () => {
        if (this.screen === 'playing') this.core.activateZone();
      });

      document.getElementById('btn-theme-cycle').addEventListener('click', () => {
        this.setTheme(this.currentThemeIndex + 1, true);
        this.audio.playUiClick(true);
        this.webgl.triggerShockwave(0.5, 0.5, 0.85, this.currentTheme().accent);
      });

      this.dom.muteBtn.addEventListener('click', () => {
        const nextMuted = !this.audio.muted;
        this.audio.setMuted(nextMuted);
        this.dom.muteBtn.textContent = nextMuted ? '🔇' : '🔊';
        if (!nextMuted) this.audio.playUiClick(true);
      });

      // Sliders & toggles
      this.dom.particleSelect.addEventListener('change', e => {
        this.settings.particleCount = parseInt(e.target.value, 10);
        this.webgl.setParticleCount(this.settings.particleCount);
        saveJson(STORAGE_KEY_SETTINGS, this.settings);
      });

      this.dom.qualitySelect.addEventListener('change', e => {
        this.settings.qualityScale = parseFloat(e.target.value);
        this.webgl.setQuality(this.settings.qualityScale);
        saveJson(STORAGE_KEY_SETTINGS, this.settings);
      });

      this.dom.dasSlider.addEventListener('input', e => {
        this.settings.dasMs = parseInt(e.target.value, 10);
        this.dom.dasOut.textContent = `${this.settings.dasMs} ms`;
        saveJson(STORAGE_KEY_SETTINGS, this.settings);
      });

      this.dom.arrSlider.addEventListener('input', e => {
        this.settings.arrMs = parseInt(e.target.value, 10);
        this.dom.arrOut.textContent = this.settings.arrMs === 0 ? 'Anlık' : `${this.settings.arrMs} ms`;
        saveJson(STORAGE_KEY_SETTINGS, this.settings);
      });

      this.dom.sdfSlider.addEventListener('input', e => {
        this.settings.sdfRate = parseInt(e.target.value, 10);
        this.dom.sdfOut.textContent = `${this.settings.sdfRate}×`;
        saveJson(STORAGE_KEY_SETTINGS, this.settings);
      });

      this.dom.musicSlider.addEventListener('input', e => {
        const v = parseInt(e.target.value, 10);
        this.settings.musicVol = v / 100;
        this.dom.musicOut.textContent = `${v}%`;
        this.audio.setVolumes(this.settings.musicVol, this.settings.sfxVol);
        saveJson(STORAGE_KEY_SETTINGS, this.settings);
      });

      this.dom.sfxSlider.addEventListener('input', e => {
        const v = parseInt(e.target.value, 10);
        this.settings.sfxVol = v / 100;
        this.dom.sfxOut.textContent = `${v}%`;
        this.audio.setVolumes(this.settings.musicVol, this.settings.sfxVol);
        saveJson(STORAGE_KEY_SETTINGS, this.settings);
      });

      this.dom.fxSlider.addEventListener('input', e => {
        const v = parseInt(e.target.value, 10);
        this.settings.fxScale = v / 100;
        this.dom.fxOut.textContent = `${v}%`;
        this.webgl.setFxScale(this.settings.fxScale);
        this.renderer.fxScale = this.settings.fxScale;
        saveJson(STORAGE_KEY_SETTINGS, this.settings);
      });

      this.dom.shakeToggle.addEventListener('change', e => {
        this.settings.enableShake = e.target.checked;
        this.renderer.enableShake = e.target.checked;
        saveJson(STORAGE_KEY_SETTINGS, this.settings);
      });

      this.dom.fluidToggle.addEventListener('change', e => {
        this.settings.fluidMotion = e.target.checked;
        this.renderer.fluidMotion = e.target.checked;
        saveJson(STORAGE_KEY_SETTINGS, this.settings);
      });

      this.dom.ghostToggle.addEventListener('change', e => {
        this.settings.showGhost = e.target.checked;
        this.renderer.showGhost = e.target.checked;
        saveJson(STORAGE_KEY_SETTINGS, this.settings);
      });

      this.dom.statsToggle.addEventListener('change', e => {
        this.settings.showStats = e.target.checked;
        this.dom.perfBadge.style.display = e.target.checked ? 'flex' : 'none';
        saveJson(STORAGE_KEY_SETTINGS, this.settings);
      });
    }

    _bindKeyboard() {
      global.addEventListener('keydown', e => {
        const code = e.code;

        // 1) Interactive Keybind Capture Mode!
        if (this.listeningBind) {
          e.preventDefault();
          e.stopPropagation();
          if (code === 'Escape') {
            this.listeningBind = null;
            this._renderKeybindList();
            return;
          }
          if (code === 'Backspace' || code === 'Delete') {
            this._assignKeybind(this.listeningBind.actionId, this.listeningBind.slotIndex, '');
            return;
          }
          this._assignKeybind(this.listeningBind.actionId, this.listeningBind.slotIndex, code);
          return;
        }

        // Prevent arrow/space page scroll
        if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Space'].includes(code)) {
          e.preventDefault();
        }

        const action = this.codeToAction.get(code);

        // Global non-rebindable essentials: Esc/P pause, M mute
        if (code === 'KeyM' && action !== 'moveLeft' && action !== 'moveRight' && !e.repeat) {
          this.dom.muteBtn.click();
          return;
        }
        if ((code === 'Escape' || (code === 'KeyP' && !action)) && !e.repeat) {
          if (this.screen === 'playing' || this.screen === 'paused') {
            this.togglePause();
          }
          return;
        }

        if (action === 'cycleTheme' && !e.repeat) {
          this.setTheme(this.currentThemeIndex + 1, true);
          this.audio.playUiClick(true);
          this.webgl.triggerShockwave(0.5, 0.5, 0.85, this.currentTheme().accent);
          return;
        }

        if (this.screen === 'title' && (code === 'Enter' || code === 'Space') && !e.repeat) {
          this.startGame(this.selectedMode);
          return;
        }
        if (this.screen === 'gameover' && (code === 'Enter' || action === 'restart') && !e.repeat) {
          this.startGame(this.core.mode);
          return;
        }

        if (this.screen !== 'playing' || !action) return;

        if (action === 'restart' && !e.repeat) {
          this.startGame(this.core.mode);
          return;
        }

        if (action === 'moveLeft' && !e.repeat) {
          this.keys.left = true;
          this.horizDir = -1;
          this.dasTimer = 0;
          this.arrTimer = 0;
          this.core.move(-1);
        } else if (action === 'moveRight' && !e.repeat) {
          this.keys.right = true;
          this.horizDir = 1;
          this.dasTimer = 0;
          this.arrTimer = 0;
          this.core.move(1);
        } else if (action === 'softDrop') {
          if (!this.keys.down) {
            this.keys.down = true;
            this.softDropAccum = 0;
            this.core.softDropStep();
          }
        } else if (action === 'hardDrop' && !e.repeat) {
          this.core.hardDrop();
        } else if (action === 'rotateCW' && !e.repeat) {
          this.core.rotate(1);
        } else if (action === 'rotateCCW' && !e.repeat) {
          this.core.rotate(-1);
        } else if (action === 'rotate180' && !e.repeat) {
          this.core.rotate(2);
        } else if (action === 'hold' && !e.repeat) {
          this.core.hold();
        } else if (action === 'zone' && !e.repeat) {
          this.core.activateZone();
        }
      });

      global.addEventListener('keyup', e => {
        const action = this.codeToAction.get(e.code);
        if (action === 'moveLeft') {
          this.keys.left = false;
          this.horizDir = this.keys.right ? 1 : 0;
          this.dasTimer = 0;
          this.arrTimer = 0;
        } else if (action === 'moveRight') {
          this.keys.right = false;
          this.horizDir = this.keys.left ? -1 : 0;
          this.dasTimer = 0;
          this.arrTimer = 0;
        } else if (action === 'softDrop') {
          this.keys.down = false;
          this.softDropAccum = 0;
        }
      });

      global.addEventListener('blur', () => {
        this.keys.left = this.keys.right = this.keys.down = false;
        this.horizDir = 0;
        if (this.screen === 'playing') {
          this.togglePause();
        }
      });
    }

    _pollGamepad() {
      if (!navigator.getGamepads) return;
      const pads = navigator.getGamepads();
      const pad = pads && pads[0];
      if (!pad) return;

      const pressed = idx => Boolean(pad.buttons[idx] && pad.buttons[idx].pressed);
      const justPressed = idx => pressed(idx) && !this.prevPadButtons[idx];

      if (this.screen === 'playing') {
        const axisX = pad.axes[0] || 0;
        const leftHeld = pressed(14) || axisX < -0.5;
        const rightHeld = pressed(15) || axisX > 0.5;
        const newDir = leftHeld ? -1 : (rightHeld ? 1 : 0);

        if (newDir !== this.padHorizDir) {
          this.padHorizDir = newDir;
          this.horizDir = newDir;
          this.dasTimer = 0;
          this.arrTimer = 0;
          if (newDir !== 0) this.core.move(newDir);
        }

        this.keys.down = pressed(13) || (pad.axes[1] || 0) > 0.55;
        if (justPressed(12)) this.core.hardDrop();
        if (justPressed(1)) this.core.rotate(1);
        if (justPressed(0)) this.core.rotate(-1);
        if (justPressed(2)) this.core.rotate(2);
        if (justPressed(4) || justPressed(5)) this.core.hold();
        if (justPressed(6) || justPressed(7) || justPressed(3)) this.core.activateZone();
        if (justPressed(9)) this.togglePause();
      } else if (this.screen === 'paused' && justPressed(9)) {
        this.togglePause();
      }

      this.prevPadButtons = pad.buttons.map(b => Boolean(b && b.pressed));
    }

    _updateContinuousInput(dt) {
      if (this.screen !== 'playing') return;

      if (this.horizDir !== 0) {
        this.dasTimer += dt * 1000;
        if (this.dasTimer >= this.settings.dasMs) {
          if (this.settings.arrMs <= 0) {
            while (this.core.move(this.horizDir)) {}
          } else {
            this.arrTimer += dt * 1000;
            while (this.arrTimer >= this.settings.arrMs) {
              this.arrTimer -= this.settings.arrMs;
              if (!this.core.move(this.horizDir)) break;
            }
          }
        }
      }

      if (this.keys.down) {
        this.softDropAccum += this.settings.sdfRate * dt;
        while (this.softDropAccum >= 1) {
          this.softDropAccum -= 1;
          if (!this.core.softDropStep()) {
            this.softDropAccum = 0;
            break;
          }
        }
      }
    }

    startGame(mode = 'journey') {
      this.audio.init();
      this.audio.startMusic();
      this.audio.setPaused(false);
      this.audio.setZoneState(false);
      this.audio.setLevel(1);

      if (mode === 'noir') {
        this.setNoirMode(true);
      } else if (mode === 'journey') {
        this.setTheme(0, false);
      } else {
        // Respect whatever theme the user selected (including Siyah Beyaz!)
        this.setTheme(this.currentThemeIndex, false);
      }

      this.core.reset(mode);
      this.renderer.snapActiveVisual(this.core.active);
      this.webgl.setZone(false);
      this.webgl.triggerShockwave(0.5, 0.5, 1.15, this.currentTheme().accent);

      this.screen = 'playing';
      document.body.classList.add('in-game');
      this.dom.titleOverlay.classList.remove('active');
      this.dom.pauseOverlay.classList.remove('active');
      this.dom.gameoverOverlay.classList.remove('active');
      this.dom.hud.classList.add('active');
      this.dom.zoneBanner.classList.remove('visible');

      const modeLabels = {
        journey: 'YOLCULUK',
        noir: 'SİYAH BEYAZ',
        sprint: '40 SATIR',
        master: 'USTA 20G',
        marathon: 'MARATON',
        purify: 'ARINMA',
        mystery: 'GİZEM',
        countdown: 'GERİ SAYIM',
        overdrive: 'HİPER AKIŞ',
        ultra: 'ULTRA 2 DK',
        zen: 'ZEN'
      };
      this.dom.modeBadge.textContent = modeLabels[mode] || 'OYUN';

      // Configure mode-specific HUD boxes cleanly
      const showTimer = mode === 'ultra' || mode === 'purify' || mode === 'sprint';
      this.dom.timerBox.style.display = showTimer ? 'flex' : 'none';
      this.dom.timerLabel.textContent = mode === 'sprint' ? 'KRONOMETRE' : 'KALAN SÜRE';

      const showSpecial = ['sprint', 'purify', 'mystery', 'countdown', 'overdrive'].includes(mode);
      this.dom.specialBox.style.display = showSpecial ? 'flex' : 'none';
      if (mode === 'sprint') this.dom.specialLabel.textContent = 'KALAN SATIR';
      else if (mode === 'purify') this.dom.specialLabel.textContent = 'KARANLIK BLOK';
      else if (mode === 'mystery') this.dom.specialLabel.textContent = 'AKTİF GİZEM';
      else if (mode === 'countdown') this.dom.specialLabel.textContent = 'I-BLOK SAYACI';
      else if (mode === 'overdrive') this.dom.specialLabel.textContent = 'AKIŞ ÇARPANI';

      this.dom.bestLabel.textContent = mode === 'sprint' ? 'EN İYİ SÜRE' : 'REKOR';

      this.hudCache.score = -1;
      this.hudCache.best = '';
      this.hudCache.level = -1;
      this.hudCache.lines = -1;
      this.hudCache.zonePct = -1;
      this.hudCache.zoneBtnText = '';
      this.hudCache.timerStr = '';
      this.hudCache.specialStr = '';

      this.renderer.resize();
      requestAnimationFrame(() => this.renderer.refreshRect());
    }

    togglePause() {
      this.listeningBind = null;
      this._renderKeybindList();

      if (this.screen === 'playing') {
        this.prevScreenBeforePause = 'playing';
        this.screen = 'paused';
        this.core.isPaused = true;
        this.audio.setPaused(true);
        document.body.classList.remove('in-game');
        this.dom.settingsHeading.textContent = 'Duraklatıldı';
        this.dom.pauseGameActions.style.display = 'grid';
        document.getElementById('btn-resume').textContent = 'DEVAM ET';
        this.dom.pauseOverlay.classList.add('active');
      } else if (this.screen === 'title') {
        this.prevScreenBeforePause = 'title';
        this.screen = 'paused';
        this.dom.settingsHeading.textContent = 'Ayarlar & Tuşlar';
        this.dom.pauseGameActions.style.display = 'none';
        document.getElementById('btn-resume').textContent = 'TAMAM';
        this.dom.titleOverlay.classList.remove('active');
        this.dom.pauseOverlay.classList.add('active');
      } else if (this.screen === 'paused') {
        this.dom.pauseOverlay.classList.remove('active');
        if (this.prevScreenBeforePause === 'title') {
          this.screen = 'title';
          this.dom.titleOverlay.classList.add('active');
        } else {
          this.screen = 'playing';
          this.core.isPaused = false;
          this.audio.setPaused(false);
          document.body.classList.add('in-game');
        }
      }
    }

    returnToTitle() {
      this.listeningBind = null;
      this.screen = 'title';
      this.core.isPaused = true;
      this.audio.setZoneState(false);
      this.audio.setPaused(true);
      this.webgl.setZone(false);
      document.body.classList.remove('in-game');
      this.dom.pauseOverlay.classList.remove('active');
      this.dom.gameoverOverlay.classList.remove('active');
      this.dom.hud.classList.remove('active');
      this.dom.titleOverlay.classList.add('active');
      this.dom.zoneBanner.classList.remove('visible');
    }

    _showGameOver(summary) {
      this.screen = 'gameover';
      const mode = this.core.mode;
      let isNewRecord = false;

      if (mode === 'sprint' && summary.reason === 'sprint_win') {
        const prevBestTime = this.highScores.sprint || 0;
        isNewRecord = prevBestTime === 0 || summary.elapsedTime < prevBestTime;
        if (isNewRecord) {
          this.highScores.sprint = summary.elapsedTime;
          saveJson(STORAGE_KEY_SCORES, this.highScores);
        }
        this.dom.goTitle.textContent = '40 SATIR TAMAMLANDI!';
        this.dom.goScore.textContent = formatStopwatch(summary.elapsedTime);
        this.dom.goBest.textContent = formatStopwatch(this.highScores.sprint || summary.elapsedTime);
      } else {
        const prevBest = this.highScores[mode] || 0;
        isNewRecord = mode !== 'sprint' && summary.score > prevBest && summary.score > 0;
        if (isNewRecord) {
          this.highScores[mode] = summary.score;
          saveJson(STORAGE_KEY_SCORES, this.highScores);
        }
        this.dom.goTitle.textContent = summary.reason === 'timeup' ? 'SÜRE DOLDU' : 'OYUN BİTTİ';
        this.dom.goScore.textContent = formatNumber(summary.score);
        this.dom.goBest.textContent = mode === 'sprint'
          ? (this.highScores.sprint ? formatStopwatch(this.highScores.sprint) : '—')
          : formatNumber(Math.max(prevBest, summary.score));
      }

      this.dom.goLines.textContent = String(summary.lines);
      this.dom.goLevel.textContent = String(summary.level);
      this.dom.goCombo.textContent = `×${summary.maxCombo}`;
      this.dom.goNewRecord.style.display = isNewRecord ? 'inline-block' : 'none';

      this.dom.gameoverOverlay.classList.add('active');
    }

    _spawnCallout(title, subtitle, style = 'normal') {
      const el = document.createElement('div');
      el.className = `callout callout-${style}`;
      el.innerHTML = `<div class="callout-title">${title}</div>` +
        (subtitle ? `<div class="callout-sub">${subtitle}</div>` : '');
      this.dom.calloutContainer.appendChild(el);
      setTimeout(() => el.remove(), 1420);
    }

    _updateHUD() {
      const c = this.hudCache;
      const mode = this.core.mode;

      if (c.score !== this.core.score) {
        c.score = this.core.score;
        this.dom.scoreVal.textContent = formatNumber(c.score);
      }
      if (c.level !== this.core.level) {
        c.level = this.core.level;
        this.dom.levelVal.textContent = String(c.level);
      }
      if (c.lines !== this.core.lines) {
        c.lines = this.core.lines;
        this.dom.linesVal.textContent = String(c.lines);
      }

      const bestStr = mode === 'sprint'
        ? (this.highScores.sprint ? formatStopwatch(this.highScores.sprint) : '—')
        : formatNumber(Math.max(this.highScores[mode] || 0, this.core.score));
      if (c.best !== bestStr) {
        c.best = bestStr;
        this.dom.bestVal.textContent = bestStr;
      }

      // Timer readouts
      if (mode === 'ultra' || mode === 'purify') {
        const ts = formatTime(this.core.timeRemaining);
        if (c.timerStr !== ts) {
          c.timerStr = ts;
          this.dom.timerVal.textContent = ts;
          this.dom.timerVal.classList.toggle('urgent', this.core.timeRemaining <= 15);
        }
      } else if (mode === 'sprint') {
        const ts = formatStopwatch(this.core.elapsedTime);
        if (c.timerStr !== ts) {
          c.timerStr = ts;
          this.dom.timerVal.textContent = ts;
          this.dom.timerVal.classList.remove('urgent');
        }
      }

      // Special mode status readouts
      let spStr = '';
      if (mode === 'sprint') {
        spStr = String(Math.max(0, this.core.sprintTarget - this.core.lines));
      } else if (mode === 'purify') {
        spStr = `${this.core.darkBlocksLeft} (D${this.core.purifyWave})`;
      } else if (mode === 'mystery') {
        spStr = this.core.mysteryEffect
          ? `${this.core.mysteryEffect.title.replace('!', '')} ${Math.ceil(this.core.mysteryEffect.remaining)}s`
          : `Sonraki: ${6 - this.core.mysteryPieceCounter}`;
      } else if (mode === 'countdown') {
        spStr = `${this.core.countdownTimer.toFixed(1)}s`;
      } else if (mode === 'overdrive') {
        spStr = `×${this.core.overdriveMult.toFixed(1)}`;
      }
      if (spStr && c.specialStr !== spStr) {
        c.specialStr = spStr;
        this.dom.specialVal.textContent = spStr;
      }

      const pct = Math.round(this.core.zoneCharge);
      if (c.zonePct !== pct) {
        c.zonePct = pct;
        this.dom.zoneFill.style.height = `${pct}%`;
        this.dom.zonePercent.textContent = `${pct}%`;
      }

      const ready = pct >= 25 && !this.core.inZone;
      if (c.zoneReady !== ready) {
        c.zoneReady = ready;
        this.dom.zoneBtn.classList.toggle('ready', ready);
      }
      if (c.zoneActive !== this.core.inZone) {
        c.zoneActive = this.core.inZone;
        this.dom.zoneBtn.classList.toggle('active-zone', this.core.inZone);
      }

      const btnTxt = this.core.inZone
        ? `${this.core.zoneTimer.toFixed(1)}s`
        : (ready ? 'HAZIR!' : 'ŞARJ');
      if (c.zoneBtnText !== btnTxt) {
        c.zoneBtnText = btnTxt;
        this.dom.zoneBtn.textContent = btnTxt;
      }

      if (this.core.inZone && c.zoneLines !== this.core.zoneLinesCleared) {
        c.zoneLines = this.core.zoneLinesCleared;
        this.dom.zoneLineCount.textContent = `${c.zoneLines} SATIR`;
      }
    }

    _loop(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;

      this._pollGamepad();
      this._updateContinuousInput(dt);

      if (this.screen === 'playing') {
        this.core.update(dt);
        this._updateHUD();
      }

      const stackRatio = this.core.getStackHeightRatio();
      const dynamicIntensity = this.screen === 'playing'
        ? Math.min(1.0, 0.22 + (this.core.level - 1) * 0.065 + stackRatio * 0.35 + Math.max(0, this.core.combo) * 0.06)
        : 0.28;
      this.audio.setIntensity(dynamicIntensity);

      const beatPulse = this.audio.getBeatPulse();

      this.webgl.updateAndRender(dt, beatPulse, dynamicIntensity);
      this.renderer.update(dt, this.core);
      if (this.screen !== 'title') {
        this.renderer.render(this.core, beatPulse, now);
      }

      this.fpsFrames++;
      if (now - this.fpsLastCheck >= 350) {
        this.currentFps = Math.round((this.fpsFrames * 1000) / (now - this.fpsLastCheck));
        this.fpsFrames = 0;
        this.fpsLastCheck = now;
        if (this.settings.showStats) {
          const totalFx = this.webgl.getTotalRenderedEffects();
          const bpm = Math.round(this.audio.getCurrentBpm());
          this.dom.perfBadge.innerHTML =
            `<span class="perf-dot"></span>${formatNumber(totalFx)} GPU • ${bpm} BPM • ${this.currentFps} FPS`;
        }
      }

      requestAnimationFrame(t => this._loop(t));
    }
  }

  global.addEventListener('DOMContentLoaded', () => {
    global.TETRIS_APP = new TetrisApp();
  });
})(window);
