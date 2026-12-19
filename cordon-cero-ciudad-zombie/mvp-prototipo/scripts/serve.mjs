import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
const types = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css',
  '.glb':'model/gltf-binary', '.mp3':'audio/mpeg', '.wav':'audio/wav', '.webp':'image/webp',
  '.jpg':'image/jpeg', '.png':'image/png', '.woff2':'font/woff2', '.ttf':'font/ttf', '.bin':'application/octet-stream',
};
export async function serve(port = 0, instrument = false) {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const name = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
      const file = path.resolve(root, name);
      const mime = types[path.extname(file)];
      if (!mime || !file.startsWith(root) || !/^(?:index\.html|styles\.css|(?:src|vendor|assets)\/)/.test(name)) throw Error();
      let bytes = await fs.readFile(file);
      if (instrument && name === 'src/main.js') {
        bytes += '\nwindow.qa = {get w(){ return world }, get scene(){ return scene }, get tool(){ return activeTool }, hud, audio, startGame, resetGame, setCameraMode, stepSimulation, retryLevelNow };';
      }
      res.writeHead(200, { 'Content-Type':mime, 'Cache-Control':'no-cache' });
      res.end(bytes);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((ok, fail) => server.once('error', fail).listen(port, '127.0.0.1', ok));
  return { server, url:'http://127.0.0.1:' + server.address().port + '/' };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const launch = process.argv.includes('--open');
  const port = Number(process.argv[2] || 8765);
  const { url } = await serve(port).catch(error=>{
    if (launch && error.code==='EADDRINUSE') return serve(0);
    throw error;
  });
  console.log('Cordón Cero · ' + url);
  if (launch && process.platform==='win32') {
    // Open only the address we have just bound, even if another app owns 8765.
    const child = spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{
      windowsHide:true,stdio:'ignore',detached:true
    });
    child.on('error',()=>console.log('Abre el enlace de arriba en tu navegador.'));
    child.unref();
  }
}
