// Smoke-test the extracted portable edition without developer injection.
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { checkStoryRelease } from './check-story-release.mjs';

const out=new URL('../verify/',import.meta.url);
await mkdir(out,{recursive:true});
const base = resolve(process.argv[2] || fileURLToPath(new URL('paquete/Cordon-Cero/',out)));
const { serve } = await import(pathToFileURL(resolve(base,'scripts/serve.mjs')));
const { server,url } = await serve(0);
const faults=[],media=new Set();
let browser;
try {
  browser = await puppeteer.launch({
    executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless:true, args:['--mute-audio','--enable-unsafe-swiftshader'],
    defaultViewport:{width:1280,height:720}
  });
  const page=await browser.newPage();
  page.on('pageerror',err=>faults.push(String(err)));
  page.on('console',m=>{ if(m.type()==='error') faults.push(m.text()); });
  page.on('requestfailed',r=>faults.push(r.url()));
  page.on('response',r=>{
    // GLB textures are decoded from blob URLs on the game's own origin.
    const resource = new URL(r.url());
    if(r.status()>=400 || (resource.origin!==new URL(url).origin && resource.protocol!=='data:')) faults.push(r.url());
    if(r.url().endsWith('.mp3')) media.add(r.url());
  });
  await page.goto(url);
  await page.waitForFunction(()=>window.__CORDON_CERO__?.getScene().modelsLoaded);
  await page.click('#btn-start');
  await page.waitForNetworkIdle({idleTime:300});
  const result=await page.evaluate(async()=>{
    const api=window.__CORDON_CERO__, s=api.getScene();
    if (window.qa) throw Error('Se ha servido una página de pruebas');
    const sim=await import('./src/sim/world.js');
    const types=Object.keys((await import('./src/config.js')).ZOMBIE_TYPES);
    if (types.length!==23 || types.some(type=>!s.horde.byType[type])) throw Error('Falta un arquetipo de infectado');
    const frames=async n=>{while(n-->0) await new Promise(ok=>requestAnimationFrame(ok));};
    const memory=[];
    for (let n=0;n<10;n++) {
      api.retryLevel(); api.setPaused(true);
      const w=api.getWorld();
      if (w.phase!=='prep' || w.drones.length || w.tank.active || w.truck.active) throw Error('Reintento incompleto');
      w.supplies=600;
      if (!sim.recruitSoldier(w,'FUS',0,10) || !sim.deployTurret(w,4,7,4,2) ||
          !sim.callTank(w) || !sim.callSupplyTruck(w)) throw Error('Despliegue de preparación fallido');
      sim.spawnCivilian(w,2,7);
      api.sendWave();
      if (w.phase!=='active' || !sim.deployDrone(w,1,1) || !sim.callAirstrike(w,1,-17)) throw Error('Apoyo aéreo fallido');
      for (let i=0;i<33;i++) sim.spawnZombie(w,types[i%types.length],i%8-4,-Math.floor(i/8));
      await frames(3);
      if (!s.civMeshes.size || !s.truckMesh.visible || !s.tankMesh.grp.visible ||
          !s.droneMeshes.has(w.drones[0].id) || !s.turretMeshes.has(w.turrets.at(-1).id)) throw Error('Falta una entidad');
      if (types.some(type=>!s.horde.byType[type].some(lod=>lod.mesh.count>0))) throw Error('Horda incompleta');
      memory.push({...s.renderer.info.memory,programs:s.renderer.info.programs.length});
    }
    api.retryLevel();
    // At 240 Hz the nine render frames below can elapse before one 20 Hz simulation step.
    const deadline=performance.now()+5000;
    while (api.getWorld().time===0 && performance.now()<deadline) await frames(1);
    const playing=api.getWorld().time>0;
    api.setPaused(true);
    const res=[];
    for(const scale of [.85,.7,1]) {
      s.ink.scale=scale;
      await frames(3);
      res.push([scale,s.ink.target.width,s.ink.target.height,s.ink.target.samples]);
    }
    const gl=s.renderer.getContext();
    return {start:memory[2],end:memory.at(-1),models:s.models.stats.loadedCount,scales:res,types:types.length,
      glError:gl.getError(),contextLost:gl.isContextLost(),playing};
  });
  console.log(result,media.size,faults);
  assert.deepEqual(faults,[]);
  assert.equal(result.models,14);
  assert.equal(result.types,23);
  assert.equal(media.size,58);
  assert.equal(result.glError,0);
  assert(result.playing && !result.contextLost);
  for (const [scale,width,height,samples] of result.scales) {
    assert.equal(width,Math.floor(1280*scale));
    assert.equal(height,Math.floor(720*scale));
    if (scale<1) assert.equal(samples,0);
  }
  assert(result.end.geometries<=result.start.geometries+2 && result.end.textures<=result.start.textures+1);
  console.log('Campaña del ZIP',await checkStoryRelease(page,false));
  assert.deepEqual(faults,[]);
} finally {
  await browser?.close();
  server.close();
}
