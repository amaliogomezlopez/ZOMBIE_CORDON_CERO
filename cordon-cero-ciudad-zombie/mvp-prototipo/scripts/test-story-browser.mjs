import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile, mkdtemp } from 'node:fs/promises';
import { downloadProfile, previewProfile } from './archive-browser.mjs';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { MISSIONS, EXTRA } from '../src/operations.js';

const out=new URL('../verify/historia/',import.meta.url);
await mkdir(out,{recursive:true});
const {server,url}=await serve(0,true);
const copies=await mkdtemp(new URL('expediente-',out));
let browser;
try{
  browser=await puppeteer.launch({
    executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless:true,args:['--mute-audio'],defaultViewport:{width:1366,height:768},
    downloadBehavior:{policy:'allow',downloadPath:copies}
  });
  const page=await browser.newPage(),faults=[],report=[];
  page.setDefaultTimeout(20000);
  page.on('pageerror',err=>faults.push(err.stack.slice(0,600)));
  page.on('console',m=>{if(m.type()==='error')faults.push(m.text().slice(0,220))});
  page.on('response',r=>{if(r.status()>=400)faults.push(r.status()+' '+r.url().slice(0,120))});
  const ev=(...args)=>page.evaluate(...args), wait=(...args)=>page.waitForFunction(...args);
  const click=sel=>page.click(sel), press=k=>page.keyboard.press(k);
  const visible=s=>page.waitForSelector(s,{visible:true});
  async function frames(n=2){
    await ev(n=>new Promise(resolve=>{
      const next=()=>n--?requestAnimationFrame(next):resolve();next();
    }),n);
  }
  async function shot(name){
    await frames(3);
    await page.screenshot({path:fileURLToPath(new URL(name+'.jpg',out)),quality:93});
  }
  const point=async(x,z,y=0)=>ev((x,y,z)=>qa.scene.projectToScreen(x,y,z),x,y,z);
  async function knock(x,z,label){
    const p=await point(x,z);
    assert(p&&p.y>62&&p.y<640&&p.x>0&&p.x<1350,JSON.stringify(p));
    for(let i=0;i<4;i++)await page.mouse.click(p.x,p.y);
    await visible('#postcard[open]');
    await wait(()=>document.querySelector('#postcard img').naturalWidth>0);
    assert.equal(await ev(()=>qa.w.speed),0);
    assert.match(await page.$eval('#postcard-place',e=>e.textContent),new RegExp(label));
    await shot('postal-'+label);
    await click('#postcard button');
  }
  await page.evaluateOnNewDocument(()=>{
    window.voices=[];
    const Audio=window.Audio;
    window.Audio=function(src){
      const a=new Audio(src);
      if(src.includes('historia/'))window.voices.push(a);
      return a;
    };
    window.Audio.prototype=Audio.prototype;
  });
  await page.goto(url);
  await wait(()=>window.qa?.scene.modelsLoaded);
  await shot('portada');
  await click('#open-story');await visible('#operations[open]');
  assert.equal((await page.$$('.pin:disabled')).length,9);
  await shot('mapa');
  await click('#iron');assert.match(await page.$eval('#iron',b=>b.textContent),/permanentes/);
  await click('#iron');
  await click('#ops-gear');
  assert.equal(await page.$('.extra-scene'),null);
  await page.select('#ops-kit','marksman');await click('[data-member="1"]');
  await click('#operations [data-team="2"]');
  await shot('cuartel');await click('#ops-ready');
  for(const [index,m] of MISSIONS.entries()){
    await visible('#operations[open] #deploy-story');
    assert.equal((await page.$$('.pin:disabled')).length,9-index);
    assert.match(await page.$eval('.pin[aria-pressed=true]',b=>b.ariaLabel),new RegExp(m.name));
    await click('#deploy-story');await visible('#cinema[open]');
    await wait(()=>voices.at(-1)?.currentTime>0&&voices.at(-1)?.duration>0);
    if(!index){
      await new Promise(r=>setTimeout(r,950));await click('#cc-play');await shot('vineta');
      assert(await ev(()=>voices.at(-1).paused));
      await click('#cc-sound');await click('#cc-next');
      assert(await ev(()=>voices.at(-1).volume===0&&voices.at(-1).paused));
      await click('#cc-prev');await click('#cc-sound');await click('#cc-play');
    }
    for(let n=1;n<4;n++){
      await click('#cc-next');
      await wait(()=>voices.at(-1).currentTime>0);
      assert.equal(await page.$eval('.film-sub span',e=>e.textContent),m.story[n][1]);
    }
    if(!index){await new Promise(r=>setTimeout(r,950));await shot('pagina')}
    const arrival=['cibeles','puerto'].includes(m.id);
    await click(arrival?'#cc-next':'#cc-skip');
    await wait(id=>qa.w.mapId===id&&qa.w.started&&qa.scene.modelsLoaded&&qa.w.op.mode==='story',{},m.id);
    if(arrival){
      await visible('#sector-ending');
      assert.deepEqual(await ev(()=>[qa.w.phaseTimer,qa.w.time]),[25,0]);
      await shot('vista-'+m.id);
      await wait(()=>qa.w.op.intro?.time>=3);
      assert(await ev(()=>qa.audio._sceneTrack===qa.w.op.intro&&qa.audio._activeVoices===1));
      await shot('vista-alta-'+m.id);
      if(index===0)await click('#sector-ending button');
      await wait(()=>!qa.w.op.intro);
      assert(await ev(()=>qa.w.phaseTimer>24));
    }
    await ev(()=>__CORDON_CERO__.setPaused(true));await frames(5);
    assert.equal(await ev(()=>qa.w.op.index),index);
    const getGl=()=>ev(()=>qa.scene.renderer.getContext().getError());
    assert.equal(await getGl(),0);
    await shot(m.id);
    await click('#objective');
    await wait(()=>document.querySelector('#mission-recap b')?.textContent.length>0);
    const objectives=await page.$eval('#mission-recap',el=>el.innerText);
    assert(objectives.includes(m.secondary)&&objectives.includes(m.gold),m.name);
    if(index===0)await shot('objetivos');
    await click('#objective');
    assert.equal(await page.$eval('#objective',b=>b.ariaExpanded),'false');
    if(!index){
      assert.deepEqual(await ev(()=>[qa.w.soldiers[0].kit,qa.w.soldiers[1].team]),['marksman',2]);
      await knock(0,-6,'Madrid');
      assert.deepEqual(await ev(()=>[qa.w.speed,qa.w.phase]),[0,'prep']);
      await press('5');
      assert(await ev(()=>qa.w.soldiers.filter(s=>s.selected).every(s=>s.team===0)&&qa.w.soldiers.some(s=>s.selected)));
      await page.keyboard.down('Shift');await press('Digit6');await page.keyboard.up('Shift');
      assert(await ev(()=>qa.w.soldiers[0].team===1));
      await press('6');
      await click('#group-orders');await click('[data-cmd="suppress"]');
      assert(await ev(()=>qa.w.soldiers.some(s=>s.selected&&s.firePolicy==='suppress')));
      await click('#group-orders');
      assert.equal(await page.$eval('[data-cmd="suppress"]',b=>b.ariaPressed),'true');
      await click('#group-orders');
      await press('l');
      const p=await point(-7,6),q=await point(6,6);
      await page.mouse.move(p.x,p.y);await page.mouse.down();await page.mouse.move(q.x,q.y,{steps:5});await page.mouse.up();
      assert(await ev(()=>qa.w.soldiers.filter(s=>s.selected&&!s.isElevated).some(s=>s.directive?.kind==='line')));
      await click('#field-support');
      assert.equal(await page.$eval('[data-tank=hold]',b=>b.ariaDisabled),'true');
      assert.equal(await page.$eval('[data-asset=gunship]',b=>b.ariaDisabled),'true');
      await shot('apoyos');await click('[data-asset=wire]');
      const pos=await point(7,3);await page.mouse.click(pos.x,pos.y);
      assert.equal(await ev(()=>qa.w.op.forts[0]?.type),'wire');
      await click('#field-power');await click('[data-power=lights]');
      assert.equal(await ev(()=>qa.w.op.grid.lights),false);
      assert.equal(await page.$eval('[data-power=lights]',b=>b.ariaPressed),'false');
      await click('[data-power=lights]');
      await ev(()=>qa.w.power.online=false);
      await visible('[data-power=lights].over');
      assert.match(await page.$eval('#command-popup p',p=>p.textContent),/generador/);
      await ev(()=>qa.w.power.online=true);
      await wait(()=>!document.querySelector('[data-power=lights].over'));
      await click('#command-popup header button');
      await click('#front-list button');
      assert(Math.abs(await ev(()=>qa.scene.camTarget.z)-(-32))<5);
      await click('#minimap canvas');await frames();
      await click('#btn-send-now');await frames(6);
      assert(await ev(()=>qa.w.zombies.length>0&&qa.w.zombies.every(z=>z.z<=-29)));
      assert(await ev(()=>document.querySelector('[data-tool=flare]').ariaDisabled==='false'&&document.querySelector('[data-tool=turret]').ariaDisabled==='true'));
      await visible('#front-list .hot');
      const selected=await ev(()=>qa.w.soldiers.filter(s=>s.selected).map(s=>s.id));
      await ev(async()=>{
        const sim=await import('./src/sim/world.js');
        sim.spawnZombie(qa.w,'walker',4,23);
        qa.w.op.hazards.push({type:'car',title:'¡Coche!',x:-12,z:0,left:1.4,duration:2.9,r:4,fromX:0,fromZ:-14});
      });
      await visible('#hotspot');
      await press('x');await press('8');
      assert.deepEqual(await ev(()=>[qa.scene.camTarget.x,qa.scene.camTarget.z,qa.tool]),[4,23,'flare']);
      await shot('alertas');
      await press('8');
      assert.deepEqual(await ev(()=>[qa.scene.camTarget.x,qa.scene.camTarget.z,qa.tool]),[-12,0,'flare']);
      assert.deepEqual(await ev(()=>qa.w.soldiers.filter(s=>s.selected).map(s=>s.id)),selected);
      await click('#hotspot');
      assert.equal(await ev(()=>qa.scene.camTarget.z),23);
      await ev(()=>{qa.w.op.hazards.pop();qa.w.zombies.pop()});
      await wait(()=>document.querySelector('#hotspot').hidden);
      await click('#minimap canvas');await frames();
      const pt=await point(5,2);await page.mouse.click(pt.x,pt.y);
      await wait(()=>document.querySelector('[data-tool=flare]').classList.contains('in-use'));
      await shot('asalto');
      await press('v');await wait(()=>qa.scene.cameraMode==='fpv');
      await wait(()=>document.querySelector('#operations-hud').hidden);
      await press('f');await press('v');await wait(()=>qa.scene.cameraMode==='tactical');
      await ev(()=>qa.retryLevelNow());
      assert.equal(await ev(()=>qa.w.op.forts.length),0);
    }
    if(index===5){
      await ev(()=>__CORDON_CERO__.setCam(-23,16,56,0,49));await frames();
      await knock(-27,17,'Barcelona');
    }
    if(index===2){
      await click('#objective-list [data-goal="0"]');
      assert(await ev(()=>qa.w.soldiers.some(s=>s.assignment==='goal-0')));
      await visible('[data-goal="0"][data-state=working]');
      await ev(async()=>{
        const sim=await import('./src/sim/world.js');
        const w=qa.w;w.waveIndex=4;sim.startWaveActive(w);
        w.op.elapsed=6;qa.stepSimulation(w,.05);
      });
      await wait(()=>!document.querySelector('#boss-alert').hidden);
      await click('#boss-alert');
      assert(await ev(()=>qa.w.soldiers.some(s=>s.mark)));
      await shot('celador');
    }
    // El recorrido jugado completo se mide en test:story:balance. Aquí
    // adelantamos el reloj para aislar las cámaras, navegación, voz y guardado.
    const n=await ev(async()=>{
      const w=qa.w,o=w.op;
      w.waveIndex=4;o.round=5;
      w.phase='active';w.phaseTimer=.01;
      if(o.index===8){
        const sim=await import('./src/sim/world.js');
        w.supplies=1500;
        const ok=[sim.callTank(w),sim.callSupplyTruck(w),sim.deployTurret(w,3,12,3,0),
          sim.deployDrone(w,0,7),sim.placeMinefield(w,-2,7),sim.deployMedbay(w,-3,14),
          sim.throwFlare(w,1,16)];
        if(!ok.every(Boolean))throw Error('Faltan apoyos en el encuadre de la pista '+ok);
        sim.spawnCrate(w,2,11);
      }
      w.civsSaved=18;w.civsTotal=18;w.power.online=true;w.gratesWelded=2;o.aids=1;
      o.bossDefeated=true;
      for(const node of o.nodes)node.done=true;
      if(o.index===1)o.nodes[0].z=35;
      qa.stepSimulation(w,.05);
      o.outro.time=2.7;
      w.speed=0;
      return w.soldiers.length;
    });
    await visible('#sector-ending');await shot('final-'+m.id);
    assert.equal(await page.$eval('#sector-ending strong',e=>e.textContent),m.end);
    await ev(()=>{qa.w.op.outro.time=4.7;qa.w.speed=1});
    await wait(()=>qa.audio._sceneTrack===qa.w.op.outro&&qa.audio._activeVoices===1);
    await ev(()=>{qa.w.speed=0;qa.w.op.outro.time=4.8});
    await shot('cierre-'+m.id);
    assert.equal(await ev(()=>qa.audio._activeVoices),0);
    if(index===8){
      assert(await ev(()=>qa.w.tank.active&&qa.w.truck.active&&qa.scene.turretMeshes.size>0
        &&qa.scene.medbayMeshes.size>0&&qa.scene.mineMeshes.size===3
        &&qa.scene.crateMeshes.size>0&&qa.scene.droneMeshes.size===1
        &&qa.scene.flareMeshes.size>0&&qa.scene.fx.visible));
    }
    assert.equal(await getGl(),0);
    if(index===0)await click('#sector-ending button');else await press('Escape');
    await visible('#cinema[open].closing');
    assert.equal(await ev(()=>qa.audio._sceneTrack),null);
    await wait(()=>voices.at(-1).currentTime>0);await click('#cc-next');
    if(index===9){
      await visible('#cinema[open].dry');
      assert.match(await page.$eval('.film-head strong',e=>e.textContent),/La última postal/);
      for(const [j,[who,line,effect]] of EXTRA.story.entries()){
        await wait(()=>voices.at(-1).currentTime>0);
        assert.equal(await page.$eval('.film-sub b',e=>e.textContent),who);
        assert.equal(await page.$eval('.film-sub span',e=>e.textContent),effect?'['+effect+'] '+line:line);
        if(j===1){
          await wait(()=>voices.at(-1).currentTime>1.3);
          await shot('reencuentro');
        }
        await click('#cc-next');
      }
    }
    await visible('#after-mission');
    if(index===9){
      assert.match(await page.$eval('#career-report',e=>e.textContent),/Campaña completa/);
      await click('#career-report .extra-scene');
      await visible('#cinema[open]');await click('#cc-skip');
      await shot('campana-completa');
    }else assert.equal(await page.$('#career-report .extra-scene'),null);
    await click('#aar-chapters button:last-child');
    assert.match(await page.$eval('#aar-seek',el=>el.getAttribute('aria-valuetext')),/Oleada 5/);
    assert.equal(await page.$eval('#aar-play',b=>b.ariaLabel),'Reproducir');
    await click('#btn-aar-replay');
    assert.match(await page.$eval('#aar-seek',el=>el.getAttribute('aria-valuetext')),/Oleada 1/);
    await click('#aar-play');
    await page.focus('#aar-seek');await press('End');
    assert(await page.$eval('#aar-seek',el=>el.value===el.max));
    const data=await ev(()=>JSON.parse(localStorage.getItem('cc_career_1_0')));
    assert.equal(data.wins,index+1);
    assert(data.medals[index]>0);
    assert.equal(await getGl(),0);
    report.push({id:m.id,final:m.end,medal:data.medals[index],units:n,exp:data.roster.s1.xp});
    if(!index){
      await shot('informe');
      await click('#career-report button');await visible('#ops-ready');
      assert.equal(await page.$eval('#ops-kit option[value=armor]',el=>el.disabled),false);
      await click('#ops-ready');
    }
    if(index<9)await click('#after-mission');
    console.log('Verificada',m.name,m.end);
    assert.deepEqual(faults,[]);
  }
  await page.reload();await wait(()=>window.qa?.scene.modelsLoaded);await click('#open-story');
  assert.equal((await page.$$('.pin:disabled')).length,0);
  await click('#ops-gear');
  assert.equal((await page.$$('[data-card]')).length,2);
  await click('.ops-postcards .extra-scene');
  await wait(()=>voices.at(-1)?.currentTime>0);
  assert.equal(await page.$eval('.film-sub span',e=>e.textContent),EXTRA.story[0][1]);
  await press('Escape');
  await wait(()=>!document.querySelector('#cinema').open);
  await shot('album');
  await click('[data-card=puerto]');await visible('#postcard[open]');await press('Escape');
  const localProfile=()=>ev(()=>JSON.parse(localStorage.getItem('cc_career_1_0')));
  const completed=await localProfile();
  const {archive,profile}=await downloadProfile(page,copies);
  assert.deepEqual(profile,completed);
  await click('#archive-new');await click('#archive-back');
  assert.deepEqual(await localProfile(),completed);
  await click('#archive-new');await click('#archive-confirm');
  assert.equal((await localProfile()).wins,0);
  assert.equal(await page.$('.ops-postcards .extra-scene'),null);
  await previewProfile(page,archive);
  assert.match(await page.$eval('#archive-preview',e=>e.textContent),/10 \/ 10 misiones/);
  await shot('expediente');
  await click('#archive-confirm');await visible('.ops-postcards .extra-scene');
  assert.deepEqual(await localProfile(),completed);
  await click('#iron');await previewProfile(page,archive);
  assert.match(await page.$eval('#archive-preview',e=>e.textContent),/campaña normal/);
  assert.equal(await page.$eval('#archive-actions',e=>e.hidden),true);
  await click('#archive-close');await click('#iron');
  await click('#ops-ready');await click('#iron');
  assert.equal((await page.$$('.pin:disabled')).length,9);
  await page.reload();await wait(()=>window.qa?.scene.modelsLoaded);await click('#open-story');
  assert.equal(await page.$eval('#iron',b=>b.ariaPressed),'true');
  assert.equal((await page.$$('.pin:disabled')).length,9);
  await click('#iron');await click('.ops-back');
  await click('#open-story');await click('.pin');await click('[data-id=asedio]');await click('#deploy-story');await visible('#cc-skip');
  await click('#cc-skip');await wait(()=>qa.w.op?.mode==='story'&&qa.w.started);
  assert.equal(await ev(()=>qa.w.op.intro),null);
  await ev(()=>{
    const w=qa.w;
    for(const s of w.soldiers)s.alive=false;
    qa.stepSimulation(w,.05);
  });
  await visible('#career-report .aar-advice');
  assert.match(await page.$eval('#career-report',b=>b.textContent),/Refugio/);
  await click('#btn-retry-level');
  await wait(()=>!qa.w.ended&&qa.w.started&&qa.w.op.index===0);
  assert.equal(await ev(()=>document.querySelector('#aar-chapters').childElementCount),0);
  await page.reload();await wait(()=>window.qa?.scene.modelsLoaded);
  assert.equal(await ev(()=>qa.w.difficulty),'asedio');
  await click('#open-survival');await click('#deploy-story');await wait(()=>qa.w.op?.mode==='survival');
  await ev(()=>{qa.w.op.round=8;qa.w.bridgeHp=0;qa.stepSimulation(qa.w,.05)});
  await visible('#after-mission');
  assert.match(await page.$eval('#aar-title',e=>e.textContent),/7 oleadas/);
  await click('#after-mission');
  assert.match(await page.$eval('#record',e=>e.textContent),/7 oleadas/);
  assert.deepEqual(faults,[]);
  await writeFile(new URL('historia.json',out),JSON.stringify({report,faults},null,2));
  console.log('Diez episodios, 54 locuciones, controles, postales, escena secreta, dos expedientes y récord de supervivencia correctos');
}finally{
  await browser?.close();
  server.close();
}
