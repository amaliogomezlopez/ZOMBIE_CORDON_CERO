// Partida real del primer capítulo. El controlador lee posiciones y estadísticas,
// pero juega solo con ratón, teclado y los botones de la versión publicada.
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile, mkdtemp } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { downloadProfile, previewProfile } from './archive-browser.mjs';
import { setTimeout as delay } from 'node:timers/promises';
import { serve } from './serve.mjs';

const portable=process.argv.includes('--portable');
const transfer=process.argv.indexOf('--traslado');
const out=new URL('../verify/mision'+(portable?'-html':'')+'/',import.meta.url);
await mkdir(out,{recursive:true});
const copies=transfer<0?null:await mkdtemp(new URL('expediente-',out));
const {server,url}=portable?{url:new URL('../../Cordon-Cero-Jugar.html',import.meta.url).href}:await serve();
const trace=[],inputs={},faults=[];
let browser,page;

function observe(){
  const w=window.__CORDON_CERO__.getWorld(),o=w.op,goal=o.nodes[0];
  const live=w.soldiers.filter(s=>s.alive);
  const empty=live.filter(s=>!s.ammo&&!s.downed);
  const point=({x,z})=>[x,z];
  const available=tool=>document.querySelector('[data-tool="'+tool+'"]')?.ariaDisabled==='false';
  let strike=null;
  if(w.phase==='active'&&available('airstrike')){
    const allies=[...live,...w.civilians.filter(c=>c.alive&&!c.saved)];
    const enemies=w.zombies.filter(z=>z.alive&&!z.hidden);
    for(const z of enemies){
      if(allies.some(a=>Math.hypot(a.x-z.x,a.z-z.z)<10))continue;
      if(enemies.filter(a=>(a.x-z.x)**2+(a.z-z.z)**2<=49).length>=19){
        strike=point(z);
        break;
      }
    }
  }
  return {
    wave:w.waveIndex+1,phase:w.phase,elapsed:o.elapsed,paused:!w.speed,finished:w.ended,
    victory:w.victory,outro:!!o.outro,goal:goal.done,assigned:live.some(s=>!s.downed&&s.assignment===goal.id),
    kills:w.kills,civilians:w.civsSaved,bridge:Math.ceil(w.bridgeHp),soldiers:live.length,supplies:w.supplies,
    convoy:available('supply'),turrets:w.turrets.map(point),grates:w.grates.map(point),
    tank:available('tank')&&(!w.tank.active||w.tank.hp<w.tank.maxHp*.4),
    drone:available('drone'),flare:available('flare'),strike,
    ammo:empty.length>=3&&available('ammoDrop')?point(empty[0]):null,
    priority:w.priority,target:w.zombies.some(z=>z.raider)?'bridge':'ranged'
  };
}
async function shot(name){
  await page.screenshot({path:fileURLToPath(new URL(name+'.jpg',out)),quality:92});
}
async function play(){
  const press=k=>page.keyboard.press(k), click=sel=>page.click(sel), snapshot=()=>page.evaluate(observe);
  const visible=s=>page.waitForSelector(s,{visible:true});
  const count=action=>inputs[action]=(inputs[action]||0)+1;
  async function place(key,x,z){
    const locate=()=>page.evaluate((x,z)=>{
      const api=window.__CORDON_CERO__,scene=api.getScene();
      const p=scene.projectToScreen(x,0,z);
      if(p&&document.elementFromPoint(p.x,p.y)===scene.renderer.domElement)return p;
      const b=api.getWorld().mapDef.bounds,r=document.querySelector('#minimap canvas').getBoundingClientRect();
      return {pan:true,x:r.left+(x-b.minX)/(b.maxX-b.minX)*r.width,y:r.top+(z-b.minZ)/(b.maxZ-b.minZ)*r.height};
    },x,z);
    let p=await locate();
    if(p.pan){
      await page.mouse.click(p.x,p.y);
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      p=await locate();
    }
    if(p.pan)return;
    await press(key);
    await page.mouse.click(p.x,p.y);
    await press('Escape');
    count(key);
  }
  await page.goto(url);
  await page.waitForFunction(()=>window.__CORDON_CERO__?.getScene().modelsLoaded);
  assert(await page.evaluate(()=>!window.qa));
  if(portable)assert(await page.evaluate(()=>!navigator.onLine));
  await click('#open-story');
  assert.equal((await page.$$('.pin:disabled')).length,9);
  await click('#deploy-story');await visible('#cc-skip');await click('#cc-skip');
  await page.waitForFunction(()=>{
    const a=window.__CORDON_CERO__,w=a.getWorld();
    return w.op?.mode==='story'&&w.mapId==='cibeles'&&w.started&&a.getScene().modelsLoaded;
  });
  assert.equal(await page.evaluate(()=>__CORDON_CERO__.getWorld().difficulty),'tactico');
  let tries=0,ordered=false;
  const start=Date.now();
  function record(s){
    const {wave,phase,kills,civilians,bridge,goal,soldiers,supplies}=s;
    const event={wave,phase,kills,civilians,bridge,goal,soldiers,supplies};
    trace.push(event);
    console.log(JSON.stringify(event));
  }
  while(Date.now()-start<480000){
    const s=await snapshot();
    if(s.finished){
      record(s);
      if(s.victory)break;
      assert(++tries<=2,'Se agotaron los reintentos de oleada');
      await visible('#btn-retry-level');await click('#btn-retry-level');
      await page.waitForFunction(()=>!__CORDON_CERO__.getWorld().ended);
      continue;
    }
    if(s.outro){
      await page.waitForFunction(()=>__CORDON_CERO__.getWorld().ended);
      continue;
    }
    if(s.convoy){
      await page.keyboard.down('Shift');await press('s');await page.keyboard.up('Shift');
      count('convoy');
    }
    if(s.phase==='prep'){
      if(!s.paused)await press('Space');
      record(s);
      if(!ordered){
        await press('5');await click('[data-goal="0"]');
        await page.waitForFunction(()=>__CORDON_CERO__.getWorld().soldiers.some(v=>v.assignment==='goal-0'));
        ordered=true;
      }
      for(const [x,z] of [[-6,13],[6,13],[2,17],[-3,18],[4,21]]){
        const a=await snapshot();
        if(a.turrets.length>=4||a.supplies<60)break;
        if(a.turrets.every(([u,v])=>Math.hypot(x-u,z-v)>2))await place('t',x,z);
      }
      for(const g of s.grates.slice(0,s.wave===1?1:2))if((await snapshot()).supplies>=25)await place('m',...g);
      for(let j=0;j<22;j++){
        const a=await snapshot();
        if(a.soldiers>=22||a.supplies<120)break;
        await place('j',0,13);
        if((await snapshot()).soldiers<=a.soldiers)break;
      }
      if(s.wave===1)await shot('preparacion');
      await click('#btn-send-now');
      await press('4');
      await page.waitForFunction(()=>__CORDON_CERO__.getWorld().phase==='active');
      continue;
    }
    if(!s.goal&&!s.assigned){await press('5');await click('[data-goal="0"]')}
    const priorities=['auto','bridge','ranged'];
    const taps=(3+priorities.indexOf(s.target)-priorities.indexOf(s.priority))%3;
    for(let i=0;i<taps;i++)await press('i');
    if(s.tank){await press('u');count('u')}
    if(s.drone&&s.elapsed<3)await place('o',0,7);
    if(s.flare&&s.elapsed>=5&&s.elapsed<=7){
      const [x,z]=s.grates[s.wave===1?0:1];
      await place('x',x,z-4);
    }
    if(s.strike)await place('g',...s.strike);
    if(s.ammo)await place('y',...s.ammo);
    if(s.elapsed>=20&&!inputs['oleada'+s.wave]){
      count('oleada'+s.wave);
      await shot('oleada-'+s.wave);
    }
    await delay(310);
  }
  const last=await snapshot();
  assert(last.victory&&last.goal&&last.civilians>=4&&last.wave===5);
  assert.equal(new Set(trace.filter(e=>e.phase==='prep').map(e=>e.wave)).size,5);
  await visible('#cinema[open].closing');await click('#cc-next');
  await visible('#after-mission');
  const chapters=await page.$$('#aar-chapters button');
  assert.equal(chapters.length,5);
  await chapters.at(-1).click();
  await page.focus('#aar-seek');await press('ArrowRight');
  await shot('informe');
  await press('End');
  assert.match(await page.$eval('#aar-snapshot',el=>el.innerText),new RegExp(last.kills+' abatidos'));
  const profile=await page.evaluate(()=>JSON.parse(localStorage.getItem('cc_career_1_0')));
  assert.equal(profile.wins,1);
  assert(profile.medals[0]>0);
  await click('#after-mission');
  async function unlocked(){
    await visible('.pin[aria-pressed=true]');
    assert.equal((await page.$$('.pin:disabled')).length,8);
    assert.match(await page.$eval('.pin[aria-pressed=true]',b=>b.ariaLabel),/Avenida Larga/);
    assert.equal(await page.evaluate(()=>__CORDON_CERO__.getScene().renderer.getContext().getError()),0);
  }
  await unlocked();await shot('avenida');
  await page.reload();await page.waitForFunction(()=>window.__CORDON_CERO__?.getScene().modelsLoaded);
  await click('#open-story');await unlocked();
  if(copies){
    // Usar el servidor del ZIP recién extraído. El HTML se jugó sin conexión.
    await click('#ops-gear');
    const saved=await downloadProfile(page,copies);
    assert.deepEqual(saved.profile,profile);
    const installed=await import(pathToFileURL(resolve(process.argv[transfer+1],'scripts/serve.mjs')));
    const pack=await installed.serve(0);
    try{
      await page.setOfflineMode(false);
      await page.goto(pack.url);
      await page.waitForFunction(()=>window.__CORDON_CERO__?.getScene().modelsLoaded);
      assert.equal(await page.evaluate(()=>localStorage.getItem('cc_career_1_0')),null);
      await click('#open-story');
      assert.equal((await page.$$('.pin:disabled')).length,9);
      await click('#ops-gear');
      await previewProfile(page,saved.archive);
      await visible('#archive-confirm');await click('#archive-confirm');
      await click('#ops-ready');await unlocked();
      await page.reload();await page.waitForFunction(()=>window.__CORDON_CERO__?.getScene().modelsLoaded);
      await click('#open-story');await unlocked();
      assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('cc_career_1_0'))),profile);
      await shot('traslado');
      console.log('Expediente trasladado del HTML al ZIP y recuperado al recargar');
    }finally{pack.server.close()}
  }
  assert.deepEqual(faults,[]);
  const report={portable,transfer:!!copies,seconds:Math.round((Date.now()-start)/1000),tries,stars:profile.medals[0],inputs,trace,faults};
  await writeFile(new URL('results.json',out),JSON.stringify(report,null,2));
  console.log('Cibeles superada · Avenida Larga disponible tras recargar',JSON.stringify(report));
}

try{
  browser=await puppeteer.launch({
    executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless:true,args:['--mute-audio'],defaultViewport:{width:1600,height:900},
    downloadBehavior:copies?{policy:'allow',downloadPath:copies}:undefined
  });
  page=await browser.newPage();
  if(portable)await page.setOfflineMode(true);
  page.on('pageerror',err=>faults.push(err.message.slice(0,240)));
  page.on('console',m=>{if(m.type()==='error')faults.push(m.text().slice(0,240))});
  await play();
}catch(err){
  if(page)await shot('error').catch(()=>{});
  throw err;
}finally{
  await browser?.close();
  server?.close();
}
