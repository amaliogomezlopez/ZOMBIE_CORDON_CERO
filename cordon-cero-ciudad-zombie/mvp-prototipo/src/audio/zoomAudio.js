/**
 * Motor de audio espacial basado en grabaciones reales CC0 1.0 (./assets/audio/).
 * Mantiene el mezclado dinámico por zoom (zoom_t: 0 micro -> 1 macro), modo FPV,
 * paneo estéreo real, atenuación/absorción por distancia y reverb urbana de calle.
 */

import { StreetAmbience, seamlessLoop } from './ambience.js';
import { buildSpecialistBanks } from './specialists.js';
import { sceneSound } from './scenes.js';

const VOLUME_STORAGE_KEY = 'cordon_cero_volume';

function loadSavedVolume() {
  try {
    if (typeof localStorage === 'undefined') return 1.0;
    const raw = localStorage.getItem(VOLUME_STORAGE_KEY);
    if (raw === null || raw === '') return 1.0;
    const num = Number(raw);
    if (!Number.isFinite(num)) return 1.0;
    return Math.max(0, Math.min(1, num));
  } catch {
    return 1.0;
  }
}

const GUN_MIX = {
  rifle: { gap: 0.055, volume: 0.42, echo: 0.22 },
  pistol: { gap: 0.072, volume: 0.35, echo: 0.18 },
  mg: { gap: 0.068, volume: 0.44, echo: 0.28 },
  dmr: { gap: 0.095, volume: 0.56, echo: 0.36 },
  heavy: { gap: 0.14, volume: 0.68, echo: 0.38 },
  rail: { gap: 0.16, volume: 0.74, echo: 0.46 },
  pyro: { gap: 0.22, volume: 0.34, echo: 0.15 },
};

const WEAPON_BANK = { MG: 'mg', TAC: 'dmr', ING: 'pistol', MED: 'pistol', HVY: 'heavy', EXO: 'rail', PYRO: 'pyro' };

const SAMPLE_BANKS = {
  rain: ['loop_rain.mp3'],
  fire: ['loop_fire.mp3'],
  rotor: ['loop_rotor.mp3'],
  engine: ['loop_engine.mp3'],
  deploy: ['deploy.mp3'],
  flamethrower: ['flamethrower.mp3'],
  siren: ['siren.mp3'],
  brass: ['brass_1.mp3', 'brass_2.mp3'],
  step: ['step_1.mp3', 'step_2.mp3', 'step_3.mp3'],
  reload: ['reload.mp3'],
  break: ['break.mp3'],
  infected: ['infected_1.mp3', 'infected_2.mp3', 'infected_3.mp3'],
  brute: ['brute.mp3'],
  maul: ['maul.mp3'],
  rifle: ['shot_rifle_1.mp3', 'shot_rifle_2.mp3', 'shot_rifle_3.mp3'],
  pistol: ['shot_pistol_1.mp3', 'shot_pistol_2.mp3'],
  dmr: ['shot_dmr_1.mp3', 'shot_dmr_2.mp3'],
  mg: ['shot_mg_1.mp3', 'shot_mg_2.mp3', 'shot_mg_3.mp3'],
  turret: ['shot_turret_1.mp3', 'shot_turret_2.mp3', 'shot_turret_3.mp3'],
  turretBurst: ['shot_turret_burst.mp3'],
  sniper: ['shot_sniper_1.mp3', 'shot_sniper_2.mp3', 'shot_sniper_3.mp3'],
  sniperBolt: ['sniper_bolt.mp3'],
  explosion: ['explosion_1.mp3', 'explosion_2.mp3'],
  grenade: ['grenade_1.mp3', 'grenade_2.mp3'],
  airstrike: ['airstrike.mp3'],
  hitFlesh: ['hit_flesh_1.mp3', 'hit_flesh_2.mp3'],
  ricochet: ['ricochet_1.mp3', 'ricochet_2.mp3'],
  dryclick: ['dryclick.mp3'],
  scream: ['scream_1.mp3', 'scream_2.mp3'],
  acid: ['acid.mp3'],
  flare: ['flare.mp3'],
  weld: ['weld.mp3'],
  blackout: ['blackout.mp3'],
  recruit: ['recruit.mp3'],
  chime: ['chime.mp3'],
  levelup: ['levelup.mp3'],
  defeat: ['defeat.mp3'],
  radioAlert: ['radio_alert.mp3'],
};

export class ZoomAudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.baseGain = 0.56;
    this.volume = loadSavedVolume();
    this.initialized = false;
    this.loadingStarted = false;
    this.loadedCount = 0;
    this.totalCount = Object.values(SAMPLE_BANKS).reduce((acc, arr) => acc + arr.length, 0);
    this.zoomT = 0.45;
    this.fpvMode = false;

    this.listenerX = 0;
    this.listenerY = 18;
    this.listenerZ = 24;
    this.listenerYaw = 0;

    this.master = null;
    this.compressor = null;
    this.combatShelf = null;
    this.reverb = null;
    this.reverbSend = null;
    this.microGain = null;
    this.macroGain = null;

    this.ambience = new StreetAmbience(this);
    this._oneshots = new Set();
    this._pending = new Map();
    this._nextBreath = 0;
    this._lastHeli = null;
    this._playing = false;
    this._fastForward = false;
    this.breathSrc = null;
    this.breathGain = null;
    this.breathFilter = null;
    this._breathConnected = false;
    this._breathDisconnectAt = 0;
    this.pinkNoiseBuffer = null;

    this.buffers = new Map();
    this.lastPick = new Map();
    this._cooldowns = new Map();
    this._activeVoices = 0;
    this._maxVoices = 26;
    this._sceneTrack = null;
    this._lastCue = null;
    this.failures = [];
  }

  prepare() {
    // Decode in the menu without opening or resuming an audio output device.
    // The usual unlock path remains the fallback if offline decoding is absent.
    const Decoder = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!Decoder || this.loadingStarted) return;
    try {
      this._preloadSamples(new Decoder(1, 1, 44100));
    } catch (error) {
      console.warn('Se preparará el sonido al desplegar', error);
    }
  }

  unlock() {
    if (this.initialized) {
      if (this.enabled && this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume?.().catch(() => {});
      }
      if (!this.loadingStarted) this._preloadSamples();
      return;
    }
    if (!this.enabled) return;

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') {
      this.ctx.resume?.().catch(() => {});
    }

    // Master + compresor/limitador suave para mantener pegada sin clip con horda y explosiones
    this.master = this.ctx.createGain();
    this.master.gain.value = this.enabled ? this.baseGain * this.volume : 0.0;
    this.master.connect(this.ctx.destination);

    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -11;
    this.compressor.knee.value = 12;
    this.compressor.ratio.value = 6;
    this.compressor.attack.value = 0.002;
    this.compressor.release.value = 0.14;
    this.compressor.connect(this.master);

    // Realce grave en primera persona
    this.combatShelf = this.ctx.createBiquadFilter();
    this.combatShelf.type = 'lowshelf';
    this.combatShelf.frequency.value = 155;
    this.combatShelf.gain.value = 0;
    this.combatShelf.connect(this.compressor);

    this.microGain = this.ctx.createGain();
    this.macroGain = this.ctx.createGain();
    this.microGain.connect(this.combatShelf);
    this.macroGain.connect(this.compressor);

    // Reverb urbana compartida (eco entre fachadas de edificios)
    this.reverb = this.ctx.createConvolver();
    this.reverb.buffer = this._createUrbanImpulseBuffer(1.55);
    this.reverbSend = this.ctx.createGain();
    this.reverbSend.gain.value = 0.30;
    const revFilter = this.ctx.createBiquadFilter();
    revFilter.type = 'lowpass';
    revFilter.frequency.value = 2600;
    this.reverbSend.connect(this.reverb);
    this.reverb.connect(revFilter);
    revFilter.connect(this.compressor);

    // Respiración de tensión en modo primera persona (se conecta solo al entrar en FPV)
    this.pinkNoiseBuffer = this._createPinkNoiseBuffer(2.0);
    this.breathSrc = this.ctx.createBufferSource();
    this.breathSrc.buffer = this.pinkNoiseBuffer;
    this.breathSrc.loop = true;

    this.breathFilter = this.ctx.createBiquadFilter();
    this.breathFilter.type = 'bandpass';
    this.breathFilter.frequency.value = 420;
    this.breathFilter.Q.value = 2.2;

    this.breathGain = this.ctx.createGain();
    this.breathGain.gain.value = 0.0001;
    this.breathFilter.connect(this.breathGain);
    this._breathConnected = false;
    this._breathDisconnectAt = 0;
    this.breathSrc.start();

    this.initialized = true;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this._silenceScene();
        this.ctx.suspend().catch(() => {});
      } else if (this.enabled) {
        this.ctx.resume().catch(() => {});
      }
    });
    this._applyMix();
    this._preloadSamples();
  }

  _preloadSamples(decoder = this.ctx) {
    if (this.loadingStarted || !decoder) return;
    this.loadingStarted = true;
    // Cuatro descargas simultáneas. Así las armas y la escena 3D no compiten
    // con decenas de descodificaciones simultáneas al desplegar.
    const queue = [];
    for (const [bank, files] of Object.entries(SAMPLE_BANKS)) {
      this.buffers.set(bank, []);
      for (const file of files) queue.push({ bank, file });
    }
    let cursor = 0;
    const worker = async () => {
      while (cursor < queue.length) {
        const { bank, file } = queue[cursor++];
        try {
          const res = await fetch('./assets/audio/' + file);
          if (!res.ok) throw new Error('HTTP ' + res.status);
          const decoded = await decoder.decodeAudioData(await res.arrayBuffer());
          this.buffers.get(bank).push(file.startsWith('loop_') ? seamlessLoop(decoder, decoded) : decoded);
          this.loadedCount++;
          const pending = this._pending.get(bank);
          if (pending && this.ctx && this.ctx.currentTime < pending.until) this._playSample(bank, pending.opts);
          this._pending.delete(bank);
        } catch (error) {
          this.failures.push(file);
          console.warn('[Audio]', file, error);
        }
      }
    };
    this.ready = Promise.all(Array.from({ length: 4 }, worker)).then(() => {
      buildSpecialistBanks(decoder, this.buffers);
      for (const [bank, item] of this._pending) {
        if (this.ctx && this.ctx.currentTime < item.until && this.buffers.get(bank)?.length) {
          this._playSample(bank, item.opts);
        }
      }
      this._pending.clear();
    });
  }

  _createPinkNoiseBuffer(seconds) {
    const bufLen = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    const fade = Math.min(2048, Math.floor(bufLen * 0.04));
    for (let i = 0; i < fade; i++) {
      const t = i / fade;
      data[i] = data[i] * t + data[bufLen - fade + i] * (1 - t);
    }
    return buf;
  }

  _createUrbanImpulseBuffer(seconds) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const p = i / len;
        const decay = Math.pow(1 - p, 2.5);
        const s = (Math.random() * 2 - 1) * decay;
        lp = lp * 0.68 + s * 0.32;
        data[i] = lp * 0.78;
      }
      // Reflexiones tempranas de las fachadas de la avenida
      const reflections = ch === 0
        ? [[0.068, 0.34], [0.155, 0.22], [0.29, 0.14]]
        : [[0.084, 0.32], [0.178, 0.20], [0.325, 0.13]];
      for (const [sec, amp] of reflections) {
        const idx = Math.floor(sec * this.ctx.sampleRate);
        if (idx < len) data[idx] += amp;
      }
    }
    return buf;
  }

  _canPlay(key, minGapSec) {
    const now = this.ctx.currentTime;
    if (now < (this._cooldowns.get(key) || 0)) return false;
    this._cooldowns.set(key, now + minGapSec);
    return true;
  }

  _pickBuffer(bank) {
    const list = this.buffers.get(bank);
    if (!list || list.length === 0) return null;
    if (list.length === 1) return list[0];
    const prev = this.lastPick.get(bank) ?? -1;
    let idx = Math.floor(Math.random() * list.length);
    if (idx === prev) idx = (idx + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
    this.lastPick.set(bank, idx);
    return list[idx];
  }

  _spatialize(ev) {
    if (!ev || !Number.isFinite(ev.x) || !Number.isFinite(ev.z)) {
      return { pan: 0, atten: 1.0, lpf: 18000, dist: 12 };
    }
    const dx = ev.x - this.listenerX;
    const dy = (ev.y || 0) - this.listenerY;
    const dz = ev.z - this.listenerZ;
    const d = Math.hypot(dx, dy * 0.45, dz);
    const rightX = Math.cos(this.listenerYaw);
    const rightZ = -Math.sin(this.listenerYaw);
    const lateral = dx * rightX + dz * rightZ;
    const pan = Math.max(-0.82, Math.min(0.82, lateral / Math.max(9.0, d * 0.85)));
    const refDist = this.fpvMode ? 8 : 13 + this.zoomT * 37;
    const atten = Math.max(0.19, Math.min(1.0, refDist / (refDist + Math.max(0, d - refDist) * 0.78)));
    // Absorción sutil de agudos en disparos/explosiones lejanos
    const lpf = Math.max(3100, 18500 - Math.max(0, d - refDist) * 335);
    return { pan, atten, lpf, dist: d };
  }

  _playSample(bank, opts = {}) {
    if (!this.ctx || !this.enabled || document.hidden || this._activeVoices >= this._maxVoices) return false;
    const buf = this._pickBuffer(bank);
    if (!buf) {
      if (this.loadedCount + this.failures.length < this.totalCount) {
        this._pending.set(bank, { opts, until: this.ctx.currentTime + 0.25 });
      }
      return false;
    }

    const {
      vol = 0.7,
      pitch = 1.0,
      jitter = 0.05,
      gainJitter = 0.08,
      reverb = 0.2,
      target = this.microGain,
      ev = null,
      delay = 0.0,
      priority = false,
      spatial = true,
      maxCutoff = 19000,
    } = opts;

    if (!priority && this._activeVoices >= this._maxVoices - 4) return false;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = Math.max(0.55, pitch + (Math.random() * 2 - 1) * jitter);

    const g = this.ctx.createGain();
    const sp = spatial ? this._spatialize(ev) : { pan: 0, atten: 1.0, lpf: 19000 };
    const finalVol = Math.max(0.001, vol * sp.atten * (1 + (Math.random() * 2 - 1) * gainJitter));
    g.gain.value = finalVol;

    let tail = src;
    let filt = null;
    let panner = null;
    let send = null;
    if (spatial && sp.lpf < 16000) {
      filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = Math.min(maxCutoff, sp.lpf);
      tail.connect(filt);
      tail = filt;
    } else if (maxCutoff < 18000) {
      filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = maxCutoff;
      tail.connect(filt);
      tail = filt;
    }

    tail.connect(g);

    if (spatial && typeof this.ctx.createStereoPanner === 'function') {
      panner = this.ctx.createStereoPanner();
      panner.pan.value = sp.pan;
      g.connect(panner);
      panner.connect(target || this.compressor);
    } else {
      g.connect(target || this.compressor);
    }

    if (reverb > 0.01 && this.reverbSend) {
      send = this.ctx.createGain();
      send.gain.value = reverb * (0.45 + 0.55 * sp.atten);
      g.connect(send);
      send.connect(this.reverbSend);
    }

    this._oneshots.add(src);
    this._activeVoices = this._oneshots.size;
    src.onended = () => {
      this._oneshots.delete(src);
      this._activeVoices = this._oneshots.size;
      try { src.disconnect(); } catch {}
      if (filt) try { filt.disconnect(); } catch {}
      try { g.disconnect(); } catch {}
      if (panner) try { panner.disconnect(); } catch {}
      if (send) try { send.disconnect(); } catch {}
    };

    const when = this.ctx.currentTime + Math.max(0, delay);
    src.start(when);
    return true;
  }

  _connectBreath() {
    if (!this.breathSrc || !this.breathFilter || !this.breathGain || !this.compressor) return;
    this._breathDisconnectAt = 0;
    if (!this._breathConnected) {
      this.breathSrc.connect(this.breathFilter);
      this.breathGain.connect(this.compressor);
      this._breathConnected = true;
    }
  }

  _disconnectBreath(immediate = false) {
    if (!this.breathSrc || !this.breathFilter || !this.breathGain || !this.compressor || !this._breathConnected) return;
    const now = this.ctx.currentTime;
    if (immediate) {
      this.breathGain.gain.cancelScheduledValues(now);
      this.breathGain.gain.setValueAtTime(0.0001, now);
      try { this.breathSrc.disconnect(this.breathFilter); } catch {}
      try { this.breathGain.disconnect(this.compressor); } catch {}
      this._breathConnected = false;
      this._breathDisconnectAt = 0;
    } else if (this._breathDisconnectAt === 0) {
      this.breathGain.gain.setTargetAtTime(0.0001, now, 0.06);
      this._breathDisconnectAt = now + 0.3;
    }
  }

  _applyMix() {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.fpvMode) {
      this.microGain.gain.setTargetAtTime(1.16, now, 0.08);
      this.macroGain.gain.setTargetAtTime(0.32, now, 0.08);
      this.combatShelf.gain.setTargetAtTime(5.5, now, 0.09);
      this._breathDisconnectAt = 0;
      if (this._playing) this._connectBreath();
    } else {
      this.microGain.gain.setTargetAtTime(1.06 - this.zoomT * 0.34, now, 0.08);
      this.macroGain.gain.setTargetAtTime(0.45 + this.zoomT * 0.55, now, 0.08);
      this.combatShelf.gain.setTargetAtTime(1.5 * (1 - this.zoomT), now, 0.09);
      this._disconnectBreath(false);
    }
  }

  getVolume() {
    return this.volume;
  }

  setVolume(v) {
    const num = Number(v);
    if (!Number.isFinite(num)) return this.volume;
    this.volume = Math.max(0, Math.min(1, num));
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(VOLUME_STORAGE_KEY, String(this.volume));
      }
    } catch {}
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(
        this.enabled ? this.baseGain * this.volume : 0.0,
        this.ctx.currentTime,
        0.03
      );
    }
    return this.volume;
  }

  setEnabled(on) {
    this.enabled = Boolean(on);
    if (!this.enabled && this.ctx) this._silenceScene();
    if (!this.initialized && this.enabled) this.unlock();
    if (this.master && this.ctx) {
      if (this.enabled && this.ctx.state === 'suspended') {
        this.ctx.resume?.().catch(() => {});
      }
      this.master.gain.setTargetAtTime(this.enabled ? this.baseGain * this.volume : 0.0, this.ctx.currentTime, 0.05);
    }
  }

  setZoom(zoomT) {
    if (Math.abs(this.zoomT - zoomT) < 0.001) return;
    this.zoomT = Math.max(0, Math.min(1, zoomT));
    if (!this.initialized || !this.ctx || this.fpvMode) return;
    this._applyMix();
  }

  setFpvMode(active) {
    this.fpvMode = Boolean(active);
    if (!this.initialized || !this.ctx) return;
    this._applyMix();
  }

  setListener(pos, yaw = 0, fpvMode = this.fpvMode) {
    if (pos) {
      this.listenerX = pos.x;
      this.listenerY = pos.y;
      this.listenerZ = pos.z;
    }
    this.listenerYaw = yaw;
    if (this.fpvMode !== Boolean(fpvMode)) {
      this.fpvMode = Boolean(fpvMode);
      this._applyMix();
    }
  }

  _silenceScene() {
    this.ambience.stop();
    this._pending.clear();
    this._cooldowns.clear();
    this._disconnectBreath(true);
    for (const source of this._oneshots) {
      try { source.stop(); } catch {}
    }
    this._oneshots.clear();
    this._activeVoices = 0;
    this._sceneTrack = null;
    this._playing = false;
  }

  _playScene(w,film) {
    this._silenceScene();
    const arrival=!!w.op.intro;
    const key=w.mapId+(arrival?'-in':'-out');
    if(this._lastCue?.key!==key){
      this._lastCue={key,buffer:sceneSound(this.ctx,w.mapId,arrival,film.duration)};
    }
    this._sceneTrack=film;
    const src=this.ctx.createBufferSource();
    src.buffer=this._lastCue.buffer;
    src.connect(this.compressor);
    this._oneshots.add(src);
    this._activeVoices=this._oneshots.size;
    src.onended=()=>{
      this._oneshots.delete(src);
      this._activeVoices=this._oneshots.size;
      src.disconnect();
    };
    src.start(this.ctx.currentTime,Math.min(film.time,film.duration));
  }

  tick(time, world) {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const t = Number.isFinite(time) ? time : now;
    if (this._lastHeli && this._lastHeli !== world?.heli) this._silenceScene();
    this._lastHeli = world?.heli;
    const running = Boolean(world?.started && world.speed && !world.ended && !document.hidden);
    const film=world?.op?.intro||world?.op?.outro;
    if(this._sceneTrack&&(!running||this._sceneTrack!==film))this._silenceScene();
    if(film&&running){
      if(this._sceneTrack!==film)this._playScene(world,film);
      this._playing=true;
      return;
    }
    if (this._playing && !running && !world?.ended) this._silenceScene();
    this._playing = running;
    this._fastForward = world?.speed >= 2;
    this.ambience.update(world, now);
    if (!running || now < this._nextBreath) return;
    this._nextBreath = now + 0.04;
    if (this.breathGain && this.breathFilter) {
      if (this.fpvMode) {
        this._connectBreath();
        const cycle = 3.8;
        const p = (((t % cycle) + cycle) % cycle) / cycle;
        let level = 0.0001;
        let freq = 360;
        if (p < 0.42) {
          const inhale = Math.sin((p / 0.42) * Math.PI);
          level = 0.0001 + inhale * 0.015;
          freq = 440 + inhale * 110;
        } else if (p >= 0.50 && p < 0.92) {
          const exhale = Math.sin(((p - 0.50) / 0.42) * Math.PI);
          level = 0.0001 + exhale * 0.010;
          freq = 330 - exhale * 60;
        }
        this.breathFilter.frequency.setTargetAtTime(freq, now, 0.06);
        this.breathGain.gain.setTargetAtTime(level, now, 0.06);
      } else if (this._breathConnected) {
        if (this._breathDisconnectAt > 0 && now >= this._breathDisconnectAt) {
          this._disconnectBreath(true);
        } else if (this._breathDisconnectAt === 0) {
          this._disconnectBreath(false);
        }
      }
    }
  }

  handleEvent(ev) {
    if (!this.initialized || !this.ctx || !this.enabled || !ev || !ev.type || document.hidden) return;
    switch (ev.type) {
      case 'deploy':
        this._playSample('deploy', { ev, vol: 0.55, jitter: 0.03, priority: true });
        break;
      case 'reload':
        if (this._canPlay('reload', 0.28)) this._playSample('reload', { ev, vol: 0.42, reverb: 0.18 });
        break;
      case 'break':
        if (this._canPlay('break', 0.26)) this._playSample('break', { ev, vol: 0.47, reverb: 0.32 });
        break;
      case 'maul':
        if (this._canPlay('maul', 0.25)) this._playSample('maul', { ev, vol: 0.33, jitter: 0.17 });
        break;
      case 'truck':
        this.playRadioAlert();
        break;
      case 'end':
        this.ambience.stop();
        this._disconnectBreath(true);
        if (ev.victory) this.playLevelUp();
        break;
      case 'sniper':
      case 'shot':
        this.playSoldierShot(ev);
        break;
      case 'turret':
        this.playTurretShot(ev);
        break;
      case 'hit':
        this.playBulletImpact(ev);
        break;
      case 'grenade':
        this.playGrenade(ev);
        break;
      case 'airstrike':
        this.playAirstrike(ev);
        break;
      case 'explosion':
        this.playExplosion(ev);
        break;
      case 'scream':
        this.playScream(ev);
        break;
      case 'acid':
        this.playAcid(ev);
        break;
      case 'levelup':
        this.playLevelUp();
        break;
      case 'recruit':
        this.playRecruit(ev);
        break;
      case 'dryclick':
        this.playDryClick(ev);
        break;
      case 'defeat':
        this.playDefeat();
        break;
      case 'ping':
        this.playPing(ev.count || 1);
        break;
      case 'radio':
        this.playRadioAlert(ev.tone === 'red');
        break;
      case 'weld':
        if (Math.random() < 0.34 && this._canPlay('weld', 0.095)) {
          this._playSample('weld', { vol: 0.24, pitch: 1.0, jitter: 0.12, reverb: 0.12, ev });
        }
        break;
      case 'flare':
        this._playSample('flare', { vol: 0.38, jitter: 0.06, reverb: 0.18, ev });
        break;
      case 'blackout':
        this._playSample('blackout', { vol: 0.72, target: this.compressor, reverb: 0.32, spatial: false, priority: true });
        break;
      case 'heli':
        this.playRadioAlert(false);
        break;
      case 'civ':
        this._playSample('chime', { vol: 0.42, target: this.macroGain, spatial: false, priority: true });
        break;
      default:
        break;
    }
  }

  playSoldierShot(ev) {
    const role = ev?.role || 'FUS';
    if (role === 'SNP' || (ev.type === 'sniper' && role !== 'EXO')) return this.playSniper(ev);
    const boost = ev?.fpv ? 1.32 : 1.0;
    const bank = WEAPON_BANK[role] || 'rifle';
    const { gap, volume, echo } = GUN_MIX[bank];
    if (!ev.fpv && !this._canPlay(bank, gap)) return;
    if (ev.fpv && bank === 'pyro' && !this._canPlay('pyroFpv', gap)) return;
    if (this._playSample(bank, {
      vol: volume * boost, jitter: 0.055, reverb: echo, ev, priority: Boolean(ev.fpv),
    }) && bank !== 'pyro' && bank !== 'rail') this._dropBrass(ev);
  }

  _dropBrass(ev) {
    if ((!ev.fpv && this._spatialize(ev).dist > 10) || !this._canPlay('brass', 0.18)) return;
    this._playSample('brass', { ev, vol: ev.fpv ? 0.095 : 0.048, jitter: 0.11, delay: 0.27, reverb: 0.16 });
  }

  playTurretShot(ev) {
    // En 2× y 3× una ráfaga premezclada evita apilar voces en el mismo canal.
    if (!this._canPlay('turret:' + ev.id, this._fastForward ? 0.225 : 0.072)) return;
    if (this._playSample(this._fastForward ? 'turretBurst' : 'turret', {
      vol: 0.38,
      pitch: 1.03,
      jitter: 0.06,
      reverb: 0.24,
      ev,
    })) this._dropBrass(ev);
  }

  playSniper(ev) {
    if (!ev.fpv && !this._canPlay('sniper', 0.115)) return;
    const boost = ev.fpv ? 1.18 : 1.0;
    this._playSample('sniper', {
      vol: 0.88 * boost,
      jitter: 0.03,
      reverb: 0.58,
      target: this.combatShelf,
      ev,
      priority: true,
    });
    if (ev.fpv || this._spatialize(ev).dist < 9) {
      this._dropBrass(ev);
      this._playSample('sniperBolt', {
        vol: 0.42,
        jitter: 0.03,
        reverb: 0.12,
        target: this.microGain,
        delay: 0.32,
        ev,
      });
    }
  }

  playBulletImpact(ev) {
    if (ev?.metal) {
      if (!this._canPlay('ric', 0.14)) return;
      this._playSample('ricochet', { vol: 0.22, jitter: 0.10, reverb: 0.28, ev });
    } else {
      if (!this._canPlay('hit', 0.085)) return;
      this._playSample('hitFlesh', { vol: 0.18, jitter: 0.10, reverb: 0.08, ev });
    }
  }

  playExplosion(ev) {
    if (!this._canPlay('explosion', 0.095)) return;
    this._playSample('explosion', {
      vol: 0.92,
      jitter: 0.05,
      reverb: 0.52,
      target: this.compressor,
      ev,
      priority: true,
    });
  }

  playGrenade(ev) {
    if (!this._canPlay('grenade', 0.085)) return;
    this._cooldowns.set('explosion', this.ctx.currentTime + 0.14);
    this._playSample('grenade', {
      vol: 1.0,
      jitter: 0.04,
      reverb: 0.56,
      target: this.compressor,
      ev,
      priority: true,
    });
  }

  playAirstrike(ev) {
    if (!this._canPlay('airstrike', 0.18)) return;
    this._cooldowns.set('explosion', this.ctx.currentTime + 0.35);
    this._playSample('airstrike', {
      vol: 0.91,
      jitter: 0.025,
      reverb: 0.62,
      target: this.compressor,
      ev,
      priority: true,
    });
    this._playSample('flamethrower', {
      vol: 0.55, pitch: 1.04, jitter: 0.06, delay: 0.105, reverb: 0.26, ev, priority: true,
    });
  }

  playScream(ev) {
    if (!this._canPlay('scream', 0.55)) return;
    this._playSample('scream', {
      vol: 0.58,
      jitter: 0.08,
      reverb: 0.64,
      target: this.compressor,
      ev,
      priority: true,
    });
  }

  playAcid(ev) {
    if (!this._canPlay('acid', 0.14)) return;
    this._playSample('acid', { vol: 0.34, jitter: 0.08, reverb: 0.15, ev });
  }

  playDryClick(ev) {
    if (!this._canPlay('dryclick', 0.11)) return;
    this._playSample('dryclick', { vol: 0.44, jitter: 0.04, reverb: 0.06, ev });
  }

  playRecruit(ev) {
    this._playSample('recruit', { vol: 0.52, target: this.compressor, ev, spatial: false, priority: true });
  }

  playLevelUp() {
    this._playSample('levelup', { vol: 0.55, target: this.compressor, spatial: false, priority: true });
  }

  playDefeat() {
    this._playSample('defeat', { vol: 0.72, target: this.compressor, spatial: false, priority: true });
  }

  playRadioAlert(urgent = false) {
    if (!this._canPlay('radio', 0.35)) return;
    this._playSample('radioAlert', {
      vol: urgent ? 0.32 : 0.18,
      pitch: urgent ? 1.08 : 0.94,
      target: this.macroGain,
      spatial: false,
    });
  }

  playPing(count) {
    if (!this._canPlay('ping', 0.46) || this._activeVoices >= this._maxVoices) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(Math.min(1800, 1080 + count * 14), now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.12);
    osc.connect(gain);
    gain.connect(this.macroGain);
    this._oneshots.add(osc);
    this._activeVoices = this._oneshots.size;
    osc.onended = () => {
      this._oneshots.delete(osc);
      this._activeVoices = this._oneshots.size;
      try { osc.disconnect(); } catch {}
      try { gain.disconnect(); } catch {}
    };
    osc.start(now);
    osc.stop(now + 0.14);
  }
}
