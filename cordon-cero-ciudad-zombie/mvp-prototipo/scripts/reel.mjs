// Capture the real WebGL camera and master bus. Scripted staging only in this test page.
import puppeteer from 'puppeteer-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { serve } from './serve.mjs';
const { server,url } = await serve(0,true);
const output = new URL('../verify/reel/',import.meta.url);
await mkdir(output,{recursive:true});
let browser;
try {
  browser = await puppeteer.launch({
    executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless:true, args:['--mute-audio','--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader'],
    defaultViewport:{width:1600,height:900}
  });
  const errors=[];
  const page=await browser.newPage();
  page.on('pageerror',err=>{errors.push(err.message);console.error(err);});
  page.on('console',m=>{ if(m.type()==='error') errors.push(m.text()); });
  await page.evaluateOnNewDocument(()=>{
    let seed=4599;
    Math.random=()=>(seed=(1664525*seed+1013904223)>>>0)/4294967296;
  });
  await page.goto(url);
  await page.waitForFunction(()=>window.qa?.scene.modelsLoaded);
  await page.click('#btn-start');
  await page.addStyleTag({content:'body > :not(#viewport) { display:none !important }'});
  await page.exposeFunction('saveMovie',async data=>{
    await writeFile(new URL('captura.webm',output), Buffer.from(data,'base64'));
  });
  const result=await page.evaluate(async()=>{
    const sim=await import('/src/sim/world.js');
    const { w,scene:s,audio:a }=qa;
    const orbit=(x,y,z,dist,yaw,pitch)=>{
      if(s.cameraMode!=='free') qa.setCameraMode('free');
      s.camTarget.set(x,y,z);
      s.customCamHeight=true; s.camDist=dist; s.camYaw=yaw; s.freePitchDeg=pitch;
    };
    const next=()=>new Promise(ok=>requestAnimationFrame(ok));
    w.speed=0;
    await a.ready;
    await s.prewarmEffects();
    const camera=s.renderer.domElement.captureStream(30);
    const stereo=a.ctx.createMediaStreamDestination();
    a.master.connect(stereo);
    camera.addTrack(stereo.stream.getAudioTracks()[0]);
    const rec=new MediaRecorder(camera,{mimeType:'video/webm;codecs=vp8,opus',videoBitsPerSecond:13000000,audioBitsPerSecond:192000});
    const chunks=[];
    rec.ondataavailable=event=>{ if(event.data.size) chunks.push(event.data); };
    const done=new Promise(resolve=>{rec.onstop=resolve;});
    for(const gun of [...w.soldiers,...w.turrets]) {gun.fireCooldown=1.65;gun.stance='hold';}
    const types=['walker','runner','brute','hazmat','spitter','crawler','screamer'];
    for(let i=0;i<7;i++) {
      sim.spawnZombie(w,types[i],(i-3)*1.47,-5-(i===1||i===5?1:0));
      w.zombies.at(-1).speed*=.75;
    }
    function wave(n,z) {
      const row=['walker','walker','runner','walker','brute','walker','hazmat','walker','crawler','spitter','walker','runner','screamer','walker','runner','brute','walker','walker'];
      for(let i=0;i<n;i++) sim.spawnZombie(w,row[(i*5+Math.floor(i/17))%row.length],(i%17-8)*1.26+Math.random()*.59,z-Math.floor(i/17)*1.17-Math.random()*.46);
    }
    orbit(0,1.15,-5,9.6,-.08,7);
    for(let i=0;i<20;i++) await next();
    rec.start();
    w.speed=.5;
    let group=0,lastShot=0;
    const start=performance.now();
    for(;;){
      await next();
      const t=(performance.now()-start)/1000;
      if(t<3.12) {
        orbit(0,1.18,-5+t*.91,9.6-t*.28,-.08+t*.064,7-t*.85);
      } else if(t<5.55) {
        if(!group) {
          group=1;
          wave(145,-6.5);
          w.speed=.85;
        }
        orbit(-1.6,.98,8.6,4.35+(t-3.1)*.39,2.2+(t-3.1)*.25,13);
      } else if(t<8.5) {
        if(group===1){ group=2; sim.throwFlare(w,3,3); }
        orbit(-1,1.47,6.6,14.2-(t-5.55)*1.36,.51-(t-5.55)*.12,18-(t-5.55)*3.2);
      } else if(t<11.6) {
        if(group===2){group=3;qa.setCameraMode('fpv','s6');}
        s.fpvYaw=-1.67+.12*Math.sin((t-8.5)*1.9); s.fpvPitch=-.045;
        if(t>lastShot+.138){
          lastShot=t;
          const {dirX,dirZ}=s.getFpvAimVector();
          sim.fireFpvShot(w,w.soldiers[5],dirX,dirZ);
        }
      } else if(t<15.15) {
        if(group===3){group=4; wave(92,-3.4);w.speed=.7;}
        if(group===4&&t>12.26) {group=5;sim.callAirstrike(w,1,.48);}
        orbit(0,1.92,1.9,23+(t-11.6)*2.95,.36-(t-11.6)*.13,18+(t-11.6)*3.2);
      } else if(t<19.1) {
        if(group===5) {
          group=6;
          Object.assign(w.heli,{active:true,x:0,y:5,z:31,targetZ:29.5,targetY:3.64,downwash:.8});
          w.speed=1;
        }
        orbit(0,w.heli.y-.25,w.heli.z,16.9+(t-15.15)*1.55,2.54-(t-15.15)*.177,10+(t-15.15)*3.4);
      } else break;
    }
    rec.stop(); await done;
    a.master.disconnect(stereo);
    const blob=new Blob(chunks,{type:'video/webm'});
    const url=await new Promise(ok=>{
      const r=new FileReader(); r.onload=()=>ok(r.result); r.readAsDataURL(blob);
    });
    await window.saveMovie(url.split(',')[1]);
    return {size:blob.size,kills:w.kills,loaded:a.loadedCount,ended:w.ended};
  });
  console.log(result,errors);
  if(errors.length||result.ended||result.size<1000000||result.kills<1) process.exitCode=1;
} finally {
  await browser?.close();
  server.close();
}
