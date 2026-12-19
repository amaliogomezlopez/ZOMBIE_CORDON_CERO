// Verify the single-file edition with all networking disabled, including localhost.
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {mkdir, writeFile} from 'node:fs/promises';
import { checkStoryRelease } from './check-story-release.mjs';

const out = new URL('../verify/',import.meta.url);
await mkdir(out,{recursive:true});
const source = process.argv[2] ? pathToFileURL(process.argv[2]) : new URL('../../Cordon-Cero-Jugar.html',import.meta.url);

let browser;
try {
  browser = await puppeteer.launch({
    executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless:true, args:['--mute-audio'], defaultViewport:{width:1366,height:768}
  });
  const page=await browser.newPage(), faults=[];
  page.on('pageerror', e => faults.push(String(e).slice(0,400)));
  page.on('console', m => {
    if (m.type()==='error' || m.type()==='warn') faults.push(m.text().slice(0,300));
  });
  page.on('request', r => {
    if (/^https?:/i.test(r.url())) faults.push(r.url().slice(0,256));
  });
  await page.setOfflineMode(true);
  await page.evaluateOnNewDocument(()=>{
    window.decoded = 0;
    const original = BaseAudioContext.prototype.decodeAudioData;
    BaseAudioContext.prototype.decodeAudioData = function (...args) {
      const result = original.apply(this,args);
      result.then(()=>window.decoded++);
      return result;
    };
  });
  await page.goto(source.href);
  try {
    await page.waitForFunction(()=>window.__CORDON_CERO__?.getScene().modelsLoaded && decoded===58 ||
      document.querySelector('#btn-start span').textContent.includes('Error'), {timeout:30000});
    assert.deepEqual(faults,[]);
    const ready = await page.evaluate(()=>performance.now());
    assert.equal(await page.evaluate(()=>__CORDON_CERO__.getWorld().difficulty),'tactico');
    await page.click('#btn-start');
    // Test the trigger before the wave so autonomous shots cannot affect the count.
    await page.keyboard.press('v');
    await page.waitForFunction(()=>__CORDON_CERO__.getScene().cameraMode==='fpv');
    const readShot = () => page.evaluate(()=>{
      const api=__CORDON_CERO__, w=api.getWorld(), id=api.getScene().fpvSoldierId;
      return {id, ammo:w.soldiers.find(s=>s.id===id)?.ammo, manual:w.fpvAim?.id===id,
        tracer:w.tracers.some(t=>t.fpv)};
    });
    const watch=await readShot();
    assert(watch.id && watch.ammo>0 && !watch.manual && !watch.tracer);
    await page.mouse.click(683,384);
    assert.deepEqual(await readShot(),watch,'Observar con V no debe consumir munición');
    await page.keyboard.press('f');
    assert.deepEqual(await readShot(),{...watch,manual:true},'F debe activar la puntería manual');
    await page.mouse.click(683,384);
    const shot=await readShot();
    assert.deepEqual(shot,{...watch,ammo:watch.ammo-1,manual:true,tracer:true},'El clic en V + F debe disparar una bala');
    await page.keyboard.press('v');
    await page.waitForFunction(()=>__CORDON_CERO__.getScene().cameraMode==='tactical' && !__CORDON_CERO__.getWorld().fpvAim);
    await page.click('#btn-send-now');
    await page.waitForFunction(()=>__CORDON_CERO__.getWorld().zombies.length>0, {timeout:10000});
    await page.keyboard.press('Space');
    await page.waitForFunction(()=>__CORDON_CERO__.getWorld().speed===0);
    const result = await page.evaluate(async()=>{
      await document.fonts.ready;
      const api = __CORDON_CERO__, s = api.getScene(), w = api.getWorld();
      const ret = { source:location.protocol, online:navigator.onLine, audio:decoded,
        models:s.models.stats.loadedCount, font:document.fonts.check('16px Bangers'),
        started:w.started, zombies:w.zombies.length, paused:w.speed===0, gl:s.renderer.getContext().getError() };
      api.retryLevel();
      await new Promise(resolve=>requestAnimationFrame(resolve));
      return {...ret, retry:api.getWorld().phase==='prep' && !api.getWorld().zombies.length};
    });
    Object.assign(result,{readyMs:Math.round(ready), fpv:{watch,shot}, faults});
    assert.equal(result.source,'file:');
    assert(!result.online && result.audio===58 && result.models===14 && result.font && result.started);
    assert(result.paused && result.zombies>0 && result.gl===0 && result.retry);
    // Rebuilding a scene must still work after the bootstrap revoked its blob URLs.
    await page.click('#btn-settings');
    await page.click('#settings [data-mode=asedio]');
    await page.click('.map-mini-btn[data-map="corredor"]');
    await page.click('#apply-settings');
    await page.waitForFunction(()=>__CORDON_CERO__.getWorld().mapId==='corredor' &&
      __CORDON_CERO__.getScene().modelsLoaded && __CORDON_CERO__.getWorld().time>0);
    result.secondMap=await page.evaluate(async()=>{
      const api=__CORDON_CERO__;
      api.setPaused(true);
      const w=api.getWorld();
      api.sendWave();
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const sample={seed:w.layoutSeed,models:api.getScene().models.stats.loadedCount,
        initial:w.zombies.length,mode:w.difficulty,raid:w.raids[0]?.size,gl:api.getScene().renderer.getContext().getError()};
      api.retryLevel();
      return {...sample,retry:api.getWorld().layoutSeed===sample.seed && api.getWorld().phase==='prep'};
    });
    const m2=result.secondMap;
    assert.equal(m2.mode,'asedio');
    assert.equal(m2.raid,22);
    assert(m2.models===14 && m2.seed>=10000 && m2.seed<100000 && m2.initial===57 && m2.retry && !m2.gl);
    assert.equal(await page.evaluate(()=>__CORDON_CERO__.getWorld().difficulty),'asedio');
    await page.keyboard.press('i');
    await page.click('#btn-send-now');
    await page.keyboard.press('x');
    await page.mouse.click(683,384);
    assert.deepEqual(await page.evaluate(()=>{
      const w=__CORDON_CERO__.getWorld();
      return [w.priority,w.flares.length];
    }),['bridge',1]);
    assert.deepEqual(faults,[]);
    await page.screenshot({path:fileURLToPath(new URL('portable.jpg',out)),quality:92});
    result.story=await checkStoryRelease(page,true);
    assert.deepEqual(faults,[]);
    console.log(result);
    await writeFile(new URL('portable.json',out), JSON.stringify(result,null,2));
  } catch(e) {console.error(faults);throw e;}
} finally { await browser?.close(); }
