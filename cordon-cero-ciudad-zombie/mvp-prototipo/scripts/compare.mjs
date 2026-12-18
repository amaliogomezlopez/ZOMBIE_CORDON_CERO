import { readFile,writeFile } from 'node:fs/promises';
const local = file => new URL('../'+file,import.meta.url);
const data = async (file,mime) => 'data:'+mime+';base64,'+(await readFile(local(file))).toString('base64');
const shots=[];
const bank=[];
for(const [id,label] of Object.entries({
  infectados:'Infectados',escuadra:'Escuadra',torreta:'Torreta',fpv:'Fusil',calle:'Calle',
  heli:'Águila-1',napalm:'Napalm',horda:'Horda',partida:'Mando',menu:'Portada',
})) {
  shots.push({label,old:await data('verify/antes/'+id+'.jpg','image/jpeg'),current:await data('verify/final/'+id+'.jpg','image/jpeg')});
}
for(const [id,label] of Object.entries({
  shot_rifle_2:'Fusil',shot_turret_burst:'Torreta',shot_sniper_1:'Francotirador',grenade_1:'Granada',
  explosion_1:'Explosión',flamethrower:'Lanzallamas',loop_rotor:'Rotor',brute:'Bruto',
})) bank.push({label,url:await data('assets/audio/'+id+'.mp3','audio/mpeg')});
bank.push({label:'Mezcla estéreo',url:await data('verify/muestra-sonido.mp3','audio/mpeg')});
const font=await data('assets/art/Bangers-Regular.ttf','font/ttf');
const before=JSON.parse(await readFile(local('verify/antes/results.json')));
const after=JSON.parse(await readFile(local('verify/final/results.json')));
const html=`<!DOCTYPE html>
<html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Cordón Cero · Antes y después</title>
<style>
@font-face{font-family:Bangers;src:url("${font}")}
*{box-sizing:border-box}
body{margin:0;color:#fffaea;background:#0a101e;font:15px "Segoe UI",sans-serif}
main{width:min(94vw,1320px,130vh);margin:2.1vh auto 4vh}
header,nav,footer,section{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
header{justify-content:space-between;margin-bottom:12px}
h1{font:400 clamp(30px,5vh,56px)/1.08 Bangers,Impact;letter-spacing:.045em;margin:0;transform:rotate(-2deg)}
em{color:#ffbc37;font-style:normal}
header strong,footer,h2{color:#a6bad7;letter-spacing:.06em;font:700 12px Consolas,monospace;text-transform:uppercase}
nav{margin:14px 0 10px;gap:5px}
button{color:#dde7f4;cursor:pointer;font:650 clamp(12px,1vw,15px) "Segoe UI",sans-serif;border:1px solid #394d68;background:#17243a;border-radius:4px;padding:7px 10px;flex:auto}
button:hover{background:#324867}
button[aria-pressed=true]{color:#111b2b;background:#ffbc37;border-color:#ffc750}
button:focus-visible,figure:focus-within{outline:2px solid #59f8be;outline-offset:3px}
figure{margin:0;position:relative;overflow:hidden;aspect-ratio:1366/768;background:#17243a;--cut:28%}
img{display:block;width:100%;height:100%;object-fit:contain;position:absolute;inset:0;pointer-events:none}
#past{clip-path:inset(0 calc(100% - var(--cut)) 0 0)}
.line{position:absolute;left:var(--cut);top:0;bottom:0;width:3px;background:white;box-shadow:0 0 9px #080918;pointer-events:none}
.line:after{content:'‹ ›';display:grid;place-items:center;position:absolute;bottom:17%;left:50%;transform:translateX(-50%);border-radius:50%;width:40px;height:40px;font:900 23px/1 system-ui;color:#12213a;background:#ffbc37;border:3px solid white;box-shadow:0 3px 6px #0008}
.tag{position:absolute;left:14px;bottom:14px;font:400 20px Bangers,Impact;letter-spacing:.07em;padding:5px 13px;background:#0a101edf;transform:skewX(-6deg)}
.now{left:auto;right:14px;color:#0a101e;background:#ffbc37}
input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:ew-resize;margin:0;touch-action:pan-y}
section{padding:10px 0;gap:5px}
h2{margin:0 4px 0 0;color:#58e9b9}
section button{padding:6px;font-size:12px}
section button::before{content:'▶';font-size:10px;margin-right:5px;color:#58e9b9}
section button[aria-pressed=true]::before{content:'■';color:#17243a}
footer{padding-top:8px;border-top:1px solid #30415b;justify-content:space-between;font-size:11px}
@media(max-width:700px){header strong{font-size:11px}button{padding:6px}h2{width:100%}.tag{font-size:14px;bottom:5px}.line:after{width:28px;height:28px;font-size:17px}}
</style>
<main>
<header><h1>Cordón <em>Cero</em></h1><strong>Sector 04 &nbsp; / &nbsp; Cartoon táctico</strong></header>
<nav aria-label="Comparar escenas"></nav>
<figure>
<img id="now" alt="Versión nueva"><img id="past" alt="Versión anterior">
<span class="tag">Antes</span><span class="tag now">Ahora</span><span class="line"></span>
<input id="split" type="range" min="0" max="100" value="28" aria-label="Porcentaje de la imagen anterior">
</figure>
<section aria-label="Muestras de efectos de sonido"><h2>Sonidos</h2></section>
<footer><span>Desliza la línea para comparar</span><span>320 infectados · Llamadas de dibujo por fotograma &nbsp; <em>${before.horde.calls.toLocaleString('de-DE')} → ${after.horde.calls}</em></span></footer>
</main>
<script>
const shots=${JSON.stringify(shots)}, sounds=${JSON.stringify(bank)};
const q=s=>document.querySelector(s), slider=q('input'), audio=new Audio();
audio.volume=.68;
function pick(button) {
  for(const item of button.parentElement.querySelectorAll('button')) item.setAttribute('aria-pressed',String(item===button));
}
for(const shot of shots) {
  const b=document.createElement('button');
  b.textContent=shot.label;
  b.onclick=()=>{
    q('#past').src=shot.old; q('#now').src=shot.current;
    q('#past').alt=shot.label+' antes'; q('#now').alt=shot.label+' ahora';
    pick(b);
  };
  q('nav').append(b);
}
slider.oninput=()=>{
  q('figure').style.setProperty('--cut',slider.value+'%');
  q('.tag').hidden=+slider.value<17; q('.now').hidden=+slider.value>83;
};
q('nav button').click();
for(const sound of sounds) {
  const b=document.createElement('button');
  b.textContent=sound.label;
  b.setAttribute('aria-pressed','false');
  b.onclick=()=>{
    const active=b.getAttribute('aria-pressed')==='true';
    audio.pause();
    if(active) { b.setAttribute('aria-pressed','false'); return; }
    pick(b);audio.src=sound.url;
    audio.onended=()=>b.setAttribute('aria-pressed','false');
    audio.play().catch(()=>b.setAttribute('aria-pressed','false'));
  };
  q('section').append(b);
}
</script></html>`;
await writeFile(local('../Cordon-Cero-Comparador.html'),html);
console.log('Comparador local · '+shots.length+' escenas y '+bank.length+' pistas');
