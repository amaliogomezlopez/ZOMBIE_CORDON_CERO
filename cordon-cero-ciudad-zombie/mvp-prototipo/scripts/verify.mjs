import puppeteer from 'puppeteer-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const out = fileURLToPath(new URL('../verify/' + (process.argv[2] || 'actual') + '/', import.meta.url));
await mkdir(out, { recursive:true });
const { server, url } = await serve(0, true);
const errors = [];
const results = {};
let browser;
try {
  browser = await puppeteer.launch({
    executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless:true, args:['--autoplay-policy=no-user-gesture-required', '--mute-audio', '--enable-unsafe-swiftshader'],
    defaultViewport:{ width:1366, height:768 },
  });
  const page = await browser.newPage();
  page.on('pageerror', e => { errors.push(String(e)); console.error(e); });
  page.on('requestfailed', r => errors.push(r.url()));
  page.on('response', r => { if (!r.ok() && r.status() !== 304) errors.push(r.status() + ' ' + r.url()); });
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text());
    if (['error','warn'].includes(m.type())) console.log(m.text().slice(0,1400));
  });
  await page.evaluateOnNewDocument(() => {
    let seed = 39103;
    Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  });
  await page.goto(url);
  await page.waitForFunction(() => window.qa?.scene.modelsLoaded && qa.scene.renderer.info.memory.geometries > 0, { timeout:90000 });
  results.init = await page.evaluate(() => {
    const { scene:s } = qa;
    const gl = s.renderer.getContext();
    const gpu = gl.getExtension('WEBGL_debug_renderer_info');
    let points = 0;
    s.scene.traverseVisible(o => { if (o.isPointLight) points++; });
    return { ms:Math.round(performance.now()), gpu:gpu && gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL),
      pointLights:points, ...s.renderer.info.memory, ...s.renderer.info.render };
  });
  console.log(results.init);
  const shot = async name => page.screenshot({path:out+name+'.jpg', quality:93});
  await shot('menu');
  await page.click('#btn-start');
  await page.evaluate(async () => {
    qa.sim = await import('/src/sim/world.js');
    qa.w.speed = 0;
    qa.scene.camYaw = 0.44;
    window.orbit = (x,y,z,dist,yaw,pitch) => {
      const s = qa.scene;
      qa.setCameraMode('free');
      s.camTarget.set(x,y,z);
      s.customCamHeight = true;
      s.camDist = dist;
      s.camYaw = yaw;
      s.freePitchDeg = pitch;
    };
    window.frames = n => new Promise(ok => {
      function tick() { if (--n <= 0) ok(); else requestAnimationFrame(tick); }
      requestAnimationFrame(tick);
    });
  });
  const sample = async (label, count = 30) => {
    results[label] = await page.evaluate(async count => {
      await frames(6);
      const t = [];
      const s = qa.scene;
      for(let i=0;i<=count;i++) {
        await frames(1);
        t.push(performance.now());
      }
      const deltas = t.slice(1).map((v,i)=>v-t[i]).sort((a,b)=>a-b);
      return {fps:+(count*1000/(t[count]-t[0])).toFixed(1), p95:+deltas[Math.floor(count*.95)].toFixed(2),
        ...s.renderer.info.render, ...s.renderer.info.memory, programs:s.renderer.info.programs.length, width:s.renderer.domElement.width };
    },count);
    console.log(label, results[label]);
  };
  await sample('base');
  await shot('partida');
  await page.addStyleTag({content:'body > :not(#viewport) { display:none !important }'});
  await page.evaluate(async () => {
    const { w, sim } = qa;
    ['walker','runner','brute','hazmat','spitter','crawler','screamer'].forEach((type,i) => sim.spawnZombie(w,type,(i-3)*1.5,-4));
    orbit(0,1.15,-4,8.7,0,6);
    await frames(6);
  });
  await shot('infectados');
  await page.evaluate(async () => { orbit(0,1.3,1,18,.4,13); await frames(3); });
  await shot('calle');
  await page.evaluate(async () => { orbit(0,1.2,12,10,.34,15); await frames(3); });
  await shot('escuadra');
  await page.evaluate(async () => { qa.setCameraMode('fpv','s1'); qa.scene.fpvYaw = -Math.PI/2; await frames(3); });
  await shot('fpv');
  await page.evaluate(async () => {
    const {w} = qa;
    orbit(0,1,2,13,.4,12);
    const t = w.turrets[0];
    orbit(t.x,.93,t.z,4,2.25,18);
    t.muzzleTimer=.05;
    await frames(3);
  });
  await shot('torreta');
  await page.evaluate(async () => {
    Object.assign(qa.w.heli, {active:true,x:0,y:4,z:29.5,downwash:.8});
    orbit(0,4,29.5,16,2.5,13);
    await frames(4);
  });
  await shot('heli');
  await page.evaluate(async () => { orbit(-18,1.56,38.12,12,2.38,17); await frames(3); });
  await shot('canal');
  await page.evaluate(async () => {
    const {w,sim,scene:s} = qa;
    w.heli.active=false;
    qa.setCameraMode('tactical');
    s.camYaw=.44; s.camDist=64; s.camTarget.set(0,0,4.5); s.customCamHeight=false;
    const types = ['walker','runner','brute','hazmat','spitter','crawler','screamer','walker','walker','walker'];
    for(let i=w.zombies.length;i<320;i++) sim.spawnZombie(w,types[i%types.length],(i%20-9.5)*1.1 + Math.random()*.4, 6-Math.floor(i/20)*1.22);
    await frames(3);
  });
  await sample('horde');
  await shot('horda');
  await page.evaluate(async () => {
    qa.sim.callAirstrike(qa.w,0,0);
    qa.w.explosions.forEach(e=>e.age=.12);
    qa.w.cameraShake=0;
    orbit(0,2.5,0,19,.3,14);
    await frames(3);
  });
  await shot('napalm');
  await page.evaluate(async () => {
    const {w,sim}=qa;
    qa.retryLevelNow();
    w.speed=0;
    sim.spawnZombie(w,'walker',-24.3,-4.7);
    const t=w.turrets[0];
    const u=w.zombies[0];
    w.time=1.959;
    Object.assign(t,{muzzleTimer:.056,baseAngle:.284,angle:.284,x:-27.351,z:-5.833});
    Object.assign(u,{angle:3.005,walkPhase:5.36});
    orbit(-25.68,1.343,-6.03,6.1,-.61,7);
    w.muzzleFlashes=[{x:t.x+1.14,y:.98,z:t.z,power:1.75}];
    await frames(4);
  });
  await shot('farmacia');
  results.audio = await page.evaluate(async () => {
    await qa.audio.ready;
    return [qa.audio.loadedCount,qa.audio.totalCount];
  });
  results.errors = errors;
  console.log('audio',results.audio,errors);
  await writeFile(out+'results.json', JSON.stringify(results,null,2));
  if (errors.length || results.audio[0] !== results.audio[1]) process.exitCode = 1;
} finally {
  await browser?.close();
  server.close();
}
