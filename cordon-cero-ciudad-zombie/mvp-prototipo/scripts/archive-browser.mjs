import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';

export async function downloadProfile(page,directory){
  await page.click('#ops-archive');
  await page.click('#archive-export');
  let name;
  for(let i=0;i<100&&!name;i++){
    await delay(50);
    name=(await readdir(directory)).find(s=>s.endsWith('.json'));
  }
  assert(name,'Chrome no descargó el expediente');
  const archive=join(directory,name);
  const profile=JSON.parse(await readFile(archive,'utf8')).profile;
  return {archive,profile};
}

export async function previewProfile(page,archive){
  await page.click('#ops-archive');
  const [chooser]=await Promise.all([page.waitForFileChooser(),page.click('#archive-import')]);
  await chooser.accept([archive]);
  await page.waitForSelector('#archive-preview',{visible:true});
}
