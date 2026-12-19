// Bake the specialist sounds once from the same decoded mono recordings.
// Each shot, including its mechanical tail, occupies a single positional voice.
function bake(decoder, duration, layers, synth = null) {
  const hz = decoder.sampleRate;
  const buffer = decoder.createBuffer(1, Math.ceil(duration * hz), hz);
  const out = buffer.getChannelData(0);
  for (const [source, level, speed, delay = 0, offset = 0] of layers) {
    if (!source) continue;
    const signal = source.getChannelData(0);
    const step = speed * source.sampleRate / hz;
    let cursor = offset * source.sampleRate;
    for (let i = Math.floor(delay * hz); i < out.length && cursor < signal.length - 1; i++, cursor += step) {
      const index = Math.floor(cursor);
      out[i] += level * (signal[index] + (signal[index + 1] - signal[index]) * (cursor - index));
    }
  }
  let peak = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / hz;
    const envelope = Math.min(1, t / (synth ? 0.002 : 0.054), (duration - t) / 0.18);
    out[i] = envelope * (out[i] + (synth ? synth(t) : 0));
    peak = Math.max(peak, Math.abs(out[i]));
  }
  if (peak > 0) for (let i = 0; i < out.length; i++) out[i] *= 0.83 / peak;
  return buffer;
}

export function buildSpecialistBanks(decoder, banks) {
  const get = (bank, i = 0) => {
    const group = banks.get(bank);
    return group?.[i % group.length];
  };
  const tau = 2 * Math.PI;
  // Drum-fed launcher. A short pressure wave, powder crack and delayed breech.
  banks.set('heavy', [0, 1].map(i => bake(decoder, 0.66, [
    [get('turret', i), 0.95, 0.76], [get('grenade', i), 0.54, 1.14, 0.037],
    [get('sniperBolt'), 0.26, 0.87, 0.25],
  ], t => 0.31 * Math.exp(-19 * t) * Math.sin(tau * (50 * t + 2.4 * (1 - Math.exp(-32 * t)))))));
  // A fast descending coil tone and two detuned harmonics over the sonic crack.
  banks.set('rail', [0, 1].map(i => bake(decoder, 0.82, [
    [get('sniper', i), 0.79, 1.18], [get('ricochet', i), 0.27, 0.84, 0.076],
  ], t => {
    const phase = tau * (146 * t + (74 + 3 * i) * (1 - Math.exp(-23 * t)));
    return Math.exp(-11 * t) * (0.21 * Math.sin(phase) + 0.077 * Math.sin(phase * 2.037))
      + Math.exp(-6 * t) * 0.053 * Math.sin(phase * 3.78);
  })));
  // Overlap short sections of the steady jet, not the long ignition or cooldown.
  // This follows the trigger and stops quickly when the last unit runs dry.
  if (get('flamethrower')) {
    banks.set('pyro', [0.19, 0.51, 0.87].map(offset => bake(decoder, 0.49, [
      [get('flamethrower'), 0.85, 1, 0, offset], [get('fire'), 0.27, 1.17, 0, offset],
    ])));
  }
}
