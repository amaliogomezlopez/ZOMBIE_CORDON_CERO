// Build the double-click edition from the same ES modules, without a package manager.
// The game uses a directed acyclic import graph and 14 self-contained GLBs.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { posix } from 'node:path';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { MISSIONS, EXTRA } from '../src/operations.js';

const local = f => new URL('../' + f, import.meta.url);
const read = f => readFile(local(f),'utf8');
const b64 = async f => (await readFile(local(f))).toString('base64');
const names = new Map(), modules = [], visiting = new Set();
const binary = {};
for (const [,file] of (await read('src/view/modelLibrary.js')).matchAll(/file: '([\w-]+\.glb)'/g)) {
  binary[file] = await b64('vendor/models/' + file);
}
for (const file of await readdir(local('assets/audio/'))) {
  if (file.endsWith('.mp3')) binary[file] = await b64('assets/audio/' + file);
}
assert.equal(Object.keys(binary).length,14+58);
const storyFiles = await readdir(local('assets/historia/'));
const storyData = {};
for (const file of storyFiles) {
  if (!/^((\d\d|madrid|barcelona)\.webp|\d\d-[0-4]\.mp3)$/.test(file)) continue;
  const mime = file.endsWith('.mp3') ? 'audio/mpeg' : 'image/webp';
  storyData[file] = 'data:'+mime+';base64,'+await b64('assets/historia/'+file);
}
const pages=[...MISSIONS,EXTRA];
assert.equal(Object.keys(storyData).length,3+pages.length+pages.reduce((n,m)=>n+m.story.length,0));
assert(storyData['00.webp']);
for(const [i,page] of pages.entries()) {
  const key=String(i+1).padStart(2,'0');
  assert(storyData[key+'.webp']);
  for(let j=0;j<page.story.length;j++)assert(storyData[key+'-'+j+'.mp3']);
}
assert(storyData['madrid.webp'] && storyData['barcelona.webp']);
modules.push('const data = ' + JSON.stringify(binary) + ';\n' +
  'export function bytes(name) { const raw = data[name]; if(!raw) throw Error(name); ' +
  'return (Uint8Array.fromBase64 ? Uint8Array.fromBase64(raw) : Uint8Array.from(atob(raw),c=>c.charCodeAt(0))).buffer; }');

async function collect(file) {
  if (names.has(file)) return names.get(file);
  if (visiting.has(file)) throw Error('Dependencia circular en ' + file);
  visiting.add(file);
  let code = await read(file);
  if (file === 'src/operations.js') {
    code = 'const storyData = '+JSON.stringify(storyData)+';\n'+code.replace(
      /'\.\/assets\/historia\/' \+ (.*);/g,'storyData[$1];');
    assert(!code.includes('./assets/historia/'));
  } else if (file === 'src/view/modelLibrary.js') {
    assert(code.includes('this.loader.loadAsync(url)'));
    code = "import {bytes} from 'cc:0';\n" +
      code.replace('this.loader.loadAsync(url)', "this.loader.parseAsync(bytes(spec.file), '')");
  } else if (file === 'src/audio/zoomAudio.js') {
    const call = "fetch('./assets/audio/' + file)";
    assert(code.includes(call));
    code = "import {bytes} from 'cc:0';\n" + code.replace(call, 'new Response(bytes(file))');
  }
  const imports = /\bfrom\s+(['"])(\.\.?\/[^'"\n]+\.js)\1/g;
  const refs = new Map();
  for (const [, ,spec] of code.matchAll(imports)) {
    const dep = posix.join(posix.dirname(file),spec);
    if (!/^(src|vendor)\//.test(dep)) throw Error(dep);
    refs.set(spec, await collect(dep));
  }
  code = code.replace(imports, (_,quote,spec) => "from 'cc:" + refs.get(spec) + "'");
  const id = modules.length;
  modules.push(code);
  visiting.delete(file);
  names.set(file,id);
  return id;
}

const entry = await collect('src/main.js');
const packed = gzipSync(JSON.stringify({entry,modules}),{level:9}).toString('base64');
async function boot() {
  const block = document.getElementById('sector-data');
  const urls = [];
  try {
    const data = await (await fetch('data:application/gzip;base64,' + block.textContent)).blob();
    block.remove();
    const stream = data.stream().pipeThrough(new DecompressionStream('gzip'));
    const { entry, modules } = await new Response(stream).json();
    for (const src of modules) {
      const code = src.replace(/from 'cc:(\d+)'/g, (match,n) => "from '" + urls[n] + "'");
      urls.push(URL.createObjectURL(new Blob([code], {type:'text/javascript'})));
    }
    await import(urls[entry]);
  } catch (error) {
    console.error(error);
    document.querySelector('#btn-start span').textContent = 'Error de carga';
    document.querySelector('.briefing-lead').textContent =
      'Abre este archivo con Chrome o Edge actualizado y la aceleración gráfica activada.';
  } finally {
    for (const url of urls) URL.revokeObjectURL(url);
  }
}

const assets = [['sector04.webp','image/webp'],['Bangers-Regular.ttf','font/ttf'],['retratos.webp','image/webp']];
let css = await read('styles.css'), vars = '';
for (const [file,mime] of assets) {
  const uri = 'url("data:' + mime + ';base64,' + await b64('assets/art/' + file) + '")';
  const expr = "url('./assets/art/" + file + "')";
  assert(css.includes(expr));
  if (file === 'sector04.webp') {
    vars += ':root{--cc-cover:' + uri + '}\n';
    css = css.replaceAll(expr, 'var(--cc-cover)');
  } else css = css.replaceAll(expr, uri);
}
assert(!css.includes('./assets/'));
const credits = await Promise.all(['CREDITS-MODELOS-3D.md', 'assets/art/Bangers-OFL.txt',
  'assets/audio/LICENCIAS-AUDIO.txt','assets/historia/CREDITOS.txt','vendor/THREE-LICENSE.txt'].map(read));
const html = (await read('index.html'))
  .replace(/^[ \t]*<link rel="preload".*$/gm,'')
  .replace('<link rel="stylesheet" href="./styles.css" />', () => '<style>' + vars + css + '</style>')
  .replace('<script type="module" src="./src/main.js"></script>', () =>
    '<script type="text/plain" id="creditos">' + credits.join('\n\n').replace(/<\/script/gi,'<\\/script') + '</script>\n' +
    '<script type="application/octet-stream" id="sector-data">' + packed + '</script>\n' +
    '<script type="module">(' + boot.toString() + ')();</script>');
assert(html.includes('id="sector-data"'));
const destination = local('../Cordon-Cero-Jugar.html');
await writeFile(destination, html);
console.log(destination.href, Buffer.byteLength(html), names.size + ' módulos');
