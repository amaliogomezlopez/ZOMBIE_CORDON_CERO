import puppeteer from 'puppeteer-core';
import {serve} from './serve.mjs';
const {server,url}=await serve(0,true);
let browser;
try{
  browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--mute-audio'],defaultViewport:{width:1366,height:768}});
  for(const paused of [false,true]) {
    const page=await browser.newPage();
    page.on('pageerror',console.error);
    await page.goto(url);
    await page.waitForFunction(()=>window.qa?.scene.modelsLoaded && qa.scene.renderer.info.memory.geometries>0);
    await page.screenshot({type:'jpeg'});
    const data=await page.evaluate(async paused=>{
      const s=qa.scene, a=qa.audio;
      const before=a.loadedCount;
      const rows=[];
      let t0=performance.now(), time=t0,render=0,hud=0;
      const record=(obj,fn,capture)=>{
        const inner=obj[fn];
        obj[fn]=function(...args){
          const t=performance.now();
          const val=inner.apply(obj,args);
          capture(+(performance.now()-t).toFixed(2));
          return val;
        };
      };
      record(s,'syncAndRender',ms=>render=ms);
      record(qa.hud,'update',ms=>hud=ms);
      document.getElementById('btn-start').click();
      if(paused)qa.w.speed=0;
      const click=performance.now()-t0;
      for(let i=0;i<220;i++){
        await new Promise(ok=>requestAnimationFrame(ok));
        const now=performance.now();
        rows.push({i,delta:+(now-time).toFixed(1),render,hud,audio:a.loadedCount,programs:s.renderer.info.programs.length});
        time=now;render=hud=0;
      }
      return {paused,before,click,worst:rows.filter(r=>r.delta>12||r.i<4).slice(0,20)};
    },paused);
    console.log(JSON.stringify(data));
    await page.close();
  }
} finally { await browser?.close();server.close(); }
