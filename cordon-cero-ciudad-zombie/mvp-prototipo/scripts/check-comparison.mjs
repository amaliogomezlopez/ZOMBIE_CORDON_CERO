import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const browser=await puppeteer.launch({
  executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless:true, args:['--mute-audio'],
  defaultViewport:{width:1366,height:768}
});
try {
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(new URL('../../Cordon-Cero-Comparador.html',import.meta.url).href);
  await page.waitForSelector('nav button');
  const results=await page.evaluate(async()=>{
    await document.fonts.ready;
    const sizes=[], clips=[];
    for(const button of document.querySelectorAll('nav button')) {
      button.click();
      for(const img of document.images) {
        await img.decode();sizes.push(img.naturalWidth);
      }
    }
    for (const button of document.querySelectorAll('section button')) {
      button.click();
      await new Promise((ok,fail)=>{ audio.onloadedmetadata=ok; audio.onerror=fail; });
      clips.push(+audio.duration.toFixed(2));
    }
    audio.pause();
    document.querySelector('nav button').click();
    await Promise.all([...document.images].map(img=>img.decode()));
    return {sizes,clips};
  });
  assert.equal(results.sizes.length,20);
  assert(results.sizes.every(w=>w===1366));
  assert.equal(results.clips.length,9);
  assert(results.clips.every(v=>v>0));
  assert.deepEqual(errors,[]);
  console.log(results);
  await page.screenshot({path:fileURLToPath(new URL('../verify/comparador.jpg',import.meta.url)),quality:93,fullPage:true});
} finally { await browser.close(); }
