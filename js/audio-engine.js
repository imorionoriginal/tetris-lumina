/**
 * TETRIS LUMINA — Studio-Grade Synesthetic Web Audio Engine
 * Features:
 *  - Analog tape warmth saturation + master glue compression
 *  - Stereo imaging (column-mapped StereoPannerNode on every piece move/rotate/drop!)
 *  - Concert-hall algorithmic stereo reverb + synced ping-pong stereo delay
 *  - Sidechain-style kick ducking for hypnotic modern electronic groove
 *  - FM crystal bells/kalimba, lush detuned super-pads, punchy 808 kick, crisp snare/clap
 *  - Scale-locked musical gameplay SFX & delicate minimal UI micro-sounds
 */
(function (global) {
  'use strict';

  function midiToFreq(midi) {
    if (!Number.isFinite(midi)) return 440;
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    return Number.isFinite(f) ? Math.max(20, Math.min(18000, f)) : 440;
  }

  function forceStereo(node) {
    try {
      node.channelCount = 2;
      node.channelCountMode = 'explicit';
    } catch (_) {}
    return node;
  }

  function makeWarmCurve(amount = 14) {
    const samples = 1024;
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = Math.tanh(x * (1 + amount * 0.04)) / Math.tanh(1 + amount * 0.04);
    }
    return curve;
  }

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.initialized = false;
      this.muted = false;
      this.musicVolume = 0.58;
      this.sfxVolume = 0.80;

      this.theme = global.TETRIS_FX.THEMES[0];
      this.intensity = 0.25;
      this.level = 1;
      this.placementBpmBoost = 0; // Instant tempo surge on every placed block!
      this.lastSchedulerTick = 0;
      this.inZone = false;
      this.isPlayingMusic = false;

      // Sequencer state
      this.stepIndex = 0;
      this.nextStepTime = 0;
      this.schedulerTimer = null;
      this.lastBeatTime = 0;
      this.currentBarChord = [0, 3, 7, 10];

      // Graph nodes
      this.masterGain = null;
      this.musicBus = null;
      this.duckBus = null;
      this.sfxBus = null;
      this.zoneFilter = null;
      this.reverbSend = null;
      this.delaySend = null;
      this.noiseBuffer = null;
      this.hasPanner = false;
    }

    init() {
      if (this.initialized) {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume();
        }
        return;
      }

      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      const ctx = this.ctx;
      this.hasPanner = typeof ctx.createStereoPanner === 'function';

      // Master bus compressor + subtle warm tape saturation
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -13;
      compressor.knee.value = 16;
      compressor.ratio.value = 4.2;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.15;

      const warmth = ctx.createWaveShaper();
      warmth.curve = makeWarmCurve(10);
      warmth.oversample = '2x';

      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.94;

      // Dynamic Zone / Pause filter (explicit 2ch stereo prevents channel-switch glitches!)
      this.zoneFilter = forceStereo(ctx.createBiquadFilter());
      this.zoneFilter.type = 'lowpass';
      this.zoneFilter.frequency.value = 19000;
      this.zoneFilter.Q.value = 0.9;

      this.musicBus = forceStereo(ctx.createGain());
      this.musicBus.gain.value = this.musicVolume;

      // Sidechain-style ducking bus for pads & bass on kick hits
      this.duckBus = forceStereo(ctx.createGain());
      this.duckBus.gain.value = 1.0;

      this.sfxBus = forceStereo(ctx.createGain());
      this.sfxBus.gain.value = this.sfxVolume;

      // Concert-Hall Lush Stereo Reverb (early reflections + smooth shimmer tail)
      const convolver = ctx.createConvolver();
      convolver.buffer = this._createLushReverbImpulse(3.1, 2.5);
      this.reverbSend = forceStereo(ctx.createGain());
      this.reverbSend.gain.value = 0.38;
      const revHp = forceStereo(ctx.createBiquadFilter());
      revHp.type = 'highpass';
      revHp.frequency.value = 240;
      const revLp = forceStereo(ctx.createBiquadFilter());
      revLp.type = 'lowpass';
      revLp.frequency.value = 4600;

      // Ping-Pong Stereo Delay
      const delayL = forceStereo(ctx.createDelay(1.0));
      const delayR = forceStereo(ctx.createDelay(1.0));
      delayL.delayTime.value = 0.25;
      delayR.delayTime.value = 0.375;
      const fbL = forceStereo(ctx.createGain());
      const fbR = forceStereo(ctx.createGain());
      fbL.gain.value = 0.30;
      fbR.gain.value = 0.30;
      const delayOut = forceStereo(ctx.createGain());
      delayOut.gain.value = 0.24;
      const delayFilter = forceStereo(ctx.createBiquadFilter());
      delayFilter.type = 'bandpass';
      delayFilter.frequency.value = 1850;
      delayFilter.Q.value = 0.65;

      this.delaySend = forceStereo(ctx.createGain());
      this.delaySend.gain.value = 0.28;

      // Wire routing
      this.duckBus.connect(this.musicBus);
      this.musicBus.connect(this.zoneFilter);
      this.zoneFilter.connect(warmth);
      warmth.connect(compressor);

      this.sfxBus.connect(compressor);

      this.reverbSend.connect(convolver);
      convolver.connect(revHp);
      revHp.connect(revLp);
      revLp.connect(compressor);

      this.delaySend.connect(delayFilter);
      delayFilter.connect(delayL);
      delayFilter.connect(delayR);
      delayL.connect(fbL);
      fbL.connect(delayR);
      delayR.connect(fbR);
      fbR.connect(delayL);
      delayL.connect(delayOut);
      delayR.connect(delayOut);
      delayOut.connect(compressor);

      compressor.connect(this.masterGain);
      this.masterGain.connect(ctx.destination);

      this.noiseBuffer = this._createNoiseBuffer(1.6);
      this.initialized = true;
    }

    _createLushReverbImpulse(duration, decay) {
      const ctx = this.ctx;
      const rate = ctx.sampleRate;
      const length = Math.floor(rate * duration);
      const impulse = ctx.createBuffer(2, length, rate);
      for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        let prev = 0;
        for (let i = 0; i < length; i++) {
          const t = i / length;
          const env = Math.pow(1 - t, decay);
          const fade = Math.min(1, i / (rate * 0.025));
          // Gentle one-pole smoothing for silky dark-hall sheen
          const white = Math.random() * 2 - 1;
          prev = prev * 0.42 + white * 0.58;
          data[i] = prev * env * fade;
        }
      }
      return impulse;
    }

    _createNoiseBuffer(duration) {
      const ctx = this.ctx;
      const length = Math.floor(ctx.sampleRate * duration);
      const buf = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buf;
    }

    _connectWithPan(node, target, pan = 0, sendReverb = 0, sendDelay = 0) {
      let out = node;
      if (this.hasPanner) {
        const p = this.ctx.createStereoPanner();
        const safePan = Number.isFinite(pan) ? Math.max(-0.85, Math.min(0.85, pan)) : 0;
        p.pan.value = safePan;
        node.connect(p);
        out = p;
      }
      out.connect(target);
      if (sendReverb > 0) {
        const g = forceStereo(this.ctx.createGain());
        g.gain.value = sendReverb;
        out.connect(g);
        g.connect(this.reverbSend);
      }
      if (sendDelay > 0) {
        const g = forceStereo(this.ctx.createGain());
        g.gain.value = sendDelay;
        out.connect(g);
        g.connect(this.delaySend);
      }
    }

    setTheme(theme) {
      this.theme = theme;
    }

    setIntensity(value) {
      this.intensity = Math.max(0.1, Math.min(1.0, value));
    }

    setLevel(level) {
      this.level = Math.max(1, level);
    }

    /**
     * Instant tempo rush every time a block is placed!
     * Stacks smoothly when playing fast and decays naturally back to level tempo.
     */
    triggerPlacementRush(wasHardDrop = false) {
      const add = wasHardDrop ? 18 : 13;
      this.placementBpmBoost = Math.min(44, this.placementBpmBoost + add);

      // Pull next scheduled step slightly closer so the speedup feels IMMEDIATE!
      if (this.initialized && this.ctx && this.isPlayingMusic) {
        const now = this.ctx.currentTime;
        const newSixteenth = 60 / this.getCurrentBpm() / 4;
        if (this.nextStepTime > now + newSixteenth) {
          this.nextStepTime = now + newSixteenth * 0.85;
        }
      }
    }

    getCurrentBpm() {
      const base = this.theme.music.bpm;
      const levelBoost = Math.min(68, (this.level - 1) * 5.8);
      const dynamicBpm = base + levelBoost + this.intensity * 6 + this.placementBpmBoost;
      return this.inZone ? dynamicBpm * 0.72 : dynamicBpm;
    }

    setVolumes(musicVol, sfxVol) {
      this.musicVolume = musicVol;
      this.sfxVolume = sfxVol;
      if (this.initialized && this.ctx) {
        const now = this.ctx.currentTime;
        this.musicBus.gain.setTargetAtTime(musicVol, now, 0.04);
        this.sfxBus.gain.setTargetAtTime(sfxVol, now, 0.04);
      }
    }

    setMuted(muted) {
      this.muted = muted;
      if (this.initialized && this.ctx) {
        this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.94, this.ctx.currentTime, 0.03);
      }
    }

    setZoneState(active) {
      this.inZone = active;
      if (!this.initialized || !this.ctx) return;
      const now = this.ctx.currentTime;
      if (active) {
        this.zoneFilter.frequency.cancelScheduledValues(now);
        this.zoneFilter.frequency.setTargetAtTime(440, now, 0.14);
        this.zoneFilter.Q.setTargetAtTime(2.6, now, 0.14);
      } else {
        this.zoneFilter.frequency.cancelScheduledValues(now);
        this.zoneFilter.frequency.setTargetAtTime(19000, now, 0.11);
        this.zoneFilter.Q.setTargetAtTime(0.9, now, 0.11);
      }
    }

    setPaused(paused) {
      if (!this.initialized || !this.ctx) return;
      const now = this.ctx.currentTime;
      const targetFreq = paused ? 520 : (this.inZone ? 440 : 19000);
      this.zoneFilter.frequency.setTargetAtTime(targetFreq, now, 0.08);
    }

    startMusic() {
      this.init();
      if (!this.initialized || this.isPlayingMusic) return;
      this.isPlayingMusic = true;
      this.stepIndex = 0;
      this.placementBpmBoost = 0;
      this.lastSchedulerTick = this.ctx.currentTime;
      this.nextStepTime = this.ctx.currentTime + 0.05;
      this.schedulerTimer = setInterval(() => this._scheduleLoop(), 22);
    }

    stopMusic() {
      this.isPlayingMusic = false;
      if (this.schedulerTimer) {
        clearInterval(this.schedulerTimer);
        this.schedulerTimer = null;
      }
    }

    getBeatPulse() {
      if (!this.initialized || !this.ctx || !this.isPlayingMusic) return 0;
      const dt = Math.max(0, this.ctx.currentTime - this.lastBeatTime);
      const bpm = this.getCurrentBpm();
      const beatDur = 60 / bpm;
      const decay = Math.exp(-dt * 7.2);
      return Math.max(0, Math.min(1, decay * (dt < beatDur ? 1 : 0.2)));
    }

    _scheduleLoop() {
      if (!this.isPlayingMusic || !this.ctx) return;
      const now = this.ctx.currentTime;
      const dt = Math.min(0.1, Math.max(0, now - this.lastSchedulerTick));
      this.lastSchedulerTick = now;

      // Smoothly decay the instant placement BPM surge back to level tempo
      if (this.placementBpmBoost > 0.05) {
        this.placementBpmBoost *= Math.exp(-dt * 2.15);
      } else {
        this.placementBpmBoost = 0;
      }

      const lookahead = 0.095;
      while (this.nextStepTime < now + lookahead) {
        const effBpm = this.getCurrentBpm();
        this._scheduleStep(this.stepIndex, this.nextStepTime, effBpm);
        const sixteenth = 60 / effBpm / 4;
        this.nextStepTime += sixteenth;
        this.stepIndex = (this.stepIndex + 1) % 64;
      }
    }

    _scheduleStep(step, time, effBpm) {
      const m = this.theme.music;
      const bar = Math.floor(step / 16);
      const stepInBar = step % 16;
      const chord = m.chords[bar % m.chords.length];
      this.currentBarChord = chord;
      const root = m.rootMidi;
      const beatDur = 60 / (effBpm || m.bpm);

      if (stepInBar % 4 === 0) {
        this.lastBeatTime = time;
      }

      // 1. Lush warm evolving super-pad at start of each bar
      if (stepInBar === 0) {
        this._playLushPad(chord.map(n => root + 12 + n), time, beatDur * 4.15);
      }

      // 2. Deep 808 kick + subtle sidechain ducking
      if (m.kickPattern[stepInBar]) {
        const kickVol = this.inZone ? 0.13 : (0.28 + this.intensity * 0.18);
        this._playKick(time, kickVol);
        if (!this.inZone) {
          this.duckBus.gain.cancelScheduledValues(time);
          this.duckBus.gain.setValueAtTime(0.72, time);
          this.duckBus.gain.exponentialRampToValueAtTime(1.0, time + beatDur * 0.48);
        }
      }

      // 3. Soft organic rim/clap groove on beats 2 & 4 as energy rises
      if (!this.inZone && (stepInBar === 4 || stepInBar === 12) && this.intensity > 0.36) {
        this._playSoftClap(time, (this.intensity - 0.3) * 0.14);
      }

      // 4. Airy stereo hi-hat groove
      if (!this.inZone && m.hatPattern[stepInBar] && this.intensity > 0.16) {
        const accent = stepInBar % 4 === 2 ? 0.075 : 0.038;
        const pan = (stepInBar % 2 === 0 ? -0.22 : 0.22);
        this._playHat(time, accent * (0.45 + this.intensity * 0.65), pan);
      }

      // 5. Warm round sub-bass
      if (m.bassPattern[stepInBar]) {
        const bassNote = root + chord[0] - 12;
        this._playBass(bassNote, time, 0.24, this.inZone ? 0.15 : 0.25);
      }

      // 6. Crystalline FM Bell / Kalimba Arpeggio with subtle stereo movement
      if (stepInBar % 2 === 0 && (this.intensity > 0.22 || this.inZone)) {
        const arpIdx = m.arpPattern[(stepInBar / 2) % m.arpPattern.length];
        const scaleNote = m.scale[arpIdx % m.scale.length];
        const arpMidi = root + 12 + scaleNote;
        const vol = this.inZone ? 0.085 : (0.045 + this.intensity * 0.068);
        const pan = Math.sin(step * 0.65) * 0.45;
        this._playFMPluck(arpMidi, time, vol, pan, 0.28);
      }

      // 7. Expressive floating top melody sparkle on high intensity!
      if (!this.inZone && this.intensity > 0.58 && (stepInBar === 0 || stepInBar === 6 || stepInBar === 10)) {
        const deg = (bar * 2 + Math.floor(stepInBar / 3)) % m.scale.length;
        const melodyMidi = root + 24 + m.scale[deg];
        this._playFMPluck(melodyMidi, time, (this.intensity - 0.5) * 0.09, Math.cos(step) * 0.5, 0.55);
      }
    }

    _playLushPad(midis, time, duration) {
      const ctx = this.ctx;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      const maxF = this.theme.music.padFilter;
      filter.frequency.setValueAtTime(maxF * 0.52, time);
      filter.frequency.linearRampToValueAtTime(maxF * 1.1, time + duration * 0.48);
      filter.frequency.linearRampToValueAtTime(maxF * 0.48, time + duration);
      filter.Q.value = 0.7;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.052, time + 0.42);
      env.gain.setValueAtTime(0.046, time + duration - 0.55);
      env.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      filter.connect(env);
      env.connect(this.duckBus);
      env.connect(this.reverbSend);

      for (let i = 0; i < midis.length; i++) {
        const freq = midiToFreq(midis[i]);
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        osc1.type = 'triangle';
        osc2.type = 'sawtooth';
        osc1.frequency.setValueAtTime(freq, time);
        osc2.frequency.setValueAtTime(freq, time);
        osc1.detune.setValueAtTime(-7 + i * 2, time);
        osc2.detune.setValueAtTime(7 - i * 2, time);

        const mix2 = ctx.createGain();
        mix2.gain.value = 0.28; // subtle analog saw warmth
        osc1.connect(filter);
        osc2.connect(mix2);
        mix2.connect(filter);

        osc1.start(time);
        osc2.start(time);
        osc1.stop(time + duration + 0.06);
        osc2.stop(time + duration + 0.06);
      }
    }

    // 2-Operator FM Crystalline Bell / Kalimba Pluck
    _playFMPluck(midi, time, gainAmount, pan = 0, duration = 0.34, targetBus = null) {
      const ctx = this.ctx;
      const freq = midiToFreq(midi);

      const carrier = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      const env = ctx.createGain();

      carrier.type = 'sine';
      mod.type = 'sine';
      carrier.frequency.setValueAtTime(freq, time);
      mod.frequency.setValueAtTime(freq * 2.0, time); // bright octave harmonic

      modGain.gain.setValueAtTime(freq * 1.4, time);
      modGain.gain.exponentialRampToValueAtTime(0.01, time + duration * 0.45);

      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(gainAmount, time + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(env);

      this._connectWithPan(env, targetBus || this.duckBus, pan, 0.42, 0.35);

      carrier.start(time);
      mod.start(time);
      carrier.stop(time + duration + 0.04);
      mod.stop(time + duration + 0.04);
    }

    _playKick(time, gainAmount) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(142, time);
      osc.frequency.exponentialRampToValueAtTime(44, time + 0.075);
      osc.frequency.exponentialRampToValueAtTime(30, time + 0.24);

      gain.gain.setValueAtTime(gainAmount, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.26);

      osc.connect(gain);
      gain.connect(this.musicBus);
      osc.start(time);
      osc.stop(time + 0.28);
    }

    _playSoftClap(time, gainAmount) {
      if (!this.noiseBuffer) return;
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1350, time);
      bp.Q.value = 1.4;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(gainAmount, time + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);

      src.connect(bp);
      bp.connect(gain);
      this._connectWithPan(gain, this.musicBus, 0, 0.35, 0);
      src.start(time);
      src.stop(time + 0.16);
    }

    _playHat(time, gainAmount, pan = 0) {
      if (!this.noiseBuffer) return;
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(8200, time);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(gainAmount, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.042);

      src.connect(hp);
      hp.connect(gain);
      this._connectWithPan(gain, this.musicBus, pan, 0.12, 0);
      src.start(time);
      src.stop(time + 0.055);
    }

    _playBass(midi, time, duration, gainAmount) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      const freq = midiToFreq(midi);
      osc.type = 'sawtooth';
      sub.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);
      sub.frequency.setValueAtTime(freq, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(380, time);
      filter.frequency.exponentialRampToValueAtTime(125, time + duration);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(gainAmount, time + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      osc.connect(filter);
      sub.connect(gain);
      filter.connect(gain);
      gain.connect(this.duckBus);

      osc.start(time);
      sub.start(time);
      osc.stop(time + duration + 0.04);
      sub.stop(time + duration + 0.04);
    }

    // ==================== SYNESTHETIC GAMEPLAY & UI SFX ====================

    _getScaleNote(degreeOffset, octaveOffset = 1) {
      const scale = this.theme.music.scale;
      const len = scale.length;
      const degInt = Number.isFinite(degreeOffset) ? Math.round(degreeOffset) : 0;
      const idx = ((degInt % len) + len) % len;
      const extraOct = Math.floor(degInt / len);
      return this.theme.music.rootMidi + (octaveOffset + extraOct) * 12 + scale[idx];
    }

    _colToPan(col) {
      const c = Number.isFinite(col) ? col : 4.5;
      return Math.max(-0.8, Math.min(0.8, ((c / 9) * 2 - 1) * 0.62));
    }

    // Delicate crystal UI micro-click
    playUiClick(high = false) {
      this.init();
      if (!this.initialized || this.muted) return;
      const now = this.ctx.currentTime;
      const midi = this._getScaleNote(high ? 5 : 2, 2);
      this._playFMPluck(midi, now, 0.065, 0, 0.12, this.sfxBus);
    }

    // Column-panned velvet marimba/kalimba move tick!
    playMove(col = 5) {
      this.init();
      if (!this.initialized || this.muted) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const colInt = Number.isFinite(col) ? Math.round(col) : 4;
      const midi = this._getScaleNote(((colInt % 5) + 5) % 5, 2);
      const freq = midiToFreq(midi);
      const pan = this._colToPan(col);

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.006, now + 0.04);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.068, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.068);

      osc.connect(gain);
      this._connectWithPan(gain, this.sfxBus, pan, 0.16, 0);
      osc.start(now);
      osc.stop(now + 0.078);
    }

    // Subtle soft tactile wall edge thud
    playWallBump(dx = 1) {
      this.init();
      if (!this.initialized || this.muted) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.045);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
      osc.connect(gain);
      this._connectWithPan(gain, this.sfxBus, dx * 0.55, 0, 0);
      osc.start(now);
      osc.stop(now + 0.065);
    }

    // Shimmering FM harmonic chime on rotation (extra celestial flourish on T-Spin!)
    playRotate(isTSpinSetup = false, col = 5) {
      this.init();
      if (!this.initialized || this.muted) return;
      const now = this.ctx.currentTime;
      const pan = this._colToPan(col);
      const degrees = isTSpinSetup ? [4, 7, 9, 11] : [2, 5];

      degrees.forEach((deg, idx) => {
        this._playFMPluck(
          this._getScaleNote(deg, 2),
          now + idx * 0.022,
          isTSpinSetup ? 0.10 : 0.072,
          pan,
          isTSpinSetup ? 0.34 : 0.18,
          this.sfxBus
        );
      });
    }

    playSoftDrop(col = 5) {
      this.init();
      if (!this.initialized || this.muted) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(this._getScaleNote(0, 1)), now);
      gain.gain.setValueAtTime(0.036, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);
      osc.connect(gain);
      this._connectWithPan(gain, this.sfxBus, this._colToPan(col), 0.08, 0);
      osc.start(now);
      osc.stop(now + 0.042);
    }

    // Layered signature Hard Drop: velvet air-whoosh + tight deep sub + harmonic glass sparkle!
    playHardDrop(col = 5) {
      this.init();
      if (!this.initialized || this.muted) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const pan = this._colToPan(col);

      // 1. Tight warm sub impact
      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(155, now);
      sub.frequency.exponentialRampToValueAtTime(36, now + 0.105);
      subG.gain.setValueAtTime(0.32, now);
      subG.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
      sub.connect(subG);
      this._connectWithPan(subG, this.sfxBus, pan * 0.4, 0, 0);
      sub.start(now);
      sub.stop(now + 0.17);

      // 2. Subtle filtered air snap
      if (this.noiseBuffer) {
        const ns = ctx.createBufferSource();
        ns.buffer = this.noiseBuffer;
        const lp = ctx.createBiquadFilter();
        lp.type = 'bandpass';
        lp.frequency.setValueAtTime(2200, now);
        lp.frequency.exponentialRampToValueAtTime(600, now + 0.06);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.065, now);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
        ns.connect(lp);
        lp.connect(ng);
        this._connectWithPan(ng, this.sfxBus, pan, 0.15, 0);
        ns.start(now);
        ns.stop(now + 0.08);
      }

      // 3. Crystalline FM chime locked to active chord
      const chordRoot = this.currentBarChord[0] || 0;
      const midi = this.theme.music.rootMidi + 24 + chordRoot + 7;
      this._playFMPluck(midi, now, 0.09, pan, 0.24, this.sfxBus);
    }

    playLock(col = 5) {
      this.init();
      if (!this.initialized || this.muted) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(104, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.065);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
      osc.connect(gain);
      this._connectWithPan(gain, this.sfxBus, this._colToPan(col) * 0.5, 0, 0);
      osc.start(now);
      osc.stop(now + 0.085);
    }

    playHold() {
      this.init();
      if (!this.initialized || this.muted) return;
      const now = this.ctx.currentTime;
      this._playFMPluck(this._getScaleNote(0, 2), now, 0.075, -0.4, 0.18, this.sfxBus);
      this._playFMPluck(this._getScaleNote(4, 2), now + 0.032, 0.085, -0.2, 0.24, this.sfxBus);
    }

    // Euphoric stereo chord bloom + rising crystal arpeggio + sub drop on Tetris/T-Spin
    playLineClear(lines, combo = 0, isTSpin = false, isBackToBack = false) {
      this.init();
      if (!this.initialized || this.muted) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const shift = Math.min(combo, 12);
      const count = Math.min(lines + (isTSpin ? 3 : 2), 8);

      for (let i = 0; i < count; i++) {
        const t = now + i * 0.034;
        const midi = this._getScaleNote(shift + i * 2, lines >= 4 ? 2 : 1);
        const pan = ((i / Math.max(1, count - 1)) * 2 - 1) * 0.65;
        const amp = (lines >= 4 || isTSpin ? 0.14 : 0.105) * (isBackToBack ? 1.15 : 1.0);
        this._playFMPluck(midi, t, amp, pan, lines >= 4 ? 0.78 : 0.46, this.sfxBus);
      }

      // Warm harmonic chord swell behind big clears
      if (lines >= 3 || isTSpin) {
        const sub = ctx.createOscillator();
        const subG = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(118, now);
        sub.frequency.exponentialRampToValueAtTime(32, now + 0.46);
        subG.gain.setValueAtTime(lines >= 4 || isTSpin ? 0.36 : 0.24, now);
        subG.gain.exponentialRampToValueAtTime(0.0001, now + 0.56);
        sub.connect(subG);
        subG.connect(this.sfxBus);
        sub.start(now);
        sub.stop(now + 0.62);
      }
    }

    playZoneStart() {
      this.init();
      if (!this.initialized || this.muted) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // Time-freeze bass dive
      const dive = ctx.createOscillator();
      const dG = ctx.createGain();
      dive.type = 'sine';
      dive.frequency.setValueAtTime(480, now);
      dive.frequency.exponentialRampToValueAtTime(52, now + 0.58);
      dG.gain.setValueAtTime(0.24, now);
      dG.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
      dive.connect(dG);
      dG.connect(this.sfxBus);
      dive.start(now);
      dive.stop(now + 0.76);

      // Celestial golden angelic bell halo
      [0, 2, 4, 7, 9, 12].forEach((deg, idx) => {
        const pan = (idx % 2 === 0 ? -1 : 1) * 0.45;
        this._playFMPluck(this._getScaleNote(deg, 2), now + idx * 0.042, 0.11, pan, 1.35, this.sfxBus);
      });
    }

    playZoneFinish(totalLines) {
      this.init();
      if (!this.initialized || this.muted) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // Supernova cathedral sub drop
      const sub = ctx.createOscillator();
      const subG = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(160, now);
      sub.frequency.exponentialRampToValueAtTime(28, now + 0.72);
      subG.gain.setValueAtTime(0.44, now);
      subG.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
      sub.connect(subG);
      subG.connect(this.sfxBus);
      sub.start(now);
      sub.stop(now + 0.95);

      const notes = totalLines >= 8 ? [0, 2, 4, 5, 7, 9, 11, 12, 14] : [0, 2, 4, 7, 9, 12];
      notes.forEach((deg, idx) => {
        const pan = ((idx / (notes.length - 1)) * 2 - 1) * 0.72;
        this._playFMPluck(this._getScaleNote(deg, 2), now + idx * 0.028, 0.135, pan, 1.25, this.sfxBus);
      });
    }

    playLevelUp() {
      this.init();
      if (!this.initialized || this.muted) return;
      const now = this.ctx.currentTime;
      [0, 2, 4, 7, 11].forEach((deg, idx) => {
        this._playFMPluck(this._getScaleNote(deg, 2), now + idx * 0.05, 0.11, (idx - 2) * 0.25, 0.65, this.sfxBus);
      });
    }

    playGameOver() {
      this.init();
      if (!this.initialized || this.muted) return;
      const now = this.ctx.currentTime;
      [7, 4, 2, 0, -3].forEach((deg, idx) => {
        this._playFMPluck(this._getScaleNote(deg, 1), now + idx * 0.11, 0.11, 0, 0.65, this.sfxBus);
      });
    }
  }

  global.TETRIS_FX = global.TETRIS_FX || {};
  global.TETRIS_FX.AudioEngine = AudioEngine;
})(window);
