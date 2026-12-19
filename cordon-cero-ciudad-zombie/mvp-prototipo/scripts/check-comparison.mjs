import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { mkdir } from 'node:fs/promises';
await mkdir(new URL('../verify/',import.meta.url),{recursive:true});
const browser=await puppeteer.launch({
  executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless:true, args:['--mute-audio'],
  defaultViewport:{width:1366,height:768}
});
try {
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('request',r=>{if(/^https?:/i.test(r.url())) errors.push(r.url().slice(0,256));});
  await page.setOfflineMode(true);
  await page.goto(new URL('../../Cordon-Cero-Comparador.html',import.meta.url).href);
  await page.waitForSelector('nav button');
  const results=await page.evaluate(async()=>{
    await document.fonts.ready;
    const sizes=[], clips=[], scenes=new Set();
    for(const button of document.querySelectorAll('nav button')) {
      button.click();
      const current=document.getElementById('now');
      if (button.getAttribute('aria-pressed')!=='true' || current.src===document.getElementById('past').src) {
        throw Error('Comparación inválida en '+button.textContent);
      }
      scenes.add(current.src);
      for(const img of document.images) {
        await img.decode();sizes.push([img.naturalWidth,img.naturalHeight]);
      }
    }
    const split=document.getElementById('split'), initial=split.value;
    for (const value of ['0','100',initial]) {
      split.value=value;
      split.dispatchEvent(new Event('input'));
      if (document.querySelector('figure').style.getPropertyValue('--cut')!==value+'%') throw Error('Divisor inactivo');
    }
    for (const button of document.querySelectorAll('section button')) {
      button.click();
      await new Promise((ok,fail)=>{ audio.onloadedmetadata=ok; audio.onerror=fail; });
      clips.push(+audio.duration.toFixed(2));
    }
    audio.pause();
    document.querySelector('nav button').click();
    await Promise.all([...document.images].map(img=>img.decode()));
    return {sizes,clips,scenes:scenes.size};
  });
  assert.equal(results.scenes,10);
  assert.equal(results.sizes.length,20);
  assert(results.sizes.every(([w,h])=>w===1366 && h===768));
  assert.equal(results.clips.length,9);
  assert(results.clips.every(v=>v>0));
  assert.deepEqual(errors,[]);
  console.log(results);
  await page.screenshot({path:fileURLToPath(new URL('../verify/comparador.jpg',import.meta.url)),quality:93,fullPage:true});
} finally { await browser.close(); }
