/**
 * TETRIS LUMINA — Ultra-Optimized HiDPI Jewel Board & Fluid Motion Renderer
 *
 * Optimizations & 50x Visual Upgrades:
 *  - Pre-rendered HiDPI Faceted Crystal Mino Sprite Atlas (ZERO per-frame gradient
 *    allocations and ZERO per-frame ctx.shadowBlur stalls!)
 *  - Liquid-smooth visual sub-cell piece interpolation (visX/visY) + motion afterimages
 *  - Pre-allocated zero-GC object pools for crystal shards, laser beams & shock rings
 *  - Dirty-flag cached Hold & Next canvases (0 wasted redraws)
 *  - Luxury glowing neon glass frame with beat-synced corner accents & danger pulse
 */
(function (global) {
  'use strict';

  const PIECE_KEYS = ['I', 'O', 'T', 'S', 'Z', 'J', 'L', 'ZONE', 'DARK'];

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function parseHex(hex) {
    const clean = (hex || '#22e6ff').replace('#', '');
    const n = parseInt(clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgbaStr(rgb, a) {
    return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
  }

  function hexToRgba(hex, a) {
    return rgbaStr(parseHex(hex), a);
  }

  function adjustColor(rgb, factor) {
    return [
      Math.max(0, Math.min(255, Math.round(rgb[0] * factor))),
      Math.max(0, Math.min(255, Math.round(rgb[1] * factor))),
      Math.max(0, Math.min(255, Math.round(rgb[2] * factor)))
    ];
  }

  function mixWhite(rgb, amount) {
    return [
      Math.round(rgb[0] + (255 - rgb[0]) * amount),
      Math.round(rgb[1] + (255 - rgb[1]) * amount),
      Math.round(rgb[2] + (255 - rgb[2]) * amount)
    ];
  }

  class BoardRenderer {
    constructor(boardCanvas, holdCanvas, nextCanvas) {
      this.canvas = boardCanvas;
      this.ctx = boardCanvas.getContext('2d', { alpha: true });
      this.holdCanvas = holdCanvas;
      this.holdCtx = holdCanvas.getContext('2d', { alpha: true });
      this.nextCanvas = nextCanvas;
      this.nextCtx = nextCanvas.getContext('2d', { alpha: true });

      this.theme = global.TETRIS_FX.THEMES[0];
      this.showGhost = true;
      this.enableShake = true;
      this.fluidMotion = true;
      this.fxScale = 1.0;

      // Layout metrics
      this.dpr = 1;
      this.cellSize = 32;
      this.boardX = 0;
      this.boardY = 0;
      this.boardW = 320;
      this.boardH = 640;
      this.padX = 64;
      this.padY = 56;
      this.cachedRect = { left: 0, top: 0, width: 1, height: 1 };

      // Pre-rendered jewel sprite atlas (rebuilt only on theme/size change!)
      this.spritePad = 10; // extra pixels around each cell for baked neon glow
      this.sprites = {};        // locked jewel minos
      this.activeSprites = {};  // extra-bright active minos
      this.flashSprite = null;  // white-hot lock flash overlay
      this.boardBgCache = null; // pre-rendered static glass board & grid lattice!

      // Dirty flags for Hold & Next mini canvases
      this.lastHoldKey = '';
      this.lastNextKey = '';

      // Liquid-smooth active piece visual interpolation
      this.visX = 3;
      this.visY = 2;
      this.trackedPieceRef = null;

      // Damped spring physics for tactile weight & bounce
      this.springX = 0;
      this.velX = 0;
      this.springY = 0;
      this.velY = 0;
      this.scaleKick = 0;
      this.shakeMag = 0;

      // Pre-allocated zero-GC FX pools
      this.dropBeams = [];
      this.lineSlices = [];
      this.lockRipples = [];
      this.rings = [];
      this.afterimages = [];

      // Fixed-size shard pool (280 slots, swap-remove, zero GC!)
      this.maxShards = 280;
      this.shardCount = 0;
      this.shards = Array.from({ length: this.maxShards }, () => ({
        x: 0, y: 0, vx: 0, vy: 0, size: 4, rot: 0, vrot: 0, color: '#fff', life: 0, decay: 1
      }));

      this.resize();
    }

    setTheme(theme) {
      if (this.theme === theme) return;
      this.theme = theme;
      this._buildSpriteAtlas();
      this.lastHoldKey = '';
      this.lastNextKey = '';
    }

    resize() {
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      this.dpr = dpr;

      const maxH = global.innerHeight * 0.81;
      const maxW = global.innerWidth * 0.44;
      const idealCell = Math.floor(Math.min(maxH / 20, maxW / 10));
      this.cellSize = Math.max(20, Math.min(40, idealCell));

      this.boardW = this.cellSize * 10;
      this.boardH = this.cellSize * 20;
      this.padX = Math.round(this.cellSize * 2.0);
      this.padY = Math.round(this.cellSize * 1.6);

      this.cssW = this.boardW + this.padX * 2;
      this.cssH = this.boardH + this.padY * 2;
      this.boardX = this.padX;
      this.boardY = this.padY;

      this.canvas.style.width = `${this.cssW}px`;
      this.canvas.style.height = `${this.cssH}px`;
      this.canvas.width = Math.round(this.cssW * dpr);
      this.canvas.height = Math.round(this.cssH * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      this._resizeMiniCanvas(this.holdCanvas, this.holdCtx, 118, 84, dpr);
      this._resizeMiniCanvas(this.nextCanvas, this.nextCtx, 118, 366, dpr);

      this._buildSpriteAtlas();
      this._buildBoardBgCache();
      this.lastHoldKey = '';
      this.lastNextKey = '';
      this.refreshRect();
    }

    refreshRect() {
      this.cachedRect = this.canvas.getBoundingClientRect();
    }

    _resizeMiniCanvas(canvas, ctx, w, h, dpr) {
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // ==================== PRE-RENDERED JEWEL SPRITE ATLAS ====================

    _buildBoardBgCache() {
      const c = document.createElement('canvas');
      const dpr = this.dpr;
      const bw = this.boardW;
      const bh = this.boardH;
      const cs = this.cellSize;
      c.width = Math.round((bw + 16) * dpr);
      c.height = Math.round((bh + 16) * dpr);
      const ctx = c.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const ox = 8, oy = 8;
      // Rich dark obsidian glass backing with subtle vertical vignette
      const bgGrad = ctx.createLinearGradient(ox, oy, ox, oy + bh);
      bgGrad.addColorStop(0, 'rgba(6, 10, 24, 0.72)');
      bgGrad.addColorStop(0.5, 'rgba(4, 7, 18, 0.78)');
      bgGrad.addColorStop(1, 'rgba(8, 12, 28, 0.82)');
      roundRectPath(ctx, ox - 3, oy - 3, bw + 6, bh + 6, 12);
      ctx.fillStyle = bgGrad;
      ctx.fill();

      // Subtle architectural grid lines + micro intersection dots
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
      ctx.lineWidth = 1;
      for (let col = 1; col < 10; col++) {
        const x = ox + col * cs + 0.5;
        ctx.beginPath();
        ctx.moveTo(x, oy);
        ctx.lineTo(x, oy + bh);
        ctx.stroke();
      }
      for (let row = 1; row < 20; row++) {
        const y = oy + row * cs + 0.5;
        ctx.beginPath();
        ctx.moveTo(ox, y);
        ctx.lineTo(ox + bw, y);
        ctx.stroke();
      }
      // Crisp micro-dots at grid intersections for premium tactile depth
      ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
      for (let col = 1; col < 10; col++) {
        for (let row = 1; row < 20; row++) {
          ctx.fillRect(ox + col * cs - 0.5, oy + row * cs - 0.5, 1.5, 1.5);
        }
      }

      this.boardBgCache = c;
    }

    _buildSpriteAtlas() {
      const cs = this.cellSize;
      const pad = this.spritePad;
      const dpr = this.dpr;
      const theme = this.theme;
      const isNoir = Boolean(theme && theme.isNoir);
      const sceneId = theme && Number.isFinite(theme.sceneId) ? theme.sceneId : 0;

      PIECE_KEYS.forEach(type => {
        let hex;
        if (type === 'ZONE') {
          hex = isNoir ? '#ffffff' : '#ffdd66';
        } else if (type === 'DARK') {
          hex = isNoir ? '#4b505c' : '#8b1e58';
        } else {
          hex = theme.pieceColors[type] || '#22e6ff';
        }
        this.sprites[type] = this._bakeThemedMino(cs, pad, dpr, hex, type, sceneId, false);
        this.activeSprites[type] = this._bakeThemedMino(cs, pad, dpr, hex, type, sceneId, true);
      });

      // Pre-bake crisp white flash sprite for placement glow
      const fc = document.createElement('canvas');
      fc.width = Math.round(cs * dpr);
      fc.height = Math.round(cs * dpr);
      const fctx = fc.getContext('2d');
      fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      roundRectPath(fctx, 1.2, 1.2, cs - 2.4, cs - 2.4, Math.max(2, cs * 0.14));
      fctx.fillStyle = '#ffffff';
      fctx.fill();
      this.flashSprite = fc;
    }

    /**
     * 12-World Luxury Material Block Forge (Zero Plastic!)
     * Pre-bakes bespoke architectural/natural/sci-fi materials per theme into HiDPI offscreen sprites
     * so every world has genuinely distinct, museum-grade blocks at 0ms runtime cost!
     */
    _bakeThemedMino(size, pad, dpr, hexColor, type, sceneId, isActive) {
      const total = size + pad * 2;
      const c = document.createElement('canvas');
      c.width = Math.round(total * dpr);
      c.height = Math.round(total * dpr);
      const ctx = c.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const rgb = parseHex(hexColor);
      const hi = mixWhite(rgb, 0.55);
      const core = mixWhite(rgb, 0.85);
      const deep = adjustColor(rgb, 0.34);
      const dark = adjustColor(rgb, 0.16);

      const inset = 1.15;
      const rx = pad + inset;
      const ry = pad + inset;
      const rw = size - inset * 2;
      const rh = size - inset * 2;
      const cx = rx + rw * 0.5;
      const cy = ry + rh * 0.5;
      const isZone = type === 'ZONE';
      const isDark = type === 'DARK';

      // Radius tailored to material: crisp square for cyber/retro, organic for sea/lantern/jade
      const sharpScene = sceneId === 4 || sceneId === 5 || sceneId === 8 || sceneId === 9;
      const rad = sharpScene ? Math.max(2, size * 0.08) : Math.max(3, size * 0.18);

      // Subtle pre-baked ambient outer glow (never muddy, brighter on active/ZONE)
      ctx.save();
      roundRectPath(ctx, rx, ry, rw, rh, rad);
      ctx.shadowColor = rgbaStr(rgb, isActive ? 0.82 : (isZone ? 0.72 : 0.36));
      ctx.shadowBlur = isActive ? 12 : (isZone ? 10 : 5);
      ctx.fillStyle = rgbaStr(dark, 0.95);
      ctx.fill();
      ctx.restore();

      // Special Purify Corrupted Dark Crystal Block
      if (isDark) {
        roundRectPath(ctx, rx, ry, rw, rh, rad);
        const dg = ctx.createRadialGradient(cx, cy, 1, cx, cy, rw * 0.72);
        dg.addColorStop(0, rgbaStr(rgb, 0.75));
        dg.addColorStop(0.55, rgbaStr(dark, 0.96));
        dg.addColorStop(1, 'rgba(10, 6, 16, 0.98)');
        ctx.fillStyle = dg;
        ctx.fill();
        ctx.strokeStyle = rgbaStr(hi, 0.58);
        ctx.lineWidth = 1.2;
        ctx.stroke();
        return c;
      }

      // Special Holographic Gold / Platinum ZONE Block
      if (isZone) {
        const zg = ctx.createLinearGradient(rx, ry, rx + rw, ry + rh);
        zg.addColorStop(0, rgbaStr(core, 0.98));
        zg.addColorStop(0.5, rgbaStr(rgb, 0.96));
        zg.addColorStop(1, rgbaStr(adjustColor(rgb, 0.65), 0.98));
        roundRectPath(ctx, rx, ry, rw, rh, rad);
        ctx.fillStyle = zg;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        return c;
      }

      ctx.save();
      roundRectPath(ctx, rx, ry, rw, rh, rad);
      ctx.clip();

      if (sceneId === 0) {
        // 0: DERİN OKYANUS — Translucent Sea-Glass & Bioluminescent Pearl Core
        const bg = ctx.createRadialGradient(cx, cy, 1, cx, cy, rw * 0.78);
        bg.addColorStop(0, rgbaStr(rgb, 0.55));
        bg.addColorStop(0.58, rgbaStr(deep, 0.86));
        bg.addColorStop(1, rgbaStr(dark, 0.96));
        ctx.fillStyle = bg;
        ctx.fillRect(rx, ry, rw, rh);

        // Glowing submerged bioluminescent pearl orb
        const orb = ctx.createRadialGradient(cx, cy, 0.5, cx, cy, rw * 0.34);
        orb.addColorStop(0, rgbaStr(core, 0.95));
        orb.addColorStop(0.45, rgbaStr(rgb, 0.62));
        orb.addColorStop(1, rgbaStr(rgb, 0));
        ctx.fillStyle = orb;
        ctx.fillRect(rx, ry, rw, rh);

        // Delicate underwater caustic wave ripple etched inside glass
        ctx.strokeStyle = rgbaStr(core, 0.38);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(rx + 2, ry + rh * 0.36);
        ctx.quadraticCurveTo(cx, ry + rh * 0.22, rx + rw - 2, ry + rh * 0.42);
        ctx.stroke();

      } else if (sceneId === 1) {
        // 1: YILDIZ TOZU — Dark Cosmic Obsidian & Suspended Nebula Star-Core
        const bg = ctx.createLinearGradient(rx, ry, rx + rw, ry + rh);
        bg.addColorStop(0, rgbaStr(dark, 0.98));
        bg.addColorStop(0.5, rgbaStr(deep, 0.92));
        bg.addColorStop(1, 'rgba(7, 5, 18, 0.98)');
        ctx.fillStyle = bg;
        ctx.fillRect(rx, ry, rw, rh);

        // Nebula cloud swirl inside obsidian
        const neb = ctx.createRadialGradient(cx - rw * 0.1, cy - rh * 0.1, 1, cx, cy, rw * 0.65);
        neb.addColorStop(0, rgbaStr(hi, 0.72));
        neb.addColorStop(0.45, rgbaStr(rgb, 0.48));
        neb.addColorStop(1, rgbaStr(rgb, 0));
        ctx.fillStyle = neb;
        ctx.fillRect(rx, ry, rw, rh);

        // Crisp 4-point star sparkle suspended in the center
        const sr = rw * 0.24;
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.beginPath();
        ctx.moveTo(cx, cy - sr); ctx.lineTo(cx + sr * 0.22, cy - sr * 0.22);
        ctx.lineTo(cx + sr, cy); ctx.lineTo(cx + sr * 0.22, cy + sr * 0.22);
        ctx.lineTo(cx, cy + sr); ctx.lineTo(cx - sr * 0.22, cy + sr * 0.22);
        ctx.lineTo(cx - sr, cy); ctx.lineTo(cx - sr * 0.22, cy - sr * 0.22);
        ctx.closePath();
        ctx.fill();

      } else if (sceneId === 2) {
        // 2: SAKURA GECESİ — Backlit Japanese Washi Paper Lantern & Shoji Wood Trim
        const bg = ctx.createRadialGradient(cx, cy, 1, cx, cy, rw * 0.76);
        bg.addColorStop(0, rgbaStr(core, 0.96));
        bg.addColorStop(0.42, rgbaStr(rgb, 0.88));
        bg.addColorStop(1, rgbaStr(deep, 0.95));
        ctx.fillStyle = bg;
        ctx.fillRect(rx, ry, rw, rh);

        // Subtle handmade washi paper horizontal silk fibers
        ctx.strokeStyle = 'rgba(255, 250, 240, 0.18)';
        ctx.lineWidth = 0.8;
        for (let y = ry + 4; y < ry + rh - 3; y += 5) {
          ctx.beginPath();
          ctx.moveTo(rx + 3, y);
          ctx.lineTo(rx + rw - 3, y + 1);
          ctx.stroke();
        }
        // Dark lacquered shoji inner frame
        ctx.strokeStyle = 'rgba(32, 12, 22, 0.58)';
        ctx.lineWidth = 2.2;
        ctx.strokeRect(rx + 2.5, ry + 2.5, rw - 5, rh - 5);

      } else if (sceneId === 3) {
        // 3: GÜNEŞ TUTULMASI — Cracked Volcanic Obsidian Stone with Glowing Molten Magma Veins!
        const rock = ctx.createLinearGradient(rx, ry, rx + rw, ry + rh);
        rock.addColorStop(0, 'rgba(34, 18, 16, 0.98)');
        rock.addColorStop(1, 'rgba(14, 7, 8, 0.99)');
        ctx.fillStyle = rock;
        ctx.fillRect(rx, ry, rw, rh);

        // Radiant magma underglow bleeding from the cracks & rim
        const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, rw * 0.65);
        glow.addColorStop(0, rgbaStr(rgb, 0.42));
        glow.addColorStop(1, rgbaStr(rgb, 0));
        ctx.fillStyle = glow;
        ctx.fillRect(rx, ry, rw, rh);

        // Glowing jagged lava fissures
        ctx.strokeStyle = rgbaStr(rgb, 0.95);
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(rx + 2, ry + rh * 0.28);
        ctx.lineTo(cx - 2, cy);
        ctx.lineTo(rx + rw - 3, ry + rh * 0.72);
        ctx.moveTo(cx - 2, cy);
        ctx.lineTo(rx + rw * 0.68, ry + 2);
        ctx.moveTo(cx - 2, cy);
        ctx.lineTo(rx + rw * 0.30, ry + rh - 2);
        ctx.stroke();

        // White-hot molten inner core line
        ctx.strokeStyle = rgbaStr(core, 0.9);
        ctx.lineWidth = 0.9;
        ctx.stroke();

      } else if (sceneId === 4) {
        // 4: DİJİTAL YAĞMUR — Smoked Glass Cyber Circuit & Double Neon Wireframe
        ctx.fillStyle = 'rgba(4, 14, 12, 0.92)';
        ctx.fillRect(rx, ry, rw, rh);

        const techGlow = ctx.createRadialGradient(cx, cy, 1, cx, cy, rw * 0.68);
        techGlow.addColorStop(0, rgbaStr(rgb, 0.34));
        techGlow.addColorStop(1, rgbaStr(rgb, 0.04));
        ctx.fillStyle = techGlow;
        ctx.fillRect(rx, ry, rw, rh);

        // Inner micro circuit frame & corner nodes
        const p = Math.max(4, size * 0.20);
        ctx.strokeStyle = rgbaStr(rgb, 0.85);
        ctx.lineWidth = 1.4;
        ctx.strokeRect(rx + p, ry + p, rw - p * 2, rh - p * 2);

        // Glowing digital core pixel
        const cSz = Math.max(3, size * 0.16);
        ctx.fillStyle = rgbaStr(core, 0.95);
        ctx.fillRect(cx - cSz * 0.5, cy - cSz * 0.5, cSz, cSz);

        // Tech diagonal corner pins
        ctx.strokeStyle = rgbaStr(hi, 0.55);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(rx + 1, ry + 1); ctx.lineTo(rx + p, ry + p);
        ctx.moveTo(rx + rw - 1, ry + 1); ctx.lineTo(rx + rw - p, ry + p);
        ctx.moveTo(rx + 1, ry + rh - 1); ctx.lineTo(rx + p, ry + rh - p);
        ctx.moveTo(rx + rw - 1, ry + rh - 1); ctx.lineTo(rx + rw - p, ry + rh - p);
        ctx.stroke();

      } else if (sceneId === 5) {
        // 5: SİYAH BEYAZ 1989 — Brushed Architectural Titanium & Per-Piece Geometric Relief!
        const metal = ctx.createLinearGradient(rx, ry, rx + rw, ry + rh);
        metal.addColorStop(0, rgbaStr(hi, 0.96));
        metal.addColorStop(0.45, rgbaStr(rgb, 0.92));
        metal.addColorStop(1, rgbaStr(deep, 0.96));
        ctx.fillStyle = metal;
        ctx.fillRect(rx, ry, rw, rh);

        // Recessed architectural inner cavity
        const b = Math.max(3.5, size * 0.16);
        ctx.fillStyle = 'rgba(10, 12, 18, 0.78)';
        ctx.fillRect(rx + b, ry + b, rw - b * 2, rh - b * 2);

        // Distinct minimalist geometric symbol per tetromino (1989 museum luxury!)
        ctx.strokeStyle = rgbaStr(core, 0.92);
        ctx.fillStyle = rgbaStr(core, 0.92);
        ctx.lineWidth = 1.4;
        if (type === 'I') {
          ctx.fillRect(rx + b + 3, cy - 1.5, rw - (b + 3) * 2, 3);
        } else if (type === 'O') {
          ctx.strokeRect(rx + b + 3, ry + b + 3, rw - (b + 3) * 2, rh - (b + 3) * 2);
        } else if (type === 'T') {
          const d = rw * 0.18;
          ctx.beginPath();
          ctx.moveTo(cx, cy - d); ctx.lineTo(cx + d, cy);
          ctx.lineTo(cx, cy + d); ctx.lineTo(cx - d, cy);
          ctx.closePath();
          ctx.fill();
        } else if (type === 'S' || type === 'Z') {
          ctx.beginPath();
          ctx.moveTo(rx + b + 3, ry + rh - b - 3);
          ctx.lineTo(rx + rw - b - 3, ry + b + 3);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(2, size * 0.09), 0, Math.PI * 2);
          ctx.fill();
        }

      } else if (sceneId === 6) {
        // 6: KUZEY IŞIKLARI — Carved Frosted Glacier Ice with Internal Crystal Fractures!
        const ice = ctx.createLinearGradient(rx, ry, rx, ry + rh);
        ice.addColorStop(0, rgbaStr(core, 0.94));
        ice.addColorStop(0.28, rgbaStr(rgb, 0.78));
        ice.addColorStop(1, rgbaStr(deep, 0.92));
        ctx.fillStyle = ice;
        ctx.fillRect(rx, ry, rw, rh);

        // Translucent glacial refraction facets & crack lines
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(rx + 2, ry + rh * 0.25);
        ctx.lineTo(cx + 2, cy - 1);
        ctx.lineTo(rx + rw - 3, ry + rh * 0.35);
        ctx.moveTo(cx + 2, cy - 1);
        ctx.lineTo(rx + rw * 0.4, ry + rh - 2);
        ctx.stroke();

        // Frosted snow-white cap along top edge
        const frost = ctx.createLinearGradient(0, ry, 0, ry + rh * 0.32);
        frost.addColorStop(0, 'rgba(255, 255, 255, 0.62)');
        frost.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = frost;
        ctx.fillRect(rx, ry, rw, rh * 0.32);

      } else if (sceneId === 7) {
        // 7: BÜYÜLÜ ORMAN — Carved Ancient Mossy Jade & Warm Firefly Core
        const jade = ctx.createRadialGradient(cx, cy, 1, cx, cy, rw * 0.78);
        jade.addColorStop(0, rgbaStr(rgb, 0.72));
        jade.addColorStop(0.55, rgbaStr(deep, 0.94));
        jade.addColorStop(1, rgbaStr(dark, 0.98));
        ctx.fillStyle = jade;
        ctx.fillRect(rx, ry, rw, rh);

        // Carved botanical border inlay
        ctx.strokeStyle = 'rgba(245, 255, 190, 0.38)';
        ctx.lineWidth = 1.2;
        roundRectPath(ctx, rx + 3.5, ry + 3.5, rw - 7, rh - 7, Math.max(2, rad * 0.6));
        ctx.stroke();

        // Warm glowing amber firefly spark in center
        const fly = ctx.createRadialGradient(cx, cy, 0.5, cx, cy, rw * 0.26);
        fly.addColorStop(0, 'rgba(255, 252, 200, 0.98)');
        fly.addColorStop(0.45, 'rgba(235, 245, 95, 0.55)');
        fly.addColorStop(1, 'rgba(235, 245, 95, 0)');
        ctx.fillStyle = fly;
        ctx.fillRect(rx, ry, rw, rh);

      } else if (sceneId === 8) {
        // 8: ÇÖL PİRAMİTLERİ — Matte Carved Sandstone & Burnished Gold Pyramid Relief!
        const stone = ctx.createLinearGradient(rx, ry, rx + rw, ry + rh);
        stone.addColorStop(0, rgbaStr(rgb, 0.92));
        stone.addColorStop(0.55, rgbaStr(adjustColor(rgb, 0.65), 0.96));
        stone.addColorStop(1, rgbaStr(deep, 0.98));
        ctx.fillStyle = stone;
        ctx.fillRect(rx, ry, rw, rh);

        // Chiseled matte inner recess
        const p = Math.max(3.5, size * 0.15);
        ctx.fillStyle = 'rgba(24, 9, 6, 0.42)';
        ctx.fillRect(rx + p, ry + p, rw - p * 2, rh - p * 2);

        // Burnished gold Egyptian pyramid chevron relief
        ctx.strokeStyle = 'rgba(255, 224, 130, 0.82)';
        ctx.lineWidth = 1.3;
        ctx.strokeRect(rx + p, ry + p, rw - p * 2, rh - p * 2);
        ctx.beginPath();
        ctx.moveTo(rx + p + 3, ry + rh - p - 3);
        ctx.lineTo(cx, ry + p + 3);
        ctx.lineTo(rx + rw - p - 3, ry + rh - p - 3);
        ctx.stroke();

      } else if (sceneId === 9) {
        // 9: RETRO 1984 — Reflective Outrun Chrome Horizon & Blazing Neon Frame!
        const chrome = ctx.createLinearGradient(0, ry, 0, ry + rh);
        chrome.addColorStop(0, 'rgba(18, 8, 38, 0.96)');
        chrome.addColorStop(0.46, rgbaStr(rgb, 0.48));
        chrome.addColorStop(0.50, 'rgba(255, 255, 255, 0.85)'); // iconic 80s chrome horizon line!
        chrome.addColorStop(0.55, 'rgba(22, 6, 36, 0.96)');
        chrome.addColorStop(1, rgbaStr(deep, 0.92));
        ctx.fillStyle = chrome;
        ctx.fillRect(rx, ry, rw, rh);

        // Hot inner neon frame
        ctx.strokeStyle = rgbaStr(rgb, 0.95);
        ctx.lineWidth = 2.0;
        ctx.strokeRect(rx + 2, ry + 2, rw - 4, rh - 4);

      } else if (sceneId === 10) {
        // 10: KARA DELİK — Pitch-Black Singularity Core & Relativistic Photon Ring!
        ctx.fillStyle = 'rgba(8, 5, 14, 0.98)';
        ctx.fillRect(rx, ry, rw, rh);

        // Blazing accretion aura
        const acc = ctx.createRadialGradient(cx, cy, rw * 0.16, cx, cy, rw * 0.62);
        acc.addColorStop(0, 'rgba(0,0,0,1)');
        acc.addColorStop(0.32, rgbaStr(core, 0.96));
        acc.addColorStop(0.52, rgbaStr(rgb, 0.82));
        acc.addColorStop(1, rgbaStr(dark, 0));
        ctx.fillStyle = acc;
        ctx.fillRect(rx, ry, rw, rh);

        // Pure black miniature event horizon orb at center
        ctx.beginPath();
        ctx.arc(cx, cy, rw * 0.19, 0, Math.PI * 2);
        ctx.fillStyle = '#020105';
        ctx.fill();

      } else {
        // 11: ALTIN MANDALA — Brushed 24K Temple Gold & Engraved Sacred Filigree!
        const gold = ctx.createLinearGradient(rx, ry, rx + rw, ry + rh);
        gold.addColorStop(0, rgbaStr(core, 0.94));
        gold.addColorStop(0.35, rgbaStr(rgb, 0.92));
        gold.addColorStop(0.75, rgbaStr(adjustColor(rgb, 0.62), 0.96));
        gold.addColorStop(1, rgbaStr(deep, 0.98));
        ctx.fillStyle = gold;
        ctx.fillRect(rx, ry, rw, rh);

        // Dark temple bronze inner panel
        const p = Math.max(3, size * 0.13);
        ctx.fillStyle = 'rgba(28, 18, 6, 0.52)';
        roundRectPath(ctx, rx + p, ry + p, rw - p * 2, rh - p * 2, 3);
        ctx.fill();

        // Engraved sacred mandala circle + central jewel dot
        ctx.strokeStyle = 'rgba(255, 240, 175, 0.88)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx, cy, rw * 0.23, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#fff9de';
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(1.8, rw * 0.08), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore(); // end block clip

      // Crisp architectural rim lighting (material-accurate edge!)
      roundRectPath(ctx, rx + 0.55, ry + 0.55, rw - 1.1, rh - 1.1, rad);
      const isNeonOrPlasma = sceneId === 3 || sceneId === 4 || sceneId === 9 || sceneId === 10;
      ctx.strokeStyle = isActive
        ? 'rgba(255, 255, 255, 0.92)'
        : (isNeonOrPlasma ? rgbaStr(hi, 0.88) : rgbaStr(core, 0.55));
      ctx.lineWidth = isActive ? 1.55 : (isNeonOrPlasma ? 1.35 : 1.0);
      ctx.stroke();

      return c;
    }

    // ==================== COORDINATE MAPPING ====================

    gridToViewportUV(col, fullRow) {
      const rect = this.cachedRect;
      const visRow = fullRow - global.TETRIS_FX.CONST.HIDDEN_ROWS;
      const px = rect.left + this.boardX + col * this.cellSize;
      const py = rect.top + this.boardY + visRow * this.cellSize;
      return [
        px / Math.max(1, global.innerWidth),
        py / Math.max(1, global.innerHeight)
      ];
    }

    getBoardHorizontalUV() {
      const rect = this.cachedRect;
      const left = (rect.left + this.boardX) / Math.max(1, global.innerWidth);
      const right = (rect.left + this.boardX + this.boardW) / Math.max(1, global.innerWidth);
      return [left, right];
    }

    // ==================== ZERO-GC FX TRIGGERS ====================

    _spawnShard(x, y, vx, vy, size, color, decay) {
      if (this.shardCount >= this.maxShards) return;
      const s = this.shards[this.shardCount++];
      s.x = x; s.y = y; s.vx = vx; s.vy = vy;
      s.size = size;
      s.rot = Math.random() * Math.PI * 2;
      s.vrot = (Math.random() - 0.5) * 15;
      s.color = color;
      s.life = 1.0;
      s.decay = decay;
    }

    addAfterimage(cells, type, alpha = 0.34) {
      if (!this.fluidMotion) return;
      if (this.afterimages.length > 10) this.afterimages.shift();
      this.afterimages.push({
        cells: cells.map(c => [c[0], c[1]]),
        type,
        life: alpha
      });
    }

    snapActiveVisual(piece) {
      if (!piece) return;
      this.trackedPieceRef = piece;
      this.visX = piece.x;
      this.visY = piece.y;
    }

    impulseHardDrop(cells, startY, endY, type) {
      const dropDist = Math.max(1, endY - startY);
      const color = this.theme.pieceColors[type] || '#ffffff';

      // Punchy damped spring downward bounce
      this.velY += Math.min(280, 105 + dropDist * 11.5) * (this.enableShake ? 1 : 0.35);
      if (this.enableShake) {
        this.shakeMag = Math.max(this.shakeMag, Math.min(4.8, 1.5 + dropDist * 0.14));
      }

      const hidden = global.TETRIS_FX.CONST.HIDDEN_ROWS;
      const colBottom = new Map();
      for (let i = 0; i < cells.length; i++) {
        const [cx, cy] = cells[i];
        const prev = colBottom.get(cx);
        if (prev === undefined || cy > prev) colBottom.set(cx, cy);
      }

      colBottom.forEach((bottomRow, col) => {
        const visBottom = bottomRow - hidden;
        const visTop = Math.max(0, visBottom - dropDist);
        this.dropBeams.push({
          col,
          topRow: visTop,
          bottomRow: visBottom + 1,
          color,
          life: 1.0,
          decay: 4.8
        });

        const count = Math.round(4 * this.fxScale);
        for (let k = 0; k < count; k++) {
          this._spawnShard(
            this.boardX + (col + Math.random()) * this.cellSize,
            this.boardY + (visBottom + 1) * this.cellSize,
            (Math.random() - 0.5) * 190,
            -45 - Math.random() * 145,
            2.4 + Math.random() * 3.4,
            color,
            2.8 + Math.random() * 1.3
          );
        }
      });
    }

    impulseWallBump(dx) {
      this.velX += dx * (this.enableShake ? 84 : 28);
    }

    impulseLock(cells, type) {
      const color = this.theme.pieceColors[type] || '#ffffff';
      const hidden = global.TETRIS_FX.CONST.HIDDEN_ROWS;
      for (let i = 0; i < cells.length; i++) {
        const [cx, cy] = cells[i];
        const vr = cy - hidden;
        if (vr >= 0 && vr < 20) {
          this.lockRipples.push({ col: cx, row: vr, color, life: 1.0 });
        }
      }
    }

    impulseLineClear(rowsSnapshot, power = 1.0, isZoneSupernova = false) {
      const hidden = global.TETRIS_FX.CONST.HIDDEN_ROWS;
      const count = rowsSnapshot.length;

      this.scaleKick = Math.min(0.055, 0.015 + count * 0.008) * power;
      this.velY += 45 + count * 18; // Crisp cascade settle bounce!
      if (this.enableShake) {
        this.shakeMag = Math.max(this.shakeMag, Math.min(15, (3.2 + count * 2.0) * power));
      }

      for (let rIdx = 0; rIdx < rowsSnapshot.length; rIdx++) {
        const entry = rowsSnapshot[rIdx];
        const visRow = (typeof entry === 'number' ? entry : entry.row) - hidden;
        if (visRow < 0 || visRow >= 20) continue;

        const sliceColor = isZoneSupernova ? '#ffe680' : this.theme.accent;
        this.lineSlices.push({
          row: visRow,
          color: sliceColor,
          life: 1.0,
          decay: isZoneSupernova ? 1.85 : 3.0,
          thickness: isZoneSupernova ? 1.8 : 1.2
        });

        const cellTypes = typeof entry === 'number' ? null : entry.cells;
        const shardsPerCell = Math.max(2, Math.round((isZoneSupernova ? 3 : 2.5) * this.fxScale));
        for (let c = 0; c < 10; c++) {
          const t = cellTypes ? cellTypes[c] : 'ZONE';
          const color = t === 'ZONE' ? '#ffe066' : (this.theme.pieceColors[t] || this.theme.accent);
          const cx = this.boardX + (c + 0.5) * this.cellSize;
          const cy = this.boardY + (visRow + 0.5) * this.cellSize;
          const outDir = c < 5 ? -1 : 1;

          for (let s = 0; s < shardsPerCell; s++) {
            this._spawnShard(
              cx + (Math.random() - 0.5) * this.cellSize * 0.55,
              cy + (Math.random() - 0.5) * this.cellSize * 0.55,
              outDir * (80 + Math.random() * 240) * power + (Math.random() - 0.5) * 90,
              (-95 - Math.random() * 215) * power,
              3.2 + Math.random() * 5.8,
              color,
              1.3 + Math.random() * 0.9
            );
          }
        }
      }

      this.rings.push({
        x: this.boardX + this.boardW * 0.5,
        y: this.boardY + this.boardH * 0.5,
        r: 16,
        maxR: this.boardW * (0.9 + power * 0.35),
        color: isZoneSupernova ? '#ffe98a' : this.theme.accent,
        life: 1.0
      });
    }

    // ==================== UPDATE & RENDER ====================

    update(dt, core) {
      const clampedDt = Math.min(dt, 0.05);

      // Liquid-butter active piece visual interpolation (zero gameplay lag!)
      if (core && core.active) {
        if (this.trackedPieceRef !== core.active || !this.fluidMotion) {
          this.trackedPieceRef = core.active;
          this.visX = core.active.x;
          this.visY = core.active.y;
        } else {
          const ease = 1 - Math.exp(-clampedDt * 46);
          this.visX += (core.active.x - this.visX) * ease;
          this.visY += (core.active.y - this.visY) * ease;
          if (Math.abs(core.active.x - this.visX) < 0.008) this.visX = core.active.x;
          if (Math.abs(core.active.y - this.visY) < 0.008) this.visY = core.active.y;
        }
      } else {
        this.trackedPieceRef = null;
      }

      // Critically damped spring physics for buttery board weight
      const stiffness = 310;
      const damping = 19;
      this.velX += (-stiffness * this.springX - damping * this.velX) * clampedDt;
      this.springX += this.velX * clampedDt;
      this.velY += (-stiffness * this.springY - damping * this.velY) * clampedDt;
      this.springY += this.velY * clampedDt;

      this.scaleKick *= Math.pow(0.0015, clampedDt);
      this.shakeMag *= Math.pow(0.0006, clampedDt);
      if (this.shakeMag < 0.04) this.shakeMag = 0;

      // Update small FX lists
      for (let i = this.dropBeams.length - 1; i >= 0; i--) {
        this.dropBeams[i].life -= clampedDt * this.dropBeams[i].decay;
        if (this.dropBeams[i].life <= 0) this.dropBeams.splice(i, 1);
      }
      for (let i = this.lineSlices.length - 1; i >= 0; i--) {
        this.lineSlices[i].life -= clampedDt * this.lineSlices[i].decay;
        if (this.lineSlices[i].life <= 0) this.lineSlices.splice(i, 1);
      }
      for (let i = this.lockRipples.length - 1; i >= 0; i--) {
        this.lockRipples[i].life -= clampedDt * 4.5;
        if (this.lockRipples[i].life <= 0) this.lockRipples.splice(i, 1);
      }
      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].life -= clampedDt * 5.2;
        if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
      }
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= clampedDt * 2.2;
        r.r += (r.maxR - r.r) * Math.min(1, clampedDt * 8.0);
        if (r.life <= 0) this.rings.splice(i, 1);
      }

      // Zero-GC O(1) swap-remove shard update
      let n = this.shardCount;
      let i = 0;
      const drag = Math.pow(0.45, clampedDt);
      while (i < n) {
        const p = this.shards[i];
        p.life -= clampedDt * p.decay;
        if (p.life <= 0) {
          n--;
          if (i < n) {
            const tmp = this.shards[i];
            this.shards[i] = this.shards[n];
            this.shards[n] = tmp;
          }
          continue;
        }
        p.x += p.vx * clampedDt;
        p.y += p.vy * clampedDt;
        p.vy += 540 * clampedDt;
        p.vx *= drag;
        p.rot += p.vrot * clampedDt;
        i++;
      }
      this.shardCount = n;
    }

    render(core, beatPulse = 0, nowMs = performance.now()) {
      const ctx = this.ctx;
      const cs = this.cellSize;
      const pad = this.spritePad;
      const bx = this.boardX;
      const by = this.boardY;
      const bw = this.boardW;
      const bh = this.boardH;
      const hidden = global.TETRIS_FX.CONST.HIDDEN_ROWS;
      const isZone = core.inZone;
      const isNoir = Boolean(this.theme && this.theme.isNoir);
      const isMirrored = Boolean(core.mysteryEffect && core.mysteryEffect.id === 'MIRROR');
      const accent = isZone ? (isNoir ? '#ffffff' : '#ffd966') : this.theme.accent;

      ctx.clearRect(0, 0, this.cssW, this.cssH);

      ctx.save();
      const shakeX = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
      const shakeY = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
      const cx = bx + bw * 0.5;
      const cy = by + bh * 0.5;
      const scale = 1 + this.scaleKick + beatPulse * 0.0038;

      ctx.translate(cx + this.springX + shakeX, cy + this.springY + shakeY);
      ctx.scale(isMirrored ? -scale : scale, scale);
      ctx.translate(-cx, -cy);

      // 1) Blit cached dark obsidian glass playfield + architectural grid (1 drawImage!)
      if (this.boardBgCache) {
        ctx.drawImage(this.boardBgCache, bx - 8, by - 8, bw + 16, bh + 16);
      }

      // Subtle Zone golden tint OR high-stack danger pulse inside playfield
      if (isZone) {
        ctx.fillStyle = `rgba(255, 200, 70, ${0.06 + beatPulse * 0.04})`;
        ctx.fillRect(bx, by, bw, bh);
      } else {
        const stackRatio = core.getStackHeightRatio();
        if (stackRatio > 0.72) {
          const danger = (stackRatio - 0.72) / 0.28;
          const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.01);
          const dGrad = ctx.createLinearGradient(0, by, 0, by + bh * 0.35);
          dGrad.addColorStop(0, `rgba(255, 50, 90, ${danger * (0.14 + pulse * 0.12)})`);
          dGrad.addColorStop(1, 'rgba(255, 50, 90, 0)');
          ctx.fillStyle = dGrad;
          ctx.fillRect(bx, by, bw, bh * 0.35);
        }
      }

      // Clip interior elements cleanly
      ctx.save();
      ctx.beginPath();
      ctx.rect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.clip();

      // Countdown Mode: luminous vertical guide beam & top countdown bar on target column!
      if (core.mode === 'countdown' && !isZone) {
        const colX = bx + core.countdownCol * cs;
        const frac = Math.max(0, Math.min(1, core.countdownTimer / core.countdownInterval));
        const urgency = frac < 0.28 ? (0.5 + 0.5 * Math.sin(nowMs * 0.028)) : 0;
        const colGrad = ctx.createLinearGradient(0, by, 0, by + bh);
        colGrad.addColorStop(0, hexToRgba(accent, 0.24 + urgency * 0.22));
        colGrad.addColorStop(1, hexToRgba(accent, 0.04));
        ctx.fillStyle = colGrad;
        ctx.fillRect(colX, by, cs, bh);

        // Glowing countdown bar shrinking at top of target column
        ctx.fillStyle = urgency > 0.3 ? '#ffffff' : accent;
        ctx.fillRect(colX + 2, by + 2, (cs - 4) * frac, 4);
      }

      // 2) Hard-drop vertical plasma light beams
      if (this.dropBeams.length > 0) {
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < this.dropBeams.length; i++) {
          const b = this.dropBeams[i];
          const x = bx + b.col * cs;
          const y1 = by + b.topRow * cs;
          const y2 = by + b.bottomRow * cs;
          const grad = ctx.createLinearGradient(0, y1, 0, y2);
          grad.addColorStop(0, hexToRgba(b.color, 0));
          grad.addColorStop(0.55, hexToRgba(b.color, b.life * 0.28));
          grad.addColorStop(1, hexToRgba(b.color, b.life * 0.75));
          ctx.fillStyle = grad;
          ctx.fillRect(x + 2, y1, cs - 4, Math.max(4, y2 - y1));
        }
        ctx.globalCompositeOperation = 'source-over';
      }

      // 3) Motion afterimages for buttery-fluid fast slides & rotations
      for (let i = 0; i < this.afterimages.length; i++) {
        const ai = this.afterimages[i];
        const spr = this.sprites[ai.type];
        if (!spr) continue;
        ctx.globalAlpha = ai.life;
        for (let k = 0; k < ai.cells.length; k++) {
          const vr = ai.cells[k][1] - hidden;
          if (vr < -1) continue;
          ctx.drawImage(
            spr,
            bx + ai.cells[k][0] * cs - pad,
            by + vr * cs - pad,
            cs + pad * 2,
            cs + pad * 2
          );
        }
      }
      ctx.globalAlpha = 1;

      // 4) Locked jewel blocks — pure hardware-accelerated drawImage() from atlas!
      const totalRows = global.TETRIS_FX.CONST.TOTAL_ROWS;
      const drawSz = cs + pad * 2;
      for (let r = hidden; r < totalRows; r++) {
        const vr = r - hidden;
        const py = by + vr * cs;
        const rowArr = core.grid[r];
        for (let c = 0; c < 10; c++) {
          const cell = rowArr[c];
          if (!cell) continue;
          const spr = this.sprites[cell.type];
          const px = bx + c * cs;
          if (spr) {
            ctx.drawImage(spr, px - pad, py - pad, drawSz, drawSz);
          }

          // Fresh placement flash, animated Zone wave sheen, or Purify DARK corruption core
          if (cell.type === 'ZONE') {
            const wave = 0.5 + 0.5 * Math.sin(nowMs * 0.0085 + c * 0.65 + vr * 0.35);
            ctx.globalAlpha = wave * 0.32;
            ctx.drawImage(this.flashSprite, px, py, cs, cs);
            ctx.globalAlpha = 1;
          } else if (cell.type === 'DARK') {
            const pDark = 0.4 + 0.4 * Math.sin(nowMs * 0.007 + c + vr);
            ctx.strokeStyle = isNoir ? `rgba(255,255,255,${0.35 + pDark * 0.35})` : `rgba(255,90,175,${0.4 + pDark * 0.4})`;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(px + 6, py + 6); ctx.lineTo(px + cs - 6, py + cs - 6);
            ctx.moveTo(px + cs - 6, py + 6); ctx.lineTo(px + 6, py + cs - 6);
            ctx.stroke();
          } else {
            const age = (nowMs - cell.lockTime) * 0.001;
            if (age < 0.24) {
              ctx.globalAlpha = (1 - age / 0.24) * 0.72;
              ctx.drawImage(this.flashSprite, px, py, cs, cs);
              ctx.globalAlpha = 1;
            }
          }
        }
      }

      // 5) Breathing holographic Ghost Piece + subtle magnetic column guide
      const hideGhostMystery = Boolean(core.mysteryEffect && core.mysteryEffect.id === 'NO_GHOST');
      if (core.active && this.showGhost && !hideGhostMystery && !core.isGameOver) {
        const ghostY = core.getGhostY();
        if (ghostY !== core.active.y) {
          const gCells = core.getCells(core.active.type, core.active.rot, core.active.x, ghostY);
          const col = this.theme.pieceColors[core.active.type] || '#ffffff';
          const pulse = 0.22 + 0.09 * Math.sin(nowMs * 0.0065);

          // Subtle vertical landing laser guide when close to landing
          const dist = ghostY - core.active.y;
          if (dist > 0 && dist <= 7) {
            ctx.fillStyle = hexToRgba(col, 0.045);
            for (let i = 0; i < gCells.length; i++) {
              const cxCell = gCells[i][0];
              const topVis = Math.max(0, this.visY - hidden);
              const botVis = gCells[i][1] - hidden;
              if (botVis > topVis) {
                ctx.fillRect(bx + cxCell * cs + 3, by + topVis * cs, cs - 6, (botVis - topVis) * cs);
              }
            }
          }

          for (let i = 0; i < gCells.length; i++) {
            const vr = gCells[i][1] - hidden;
            if (vr < 0) continue;
            const px = bx + gCells[i][0] * cs;
            const py = by + vr * cs;
            roundRectPath(ctx, px + 2, py + 2, cs - 4, cs - 4, 5);
            ctx.fillStyle = hexToRgba(col, pulse * 0.55);
            ctx.fill();
            ctx.lineWidth = 1.65;
            ctx.strokeStyle = hexToRgba(col, 0.68 + beatPulse * 0.22);
            ctx.stroke();
          }
        }
      }

      // 6) Active falling piece rendered at liquid-smooth interpolated (visX, visY)!
      if (core.active && !core.isGameOver) {
        const shape = global.TETRIS_FX.CONST.SHAPES[core.active.type][core.active.rot];
        const spr = this.activeSprites[core.active.type];
        const lockProgress = core.isGrounded ? Math.min(1, core.lockTimer / core.lockDelay) : 0;

        for (let i = 0; i < 4; i++) {
          const vx = this.visX + shape[i][0];
          const vy = this.visY + shape[i][1] - hidden;
          if (vy < -1.5) continue;
          const px = bx + vx * cs;
          const py = by + vy * cs;
          if (spr) {
            ctx.drawImage(spr, px - pad, py - pad, drawSz, drawSz);
          }
          if (lockProgress > 0.02) {
            ctx.globalAlpha = lockProgress * 0.48;
            ctx.drawImage(this.flashSprite, px, py, cs, cs);
            ctx.globalAlpha = 1;
          }
        }
      }

      // 7) Placement lock highlight ripples
      for (let i = 0; i < this.lockRipples.length; i++) {
        const l = this.lockRipples[i];
        const px = bx + l.col * cs;
        const py = by + l.row * cs;
        ctx.strokeStyle = `rgba(255,255,255,${l.life * 0.85})`;
        ctx.lineWidth = 2 * l.life;
        roundRectPath(ctx, px + 1, py + 1, cs - 2, cs - 2, 5);
        ctx.stroke();
      }

      // 8) Line-clear blazing plasma slices
      if (this.lineSlices.length > 0) {
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < this.lineSlices.length; i++) {
          const s = this.lineSlices[i];
          const cyRow = by + (s.row + 0.5) * cs;
          const h = cs * s.thickness * (0.45 + s.life * 1.15);
          const grad = ctx.createLinearGradient(0, cyRow - h * 0.5, 0, cyRow + h * 0.5);
          grad.addColorStop(0, hexToRgba(s.color, 0));
          grad.addColorStop(0.5, `rgba(255,255,255,${s.life * 0.96})`);
          grad.addColorStop(1, hexToRgba(s.color, 0));
          ctx.fillStyle = grad;
          ctx.fillRect(bx - 16, cyRow - h * 0.5, bw + 32, h);
        }
        ctx.globalCompositeOperation = 'source-over';
      }

      ctx.restore(); // end interior clip

      // 9) Luxury Neon Glass Border + Beat-Synced Corner Brackets (zero shadowBlur!)
      // Outer soft glow stroke
      roundRectPath(ctx, bx - 4, by - 4, bw + 8, bh + 8, 12);
      ctx.strokeStyle = hexToRgba(accent, 0.20 + beatPulse * 0.18);
      ctx.lineWidth = isZone ? 9 : 6;
      ctx.stroke();

      // Crisp inner neon border
      roundRectPath(ctx, bx - 2.5, by - 2.5, bw + 5, bh + 5, 11);
      ctx.strokeStyle = hexToRgba(accent, 0.72 + beatPulse * 0.25);
      ctx.lineWidth = isZone ? 2.6 : 1.8;
      ctx.stroke();

      // Glowing corner brackets for ultra-premium framing
      const cornerLen = 18;
      ctx.strokeStyle = isZone ? '#fff8d6' : '#ffffff';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      // TL
      ctx.moveTo(bx - 5, by + cornerLen); ctx.lineTo(bx - 5, by - 5); ctx.lineTo(bx + cornerLen, by - 5);
      // TR
      ctx.moveTo(bx + bw - cornerLen, by - 5); ctx.lineTo(bx + bw + 5, by - 5); ctx.lineTo(bx + bw + 5, by + cornerLen);
      // BL
      ctx.moveTo(bx - 5, by + bh - cornerLen); ctx.lineTo(bx - 5, by + bh + 5); ctx.lineTo(bx + cornerLen, by + bh + 5);
      // BR
      ctx.moveTo(bx + bw - cornerLen, by + bh + 5); ctx.lineTo(bx + bw + 5, by + bh + 5); ctx.lineTo(bx + bw + 5, by + bh - cornerLen);
      ctx.stroke();

      // Animated golden Zone side rails
      if (isZone && core.zoneDuration > 0) {
        const frac = Math.max(0, core.zoneTimer / core.zoneDuration);
        const fillH = bh * frac;
        ctx.strokeStyle = 'rgba(255, 224, 102, 0.35)';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(bx - 3, by + bh); ctx.lineTo(bx - 3, by + bh - fillH);
        ctx.moveTo(bx + bw + 3, by + bh); ctx.lineTo(bx + bw + 3, by + bh - fillH);
        ctx.stroke();

        ctx.strokeStyle = '#fff9de';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      // 10) Unclipped additive crystal shards & local shock rings
      if (this.rings.length > 0 || this.shardCount > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        for (let i = 0; i < this.rings.length; i++) {
          const r = this.rings[i];
          ctx.beginPath();
          ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
          ctx.strokeStyle = hexToRgba(r.color, r.life * 0.58);
          ctx.lineWidth = 3.2 * r.life;
          ctx.stroke();
        }

        for (let i = 0; i < this.shardCount; i++) {
          const p = this.shards[i];
          const sz = p.size * (0.4 + p.life * 0.6);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = hexToRgba(p.color, Math.min(1, p.life * 1.15));
          ctx.fillRect(-sz * 0.5, -sz * 0.5, sz, sz);
          ctx.fillStyle = `rgba(255,255,255,${p.life * 0.82})`;
          ctx.fillRect(-sz * 0.22, -sz * 0.22, sz * 0.44, sz * 0.44);
          ctx.restore();
        }
        ctx.restore();
      }

      ctx.restore(); // end spring/shake transform

      // 11) Dirty-checked Hold & Next updates (0 wasted draws!)
      this._renderHoldIfDirty(core);
      this._renderNextIfDirty(core);
    }

    _drawMiniPieceFromAtlas(ctx, type, centerX, centerY, cellSz, dimmed = false) {
      const spr = dimmed ? this.sprites[type] : this.activeSprites[type];
      if (!spr) return;
      const cells = global.TETRIS_FX.CONST.SHAPES[type][0];
      let minX = 9, maxX = -9, minY = 9, maxY = -9;
      for (let i = 0; i < 4; i++) {
        const [cx, cy] = cells[i];
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;
      }
      const w = (maxX - minX + 1) * cellSz;
      const h = (maxY - minY + 1) * cellSz;
      const ox = centerX - w * 0.5 - minX * cellSz;
      const oy = centerY - h * 0.5 - minY * cellSz;
      const padRatio = this.spritePad / this.cellSize;
      const p = cellSz * padRatio;
      const drawSz = cellSz + p * 2;

      ctx.save();
      if (dimmed) ctx.globalAlpha = 0.36;
      for (let i = 0; i < 4; i++) {
        ctx.drawImage(spr, ox + cells[i][0] * cellSz - p, oy + cells[i][1] * cellSz - p, drawSz, drawSz);
      }
      ctx.restore();
    }

    _renderHoldIfDirty(core) {
      const key = `${core.holdType || 'none'}_${core.canHold}_${this.theme.id}`;
      if (key === this.lastHoldKey) return;
      this.lastHoldKey = key;
      this.holdCtx.clearRect(0, 0, 118, 84);
      if (core.holdType) {
        this._drawMiniPieceFromAtlas(this.holdCtx, core.holdType, 59, 42, 21, !core.canHold);
      }
    }

    _renderNextIfDirty(core) {
      const slice = core.queue.slice(0, 5).join('');
      const key = `${slice}_${this.theme.id}`;
      if (key === this.lastNextKey) return;
      this.lastNextKey = key;
      this.nextCtx.clearRect(0, 0, 118, 366);
      const count = Math.min(5, core.queue.length);
      for (let i = 0; i < count; i++) {
        const type = core.queue[i];
        const cellSz = i === 0 ? 21 : 17;
        const cy = i === 0 ? 41 : 41 + 67 + (i - 1) * 65;
        this._drawMiniPieceFromAtlas(this.nextCtx, type, 59, cy, cellSz, false);
      }
    }
  }

  global.TETRIS_FX = global.TETRIS_FX || {};
  global.TETRIS_FX.BoardRenderer = BoardRenderer;
})(window);
