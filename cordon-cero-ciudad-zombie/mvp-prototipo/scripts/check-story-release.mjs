import assert from 'node:assert/strict';

// La comprobación usa los botones publicados. No requiere el servidor de QA.
export async function checkStoryRelease(page,portable) {
  await page.evaluateOnNewDocument(()=>{
    const Media=window.Audio;
    window.Audio=function(src){
      const a=new Media(src);
      if(src?.includes('historia/')||src?.startsWith('data:audio/mpeg'))window.storyAudio=a;
      return a;
    };
    window.Audio.prototype=Media.prototype;
  });
  await page.reload();
  await page.waitForFunction(()=>window.__CORDON_CERO__?.getScene().modelsLoaded);
  await page.click('#open-story');
  assert.equal((await page.$$('.pin:disabled')).length,9);
  await page.click('#deploy-story');
  await page.waitForFunction(()=>window.storyAudio?.currentTime>0);
  const info=await page.evaluate(async()=>{
    const decode=async sel=>{
      const bg=document.querySelector(sel).style.backgroundImage;
      const image=new Image();
      image.src=bg.slice(5,-2);
      await image.decode();
      return {width:image.naturalWidth,local:image.src.startsWith('data:image/webp')};
    };
    const a=window.storyAudio;
    return {map:await decode('.ops-chart'),comic:await decode('.frame-cut.current div'),
      voice:a.duration,embedded:a.src.startsWith('data:audio/mpeg'),online:navigator.onLine};
  });
  assert.equal(info.map.local,portable);
  assert.equal(info.comic.local,portable);
  assert.equal(info.embedded,portable);
  assert(info.map.width>900&&info.comic.width>900&&info.voice>1);
  if(portable)assert(!info.online);
  await page.click('#cc-skip');
  await page.waitForFunction(()=>{
    const a=__CORDON_CERO__;
    return a.getWorld().op?.mode==='story'&&a.getWorld().started&&a.getScene().modelsLoaded;
  });
  await page.keyboard.press('5');
  await page.click('[data-goal="0"]');
  await page.waitForFunction(()=>__CORDON_CERO__.getWorld().soldiers.some(s=>s.assignment==='goal-0'));
  assert.equal(await page.evaluate(()=>__CORDON_CERO__.getWorld().mapId),'cibeles');
  assert.equal(await page.evaluate(()=>__CORDON_CERO__.getScene().renderer.getContext().getError()),0);
  return info;
}
