// One WebP for all unit cards (row 1) and the infected (row 2).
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
    const light=new THREE.DirectionalLight(0xffd6a0,2.0);
    light.position.set(1,2,-1);
    const rim=new THREE.DirectionalLight(0xc0342a,2);
    rim.position.set(-2,1,1);
    scene.add(new THREE.HemisphereLight(0xfdf6ee,0x9397d5,1.3),light,rim);
    const horde=new Horde(scene);
    const art=qa.scene.ink;
    const roles=['SGT','FUS','MG','ING','MED','TAC','SNP','HVY','PYRO','EXO'];
    const types=Object.keys((await import('/src/config.js')).ZOMBIE_TYPES);
    const listings=[...document.querySelectorAll('.bestiary li')];
    if (types.length!==Object.keys(strains).length || listings.length!==types.length ||
        types.some((type,i)=>!strains[type] || type!==listings[i].dataset.type)) {
      throw Error('Los modelos y la guía de infectados no coinciden');
    }
    const sheet=document.createElement('canvas'), size=184;
    sheet.width=size*types.length;
    sheet.height=size*2;
    const ctx=sheet.getContext('2d');
    ctx.imageSmoothingQuality='high';
    const backdrops=[
      [0x4a3418,0x1c2a30,0x3a2218,0x4a3010,0x173432,0x1c2440,0x16343a,0x2e3218,0x4a1810,0x1a2048],
      [0x3e1f17,0x371612,0x2b1517,0x3d1d0f,0x1e1e17,0x2f1b19,0x271019,0x321411,0x1f1f0f,0x2a0c1d,0x3a1c15,0x10232b,0x2f1b10,0x222211,0x321f16,0x2f1617,0x1e1a29,0x0f221d,0x31150f,0x2c0f1c,0x0a272b,0x231c11,0x290b0e]
    ];
    const frame={
      walker:{dy:.015},runner:{dy:.139,dist:2.01},brute:{dy:.013,angle:-.72,dist:2.16},hazmat:{dy:.047},
      spitter:{dy:.018},crawler:{x:.5,y:.393},screamer:{dy:.056},
      charger:{x:.69,dy:.027,angle:-.49,dist:2.4},hurler:{dy:.012,dist:2.3},amalgam:{dy:.015,dist:2.56},
      rat:{x:.29,y:.233,dist:1.12,angle:.83},hound:{x:.42,y:.66,dist:2.0,angle:.83},
      armored:{dist:2.33,angle:-.66},warden:{dist:2.55,angle:-.55},colonel:{dist:2.42},docker:{dist:2.4},
      plague:{dist:2.43},carrier:{dist:2.22},digger:{dist:2.12}
    };
    for (const [i,type] of [...roles,...types].entries()) {
      const infected=i>=roles.length, col=infected?i-roles.length:i;
      const unit=infected?null:makeSpecialist(type);
      const crop=infected?(frame[type]||{dist:2.07}):{x:.13,y:1.545,angle:.7,dist:1.86};
      const {x=Math.sin(strains[type].lean)*.62+.1,y=.825+Math.cos(strains[type].lean)*.693,
        dy=0,angle=.65,dist=1.88}=infected?{...crop,dist:(crop.dist??1.88)*1.13}:crop;
      cam.position.set(x+Math.cos(angle)*dist,y+.16,Math.sin(angle)*dist);
      cam.lookAt(x,y+dy,0);
      if(unit) scene.add(unit.root);
      horde.update(infected?[{id:'z-32',alive:true,x:0,z:0,walkPhase:.145,angle:0,type,scale:1,hitFlash:0,attackTimer:0}]:[],cam);
      scene.background=new THREE.Color(backdrops[+infected][col]);
      art.render(scene,cam);
      ctx.drawImage(art.renderer.domElement,col*size,infected?size:0,size,size);
      if(unit) unit.root.removeFromParent();
    }
    return sheet.toDataURL('image/webp',.94).split(',')[1];
  });
  const bytes=Buffer.from(data,'base64');
  await writeFile(new URL('../assets/art/retratos.webp',import.meta.url),bytes);
  console.log('10 especialistas y 23 infectados · '+bytes.length+' bytes');
} finally {
  await browser?.close();
  server.close();
}
