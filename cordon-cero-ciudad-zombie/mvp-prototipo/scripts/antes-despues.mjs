// Comparador autónomo de la ronda 9. Necesita verify/ronda9-antes, ronda9-previa y ronda9-despues,
// que genera scripts/showcase.mjs con los mismos encuadres.
import { readFile, writeFile } from 'node:fs/promises';
const local = file => new URL('../'+file, import.meta.url);
const data = async (file, mime) => 'data:'+mime+';base64,'+(await readFile(local(file))).toString('base64');
const scenes = {
  casco:'Desde el casco', frente:'La línea', infectados:'Infectados', mutantes:'Mutantes', jefes:'Jefes', escuadra:'Pelotón',
  barricadas:'Barricadas', asalto:'Asalto', tactica:'Mando nocturno', cibeles:'Cibeles', plaza:'Plaza', avenida:'Avenida',
};
const shots = [];
for (const [id,label] of Object.entries(scenes)) shots.push({ label,
  old:[await data(`verify/ronda9-antes/${id}.jpg`,'image/jpeg'),await data(`verify/ronda9-previa/${id}.jpg`,'image/jpeg')], now:await data(`verify/ronda9-despues/${id}.jpg`,'image/jpeg') });
const font = await data('assets/art/Bangers-Regular.ttf','font/ttf');
const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Cordón Cero · Antes y después de la ronda 9</title>
<style>
@font-face{font-family:Bangers;src:url("${font}")}
*{box-sizing:border-box}
body{margin:0;color:#fff6e0;background:#0b090f;font:15px "Segoe UI",system-ui,sans-serif}
main{width:min(96vw,1500px,150vh);margin:0 auto;padding:16px 0 28px}
h1{font:400 clamp(26px,4.4vh,46px)/1 Bangers,Impact,sans-serif;letter-spacing:.04em;margin:0 0 12px}
h1 em{color:#d8432c;font-style:normal}
label{display:block;margin-bottom:10px;color:#c9c0a8}
select{font:600 14px "Segoe UI",system-ui,sans-serif;color:#fff6e0;background:#1d1a24;border:1px solid #4a3f4c;border-radius:6px;padding:7px 10px;margin-left:6px}
nav{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
button{font:600 14px "Segoe UI",system-ui,sans-serif;color:#dfe8f5;background:#1d1a24;border:1px solid #4a3f4c;border-radius:6px;padding:8px 13px;cursor:pointer}
button:hover{background:#352c3a}
button[aria-pressed=true]{color:#fff6e0;background:#d8432c;border-color:#d8432c}
button:focus-visible,figure:focus-within{outline:3px solid #6ff0c0;outline-offset:2px}
figure{position:relative;margin:0;overflow:hidden;aspect-ratio:16/9;border-radius:8px;background:#1d1a24;--cut:50%}
img{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#old{clip-path:inset(0 calc(100% - var(--cut)) 0 0)}
i{position:absolute;left:var(--cut);top:0;bottom:0;width:3px;margin-left:-1px;background:#fff;pointer-events:none}
i::after{content:"";position:absolute;top:50%;left:50%;width:38px;height:38px;margin:-19px;border-radius:50%;background:#d8432c;border:3px solid #fff}
span{position:absolute;bottom:14px;padding:5px 14px;font:400 20px Bangers,Impact,sans-serif;letter-spacing:.06em;border-radius:5px;pointer-events:none}
#a{left:14px;background:#0b1020e6}#b{right:14px;color:#fff6e0;background:#d8432c}
input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:ew-resize}
</style></head><body><main>
<h1>Cordón <em>Cero</em> · antes y después</h1>
<label>Comparar con <select aria-label="Versión de referencia"><option value="0">Juego original</option><option value="1">Rediseño anterior, a todo color</option></select></label>
<nav aria-label="Escenas"></nav>
<figure><img id="now" alt=""><img id="old" alt=""><i></i><span id="a">Antes</span><span id="b">Después</span>
<input type="range" min="0" max="100" value="50" step=".1" aria-label="Porción visible de la versión anterior"></figure>
</main><script>
const shots=${JSON.stringify(shots)}, $=s=>document.querySelector(s), slider=$('input');
let current;
const move=()=>{ $('figure').style.setProperty('--cut',slider.value+'%'); $('#a').hidden=slider.value<12; $('#b').hidden=slider.value>88; };
slider.oninput=move;
for(const shot of shots){
  const b=document.createElement('button'); b.textContent=shot.label;
  b.onclick=()=>{
    current=b; $('#old').src=shot.old[$('select').value]; $('#now').src=shot.now; $('#old').alt=shot.label+' antes'; $('#now').alt=shot.label+' después';
    for(const x of document.querySelectorAll('button')) x.setAttribute('aria-pressed',x===b);
  };
  $('nav').append(b);
}
$('select').onchange=()=>{ $('#a').textContent=$('select').value==='1'?'Anterior':'Antes'; current.click(); };
$('button').click(); move();
</script></body></html>`;
await writeFile(local('../Cordon-Cero-Antes-Despues.html'), html);
console.log('Comparador · '+shots.length+' escenas · '+(html.length/1048576).toFixed(1)+' MB');
