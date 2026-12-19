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
    const light=new THREE.DirectionalLight(0xffe6bc,2.4);
    light.position.set(1,2,-1);
    const rim=new THREE.DirectionalLight(0x67c7ff,2);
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
      [0x8e6128,0x214657,0x33465a,0x754533,0x176060,0x3e3d6c,0x226681,0x555e2d,0x922d1c,0x473275],
      [0x944a37,0x85352c,0x683339,0x934626,0x494837,0x72423c,0x5f283c,0x783129,0x4c4a26,0x651e47,0x8b4432,
       0x275567,0x704128,0x525129,0x784c35,0x703538,0x494063,0x265347,0x773325,0x692545,0x195d67,0x544529,0x631c22]
    ];
    const frame={
      walker:{dy:.015},runner:{dy:.139,dist:2.01},brute:{dy:.013,angle:-.72,dist:2.16},hazmat:{dy:.047},
      spitter:{dy:.018},crawler:{x:.5,y:.393},screamer:{dy:.056},
      charger:{x:.69,dy:.027,angle:-.49,dist:2.4},hurler:{dy:.012,dist:2.3},amalgam:{dy:.015,dist:2.56},
      rat:{x:.29,y:.233,dist:1.12,angle:.83},hound:{x:.54,y:.633,dist:1.46,angle:.83},
      armored:{dist:2.33,angle:-.66},warden:{dist:2.55,angle:-.55},colonel:{dist:2.42},docker:{dist:2.4},
      plague:{dist:2.43},carrier:{dist:2.22},digger:{dist:2.12}
    };
    for (const [i,type] of [...roles,...types].entries()) {
      const infected=i>=roles.length, col=infected?i-roles.length:i;
      const unit=infected?null:makeSpecialist(type);
      const crop=infected?(frame[type]||{dist:2.07}):{x:.19,y:1.495,angle:.84,dist:1.64};
      const {x=Math.sin(strains[type].lean)*.62+.1,y=.825+Math.cos(strains[type].lean)*.693,
        dy=0,angle=.65,dist=1.88}=crop;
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
