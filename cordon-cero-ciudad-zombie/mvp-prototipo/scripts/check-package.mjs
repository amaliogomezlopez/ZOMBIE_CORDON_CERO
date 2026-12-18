// Smoke-test the extracted portable edition without developer injection.
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const base = resolve(process.argv[2] || './verify/paquete/Cordon-Cero');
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
    const frames=async n=>{while(n-->0) await new Promise(ok=>requestAnimationFrame(ok));};
    const memory=[];
    for (let n=0;n<10;n++) {
      api.retryLevel(); api.setPaused(true);
      const w=api.getWorld();
      sim.recruitSoldier(w,'FUS',0,10);
      sim.spawnCivilian(w,2,7);
      sim.deployTurret(w,4,7,4,2);
      sim.throwFlare(w,1,1);
      sim.callAirstrike(w,1,-1);
      sim.callSupplyTruck(w);
      for(let i=0;i<32;i++) sim.spawnZombie(w,'walker',i%8-4,-Math.floor(i/8));
      await frames(3);
      if(!s.civMeshes.size || !s.truckMesh.visible || !s.flareMeshes.size) throw Error('Falta una entidad');
      memory.push({...s.renderer.info.memory,programs:s.renderer.info.programs.length});
    }
    api.retryLevel();
    const res=[];
    for(const scale of [.85,.7,1]) {
      s.ink.scale=scale;
      await frames(3);
      res.push([scale,s.ink.target.width,s.ink.target.height,s.ink.target.samples]);
    }
    const gl=s.renderer.getContext();
    return {start:memory[2],end:memory.at(-1),models:s.models.stats.loadedCount,scales:res,
      glError:gl.getError(),playing:api.getWorld().time>0};
  });
  console.log(result,media.size,faults);
  assert.deepEqual(faults,[]);
  assert.equal(result.models,14);
  assert.equal(media.size,58);
  assert.equal(result.glError,0);
  assert(result.end.geometries<=result.start.geometries+2 && result.end.textures<=result.start.textures+1);
} finally {
  await browser?.close();
  server.close();
}
