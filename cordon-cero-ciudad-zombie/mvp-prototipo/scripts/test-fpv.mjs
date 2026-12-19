// node scripts/test-fpv.mjs [--shots]       CHROME_PATH can select another Chromium.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { serve } from './serve.mjs';
import { createInitialWorld, fireFpvShot, spawnZombie } from '../src/sim/world.js';

// Test the trigger independently of camera/input gating. No horizontal-only hits,
// shots through a pause or weapon use by a downed or occupied soldier.
{
  const w = createInitialWorld('encrucijada');
  const s = w.soldiers[0];
  Object.assign(w, { started: true, speed: 1 });
  Object.assign(s, { x: 0, z: 0, y: 4.5 });
  spawnZombie(w, 'walker', 0, -10);
  const target = w.zombies[0];
  const ammo = s.ammo;
  const fire = (pitch = 0) => fireFpvShot(w, s, 0, -1, pitch);
  for (const [key, value] of Object.entries({
    pinnedBy: 'z0', downed: true, draggingId: 's3', draggedBy: 's2', handsBusy: true,
    stunTimer: 2, airstrikeCallTimer: 2, reloadTimer: 2, grenadeCooldown: 4, fireCooldown: 1,
  })) {
    const saved = s[key];
    s[key] = value;
    assert.equal(fire().fired, false, key);
    s[key] = saved;
  }
  w.speed = 0;
  assert.equal(fire().fired, false);
  assert.equal(s.ammo, ammo);
  w.speed = 1;
  assert.equal(fire(0.6).hit, false);
  assert.ok(w.tracers.at(-1).y2 > 6);
  assert.equal(fire().fired, false);
  s.fireCooldown = 0;
  const before = target.hp;
  assert.equal(fire(Math.atan2(1.05 - 6.12, 10)).hit, true);
  assert.ok(target.hp < before);
  assert.equal(s.ammo, ammo - 2);
  s.fireCooldown = s.ammo = 0;
  assert.equal(fire().reason, 'empty');
  assert.equal(s.reloadTimer, 0);
}

const { server, url } = await serve(0, true);
const errors = [];
let browser;
try {
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true, args: ['--mute-audio', '--enable-unsafe-swiftshader'],
    defaultViewport: { width: 1366, height: 768 },
  });
  const page = await browser.newPage();
  const out = fileURLToPath(new URL('../verify/fpv/', import.meta.url));
  const takeShots = process.argv.includes('--shots');
  if (takeShots) await mkdir(out, { recursive: true });
  const shot = name => takeShots && page.screenshot({ path: out + name + '.jpg', quality: 92 });
  page.on('pageerror', e => { errors.push(String(e)); console.error(e); });
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('requestfailed', r => errors.push(r.url()));
  page.setDefaultTimeout(12000);
  await page.evaluateOnNewDocument(() => {
    let seed = 39103;
    Math.random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  });
  await page.goto(url, { timeout: 60000 });
  await page.waitForFunction(() => window.qa?.scene.modelsLoaded, { timeout: 60000 });
  await page.click('#btn-start');
  await page.evaluate(async () => {
    window.api = window.__CORDON_CERO__;
    window.sim = await import('/src/sim/world.js');
    const handle = qa.audio.handleEvent.bind(qa.audio);
    qa.firstPersonShots = [];
    qa.audio.handleEvent = event => {
      if (event.fpv && event.shooterId) qa.firstPersonShots.push(event.shooterId);
      handle(event);
    };
    window.el = id => document.getElementById(id);
    window.focused = () => api.getWorld().soldiers.find(s => s.id === api.getScene().fpvSoldierId);
    api.setPaused(true);
    window.inspectView = () => {
      const scene = api.getScene();
      const s = focused();
      if (!s || scene.cameraMode !== 'fpv') return { mode: scene.cameraMode };
      const camera = scene.camera;
      const model = scene.soldierMeshes.get(s.id).grp;
      const fwd = camera.getWorldDirection(camera.position.clone());
      const angle = -model.rotation.y;
      const yawError = Math.abs(Math.atan2(fwd.z * Math.cos(angle) - fwd.x * Math.sin(angle),
        fwd.x * Math.cos(angle) + fwd.z * Math.sin(angle)));
      const target = Number.isFinite(s.aimTargetX) ?
        scene.projectToScreen(s.aimTargetX, s.aimTargetY, s.aimTargetZ) : null;
      return {
        id: s.id, name: el('fpv-unit-name').textContent, actor: s.name, view: scene.cameraMode,
        hidden: !model.visible, visibleMeshes: [...scene.soldierMeshes.values()].filter(m => m.grp.visible).length,
        offset: Math.hypot(model.position.x - camera.position.x, model.position.z - camera.position.z),
        y: camera.position.y, modelY: model.position.y, yawError, pitch: scene.fpvPitch, roll: camera.rotation.z,
        targetError: target && Math.hypot(target.x - innerWidth / 2, target.y - innerHeight / 2),
        gun: scene.fpvViewGroup.visible, scope: !el('fpv-scope').classList.contains('hidden'),
        manual: Boolean(api.getWorld().fpvAim), blocked: el('btn-fpv-aim').disabled,
        speech: el('fpv-speech').classList.contains('hidden') ? null : el('fpv-line').textContent,
        action: el('fpv-action').textContent, state: el('fpv-state').textContent, ammo: s.ammo,
        muzzle: scene.fpvFlashSprite.visible, gl: scene.renderer.getContext().getError(),
        listenerYaw: qa.audio.listenerYaw, cameraYaw: camera.rotation.y,
      };
    };
  });
  const read = () => page.evaluate(() => new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve(inspectView())));
  }));
  function tracked(row, id) {
    assert.equal(row.id, id);
    assert.equal(row.actor, row.name);
    assert.ok(row.hidden && !row.manual);
    assert.ok(row.yawError < 1e-5, JSON.stringify(row));
    assert.ok(row.offset < 1e-6);
    assert.ok(Math.abs(row.listenerYaw - row.cameraYaw) < 1e-5);
    assert.equal(row.gl, 0);
  }
  await page.click('.unit-card:nth-child(2) .unit-name');
  await page.keyboard.press('v');
  let row = await read();
  tracked(row, 's2');
  const count = await page.evaluate(() => qa.w.soldiers.length);
  assert.equal(row.visibleMeshes, count - 1);
  await page.click('#btn-fpv-prev');
  tracked(await read(), 's1');
  await page.keyboard.press('e');
  tracked(await read(), 's2');
  await page.keyboard.press('q');
  await page.evaluate(() => {
    const s = focused();
    s.order = { type: 'move', x: s.x + 5, z: s.z, source: 'player' };
    qa.oldX = s.x;
    sim.pushBubble(qa.w, s, '¡Cubridme! Voy al flanco.', 'amber', 8, 4);
    for (let i = 0; i < 6; i++) qa.stepSimulation(qa.w);
  });
  row = await read();
  tracked(row, 's1');
  assert.equal(row.speech, '¡Cubridme! Voy al flanco.');
  assert.match(row.state, /Avanzar/);
  assert.ok(await page.evaluate(() => Math.abs(focused().x - qa.oldX) > 0.1));
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('#world-overlay .bubble:not([hidden])')]
    .some(node => node.textContent === el('fpv-line').textContent)), false);
  // A click in observation must not override aim or take ammunition.
  await page.mouse.click(683, 384);
  assert.equal((await read()).ammo, row.ammo);
  await page.evaluate(() => {
    const s = focused();
    sim.spawnZombie(qa.w, 'brute', s.x + 2.8, s.z - 7);
    qa.w.zombies.at(-1).hp = 5000;
    s.fireCooldown = 0;
    qa.stepSimulation(qa.w);
  });
  const combat = await read();
  tracked(combat, 's1');
  assert.ok(combat.targetError !== null && combat.targetError < 0.01, JSON.stringify(combat));
  assert.ok(combat.muzzle && combat.ammo === row.ammo - 1);
  assert.deepEqual(await page.evaluate(() => qa.firstPersonShots), ['s1']);
  await shot('observacion');
  await page.click('#btn-fpv-next');
  assert.notEqual((await read()).speech, row.speech);
  await page.click('#btn-fpv-exit');
  await page.click('[data-cam="fpv"]');
  tracked(await read(), 's2');
  await page.keyboard.press('v');
  await page.click('.unit-card:nth-child(11) .unit-fpv-btn');
  await page.evaluate(() => {
    const s = focused();
    const x = 1, z = 2;
    Object.assign(s, { angle: Math.atan2(z - s.z, x - s.x), aimTargetX: x, aimTargetY: 0.35, aimTargetZ: z });
    sim.pushBubble(qa.w, s, 'Blanco localizado.', 'cyan', 4, 4);
  });
  row = await read();
  tracked(row, 's11');
  assert.ok(row.scope && !row.gun && row.y > 5 && row.pitch < 0);
  assert.ok(row.targetError !== null && row.targetError < 0.01);
  await shot('mira');
  await page.evaluate(() => sim.collapseSniperTower(qa.w, qa.w.sniperPosts.find(p => p.id === focused().postId)));
  row = await read();
  assert.ok(row.blocked && !row.gun && !row.scope && row.y < 0.8, JSON.stringify(row));
  await page.keyboard.press('e');
  tracked(await read(), 's12');
  await page.keyboard.press('e');
  tracked(await read(), 's1');

  await page.evaluate(() => {
    const s = focused();
    Object.assign(s, { posture: 'stand', fireCooldown: 0, vx: 0, vz: 0, muzzleTimer: 0, recoil: 0 });
  });
  const standing = await read();
  await page.evaluate(() => { focused().posture = 'crouch'; });
  const crouched = await read();
  await page.evaluate(() => { focused().posture = 'prone'; });
  const prone = await read();
  assert.ok(standing.y > crouched.y && crouched.y > prone.y && prone.y < 0.8);
  await page.evaluate(() => Object.assign(focused(), { posture: 'stand', vaultY: 1, y: 1, vaulting: true }));
  row = await read();
  assert.equal(row.modelY, 1);
  assert.ok(Math.abs(row.y - standing.y - 1) < 1e-5);
  await page.evaluate(() => Object.assign(focused(), { vaultY: 0, y: 0, vaulting: false }));

  await page.click('#btn-fpv-aim');
  row = await read();
  assert.ok(row.manual);
  await page.mouse.click(683, 384);
  assert.equal((await read()).ammo, row.ammo);
  await page.mouse.move(640, 380);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(716, 350, { steps: 4 });
  await page.mouse.up({ button: 'right' });
  const aimed = await read();
  assert.ok(Math.abs(aimed.pitch - row.pitch) > 0.01);
  await shot('manual');
  // Run enough simulation for an autonomous shot. The other units still fight.
  await page.evaluate(() => { for (let i = 0; i < 8; i++) qa.stepSimulation(qa.w); });
  assert.equal((await read()).ammo, row.ammo);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => qa.w.speed > 0);
  await page.mouse.click(683, 384);
  await page.waitForFunction(ammo => focused().ammo === ammo - 1, {}, row.ammo);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => qa.firstPersonShots.length >= 2);
  await page.keyboard.press('e');
  tracked(await read(), 's2');
  await page.keyboard.press('f');
  assert.ok((await read()).manual);
  await page.evaluate(() => {
    const s = focused();
    sim.spawnZombie(qa.w, 'walker', s.x, s.z - 0.42);
    const attacker = qa.w.zombies.at(-1);
    Object.assign(s, { hp: 1, downed: true, bleedTimer: 13, pinnedBy: attacker.id, devourProgress: 0.37 });
    Object.assign(attacker, { pinningSoldierId: s.id, angle: Math.PI / 2, y: 0.08 });
    sim.pushBubble(qa.w, s, '¡Quitádmelo de encima!', 'red', 3, 4);
  });
  row = await read();
  assert.ok(row.id === 's2' && !row.manual && !row.scope && !row.gun && row.blocked);
  assert.ok(row.y < 0.55 && Math.abs(row.roll) > 0.2 && /Placado/.test(row.action));
  await shot('placaje');
  await page.keyboard.press('f');
  assert.ok(!(await read()).manual);
  await page.evaluate(() => Object.assign(focused(), { pinnedBy: null, draggedBy: 's9' }));
  assert.match((await read()).action, /Rescate/);
  await page.evaluate(() => Object.assign(focused(), {
    draggedBy: null, downed: false, hp: 48, posture: 'crouch', devourProgress: 0, airstrikeCallTimer: 2,
  }));
  row = await read();
  assert.ok(row.gun && row.y > 1 && row.blocked && /apoyo/.test(row.action));
  assert.equal(await page.evaluate(() => api.getScene().fpvPropKind), 'radio');
  await shot('radio');
  await page.evaluate(() => Object.assign(focused(), { airstrikeCallTimer: 0, alive: false }));
  tracked(await read(), 's3');
  for (const role of ['HVY', 'PYRO', 'EXO']) {
    const id = await page.evaluate(role => {
      sim.recruitSoldier(qa.w, role, role === 'HVY' ? -3 : role === 'PYRO' ? 0 : 3, 4, true);
      const s = qa.w.soldiers.at(-1);
      api.setFpv(s.id);
      return s.id;
    }, role);
    tracked(await read(), id);
    assert.equal(await page.evaluate(() => api.getScene().fpvGunPivot.children[0].name), role);
    await shot(role);
  }
  await page.evaluate(() => { api.retryLevel(); api.setPaused(true); });
  assert.equal((await read()).mode, 'tactical');
  await page.evaluate(() => { api.setMap('corredor', 3812); api.setPaused(true); });
  await page.waitForFunction(() => api.getScene().modelsLoaded, { timeout: 60000 });
  await page.keyboard.press('v');
  row = await read();
  tracked(row, 's1');
  assert.equal(row.speech, null);
  await page.evaluate(() => {
    sim.pushBubble(qa.w, focused(), '¡Están cruzando la avenida! Necesito apoyo en el flanco izquierdo.', 'amber', 7, 4);
  });
  for (const width of [1920, 1366, 1024, 900]) {
    await page.setViewport({ width, height: Math.max(600, Math.round(width * 9 / 16)) });
    await read();
    const issues = await page.evaluate(() => {
      const invalid = [];
      for (const id of ['fpv-topbar', 'fpv-bottom', 'fpv-speech', 'fpv-action']) {
        const node = el(id), rect = node.getBoundingClientRect();
        if (rect.left < 0 || rect.right > innerWidth || rect.bottom > innerHeight || node.scrollWidth > node.clientWidth + 1) invalid.push(id);
      }
      return invalid;
    });
    assert.deepEqual(issues, [], 'FPV ' + width);
    if (width === 900) await shot('corredor');
  }
  await page.evaluate(() => { for (const s of qa.w.soldiers) s.alive = false; });
  assert.equal((await read()).mode, 'tactical');
  assert.deepEqual(errors, []);
  console.log('FPV OK · V, tarjetas, botones, Q/E · IA, puntería y órdenes · diálogo · altura y caída · control manual · reintento y mapas · 900–1920 px');
} finally {
  await browser?.close();
  server.close();
}
