// Verify the single-file edition with all networking disabled, including localhost.
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {writeFile} from 'node:fs/promises';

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
  await page.goto(new URL('../../Cordon-Cero-Jugar.html',import.meta.url).href);
  try {
    await page.waitForFunction(()=>window.__CORDON_CERO__?.getScene().modelsLoaded && decoded===58 ||
      document.querySelector('#btn-start span').textContent.includes('Error'), {timeout:30000});
    assert.deepEqual(faults,[]);
    const ready = await page.evaluate(()=>performance.now());
    await page.click('#btn-start');
    await page.click('#btn-send-now');
    await page.waitForFunction(()=>__CORDON_CERO__.getWorld().zombies.length>0, {timeout:10000});
    await page.keyboard.press('v');
    await page.waitForFunction(()=>__CORDON_CERO__.getScene().cameraMode==='fpv');
    await page.mouse.click(670,380);
    await page.keyboard.press('v');
    await page.waitForFunction(()=>__CORDON_CERO__.getScene().cameraMode==='tactical');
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
    Object.assign(result,{readyMs:Math.round(ready), faults});
    assert.equal(result.source,'file:');
    assert(!result.online && result.audio===58 && result.models===14 && result.font && result.started);
    assert(result.paused && result.zombies>0 && result.gl===0 && result.retry);
    assert.deepEqual(faults,[]);
    console.log(result);
    await writeFile(new URL('../verify/portable.json',import.meta.url), JSON.stringify(result,null,2));
    await page.screenshot({path:fileURLToPath(new URL('../verify/portable.jpg',import.meta.url)),quality:92});
  } catch(e) {console.error(faults);throw e;}
} finally { await browser?.close(); }
