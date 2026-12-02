/**
 * TETRIS LUMINA — Modern Guideline Tetris Engine (11 Game Modes)
 * Modes:
 *  - journey:   Auto-evolving themes & music every 10 lines
 *  - noir:      1989 Monochrome Cinema mode (high-contrast B&W)
 *  - sprint:    40-Line Speedrun (best time challenge)
 *  - master:    Instant 20G gravity + tightening lock delay
 *  - purify:    3-Min corruption cleansing waves ('DARK' blocks)
 *  - mystery:   Surprise lucky & tricky effects every 6 pieces
 *  - countdown: Periodic vertical Countdown I-Pieces dropping into target column
 *  - overdrive: Rapid-play rhythmic multiplier (1x -> 5x)
 *  - ultra:     2-Minute high-score blitz
 *  - marathon:  Classic endless high-score chase
 *  - zen:       No game over, pure meditative flow
 */
(function (global) {
  'use strict';

  const COLS = 10;
  const VISIBLE_ROWS = 20;
  const HIDDEN_ROWS = 4;
  const TOTAL_ROWS = VISIBLE_ROWS + HIDDEN_ROWS;

  const SHAPES = {
    I: [
      [[0, 1], [1, 1], [2, 1], [3, 1]],
      [[2, 0], [2, 1], [2, 2], [2, 3]],
      [[0, 2], [1, 2], [2, 2], [3, 2]],
      [[1, 0], [1, 1], [1, 2], [1, 3]]
    ],
    O: [
      [[1, 0], [2, 0], [1, 1], [2, 1]],
      [[1, 0], [2, 0], [1, 1], [2, 1]],
      [[1, 0], [2, 0], [1, 1], [2, 1]],
      [[1, 0], [2, 0], [1, 1], [2, 1]]
    ],
    T: [
      [[1, 0], [0, 1], [1, 1], [2, 1]],
      [[1, 0], [1, 1], [2, 1], [1, 2]],
      [[0, 1], [1, 1], [2, 1], [1, 2]],
      [[1, 0], [0, 1], [1, 1], [1, 2]]
    ],
    S: [
      [[1, 0], [2, 0], [0, 1], [1, 1]],
      [[1, 0], [1, 1], [2, 1], [2, 2]],
      [[1, 1], [2, 1], [0, 2], [1, 2]],
      [[0, 0], [0, 1], [1, 1], [1, 2]]
    ],
    Z: [
      [[0, 0], [1, 0], [1, 1], [2, 1]],
      [[2, 0], [1, 1], [2, 1], [1, 2]],
      [[0, 1], [1, 1], [1, 2], [2, 2]],
      [[1, 0], [0, 1], [1, 1], [0, 2]]
    ],
    J: [
      [[0, 0], [0, 1], [1, 1], [2, 1]],
      [[1, 0], [2, 0], [1, 1], [1, 2]],
      [[0, 1], [1, 1], [2, 1], [2, 2]],
      [[1, 0], [1, 1], [0, 2], [1, 2]]
    ],
    L: [
      [[2, 0], [0, 1], [1, 1], [2, 1]],
      [[1, 0], [1, 1], [1, 2], [2, 2]],
      [[0, 1], [1, 1], [2, 1], [0, 2]],
      [[0, 0], [1, 0], [1, 1], [1, 2]]
    ]
  };

  const KICKS_JLSTZ = {
    '0>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    '1>0': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    '1>2': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    '2>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    '2>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
    '3>2': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    '3>0': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    '0>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]]
  };

  const KICKS_I = {
    '0>1': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
    '1>0': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
    '1>2': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
    '2>1': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
    '2>3': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
    '3>2': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
    '3>0': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
    '0>3': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]]
  };

  const KICKS_180 = [[0, 0], [0, -1], [1, 0], [-1, 0], [0, 1], [1, -1], [-1, -1]];
  const PIECE_TYPES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

  const MYSTERY_EVENTS = [
    { id: 'DOUBLE_SCORE', title: '2× ALTIN SKOR!', sub: '12 SANİYE ÇİFT PUAN', duration: 12, style: 'gold' },
    { id: 'SPEED_SURGE',  title: 'HIZ DALGASI!',   sub: 'YERÇEKİMİ HIZLANDI',  duration: 9,  style: 'epic' },
    { id: 'NO_GHOST',     title: 'KÖR UÇUŞ!',      sub: 'HAYALET PARÇA GİZLENDİ', duration: 10, style: 'tspin' },
    { id: 'MIRROR',       title: 'AYNA DÜNYA!',    sub: 'TAHTA TERS ÇEVRİLDİ', duration: 10, style: 'tspin' },
    { id: 'ZONE_GIFT',    title: 'ZONE HEDİYESİ!', sub: '+45% ANLIK ENERJİ',   duration: 0,  style: 'gold' },
    { id: 'LASER_PURGE',  title: 'ALT LAZER!',     sub: 'EN ALT 2 SATIR TEMİZLENDİ', duration: 0, style: 'epic' }
  ];

  function getZoneClearTitle(n) {
    if (n >= 18) return `KIRILMA NOKTASI! (${n})`;
    if (n >= 16) return `ULTIMATRIS! (${n})`;
    if (n >= 14) return `QUATTUORDECATRIS (${n})`;
    if (n >= 12) return `DODECATRIS! (${n})`;
    if (n >= 10) return `DECAGRIS! (${n})`;
    if (n >= 8)  return `OCTRIS! (${n})`;
    if (n === 7) return `HEPTATRIS (7)`;
    if (n === 6) return `HEXATRIS (6)`;
    if (n === 5) return `PENTRIS (5)`;
    if (n === 4) return `TETRIS! (4)`;
    if (n === 3) return `TRIPLE (3)`;
    if (n === 2) return `DOUBLE (2)`;
    if (n === 1) return `SINGLE (1)`;
    return 'ZONE TAMAMLANDI';
  }

  class TetrisCore {
    constructor(callbacks = {}) {
      this.cb = callbacks;
      this.mode = 'journey';
      this.reset('journey');
    }

    reset(mode = this.mode) {
      this.mode = mode;
      this.grid = Array.from({ length: TOTAL_ROWS }, () => new Array(COLS).fill(null));

      this.bag = [];
      this.queue = [];
      this._refillQueue();

      this.active = null;
      this.holdType = null;
      this.canHold = true;

      // Score & Progression
      this.score = 0;
      this.lines = 0;
      this.level = 1;
      this.combo = -1;
      this.maxCombo = 0;
      this.backToBack = false;
      this.piecesPlaced = 0;
      this.elapsedTime = 0;

      // Mode timers
      this.timeRemaining = mode === 'ultra' ? 120 : (mode === 'purify' ? 180 : 0);
      this.sprintTarget = 40;

      // Purify state
      this.purifyWave = 1;
      this.darkBlocksLeft = 0;

      // Mystery state
      this.mysteryEffect = null;      // { id, title, sub, remaining, duration }
      this.mysteryPieceCounter = 0;

      // Countdown state
      this.countdownCol = Math.floor(Math.random() * COLS);
      this.countdownInterval = 7.5;
      this.countdownTimer = this.countdownInterval;

      // Overdrive state (original rhythmic speed multiplier!)
      this.overdriveMult = 1.0;       // 1.0 .. 5.0
      this.overdriveEnergy = 0;       // 0 .. 100

      // Timing
      this.gravityAccum = 0;
      this.lockTimer = 0;
      this.lockDelay = 0.5;
      this.lockResets = 0;
      this.maxLockResets = 15;
      this.lowestY = -99;
      this.isGrounded = false;

      this.lastActionWasRotate = false;
      this.lastKickIndex = 0;

      // ZONE mechanic
      this.zoneCharge = 0;
      this.inZone = false;
      this.zoneTimer = 0;
      this.zoneDuration = 0;
      this.zoneLinesCleared = 0;

      // State flags
      this.isGameOver = false;
      this.isPaused = false;
      this.hitstopTimer = 0;

      if (mode === 'purify') {
        this._spawnPurifyWave(1);
      }

      this._spawnNextPiece();
    }

    // ==================== SPECIAL MODE HELPERS ====================

    _spawnPurifyWave(wave) {
      this.purifyWave = wave;
      const numRows = Math.min(8, 3 + wave);
      const now = performance.now();
      for (let r = TOTAL_ROWS - numRows; r < TOTAL_ROWS; r++) {
        // Guarantee at least 2 open holes per row so it's always fair & solvable
        const holes = new Set();
        while (holes.size < 2) holes.add(Math.floor(Math.random() * COLS));
        for (let c = 0; c < COLS; c++) {
          if (holes.has(c)) continue;
          if (!this.grid[r][c] && Math.random() < 0.62) {
            this.grid[r][c] = { type: 'DARK', lockTime: now };
          }
        }
      }
      this.darkBlocksLeft = this.countDarkBlocks();
    }

    countDarkBlocks() {
      let count = 0;
      for (let r = 0; r < TOTAL_ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (this.grid[r][c] && this.grid[r][c].type === 'DARK') count++;
        }
      }
      return count;
    }

    _triggerMysteryEvent() {
      const ev = MYSTERY_EVENTS[Math.floor(Math.random() * MYSTERY_EVENTS.length)];
      if (ev.id === 'ZONE_GIFT') {
        this.zoneCharge = Math.min(100, this.zoneCharge + 45);
      } else if (ev.id === 'LASER_PURGE') {
        const cleared = [TOTAL_ROWS - 2, TOTAL_ROWS - 1];
        this.grid.splice(TOTAL_ROWS - 2, 2);
        this.grid.unshift(new Array(COLS).fill(null), new Array(COLS).fill(null));
        this.score += 600 * this.level;
        if (this.cb.onMysteryPurge) this.cb.onMysteryPurge(cleared);
      } else {
        this.mysteryEffect = {
          id: ev.id,
          title: ev.title,
          sub: ev.sub,
          remaining: ev.duration,
          duration: ev.duration
        };
      }
      if (this.cb.onMysteryEvent) {
        this.cb.onMysteryEvent(ev);
      }
    }

    _dropCountdownIPiece() {
      const col = this.countdownCol;
      // Find lowest contiguous 4-tall landing spot in `col`
      let landTop = TOTAL_ROWS - 4;
      for (let r = HIDDEN_ROWS; r < TOTAL_ROWS; r++) {
        if (this.grid[r][col] !== null) {
          landTop = r - 4;
          break;
        }
      }

      const now = performance.now();
      const placedCells = [];
      for (let k = 0; k < 4; k++) {
        const rr = landTop + k;
        if (rr >= 0 && rr < TOTAL_ROWS) {
          this.grid[rr][col] = { type: 'I', lockTime: now };
          placedCells.push([col, rr]);
        }
      }

      if (this.cb.onCountdownDrop) {
        this.cb.onCountdownDrop({ col, cells: placedCells });
      }

      // Check if the Countdown I-Piece completed any lines!
      this._resolveCompletedLines('none');

      // Pick next target column (prefer a different column)
      let nextCol = Math.floor(Math.random() * COLS);
      if (nextCol === col) nextCol = (col + 3) % COLS;
      this.countdownCol = nextCol;
      this.countdownInterval = Math.max(4.5, 7.6 - (this.level - 1) * 0.25);
      this.countdownTimer = this.countdownInterval;
    }

    // ==================== CORE BAG & SPAWN ====================

    _refillQueue() {
      while (this.queue.length < 7) {
        if (this.bag.length === 0) {
          const fresh = [...PIECE_TYPES];
          for (let i = fresh.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [fresh[i], fresh[j]] = [fresh[j], fresh[i]];
          }
          this.bag = fresh;
        }
        this.queue.push(this.bag.pop());
      }
    }

    _spawnNextPiece(forcedType = null) {
      this._refillQueue();
      const type = forcedType || this.queue.shift();
      this._refillQueue();

      const spawnX = 3;
      const spawnY = HIDDEN_ROWS - 2;
      const piece = { type, rot: 0, x: spawnX, y: spawnY };

      if (!this._isValid(piece.type, piece.rot, piece.x, piece.y)) {
        piece.y -= 1;
        if (!this._isValid(piece.type, piece.rot, piece.x, piece.y)) {
          if (this.inZone) {
            this.endZone();
            if (!this._isValid(piece.type, piece.rot, piece.x, piece.y)) {
              this._triggerTopOut();
              return;
            }
          } else if (this.mode === 'zen') {
            this._zenReliefClear();
          } else {
            this._triggerTopOut();
            return;
          }
        }
      }

      // In Master (20G) mode, snap piece immediately to the floor on spawn!
      if (this.mode === 'master' && !this.inZone) {
        while (this._isValid(piece.type, piece.rot, piece.x, piece.y + 1)) {
          piece.y++;
        }
      }

      this.active = piece;
      this.gravityAccum = 0;
      this.lockTimer = 0;
      this.lockDelay = this.mode === 'master'
        ? Math.max(0.26, 0.50 - (this.level - 1) * 0.018)
        : 0.50;
      this.lockResets = 0;
      this.lowestY = piece.y;
      this.isGrounded = !this._isValid(piece.type, piece.rot, piece.x, piece.y + 1);
      this.lastActionWasRotate = false;
      this.lastKickIndex = 0;
    }

    _zenReliefClear() {
      const clearedIndices = [];
      for (let r = TOTAL_ROWS - 8; r < TOTAL_ROWS; r++) clearedIndices.push(r);
      this.grid.splice(TOTAL_ROWS - 8, 8);
      for (let i = 0; i < 8; i++) this.grid.unshift(new Array(COLS).fill(null));
      if (this.cb.onZenRelief) this.cb.onZenRelief(clearedIndices);
    }

    _triggerTopOut() {
      this.isGameOver = true;
      this.active = null;
      if (this.cb.onGameOver) {
        this.cb.onGameOver({
          score: this.score,
          lines: this.lines,
          level: this.level,
          maxCombo: this.maxCombo,
          elapsedTime: this.elapsedTime,
          reason: 'topout'
        });
      }
    }

    getCells(type, rot, x, y) {
      const shape = SHAPES[type][rot];
      return [
        [x + shape[0][0], y + shape[0][1]],
        [x + shape[1][0], y + shape[1][1]],
        [x + shape[2][0], y + shape[2][1]],
        [x + shape[3][0], y + shape[3][1]]
      ];
    }

    getActiveCells() {
      if (!this.active) return [];
      return this.getCells(this.active.type, this.active.rot, this.active.x, this.active.y);
    }

    getGhostY() {
      if (!this.active) return 0;
      let gy = this.active.y;
      while (this._isValid(this.active.type, this.active.rot, this.active.x, gy + 1)) gy++;
      return gy;
    }

    getStackHeightRatio() {
      for (let r = HIDDEN_ROWS; r < TOTAL_ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (this.grid[r][c] && this.grid[r][c].type !== 'ZONE') {
            return 1 - (r - HIDDEN_ROWS) / VISIBLE_ROWS;
          }
        }
      }
      return 0;
    }

    _isValid(type, rot, x, y) {
      const cells = SHAPES[type][rot];
      for (let i = 0; i < 4; i++) {
        const cx = x + cells[i][0];
        const cy = y + cells[i][1];
        if (cx < 0 || cx >= COLS || cy >= TOTAL_ROWS) return false;
        if (cy >= 0 && this.grid[cy][cx] !== null) return false;
      }
      return true;
    }

    getGravitySpeed() {
      if (this.inZone) return 0;
      if (this.mode === 'master') return 400; // True 20G!
      const effLevel = this.mode === 'zen' ? Math.min(this.level, 4) : this.level;
      let secPerRow = Math.pow(0.8 - (effLevel - 1) * 0.007, effLevel - 1);
      if (this.mysteryEffect && this.mysteryEffect.id === 'SPEED_SURGE') {
        secPerRow *= 0.28;
      }
      if (this.mode === 'overdrive') {
        secPerRow /= (0.85 + this.overdriveMult * 0.28);
      }
      return 1 / Math.max(0.014, secPerRow);
    }

    update(dt) {
      if (this.isGameOver || this.isPaused) return;

      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
        return;
      }

      this.elapsedTime += dt;

      // Timed modes: Ultra (2m) & Purify (3m)
      if (this.mode === 'ultra' || this.mode === 'purify') {
        this.timeRemaining = Math.max(0, this.timeRemaining - dt);
        if (this.timeRemaining <= 0) {
          if (this.inZone) this.endZone();
          this.isGameOver = true;
          this.active = null;
          if (this.cb.onGameOver) {
            this.cb.onGameOver({
              score: this.score,
              lines: this.lines,
              level: this.level,
              maxCombo: this.maxCombo,
              elapsedTime: this.elapsedTime,
              reason: 'timeup'
            });
          }
          return;
        }
      }

      // Mystery active effect timer
      if (this.mysteryEffect) {
        this.mysteryEffect.remaining -= dt;
        if (this.mysteryEffect.remaining <= 0) {
          this.mysteryEffect = null;
        }
      }

      // Countdown I-piece drop timer
      if (this.mode === 'countdown' && !this.inZone) {
        this.countdownTimer -= dt;
        if (this.countdownTimer <= 0) {
          this._dropCountdownIPiece();
        }
      }

      // Overdrive multiplier natural cooldown
      if (this.mode === 'overdrive' && !this.inZone) {
        this.overdriveEnergy = Math.max(0, this.overdriveEnergy - dt * 14);
        this.overdriveMult = 1 + (this.overdriveEnergy / 100) * 4;
      }

      // Zone timer
      if (this.inZone) {
        this.zoneTimer -= dt;
        this.zoneCharge = Math.max(0, (this.zoneTimer / this.zoneDuration) * 100);
        if (this.zoneTimer <= 0) {
          this.endZone();
        }
      }

      if (!this.active) return;

      // Gravity
      const grav = this.getGravitySpeed();
      if (grav > 0) {
        this.gravityAccum += grav * dt;
        while (this.gravityAccum >= 1) {
          this.gravityAccum -= 1;
          if (this._isValid(this.active.type, this.active.rot, this.active.x, this.active.y + 1)) {
            this.active.y += 1;
            this.lastActionWasRotate = false;
            if (this.active.y > this.lowestY) {
              this.lowestY = this.active.y;
              this.lockResets = 0;
              this.lockTimer = 0;
            }
          } else {
            this.gravityAccum = 0;
            break;
          }
        }
      }

      // Lock Delay
      const grounded = !this._isValid(this.active.type, this.active.rot, this.active.x, this.active.y + 1);
      this.isGrounded = grounded;
      if (grounded) {
        const lockMult = this.inZone ? 0.45 : 1.0;
        this.lockTimer += dt * lockMult;
        if (this.lockTimer >= this.lockDelay) {
          this._lockPiece(false);
        }
      } else {
        this.lockTimer = 0;
      }
    }

    move(dx) {
      if (this.isGameOver || this.isPaused || !this.active) return false;
      // If Mystery MIRROR is active, keep controls intuitive or mirrored? Keep visual mirror exciting!
      if (this._isValid(this.active.type, this.active.rot, this.active.x + dx, this.active.y)) {
        this.active.x += dx;
        this.lastActionWasRotate = false;
        // In 20G Master mode, piece drops down into any gap immediately!
        if (this.mode === 'master' && !this.inZone) {
          while (this._isValid(this.active.type, this.active.rot, this.active.x, this.active.y + 1)) {
            this.active.y++;
          }
        }
        this._handleMoveReset();
        if (this.cb.onMove) this.cb.onMove(dx, this.active);
        return true;
      } else {
        if (this.cb.onWallBump) this.cb.onWallBump(dx);
        return false;
      }
    }

    softDropStep() {
      if (this.isGameOver || this.isPaused || !this.active) return false;
      if (this._isValid(this.active.type, this.active.rot, this.active.x, this.active.y + 1)) {
        this.active.y += 1;
        this.score += 1;
        this.gravityAccum = 0;
        this.lastActionWasRotate = false;
        if (this.active.y > this.lowestY) {
          this.lowestY = this.active.y;
          this.lockResets = 0;
          this.lockTimer = 0;
        }
        if (this.cb.onSoftDrop) this.cb.onSoftDrop(this.active);
        return true;
      }
      return false;
    }

    hardDrop() {
      if (this.isGameOver || this.isPaused || !this.active) return 0;
      const startY = this.active.y;
      const targetY = this.getGhostY();
      const dropDist = targetY - startY;
      this.active.y = targetY;
      this.score += dropDist * 2;
      if (dropDist > 0) this.lastActionWasRotate = false;

      const cells = this.getActiveCells();
      if (this.cb.onHardDrop) {
        this.cb.onHardDrop({
          type: this.active.type,
          startY,
          endY: targetY,
          dropDist,
          cells
        });
      }

      this._lockPiece(true);
      return dropDist;
    }

    rotate(dir) {
      if (this.isGameOver || this.isPaused || !this.active) return false;
      const p = this.active;
      const fromRot = p.rot;
      const toRot = (fromRot + (dir === 2 ? 2 : (dir > 0 ? 1 : 3))) % 4;

      if (p.type === 'O') {
        p.rot = toRot;
        this._handleMoveReset();
        if (this.cb.onRotate) this.cb.onRotate(p, false);
        return true;
      }

      let kicks;
      if (dir === 2) {
        kicks = KICKS_180;
      } else {
        const key = `${fromRot}>${toRot}`;
        kicks = p.type === 'I' ? KICKS_I[key] : KICKS_JLSTZ[key];
      }

      for (let i = 0; i < kicks.length; i++) {
        const [kx, ky] = kicks[i];
        if (this._isValid(p.type, toRot, p.x + kx, p.y + ky)) {
          p.x += kx;
          p.y += ky;
          p.rot = toRot;
          this.lastActionWasRotate = true;
          this.lastKickIndex = i;
          if (this.mode === 'master' && !this.inZone) {
            while (this._isValid(p.type, p.rot, p.x, p.y + 1)) p.y++;
          }
          this._handleMoveReset();

          const tspinPreview = this._detectTSpin() !== 'none';
          if (this.cb.onRotate) this.cb.onRotate(p, tspinPreview);
          return true;
        }
      }
      return false;
    }

    hold() {
      if (this.isGameOver || this.isPaused || !this.active || !this.canHold) return false;
      const curType = this.active.type;
      const prevHold = this.holdType;
      this.holdType = curType;
      this.canHold = false;
      this._spawnNextPiece(prevHold || null);
      if (this.cb.onHold) this.cb.onHold(this.holdType);
      return true;
    }

    activateZone() {
      if (this.isGameOver || this.isPaused || this.inZone) return false;
      if (this.zoneCharge < 25) return false;

      this.inZone = true;
      this.zoneDuration = 3.5 + (this.zoneCharge / 100) * 12.5;
      this.zoneTimer = this.zoneDuration;
      this.zoneLinesCleared = 0;

      if (this.cb.onZoneStart) {
        this.cb.onZoneStart({ duration: this.zoneDuration, charge: this.zoneCharge });
      }
      return true;
    }

    endZone() {
      if (!this.inZone) return;
      this.inZone = false;
      this.zoneTimer = 0;
      this.zoneCharge = 0;

      const totalZoneLines = this.zoneLinesCleared;
      this.zoneLinesCleared = 0;

      const clearedRowIndices = [];
      for (let r = TOTAL_ROWS - 1; r >= 0; r--) {
        if (this.grid[r][0] && this.grid[r][0].type === 'ZONE') {
          clearedRowIndices.push(r);
        }
      }

      if (clearedRowIndices.length > 0) {
        const remaining = this.grid.filter((_, idx) => !clearedRowIndices.includes(idx));
        while (remaining.length < TOTAL_ROWS) {
          remaining.unshift(new Array(COLS).fill(null));
        }
        this.grid = remaining;
      }

      let zoneBonus = 0;
      if (totalZoneLines > 0) {
        zoneBonus = Math.floor((totalZoneLines * totalZoneLines * 180 + totalZoneLines * 400) * this.level);
        this.score += zoneBonus;
        this.lines += totalZoneLines;
        this._checkLevelUp();
        this.hitstopTimer = Math.min(0.11, 0.04 + totalZoneLines * 0.008);
      }

      const perfectClear = totalZoneLines > 0 && this._isBoardEmpty();
      if (perfectClear) this.score += 3500 * this.level;

      if (this.cb.onZoneEnd) {
        this.cb.onZoneEnd({
          lines: totalZoneLines,
          title: getZoneClearTitle(totalZoneLines),
          bonus: zoneBonus,
          rows: clearedRowIndices,
          perfectClear
        });
      }

      this._checkSprintWin();
    }

    _handleMoveReset() {
      const grounded = !this._isValid(this.active.type, this.active.rot, this.active.x, this.active.y + 1);
      if (grounded && this.lockResets < this.maxLockResets) {
        this.lockTimer = 0;
        this.lockResets++;
      }
    }

    _detectTSpin() {
      if (!this.active || this.active.type !== 'T' || !this.lastActionWasRotate) return 'none';
      const cx = this.active.x + 1;
      const cy = this.active.y + 1;
      const corners = [
        [cx - 1, cy - 1], [cx + 1, cy - 1],
        [cx + 1, cy + 1], [cx - 1, cy + 1]
      ];
      const occ = corners.map(([x, y]) => {
        if (x < 0 || x >= COLS || y >= TOTAL_ROWS) return true;
        if (y < 0) return false;
        return this.grid[y][x] !== null;
      });
      if (occ.filter(Boolean).length < 3) return 'none';
      const frontPairs = [[0, 1], [1, 2], [2, 3], [3, 0]];
      const [f1, f2] = frontPairs[this.active.rot];
      return (occ[f1] && occ[f2]) || this.lastKickIndex === 4 ? 'full' : 'mini';
    }

    _isBoardEmpty() {
      for (let r = 0; r < TOTAL_ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (this.grid[r][c] !== null) return false;
        }
      }
      return true;
    }

    _lockPiece(wasHardDrop) {
      const p = this.active;
      if (!p) return;

      const tSpinType = this._detectTSpin();
      const cells = this.getActiveCells();
      const now = performance.now();

      for (let i = 0; i < cells.length; i++) {
        const [cx, cy] = cells[i];
        if (cy >= 0 && cy < TOTAL_ROWS && cx >= 0 && cx < COLS) {
          this.grid[cy][cx] = { type: p.type, lockTime: now };
        }
      }

      this.piecesPlaced++;
      this.canHold = true;

      // Overdrive rhythmic speed boost on every quick placement!
      if (this.mode === 'overdrive') {
        this.overdriveEnergy = Math.min(100, this.overdriveEnergy + (wasHardDrop ? 16 : 11));
        this.overdriveMult = 1 + (this.overdriveEnergy / 100) * 4;
      }

      if (this.cb.onLock) {
        this.cb.onLock({ type: p.type, cells, wasHardDrop });
      }

      this._resolveCompletedLines(tSpinType);

      // Mystery mode triggers a surprise event every 6 pieces!
      if (this.mode === 'mystery' && !this.isGameOver && !this.inZone) {
        this.mysteryPieceCounter++;
        if (this.mysteryPieceCounter >= 6) {
          this.mysteryPieceCounter = 0;
          this._triggerMysteryEvent();
        }
      }

      if (!this.isGameOver) {
        this._spawnNextPiece();
      }
    }

    _resolveCompletedLines(tSpinType) {
      const now = performance.now();
      const fullRows = [];
      for (let r = 0; r < TOTAL_ROWS; r++) {
        let isFull = true;
        let isZoneRow = true;
        for (let c = 0; c < COLS; c++) {
          const cell = this.grid[r][c];
          if (!cell) { isFull = false; isZoneRow = false; break; }
          if (cell.type !== 'ZONE') isZoneRow = false;
        }
        if (isFull && !isZoneRow) fullRows.push(r);
      }

      const numCleared = fullRows.length;

      if (this.inZone) {
        if (numCleared > 0) {
          const clearedSnapshot = fullRows.map(r => ({
            row: r,
            cells: this.grid[r].map(c => c ? c.type : 'I')
          }));
          const remaining = this.grid.filter((_, idx) => !fullRows.includes(idx));
          for (let i = 0; i < numCleared; i++) {
            remaining.push(Array.from({ length: COLS }, () => ({ type: 'ZONE', lockTime: now })));
          }
          this.grid = remaining;
          this.zoneLinesCleared += numCleared;
          this.zoneTimer = Math.min(this.zoneDuration, this.zoneTimer + numCleared * 0.42);
          this.score += numCleared * 250 * this.level;
          if (this.cb.onZoneLine) {
            this.cb.onZoneLine({ count: numCleared, totalZoneLines: this.zoneLinesCleared, rows: clearedSnapshot, tSpinType });
          }
        }
        return;
      }

      if (numCleared > 0) {
        const clearedSnapshot = fullRows.map(r => ({
          row: r,
          cells: this.grid[r].map(c => c ? c.type : 'I')
        }));

        // In Purify mode, clearing a line also purifies adjacent DARK cells directly above/below!
        if (this.mode === 'purify') {
          for (const r of fullRows) {
            for (const adj of [r - 1, r + 1]) {
              if (adj >= 0 && adj < TOTAL_ROWS && !fullRows.includes(adj)) {
                for (let c = 0; c < COLS; c++) {
                  if (this.grid[adj][c] && this.grid[adj][c].type === 'DARK') {
                    this.grid[adj][c] = null;
                    this.score += 120 * this.level;
                  }
                }
              }
            }
          }
        }

        const remaining = this.grid.filter((_, idx) => !fullRows.includes(idx));
        while (remaining.length < TOTAL_ROWS) {
          remaining.unshift(new Array(COLS).fill(null));
        }
        this.grid = remaining;

        this.combo++;
        if (this.combo > this.maxCombo) this.maxCombo = this.combo;

        const isDifficult = numCleared === 4 || tSpinType !== 'none';
        const isB2B = isDifficult && this.backToBack;
        this.backToBack = isDifficult;

        let basePoints = 0;
        let label = '';
        if (tSpinType === 'full') {
          basePoints = [0, 800, 1200, 1600][numCleared] || 1600;
          label = ['', 'T-SPIN SINGLE!', 'T-SPIN DOUBLE!', 'T-SPIN TRIPLE!'][numCleared] || 'T-SPIN!';
        } else if (tSpinType === 'mini') {
          basePoints = [0, 200, 400][numCleared] || 400;
          label = numCleared === 2 ? 'MINI T-SPIN DOUBLE' : 'MINI T-SPIN';
        } else {
          basePoints = [0, 100, 300, 500, 800][numCleared] || 800;
          label = ['', 'SINGLE', 'DOUBLE', 'TRIPLE', 'TETRIS!'][numCleared] || 'MEGA CLEAR!';
        }

        if (isB2B) basePoints = Math.floor(basePoints * 1.5);

        const comboBonus = this.combo > 0 ? 50 * this.combo * this.level : 0;
        const perfectClear = this._isBoardEmpty();
        const pcBonus = perfectClear ? (numCleared === 4 ? 2000 : 1200) * this.level : 0;

        // Mode multipliers (Mystery Double Score & Overdrive!)
        let mult = 1.0;
        if (this.mysteryEffect && this.mysteryEffect.id === 'DOUBLE_SCORE') mult *= 2.0;
        if (this.mode === 'overdrive') {
          this.overdriveEnergy = Math.min(100, this.overdriveEnergy + numCleared * 24);
          this.overdriveMult = 1 + (this.overdriveEnergy / 100) * 4;
          mult *= this.overdriveMult;
        }

        const totalGain = Math.floor((basePoints * this.level + comboBonus + pcBonus) * mult);
        this.score += totalGain;
        this.lines += numCleared;

        const zoneGain =
          (numCleared === 1 ? 10 : numCleared === 2 ? 22 : numCleared === 3 ? 36 : 55) +
          (tSpinType !== 'none' ? 18 : 0) +
          (this.combo > 0 ? Math.min(this.combo * 4, 20) : 0);
        this.zoneCharge = Math.min(100, this.zoneCharge + zoneGain);

        if (perfectClear || numCleared === 4 || tSpinType === 'full') {
          this.hitstopTimer = 0.055;
        } else if (numCleared >= 2 || this.combo >= 3) {
          this.hitstopTimer = 0.028;
        }

        const leveledUp = this._checkLevelUp();

        if (this.cb.onLineClear) {
          this.cb.onLineClear({
            count: numCleared,
            rows: clearedSnapshot,
            label,
            tSpinType,
            isB2B,
            combo: this.combo,
            perfectClear,
            points: totalGain,
            leveledUp
          });
        }

        // Purify wave completion check
        if (this.mode === 'purify') {
          this.darkBlocksLeft = this.countDarkBlocks();
          if (this.darkBlocksLeft === 0) {
            const waveBonus = 2500 * this.purifyWave;
            this.score += waveBonus;
            this._spawnPurifyWave(this.purifyWave + 1);
            if (this.cb.onPurifyWaveClear) {
              this.cb.onPurifyWaveClear({ wave: this.purifyWave - 1, bonus: waveBonus });
            }
          }
        }

        this._checkSprintWin();
      } else {
        this.combo = -1;
        if (tSpinType !== 'none') {
          const pts = (tSpinType === 'full' ? 400 : 100) * this.level;
          this.score += pts;
          if (this.cb.onTSpinZero) this.cb.onTSpinZero({ type: tSpinType, points: pts });
        }
      }
    }

    _checkSprintWin() {
      if (this.mode === 'sprint' && this.lines >= this.sprintTarget && !this.isGameOver) {
        this.isGameOver = true;
        this.active = null;
        if (this.cb.onGameOver) {
          this.cb.onGameOver({
            score: this.score,
            lines: this.lines,
            level: this.level,
            maxCombo: this.maxCombo,
            elapsedTime: this.elapsedTime,
            reason: 'sprint_win'
          });
        }
      }
    }

    _checkLevelUp() {
      const targetLevel = Math.floor(this.lines / 10) + 1;
      if (targetLevel > this.level) {
        this.level = targetLevel;
        if (this.cb.onLevelUp) this.cb.onLevelUp(this.level);
        return true;
      }
      return false;
    }
  }

  global.TETRIS_FX = global.TETRIS_FX || {};
  global.TETRIS_FX.TetrisCore = TetrisCore;
  global.TETRIS_FX.CONST = { COLS, VISIBLE_ROWS, HIDDEN_ROWS, TOTAL_ROWS, SHAPES };
})(window);
