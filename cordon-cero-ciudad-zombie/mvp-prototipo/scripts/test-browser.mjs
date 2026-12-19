// Exercise the real bindings, camera and renderer across a map change.
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import puppeteer from 'puppeteer-core';
import {serve} from './serve.mjs';

const out = fileURLToPath(new URL('../verify/navegador/',import.meta.url));
await mkdir(out,{recursive:true});
const {server,url} = await serve(0,true);
const errors=[], report={maps:[],tools:[],errors};
let browser;
try {
  browser = await puppeteer.launch({
    executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless:true, args:['--mute-audio','--enable-unsafe-swiftshader'],
    defaultViewport:{width:1600,height:900}
  });
  const page=await browser.newPage();
  page.setDefaultTimeout(45000);
  page.on('pageerror',e=>{ if (!errors.includes(String(e))) { errors.push(String(e)); console.error(e); } });
  page.on('requestfailed',r=>errors.push(r.url()));
  page.on('console',m=>{ if(m.type()==='error') errors.push(m.text()); });
  await page.evaluateOnNewDocument(()=>{
    let seed=23117;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
  const frames=async()=>page.evaluate(()=>new Promise(resolve=>{
    const from=performance.now();
    const tick=()=>performance.now()-from>115?resolve():requestAnimationFrame(tick);
    requestAnimationFrame(tick);
  }));
  const shot=async label=>page.screenshot({path:out+label+'.jpg',quality:94});
  const ready=async()=>page.waitForFunction(()=>window.qa?.scene.modelsLoaded && !document.querySelector('#btn-start').disabled);
  const checkMap=async(id,seed)=>{
    await page.waitForFunction(map=>qa.w.mapId===map && qa.scene.modelsLoaded,{timeout:60000},id);
    await page.evaluate(()=>__CORDON_CERO__.setPaused(true));
    await frames();
    const state=await page.evaluate(()=>{
      const {scene,w}=qa;
      let lights=0;
      scene.scene.traverseVisible(o=>{ if(o.isPointLight) lights++; });
      return {id:w.mapId,seed:w.layoutSeed,lights,gl:scene.renderer.getContext().getError(),
        canvases:document.querySelectorAll('#viewport canvas').length,
        same:scene.world===w && w===__CORDON_CERO__.getWorld() && scene===__CORDON_CERO__.getScene(),
        checked:document.querySelector('.map-pill.active[aria-pressed="true"]')?.dataset.map,
        sectorLabels:document.querySelector('#briefing-sector').textContent.endsWith(w.mapDef.shortName.toUpperCase()) &&
          document.querySelector('#guide-sector').textContent===w.mapDef.shortName,
        models:scene.models.stats.loadedCount,units:w.soldiers.length,cards:document.querySelectorAll('.unit-card').length};
    });
    console.log(state);
    report.maps.push(state);
    assert.equal(state.id,id);
    if(seed!==undefined) assert.equal(state.seed,seed);
    assert.equal(state.checked,id);
    assert(state.sectorLabels);
    assert.equal(state.canvases,1);
    assert.equal(state.gl,0);
    assert.equal(state.models,14);
    assert.equal(state.lights,7);
    assert(state.same && state.cards===state.units);
  };
  const keyChecks=async(phase,checks)=>{
    await frames();
    for(const [key,tool,allowed] of checks){
      await page.keyboard.press('Escape');
      const aria=await page.$eval('[data-tool="'+tool+'"]',b=>b.getAttribute('aria-disabled'));
      await page.keyboard.press(key);
      const selected=await page.evaluate(()=>qa.tool);
      report.tools.push({phase,key,tool,allowed,aria,selected});
      assert.equal(aria,String(!allowed),phase+' '+key+' barra');
      assert.equal(selected,allowed?tool:'select',phase+' '+key+' teclado');
    }
    await page.keyboard.press('Escape');
  };
  await page.goto(url);
  await ready();
  await page.click('#btn-start');
  await checkMap('encrucijada');
  await page.click('#btn-volume');
  await page.$eval('#volume-slider',el=>{
    el.value='45';
    el.dispatchEvent(new Event('input',{bubbles:true}));
  });
  await page.click('#btn-volume');
  assert.equal(await page.evaluate(()=>localStorage.getItem('cordon_cero_volume')),'0.45');
  await page.reload();
  await ready();
  report.volume=await page.evaluate(()=>[__CORDON_CERO__.getVolume(),document.querySelector('#volume-label').textContent]);
  assert.deepEqual(report.volume,[.45,'45%']);
  await page.click('#btn-start');
  await page.evaluate(()=>{__CORDON_CERO__.setPaused(true);qa.w.supplies=450;});
  await keyChecks('prep',[['t','turret',true],['b','barricade',true],['n','concreteWall',true],
    ['p','medbay',true],['m','mine',true],['g','airstrike',false],['o','drone',false]]);
  await page.evaluate(()=>{qa.w.supplies=0;});
  await keyChecks('budget',[['t','turret',false],['j','recruitRifle',false],['k','recruitSniper',false],
    ['y','ammoDrop',false],['b','barricade',false]]);
  await page.evaluate(()=>{qa.w.supplies=450;});
  await page.keyboard.press('u');
  assert.deepEqual(await page.evaluate(()=>[qa.w.tank.active,qa.w.supplies]),[true,330]);
  await page.keyboard.down('Shift');
  await page.keyboard.press('s');
  await page.keyboard.up('Shift');
  assert(await page.evaluate(()=>qa.w.truck.active && qa.w.supplyCooldown>0));
  await page.keyboard.press('t');
  await page.evaluate(()=>__CORDON_CERO__.sendWave());
  await frames();
  assert.equal(await page.evaluate(()=>qa.tool),'select');
  await keyChecks('active',[['t','turret',false],['n','concreteWall',false],['m','mine',false],
    ['p','medbay',false],['o','drone',true],['g','airstrike',true],['y','ammoDrop',true]]);
  await page.evaluate(()=>__CORDON_CERO__.setMap('corredor',23456));
  await checkMap('corredor',23456);
  await shot('corredor');
  // See actual ascent and landing in Sector 07 with the bus and its model
  // intact. Idle the defenders so they don't shoot the test group.
  report.climb=await page.evaluate(async()=>{
    const {w}=qa, api=__CORDON_CERO__;
    const {spawnZombie}=await import('/src/sim/world.js');
    const bus=w.vehicles.find(v=>v.type==='bus');
    for (const s of w.soldiers) {s.stance='hold';s.fireCooldown=99;}
    for (const t of w.turrets) t.fireCooldown=99;
    for(let i=0;i<15;i++){
      spawnZombie(w,i%3===0?'runner':'walker',bus.x+(i%5-2)*1.25,bus.z-3-Math.floor(i/5)*1.3);
    }
    api.setCameraMode('free');
    api.setCam(bus.x,bus.z,13,-.52,12,2.4);
    let top=0,above=0,ticks=0;
    for (;ticks<60 && above<3;ticks++) {
      qa.stepSimulation(w,.05);
      top=Math.max(top,...w.zombies.map(z=>z.y||0));
      above=w.zombies.filter(z=>z.crossingVehicle?.id===bus.id && z.y>2.95).length;
    }
    return {top,above,ticks,bus:bus.id};
  });
  assert(report.climb.above>=3,'No llegaron al techo del autobús');
  await frames();
  await shot('autobus');
  const landed=await page.evaluate(busId=>{
    const tracked=qa.w.zombies.filter(z=>z.crossingVehicle?.id===busId && z.y>2.95);
    for(let i=0;i<48;i++){
      qa.stepSimulation(qa.w,.05);
      for(const z of tracked) if (!z.crossingVehicle && z.y===0 && z.alive) return true;
    }
    return false;
  },report.climb.bus);
  assert(landed,'Ningún infectado aterrizó');
  report.climb.landed=landed;
  console.log('Trepa',report.climb);
  await page.keyboard.press('v');
  await page.waitForFunction(()=>qa.scene.cameraMode==='fpv');
  await page.keyboard.press('v');
  await page.click('#btn-settings');
  assert.equal(await page.$('.map-mini-btn[aria-pressed="true"]'),null);
  await page.click('.map-mini-btn[data-map="encrucijada"]');
  assert.equal(await page.$eval('.map-mini-btn[aria-pressed="true"]',b=>b.dataset.map),'encrucijada');
  assert.equal(await page.evaluate(()=>qa.w.mapId),'corredor','La selección debe esperar a la confirmación');
  await page.click('#apply-settings');
  await checkMap('encrucijada');
  if (process.argv.includes('--preview')) {
    // Reproducible photo scenario. Inject a mixed group at the crossroads, then
    // let the normal simulation resolve targeting, movement, damage and effects.
    await page.setViewport({width:1920,height:1080});
    await page.evaluate(async()=>{
      const {w}=qa;
      const sim=await import('/src/sim/world.js');
      let seed=16234;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      sim.callTank(w);
      for(let i=0;i<99;i++) qa.stepSimulation(w,.05);
      sim.sendNextWaveNow(w);
      for(let i=0;i<21;i++) qa.stepSimulation(w,.05);
      const group=['walker','runner','walker','brute','spitter','walker','runner','walker','charger','hazmat','walker','screamer','walker'];
      for(let i=0;i<60;i++){
        sim.spawnZombie(w,group[i%group.length],(i%12-5.5)*1.12+Math.random()*.54,1.6-Math.floor(i/12)*1.65+Math.random()*.82);
      }
    });
    await page.mouse.move(1,1);
    for(const [name,n,x,y,z,dist,yaw,pitch] of [
      ['contacto',3,0,1.2,3,22,.26,17],['frente',1,0,1,3,25,.42,26],
      ['peloton',2,-1,1,4,19,-.17,15],['operacion',4,0,1,2,27,.56,29],
      ['asalto',4,0,1,2,22,-.33,21],['avenida',2,0,1,3,18,.24,15]]) {
      const snap=await page.evaluate(({n,x,y,z,dist,yaw,pitch})=>{
        for(let i=0;i<n;i++) qa.stepSimulation(qa.w,.05);
        __CORDON_CERO__.setCameraMode('free');
        __CORDON_CERO__.setCam(x,z,dist,yaw,pitch,y);
        const t=qa.w.tank;
        return {live:qa.w.zombies.length,tank:[t.x,t.z],time:qa.w.time,gl:qa.scene.renderer.getContext().getError()};
      },{n,x,y,z,dist,yaw,pitch});
      console.log(name,snap);
      assert.equal(snap.gl,0);
      await frames();
      await shot(name);
    }
  }
  assert.deepEqual(errors,[]);
  console.log('Volumen, cambios de mapa, recursos, fases y atajos correctos',report.tools.length);
} finally {
  await writeFile(out+'results.json',JSON.stringify(report,null,2));
  await browser?.close();
  server.close();
}
