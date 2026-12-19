import * as CONFIG from '../config.js';
import { WORLD_SIZE, WORLD_HALF, KEY_LOCATIONS, WAVES, COSTS } from '../config.js';
import { outfitDock } from './toolIcons.js';
import { formatClock, computeMedals } from '../sim/world.js';

const DEFAULT_TOOL_PHASE = {
  select: 'any',
  barricade: 'any',
  concreteWall: 'prep',
  turret: 'prep',
  weld: 'any',
  mine: 'prep',
  drone: 'active',
  medbay: 'prep',
  supply: 'any',
  ammoDrop: 'any',
  recruitSniper: 'any',
  recruitRifle: 'any',
  airstrike: 'active',
  tank: 'any',
};

function getToolPhaseRule(tool) {
  const src = CONFIG.TOOL_PHASE;
  if (src && typeof src === 'object') {
    if (typeof src[tool] === 'string') return src[tool];
    if (Array.isArray(src.prep) && src.prep.includes(tool)) return 'prep';
    if (Array.isArray(src.active) && src.active.includes(tool)) return 'active';
    if (Array.isArray(src.any) && src.any.includes(tool)) return 'any';
  }
  return DEFAULT_TOOL_PHASE[tool] || 'any';
}

function setText(node, value) {
  const text = String(value);
  if (node.textContent !== text) node.textContent = text;
}

const EYE_SVG = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8s-2.4 4.5-6.5 4.5S1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2.1" fill="currentColor" stroke="none"/></svg>`;

const WEAPON_LABELS = {
  SGT: 'RIFLE DE ASALTO M4',
  FUS: 'CARABINA TÁCTICA',
  MG: 'AMETRALLADORA LIGERA',
  ING: 'ESCOPETA / SOLDADOR',
  MED: 'SUBFUSIL COMPACTO',
  TAC: 'RIFLE DE TIRADOR DMR',
  SNP: 'RIFLE FRANCOTIRADOR .338',
  HVY: 'ESCOPETA / LANZAGRANADAS',
  PYRO: 'LANZALLAMAS TÁCTICO',
  EXO: 'RAILGUN ANTIMATERIAL',
};

const shortState = {
  'En cobertura':'Cubierto', 'Nido elevado':'Azotea', 'Francotirador · Fuego':'Disparo',
  'Cubierto · Fuego':'Disparo', 'Fuego libre':'Disparo', 'En posición':'En puesto',
  'Estabilizando':'Curando', 'A generador':'A la red', 'Reparando red':'Repara',
  'Fortificando':'Refuerza', 'Por munición':'A por caja', 'Recogiendo caja':'Recoge',
  'Llevando caja':'Transporte', 'Reponiendo balas':'Repone', 'A extracción':'Evacúa',
  '¡SIN MUNICIÓN!':'¡Sin balas!', 'Recargando':'Recarga',
  'Rescatando civil':'Rescate', 'Escoltando civil':'Escolta', 'Repliegue':'Repliegue',
  'Tomando cobertura':'Cobertura', 'Cubriendo aliado':'Cubriendo', 'Cubriendo flanco':'Flanco',
  'Flanqueando':'Flanqueo', 'Vigilando sector':'Vigilando', 'Reagrupando':'Reagrupa',
  'A rescate civil':'A civil', 'A cobertura':'Cobertura', 'Supresión':'Supresión',
  'Agachado':'Agachado', 'Cuerpo a tierra':'Tierra', 'Aturdido':'Aturdido',
  'Foco coloso':'FOCO', 'Repara torre':'Torre', 'Repara tanque':'Tanque',
  'Quema horda':'Fuego',
  'A hospital':'Hospital', 'Curándose':'Curando', 'Lanzando granada':'¡Granada!',
  'Retirada zona':'Repliegue', 'A línea B':'Línea B', 'A línea C':'Línea C',
  'Muro listo':'Muro OK',
  'Pidiendo apoyo':'Radio', 'Arrastrando':'Arrastra', 'Siendo arrastrado':'Rescate',
  'Repliegue herido':'Herido', 'Proteg. VIP':'Escolta', 'Devorado':'¡Atacado!',
  'Rastreando sector':'Rastreo', 'Rastreando blanco':'Blanco', 'Apoyo aéreo':'Apoyo',
  'A rescate':'Rescate', '¡Soltado!':'Alerta', 'Fuego pesado':'Pesado', 'Rayo EXO':'EXO',
  'Abastece':'Munición', 'Abasteciendo aliado':'Abastece', 'A por munición':'Sin balas',
  '¡Placado!':'¡Placado!',
};

function getAccuracyTier(acc) {
  if (!Number.isFinite(acc)) return '';
  if (acc >= 0.82) return 'Élite';
  if (acc >= 0.70) return 'Vet.';
  if (acc >= 0.60) return 'Tirador';
  return 'Novato';
}

function getSoldierTooltipSig(s) {
  const accPct = Number.isFinite(s.accuracy) ? Math.round(s.accuracy * 100) : '';
  return `${s.role}|${s.name}|${s.rankTitle || ''}|${s.isVIP ? 1 : 0}|${s.isElevated ? 1 : 0}|${accPct}|${s.headshots || 0}`;
}

function formatSoldierTooltip(s) {
  const parts = [`${s.role} · ${s.name}`];
  if (s.rankTitle) parts.push(s.rankTitle);
  if (s.isVIP) parts.push('VIP');
  if (s.isElevated) parts.push('Azotea +4.5m');
  if (Number.isFinite(s.accuracy)) {
    parts.push(`Prec. ${getAccuracyTier(s.accuracy)} (${Math.round(s.accuracy * 100)}%)`);
  }
  if (Number.isFinite(s.headshots) && s.headshots > 0) {
    parts.push(`${s.headshots} HS`);
  }
  parts.push('Doble clic o ojo para 1ª Persona');
  return parts.join(' · ');
}

function loadInitialVolume() {
  try {
    if (typeof localStorage === 'undefined') return 1.0;
    const raw = localStorage.getItem('cordon_cero_volume');
    if (raw === null || raw === '') return 1.0;
    const num = Number(raw);
    if (!Number.isFinite(num)) return 1.0;
    return Math.max(0, Math.min(1, num));
  } catch {
    return 1.0;
  }
}

function createEcgBuffer(size, fillVal) {
  const data = new Float32Array(size);
  data.fill(fillVal);
  return { data, size, head: 0, frameTime: -1 };
}

const COMPASS_DIRS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];

export class TacticalHUD {
  constructor(callbacks) {
    this.cb = callbacks;
    this.el = {
      titleScreen: document.getElementById('title-screen'),
      hudTop: document.getElementById('hud-top'),
      hudBottom: document.getElementById('hud-bottom'),
      radioPanel: document.getElementById('radio-panel'),
      worldOverlay: document.getElementById('world-overlay'),
      pauseBanner: document.getElementById('pause-banner'),
      levelBanner: document.getElementById('level-banner'),
      toolBanner: document.getElementById('tool-banner'),
      wave: document.getElementById('hud-wave'),
      horde: document.getElementById('hud-horde'),
      phase: document.getElementById('hud-phase'),
      timer: document.getElementById('hud-timer'),
      bridge: document.getElementById('hud-bridge'),
      power: document.getElementById('hud-power'),
      supplies: document.getElementById('hud-supplies'),
      civs: document.getElementById('hud-civs'),
      kills: document.getElementById('hud-kills'),
      tier: document.getElementById('hud-tier'),
      zone: document.getElementById('hud-zone'),
      clock: document.getElementById('hud-clock'),
      btnTank: document.getElementById('btn-tank'),
      tankStatus: document.getElementById('tank-status'),
      tankHpBar: document.getElementById('tank-hp-bar'),
      radarStatus: document.getElementById('radar-status'),
      radioLog: document.getElementById('radio-log'),
      noiseFill: document.getElementById('noise-fill'),
      zoomReadout: document.getElementById('zoom-readout'),
      squadStrip: document.getElementById('squad-strip'),
      btnPause: document.getElementById('btn-pause'),
      btnTac: document.getElementById('btn-tacview'),
      btnAudio: document.getElementById('btn-audio'),
      volumeControl: document.getElementById('volume-control'),
      btnVolume: document.getElementById('btn-volume'),
      volumeLabel: document.getElementById('volume-label'),
      volumePopover: document.getElementById('volume-popover'),
      volumePct: document.getElementById('volume-pct'),
      volumeSlider: document.getElementById('volume-slider'),
      btnVolumeMute: document.getElementById('btn-volume-mute'),
      btnSendNow: document.getElementById('btn-send-now'),
      btnCamGround: document.getElementById('btn-cam-ground'),
      btnAuto: document.getElementById('btn-order-auto'),
      btnHold: document.getElementById('btn-order-hold'),
      wikiModal: document.getElementById('wiki-modal'),
      aarScreen: document.getElementById('aar-screen'),
      aarTitle: document.getElementById('aar-title'),
      btnRetryLevel: document.getElementById('btn-retry-level'),
      btnRestart: document.getElementById('btn-restart'),
      btnAarSwitchMap: document.getElementById('btn-aar-switch-map'),
      aarMetrics: document.getElementById('aar-metrics'),
      aarMedals: document.getElementById('aar-medals-list'),
      aarCanvas: document.getElementById('aar-canvas'),
      aarTimeLabel: document.getElementById('aar-time-label'),
      // FPV
      fpvOverlay: document.getElementById('fpv-overlay'),
      fpvVisor: document.getElementById('fpv-visor'),
      fpvScope: document.getElementById('fpv-scope'),
      fpvReticle: document.getElementById('fpv-reticle'),
      scopeTube: document.querySelector('.scope-tube'),
      fpvHitmarker: document.getElementById('fpv-hitmarker'),
      scopeHitmarker: document.getElementById('scope-hitmarker'),
      fpvMuzzleFlash: document.getElementById('fpv-muzzle-flash'),
      fpvRoleBadge: document.getElementById('fpv-role-badge'),
      fpvUnitName: document.getElementById('fpv-unit-name'),
      fpvElevBadge: document.getElementById('fpv-elev-badge'),
      fpvHeading: document.getElementById('fpv-heading'),
      fpvLockPill: document.getElementById('fpv-lock-pill'),
      btnFpvLock: document.getElementById('btn-fpv-lock'),
      fpvBpm: document.getElementById('fpv-bpm'),
      fpvEcg: document.getElementById('fpv-ecg'),
      fpvHpVal: document.getElementById('fpv-hp-val'),
      fpvHpBar: document.getElementById('fpv-hp-bar'),
      fpvState: document.getElementById('fpv-state'),
      fpvWeaponLabel: document.getElementById('fpv-weapon-label'),
      fpvKillsBadge: document.getElementById('fpv-kills-badge'),
      fpvAmmoVal: document.getElementById('fpv-ammo-val'),
      fpvAmmoMax: document.getElementById('fpv-ammo-max'),
      fpvAmmoBar: document.getElementById('fpv-ammo-bar'),
      scopeDist: document.getElementById('scope-dist'),
      scopeElev: document.getElementById('scope-elev'),
    };

    this.cardRefs = new Map();
    this.ecgHistories = new Map();
    this.fpvEcgCtx = this.el.fpvEcg ? this.el.fpvEcg.getContext('2d', { alpha: false }) : null;
    this.fpvEcgHistory = createEcgBuffer(48, 12);
    this.speedBtns = [...document.querySelectorAll('.speed-btn')].map((btn) => ({
      btn,
      speed: Number(btn.dataset.speed),
    }));
    this.mapBtns = [...document.querySelectorAll('[data-map]')];
    this.volumePresets = [...document.querySelectorAll('[data-vol-preset]')];
    this.volumeLevel = loadInitialVolume();
    this.audioEnabled = true;
    this.volumeOpen = false;
    this.activeMapId = 'encrucijada';
    this.lastAppliedMapId = '';
    this.lastZoneTxt = '';
    this.lastZoneCls = '';
    this.lastZoneTitle = '';
    this.toolBtns = [...document.querySelectorAll('[data-tool]')].map((btn) => ({
      btn,
      tool: btn.dataset.tool,
      baseTitle: btn.getAttribute('title') || '',
      lastAvail: null,
      lastLock: null,
      lastTitle: null,
    }));
    this.tankToolEntry = this.toolBtns.find((t) => t.tool === 'tank') || null;
    this.ammoToolEntry = this.toolBtns.find((t) => t.tool === 'ammoDrop') || null;
    this.tags = [];
    this.tagState = [];
    this.aarInterval = null;
    this.levelBannerTimer = null;
    this.recoilTimer = null;
    this.recoilParity = 0;
    this.hitTimer = null;
    this.lastRadioSig = '';
    this.lastSquadIds = [];
    this.lastNoisePct = -1;
    this.lastPaused = null;
    this.lastShowPauseBanner = null;
    this.lastWaveIndex = -1;
    this.lastTierVal = -1;
    this.lastTankActive = null;
    this.lastTankHpPct = -1;
    this.lastTankHpBg = '';
    this.lastTankStatus = '';
    this.lastTankStateCls = '';
    this.lastFpvHpPct = -1;
    this.lastFpvHpBg = '';
    this.lastFpvAmmoPct = -1;
    this.lastFpvAmmoBg = '';
    this.activeCamMode = 'tactical';
    this.activeFpvId = null;

    outfitDock(document.getElementById('tool-dock'));
    this.syncCostLabels();
    this.setActiveMap(this.activeMapId);
    this.setVolumeUI(this.volumeLevel, false);
    this.bindControls();
  }

  setActiveMap(mapId) {
    const id = mapId === 'corredor' ? 'corredor' : 'encrucijada';
    this.activeMapId = id;
    if (this.lastAppliedMapId === id) return;
    this.lastAppliedMapId = id;
    for (const btn of this.mapBtns) {
      const active = btn.dataset.map === id;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    if (this.el.btnAarSwitchMap) {
      const nextLbl = id === 'corredor' ? 'Mapa 1 · Encrucijada' : 'Mapa 2 · Avenida';
      setText(this.el.btnAarSwitchMap, nextLbl);
    }
  }

  syncCostLabels() {
    const setTxt = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };
    const barCost = COSTS.barricadeSegment ?? 10;
    const concCost = COSTS.concreteWall ?? 35;
    const turCost = COSTS.turret ?? 60;
    const mineCost = COSTS.mine ?? 25;
    const droneCost = COSTS.drone ?? 70;
    const medCost = COSTS.medbay ?? 80;
    const airCost = COSTS.airstrike ?? 95;
    const snpCost = COSTS.recruitSnp ?? 85;
    const rifCost = COSTS.recruitFus ?? 55;
    const ammoCost = COSTS.ammoDrop ?? 45;
    const tankCost = COSTS.tank ?? 120;
    setTxt('key-barricade', `B · ${barCost}`);
    setTxt('key-concrete', `N · ${concCost}`);
    setTxt('key-turret', `T · ${turCost}`);
    setTxt('key-mine', `M · ${mineCost}`);
    setTxt('key-drone', `O · ${droneCost}`);
    setTxt('key-medbay', `P · ${medCost}`);
    setTxt('key-airstrike', `G · ${airCost}`);
    setTxt('key-sniper', `K · ${snpCost}`);
    setTxt('key-rifle', `J · ${rifCost}`);
    setTxt('key-ammo', `Y · ${ammoCost}`);
    setTxt('key-tank', `U · ${tankCost}`);
    if (this.ammoToolEntry) {
      this.ammoToolEntry.baseTitle = `Soltar caja de munición y granadas en el punto elegido (Y · ${ammoCost})`;
    }
    if (this.tankToolEntry && !this.lastTankActive) {
      this.tankToolEntry.baseTitle = `Desplegar o dirigir tanque pesado CENTAURO (U · ${tankCost} sum)`;
    }
  }

  bindControls() {
    document.getElementById('btn-start').addEventListener('click', () => this.cb.onStart());
    document.getElementById('btn-start-wiki').addEventListener('click', () => this.openWiki());
    document.getElementById('btn-wiki').addEventListener('click', () => this.openWiki());
    document.getElementById('btn-close-wiki').addEventListener('click', () => this.el.wikiModal.close());
    document.getElementById('btn-send-now').addEventListener('click', () => this.cb.onSendNow());
    document.getElementById('btn-pause').addEventListener('click', () => this.cb.onTogglePause());
    document.getElementById('btn-tacview').addEventListener('click', () => this.cb.onToggleTac());
    document.getElementById('btn-audio').addEventListener('click', () => this.cb.onToggleAudio());
    this.el.btnVolume?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.setVolumePopoverOpen(!this.volumeOpen);
    });
    this.el.volumePopover?.addEventListener('click', (ev) => {
      ev.stopPropagation();
    });
    this.el.volumeSlider?.addEventListener('input', () => {
      const vol01 = Math.max(0, Math.min(1, Number(this.el.volumeSlider.value) / 100));
      this.setVolumeUI(vol01, !this.audioEnabled);
      if (this.cb.onSetVolume) {
        this.cb.onSetVolume(vol01);
      } else {
        try { localStorage.setItem('cordon_cero_volume', String(vol01)); } catch {}
      }
    });
    for (const btn of this.volumePresets) {
      btn.addEventListener('click', () => {
        const vol01 = Math.max(0, Math.min(1, Number(btn.dataset.volPreset)));
        if (!this.audioEnabled && this.cb.onToggleAudio) {
          this.cb.onToggleAudio();
        }
        this.setVolumeUI(vol01, !this.audioEnabled);
        if (this.cb.onSetVolume) {
          this.cb.onSetVolume(vol01);
        } else {
          try { localStorage.setItem('cordon_cero_volume', String(vol01)); } catch {}
        }
      });
    }
    this.el.btnVolumeMute?.addEventListener('click', () => {
      this.cb.onToggleAudio?.();
    });
    document.addEventListener('pointerdown', (ev) => {
      if (this.volumeOpen && this.el.volumeControl && !this.el.volumeControl.contains(ev.target)) {
        this.setVolumePopoverOpen(false);
      }
    });
    document.addEventListener('keydown', (ev) => {
      if (this.volumeOpen && ev.key === 'Escape') {
        this.setVolumePopoverOpen(false);
        this.el.btnVolume?.focus();
      }
    });
    document.getElementById('btn-retry-level').addEventListener('click', () => this.cb.onRetryLevel());
    document.getElementById('btn-restart').addEventListener('click', () => this.cb.onRestart());
    this.el.btnAarSwitchMap?.addEventListener('click', () => {
      const nextMap = this.activeMapId === 'corredor' ? 'encrucijada' : 'corredor';
      this.setActiveMap(nextMap);
      this.cb.onSelectMap?.(nextMap);
    });
    for (const btn of this.mapBtns) {
      btn.addEventListener('click', () => {
        const mapId = btn.dataset.map;
        this.setActiveMap(mapId);
        this.cb.onSelectMap?.(mapId);
      });
    }
    document.getElementById('btn-aar-replay').addEventListener('click', () => this.replayAAR());
    document.getElementById('btn-cam-ground').addEventListener('click', () => this.cb.onGroundPreset());

    // FPV controles
    document.getElementById('btn-fpv-prev').addEventListener('click', () => this.cb.onCycleFpv(-1));
    document.getElementById('btn-fpv-next').addEventListener('click', () => this.cb.onCycleFpv(1));
    document.getElementById('btn-fpv-exit').addEventListener('click', () => this.cb.onSetCameraMode('tactical'));
    document.getElementById('btn-fpv-lock').addEventListener('click', () => this.cb.onTogglePointerLock());

    this.el.btnAuto.addEventListener('click', () => this.cb.onSetStance('auto'));
    this.el.btnHold.addEventListener('click', () => this.cb.onSetStance('hold'));

    for (const { btn, speed } of this.speedBtns) {
      btn.addEventListener('click', () => this.cb.onSetSpeed(speed));
    }

    document.querySelectorAll('[data-cam]').forEach((btn) => {
      btn.addEventListener('click', () => this.cb.onSetCameraMode(btn.dataset.cam));
    });

    document.querySelectorAll('[data-tool]').forEach((btn) => {
      btn.addEventListener('click', () => this.cb.onSelectTool(btn.dataset.tool));
    });
  }

  prepare(world,scene) {
    for(const panel of [this.el.hudTop,this.el.hudBottom,this.el.radioPanel]) {
      panel.style.visibility='hidden';
      panel.classList.remove('hidden');
    }
    this.buildSquadCards(world.soldiers);
    this.update(world,scene,scene.getZoomT());
  }

  showGameUI() {
    for(const panel of [this.el.hudTop,this.el.hudBottom,this.el.radioPanel]) {
      panel.style.removeProperty('visibility');
    }
    if (this.aarInterval) {
      clearInterval(this.aarInterval);
      this.aarInterval = null;
    }
    this.el.titleScreen.classList.add('hidden');
    this.el.aarScreen.classList.add('hidden');
    this.el.worldOverlay.classList.remove('hidden');
    this.el.hudTop.classList.remove('hidden');
    this.el.hudBottom.classList.remove('hidden');
    this.el.radioPanel.classList.remove('hidden');
    this.lastWaveIndex = -1;
  }

  openWiki() {
    if (!this.el.wikiModal.open) {
      this.el.wikiModal.showModal();
      this.el.wikiModal.focus();
    }
  }

  buildSquadCards(soldiers) {
    this.el.squadStrip.innerHTML = '';
    this.el.squadStrip.classList.toggle('squad-expanded', soldiers.length > 12);
    this.el.squadStrip.classList.toggle('squad-large', soldiers.length > 16);
    this.cardRefs.clear();
    this.ecgHistories.clear();
    this.lastSquadIds = soldiers.map((s) => s.id);

    for (const s of soldiers) {
      const roleCls = `role-${String(s.role || 'fus').toLowerCase()}`;
      const card = document.createElement('div');
      card.className = `unit-card${s.isElevated ? ' elevated' : ''}`;
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      const tooltipSig = getSoldierTooltipSig(s);
      card.setAttribute('title', formatSoldierTooltip(s));
      const callsign = s.name.replace(/^(Sold\. |Cabo |Art\. |Piro |Exo |Franco |Méd\. |Ing\. )/, '').split(' "')[0];
      card.innerHTML = `
        <i class="portrait ${roleCls}" aria-hidden="true"></i>
        <span class="vip-pip${s.isVIP ? '' : ' hidden'}" aria-hidden="true" title="Oficial VIP · Solicita apoyo aéreo">★</span>
        <div class="unit-head">
          <span class="unit-role ${roleCls}">${s.role}</span>
          <span class="unit-name">${callsign}</span>
          <span class="grenade-pip${!s.isElevated && (s.grenades || 0) > 0 ? ' ready' : ''}" aria-hidden="true" title="${s.isElevated ? 'Sin granada (azotea)' : ((s.grenades || 0) > 0 ? 'Granada lista' : 'Granada usada')}"></span>
          <button type="button" class="unit-fpv-btn" aria-label="Primera persona de ${s.name.replaceAll('"','')}" title="Ver en 1ª Persona (V / doble clic)">${EYE_SVG}</button>
        </div>
        <div class="unit-mid">
          <canvas class="unit-ecg" width="46" height="14"></canvas>
          <span class="unit-bpm">${Math.round(s.bpm)}</span>
          <span class="unit-state">${s.state}</span>
        </div>
        <div class="unit-bars">
          <div class="bar-mini bar-hp"><div></div></div>
          <div class="bar-mini bar-ammo"><div></div></div>
        </div>
      `;

      const fpvBtn = card.querySelector('.unit-fpv-btn');
      fpvBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.cb.onEnterFpv(s.id);
      });
      card.addEventListener('click', (ev) => this.cb.onSelectSoldier(s.id, ev.shiftKey));
      card.addEventListener('dblclick', (ev) => {
        ev.stopPropagation();
        this.cb.onEnterFpv(s.id);
      });
      card.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          this.cb.onSelectSoldier(s.id, ev.shiftKey);
        }
      });

      this.el.squadStrip.appendChild(card);
      const ecg = card.querySelector('.unit-ecg');
      this.cardRefs.set(s.id, {
        card,
        ecg,
        ecgCtx: ecg ? ecg.getContext('2d', { alpha: false }) : null,
        bpm: card.querySelector('.unit-bpm'),
        hpBar: card.querySelector('.bar-hp > div'),
        ammoBar: card.querySelector('.bar-ammo > div'),
        state: card.querySelector('.unit-state'),
        grenadePip: card.querySelector('.grenade-pip'),
        vipPip: card.querySelector('.vip-pip'),
        lastSelected: null,
        lastFpvTarget: null,
        lastDowned: null,
        lastAlive: null,
        lastPanic: null,
        lastElevated: null,
        lastPosture: null,
        lastGrenadeReady: null,
        lastIsVip: Boolean(s.isVIP),
        lastBeingEaten: null,
        lastCallingStrike: null,
        lastTooltipSig: tooltipSig,
        lastBpmInt: null,
        lastBpmCls: null,
        lastHpPct: null,
        lastHpBg: null,
        lastAmmoPct: null,
        lastAmmoBg: null,
        lastStateText: null,
      });
      this.ecgHistories.set(s.id, createEcgBuffer(28, 7));
    }
  }

  setActiveTool(tool) {
    document.querySelectorAll('[data-tool]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tool === tool);
    });
    const barCost = COSTS.barricadeSegment ?? 10;
    const concCost = COSTS.concreteWall ?? 35;
    const turCost = COSTS.turret ?? 60;
    const mineCost = COSTS.mine ?? 25;
    const droneCost = COSTS.drone ?? 70;
    const medCost = COSTS.medbay ?? 80;
    const airCost = COSTS.airstrike ?? 95;
    const snpCost = COSTS.recruitSnp ?? 85;
    const rifCost = COSTS.recruitFus ?? 55;
    const ammoCost = COSTS.ammoDrop ?? 45;
    const tankCost = COSTS.tank ?? 120;
    const labels = {
      select: '',
      barricade: `MODO BARRICADA · Arrastra una línea en la calle (${barCost} sum/tramo) · ESC para salir`,
      concreteWall: `MURO DE HORMIGÓN · Arrastra o clic para levantar cobertura pesada (${concCost} sum)`,
      turret: `MODO TORRETA · Clic en la posición deseada (${turCost} sum, máx ${COSTS.maxTurrets ?? 3})`,
      weld: 'MODO SOLDAR/REPARAR · Clic en boca de metro, generador o barricada',
      mine: `CAMPO DE MINAS · Clic en la calle para plantar mina antipersonal (${mineCost} sum)`,
      drone: `DRON AVISPA · Clic para desplegar apoyo aéreo autónomo (${droneCost} sum)`,
      medbay: `HOSPITAL DE CAMPAÑA · Clic para desplegar estación médica (${medCost} sum)`,
      ammoDrop: `CAJA DE MUNICIÓN · Clic para soltar balas y granadas (${ammoCost} sum)`,
      airstrike: `APOYO AÉREO NAPALM · Clic en el punto de impacto (${airCost} sum)`,
      recruitSniper: `RECLUTAR FRANCOTIRADOR (SNP) · Clic en punto o nido libre (${snpCost} sum)`,
      recruitRifle: `RECLUTAR FUSILERO (FUS) · Clic donde quieras desplegar refuerzo (${rifCost} sum)`,
      tank: `TANQUE CENTAURO · Clic para desplegar o fijar fuego (${tankCost} sum)`,
    };
    const msg = labels[tool] || '';
    setText(this.el.toolBanner, msg);
    this.el.toolBanner.classList.toggle('hidden', !msg);
  }

  setPauseState(paused, showBanner = true) {
    if (this.lastPaused === paused && this.lastShowPauseBanner === showBanner) return;
    this.lastPaused = paused;
    this.lastShowPauseBanner = showBanner;
    this.el.btnPause.classList.toggle('paused', paused);
    setText(this.el.btnPause, paused ? 'REANUDAR' : 'PAUSA');
    this.el.pauseBanner.classList.toggle('hidden', !(paused && showBanner));
  }

  setCameraModeUI(mode, fpvSoldierId = null) {
    this.activeCamMode = mode;
    this.activeFpvId = fpvSoldierId;
    document.querySelectorAll('[data-cam]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.cam === mode);
    });
    document.body.classList.toggle('free-cam-active', mode === 'free');
    document.body.classList.toggle('fpv-active', mode === 'fpv');
    this.el.fpvOverlay.classList.toggle('hidden', mode !== 'fpv');
  }

  setPointerLockUI(locked) {
    this.el.btnFpvLock.classList.toggle('active', locked);
    setText(this.el.btnFpvLock, locked ? 'RATÓN BLOQ. (ESC)' : 'RATÓN LIBRE (L)');
    setText(this.el.fpvLockPill, locked
      ? 'MIRA CON RATÓN · CLIC DISPARAR · ESC LIBERAR'
      : 'ARRASTRAR · WASD · CLIC DISPARAR');
  }

  showLevelBanner(text) {
    if (!text) return;
    setText(this.el.levelBanner, text);
    this.el.levelBanner.classList.remove('hidden');
    if (this.levelBannerTimer) clearTimeout(this.levelBannerTimer);
    this.levelBannerTimer = setTimeout(() => {
      this.el.levelBanner.classList.add('hidden');
    }, 3600);
  }

  triggerFpvRecoil(isSniper, hitInfo = null) {
    const targetEl = isSniper ? this.el.scopeTube : this.el.fpvReticle;
    if (targetEl) {
      const useA = (this.recoilParity++ & 1) === 0;
      targetEl.classList.remove(useA ? 'recoiling-b' : 'recoiling-a', 'recoiling');
      targetEl.classList.add(useA ? 'recoiling-a' : 'recoiling-b');
    }
    if (this.el.fpvMuzzleFlash) {
      this.el.fpvMuzzleFlash.classList.add('flash');
      if (this.recoilTimer) clearTimeout(this.recoilTimer);
      this.recoilTimer = setTimeout(() => this.el.fpvMuzzleFlash.classList.remove('flash'), 75);
    }
    if (hitInfo && (hitInfo.hit || hitInfo.kills > 0 || hitInfo.killed)) {
      const hm = isSniper ? this.el.scopeHitmarker : this.el.fpvHitmarker;
      if (hm) {
        hm.classList.toggle('kill', Boolean(hitInfo.kills > 0 || hitInfo.killed));
        hm.classList.add('show');
        if (this.hitTimer) clearTimeout(this.hitTimer);
        this.hitTimer = setTimeout(() => hm.classList.remove('show', 'kill'), 170);
      }
    }
  }

  setVolumePopoverOpen(open) {
    const next = Boolean(open);
    this.volumeOpen = next;
    this.el.volumePopover?.classList.toggle('hidden', !next);
    this.el.btnVolume?.setAttribute('aria-expanded', next ? 'true' : 'false');
    this.el.btnVolume?.classList.toggle('active', next);
  }

  setVolumeUI(vol01, muted = !this.audioEnabled) {
    const num = Number(vol01);
    const clamped = Number.isFinite(num) ? Math.max(0, Math.min(1, num)) : this.volumeLevel;
    this.volumeLevel = clamped;
    this.audioEnabled = !muted;
    const pct = Math.round(clamped * 100);
    const effectiveMuted = Boolean(muted);
    const isSilent = effectiveMuted || pct === 0;
    if (this.el.volumeSlider) {
      this.el.volumeSlider.value = String(pct);
      this.el.volumeSlider.style.setProperty('--vol-fill', `${pct}%`);
    }
    if (this.el.volumePct) setText(this.el.volumePct, effectiveMuted ? 'MUTE' : `${pct}%`);
    if (this.el.volumeLabel) setText(this.el.volumeLabel, effectiveMuted ? '0%' : `${pct}%`);
    if (this.el.btnVolume) {
      this.el.btnVolume.classList.toggle('muted', isSilent);
      this.el.btnVolume.classList.toggle('low', !isSilent && pct <= 45);
      this.el.btnVolume.classList.toggle('active', this.volumeOpen);
    }
    if (this.el.volumePopover) {
      this.el.volumePopover.classList.toggle('is-muted', effectiveMuted);
    }
    if (this.el.btnVolumeMute) {
      this.el.btnVolumeMute.classList.toggle('active', effectiveMuted);
      this.el.btnVolumeMute.setAttribute('aria-pressed', effectiveMuted ? 'true' : 'false');
      setText(this.el.btnVolumeMute, effectiveMuted ? 'ACTIVAR' : 'MUTE');
    }
    for (const btn of this.volumePresets) {
      const target = Math.round(Number(btn.dataset.volPreset) * 100);
      btn.classList.toggle('active', !effectiveMuted && target === pct);
    }
  }

  setAudioState(on) {
    const enabled = Boolean(on);
    this.audioEnabled = enabled;
    this.el.btnAudio.classList.toggle('active', enabled);
    setText(this.el.btnAudio, enabled ? 'SFX' : 'MUTE');
    this.setVolumeUI(this.volumeLevel, !enabled);
  }

  getHordeCount(world) {
    const alive = Array.isArray(world.zombies) ? world.zombies.length : 0;
    let queued = 0;
    if (Array.isArray(world.spawnQueue)) queued = world.spawnQueue.length;
    else if (Array.isArray(world.waveQueue)) queued = world.waveQueue.length;
    else if (typeof world.pendingSpawns === 'number') queued = world.pendingSpawns;
    else if (typeof world.remainingSpawns === 'number') queued = world.remainingSpawns;
    else if (world.spawnPool && typeof world.spawnPool === 'object') {
      for (const v of Object.values(world.spawnPool)) queued += Number(v) || 0;
    }
    return alive + Math.max(0, Math.round(queued));
  }

  update(world, scene, zoomT, fpvSoldierId = null) {
    const waveDef = WAVES[Math.min(world.waveIndex, WAVES.length - 1)];
    if (this.lastWaveIndex !== -1 && world.waveIndex > this.lastWaveIndex && world.started && !world.ended) {
      this.showLevelBanner(`NIVEL ${waveDef.num}: ${waveDef.name}`);
    }
    this.lastWaveIndex = world.waveIndex;

    setText(this.el.wave, `${waveDef.num} / ${WAVES.length}`);
    this.el.wave.parentElement.setAttribute('title', `Nivel ${waveDef.num}: ${waveDef.name}`);
    setText(this.el.phase, world.phase === 'prep' ? 'PREPARACIÓN' : (world.phase === 'extraction' ? 'EXTRACCIÓN' : 'ASALTO'));

    const hordeCount = this.getHordeCount(world);
    setText(this.el.horde, hordeCount);
    const hordeCls = `mono ${hordeCount > 80 ? 'danger-text' : (hordeCount > 0 ? 'amber' : 'ok')}`;
    if (this.el.horde.className !== hordeCls) this.el.horde.className = hordeCls;

    const tSec = Math.max(0, Math.ceil(world.phaseTimer));
    setText(this.el.timer, `${String(Math.floor(tSec / 60)).padStart(2, '0')}:${String(tSec % 60).padStart(2, '0')}`);
    const isPrep = world.phase === 'prep';
    if (this.el.btnSendNow.disabled !== !isPrep) {
      this.el.btnSendNow.disabled = !isPrep;
      this.el.btnSendNow.style.opacity = isPrep ? '1' : '0.45';
    }

    const bp = Math.round(world.bridgeHp);
    setText(this.el.bridge, `${bp}%`);
    const bridgeCls = `mono ${bp > 55 ? 'ok' : (bp > 25 ? 'amber' : 'danger-text')}`;
    if (this.el.bridge.className !== bridgeCls) this.el.bridge.className = bridgeCls;

    setText(this.el.power, world.power.online ? 'RED OK' : 'APAGÓN');
    const powerCls = `mono ${world.power.online ? 'ok' : 'danger-text'}`;
    if (this.el.power.className !== powerCls) this.el.power.className = powerCls;

    setText(this.el.supplies, Math.floor(world.supplies));
    setText(this.el.civs, `${world.civsSaved} / ${Math.max(world.civsTotal, 6)}`);
    setText(this.el.kills, world.kills);
    const tier = Math.max(1, Math.min(5, Math.floor(Number(world.weaponTier) || 1)));
    if (this.el.tier && this.lastTierVal !== tier) {
      this.lastTierVal = tier;
      setText(this.el.tier, `NV.${tier}`);
      this.el.tier.className = tier >= 5 ? 'mono tier-5' : (tier >= 4 ? 'mono amber' : (tier === 3 ? 'mono tier-3' : (tier === 2 ? 'mono cyan' : 'mono')));
      this.el.tier.parentElement?.setAttribute('title', `Armamento escuadra · Nivel ${tier} / 5`);
    }
    setText(this.el.clock, formatClock(world.clockHour));

    const worldMapId = world.mapId || world.activeMap || world.map;
    if (worldMapId && worldMapId !== this.activeMapId) {
      this.setActiveMap(worldMapId);
    }
    if (this.el.zone) {
      let zoneTxt = 'CRUCE';
      let zoneCls = 'mono cyan';
      if (this.activeMapId === 'corredor') {
        const raw = world.defenseZone ?? world.activeZone ?? world.currentZone ?? world.zoneIndex ?? world.zone;
        let letter = 'A';
        if (typeof raw === 'number') {
          letter = raw >= 2 ? 'C' : (raw === 1 ? 'B' : 'A');
        } else if (typeof raw === 'string' && raw.trim()) {
          const clean = raw.trim().toUpperCase().replace(/^ZONA\s*/, '');
          letter = clean.startsWith('C') ? 'C' : (clean.startsWith('B') ? 'B' : 'A');
        } else if (raw && typeof raw === 'object') {
          const clean = String(raw.label || raw.id || 'A').trim().toUpperCase().replace(/^ZONA\s*/, '');
          letter = clean.startsWith('C') ? 'C' : (clean.startsWith('B') ? 'B' : 'A');
        }
        zoneTxt = `ZONA ${letter}`;
        zoneCls = letter === 'C' ? 'mono danger-text' : (letter === 'B' ? 'mono amber' : 'mono ok');
      }
      if (this.lastZoneTxt !== zoneTxt) {
        this.lastZoneTxt = zoneTxt;
        setText(this.el.zone, zoneTxt);
      }
      const zoneTitle = this.activeMapId === 'corredor'
        ? (world.layoutSeed
          ? `Avenida Larga · Línea defensiva activa (${zoneTxt}) · Semilla #${world.layoutSeed} · Pulsa M2 para otro mapa aleatorio`
          : `Avenida Larga · Línea defensiva activa (${zoneTxt})`)
        : 'Encrucijada · Defensa perimetral 360°';
      if (this.lastZoneTitle !== zoneTitle) {
        this.lastZoneTitle = zoneTitle;
        this.el.zone.parentElement?.setAttribute('title', zoneTitle);
      }
      if (this.lastZoneCls !== zoneCls) {
        this.lastZoneCls = zoneCls;
        this.el.zone.className = zoneCls;
      }
    }

    if (this.el.btnTank) {
      const tank = world.tank;
      const tankActive = Boolean(tank && tank.active);
      if (tankActive) {
        const maxHp = Number(tank.maxHp) || 100;
        const pct = Math.min(100, Math.max(0, Math.round(((Number(tank.hp) || 0) / maxHp) * 100)));
        const hpCls = pct <= 28 ? 'crit' : (pct <= 55 ? 'low' : '');
        const hpBg = pct <= 28 ? 'var(--red)' : (pct <= 55 ? 'var(--amber)' : 'var(--phosphor)');
        const statusTxt = `${pct}% HP`;
        if (this.lastTankActive !== true || this.lastTankStateCls !== hpCls) {
          this.lastTankActive = true;
          this.lastTankStateCls = hpCls;
          this.el.btnTank.classList.add('deployed');
          this.el.btnTank.classList.toggle('low', hpCls === 'low');
          this.el.btnTank.classList.toggle('crit', hpCls === 'crit');
        }
        if (this.lastTankStatus !== statusTxt) {
          this.lastTankStatus = statusTxt;
          setText(this.el.tankStatus, statusTxt);
          if (this.tankToolEntry) {
            this.tankToolEntry.baseTitle = `CENTAURO desplegado (${pct}% HP) · Clic para dirigir o apoyar (U)`;
          }
        }
        if (this.el.tankHpBar && this.lastTankHpPct !== pct) {
          this.lastTankHpPct = pct;
          this.el.tankHpBar.style.transform = `scaleX(${pct / 100})`;
        }
        if (this.el.tankHpBar && this.lastTankHpBg !== hpBg) {
          this.lastTankHpBg = hpBg;
          this.el.tankHpBar.style.background = hpBg;
        }
      } else {
        const cd = tank && typeof tank.cooldown === 'number' && tank.cooldown > 0 ? Math.ceil(tank.cooldown) : 0;
        const statusTxt = cd > 0 ? `${cd}s` : 'LISTO';
        if (this.lastTankActive !== false || this.lastTankStateCls !== '') {
          this.lastTankActive = false;
          this.lastTankStateCls = '';
          this.el.btnTank.classList.remove('deployed', 'low', 'crit');
          if (this.tankToolEntry) {
            this.tankToolEntry.baseTitle = `Desplegar o dirigir tanque pesado CENTAURO (U · ${COSTS.tank ?? 120} sum)`;
          }
        }
        if (this.lastTankStatus !== statusTxt) {
          this.lastTankStatus = statusTxt;
          setText(this.el.tankStatus, statusTxt);
        }
        if (this.el.tankHpBar && this.lastTankHpPct !== 0) {
          this.lastTankHpPct = 0;
          this.el.tankHpBar.style.transform = 'scaleX(0)';
        }
      }
    }
    this.updateToolAvailability(world);
    setText(this.el.radarStatus, `ECO: ${world.radarEchoes}`);
    const noisePct = Math.round(Math.min(1, Math.max(0, world.noisePeak || 0)) * 100) / 100;
    if (noisePct !== this.lastNoisePct) {
      this.lastNoisePct = noisePct;
      this.el.noiseFill.style.transform = `scaleX(${noisePct})`;
    }
    const inFpv = scene.cameraMode === 'fpv';
    setText(this.el.zoomReadout, inFpv
        ? 'FPV ACTIVO'
        : (scene.cameraMode === 'free' ? 'CAM LIBRE' : `ZOOM ${Math.round((1 - zoomT) * 100)}%`));
    this.el.btnTac.classList.toggle('active', world.tacView);

    // Pausa y velocidad
    const isPaused = world.speed === 0;
    this.setPauseState(isPaused, world.started && !world.ended);
    for (const { btn, speed } of this.speedBtns) {
      btn.classList.toggle('active', speed === world.speed);
    }

    // Postura de selección
    const sel = world.soldiers.filter((s) => s.alive && s.selected);
    const anyAuto = (sel.length ? sel : world.soldiers).some(s => s.alive && s.stance === 'auto');
    this.el.btnAuto.classList.toggle('active', anyAuto);
    this.el.btnHold.classList.toggle('active', !anyAuto);

    // Radio VHF
    const topRadio = world.radioLog[0];
    const sig = topRadio ? `${topRadio.id}:${world.radioLog.length}` : '';
    if (sig !== this.lastRadioSig) {
      this.lastRadioSig = sig;
      this.el.radioLog.innerHTML = world.radioLog
        .slice(0, 4)
        .map((r) => `<li class="${r.tone}">[${r.time}] ${r.text}</li>`)
        .join('');
    }

    // Tarjetas de escuadra + ECG en vivo (omitidas en FPV donde #hud-bottom está oculto)
    if (!inFpv) {
      const soldiers = world.soldiers;
      let squadChanged = soldiers.length !== this.lastSquadIds.length;
      if (!squadChanged) {
        for (let i = 0; i < soldiers.length; i++) {
          if (soldiers[i].id !== this.lastSquadIds[i]) {
            squadChanged = true;
            break;
          }
        }
      }
      if (squadChanged) {
        this.buildSquadCards(soldiers);
      }

      const drawMiniEcg = window.innerWidth > 1380 && soldiers.length <= 16;
      for (const s of soldiers) {
        const ref = this.cardRefs.get(s.id);
        if (!ref) continue;
        const isSelected = Boolean(s.selected);
        if (ref.lastSelected !== isSelected) {
          ref.lastSelected = isSelected;
          ref.card.classList.toggle('selected', isSelected);
        }
        if (ref.lastFpvTarget !== false) {
          ref.lastFpvTarget = false;
          ref.card.classList.toggle('fpv-target', false);
        }
        const isDowned = Boolean(s.alive && s.downed);
        if (ref.lastDowned !== isDowned) {
          ref.lastDowned = isDowned;
          ref.card.classList.toggle('downed', isDowned);
        }
        const beingEaten = Boolean(isDowned && (Boolean(s.pinnedBy) || (s.devourProgress || 0) > 0.05));
        if (ref.lastBeingEaten !== beingEaten) {
          ref.lastBeingEaten = beingEaten;
          ref.card.classList.toggle('being-eaten', beingEaten);
        }
        const callingStrike = Boolean(s.alive && (s.airstrikeCallTimer || 0) > 0);
        if (ref.lastCallingStrike !== callingStrike) {
          ref.lastCallingStrike = callingStrike;
          ref.card.classList.toggle('calling-strike', callingStrike);
        }
        const isVip = Boolean(s.isVIP);
        if (ref.vipPip && ref.lastIsVip !== isVip) {
          ref.lastIsVip = isVip;
          ref.vipPip.classList.toggle('hidden', !isVip);
        }
        const tooltipSig = getSoldierTooltipSig(s);
        if (ref.lastTooltipSig !== tooltipSig) {
          ref.lastTooltipSig = tooltipSig;
          ref.card.setAttribute('title', formatSoldierTooltip(s));
        }
        const isAlive = Boolean(s.alive);
        if (ref.lastAlive !== isAlive) {
          ref.lastAlive = isAlive;
          ref.card.classList.toggle('dead', !isAlive);
        }
        const isPanic = Boolean(s.alive && s.panic);
        if (ref.lastPanic !== isPanic) {
          ref.lastPanic = isPanic;
          ref.card.classList.toggle('panic', isPanic);
        }
        const isElevated = Boolean(s.isElevated);
        if (ref.lastElevated !== isElevated) {
          ref.lastElevated = isElevated;
          ref.card.classList.toggle('elevated', isElevated);
        }
        const posture = isAlive ? (s.posture || '') : '';
        if (ref.lastPosture !== posture) {
          ref.lastPosture = posture;
          ref.card.classList.toggle('posture-crouch', posture === 'crouch');
          ref.card.classList.toggle('posture-prone', posture === 'prone');
        }

        const grenadeReady = isAlive && !s.isElevated && (s.grenades || 0) > 0;
        if (ref.grenadePip && ref.lastGrenadeReady !== grenadeReady) {
          ref.lastGrenadeReady = grenadeReady;
          ref.grenadePip.classList.toggle('ready', grenadeReady);
          ref.grenadePip.setAttribute(
            'title',
            s.isElevated ? 'Sin granada (azotea)' : (grenadeReady ? 'Granada lista' : 'Granada usada')
          );
        }

        const bpmInt = isAlive ? Math.round(s.bpm) : -1;
        if (ref.lastBpmInt !== bpmInt) {
          ref.lastBpmInt = bpmInt;
          setText(ref.bpm, isAlive ? `${bpmInt}` : '---');
        }
        const rawBpm = Math.round(s.bpm);
        const bpmCls = `unit-bpm ${rawBpm >= 145 ? 'crit' : (rawBpm >= 112 ? 'high' : '')}`;
        if (ref.lastBpmCls !== bpmCls) {
          ref.lastBpmCls = bpmCls;
          ref.bpm.className = bpmCls;
        }

        const hpPct = Math.min(100, Math.max(0, Math.round((s.hp / s.maxHp) * 100)));
        if (ref.lastHpPct !== hpPct) {
          ref.lastHpPct = hpPct;
          ref.hpBar.style.transform = `scaleX(${hpPct / 100})`;
        }
        const hpBg = hpPct > 55 ? 'var(--phosphor)' : (hpPct > 28 ? 'var(--amber)' : 'var(--red)');
        if (ref.lastHpBg !== hpBg) {
          ref.lastHpBg = hpBg;
          ref.hpBar.style.background = hpBg;
        }

        const ammoPct = Math.min(100, Math.max(0, Math.round((s.ammo / s.maxAmmo) * 100)));
        if (ref.lastAmmoPct !== ammoPct) {
          ref.lastAmmoPct = ammoPct;
          ref.ammoBar.style.transform = `scaleX(${ammoPct / 100})`;
        }
        const ammoBg = ammoPct > 25 ? 'var(--amber)' : 'var(--red)';
        if (ref.lastAmmoBg !== ammoBg) {
          ref.lastAmmoBg = ammoBg;
          ref.ammoBar.style.background = ammoBg;
        }

        const stateText = !isAlive
          ? 'KIA'
          : (s.downed
            ? (s.pinnedBy ? '¡Placado!' : (beingEaten ? '¡Atacado!' : 'CAÍDO'))
            : (s.pinnedBy ? '¡Placado!' : (shortState[s.state] || s.state)));
        if (ref.lastStateText !== stateText) {
          ref.lastStateText = stateText;
          setText(ref.state, stateText);
        }

        if (drawMiniEcg) {
          this.drawECG(ref.ecg, s, world.time, this.ecgHistories.get(s.id), ref.ecgCtx);
        }
      }
    }

    // Overlay FPV
    if (inFpv && fpvSoldierId) {
      const activeSoldier = world.soldiers.find((s) => s.id === fpvSoldierId);
      if (activeSoldier) this.updateFpvHud(world, scene, activeSoldier);
    }

    // Proyecciones diegéticas en pantalla
    this.renderWorldOverlay(world, scene);
  }

  updateToolAvailability(world) {
    if (!this.toolBtns || this.toolBtns.length === 0) return;
    const isPrep = world.phase === 'prep';
    const isActivePhase = world.phase === 'active' || world.phase === 'extraction';
    const supplies = Number(world.supplies) || 0;
    const supplyCd = typeof world.supplyCooldown === 'number' && world.supplyCooldown > 0
      ? Math.ceil(world.supplyCooldown)
      : 0;
    const tankActive = Boolean(world.tank && world.tank.active);
    const tankCd = !tankActive && world.tank && typeof world.tank.cooldown === 'number' && world.tank.cooldown > 0
      ? Math.ceil(world.tank.cooldown)
      : 0;
    const turretCount = Array.isArray(world.turrets)
      ? world.turrets.filter((t) => t && t.alive !== false).length
      : 0;
    const droneCount = Array.isArray(world.drones)
      ? world.drones.filter((d) => d && d.alive !== false && (typeof d.hp !== 'number' || d.hp > 0)).length
      : 0;
    const medbayCount = Array.isArray(world.medbays)
      ? world.medbays.filter((m) => m && m.alive !== false && (typeof m.hp !== 'number' || m.hp > 0)).length
      : 0;
    const aliveSoldiers = Array.isArray(world.soldiers)
      ? world.soldiers.filter((s) => s && s.alive).length
      : 0;

    const maxTurrets = COSTS.maxTurrets ?? 4;
    const maxDrones = COSTS.maxDrones ?? 3;
    const maxMedbays = COSTS.maxMedbays ?? 2;
    const maxSoldiers = COSTS.maxSoldiers ?? 22;

    const costMap = {
      barricade: COSTS.barricadeSegment ?? 10,
      concreteWall: COSTS.concreteWall ?? 35,
      turret: COSTS.turret ?? 60,
      mine: COSTS.mine ?? 25,
      drone: COSTS.drone ?? 70,
      medbay: COSTS.medbay ?? 80,
      ammoDrop: COSTS.ammoDrop ?? 45,
      recruitSniper: COSTS.recruitSnp ?? 85,
      recruitRifle: COSTS.recruitFus ?? 55,
      airstrike: COSTS.airstrike ?? 95,
      tank: COSTS.tank ?? 120,
    };

    for (const entry of this.toolBtns) {
      const { btn, tool } = entry;
      let avail = true;
      let lock = '';
      let reason = '';

      if (tool !== 'select') {
        const phaseRule = getToolPhaseRule(tool);
        if (phaseRule === 'prep' && !isPrep) {
          avail = false;
          lock = 'PREP';
          reason = 'Bloqueado · Solo en PREPARACIÓN';
        } else if (phaseRule === 'active' && !isActivePhase) {
          avail = false;
          lock = 'ASALTO';
          reason = 'Bloqueado · Solo en ASALTO';
        } else if (tool === 'turret' && turretCount >= maxTurrets) {
          avail = false;
          lock = 'MÁX';
          reason = `Límite alcanzado (${turretCount}/${maxTurrets})`;
        } else if (tool === 'drone' && droneCount >= maxDrones) {
          avail = false;
          lock = 'MÁX';
          reason = `Límite alcanzado (${droneCount}/${maxDrones})`;
        } else if (tool === 'medbay' && medbayCount >= maxMedbays) {
          avail = false;
          lock = 'MÁX';
          reason = `Límite alcanzado (${medbayCount}/${maxMedbays})`;
        } else if ((tool === 'recruitSniper' || tool === 'recruitRifle') && aliveSoldiers >= maxSoldiers) {
          avail = false;
          lock = 'MÁX';
          reason = `Escuadra llena (${aliveSoldiers}/${maxSoldiers})`;
        } else if (tool === 'supply' && supplyCd > 0) {
          avail = false;
          lock = `${supplyCd}s`;
          reason = `En espera (${supplyCd}s)`;
        } else if (tool === 'tank' && !tankActive && tankCd > 0) {
          avail = false;
          lock = `${tankCd}s`;
          reason = `En espera (${tankCd}s)`;
        } else if (tool === 'tank' && tankActive) {
          avail = true;
          lock = '';
          reason = '';
        } else {
          const cost = costMap[tool] || 0;
          if (cost > 0 && supplies < cost) {
            avail = false;
            lock = '$';
            reason = `Faltan suministros (${Math.floor(supplies)}/${cost})`;
          }
        }
      }

      if (entry.lastAvail !== avail) {
        entry.lastAvail = avail;
        btn.classList.toggle('unavailable', !avail);
        btn.setAttribute('aria-disabled', avail ? 'false' : 'true');
      }
      if (entry.lastLock !== lock) {
        entry.lastLock = lock;
        if (lock) btn.dataset.lock = lock;
        else delete btn.dataset.lock;
      }
      const nextTitle = reason ? `${entry.baseTitle} · ${reason}` : entry.baseTitle;
      if (entry.lastTitle !== nextTitle) {
        entry.lastTitle = nextTitle;
        btn.setAttribute('title', nextTitle);
      }
    }
  }

  updateFpvHud(world, scene, s) {
    const isSniper = s.role === 'SNP';
    this.el.fpvVisor.classList.toggle('hidden', isSniper);
    this.el.fpvScope.classList.toggle('hidden', !isSniper);

    const roleCls = `unit-role role-${String(s.role || 'fus').toLowerCase()}`;
    this.el.fpvRoleBadge.className = roleCls;
    setText(this.el.fpvRoleBadge, s.role);
    setText(this.el.fpvUnitName, s.name);
    this.el.fpvElevBadge.classList.toggle('hidden', !s.isElevated);
    if (s.isElevated) {
      setText(this.el.fpvElevBadge, `AZOTEA +${(s.y ?? 4.5).toFixed(1)}m`);
    }

    // Dirección & brújula
    const aim = scene.getFpvAimVector ? scene.getFpvAimVector() : { dirX: Math.cos(s.angle || 0), dirZ: Math.sin(s.angle || 0), pitch: 0 };
    const deg = (((Math.atan2(aim.dirX, -aim.dirZ) * 180) / Math.PI) + 360) % 360;
    const dirLbl = COMPASS_DIRS[Math.round(deg / 22.5) % 16];
    setText(this.el.fpvHeading, `${String(Math.round(deg)).padStart(3, '0')}° ${dirLbl}`);

    // Distancia al blanco más cercano en la línea de mira (para mira MIL-DOT)
    if (isSniper) {
      let bestDist = null;
      const sx = s.x;
      const sz = s.z;
      const len = Math.hypot(aim.dirX, aim.dirZ) || 1;
      const nx = aim.dirX / len;
      const nz = aim.dirZ / len;
      for (const z of world.zombies) {
        const dx = z.x - sx;
        const dz = z.z - sz;
        const forward = dx * nx + dz * nz;
        if (forward <= 1.5 || forward > 85) continue;
        const perp = Math.abs(dx * -nz + dz * nx);
        if (perp < 1.9 && (bestDist === null || forward < bestDist)) {
          bestDist = forward;
        }
      }
      setText(this.el.scopeDist, bestDist !== null ? `${bestDist.toFixed(1)} m` : '--- m');
      const pitchMil = ((aim.pitch || 0) * 18).toFixed(1);
      setText(this.el.scopeElev, `${Number(pitchMil) >= 0 ? '+' : ''}${pitchMil} MIL`);
    }

    const bpmInt = Math.round(s.bpm);
    setText(this.el.fpvBpm, s.alive ? `${bpmInt} BPM` : 'KIA');
    const fpvBpmCls = `unit-bpm ${bpmInt >= 145 ? 'crit' : (bpmInt >= 112 ? 'high' : '')}`;
    if (this.el.fpvBpm.className !== fpvBpmCls) this.el.fpvBpm.className = fpvBpmCls;

    const hpPct = Math.min(100, Math.max(0, Math.round((s.hp / s.maxHp) * 100)));
    setText(this.el.fpvHpVal, `${Math.max(0, Math.round(s.hp))} / ${s.maxHp}`);
    if (this.lastFpvHpPct !== hpPct) {
      this.lastFpvHpPct = hpPct;
      this.el.fpvHpBar.style.transform = `scaleX(${hpPct / 100})`;
    }
    const fpvHpBg = hpPct > 55 ? 'var(--phosphor)' : (hpPct > 28 ? 'var(--amber)' : 'var(--red)');
    if (this.lastFpvHpBg !== fpvHpBg) {
      this.lastFpvHpBg = fpvHpBg;
      this.el.fpvHpBar.style.background = fpvHpBg;
    }
    setText(this.el.fpvState, !s.alive ? 'CAÍDO (KIA)' : (s.downed ? 'HERIDO GRAVE · ESPERANDO MÉDICO' : `${s.state}${s.panic ? ' · PÁNICO' : ''}`));

    setText(this.el.fpvWeaponLabel, WEAPON_LABELS[s.role] || 'CARABINA TÁCTICA');
    setText(this.el.fpvKillsBadge, `${s.range ?? 20}M · ${s.damage ?? 20} DMG`);
    const ammoPct = Math.min(100, Math.max(0, Math.round((s.ammo / s.maxAmmo) * 100)));
    setText(this.el.fpvAmmoVal, String(Math.max(0, Math.round(s.ammo))).padStart(3, '0'));
    const fpvAmmoCls = `mono ${ammoPct > 25 ? 'amber' : 'danger-text'}`;
    if (this.el.fpvAmmoVal.className !== fpvAmmoCls) this.el.fpvAmmoVal.className = fpvAmmoCls;
    setText(this.el.fpvAmmoMax, `/ ${s.maxAmmo}`);
    if (this.lastFpvAmmoPct !== ammoPct) {
      this.lastFpvAmmoPct = ammoPct;
      this.el.fpvAmmoBar.style.transform = `scaleX(${ammoPct / 100})`;
    }
    const fpvAmmoBg = ammoPct > 25 ? 'var(--amber)' : 'var(--red)';
    if (this.lastFpvAmmoBg !== fpvAmmoBg) {
      this.lastFpvAmmoBg = fpvAmmoBg;
      this.el.fpvAmmoBar.style.background = fpvAmmoBg;
    }

    this.drawECG(this.el.fpvEcg, s, world.time, this.fpvEcgHistory, this.fpvEcgCtx);
  }

  drawECG(canvas, s, time, hist, ctxArg = null) {
    if (!canvas || !hist || hist.frameTime === time) return;
    hist.frameTime = time;
    const ctx = ctxArg || canvas.getContext('2d', { alpha: false });
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (!s.alive) {
      ctx.strokeStyle = '#eb4d3d';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
      return;
    }

    const freq = (s.bpm / 60) * Math.PI * 2;
    const phase = (time * freq) % (Math.PI * 2);
    let y = h * 0.56;
    if (phase < 0.35) y = h * 0.14;
    else if (phase < 0.6) y = h * 0.88;
    else if (phase < 0.9) y = h * 0.36;

    const { data, size } = hist;
    let head = hist.head;
    data[head] = y;
    head = (head + 1) % size;
    hist.head = head;

    ctx.strokeStyle = s.downed || s.panic ? '#eb4d3d' : (s.bpm >= 115 ? '#f2b441' : '#58e38c');
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    const denom = Math.max(1, size - 1);
    for (let i = 0; i < size; i++) {
      const px = (i / denom) * w;
      const py = data[(head + i) % size];
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  renderWorldOverlay(world, scene) {
    const tags = this.tags;
    const tagState = this.tagState;
    let used = 0;
    const add = (pt, cls, text) => {
      let node = tags[used];
      let st = tagState[used];
      if (!node) {
        node = document.createElement('div');
        this.el.worldOverlay.appendChild(node);
        tags.push(node);
        st = { cls: '', x: NaN, y: NaN, hidden: false };
        tagState.push(st);
      }
      used++;
      if (st.cls !== cls) {
        node.className = cls;
        st.cls = cls;
      }
      setText(node, text);
      if (st.hidden) {
        node.hidden = false;
        st.hidden = false;
      }
      const x = Math.round(pt.x);
      const y = Math.round(pt.y);
      if (st.x !== x || st.y !== y) {
        node.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -100%)`;
        st.x = x;
        st.y = y;
      }
    };

    for (const b of world.bubbles) {
      const pt = scene.projectToScreen(b.x, (b.y || 1.8) + 0.35, b.z);
      if (!pt) continue;
      add(pt,`bubble ${b.tone}`,`${b.text}`);
    }

    for (const t of world.turrets) {
      const pt = scene.projectToScreen(t.x, 2.0, t.z);
      if (!pt) continue;
      const cls = t.ammo <= 0 ? 'empty' : (t.ammo <= 120 ? 'low' : '');
      const txt = t.ammo <= 0 ? 'CENT 000 · VACÍA' : `CENT ${String(t.ammo).padStart(3, '0')}`;
      add(pt,`world-tag ${cls}`,`${txt}`);
    }

    for (const g of world.grates) {
      if (!g.open && g.seal >= 100) continue;
      const pt = scene.projectToScreen(g.x, 3.1, g.z - 0.5);
      if (!pt) continue;
      const txt = g.open ? `METRO ABIERTO · ${Math.round(g.seal)}%` : `SELLANDO ${Math.round(g.seal)}%`;
      add(pt,`world-tag grate`,`${txt}`);
    }

    if (!world.power.online) {
      const gen = (world.generator && typeof world.generator.x === 'number') ? world.generator : KEY_LOCATIONS.generator;
      const pt = scene.projectToScreen(gen.x, 3.3, gen.z);
      if (pt) {
        add(pt,`world-tag empty`,`GENERADOR · ${Math.round(world.power.hp)}%`);
      }
    }

    if (Array.isArray(world.medbays)) {
      for (const m of world.medbays) {
        if (!m || m.alive === false || (typeof m.hp === 'number' && m.hp <= 0)) continue;
        const maxHp = Number(m.maxHp) || 100;
        const pct = Math.max(0, Math.min(100, Math.round((Number(m.hp ?? maxHp) / maxHp) * 100)));
        const pt = scene.projectToScreen(m.x, (m.y || 0) + 2.8, m.z);
        if (pt) add(pt, `world-tag medbay${pct <= 35 ? ' low' : ''}`, `HOSPITAL · ${pct}%`);
      }
    }

    if (Array.isArray(world.drones)) {
      for (const d of world.drones) {
        if (!d || d.alive === false || (typeof d.hp === 'number' && d.hp <= 0)) continue;
        const pt = scene.projectToScreen(d.x, (d.y || 3.4) + 0.85, d.z);
        if (pt) add(pt, 'world-tag drone', 'AVISPA');
      }
    }

    for (const c of world.civilians) {
      if (!c.alive || c.saved) continue;
      const pt = scene.projectToScreen(c.x, 2.2, c.z);
      if (!pt) continue;
      add(pt,`world-tag civ`,`${c.escorted ? 'EVACUANDO' : 'CIVIL · RESCATE'}`);
    }

    if (Array.isArray(world.sniperPosts)) {
      for (const p of world.sniperPosts) {
        if (p.collapsed) {
          const pt = scene.projectToScreen(p.x, 3.2, p.z);
          if (pt) add(pt, 'world-tag tower-collapsed', '¡TORRE DERRIBADA!');
        } else if (typeof p.hp === 'number' && typeof p.maxHp === 'number' && p.maxHp > 0 && p.hp < p.maxHp * 0.92) {
          const pct = Math.max(0, Math.round((p.hp / p.maxHp) * 100));
          const shortName = p.id === 'post-nw' ? 'TORRE NW'
            : (p.id === 'post-se' ? 'TORRE SE' : (p.label || 'TORRE'));
          const pt = scene.projectToScreen(p.x, (p.y || 4.5) + 1.4, p.z);
          if (pt) add(pt, `world-tag ${pct <= 35 ? 'empty' : 'low'}`, `${shortName} · ${pct}%`);
        }
      }
    }

    if (world.tank && world.tank.active) {
      const maxHp = Number(world.tank.maxHp) || 100;
      const hpPct = Math.max(0, Math.min(100, Math.round(((Number(world.tank.hp) || 0) / maxHp) * 100)));
      const pt = scene.projectToScreen(world.tank.x, (world.tank.y || 0) + 3.2, world.tank.z);
      if (pt) {
        const cls = hpPct <= 28 ? 'world-tag tank empty' : (hpPct <= 55 ? 'world-tag tank low' : 'world-tag tank');
        add(pt, cls, `CENTAURO · ${hpPct}%`);
      }
    }

    const focusId = world.focusTargetId;
    if (Array.isArray(world.zombies)) {
      for (const z of world.zombies) {
        if (z.alive === false || (typeof z.hp === 'number' && z.hp <= 0)) continue;
        const isFocus = focusId != null && z.id === focusId;
        const isAmalgam = z.type === 'amalgam';
        const isCharger = z.type === 'charger';
        if (!isFocus && !isAmalgam && !isCharger) continue;
        const h = isAmalgam ? 3.8 : (isCharger ? 2.6 : 2.5);
        const pt = scene.projectToScreen(z.x, (z.y || 0) + h, z.z);
        if (!pt) continue;
        if (isAmalgam) {
          add(pt, 'world-tag amalgam', 'COLOSO · FOCO');
        } else if (isCharger) {
          add(pt, isFocus ? 'world-tag focus-boss' : 'world-tag charger', isFocus ? '¡EMBESTIDOR! · FOCO' : '¡EMBESTIDOR!');
        } else {
          add(pt, 'world-tag focus-boss', 'COLOSO · FOCO');
        }
      }
    }

    if (Array.isArray(world.fusionEvents)) {
      for (const ev of world.fusionEvents) {
        if (!ev || ev.done || ev.x == null || ev.z == null) continue;
        const pt = scene.projectToScreen(ev.x, (ev.y || 0) + 2.7, ev.z);
        if (pt) add(pt, 'world-tag fusion', '¡FUSIÓN!');
      }
    }

    if (Array.isArray(world.pendingAirstrikes)) {
      for (const a of world.pendingAirstrikes) {
        if (!a || a.x == null || a.z == null) continue;
        const delay = Math.max(0, Number(a.delay) || 0);
        const pt = scene.projectToScreen(a.x, 1.2, a.z);
        if (pt) add(pt, 'world-tag airstrike-target', `ATAQUE · ${delay.toFixed(1)}s`);
      }
    }

    if (Array.isArray(world.soldiers)) {
      for (const s of world.soldiers) {
        if (!s || !s.alive) continue;
        const baseH = (s.y || 0) + (s.downed ? 1.45 : 2.35);
        if (s.downed && s.pinnedBy) {
          const pt = scene.projectToScreen(s.x, baseH, s.z);
          if (pt) add(pt, 'world-tag soldier-pinned', '¡PLACADO!');
        } else if (s.downed && (s.devourProgress || 0) > 0.1) {
          const pt = scene.projectToScreen(s.x, baseH, s.z);
          if (pt) add(pt, 'world-tag soldier-devoured', '¡DEVORADO!');
        } else if (s.draggedBy) {
          const pt = scene.projectToScreen(s.x, baseH, s.z);
          if (pt) add(pt, 'world-tag soldier-rescue', 'RESCATE');
        } else if ((s.airstrikeCallTimer || 0) > 0) {
          const pt = scene.projectToScreen(s.x, baseH + 0.1, s.z);
          if (pt) add(pt, 'world-tag soldier-comms', 'COMMS · APOYO');
        } else if (
          s.isVIP &&
          (
            s.downed ||
            s.panic ||
            (s.devourProgress || 0) > 0.05 ||
            (s.maxHp > 0 && s.hp < s.maxHp * 0.75)
          )
        ) {
          const pt = scene.projectToScreen(s.x, baseH, s.z);
          if (pt) add(pt, 'world-tag soldier-vip', 'VIP');
        }
      }
    }

    for (let i = used; i < tags.length; i++) {
      const st = tagState[i];
      if (!st.hidden) {
        tags[i].hidden = true;
        st.hidden = true;
      }
    }
  }

  showAAR(world) {
    this.setPauseState(false, false);
    this.el.worldOverlay.classList.add('hidden');
    this.el.aarScreen.classList.remove('hidden');

    const levelNum = Math.min(world.waveIndex + 1, WAVES.length);
    setText(this.el.aarTitle, world.victory ? 'EVACUACIÓN COMPLETADA' : `CORDÓN ROTO · NIVEL ${levelNum}`);
    this.el.aarTitle.classList.toggle('defeat', !world.victory);

    if (world.victory) {
      this.el.btnRetryLevel.classList.add('hidden');
      this.el.btnRestart.className = 'btn-primary';
      setText(this.el.btnRestart, 'Jugar de nuevo');
    } else {
      this.el.btnRetryLevel.classList.remove('hidden');
      setText(this.el.btnRetryLevel, `REINTENTAR NIVEL ${levelNum}`);
      this.el.btnRestart.className = 'btn-secondary';
      setText(this.el.btnRestart, 'Reiniciar desde Nivel 1');
    }

    const alive = world.soldiers.filter((s) => s.alive).length;
    const stats = [
      ['INFECTADOS ABATIDOS', world.kills],
      ['CIVILES EVACUADOS', `${world.civsSaved} / ${Math.max(world.civsTotal, 0)}`],
      ['PELOTÓN SUPERVIVIENTE', `${alive} / ${world.soldiers.length}`],
      ['NIVEL ALCANZADO', `${levelNum} / ${WAVES.length}`],
      ['BARRICADAS LEVANTADAS', world.barricadesBuilt],
      ['REJILLAS / RED REPARADA', world.gratesWelded + world.powerRestores],
    ];
    this.el.aarMetrics.innerHTML = stats
      .map(([lbl, val]) => `<div class="aar-stat"><span>${lbl}</span><strong>${val}</strong></div>`)
      .join('');

    const medals = computeMedals(world);
    this.el.aarMedals.innerHTML = medals
      .map((m) => `<li><strong>${m.badge}</strong> · ${m.who}<br>${m.detail}</li>`)
      .join('');

    this.aarFrames = world.aarFrames || [];
    this.replayAAR();
  }

  replayAAR() {
    if (this.aarInterval) clearInterval(this.aarInterval);
    const frames = this.aarFrames || [];
    if (frames.length === 0) return;
    let idx = 0;
    const drawFrame = () => {
      const f = frames[idx];
      setText(this.el.aarTimeLabel, `NIVEL ${f.wave} · ${String(Math.floor(f.t)).padStart(3, '0')}s`);
      const ctx = this.el.aarCanvas.getContext('2d');
      const w = this.el.aarCanvas.width;
      const h = this.el.aarCanvas.height;
      const toPx = (v) => ((v + WORLD_HALF) / WORLD_SIZE) * w;

      ctx.fillStyle = f.power ? '#101824' : '#180d0e';
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#1e252e';
      ctx.fillRect(toPx(-10), 0, (20 / WORLD_SIZE) * w, h);
      ctx.fillRect(0, toPx(-8), w, (16 / WORLD_SIZE) * h);

      ctx.fillStyle = '#b99c62';
      for (const [bx, bz] of f.barricades) {
        ctx.fillRect(toPx(bx) - 3, toPx(bz) - 2, 6, 4);
      }
      for (const [fx, fz] of f.flares) {
        ctx.fillStyle = 'rgba(255,65,50,0.28)';
        ctx.beginPath();
        ctx.arc(toPx(fx), toPx(fz), 24, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const [zx, zz, kind] of f.zombies) {
        let color = '#eb4d3d';
        if (kind === 'b') color = '#ffae42';
        else if (kind === 'h') color = '#fff064';
        else if (kind === 's' || kind === 'sp') color = '#6dff5b';
        else if (kind === 'sc' || kind === 'a') color = '#e56dff';
        else if (kind === 'c' || kind === 'cr') color = '#a3b3c4';
        else if (kind === 'r') color = '#ff6b5b';
        ctx.fillStyle = color;
        ctx.fillRect(toPx(zx) - 2, toPx(zz) - 2, 4, 4);
      }
      for (const [sx, sz, downed] of f.soldiers) {
        ctx.fillStyle = downed ? '#ff6f61' : '#58e38c';
        ctx.beginPath();
        ctx.arc(toPx(sx), toPx(sz), 4.2, 0, Math.PI * 2);
        ctx.fill();
      }

      idx++;
      if (idx >= frames.length) idx = 0;
    };
    drawFrame();
    this.aarInterval = setInterval(drawFrame, 190);
  }
}
