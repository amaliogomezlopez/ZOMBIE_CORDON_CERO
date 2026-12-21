// Encuadres fijos para comparar dos versiones del arte con la misma cámara.
// node scripts/showcase.mjs <salida> [carpeta mvp-prototipo de otra versión] [toma,toma]
import puppeteer from 'puppeteer-core';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const label = process.argv[2] || 'despues';
if (!/^[\w-]+$/.test(label)) throw Error('Nombre no válido');
const own = fileURLToPath(new URL('../', import.meta.url));
const root = path.resolve(process.argv[3] && process.argv[3] !== '-' ? process.argv[3] : own);
const only = process.argv[4]?.split(',');
const { serve } = await import(pathToFileURL(path.join(root, 'scripts/serve.mjs')));
const out = path.join(own, 'verify', label);
await mkdir(out, { recursive:true });

// Cada toma parte del mismo sector recién iniciado, con reloj parado y azar fijo.
const shots = {
  infectados: { map:'encrucijada', run(q) { q.line(['walker','runner','brute','hazmat','spitter','crawler','screamer'], -4, 1.5); q.orbit(0,1.15,-4,8.7,0,6); } },
  mutantes: { map:'encrucijada', run(q) { q.line(['charger','hurler','armored','climber','bloated','digger','stalker','plague'], -4, 1.6); q.orbit(0,1.15,-4,9.6,0,6); } },
  jefes: { map:'encrucijada', run(q) { q.line(['demolisher','warden','amalgam','colonel','docker','carrier','hound'], -4, 2.5); q.orbit(0,1.6,-4,13,0,6); } },
  escuadra: { map:'encrucijada', run(q) { q.squad(); q.orbit(0,1.12,-4,9.4,0,7); } },
  barricadas: { map:'encrucijada', run(q) { q.walls(); q.orbit(0,.9,-3,11.5,.32,16); } },
  frente: { map:'encrucijada', run(q) { q.front(); q.orbit(.4,1.2,-.6,13,.52,17); } },
  tactica: { map:'encrucijada', hud:true, run(q) { q.crowd(170,'encrucijada'); q.tactical(0,1.5,58); } },
  asalto: { map:'encrucijada', run(q) { q.crowd(170,'encrucijada'); q.tactical(0,-1,34); } },
  cibeles: { map:'cibeles', hud:true, run(q) { q.crowd(300,'cibeles'); q.tactical(0,-4,62); } },
  plaza: { map:'cibeles', run(q) { q.crowd(300,'cibeles'); q.orbit(0,1.5,-2,27,.6,21); } },
  avenida: { map:'corredor', run(q) { q.crowd(170,'corredor'); q.tactical(0,-2,46); } },
  casco: { map:'encrucijada', run(q) { q.front(); q.fpv(); } },
};

const { server, url } = await serve(0, true);
const errors = [];
const browsers = [], report = {};
const queue = Object.entries(shots).filter(([name]) => !only || only.includes(name));
// Tres navegadores reparten las tomas. Cada una es independiente de las demás.
async function worker() {
  const browser = await puppeteer.launch({
    executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless:true, args:['--autoplay-policy=no-user-gesture-required','--mute-audio','--enable-unsafe-swiftshader'],
    defaultViewport:{ width:1600, height:900 },
  });
  browsers.push(browser);
  while (queue.length) {
    const [name, { map, hud, run }] = queue.shift();
    const page = await browser.newPage();
    page.on('pageerror', e => { errors.push(name+': '+e); console.error(name, String(e)); });
    page.on('console', m => { if (m.type()==='error') { errors.push(name+': '+m.text()); console.error(name, m.text().slice(0,1800)); } });
    await page.evaluateOnNewDocument(() => {
      let seed = 39103;
      Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
    });
    await page.goto(url, { timeout:90000 });
    await page.waitForFunction(() => window.qa?.scene.modelsLoaded && !document.getElementById('btn-start').disabled, { timeout:90000 });
    await page.click('#btn-start');
    if (map !== 'encrucijada') {
      await page.evaluate(id => window.__CORDON_CERO__.setMap(id, 23456), map);
      await page.waitForFunction(id => window.qa?.w.mapId===id && window.qa.scene.modelsLoaded, {}, map);
    }
    if (!hud) await page.addStyleTag({ content:'body > :not(#viewport) { display:none !important }' });
    report[name] = await page.evaluate(async source => {
      const sim = await import('/src/sim/world.js');
      window.qa.retryLevelNow();
      const { w, scene:s } = window.qa;
      w.speed = 0;
      w.op?.assets && (w.op.assets.length = 0);
      const frames = n => new Promise(ok => { const t = () => --n<=0 ? ok() : requestAnimationFrame(t); requestAnimationFrame(t); });
      const rosters = {
        encrucijada:['walker','walker','runner','walker','brute','walker','spitter','runner','crawler','hazmat','walker','screamer','charger','walker','hurler'],
        cibeles:['walker','walker','runner','walker','bloated','walker','armored','runner','hound','walker','climber','spitter','stalker','walker','plague','brute'],
        corredor:['walker','runner','walker','crawler','walker','brute','runner','hazmat','walker','digger','demolisher'],
      };
      const q = {
        orbit(x,y,z,dist,yaw,pitch) {
          window.qa.setCameraMode('free');
          s.camTarget.set(x,y,z); s.customCamHeight = true; s.camDist = dist; s.camYaw = yaw; s.freePitchDeg = pitch;
        },
        tactical(x,z,dist) {
          window.qa.setCameraMode('tactical');
          s.camYaw = .44; s.camDist = dist; s.camTarget.set(x,0,z); s.customCamHeight = false;
        },
        // Mirando a cámara en tres cuartos.
        line(types,z,gap) {
          w.barricades.length = 0; w.vehicles.length && q.clear(z);
          types.forEach((type,i) => {
            const e = sim.spawnZombie(w,type,(i-(types.length-1)/2)*gap,z);
            Object.assign(e,{angle:Math.PI/2-.42,walkPhase:.8+i*.9,scale:e.scale});
          });
        },
        clear() { for (const u of w.soldiers) { u.x += 0; } },
        squad() {
          const roles = ['SGT','FUS','MG','ING','MED','TAC','SNP','HVY','PYRO','EXO'];
          w.barricades.length = 0;
          w.soldiers.length = Math.min(w.soldiers.length,roles.length);
          while (w.soldiers.length<roles.length) w.soldiers.push({...w.soldiers[0],id:'x'+w.soldiers.length});
          roles.forEach((role,i) => Object.assign(w.soldiers[i],{role,kit:'standard',x:(i-4.5)*1.02,y:0,z:-4,angle:Math.PI/2-.5,posture:'stand',platformId:null,moving:false,selected:false}));
          w.selectedIds?.clear?.();
        },
        walls() {
          const base = w.barricades[0];
          w.barricades.length = 0;
          const put = (id,kind,x,z,length,hp,angle=0) => w.barricades.push({...base,id,kind,x,z,length,angle,built:1,hp:base.maxHp*hp,maxHp:base.maxHp});
          put('q1',undefined,-3.7,-4.6,3.2,1); put('q2',undefined,-3.7,-1.2,3.2,.34);
          put('q3','concrete',0,-4.6,3.2,1); put('q4','concrete',0,-1.2,3.2,.34);
          put('q5','bunker',4,-4.6,3.8,1); put('q6','bunker',4,-1.2,3.8,.34);
          w.soldiers.forEach((u,i)=>{u.z=18+i%3;u.x=i-5;});
        },
        front() {
          const base = w.barricades[0];
          w.barricades.length = 0;
          const put = (id,kind,x,z,length,hp,angle=0) => w.barricades.push({...base,id,kind,x,z,length,angle,built:1,hp:base.maxHp*hp,maxHp:base.maxHp});
          put('q1',undefined,-3.4,0,3.4,1); put('q2','concrete',.4,-.3,3.4,1); put('q3',undefined,4.2,0,3.4,.4);
          w.soldiers.forEach((u,i)=>Object.assign(u,{x:-5+(i%6)*2,z:1.35+Math.floor(i/6)*1.6,y:0,platformId:null,angle:-Math.PI/2+(i%3-1)*.2,moving:false,posture:i%3===1?'crouch':'stand'}));
          const types = ['walker','runner','walker','brute','walker','spitter','runner','hazmat','walker','charger','screamer','walker','crawler'];
          for (let i=0;i<39;i++) {
            const e = sim.spawnZombie(w,types[i%types.length],(i%13-6)*1.1+Math.random()*.5,-2.6-Math.floor(i/13)*1.7-Math.random()*.8);
            Object.assign(e,{angle:Math.PI/2+(Math.random()-.5)*.6,walkPhase:Math.random()*6.28,attackTimer:0});
          }
        },
        crowd(n,id) {
          const types = rosters[id];
          for (let i=0;i<n;i++) {
            const e = sim.spawnZombie(w,types[i%types.length],(i%17-8)*1.15+Math.random()*.7,-3.5-Math.floor(i/17)*1.55-Math.random()*.7);
            if (e) Object.assign(e,{angle:Math.PI/2+(Math.random()-.5)*.8,walkPhase:Math.random()*6.28});
          }
        },
        fpv() { window.qa.setCameraMode('fpv',w.soldiers[1].id); s.fpvYaw = -Math.PI/2; },
      };
      (0,eval)('(' + (source.startsWith('run') ? 'function '+source : source) + ')')(q);
      w.muzzleFlashes = [];
      await frames(14);
      const info = s.renderer.info;
      return { calls:info.render.calls, triangles:info.render.triangles, programs:info.programs.length, ...info.memory };
    }, run.toString());
    await page.screenshot({ path:path.join(out,name+'.jpg'), quality:88 });
    console.log(name, JSON.stringify(report[name]));
    await page.close();
  }
}
try {
  await Promise.all(Array.from({ length:Math.min(3,queue.length) }, worker));
  await writeFile(path.join(out,'results.json'), JSON.stringify({ report, errors }, null, 2));
  if (errors.length) process.exitCode = 1;
} finally {
  await Promise.all(browsers.map(b => b.close()));
  server.close();
}
