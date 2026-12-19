import { SIM_DT, KEY_LOCATIONS, COSTS, WAVES, TOOL_PHASE } from './config.js';
import {
  createInitialWorld,
  addBarricadeSegment,
  addConcreteWallSegment,
  deployTurret,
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
import { ZoomAudioEngine } from './audio/zoomAudio.js';
import { CityScene } from './view/cityScene.js';
import { TacticalHUD } from './view/hud.js';

let world = createInitialWorld('encrucijada');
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
    const targets = getSelectedOrAll();
    for (const s of targets) {
      s.stance = stance;
      if (stance === 'hold') s.order = null;
    }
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

// Prepare the ECG strips and labels before the first interactive frame.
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
  hud.showLevelBanner(`${world.mapDef?.shortName || 'Sector 04'} · NIVEL 1: ${WAVES[0].name}`);
}

function switchMapTo(mapId, seed = null) {
  const safeId = mapId === 'corredor' ? 'corredor' : 'encrucijada';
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
  world = createInitialWorld(safeId, seed);
  scene = new CityScene(viewport, world);
  dom = scene.renderer.domElement;
  bindCanvasEvents(dom);

  accumulator = 0;
  hudTime = -Infinity;
  aarShown = false;
  menuReady = false;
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
    hud.showLevelBanner(`${world.mapDef?.name || safeId}${seedTag} · NIVEL 1: ${WAVES[0].name}`);
  } else {
    hud.prepare(world, scene);
  }
  return safeId;
}

function isToolAllowed(tool, announce = false) {
  const rule = (TOOL_PHASE && TOOL_PHASE[tool]) || 'any';
  const isPrep = world.phase === 'prep';
  const isCombat = world.phase === 'active' || world.phase === 'extraction';
  if (rule === 'prep' && !isPrep) {
    if (announce) pushRadio(world, 'Esa fortificación solo puede desplegarse en fase de preparación.', 'amber');
    return false;
  }
  if (rule === 'active' && !isCombat) {
    if (announce) pushRadio(world, 'Esa habilidad táctica solo está disponible durante el asalto.', 'amber');
    return false;
  }
  return true;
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
  scene.updatePreview(null);
}

function getSelectedOrAll() {
  const sel = world.soldiers.filter((s) => s.alive && s.selected);
  return sel.length > 0 ? sel : world.soldiers.filter((s) => s.alive);
}

function getPreferredFpvSoldierId() {
  const sel = world.soldiers.find((s) => s.alive && s.selected);
  if (sel) return sel.id;
  const first = world.soldiers.find((s) => s.alive);
  return first ? first.id : null;
}

function enterFpvForSoldier(soldierId) {
  const target =
    world.soldiers.find((s) => s.alive && s.id === soldierId) ||
    world.soldiers.find((s) => s.alive);
  if (!target) {
    setCameraMode('tactical');
    return false;
  }
  for (const s of world.soldiers) s.selected = s.id === target.id;
  setTool('select');
  fpvSoldierId = target.id;
  scene.setCameraMode?.('fpv', target.id);
  audio.setFpvMode?.(true);
  hud.setCameraModeUI('fpv', target.id);
  return true;
}

function setCameraMode(mode, soldierId = null) {
  if (mode === 'fpv') {
    return enterFpvForSoldier(soldierId || getPreferredFpvSoldierId());
  }
  if (document.pointerLockElement === dom) {
    document.exitPointerLock?.();
  }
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
  const alive = world.soldiers.filter((s) => s.alive);
  if (alive.length === 0) {
    setCameraMode('tactical');
    return;
  }
  const idx = Math.max(0, alive.findIndex((s) => s.id === fpvSoldierId));
  const next = alive[(idx + dir + alive.length) % alive.length];
  enterFpvForSoldier(next.id);
}

function togglePointerLock() {
  if (scene.cameraMode !== 'fpv') return;
  if (document.pointerLockElement === dom) {
    document.exitPointerLock?.();
  } else {
    try {
      dom.requestPointerLock?.();
    } catch {
      // Headless o navegadores sin permiso pointerLock
    }
  }
}

document.addEventListener('pointerlockchange', () => {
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
  if (!world.started || world.ended || scene.cameraMode !== 'fpv' || !fpvSoldierId) return null;
  const s = world.soldiers.find((u) => u.id === fpvSoldierId && u.alive && !u.downed);
  if (!s) return null;
  audio.unlock();
  const aim = typeof scene.getFpvAimVector === 'function'
    ? scene.getFpvAimVector()
    : { dirX: Math.cos(scene.fpvYaw || s.angle || 0), dirZ: Math.sin(scene.fpvYaw || s.angle || 0), pitch: 0 };
  const res = fireFpvShot(world, s, aim.dirX, aim.dirZ);
  if (world.pendingEvents.length > 0) {
    for (const ev of world.pendingEvents) audio.handleEvent(ev);
    world.pendingEvents.length = 0;
  }
  if (res && res.fired) {
    const isSniper = s.role === 'SNP';
    if (typeof scene.fpvRecoil === 'number') {
      scene.fpvRecoil = Math.min(1, scene.fpvRecoil + (isSniper ? 0.9 : 0.45));
    }
    hud.triggerFpvRecoil(isSniper, res);
  }
  return res;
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
  const waveDef = WAVES[Math.min(world.waveIndex, WAVES.length - 1)];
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
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  if (document.getElementById('wiki-modal')?.open) {
    if (e.key === ' ') e.preventDefault();
    return;
  }
  const k = e.key.toLowerCase();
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
    if (scene.cameraMode === 'fpv') setCameraMode('tactical');
    else enterFpvForSoldier(getPreferredFpvSoldierId());
    return;
  }

  // Atajos específicos cuando está en Primera Persona (FPV)
  if (scene.cameraMode === 'fpv') {
    if (k === 'escape') {
      if (document.pointerLockElement === dom) document.exitPointerLock?.();
      else setCameraMode('tactical');
    } else if (k === 'q' || k === '[') {
      cycleFpvSoldier(-1);
    } else if (k === 'e' || k === ']') {
      cycleFpvSoldier(1);
    } else if (k === 'l') {
      togglePointerLock();
    }
    return;
  }

  // Atajos en cámara Táctica / Libre
  if (k === 'escape') setTool('select');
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
  else if (k === 'u') { audio.unlock(); callTank(world, false); }
  else if (k === 's' && e.shiftKey) callSupplyTruck(world);
  else if (k === 'c') {
    for (const s of world.soldiers) s.selected = s.alive;
  } else if (k === 'z') {
    for (const s of getSelectedOrAll()) s.stance = 'auto';
  } else if (k === 'h') {
    for (const s of getSelectedOrAll()) { s.stance = 'hold'; s.order = null; }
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
      if (activeTool === 'barricade' || activeTool === 'concreteWall') {
        dragStart = { x: pt.x, z: pt.z };
      } else if (activeTool === 'turret') {
        if (deployTurret(world, pt.x, pt.z, pt.x, pt.z - 5)) setTool('select');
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
  if (activeTool === 'barricade' && dragStart) {
    scene.updatePreview({ type: 'barricade', x1: dragStart.x, z1: dragStart.z, x2: pt.x, z2: pt.z, color: 0xf2b441, height: 1 });
  } else if (activeTool === 'concreteWall' && dragStart) {
    scene.updatePreview({ type: 'barricade', x1: dragStart.x, z1: dragStart.z, x2: pt.x, z2: pt.z, color: 0x59c8e8, height: 1.25 });
  } else if (activeTool === 'turret') {
    scene.updatePreview({ type: 'ring', x: pt.x, z: pt.z, radius: 1.8, color: 0x58e38c });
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

  if (activeTool === 'barricade' && dragStart && dragHover) {
    const added = addBarricadeSegment(world, dragStart.x, dragStart.z, dragHover.x, dragHover.z, 0.25, true);
    if (added > 0) {
      const eng = world.soldiers.find((s) => s.alive && !s.downed && s.role === 'ING');
      const lastB = world.barricades[world.barricades.length - 1];
      if (eng && lastB) eng.order = { type: 'barricade', targetId: lastB.id, source: 'player' };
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
      if (eng && lastB) eng.order = { type: 'barricade', targetId: lastB.id, source: 'player' };
    }
    dragStart = null;
    scene.updatePreview(null);
    if (world.supplies < (COSTS.concreteWall ?? 35)) setTool('select');
  }
});

function assignWeldOrderAt(x, z) {
  const unit =
    world.soldiers.find((s) => s.alive && !s.downed && s.selected && s.role === 'ING') ||
    world.soldiers.find((s) => s.alive && !s.downed && s.role === 'ING') ||
    getSelectedOrAll().find((s) => !s.downed);
  if (!unit) return;

  const grate = world.grates.find((g) => dist(g.x, g.z, x, z) < 5.2);
  if (grate) {
    unit.order = { type: 'weld', targetId: grate.id, source: 'player' };
    return;
  }
  const gen = world.mapDef?.generator || KEY_LOCATIONS.generator;
  if (dist(gen.x, gen.z, x, z) < 5.2) {
    unit.order = { type: 'power', source: 'player' };
    return;
  }
  const bar = world.barricades.find((b) => dist(b.x, b.z, x, z) < 4.0);
  if (bar) {
    unit.order = { type: 'barricade', targetId: bar.id, source: 'player' };
  }
}

function issueSmartRightClickOrder(x, z) {
  const barrel = world.barrels.find((b) => b.alive && dist(b.x, b.z, x, z) < 2.2);
  if (barrel) {
    barrel.alive = false;
    barrel.hp = 0;
    triggerExplosion(world, barrel.x, barrel.z, 7.6, 190, true);
    return;
  }

  const downed = world.soldiers.find((s) => s.alive && s.downed && dist(s.x, s.z, x, z) < 2.6);
  if (downed) {
    const medic = getSelectedOrAll().find((s) => !s.downed && s.role === 'MED') || getSelectedOrAll().find((s) => !s.downed && s.id !== downed.id);
    if (medic) medic.order = { type: 'revive', targetId: downed.id, source: 'player' };
    return;
  }

  const tur = world.turrets.find((t) => dist(t.x, t.z, x, z) < 2.8);
  if (tur && tur.ammo < tur.maxAmmo * 0.9) {
    const u = getSelectedOrAll().find((s) => !s.downed);
    if (u) {
      tur.reloadingBy = u.id;
      const cr = world.cratesOnGround[0];
      u.order = { type: 'reloadTurret', targetId: tur.id, crateId: cr ? cr.id : null, source: 'player' };
    }
    return;
  }

  const gen = world.mapDef?.generator || KEY_LOCATIONS.generator;
  if (world.grates.some((g) => dist(g.x, g.z, x, z) < 3.6) || dist(gen.x, gen.z, x, z) < 3.6) {
    assignWeldOrderAt(x, z);
    return;
  }

  const units = getSelectedOrAll().filter((s) => !s.downed);
  units.forEach((s, i) => {
    const col = (i % 4) - 1.5;
    const row = Math.floor(i / 4);
    s.order = { type: 'move', x: x + col * 1.9, z: z + row * 1.9, source: 'player' };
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
  if (document.hidden && world.started && !world.ended && world.speed>0) setPaused(true);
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
  updateCameraControls(rawDt);

  if (world.started && !world.ended) {
    const fpv = scene.cameraMode === 'fpv';
    audio.setListener(scene.camera.position, fpv ? scene.fpvYaw + Math.PI/2 : scene.camYaw, fpv);
    audio.setZoom(scene.getZoomT());
    const simDt = rawDt * world.speed;
    accumulator += simDt;
    let steps = 0;
    while (accumulator >= SIM_DT && steps < 5) {
      scene.motion.capture(world.zombies);
      scene.motion.capture(world.soldiers);
      scene.motion.capture(world.civilians);
      stepSimulation(world, SIM_DT);
      accumulator -= SIM_DT;
      steps++;
    }
    if (world.pendingEvents.length > 0) {
      for (const ev of world.pendingEvents) {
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
          hud.showLevelBanner('¡TORRE DE FRANCOTIRADOR DERRIBADA!');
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
          hud.showLevelBanner('¡ATAQUE AÉREO SOLICITADO POR RADIO!');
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
          hud.showLevelBanner('¡UN SOLDADO HA SIDO DEVORADO!');
          audio.handleEvent({ type: 'scream', x: ev.x, z: ev.z });
          continue;
        } else if (ev.type === 'ammoDrop') {
          scene.spawnParticle?.(ev.x, 1.2, ev.z, scene.glowSpark, 1.25, 2.0, 0.42, { opacity: 1, grow: 0.4 });
          hud.showLevelBanner('¡CAJA DE MUNICIÓN Y GRANADAS ENTREGADA!');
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
    }
    // Liberar herramienta bloqueada si cambió la fase (prep <-> asalto)
    if (activeTool !== 'select' && !isToolAllowed(activeTool, false)) {
      setTool('select');
    }
  }
  audio.tick(world.time, world);
  const alpha = world.speed===0 ? 1 : Math.min(1, accumulator / SIM_DT);
  scene.syncAndRender(rawDt * Math.min(2, world.speed), alpha);
  if (ts-hudTime >= 45 || world.ended || scene.cameraMode !== hud.previousMode) {
    hudTime = ts;
    hud.previousMode = scene.cameraMode;
    hud.update(world, scene, scene.getZoomT(), fpvSoldierId);
  } else {
    hud.renderWorldOverlay(world, scene);
  }
  if (world.ended && !aarShown) {
    aarShown = true;
    if (scene.cameraMode === 'fpv') setCameraMode('tactical');
    hud.showAAR(world);
  }
}

requestAnimationFrame(frame);
