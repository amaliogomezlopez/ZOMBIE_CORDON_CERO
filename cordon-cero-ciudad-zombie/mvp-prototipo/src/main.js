import { SIM_DT, KEY_LOCATIONS, COSTS, WAVES } from './config.js';
import { toolLock } from './sim/tools.js';
import {
  createInitialWorld,
  throwFlare,
  addBarricadeSegment,
  addConcreteWallSegment,
  deployTurret,
  cancelDelivery,
  placeMinefield,
  deployDrone,
  deployMedbay,
  dropAmmoSupply,
  callSupplyTruck,
  callAirstrike,
  sendNextWaveNow,
  dist,
  triggerExplosion,
  recruitSoldier,
  fireFpvShot,
  restartCurrentLevel,
  callTank,
  pushRadio,
} from './sim/world.js';
import { stepSimulation } from './sim/ai.js';
import { handsOccupied } from './sim/fpv.js';
import { ZoomAudioEngine } from './audio/zoomAudio.js';
import { CityScene } from './view/cityScene.js';
import { TacticalHUD } from './view/hud.js';

import { bindSettings, initialDifficulty, rememberDifficulty } from './view/settings.js';
import { planRaids, leadingRaider } from './sim/difficulty.js';
import { MAPS } from './maps.js';
import { campaignMenu } from './view/campaign.js';
import { operationWave } from './sim/operation.js';
import { orderPanel } from './view/orders.js';
import { MISSIONS } from './operations.js';
import { COMMANDS, command, clearDirective } from './sim/commands.js';
import { SUPPORT, supportLock, dispatch } from './sim/support.js';

let world = createInitialWorld('encrucijada', null, initialDifficulty());
const viewport = document.getElementById('viewport');
let scene = new CityScene(viewport, world);
const audio = new ZoomAudioEngine();
audio.prepare();

let activeTool = 'select';
let fpvSoldierId = null;
let dragStart = null;
let dragHover = null;
let panDragging = false;
let rightDragging = false;
let rightDragMoved = false;
let rightDownPos = { x: 0, y: 0 };
let leftFpvDragging = false;
let leftFpvMoved = false;
let leftDownPos = { x: 0, y: 0 };
let lastMouse = { x: 0, y: 0 };
const keys = new Set();
let aarShown = false;

let dom = scene.renderer.domElement;

const hud = new TacticalHUD({
  onStart: () => startGame(),
  onOpenPanel: pausePanel,
  onPriority: cyclePriority,
  onLocate: () => {
    const raid = world.raids[0];
    const g = world.grates.find(g => g.id === raid?.grateId);
    const threat = leadingRaider(world) || g;
    if (!threat) return;
    setCameraMode('tactical');
    scene.camTarget.set(threat.x, 0, threat.z);
    scene.customCamHeight = false;
    scene.camDist = Math.max(26, scene.camDist);
    clampCamTarget();
  },
  onRestart: () => resetGame(),
  onRetryLevel: () => retryLevelNow(),
  onSelectMap: (mapId) => switchMapTo(mapId, null),
  onSendNow: () => {
    audio.unlock();
    sendNextWaveNow(world);
  },
  onTogglePause: () => togglePause(),
  onToggleTac: () => {
    world.tacView = !world.tacView;
  },
  onToggleAudio: () => {
    audio.setEnabled(!audio.enabled);
    hud.setAudioState(audio.enabled);
  },
  onSetVolume: (v) => {
    const vol = audio.setVolume(v);
    hud.setVolumeUI(vol, !audio.enabled);
  },
  onSetSpeed: (spd) => {
    if (spd === 0 && world.speed > 0) world.prevSpeed = world.speed;
    world.speed = spd;
  },
  onSetCameraMode: (mode) => {
    if (mode === 'fpv') {
      if (scene.cameraMode === 'fpv') setCameraMode('tactical');
      else enterFpvForSoldier(getPreferredFpvSoldierId());
    } else {
      setCameraMode(mode);
    }
  },
  onGroundPreset: () => activateGroundPreset(),
  onEnterFpv: (soldierId) => enterFpvForSoldier(soldierId),
  onCycleFpv: (dir) => cycleFpvSoldier(dir),
  onToggleFpvAim: () => toggleFpvAim(),
  onTogglePointerLock: () => togglePointerLock(),
  onSelectTool: (tool) => {
    if (!isToolAllowed(tool, true)) return;
    if (tool === 'supply') {
      audio.unlock();
      callSupplyTruck(world);
      return;
    }
    if (tool === 'tank') {
      audio.unlock();
      callTank(world, false);
      return;
    }
    if (scene.cameraMode === 'fpv') setCameraMode('tactical');
    setTool(tool);
  },
  onSetStance: (stance) => {
    command(world,stance==='hold'?'hold':'clear');
  },
  onSelectSoldier: (id, additive) => {
    for (const s of world.soldiers) {
      if (s.id === id) {
        s.selected = additive ? !s.selected : true;
        if (s.selected && scene.cameraMode !== 'fpv') {
          scene.camTarget.x = s.x;
          scene.camTarget.z = s.z;
          if (scene.cameraMode === 'free') {
            scene.camTarget.y = Math.max(1.2, (s.y || 0) + 1.2);
            scene.customCamHeight = true;
          } else if ((s.y || 0) > 0.5) {
            scene.camTarget.y = s.y + 1.2;
            scene.customCamHeight = true;
          } else {
            scene.customCamHeight = false;
            scene.camTarget.y = 0;
          }
        }
      } else if (!additive) {
        s.selected = false;
      }
    }
  },
});

const campaign=campaignMenu(audio,{
  world:()=>world,
  pause:pausePanel,
  banner:(msg,ms)=>hud.showLevelBanner(msg,ms),
  launch(id,difficulty,options){
    rememberDifficulty(difficulty);
    switchMapTo(id,null,difficulty,options);
    if(!world.started)startGame();
  }
});
const ending=document.getElementById('sector-ending');
function skipScene(){
  const film=world.op?.intro||world.op?.outro;
  if(!film||world.ended)return;
  film.skip=true;
  world.speed=1;
}
ending.querySelector('button').onclick=skipScene;
const orders=orderPanel({
  world:()=>world,tool:setTool,banner:(message,ms)=>hud.showLevelBanner(message,ms),
  locate(p){
    if(!p)return;
    setCameraMode('tactical');
    scene.camTarget.set(p.x,0,p.z);
    scene.camDist=Math.max(32,scene.camDist);
    clampCamTarget();
  }
});
bindSettings(() => world, {
  pause: pausePanel,
  map: (map,mode) => switchMapTo(map,null,mode),
  difficulty(id) {
    if (world.difficulty === id) return;
    if (world.phase !== 'prep') {
      // Mantener la pausa del diálogo incluso si ya estaba pausado al abrirlo.
      const speed = world.prevSpeed;
      retryLevelNow();
      world.prevSpeed = speed;
      world.speed = 0;
    }
    world.difficulty = id;
    world.levelCheckpoint = { ...world.levelCheckpoint, difficulty:id };
    planRaids(world);
    hudTime = -Infinity;
  },
});

// El diálogo se puede cerrar con Esc. Una pausa previa sigue en vigor.
function pausePanel(panel) {
  keys.clear();
  hud.setVolumePopoverOpen(false);
  if (!world.started || world.ended || !world.speed) return;
  const pausedWorld = world;
  setPaused(true);
  panel.addEventListener('close', () => {
    if (world === pausedWorld && !world.speed && !document.hidden) setPaused(false);
  }, { once:true });
}

function cyclePriority() {
  world.priority = world.priority === 'auto' ? 'bridge' : world.priority === 'bridge' ? 'ranged' : 'auto';
  hud.showLevelBanner('Prioridad · '+({auto:'Fuego libre',bridge:'Puente',ranged:'Ataques a distancia'})[world.priority],1400);
  hudTime = -Infinity;
}
hud.setActiveMap?.(world.mapId);
hud.setVolumeUI?.(audio.getVolume(), !audio.enabled);
hud.prepare(world, scene);
const deployButton = document.getElementById('btn-start');
deployButton.querySelector('span').textContent = 'Desplegar';
deployButton.disabled = false;

function startGame() {
  audio.unlock();
  world.started = true;
  hud.showGameUI();
  hud.setActiveTool('select');
  setCameraMode('tactical');
  hud.showLevelBanner(world.op ? world.mapDef.shortName+' · '+operationWave(world).name :
    `${world.mapDef?.shortName || 'Sector 04'} · NIVEL 1: ${WAVES[0].name}`);
}

function switchMapTo(mapId, seed = null, difficulty = world.difficulty, options = null) {
  const safeId = Object.hasOwn(MAPS,mapId) ? mapId : 'encrucijada';
  const wasStarted = Boolean(world.started);
  if (document.pointerLockElement === dom) {
    document.exitPointerLock?.();
  }
  fpvSoldierId = null;
  dragStart = null;
  dragHover = null;
  panDragging = false;
  rightDragging = false;
  rightDragMoved = false;
  leftFpvDragging = false;
  leftFpvMoved = false;
  keys.clear();

  scene.dispose?.();
  world = createInitialWorld(safeId, seed, difficulty,options);
  scene = new CityScene(viewport, world);
  dom = scene.renderer.domElement;
  bindCanvasEvents(dom);

  accumulator = 0;
  hudTime = -Infinity;
  aarShown = false;
  menuReady = false;
  ending.hidden=true;
  document.body.classList.remove('cc-ending');
  audio.setFpvMode?.(false);
  hud.setActiveMap?.(safeId);
  setTool('select');

  if (wasStarted) {
    world.started = true;
    hud.showGameUI();
    hud.buildSquadCards(world.soldiers);
    setCameraMode('tactical');
    hud.setPauseState(false, false);
    const seedTag = world.layoutSeed ? ` · #${world.layoutSeed}` : '';
    hud.showLevelBanner(world.op?world.mapDef.shortName+' · '+operationWave(world).name:
      `${world.mapDef?.name || safeId}${seedTag} · NIVEL 1: ${WAVES[0].name}`);
  } else {
    hud.prepare(world, scene);
  }
  return safeId;
}

function isToolAllowed(tool, announce = false) {
  if(SUPPORT[tool]){
    const reason=supportLock(world,tool);
    if(reason&&announce)hud.showLevelBanner(reason,1200);
    return !reason;
  }
  const blocked = toolLock(world,tool);
  if (announce && blocked) {
    pushRadio(world,blocked.reason,'amber');
    hud.showLevelBanner(blocked.reason,1300);
  }
  return !blocked;
}

function togglePause() {
  if (!world.started || world.ended) return;
  if (world.speed > 0) {
    world.prevSpeed = world.speed;
    world.speed = 0;
  } else {
    world.speed = world.prevSpeed || 1;
  }
  hud.setPauseState(world.speed === 0, true);
}

function setPaused(paused) {
  if (paused) {
    if (world.speed > 0) world.prevSpeed = world.speed;
    world.speed = 0;
  } else {
    world.speed = world.prevSpeed || 1;
  }
  hud.setPauseState(world.speed === 0, world.started && !world.ended);
}

function setTool(tool) {
  activeTool = tool;
  dragStart = null;
  hud.setActiveTool(tool);
  if(COMMANDS[tool]||SUPPORT[tool]){
    hud.el.toolBanner.textContent=COMMANDS[tool]?.[1]||SUPPORT[tool][2];
    hud.el.toolBanner.classList.remove('hidden');
  }
  scene.updatePreview(null);
}

function getSelectedOrAll() {
  const sel = world.soldiers.filter((s) => s.alive && s.selected);
  return sel.length > 0 ? sel : world.soldiers.filter((s) => s.alive);
}

function giveOrder(s,order) {
  if(s.passenger)return;
  if(s.directive)clearDirective(world,s);
  cancelDelivery(world,s);
  s.order=order;
  s.intentGoalX=order?.x ?? null;
  s.intentGoalZ=order?.z ?? null;
}

function getPreferredFpvSoldierId() {
  const sel = world.soldiers.find((s) => s.alive && s.selected);
  if (sel) return sel.id;
  const first = world.soldiers.find((s) => s.alive);
  return first ? first.id : null;
}

function enterFpvForSoldier(soldierId) {
  if (!world.started || world.ended) return false;
  const target = world.soldiers.find((s) => s.alive && s.id === soldierId);
  if (!target) {
    if (!world.soldiers.some(s => s.alive)) setCameraMode('tactical');
    return false;
  }
  releaseFpvAim();
  for (const s of world.soldiers) s.selected = s.id === target.id;
  setTool('select');
  fpvSoldierId = target.id;
  scene.setCameraMode?.('fpv', target.id);
  audio.setFpvMode?.(true);
  hud.setCameraModeUI('fpv', target.id);
  hud.updateFpvHud(world, scene, target);
  return true;
}

function setCameraMode(mode, soldierId = null) {
  if (mode === 'fpv') {
    return enterFpvForSoldier(soldierId || getPreferredFpvSoldierId());
  }
  if (fpvSoldierId) releaseFpvAim();
  fpvSoldierId = null;
  const safeMode = mode === 'free' ? 'free' : 'tactical';
  scene.setCameraMode?.(safeMode, null);
  audio.setFpvMode?.(false);
  hud.setCameraModeUI(safeMode, null);
  return true;
}

function activateGroundPreset() {
  if (!world.started) startGame();
  setCameraMode('free');
  scene.setGroundLevelPreset?.();
}

function cycleFpvSoldier(dir) {
  // Keep the roster index of the fallen soldier, even when they just died.
  const roster = world.soldiers;
  const start = roster.findIndex(s => s.id === fpvSoldierId);
  for (let i = 1; i <= roster.length; i++) {
    const next = roster[(start + dir * i + roster.length) % roster.length];
    if (next?.alive) return enterFpvForSoldier(next.id);
  }
  setCameraMode('tactical');
}

function releaseFpvAim() {
  world.fpvAim = null;
  leftFpvDragging = leftFpvMoved = rightDragging = rightDragMoved = panDragging = false;
  viewport.classList.remove('dragging');
  keys.clear();
  if (document.pointerLockElement === dom) document.exitPointerLock?.();
  hudTime = -Infinity;
}

function toggleFpvAim() {
  if (scene.cameraMode !== 'fpv' || world.ended) return;
  if (world.fpvAim) return releaseFpvAim();
  const s = world.soldiers.find(u => u.id === fpvSoldierId);
  if (handsOccupied(s)) return;
  world.fpvAim = { id: s.id, yaw: scene.fpvYaw, pitch: scene.fpvPitch };
  hudTime = -Infinity;
}

function togglePointerLock() {
  if (scene.cameraMode !== 'fpv' || !world.fpvAim) return;
  if (document.pointerLockElement === dom) {
    document.exitPointerLock?.();
  } else {
    try {
      dom.requestPointerLock?.()?.catch?.(() => hud.setPointerLockUI(false));
    } catch {
      // Headless o navegadores sin permiso pointerLock
    }
  }
}

document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === dom && !world.fpvAim) document.exitPointerLock?.();
  hud.setPointerLockUI(document.pointerLockElement === dom);
});

function adjustOrbit(dyaw, dpitch) {
  if (typeof scene.adjustFreeOrbit === 'function') {
    scene.adjustFreeOrbit(dyaw, dpitch);
    return;
  }
  // Fallback defensivo
  if (scene.cameraMode === 'fpv') {
    scene.fpvYaw = (scene.fpvYaw || 0) + dyaw;
    scene.fpvPitch = Math.max(-0.55, Math.min(0.65, (scene.fpvPitch || 0) + dpitch));
  } else {
    scene.camYaw += dyaw;
  }
}

function fireManualFpvShot() {
  if (!world.started || world.ended || world.speed <= 0 ||
      scene.cameraMode !== 'fpv' || world.fpvAim?.id !== fpvSoldierId) return null;
  const s = world.soldiers.find((u) => u.id === fpvSoldierId);
  if (handsOccupied(s)) return null;
  audio.unlock();
  const aim = scene.getFpvAimVector();
  return fireFpvShot(world, s, aim.dirX, aim.dirZ, aim.pitch);
}

function retryLevelNow() {
  audio.unlock();
  const maybeNew = restartCurrentLevel(world);
  if (maybeNew && typeof maybeNew === 'object') {
    world = maybeNew;
    scene.world = world;
  }
  scene.resetDynamic?.(world);
  world.started = true;
  world.ended = false;
  world.victory = false;
  world.speed = world.prevSpeed || 1;
  accumulator = 0;
  hudTime = -Infinity;
  aarShown = false;
  if (Array.isArray(world.pendingEvents)) world.pendingEvents.length = 0;
  setTool('select');
  setCameraMode('tactical');
  hud.showGameUI();
  hud.buildSquadCards(world.soldiers);
  hud.setPauseState(false, false);
  const waveDef = operationWave(world);
  hud.showLevelBanner(`REINTENTO · NIVEL ${waveDef.num}: ${waveDef.name}`);
}

function resetGame() {
  window.location.reload();
}

// Exposición de depuración y QA automatizado
window.__CORDON_CERO__ = {
  getWorld: () => world,
  getScene: () => scene,
  startNow: () => {
    world.started = true;
    hud.showGameUI();
    hud.buildSquadCards(world.soldiers);
    hud.setActiveTool('select');
    setCameraMode('tactical');
  },
  setTac: (v) => { world.tacView = Boolean(v); },
  sendWave: () => sendNextWaveNow(world),
  setCam: (tx, tz, distVal, yawVal, pitchDegVal, tyVal) => {
    scene.camTarget.set(tx, tyVal !== undefined ? tyVal : scene.camTarget.y, tz);
    if (tyVal !== undefined) scene.customCamHeight = true;
    if (distVal !== undefined) scene.camDist = distVal;
    if (yawVal !== undefined) scene.camYaw = yawVal;
    if (pitchDegVal !== undefined) {
      if (scene.cameraMode === 'free') scene.freePitchDeg = pitchDegVal;
      else scene.customTacticalPitchDeg = pitchDegVal;
    }
  },
  setCameraMode: (mode, soldierId = null) => setCameraMode(mode, soldierId),
  setFpv: (soldierId = null) => {
    if (soldierId === false || soldierId === null) {
      if (soldierId === false) return setCameraMode('tactical');
      return enterFpvForSoldier(getPreferredFpvSoldierId());
    }
    return enterFpvForSoldier(soldierId);
  },
  setGround: () => activateGroundPreset(),
  setPaused: (paused) => setPaused(Boolean(paused)),
  retryLevel: () => retryLevelNow(),
  setMap: (mapId, seed = null) => switchMapTo(mapId, seed),
  setVolume: (v) => {
    const vol = audio.setVolume(v);
    hud.setVolumeUI?.(vol, !audio.enabled);
    return vol;
  },
  getVolume: () => audio.getVolume(),
  openWiki: () => hud.openWiki(),
};

// Teclado sin conflictos entre modos
window.addEventListener('keydown', (e) => {
  if(document.querySelector('dialog[open]')) return;
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  if (hud.el.wikiModal.open || document.getElementById('settings').open || world.ended) return;
  if (!world.started && e.target.closest('button') && (e.key==='Enter'||e.key===' ')) return;
  const k = e.key.toLowerCase();
  if(world.op?.intro||world.op?.outro){
    if(['escape','enter',' '].includes(k)){e.preventDefault();skipScene()}
    return;
  }
  keys.add(k);
  if (world.started && (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'PageUp' || e.key === 'PageDown')) {
    e.preventDefault();
  }

  if (!world.started) {
    if (k === 'enter' || k === ' ') {
      e.preventDefault();
      startGame();
    }
    return;
  }

  // Controles globales siempre activos
  if (k === ' ') {
    e.preventDefault();
    togglePause();
    return;
  }
  if (k === 'tab') {
    e.preventDefault();
    world.tacView = !world.tacView;
    return;
  }
  if (k === '1') { world.speed = 0.25; return; }
  if (k === '2') { world.speed = 1; return; }
  if (k === '3') { world.speed = 2; return; }
  if (k === '4') { world.speed = 3; return; }
  if (k === 'v') {
    if (e.repeat) return;
    if (scene.cameraMode === 'fpv') setCameraMode('tactical');
    else enterFpvForSoldier(getPreferredFpvSoldierId());
    return;
  }

  // Atajos específicos cuando está en Primera Persona (FPV)
  if (scene.cameraMode === 'fpv') {
    if (e.repeat) return;
    if (k === 'escape') {
      if (document.pointerLockElement === dom) document.exitPointerLock?.();
      else setCameraMode('tactical');
    } else if (k === 'q' || k === '[') {
      cycleFpvSoldier(-1);
    } else if (k === 'e' || k === ']') {
      cycleFpvSoldier(1);
    } else if (k === 'f') {
      toggleFpvAim();
    } else if (k === 'l') {
      togglePointerLock();
    }
    return;
  }

  // Atajos en cámara Táctica / Libre
  if (k === 'escape') {orders.close();setTool('select')}
  else if (/^(Digit|Numpad)[567]$/.test(e.code)&&!e.repeat)orders.team(Number(e.code.at(-1))-5,e.shiftKey);
  else if (k==='8'&&!e.repeat)orders.nextAlert();
  else if (k==='l'&&!e.repeat)setTool('line');
  else if (k === 'i' && !e.repeat) cyclePriority();
  else if (k === 'x' && isToolAllowed('flare', true)) setTool('flare');
  else if (k === 'b' && isToolAllowed('barricade', true)) setTool('barricade');
  else if (k === 'n' && isToolAllowed('concreteWall', true)) setTool('concreteWall');
  else if (k === 't' && isToolAllowed('turret', true)) setTool('turret');
  else if (k === 'r') setTool('weld');
  else if (k === 'm' && isToolAllowed('mine', true)) setTool('mine');
  else if (k === 'o' && isToolAllowed('drone', true)) setTool('drone');
  else if (k === 'p' && isToolAllowed('medbay', true)) setTool('medbay');
  else if (k === 'y' && isToolAllowed('ammoDrop', true)) setTool('ammoDrop');
  else if (k === 'g' && isToolAllowed('airstrike', true)) setTool('airstrike');
  else if (k === 'k' && isToolAllowed('recruitSniper', true)) setTool('recruitSniper');
  else if (k === 'j' && isToolAllowed('recruitRifle', true)) setTool('recruitRifle');
  else if (k === 'u' && !e.repeat && isToolAllowed('tank',true)) { audio.unlock(); callTank(world, false); }
  else if (k === 's' && e.shiftKey && !e.repeat && isToolAllowed('supply',true)) callSupplyTruck(world);
  else if (k === 'c') {
    for (const s of world.soldiers) s.selected = s.alive;
  } else if (k === 'z') {
    command(world,'clear');
  } else if (k === 'h') {
    command(world,'hold');
  }
});

window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

// Ratón sobre viewport 3D (re-enlazable al cambiar de mapa)
function bindCanvasEvents(el) {
  el.addEventListener('contextmenu', (e) => e.preventDefault());

  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (scene.cameraMode === 'fpv') return;
    const bounds = typeof scene.getCamBounds === 'function'
      ? scene.getCamBounds()
      : { minDist: scene.camDistMin, maxDist: scene.camDistMax };
    const step = Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), 180) * 0.0018;
    const nextDist = scene.camDist * Math.exp(step);
    scene.camDist = Math.max(bounds.minDist, Math.min(bounds.maxDist, nextDist));
    audio.setZoom(scene.getZoomT());
  }, { passive: false });

  el.addEventListener('mousedown', (e) => {
    if (!world.started || world.ended) return;
    audio.unlock();
    lastMouse = { x: e.clientX, y: e.clientY };

    // Controles de ratón dentro de FPV
    if (scene.cameraMode === 'fpv') {
      if (!world.fpvAim) return;
      if (document.pointerLockElement === dom) {
        if (e.button === 0) fireManualFpvShot();
        return;
      }
      if (e.button === 2 || e.button === 1) {
        rightDragging = true;
        rightDragMoved = true;
        viewport.classList.add('dragging');
        return;
      }
      if (e.button === 0) {
        leftFpvDragging = true;
        leftFpvMoved = false;
        leftDownPos = { x: e.clientX, y: e.clientY };
      }
      return;
    }

    if (e.button === 1) {
      panDragging = true;
      viewport.classList.add('dragging');
      return;
    }

    if (e.button === 2) {
      rightDragging = true;
      rightDragMoved = false;
      rightDownPos = { x: e.clientX, y: e.clientY };
      return;
    }

    const pt = scene.raycastGround(e.clientX, e.clientY);
    if (!pt) return;

    if (e.button === 0) {
      if (!isToolAllowed(activeTool,true)) { setTool('select'); return; }
      if(SUPPORT[activeTool]){
        const error=dispatch(world,activeTool,pt);
        if(error)hud.showLevelBanner(error,1200);
        else setTool('select');
      }else if(COMMANDS[activeTool]&&activeTool!=='line'){
        const error=command(world,activeTool,pt);
        if(error)hud.showLevelBanner(error,1400);
        else setTool('select');
      }else if (activeTool === 'barricade' || activeTool === 'concreteWall'||activeTool==='line') {
        dragStart = { x: pt.x, z: pt.z };
        dragHover = dragStart;
      } else if (activeTool === 'turret') {
        if (deployTurret(world, pt.x, pt.z, pt.x, pt.z - 5)) setTool('select');
      } else if (activeTool === 'flare') {
        if (throwFlare(world,pt.x,pt.z)) setTool('select');
      } else if (activeTool === 'mine') {
        if (placeMinefield(world, pt.x, pt.z)) {
          if (world.supplies < (COSTS.mine ?? 25)) setTool('select');
        }
      } else if (activeTool === 'drone') {
        if (deployDrone(world, pt.x, pt.z)) setTool('select');
      } else if (activeTool === 'medbay') {
        if (isToolAllowed('medbay', true) && deployMedbay(world, pt.x, pt.z)) setTool('select');
      } else if (activeTool === 'ammoDrop') {
        if (dropAmmoSupply(world, pt.x, pt.z)) setTool('select');
      } else if (activeTool === 'airstrike') {
        if (isToolAllowed('airstrike', true) && callAirstrike(world, pt.x, pt.z)) setTool('select');
      } else if (activeTool === 'recruitSniper') {
        if (recruitSoldier(world, 'SNP', pt.x, pt.z)) {
          hud.buildSquadCards(world.soldiers);
          setTool('select');
        }
      } else if (activeTool === 'recruitRifle') {
        if (recruitSoldier(world, 'FUS', pt.x, pt.z)) {
          hud.buildSquadCards(world.soldiers);
          setTool('select');
        }
      } else if (activeTool === 'weld') {
        assignWeldOrderAt(pt.x, pt.z);
        setTool('select');
      } else {
        let picked = null;
        let best = 2.6;
        for (const s of world.soldiers) {
          if (!s.alive) continue;
          const d = dist(s.x, s.z, pt.x, pt.z);
          if (d < best) { best = d; picked = s; }
        }
        if(!picked&&campaign.discover(pt,e,scene))return;
        if (picked) {
          for (const s of world.soldiers) {
            s.selected = s.id === picked.id ? (e.shiftKey ? !s.selected : true) : (e.shiftKey ? s.selected : false);
          }
        } else if (!e.shiftKey) {
          for (const s of world.soldiers) s.selected = false;
        }
      }
    }
  });
}

bindCanvasEvents(dom);

window.addEventListener('mousemove', (e) => {
  if (scene.cameraMode === 'fpv' && !world.fpvAim) return;
  // Pointer lock activo en FPV
  if (document.pointerLockElement === dom && scene.cameraMode === 'fpv') {
    const sens = world.soldiers.find((u) => u.id === fpvSoldierId)?.role === 'SNP' ? 0.0014 : 0.0030;
    adjustOrbit(e.movementX * sens, -e.movementY * sens);
    return;
  }

  // Arrastre FPV con ratón (derecho o izquierdo)
  if (scene.cameraMode === 'fpv') {
    if (rightDragging || leftFpvDragging) {
      const dx = e.clientX - lastMouse.x;
      const dy = e.clientY - lastMouse.y;
      lastMouse = { x: e.clientX, y: e.clientY };
      if (leftFpvDragging && Math.hypot(e.clientX - leftDownPos.x, e.clientY - leftDownPos.y) > 5) {
        leftFpvMoved = true;
      }
      const sens = world.soldiers.find((u) => u.id === fpvSoldierId)?.role === 'SNP' ? 0.0018 : 0.0042;
      adjustOrbit(dx * sens, -dy * sens);
    }
    return;
  }

  // Arrastre botón derecho: orbita/inclina 360° (con Shift: paneo lateral + altura)
  if (rightDragging) {
    const dx = e.clientX - lastMouse.x;
    const dy = e.clientY - lastMouse.y;
    lastMouse = { x: e.clientX, y: e.clientY };
    if (Math.hypot(e.clientX - rightDownPos.x, e.clientY - rightDownPos.y) > 5) {
      rightDragMoved = true;
      viewport.classList.add('dragging');
    }
    if (rightDragMoved) {
      if (e.shiftKey) {
        const rightX = Math.cos(scene.camYaw);
        const rightZ = -Math.sin(scene.camYaw);
        const panScale = Math.max(0.012, scene.camDist * 0.0015);
        scene.camTarget.x -= rightX * dx * panScale;
        scene.camTarget.z -= rightZ * dx * panScale;
        scene.adjustCameraHeight?.(dy * panScale);
        clampCamTarget();
      } else {
        adjustOrbit(-dx * 0.0068, dy * 0.0062);
      }
    }
    return;
  }

  // Arrastre botón central: paneo lateral/frontal (con Shift: paneo lateral + altura)
  if (panDragging) {
    const dx = e.clientX - lastMouse.x;
    const dy = e.clientY - lastMouse.y;
    lastMouse = { x: e.clientX, y: e.clientY };
    const rightX = Math.cos(scene.camYaw);
    const rightZ = -Math.sin(scene.camYaw);
    const panScale = Math.max(0.012, scene.camDist * 0.0016);
    if (e.shiftKey) {
      scene.camTarget.x -= rightX * dx * panScale;
      scene.camTarget.z -= rightZ * dx * panScale;
      scene.adjustCameraHeight?.(dy * panScale);
    } else {
      const fwdX = -Math.sin(scene.camYaw);
      const fwdZ = -Math.cos(scene.camYaw);
      scene.camTarget.x -= (rightX * dx - fwdX * dy) * panScale;
      scene.camTarget.z -= (rightZ * dx - fwdZ * dy) * panScale;
    }
    clampCamTarget();
    return;
  }

  if (!world.started) return;
  const pt = scene.raycastGround(e.clientX, e.clientY);
  dragHover = pt;
  if (!pt) {
    scene.updatePreview(null);
    return;
  }
  if(activeTool==='line'&&dragStart){
    scene.updatePreview({type:'barricade',x1:dragStart.x,z1:dragStart.z,x2:pt.x,z2:pt.z,color:0x5de4ff,height:.35});
  }else if(COMMANDS[activeTool]||SUPPORT[activeTool]){
    scene.updatePreview({type:'ring',x:pt.x,z:pt.z,radius:2.5,color:0x4af5d5});
  }else if (activeTool === 'barricade' && dragStart) {
    scene.updatePreview({ type: 'barricade', x1: dragStart.x, z1: dragStart.z, x2: pt.x, z2: pt.z, color: 0xf2b441, height: 1 });
  } else if (activeTool === 'concreteWall' && dragStart) {
    scene.updatePreview({ type: 'barricade', x1: dragStart.x, z1: dragStart.z, x2: pt.x, z2: pt.z, color: 0x59c8e8, height: 1.25 });
  } else if (activeTool === 'turret') {
    scene.updatePreview({ type: 'ring', x: pt.x, z: pt.z, radius: 1.8, color: 0x58e38c });
  } else if (activeTool === 'flare') {
    scene.updatePreview({type:'ring',x:pt.x,z:pt.z,radius:16,color:0xff6548});
  } else if (activeTool === 'mine') {
    scene.updatePreview({ type: 'ring', x: pt.x, z: pt.z, radius: 2.6, color: 0xff5a3c });
  } else if (activeTool === 'drone') {
    scene.updatePreview({ type: 'ring', x: pt.x, z: pt.z, radius: 3.0, color: 0x2ee8ff });
  } else if (activeTool === 'medbay') {
    scene.updatePreview({ type: 'ring', x: pt.x, z: pt.z, radius: 5.2, color: 0x2eff78 });
  } else if (activeTool === 'ammoDrop') {
    scene.updatePreview({ type: 'ring', x: pt.x, z: pt.z, radius: 7.8, color: 0xffd24a });
  } else if (activeTool === 'airstrike') {
    scene.updatePreview({ type: 'ring', x: pt.x, z: pt.z, radius: 8.5, color: 0xff8a3d });
  } else if (activeTool === 'recruitSniper') {
    scene.updatePreview({ type: 'ring', x: pt.x, z: pt.z, radius: 1.6, color: 0x59c8e8 });
  } else if (activeTool === 'recruitRifle') {
    scene.updatePreview({ type: 'ring', x: pt.x, z: pt.z, radius: 1.6, color: 0x58e38c });
  } else if (activeTool === 'weld') {
    scene.updatePreview({ type: 'ring', x: pt.x, z: pt.z, radius: 2.6, color: 0x59c8e8 });
  } else {
    scene.updatePreview(null);
  }
});

window.addEventListener('mouseup', (e) => {
  viewport.classList.remove('dragging');

  if (scene.cameraMode === 'fpv') {
    if (e.button === 0 && leftFpvDragging && !leftFpvMoved && document.pointerLockElement !== dom) {
      fireManualFpvShot();
    }
    leftFpvDragging = false;
    leftFpvMoved = false;
    rightDragging = false;
    rightDragMoved = false;
    return;
  }

  if (e.button === 2 && rightDragging) {
    const wasOrderClick = !rightDragMoved && world.started && !world.ended;
    rightDragging = false;
    rightDragMoved = false;
    if (wasOrderClick) {
      const pt = scene.raycastGround(e.clientX, e.clientY);
      if (pt) issueSmartRightClickOrder(pt.x, pt.z);
    }
    return;
  }

  panDragging = false;

  if (dragStart && !isToolAllowed(activeTool,true)) { setTool('select'); return; }
  if(activeTool==='line'&&dragStart){
    const error=command(world,'line',dragStart,dragHover||dragStart);
    hud.showLevelBanner(error||'Línea asignada',1000);
    setTool('select');
  }else if (activeTool === 'barricade' && dragStart && dragHover) {
    const added = addBarricadeSegment(world, dragStart.x, dragStart.z, dragHover.x, dragHover.z, 0.25, true);
    if (added > 0) {
      const eng = world.soldiers.find((s) => s.alive && !s.downed && s.role === 'ING');
      const lastB = world.barricades[world.barricades.length - 1];
      if (eng && lastB) giveOrder(eng,{ type: 'barricade', targetId: lastB.id, source: 'player' });
    }
    dragStart = null;
    scene.updatePreview(null);
    if (world.supplies < (COSTS.barricadeSegment ?? 10)) setTool('select');
  } else if (activeTool === 'concreteWall' && dragStart && dragHover) {
    const dx = dragHover.x - dragStart.x;
    const dz = dragHover.z - dragStart.z;
    const x2 = Math.hypot(dx, dz) < 0.8 ? dragStart.x + 3.4 : dragHover.x;
    const z2 = Math.hypot(dx, dz) < 0.8 ? dragStart.z : dragHover.z;
    const added = addConcreteWallSegment(world, dragStart.x, dragStart.z, x2, z2, 0.45, true);
    if (added > 0) {
      const eng = world.soldiers.find((s) => s.alive && !s.downed && s.role === 'ING');
      const lastB = world.barricades[world.barricades.length - 1];
      if (eng && lastB) giveOrder(eng,{ type: 'barricade', targetId: lastB.id, source: 'player' });
    }
    dragStart = null;
    scene.updatePreview(null);
    if (world.supplies < (COSTS.concreteWall ?? 35)) setTool('select');
  }
});

function assignWeldOrderAt(x, z) {
  const ready=s=>s.alive&&!s.downed&&!s.pinnedBy&&!s.passenger&&!s.isElevated&&!s.draggingId;
  const unit =
    world.soldiers.find((s) => s.selected && s.role === 'ING' && ready(s)) ||
    world.soldiers.find((s) => s.role === 'ING' && ready(s)) ||
    getSelectedOrAll().find(ready) || world.soldiers.find(ready);
  if (!unit) {hud.showLevelBanner('Sin personal disponible para reparar',1200);return}

  const grate = world.op?.hazards.find(h=>h.type==='tunnel'&&dist(h.x,h.z,x,z)<3.3) ||
    world.grates.find((g) => dist(g.x, g.z, x, z) < 5.2);
  if (grate) {
    giveOrder(unit,{ type: 'weld', targetId: grate.id, source: 'player' });
    return;
  }
  const gen = world.mapDef?.generator || KEY_LOCATIONS.generator;
  if (dist(gen.x, gen.z, x, z) < 5.2) {
    giveOrder(unit,{ type: 'power', source: 'player' });
    return;
  }
  const bar = world.barricades.find((b) => dist(b.x, b.z, x, z) < 4.0);
  if (bar) {
    giveOrder(unit,{ type: 'barricade', targetId: bar.id, source: 'player' });
  }
}

function issueSmartRightClickOrder(x, z) {
  const task=world.op&&[world.op.aid,...world.op.nodes].find(n=>n&&!n.done&&dist(x,z,n.x,n.z)<2.7);
  if(task){orders.send(task);return}
  const barrel = world.barrels.find((b) => b.alive && dist(b.x, b.z, x, z) < 2.2);
  if (barrel) {
    barrel.alive = false;
    barrel.hp = 0;
    triggerExplosion(world, barrel.x, barrel.z, 7.6, 190, true);
    return;
  }

  const downed = world.soldiers.find((s) => s.alive && s.downed && dist(s.x, s.z, x, z) < 2.6);
  if (downed) {
    const ground = getSelectedOrAll().filter(s=>!s.downed && !s.isElevated);
    const medic = ground.find(s=>s.role==='MED') || ground[0];
    if (medic) giveOrder(medic,{ type: 'revive', targetId: downed.id, source: 'player' });
    return;
  }

  const tur = world.turrets.find((t) => dist(t.x, t.z, x, z) < 2.8);
  if (tur && tur.ammo < tur.maxAmmo * 0.85) {
    const u = getSelectedOrAll().find(s => !s.downed && !s.isElevated);
    if (u && tur.reloadingBy!==u.id) {
      const cr = world.cratesOnGround[0];
      giveOrder(u,{ type: 'reloadTurret', targetId: tur.id, crateId: cr ? cr.id : null, source: 'player' });
      tur.reloadingBy = u.id;
    }
    return;
  }

  const gen = world.mapDef?.generator || KEY_LOCATIONS.generator;
  if (world.grates.some((g) => dist(g.x, g.z, x, z) < 3.6) || dist(gen.x, gen.z, x, z) < 3.6) {
    assignWeldOrderAt(x, z);
    return;
  }

  const units = getSelectedOrAll().filter((s) => !s.downed && !s.isElevated);
  units.forEach((s, i) => {
    const columns = Math.min(4,units.length - Math.floor(i/4)*4);
    const col = (i % 4) - (columns - 1) / 2;
    const row = Math.floor(i / 4);
    giveOrder(s,{ type: 'move', x: x + col * 1.9, z: z + row * 1.9, source: 'player' });
  });
}

function clampCamTarget() {
  const bounds = typeof scene.getCamBounds === 'function'
    ? scene.getCamBounds()
    : { targetLim: scene.cameraMode === 'free' ? 44 : 38, minTargetY: 0.35, maxTargetY: 28 };
  const lim = bounds.targetLim;
  scene.camTarget.x = Math.max(-lim, Math.min(lim, scene.camTarget.x));
  scene.camTarget.z = Math.max(-lim, Math.min(lim, scene.camTarget.z));
  if (scene.customCamHeight) {
    scene.camTarget.y = Math.max(bounds.minTargetY, Math.min(bounds.maxTargetY, scene.camTarget.y));
  }
}

function updateCameraControls(dt) {
  if (scene.cameraMode === 'fpv') {
    if (!world.fpvAim) return;
    const active = world.soldiers.find((s) => s.id === fpvSoldierId);
    const isSniper = active?.role === 'SNP';
    const turnRate = (isSniper ? 0.65 : 1.55) * dt;
    const pitchRate = (isSniper ? 0.45 : 1.05) * dt;
    let dyaw = 0;
    let dpitch = 0;
    if (keys.has('a') || keys.has('arrowleft')) dyaw -= turnRate;
    if (keys.has('d') || keys.has('arrowright')) dyaw += turnRate;
    if (keys.has('w') || keys.has('arrowup')) dpitch += pitchRate;
    if (keys.has('s') || keys.has('arrowdown')) dpitch -= pitchRate;
    if (dyaw !== 0 || dpitch !== 0) adjustOrbit(dyaw, dpitch);
    return;
  }

  const spd = Math.max(4.5, scene.camDist * (scene.cameraMode === 'free' ? 0.72 : 0.60)) * dt;
  const heightSpd = Math.max(5.5, scene.camDist * 0.45) * dt;
  const fwdX = -Math.sin(scene.camYaw);
  const fwdZ = -Math.cos(scene.camYaw);
  const rightX = Math.cos(scene.camYaw);
  const rightZ = -Math.sin(scene.camYaw);
  const shiftHeld = keys.has('shift');

  if (keys.has('w') || (!shiftHeld && keys.has('arrowup'))) { scene.camTarget.x += fwdX * spd; scene.camTarget.z += fwdZ * spd; }
  if ((!shiftHeld && keys.has('s')) || (!shiftHeld && keys.has('arrowdown'))) { scene.camTarget.x -= fwdX * spd; scene.camTarget.z -= fwdZ * spd; }
  if (keys.has('a') || keys.has('arrowleft')) { scene.camTarget.x -= rightX * spd; scene.camTarget.z -= rightZ * spd; }
  if (keys.has('d') || keys.has('arrowright')) { scene.camTarget.x += rightX * spd; scene.camTarget.z += rightZ * spd; }
  if (keys.has('q')) scene.camYaw -= 1.35 * dt;
  if (keys.has('e')) scene.camYaw += 1.35 * dt;

  // Shift + Flecha arriba/abajo: inclinar la vista hacia arriba/abajo
  if (shiftHeld && keys.has('arrowup')) adjustOrbit(0, -1.05 * dt);
  if (shiftHeld && keys.has('arrowdown')) adjustOrbit(0, 1.05 * dt);

  // RePág / AvPág o [ / ]: subir/bajar altura de cámara (suelo <-> azoteas)
  if (keys.has('pageup') || keys.has(']')) scene.adjustCameraHeight?.(heightSpd);
  if (keys.has('pagedown') || keys.has('[')) scene.adjustCameraHeight?.(-heightSpd);

  clampCamTarget();
}

// Bucle principal: Simulación a tick fijo 20 Hz desacoplada del render 60 FPS
let lastTs = performance.now();
let accumulator = 0;
let hudTime = -Infinity;
let menuReady = false;

document.addEventListener('visibilitychange', () => {
  keys.clear();
  lastTs = performance.now();
  if (document.hidden && world.started && !world.ended && world.speed>0 && !world.op?.intro && !world.op?.outro) setPaused(true);
});

function frame(ts) {
  requestAnimationFrame(frame);
  const rawDt = Math.max(0, Math.min(0.05, (ts - lastTs) / 1000));
  lastTs = ts;
  if (document.hidden || (world.ended && aarShown)) return;
  if (!world.started) {
    // Prewarm shaders once under the illustration. Leave an idle menu idle.
    if (!menuReady && scene.modelsLoaded) {
      scene.syncAndRender(0);
      menuReady = true;
      scene.prewarmEffects().catch(error=>console.warn('Precarga de efectos',error));
    }
    return;
  }
  if(!world.op?.intro&&!world.op?.outro)updateCameraControls(rawDt);

  if (world.started && !world.ended) {
    const fpv = scene.cameraMode === 'fpv';
    // Audio's right vector follows Three's local +X, including when facing east or west.
    audio.setListener(scene.camera.position, fpv ? scene.camera.rotation.y : scene.camYaw, fpv);
    audio.setZoom(scene.getZoomT());
    const simDt = rawDt * world.speed;
    accumulator += simDt;
    let steps = 0;
    while (accumulator >= SIM_DT && steps < 5) {
      scene.motion.capture(world.zombies);
      scene.motion.capture(world.soldiers);
      scene.motion.capture(world.civilians);
      if(world.op){
        scene.motion.capture(world.op.assets);
        scene.motion.capture(world.op.nodes);
        if(world.op.aid)scene.motion.capture([world.op.aid]);
      }
      stepSimulation(world, SIM_DT);
      accumulator -= SIM_DT;
      steps++;
    }
    if (world.pendingEvents.length > 0) {
      for (const ev of world.pendingEvents) {
        if (fpvSoldierId && ev.shooterId === fpvSoldierId && (ev.type === 'shot' || ev.type === 'sniper')) {
          ev.fpv = true;
          hud.triggerFpvRecoil(ev.role === 'SNP', ev);
        }
        if (ev.type === 'blood') {
          scene.burst?.blood(ev.x, ev.y ?? 1.0, ev.z, ev.dx ?? 0, ev.dz ?? 0, ev.count ?? 6, ev.scale ?? 0.65);
          continue;
        }
        if (ev.type === 'levelup') {
          const wDef = WAVES[Math.min(world.waveIndex, WAVES.length - 1)];
          hud.showLevelBanner(ev.label || `NIVEL ${ev.level || wDef.num}: ${ev.name || wDef.name}`);
        } else if (ev.type === 'reinforce') {
          hud.buildSquadCards(world.soldiers);
          hud.showLevelBanner(`REFUERZOS + ARMAS NV.${ev.tier || world.weaponTier}`);
        } else if (ev.type === 'weaponUpgrade') {
          hud.showLevelBanner(`ARMAS NV.${ev.tier || world.weaponTier}: ${ev.label || ''}`);
        } else if (ev.type === 'recruit') {
          hud.buildSquadCards(world.soldiers);
        } else if (ev.type === 'towerCollapse') {
          hud.showLevelBanner('Torre derribada');
          audio.handleEvent({ type: 'break', x: ev.x, z: ev.z });
          audio.handleEvent({ type: 'explosion', x: ev.x, z: ev.z, radius: 5.0 });
          continue;
        } else if (ev.type === 'towerHit') {
          audio.handleEvent({ type: 'hit', x: ev.x, z: ev.z, metal: true });
          continue;
        } else if (ev.type === 'carFlip' || ev.type === 'carBurn') {
          audio.handleEvent({ type: 'break', x: ev.x, z: ev.z });
          continue;
        } else if (ev.type === 'tankShot') {
          audio.handleEvent({ type: 'explosion', x: ev.x, z: ev.z, radius: 4.8 });
          continue;
        } else if (ev.type === 'tankArrived' || ev.type === 'tankDeploy') {
          audio.handleEvent({ type: 'deploy', x: ev.x, z: ev.z });
          continue;
        } else if (ev.type === 'civTurned') {
          audio.handleEvent({ type: 'scream', x: ev.x, z: ev.z });
          continue;
        } else if (ev.type === 'ratsBurst') {
          audio.handleEvent({ type: 'scream', x: ev.x, z: ev.z });
          continue;
        } else if (ev.type === 'lineBreached') {
          hud.showLevelBanner(ev.label || '¡LÍNEA DEFENSIVA SUPERADA — REPLIEGUE!');
          audio.handleEvent({ type: 'scream', x: 0, z: ev.z ?? 0 });
          continue;
        } else if (ev.type === 'headshot') {
          scene.spawnParticle?.(ev.x, ev.y ?? 1.4, ev.z, scene.glowSpark, 1.05, 1.8, 0.22, { opacity: 1, grow: 0.65 });
          scene.spawnParticle?.(ev.x, ev.y ?? 1.4, ev.z, scene.glowOrange, 0.52, 1.2, 0.16, { opacity: 0.9, grow: 0.35 });
          audio.handleEvent({ type: 'hit', x: ev.x, z: ev.z, metal: false });
          continue;
        } else if (ev.type === 'radioCall') {
          hud.showLevelBanner('Apoyo en camino');
          audio.handleEvent({ type: 'radioAlert', x: ev.x, z: ev.z });
          continue;
        } else if (ev.type === 'lampFall') {
          scene.spawnParticle?.(ev.x, 2.2, ev.z, scene.glowSpark, 1.15, 2.6, 0.36, { opacity: 1, gravity: 7, grow: -0.25 });
          audio.handleEvent({ type: 'break', x: ev.x, z: ev.z });
          continue;
        } else if (ev.type === 'windowBreak') {
          audio.handleEvent({ type: 'break', x: ev.x, z: ev.z });
          continue;
        } else if (ev.type === 'allyEaten') {
          hud.showLevelBanner('Soldado perdido');
          audio.handleEvent({ type: 'scream', x: ev.x, z: ev.z });
          continue;
        } else if (ev.type === 'ammoDrop') {
          scene.spawnParticle?.(ev.x, 1.2, ev.z, scene.glowSpark, 1.25, 2.0, 0.42, { opacity: 1, grow: 0.4 });
          hud.showLevelBanner('Munición entregada');
          audio.handleEvent({ type: 'deploy', x: ev.x, z: ev.z });
          continue;
        } else if (ev.type === 'fusion') {
          audio.handleEvent({ type: 'scream', x: ev.x, z: ev.z });
          continue;
        }
        audio.handleEvent(ev);
      }
      world.pendingEvents.length = 0;
    }

    // Si el soldado en FPV cae muerto, cambiar al siguiente vivo o salir
    if (scene.cameraMode === 'fpv' && fpvSoldierId) {
      const curr = world.soldiers.find((s) => s.id === fpvSoldierId);
      if (!curr || !curr.alive) cycleFpvSoldier(1);
      else if (world.fpvAim && handsOccupied(curr)) releaseFpvAim();
    }
    // Liberar herramienta bloqueada si cambió la fase (prep <-> asalto)
    if (activeTool !== 'select' && !isToolAllowed(activeTool, false)) {
      setTool('select');
    }
  }
  const showing=(world.op?.intro||world.op?.outro)&&!world.ended;
  if(Boolean(showing)===ending.hidden){
    ending.hidden=!showing;
    document.body.classList.toggle('cc-ending',!!showing);
    if(showing){
      keys.clear();
      if(scene.cameraMode==='fpv')setCameraMode('tactical');
      const m=MISSIONS[world.op.index];
      ending.querySelector('strong').textContent=world.op.intro?m.place+' · '+m.hour:m.end;
    }else if(!world.ended){
      ending.querySelector('button').blur();
      hud.showLevelBanner(operationWave(world).name);
    }
  }
  audio.tick(world.time, world);
  const alpha = world.speed===0 ? 1 : Math.min(1, accumulator / SIM_DT);
  scene.syncAndRender(rawDt * Math.min(2, world.speed), alpha);
  if (ts-hudTime >= 45 || world.ended || scene.cameraMode !== hud.previousMode) {
    hudTime = ts;
    hud.previousMode = scene.cameraMode;
    hud.update(world, scene, scene.getZoomT(), fpvSoldierId);
    orders.update(world,scene);
  } else {
    if (scene.cameraMode === 'fpv') {
      const current = world.soldiers.find(s => s.id === fpvSoldierId);
      if (current) hud.updateFpvHud(world, scene, current);
    }
    hud.renderWorldOverlay(world, scene);
  }
  if (world.ended && !aarShown) {
    aarShown = true;
    if (scene.cameraMode === 'fpv') setCameraMode('tactical');
    campaign.finish(world,()=>hud.showAAR(world));
  }
}

requestAnimationFrame(frame);
