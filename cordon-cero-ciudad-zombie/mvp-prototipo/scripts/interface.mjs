import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const out = fileURLToPath(new URL('../verify/interfaz/',import.meta.url));
await mkdir(out,{recursive:true});
const {server,url} = await serve(0,true);
const errors = [], report = [];
let browser;
try {
  browser = await puppeteer.launch({
    executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless:true, args:['--mute-audio','--enable-unsafe-swiftshader'],
    defaultViewport:{width:1366,height:768}
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  const shot = name => page.screenshot({path:out+name+'.jpg',quality:94});
  page.on('pageerror',err=>{errors.push(String(err));console.error(err);});
  page.on('requestfailed',r=>errors.push(r.url()));
  page.on('console',m=>{ if(m.type()==='error') errors.push(m.text()); });
  await page.goto(url,{timeout:60000});
  await page.waitForFunction(()=>window.qa?.scene.modelsLoaded,{timeout:60000});
  await page.click('#btn-start-wiki');
  await page.evaluate(()=>new Promise((resolve,reject)=>{
    const im=new Image(); im.onload=resolve; im.onerror=reject; im.src='./assets/art/retratos.webp';
  }));
  await shot('guia');
  await page.click('#btn-close-wiki');
  await page.click('#btn-start');
  await page.waitForFunction(()=>qa.w.time>.35);
  await page.click('#btn-pause');
  await page.waitForFunction(()=>qa.w.speed===0);
  for (const [width,height] of [[1920,1080],[1366,768],[1280,720],[1160,660],[1024,640],[900,600]]) {
    await page.setViewport({width,height});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const row=await page.evaluate(()=>{
      const byId=id=>document.getElementById(id);
      const issues=[];
      for (const id of ['hud-top','hud-bottom','squad-strip','tool-dock']) {
        const node=byId(id);
        if(node.scrollWidth>node.clientWidth+1 || node.scrollHeight>node.clientHeight+1) issues.push(id);
      }
      if(byId('radio-panel').getBoundingClientRect().top<byId('hud-top').getBoundingClientRect().bottom) issues.push('radio');
      const clipped=[...document.querySelectorAll('.unit-name,.tool-name,.unit-state')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.textContent);
      return {width:innerWidth,issues,clipped};
    });
    report.push(row); console.log(row);
    await shot('mando-'+width);
  }
  await page.setViewport({width:1366,height:768});
  await page.keyboard.press('Tab');
  await page.waitForFunction(()=>qa.scene.tacPlane.visible);
  await shot('tactica');
  await page.keyboard.press('Tab');
  await page.click('.unit-card:nth-child(11) .unit-fpv-btn');
  await page.waitForFunction(()=>qa.scene.cameraMode==='fpv'&&!document.querySelector('#fpv-scope').classList.contains('hidden'));
  await shot('mira');
  await page.click('#btn-fpv-next');
  await page.waitForFunction(()=>qa.scene.fpvSoldierId==='s12');
  await page.keyboard.press('e');
  await page.waitForFunction(()=>qa.scene.fpvSoldierId==='s1');
  await page.keyboard.press('Space');
  await page.waitForFunction(()=>qa.w.speed>0);
  await page.mouse.click(683,384);
  await shot('primera-persona');
  await page.keyboard.press('v');
  await page.click('[data-tool=supply]');
  await page.waitForFunction(()=>qa.scene.truckMesh.visible);
  await page.click('#btn-send-now');
  await page.waitForFunction(()=>qa.w.zombies.length>0);
  await page.waitForFunction(()=>qa.w.time>2);
  await shot('oleada');
  await page.evaluate(()=>{qa.w.bridgeHp=0;});
  await page.waitForSelector('#aar-screen',{visible:true});
  await shot('informe');
  await page.click('#btn-retry-level');
  await page.waitForFunction(()=>qa.w.started&&!qa.w.ended&&qa.w.bridgeHp>0);
  await page.click('#btn-volume');
  await page.click('#btn-volume-mute');
  assert.equal(await page.evaluate(()=>qa.audio.enabled),false);
  await page.click('#btn-volume-mute');
  assert.equal(await page.evaluate(()=>qa.audio.enabled),true);
  await writeFile(out+'results.json',JSON.stringify({report,errors},null,2));
  assert.deepEqual(errors,[]);
  assert.equal(report.filter(r=>r.issues.length||r.clipped.length).length,0);
  console.log('Guía, mando, FPV, convoy, oleada, informe, reintento y sonido correctos');
} finally {
  await browser?.close();
  server.close();
}
