import puppeteer from 'puppeteer-core';
import { serve } from './serve.mjs';

const { server, url } = await serve();
let browser;
try {
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'],
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  // Test the production modules on the same origin, without constructing a WebGL scene.
  await page.goto(url + 'styles.css');
  const results = await page.evaluate(async () => {
    const { ZoomAudioEngine } = await import('./src/audio/zoomAudio.js');
    const sim = await import('./src/sim/world.js');
    const { stepSimulation } = await import('./src/sim/ai.js');
    const assert = (ok, message) => { if (!ok) throw Error(message); };
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const a = new ZoomAudioEngine();
    const world = sim.createInitialWorld();
    a.prepare();
    await a.ready;
    assert(!a.ctx && !a.initialized, 'La precarga abrió una salida de audio');
    assert(a.totalCount === a.loadedCount && a.loadedCount === 58, 'Error al precargar ' + a.failures);
    const decoded = a.buffers.get('rotor')?.[0];
    a.unlock();
    assert(decoded && a.buffers.get('rotor')[0] === decoded, 'Se perdió la precarga del rotor');
    await a.ready;
    assert(a.totalCount === a.loadedCount, 'Error al cargar ' + a.failures);
    const meter = a.ctx.createAnalyser();
    meter.fftSize = 4096;
    a.master.connect(meter);
    const data = new Float32Array(meter.fftSize);
    const peak = () => {
      meter.getFloatTimeDomainData(data);
      return data.reduce((m, n) => Math.max(m, Math.abs(n)), 0);
    };
    const played = new Set();
    const specialists = [];
    const play = a._playSample.bind(a);
    a._playSample = (bank, opts) => {
      const result = play(bank, opts);
      if (result) played.add(bank);
      if (result && ['heavy', 'rail', 'pyro'].includes(bank)) {
        specialists.push([opts.ev.role, bank, Boolean(opts.ev.fpv)]);
      }
      return result;
    };
    let bytes = 0;
    for (const [bank, buffers] of a.buffers) {
      for (const b of buffers) {
        bytes += b.length * b.numberOfChannels * 4;
        const samples = b.getChannelData(0);
        const amplitude = samples.reduce((m, n) => Math.max(m, Math.abs(n)), 0);
        assert(amplitude > .01 && amplitude < 1, 'Pico ' + bank + ' ' + amplitude);
      }
    }
    // Exercise the real two event paths (EXO uses 'sniper', HVY and PYRO use
    // 'shot'). Each specialist uses one pre-mixed voice, even for the jet.
    for (const [role,bank] of [['HVY','heavy'],['EXO','rail'],['PYRO','pyro']]) {
      const drill = sim.createInitialWorld();
      drill.started = true;
      drill.turrets = [];
      const unit = sim.recruitSoldier(drill, role, 0, 5, true);
      drill.soldiers = [unit];
      unit.stance = 'hold';
      unit.grenades = 0;
      sim.spawnZombie(drill,'brute',0,0);
      stepSimulation(drill,0.05);
      const ai = drill.pendingEvents.find(e => e.shooterId === unit.id && !e.fpv);
      unit.fireCooldown = 0;
      const fired = sim.fireFpvShot(drill, unit, 0, -1, 0);
      const manual = drill.pendingEvents.find(e => e.shooterId === unit.id && e.fpv);
      assert(ai && manual && fired.fired, role + ' sin disparar');
      assert(a.buffers.get(bank)?.length >= 2, role + ' sin variantes');
      for (const ev of [ai,manual]) {
        a.setListener({ x: 0, y: 1.6, z: 5 }, 0, Boolean(ev.fpv));
        a.handleEvent(ev);
        const [actor,picked,fpv] = specialists.at(-1) || [];
        assert(actor === role && picked === bank && fpv === Boolean(ev.fpv), role + ' mezcla incorrecta');
        if (role === 'PYRO') {
          const voices = a._activeVoices;
          for (let i=0; i<10; i++) a.handleEvent(ev);
          assert(a._activeVoices === voices, 'El chorro acumula voces');
        }
      }
    }
    assert(specialists.length === 6 && !played.has('rifle') && !played.has('sniper'), 'Disparo duplicado');
    a._silenceScene();
    a.setListener({ x: 0, y: 1.6, z: 0 }, 0, true);
    a.setZoom(0);
    world.started = true;
    const lead = world.soldiers[0];
    lead.order = { type: 'move', x: lead.x, z: lead.z + 5 };
    stepSimulation(world, 0.05);
    assert(lead.vz > 0 && Math.hypot(lead.vx, lead.vz) > 0.5, 'Velocidad de marcha');
    world.heli.active = true;
    world.heli.x = -12;
    world.heli.z = 0;
    world.heli.y = 5;
    world.heli.downwash = 1;
    world.truck.active = true;
    lead.x = lead.z = 0;
    sim.spawnZombie(world, 'brute', 0, -2);
    a.tick(0, world);
    const loops = [...a.ambience.loops.keys()];
    assert(loops.length === 4, 'Faltan ambientes ' + loops);
    await wait(340);
    const rotor = a.ambience.loops.get('rotor');
    const left = rotor.pan.pan.value;
    world.heli.x = 12;
    a.tick(0.35, world);
    await wait(340);
    const right = rotor.pan.pan.value;
    assert(left < -0.5 && right > 0.5, 'Paneo de rotor');
    const ambiencePeak = peak();
    assert(ambiencePeak > 0.001 && ambiencePeak < 1, 'Nivel de ambiente');
    sim.callAirstrike(world, 1, -3);
    for (const event of world.pendingEvents) a.handleEvent(event);
    assert(played.has('airstrike') && played.has('flamethrower') && !played.has('explosion'), 'Napalm duplicado o ausente');
    assert(played.has('step') && played.has('brute'), 'Pasos o rugido ausentes');
    for (let i=0; i<3; i++) a.handleEvent({ type:'turret', id:i, x:i, z:3 });
    for (const role of ['MG', 'FUS', 'MED', 'TAC', 'SNP']) a.handleEvent({ type:'shot', role, x:1, z:0, fpv:true });
    for (const kind of ['turret', 'rifle', 'mg', 'pistol', 'sniper', 'dmr', 'brass']) assert(played.has(kind), 'Falta ' + kind);
    await wait(130);
    const combatPeak = peak();
    assert(combatPeak > 0.01 && combatPeak < 1, 'Nivel de combate ' + combatPeak);
    for (let i=0; i<320; i++) a.handleEvent({ type:'hit', x:0, z:i });
    for (let i=0; i<64; i++) a.handleEvent({ type:'shot', role:'FUS', fpv:true, x:0, z:0 });
    const voices = a._activeVoices;
    assert(voices === a._maxVoices, 'Límite de fuentes');
    world.speed = 0;
    a.tick(1, world);
    assert(!a.ambience.loops.size && !a._oneshots.size, 'Audio en pausa');
    world.speed = 3;
    a.tick(1, world);
    a.handleEvent({ type:'turret', id:1, x:0, z:0 });
    assert(played.has('turretBurst'), 'Ráfaga rápida');
    a.setEnabled(false);
    assert(!a.ambience.loops.size && !a._oneshots.size, 'SFX apagado');
    await wait(360);
    assert(peak() < .0005, 'El silencio no corta las colas');
    a.setEnabled(true);
    a.tick(2, world);
    sim.restartCurrentLevel(world);
    a.tick(2, world);
    assert(a.ambience.loops.size === 2, 'Fugas de bucle al reiniciar');
    world.ended = true;
    a.handleEvent({ type:'end', victory:true });
    a.tick(3, world);
    assert(!a.ambience.loops.size && played.has('levelup'), 'Final de partida');
    await a.ctx.close();
    return { loaded: a.loadedCount, decodedMiB: +(bytes/1048576).toFixed(2), specialists, loops, left, right, ambiencePeak, combatPeak, voices };
  });
  if (errors.length) throw Error(errors.join('\n'));
  console.log(results);
} finally {
  await browser?.close();
  server.close();
}
