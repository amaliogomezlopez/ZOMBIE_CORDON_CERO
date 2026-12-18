// Recortar el posible relleno MP3 y cruzar el final con el principio una sola
// vez al decodificar. El punto de vuelta queda en mitad de la misma onda.
export function seamlessLoop(ctx, source) {
  const edge = Math.floor(source.sampleRate * 0.045);
  const overlap = Math.floor(source.sampleRate * 0.135);
  const length = source.length - 2 * edge - overlap;
  if (length <= overlap) return source;
  const buffer = ctx.createBuffer(1, length, source.sampleRate);
  const src = source.getChannelData(0);
  const out = buffer.getChannelData(0);
  out.set(src.subarray(edge + overlap, edge + overlap + length));
  for (let i = 0; i < overlap; i++) {
    const t = i / overlap * Math.PI * 0.5;
    const end = length - overlap + i;
    out[end] = Math.cos(t) * out[end] + Math.sin(t) * src[edge + i];
  }
  return buffer;
}

// Cuatro fuentes como máximo. Un único emisor de fuego sigue el foco dominante,
// incluso si se superponen las tres detonaciones del bombardeo.
export class StreetAmbience {
  constructor(engine) {
    this.engine = engine;
    this.loops = new Map();
    this.nextUpdate = 0;
    this.active = false;
    this.nextSiren = 4;
    this.nextGrowl = 0;
    this.nextStep = 0;
  }

  _loop(bank, position, gain, rate, cutoff, now) {
    const e = this.engine;
    let loop = this.loops.get(bank);
    if (!gain) {
      if (loop) this._stop(bank, loop, now);
      return;
    }
    const positionMix = position ? e._spatialize(position) : null;
    if (!loop) {
      const buffer = e.buffers.get(bank)?.[0];
      if (!buffer) return;
      const ctx = e.ctx;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.playbackRate.value = rate;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      const level = ctx.createGain();
      level.gain.value = 0;
      const pan = ctx.createStereoPanner?.();
      source.connect(filter);
      filter.connect(level);
      if (pan) {
        level.connect(pan);
        pan.connect(e.compressor);
      } else level.connect(e.compressor);
      source.onended = () => {
        source.disconnect();
        filter.disconnect();
        level.disconnect();
        pan?.disconnect();
      };
      loop = { source, filter, level, pan };
      source.start(now);
      this.loops.set(bank, loop);
    }
    const level = gain * (positionMix?.atten ?? 1);
    const hz = Math.min(cutoff, positionMix?.lpf ?? cutoff, e.ctx.sampleRate * 0.47);
    loop.level.gain.setTargetAtTime(level, now, 0.095);
    loop.filter.frequency.setTargetAtTime(hz, now, 0.12);
    loop.pan?.pan.setTargetAtTime(positionMix?.pan ?? 0, now, 0.085);
    loop.source.playbackRate.setTargetAtTime(rate, now, 0.21);
  }

  _stop(bank, loop, now) {
    loop.level.gain.setTargetAtTime(0, now, 0.018);
    loop.source.stop(now + 0.1);
    this.loops.delete(bank);
  }

  stop() {
    const now = this.engine.ctx?.currentTime ?? 0;
    for (const [bank, loop] of this.loops) this._stop(bank, loop, now);
    this.active = false;
    this.nextUpdate = 0;
    this.nextSiren = now + 4;
    this.nextGrowl = now + 0.15;
  }

  update(world, now) {
    const e = this.engine;
    if (!world?.started || world.ended || !world.speed || document.hidden) {
      if (this.active) this.stop();
      return;
    }
    if (now < this.nextUpdate) return;
    this.nextUpdate = now + 0.05;
    this.active = true;
    const near = e.fpvMode ? 1 : 1 - e.zoomT;
    const heli = world.heli;
    const wash = heli.downwash || 0;
    const truck = world.truck;
    const driving = truck.phase !== 'unload';
    this._loop('rotor', heli, heli.active ? 0.24 + wash * 0.22 : 0, 1.065 - wash * 0.09, 11500, now);
    this._loop('engine', truck, truck.active ? (driving ? 0.21 : 0.135) : 0, driving ? 1.1 : 0.82, 4200, now);
    this._loop('rain', null, 0.081 + near * 0.042, 1, 2950 + near * 6500, now);

    let fire = null;
    let loudest = 0;
    for (const f of world.fires) {
      const dx = f.x - e.listenerX, dz = f.z - e.listenerZ;
      const level = f.intensity * Math.min(1, f.life / 1.6) / (1 + (dx*dx + dz*dz) / 296);
      if (level > loudest) {
        fire = f;
        loudest = level;
      }
    }
    this._loop('fire', fire, fire ? 0.06 + loudest * 0.21 : 0, 1, 8600, now);

    // Reproducir la horda por proximidad, sin abrir una voz por infectado.
    if (world.zombies.length && now >= this.nextGrowl) {
      let nearest = null, closest = Infinity;
      for (const z of world.zombies) {
        if (!z.alive) continue;
        const dx = z.x - e.listenerX, dz = z.z - e.listenerZ;
        const score = (dx*dx + dz*dz) * (z.type === 'brute' ? 0.71 : 1);
        if (score < closest) {
          nearest = z;
          closest = score;
        }
      }
      if (nearest) {
        const bank = nearest.type === 'brute' ? 'brute' : 'infected';
        const pitch = nearest.type === 'runner' ? 1.19 : nearest.type === 'crawler' ? 0.82 : 1;
        const volume = 0.19 + near * 0.09 + Math.min(world.zombies.length, 22) * 0.003;
        e._playSample(bank, { ev: nearest, vol: volume, pitch, jitter: 0.12, reverb: 0.46 });
      }
      this.nextGrowl = now + Math.max(0.84, 2.45 - world.zombies.length * 0.055) + Math.random() * 0.7;
    }

    if (now >= this.nextSiren && !e.fpvMode) {
      e._playSample('siren', { vol: 0.045, ev: { x: -28, z: -35 }, target: e.macroGain, reverb: 0.64 });
      this.nextSiren = now + 36 + Math.random() * 22;
    }

    if (near > 0.76 && now >= this.nextStep) {
      let soldier, best = e.fpvMode ? 1 : 70;
      for (const s of world.soldiers) {
        if (!s.alive || s.downed || (s.vx * s.vx + s.vz * s.vz) < 0.2) continue;
        const dx = s.x - e.listenerX, dz = s.z - e.listenerZ;
        const d = dx*dx + dz*dz;
        if (d < best) { soldier = s; best = d; }
      }
      if (soldier) {
        e._playSample('step', { ev: soldier, vol: e.fpvMode ? 0.29 : 0.13, jitter: 0.09, reverb: 0.11 });
        this.nextStep = now + 0.29 / Math.min(1.25, Math.max(0.55, world.speed));
      }
    }
  }
}
