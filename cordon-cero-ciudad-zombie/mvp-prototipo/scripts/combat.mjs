// Ejecutar con node scripts/combat.mjs [nombre] [intervalos] [factor CPU]. Usa Chrome local, sin ventana ni sonido externo.
// Cada resolución abre una pestaña independiente, espera a la carga y ejecuta 75 fotogramas
// de combate antes de medir los intervalos de requestAnimationFrame. Sin capturas durante la medición.
// La simulación y el HUD corren a velocidad 1×. Se repone la horda por la avenida norte para
// mantener la carga al morir enemigos. El informe indica vivos, instancias dibujadas y reposición.
import puppeteer from 'puppeteer-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const label = process.argv[2] || 'combate';
if (!/^[\w-]+$/.test(label)) throw Error('Nombre no válido');
const out = fileURLToPath(new URL('../verify/' + label + '/', import.meta.url));
await mkdir(out, { recursive:true });
const { server, url } = await serve(0, true);
const settings = { seed:39103, warmup:75, frames:Number(process.argv[3] || 120), flareAt:8, napalmAt:36, target:220 };
if (!Number.isInteger(settings.frames) || settings.frames<120) throw Error('Se requieren al menos 120 fotogramas');
settings.cpuSlowdown = Number(process.argv[4] || 1);
if (!(settings.cpuSlowdown >= 1 && settings.cpuSlowdown <= 10)) throw Error('Factor de CPU no válido');
const report = { settings, runs:[] };

async function benchmark({ seed, warmup, frames, flareAt, napalmAt, target }) {
  const { w, scene:s, audio } = window.qa;
  const sim = await import('./src/sim/world.js');
  const gpu = s.renderer.getContext();
  const ext = gpu.getExtension('WEBGL_debug_renderer_info');
  const info = s.renderer.info;
  const rAF = () => new Promise(ok => requestAnimationFrame(ok));
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  const round = value => Math.round(value * 100) / 100;
  const heap = () => performance.memory ? round(performance.memory.usedJSHeapSize / 1048576) : null;
  const memory = () => ({ ...info.memory, programs:info.programs.length, jsHeapMiB:heap() });
  const visibility = () => ['hud-top','hud-bottom','squad-strip','tool-dock'].every(id => {
    const node = document.getElementById(id);
    return node && node.getClientRects().length > 0 && getComputedStyle(node).visibility !== 'hidden';
  });
  const live = () => w.zombies.reduce((n,z) => n + Number(z.alive), 0);
  const drawn = () => s.horde.batches.reduce((n,m) => n + (m === s.horde.shadow ? 0 : m.count), 0);
  const ammo = () => w.soldiers.reduce((sum,z) => sum + z.ammo, 0);
  const belts = () => w.turrets.reduce((sum,t) => sum + t.ammo, 0);
  const ensureFinite = (name, obj) => {
    for (const [k,v] of Object.entries(obj)) {
      if (typeof v === 'number' && !Number.isFinite(v) && !(k === 'life' && v === Infinity)) {
        throw Error(name + '.' + k + ' = ' + v);
      }
    }
  };
  function audit() {
    ensureFinite('world', w);
    for (const [key,list] of Object.entries(w)) {
      if (Array.isArray(list)) for (const item of list) {
        if (item && typeof item === 'object') ensureFinite(key, item);
      }
    }
    for (const p of s.burst.live) ensureFinite('particle',p);
    for (const m of s.horde.batches) {
      const matrix = m.instanceMatrix.array.subarray(0,m.count*16);
      assert(matrix.every(Number.isFinite), 'Matriz de instancia no finita');
      const anim = m.geometry.attributes.anim;
      if (anim) assert(anim.array.subarray(0,m.count*4).every(Number.isFinite), 'Pose no finita');
    }
    assert(w.noiseGrid.every(Number.isFinite), 'Ruido no finito');
    assert(s.camera.matrixWorld.elements.every(Number.isFinite), 'Cámara no finita');
    assert(!document.body.innerText.includes('NaN'), 'NaN visible en el HUD');
    assert(!gpu.isContextLost() && gpu.getError() === gpu.NO_ERROR, 'Error WebGL');
  }

  await audio.ready;
  await document.fonts.ready;
  assert(audio.loadedCount === audio.totalCount && audio.enabled, 'Faltan muestras de audio');
  assert(!s.models.failed.size, 'Faltan modelos');
  assert(w.started && !w.ended && visibility(), 'No se inició el juego con el HUD completo');
  const kinds = ['walker','runner','walker','brute','spitter','walker','crawler','walker','runner','runner','walker','crawler','walker','spitter','brute','walker','runner','walker','walker','screamer','walker','runner'];
  let spawned = 0;
  function setup() {
    window.qa.retryLevelNow();
    let state = seed;
    Math.random = () => (state = (Math.imul(1664525,state)+1013904223) >>> 0) / 4294967296;
    w.phase = 'active';
    w.phaseTimer = 48;
    w.waveTotal = target;
    w.speed = 1;
    w.supplies = Math.max(w.supplies, 260);
    s.camYaw = 0.44;
    s.camDist = 64;
    s.camTarget.set(0,0,3);
    s.customCamHeight = false;
    assert(sim.deployTurret(w, -6.5, 8, -8, -9) && sim.deployTurret(w, 6, 8, 8, -9), 'Fallo en el despliegue');
    for (let i=0; i<target; i++) {
      const col = i%22, row = Math.floor(i/22);
      const x = (col - 10.5)*1.12 + Math.random()*.26;
      const z = 5.2 - row*1.52 + Math.random()*.22;
      const type = row === 9 && col%5 === 0 ? 'hazmat' : kinds[(i+row*7)%kinds.length];
      sim.spawnZombie(w, type, x, z);
    }
    spawned = 0;
  }
  function reinforce(count) {
    for (let i=count; i<target; i++) {
      sim.spawnZombie(w, kinds[(spawned*7)%kinds.length], -10 + (spawned%19)*1.08, -12-Math.floor(spawned/19)%4);
      spawned++;
    }
  }
  function action(i) {
    if (i === flareAt) assert(sim.throwFlare(w, -4.1, 0.5), 'Fallo de bengala');
    if (i === napalmAt) {
      assert(sim.callAirstrike(w, 16.8, -2.7), 'Fallo de napalm');
      // La baja por napalm se aplica al ordenar el ataque, antes del siguiente tick.
      reinforce(live());
    }
  }
  setup();
  for (let i=0; i<warmup; i++) {
    action(i);
    await rAF();
    reinforce(live());
  }
  audit();
  setup();
  // Dejar que se actualicen HUD, luces, instancias y supresión de efectos anteriores.
  for (let i=0; i<5; i++) await rAF();
  audit();
  const initial = {
    alive:live(), drawn:drawn(), distinct:new Set(w.zombies.map(z => z.type)).size,
    ammo:ammo(), belts:belts(), kills:w.kills, simTime:round(w.time), memory:memory(),
  };
  const windows = [];
  let previous, shots = 0, flares = 0, explosions = 0, peakParticles = 0;
  const counts = { alive:[], drawn:[], calls:[], triangles:[] };
  const times = [];
  for (let i=0; i<=frames; i++) {
    await rAF();
    const now = performance.now();
    if (i>0) times.push(now - previous);
    previous = now;
    const alive = live();
    counts.alive.push(alive);
    counts.drawn.push(drawn());
    counts.calls.push(info.render.calls);
    counts.triangles.push(info.render.triangles);
    const surface = s.ink.target;
    const size = surface.width + 'x' + surface.height;
    if (windows.at(-1)?.size !== size) windows.push({ frame:i, size });
    if (w.tracers.length) shots++;
    if (w.flares.length) flares++;
    if (w.explosions.length) explosions++;
    peakParticles = Math.max(peakParticles, s.burst.live.length);
    assert(document.visibilityState === 'visible' && !w.ended && w.speed === 1, 'Simulación interrumpida');
    assert(Number.isFinite(w.time + w.cameraShake + s.camera.position.x + s.camera.position.z), 'Estado no finito');
    if (i < frames) {
      reinforce(alive);
      action(i);
    }
  }
  const elapsed = times.reduce((a,b) => a+b, 0);
  const sorted = [...times].sort((a,b) => a-b);
  const describe = arr => ({ min:Math.min(...arr), avg:round(arr.reduce((a,b)=>a+b,0)/arr.length), max:Math.max(...arr) });
  const range = Object.fromEntries(Object.entries(counts).map(([k,arr]) => [k,describe(arr)]));
  const result = {
    gpu:ext ? gpu.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gpu.getParameter(gpu.RENDERER),
    viewport:[innerWidth,innerHeight], drawingBuffer:[gpu.drawingBufferWidth,gpu.drawingBufferHeight],
    dpr:devicePixelRatio, internalResolution:windows, hud:visibility(), audio:audio.loadedCount, initial,
    final:{ alive:live(), drawn:drawn(), kills:w.kills-initial.kills, added:spawned,
      soldierShots:initial.ammo-ammo(), turretShots:initial.belts-belts(), simSeconds:round(w.time-initial.simTime), memory:memory() },
    elapsedMs:round(elapsed), fps:round(1000*frames/elapsed), p95Ms:round(sorted[Math.ceil(.95*frames)-1]),
    p50Ms:round(sorted[Math.ceil(.5*frames)-1]), worstMs:round(sorted.at(-1)), over33ms:times.filter(t=>t>33.333).length,
    range, observedFrames:{ samples:frames+1, tracers:shots, flare:flares, explosion:explosions }, peakParticles,
  };
  audit();
  result.finite = true;
  await window.saveCombatFrame();
  const pause = document.getElementById('btn-pause');
  pause.click();
  const snapshot = () => [w.time, w.kills, w.zombies[0]?.x, w.zombies[0]?.walkPhase, w.flares[0]?.life, belts()];
  const frozen = snapshot();
  for (let i=0; i<10; i++) await rAF();
  result.pause = w.speed===0 && frozen.every((v,i)=>snapshot()[i]===v) && !audio.ambience.loops.size;
  pause.click();
  for (let i=0; i<12 && w.time===frozen[0]; i++) await rAF();
  result.resume = w.time > frozen[0] && w.speed===1;
  window.qa.retryLevelNow();
  for (let i=0; i<5; i++) await rAF();
  audit();
  result.retry = w.phase==='prep' && !w.zombies.length && !drawn() && !w.flares.length &&
    !w.explosions.length && !w.tracers.length && !w.debris.length && w.turrets.length===1 && visibility();
  result.postRetry = memory();
  result.validLoad = result.hud && initial.distinct>=7 && range.alive.min>=180 && range.alive.max<=250 &&
    range.drawn.avg>=180 && result.final.simSeconds>0 && result.final.soldierShots>0 && result.final.turretShots>0 &&
    shots>0 && flares>0 && explosions>0 && peakParticles>0;
  return result;
}

let browser;
try {
  browser = await puppeteer.launch({
    executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless:true, args:['--autoplay-policy=no-user-gesture-required','--mute-audio','--enable-unsafe-swiftshader','--enable-precise-memory-info'],
  });
  report.browser = await browser.version();
  for (const [width,height] of [[1366,768],[1920,1080]]) {
    const page = await browser.newPage();
    const errors = [], warnings = [];
    const run = { width, height, errors, warnings };
    report.runs.push(run);
    page.on('pageerror', e => {
      if (errors.length < 10) errors.push(String(e));
      console.error(String(e));
    });
    page.on('requestfailed', r => errors.push(r.url()));
    page.on('response', r => { if (r.status()>=400) errors.push(r.status() + ' ' + r.url()); });
    page.on('console', m => {
      if (m.type()==='error') errors.push(m.text().slice(0,1400));
      if (m.type()==='warn') warnings.push(m.text().slice(0,700));
    });
    try {
      await page.setViewport({ width, height, deviceScaleFactor:1 });
      await page.exposeFunction('saveCombatFrame',async()=>{
        await page.screenshot({path:out+'combate-'+width+'.jpg',quality:94});
      });
      await page.evaluateOnNewDocument(seed => {
        let state = seed;
        Math.random = () => (state = (Math.imul(1664525,state)+1013904223) >>> 0) / 4294967296;
      }, settings.seed);
      await page.goto(url, { timeout:90000 });
      if (errors.length) throw Error('Falló la carga de la escena');
      await page.waitForFunction(() => window.qa?.scene.modelsLoaded && !document.getElementById('btn-start').disabled, { timeout:30000 });
      await page.click('#btn-start');
      if (settings.cpuSlowdown > 1) await page.emulateCPUThrottling(settings.cpuSlowdown);
      Object.assign(run, await page.evaluate(benchmark, settings));
    } catch (e) {
      errors.push(e.stack || String(e));
    } finally {
      await page.close();
    }
    run.valid = Boolean(!errors.length && run.finite && run.pause && run.resume && run.retry && run.validLoad);
    console.log(JSON.stringify(run, null, 2));
    await writeFile(out+'results.json', JSON.stringify(report,null,2));
    if (!run.valid) process.exitCode = 1;
  }
} finally {
  await browser?.close();
  server.close();
}
