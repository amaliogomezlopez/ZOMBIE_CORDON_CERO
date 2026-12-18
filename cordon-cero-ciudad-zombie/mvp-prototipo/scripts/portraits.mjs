// Render the in-game models once. The HUD shares one small texture strip.
import puppeteer from 'puppeteer-core';
import { writeFile } from 'node:fs/promises';
import { serve } from './serve.mjs';
const { server,url } = await serve(0,true);
let browser;
try {
  browser = await puppeteer.launch({
    executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless:true, args:['--mute-audio','--enable-unsafe-swiftshader'],
    defaultViewport:{width:432,height:432}
  });
  const page = await browser.newPage();
  page.on('pageerror',e=>{throw e;});
  page.on('console',m=>{ if(m.type()==='error') console.error(m.text()); });
  await page.goto(url);
  await page.waitForFunction(()=>window.qa?.scene.modelsLoaded);
  const data = await page.evaluate(async () => {
    const THREE=await import('/vendor/three.module.js');
    const { makeSpecialist }=await import('/src/view/squad.js');
    const { Horde }=await import('/src/view/horde.js');
    const { strains }=await import('/src/view/infectedModels.js');
    const scene=new THREE.Scene(), cam=new THREE.PerspectiveCamera(26,1,.08,22);
    const light=new THREE.DirectionalLight(0xffe6bc,2.4);
    light.position.set(1,2,-1);
    const rim=new THREE.DirectionalLight(0x67c7ff,2);
    rim.position.set(-2,1,1);
    scene.add(new THREE.HemisphereLight(0xfdf6ee,0x9397d5,1.3),light,rim);
    const horde=new Horde(scene);
    const art=qa.scene.ink;
    const sheet=document.createElement('canvas'), size=216;
    sheet.width=size*7;
    sheet.height=size*2;
    const ctx=sheet.getContext('2d');
    ctx.imageSmoothingQuality='high';
    const roles=['SGT','FUS','MG','ING','MED','TAC','SNP'];
    for(let i=0; i<14; i++) {
      const col=i%7, infected=i>=7, crawler=i===12;
      const type=Object.keys(strains)[col];
      const unit=infected?null:makeSpecialist(roles[col]);
      const x=infected?(crawler?.5:Math.sin(strains[type].lean)*.62+.1):.19;
      const y=infected?(crawler?.393:.825+Math.cos(strains[type].lean)*.693):1.495;
      const angle=infected?(col===2?-.72:.65):.84;
      const dist=infected?(col===2?2.16:1.88):1.64;
      cam.position.set(x+Math.cos(angle)*dist,y+.16,Math.sin(angle)*dist);
      cam.lookAt(x,y+(infected?[.015,.084,.013,.047,.018,0,.056][col]:0),0);
      if(unit) scene.add(unit.root);
      horde.update(infected?[{id:'z-32',alive:true,x:0,z:0,walkPhase:.145,angle:0,type,scale:1,hitFlash:0,attackTimer:0}]:[],cam);
      const colors=infected?
        [0x944a37,0x85352c,0x683339,0x934626,0x494837,0x72423c,0x5f283c]:
        [0x8e6128,0x214657,0x33465a,0x754533,0x176060,0x3e3d6c,0x226681];
      scene.background=new THREE.Color(colors[col]);
      art.render(scene,cam);
      ctx.drawImage(art.renderer.domElement,col*size,infected?size:0,size,size);
      if(unit) unit.root.removeFromParent();
    }
    return sheet.toDataURL('image/webp',.94).split(',')[1];
  });
  const bytes=Buffer.from(data,'base64');
  await writeFile(new URL('../assets/art/retratos.webp',import.meta.url),bytes);
  console.log('14 retratos · '+bytes.length+' bytes');
} finally {
  await browser?.close();
  server.close();
}
