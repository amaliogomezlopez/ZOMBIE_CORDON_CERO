import { toolLock } from '../sim/tools.js';
import { startReplay } from './replay.js';
import { KEY_LOCATIONS, WAVES, COSTS, ZOMBIE_TYPES } from '../config.js';
import { DIFFICULTIES, leadingRaider, raidCountdown, waveCounts } from '../sim/difficulty.js';
import { operationWave, isAvailable } from '../sim/operation.js';
import { missionFor } from '../operations.js';
import { teamOf, COLORS, TEAMS, COMMANDS } from '../sim/commands.js';
import { KITS } from '../career.js';
import { outfitDock, icon } from './toolIcons.js';
import { formatClock, computeMedals } from '../sim/world.js';
import { eyeHeight, fpvHitHeight } from '../sim/fpv.js';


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

const ORDER_LABELS = {
  move: 'Avanzar', cover: 'Buscar cobertura', retreat: 'Replegarse', retreatZone: 'Cambiar de línea',
  rescueCiv: 'Rescatar civil', escortCiv: 'Escoltar civil', escortAlly: 'Cubrir aliado',
  protectVip: 'Proteger oficial', revive: 'Rescatar herido', healMedbay: 'Ir al hospital',
  reloadTurret: 'Abastecer torreta', resupplySelf: 'Buscar munición', resupplyAlly: 'Abastecer aliado',
  weld: 'Sellar metro', power: 'Reparar red', repairTower: 'Reparar torre', repairTank: 'Reparar tanque',
  barricade: 'Fortificar',
};

function fpvActionLabel(s, action, manual) {
  if (s.pinnedBy) return '¡Placado! · ' + Math.round(100 * (s.devourProgress || 0)) + ' %';
  if (s.draggedBy) return 'Rescate en curso';
  if (s.downed) return 'Abatido · ' + Math.ceil(Math.max(0, s.bleedTimer)) + ' s';
  if (action === 'stun') return 'Aturdido · ' + s.stunTimer.toFixed(1) + ' s';
  if (action === 'radio') return 'Pidiendo apoyo aéreo';
  if (action === 'grenade') return 'Lanzando granada';
  if (action === 'reload') return 'Recargando · ' + s.reloadTimer.toFixed(1) + ' s';
  if (action === 'rescue') return 'Arrastrando al herido';
  if (action === 'work') return s.state;
  if (s.ammo <= 0) return 'Sin munición';
  if (s.vaulting) return 'Saltando la barricada';
  if (s.carryingCrate) return 'Llevando munición';
  if (manual) return 'Puntería manual';
  return s.state;
}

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
  parts.push(TEAMS[teamOf(s)]);
  if(s.kit)parts.push(KITS[s.kit][0]);
  if(s.directive)parts.push(COMMANDS[s.directive.kind][0]);
  if(s.firePolicy)parts.push(COMMANDS[s.firePolicy][0]);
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
      raid: document.getElementById('raid-alert'),
      plan: document.getElementById('raid-plan'),
      mode: document.getElementById('hud-mode'),
      priority: document.getElementById('btn-priority'),
      tip: document.getElementById('detail-tip'),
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
      btnFpvAim: document.getElementById('btn-fpv-aim'),
      fpvKeyHint: document.getElementById('fpv-key-hint'),
      fpvAction: document.getElementById('fpv-action'),
      fpvSpeech: document.getElementById('fpv-speech'),
      fpvSpeaker: document.getElementById('fpv-speaker'),
      fpvLine: document.getElementById('fpv-line'),
      scopeDamage: document.getElementById('scope-damage'),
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

    this.fpvEcgCtx = this.el.fpvEcg ? this.el.fpvEcg.getContext('2d', { alpha: false }) : null;
    this.fpvEcgHistory = createEcgBuffer(48, 12);
    this.speedBtns = [...document.querySelectorAll('.speed-btn')].map((btn) => ({
      btn,
      speed: Number(btn.dataset.speed),
    }));
    this.mapBtns = [...document.querySelectorAll('#title-screen [data-map]')];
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
    for (const entry of this.toolBtns) {
      const field={turret:'turrets',drone:'drones',medbay:'medbays'}[entry.tool];
      if (!field) continue;
      entry.deployed=field;
      const stock=document.createElement('span');
      stock.className='deployed-pips';
      stock.setAttribute('aria-hidden','true');
      entry.btn.append(stock);
    }
    this.tags = [];
    this.tagState = [];
    this.stopReplay = null;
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
    const id = missionFor(mapId) ? mapId : 'encrucijada';
    this.activeMapId = id;
    if (this.lastAppliedMapId === id) return;
    this.lastAppliedMapId = id;
    const label = id==='corredor' ? 'Sector 07' : missionFor(id)?.name||'Sector 04';
    setText(document.getElementById('briefing-sector'), 'OPERACIÓN · '+label.toUpperCase());
    setText(document.getElementById('guide-sector'), label);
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
    setTxt('key-flare', 'X · '+COSTS.flare);
    setTxt('key-mine', `M · ${mineCost}`);
    setTxt('key-drone', `O · ${droneCost}`);
    setTxt('key-medbay', `P · ${medCost}`);
    setTxt('key-airstrike', `G · ${airCost}`);
    setTxt('key-sniper', `K · ${snpCost}`);
    setTxt('key-rifle', `J · ${rifCost}`);
    setTxt('key-ammo', `Y · ${ammoCost}`);
    setTxt('key-tank', `U · ${tankCost}`);
  }

  bindControls() {
    document.getElementById('btn-start').addEventListener('click', () => this.cb.onStart());
    document.getElementById('btn-start-wiki').addEventListener('click', () => this.openWiki());
    document.getElementById('btn-wiki').addEventListener('click', () => this.openWiki());
    document.getElementById('btn-close-wiki').addEventListener('click', () => this.el.wikiModal.close());
    document.getElementById('btn-send-now').addEventListener('click', () => this.cb.onSendNow());
    document.getElementById('btn-pause').addEventListener('click', () => this.cb.onTogglePause());
    document.getElementById('btn-tacview').addEventListener('click', () => this.cb.onToggleTac());
    this.el.raid.addEventListener('click', this.cb.onLocate);
    this.el.priority.addEventListener('click', this.cb.onPriority);
    const dock = this.el.hudBottom;
    for (const btn of [this.el.btnAuto,this.el.btnHold,this.el.priority]) {
      btn.dataset.info = btn.title;
      btn.setAttribute('aria-label',btn.title+' ('+btn.querySelector('.tool-key').textContent+')');
      btn.removeAttribute('title');
    }
    const show = e => {
      const node = e.target.closest('.tool-btn, .unit-card');
      if (!node || node === this.tipNode) return;
      this.tipNode = node;
      this.updateTip();
    };
    const hide = () => {
      this.tipNode = null;
      this.el.tip.classList.add('hidden');
    };
    dock.addEventListener('pointerover',show);
    dock.addEventListener('focusin',show);
    dock.addEventListener('pointerout',e => {
      if (!this.tipNode?.contains(e.relatedTarget)) hide();
    });
    dock.addEventListener('focusout',hide);
    dock.addEventListener('click',hide);
    window.addEventListener('resize',hide);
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
    document.getElementById('btn-cam-ground').addEventListener('click', () => this.cb.onGroundPreset());

    // FPV controles
    document.getElementById('btn-fpv-prev').addEventListener('click', () => this.cb.onCycleFpv(-1));
    document.getElementById('btn-fpv-next').addEventListener('click', () => this.cb.onCycleFpv(1));
    document.getElementById('btn-fpv-exit').addEventListener('click', () => this.cb.onSetCameraMode('tactical'));
    document.getElementById('btn-fpv-lock').addEventListener('click', () => this.cb.onTogglePointerLock());
    this.el.btnFpvAim.addEventListener('click', () => this.cb.onToggleFpvAim());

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
    this.stopReplay?.();
    this.stopReplay = null;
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
      this.cb.onOpenPanel(this.el.wikiModal);
      this.el.wikiModal.showModal();
      this.el.wikiModal.focus();
    }
  }

  buildSquadCards(soldiers) {
    this.el.squadStrip.innerHTML = '';
    this.el.squadStrip.classList.toggle('squad-expanded', soldiers.length > 12);

    this.cardRefs.clear();
    this.el.tip.classList.add('hidden');
    this.tipNode = null;
    this.lastSquadIds = soldiers.map((s) => s.id);

    for (const s of soldiers) {
      const roleCls = `role-${String(s.role || 'fus').toLowerCase()}`;
      const card = document.createElement('div');
      card.className = `unit-card${s.isElevated ? ' elevated' : ''}`;
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      const tooltipSig = getSoldierTooltipSig(s);
      card.setAttribute('aria-label',formatSoldierTooltip(s));
      const callsign = s.name.replace(/^(Sold\. |Cabo |Art\. |Piro |Exo |Franco |Méd\. |Ing\. )/, '').split(' "')[0];
      card.innerHTML = `
        <i class="portrait ${roleCls}" aria-hidden="true"></i>
        <b class="task-pip" aria-hidden="true"></b>
        <span class="vip-pip${s.isVIP ? '' : ' hidden'}" aria-hidden="true" title="Oficial VIP · Solicita apoyo aéreo">★</span>
        <div class="unit-head">
          <span class="unit-role ${roleCls}">${s.role}</span>
          <span class="unit-name">${callsign}</span>
          <span class="grenade-pip${!s.isElevated && (s.grenades || 0) > 0 ? ' ready' : ''}" aria-hidden="true" title="${s.isElevated ? 'Sin granada (azotea)' : ((s.grenades || 0) > 0 ? 'Granada lista' : 'Granada usada')}"></span>
          <button type="button" class="unit-fpv-btn" aria-label="Primera persona de ${s.name.replaceAll('"','')}" title="Ver en 1ª Persona (V / doble clic)">${EYE_SVG}</button>
        </div>
        <div class="unit-mid">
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
        if (ev.target===card && ev.key === 'Enter') {
          ev.stopPropagation();
          ev.preventDefault();
          this.cb.onSelectSoldier(s.id, ev.shiftKey);
        }
      });

      this.el.squadStrip.appendChild(card);

      this.cardRefs.set(s.id, {
        card,
        task:card.querySelector('.task-pip'),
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

        lastHpPct: null,
        lastHpBg: null,
        lastAmmoPct: null,
        lastAmmoBg: null,
        lastStateText: null,
      });

    }
  }

  setActiveTool(tool) {
    for (const { btn, tool:key } of this.toolBtns) {
      btn.classList.toggle('active',key===tool);
      btn.setAttribute('aria-pressed',String(key===tool));
    }
    const labels = {
      barricade: 'Sacos · Arrastra una línea',
      concreteWall: 'Hormigón · Arrastra el muro',
      turret: 'Torreta · Marca una posición',
      weld: 'Soldar · Metro, generador o barricada',
      flare: 'Bengala · Marca el señuelo (10 s)',
      mine: 'Minas · Marca una entrada',
      drone: 'Avispa · Marca su zona de patrulla',
      medbay: 'Hospital · Marca una posición',
      ammoDrop: 'Munición · Marca la entrega',
      airstrike: 'Napalm · Evita a los aliados',
      recruitSniper: 'Francotirador · Elige posición o nido',
      recruitRifle: 'Fusilero · Marca una posición',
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
    this.el.btnPause.innerHTML = icon(paused ? 'play' : 'pause');
    this.el.btnPause.setAttribute('aria-label',paused?'Reanudar':'Pausar');
    this.el.pauseBanner.classList.toggle('hidden', !(paused && showBanner));
  }

  setCameraModeUI(mode, fpvSoldierId = null) {
    if (fpvSoldierId !== this.activeFpvId) {
      this.fpvEcgHistory = createEcgBuffer(48, 12);
      this.el.fpvSpeech.classList.add('hidden');
      this.el.fpvMuzzleFlash.classList.remove('flash');
      for (const mark of [this.el.fpvHitmarker, this.el.scopeHitmarker]) mark.classList.remove('show', 'kill');
      for (const sight of [this.el.scopeTube, this.el.fpvReticle]) sight.classList.remove('recoiling-a', 'recoiling-b');
    }
    this.tipNode = null;
    this.el.tip.classList.add('hidden');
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
    setText(this.el.btnFpvLock, locked ? 'SOLTAR RATÓN (ESC)' : 'FIJAR RATÓN (L)');
  }

  showLevelBanner(text, duration=2200) {
    if (!text) return;
    setText(this.el.levelBanner, text);
    this.el.levelBanner.classList.remove('hidden');
    if (this.levelBannerTimer) clearTimeout(this.levelBannerTimer);
    this.levelBannerTimer = setTimeout(() => {
      this.el.levelBanner.classList.add('hidden');
    }, duration);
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
    if (this.el.volumePct) setText(this.el.volumePct, effectiveMuted ? 'Silencio' : `${pct}%`);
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
      setText(this.el.btnVolumeMute, effectiveMuted ? 'Activar' : 'Silenciar');
    }
    for (const btn of this.volumePresets) {
      const target = Math.round(Number(btn.dataset.volPreset) * 100);
      btn.classList.toggle('active', !effectiveMuted && target === pct);
    }
  }

  setAudioState(on) {
    const enabled = Boolean(on);
    this.audioEnabled = enabled;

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
    if (world.phase === 'prep') {
      if (this.forecastRaids !== world.raids) {
        this.forecastRaids = world.raids;
        this.forecast = Object.values(waveCounts(world)).reduce((a,b)=>a+b,0);
      }
      queued = this.forecast;
    }
    return alive + queued + world.raids.reduce((n,r)=>n+r.size-(r.sent||0),0);
  }

  update(world, scene, zoomT, fpvSoldierId = null) {
    const waveDef = operationWave(world);
    if (this.lastWaveIndex !== -1 && world.waveIndex > this.lastWaveIndex && world.started && !world.ended) {
      this.showLevelBanner(`NIVEL ${waveDef.num}: ${waveDef.name}`);
    }
    this.lastWaveIndex = world.waveIndex;

    setText(this.el.wave, world.op?.mode==='survival'?waveDef.num+' / ∞':`${waveDef.num} / ${WAVES.length}`);
    this.el.wave.parentElement.setAttribute('title', `Nivel ${waveDef.num}: ${waveDef.name}`);
    setText(this.el.phase, world.phase === 'prep' ? 'PREPARACIÓN' : (world.phase === 'extraction' ? 'EXTRACCIÓN' : 'ASALTO'));

    this.updateOrders(world, scene.cameraMode === 'fpv');
    const hordeCount = this.getHordeCount(world);
    // La preparación no detiene a los rezagados de la oleada anterior.
    const active = world.zombies.length;
    const pending = hordeCount-active;
    const split = world.phase==='prep' && active>0;
    setText(this.el.horde, split ? active+'+'+pending : hordeCount);
    const breakdown = active+' en la calle · '+pending+' por llegar';
    const counter = this.el.horde.parentElement;
    if (counter.title !== breakdown) {
      counter.title = breakdown;
      counter.setAttribute('aria-label','Infectados · '+breakdown);
    }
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

    setText(this.el.power, world.power.online ? 'Red' : 'Apagón');
    this.el.power.parentElement.classList.toggle('blackout',!world.power.online);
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
      let zoneTxt = world.op ? 'M'+(world.op.index+1) : 'CRUCE';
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
          ? `Avenida Larga · Línea defensiva activa (${zoneTxt}) · Semilla #${world.layoutSeed}`
          : `Avenida Larga · Línea defensiva activa (${zoneTxt})`)
        : 'Encrucijada · Defensa perimetral 360°';
      if (this.lastZoneTitle !== zoneTitle) {
        this.lastZoneTitle = zoneTitle;
        this.el.zone.setAttribute('title', zoneTitle);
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
            this.tankToolEntry.baseTitle = 'Centauro al '+pct+' % · Reparar y rearmar';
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
            this.tankToolEntry.baseTitle = 'Despliega el tanque Centauro';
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
    setText(this.el.radarStatus, world.layoutSeed && world.phase==='prep' ? '#'+world.layoutSeed : 'Eco '+world.radarEchoes);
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
    const units=(sel.length?sel:world.soldiers).filter(s=>s.alive&&!s.downed&&!s.passenger);
    for(const [stance,btn] of [['auto',this.el.btnAuto],['hold',this.el.btnHold]]){
      const n=units.filter(s=>s.stance===stance&&!s.directive).length;
      const pressed=!n?'false':n===units.length?'true':'mixed';
      if(btn.getAttribute('aria-pressed')!==pressed){
        btn.classList.toggle('active',pressed==='true');
        btn.setAttribute('aria-pressed',pressed);
      }
    }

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

    // Tarjetas de escuadra (omitidas en FPV donde #hud-bottom está oculto)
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


      for (const s of soldiers) {
        const ref = this.cardRefs.get(s.id);
        if (!ref) continue;
        const team=teamOf(s);
        if(ref.team!==team){
          ref.team=team;
          ref.card.style.setProperty('--squad',COLORS[team]);
        }
        const task=!s.alive?'':s.pinnedBy||s.downed?'✚':s.ammo===0?'!':s.draggingId?'✜':
          s.passenger?'↗':s.reloadTimer>0?'↻':s.hitFlash>.02?'!':s.firePolicy==='save'?'−':s.firePolicy==='suppress'?'»':
          s.directive?({escort:'➜',line:'═',reserve:'R',fallback:'↘'})[s.directive.kind]:'';
        setText(ref.task,task);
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
          ref.card.setAttribute('aria-label', formatSoldierTooltip(s));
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
          ? 'Baja'
          : (s.downed
            ? (s.pinnedBy ? '¡Placado!' : (beingEaten ? '¡Atacado!' : 'CAÍDO'))
            : (s.pinnedBy ? '¡Placado!' : (shortState[s.state] || s.state)));
        if (ref.lastStateText !== stateText) {
          ref.lastStateText = stateText;
          setText(ref.state, stateText);
        }

        if (this.tipNode === ref.card) {
          const role=TEAMS[team]+(s.kit&&s.kit!=='standard'?' · '+KITS[s.kit][0]:'');
          const action=s.directive?COMMANDS[s.directive.kind][0]:stateText;
          const info = s.alive ? role+' · '+action+' · Salud '+hpPct+'% · Munición '+s.ammo+'/'+s.maxAmmo+' · '+Math.round(s.bpm)+' lpm' : 'Baja';
          if (ref.card.dataset.info !== info) ref.card.dataset.info = info;
        }
      }
    }

    if (this.tipNode) this.updateTip();
    // Overlay FPV
    if (inFpv && fpvSoldierId) {
      const activeSoldier = world.soldiers.find((s) => s.id === fpvSoldierId);
      if (activeSoldier) this.updateFpvHud(world, scene, activeSoldier);
    }

    // Proyecciones diegéticas en pantalla
    this.renderWorldOverlay(world, scene);
  }

  updateTip() {
    const node = this.tipNode;
    const tip = this.el.tip;
    const name = node.querySelector('.tool-name')?.textContent || node.querySelector('.unit-name')?.textContent;
    let info = node.dataset.info || node.title || node.getAttribute('aria-label');
    if(node.classList.contains('stance')&&node.getAttribute('aria-pressed')==='mixed')info+=' · Parte de la selección sigue esta orden';
    const key = node.querySelector('.tool-key')?.textContent;
    const text = name + (key ? '  ['+key+']' : '') + ' · ' + info;
    if (tip.textContent === text && !tip.classList.contains('hidden')) return;
    setText(tip,text);
    tip.classList.remove('hidden');
    const rect = node.getBoundingClientRect();
    const x = Math.max(8,Math.min(innerWidth-tip.offsetWidth-8,rect.left+(rect.width-tip.offsetWidth)/2));
    tip.style.left = x+'px';
    tip.style.bottom = (innerHeight-this.el.hudBottom.getBoundingClientRect().top+8)+'px';
  }

  updateOrders(world, fpv) {
    const {mode,priority,raid:alert,plan} = this.el;
    if (this.lastPlan !== world.raids || this.lastPlanSize !== world.raids.length) {
      this.lastPlan = world.raids;
      this.lastPlanSize = world.raids.length;
      const routes = world.raids.map(r=>{
        const grate = world.grates.find(g=>g.id===r.grateId);
        return (grate?.label || 'Metro').replace('METRO ','')+' · +'+r.at+' s · ×'+r.size;
      });
      setText(plan,routes.length ? 'Desde el inicio del asalto\n'+routes.join('\n') : '');
    }
    setText(mode,DIFFICULTIES[world.difficulty].name);
    if (priority.dataset.priority !== world.priority) {
      priority.dataset.priority = world.priority;
      const label = {auto:'Libre',bridge:'Puente',ranged:'Distancia'}[world.priority];
      setText(priority.querySelector('.tool-name'),label);
      priority.classList.toggle('active',world.priority!=='auto');
      const next = {auto:'Proteger el puente',bridge:'Atacar escupidores, lanzadores y aulladores',ranged:'Volver al fuego libre'};
      priority.dataset.info = 'Prioridad del pelotón · Siguiente orden · '+next[world.priority];
      priority.setAttribute('aria-label',label+' (I) · '+priority.dataset.info);
    }
    const raid = world.raids[0];
    const front = leadingRaider(world);
    const visible = world.started && !world.ended && !fpv && Boolean(front || raid);
    alert.classList.toggle('hidden',!visible);
    if (!visible) return;
    const prep = world.phase === 'prep';
    const grate = raid && world.grates.find(g=>g.id === raid.grateId);
    const seconds = raidCountdown(world);
    const hint = front ? 'Localizar al corredor · Prioriza el puente (I) o usa una bengala (X)'
      : prep ? 'Ver salida · Coloca minas (M) antes del asalto' : 'Ver salida · Sella la rejilla (R) antes de que salgan';
    if (alert.title !== hint) {
      alert.title = hint;
      alert.removeAttribute('aria-label');
    }
    alert.classList.toggle('urgent',Boolean(front) || (!prep && seconds<=4));
    setText(alert.querySelector('span'),front ? 'Al puente · '+Math.max(0,Math.ceil(world.mapDef.bridgeZone.minZ-front.z))+' m'
      : (grate?.label || 'Metro')+' · '+(prep ? '×'+raid.size : seconds+' s'));
  }

  updateToolAvailability(world) {
    for (const entry of this.toolBtns) {
      const { btn, tool } = entry;
      const blocked = toolLock(world,tool);
      const avail = !blocked;
      const lock = blocked?.lock || '';
      const reason = blocked?.reason || '';

      if (entry.lastAvail !== avail) {
        entry.lastAvail = avail;
        btn.classList.toggle('unavailable', !avail);
        btn.setAttribute('aria-disabled', avail ? 'false' : 'true');
      }
      btn.classList.toggle('in-use',Boolean(tool==='flare'&&world.flares.length||tool==='supply'&&world.truck.active));
      if (entry.lastLock !== lock) {
        entry.lastLock = lock;
        btn.classList.toggle('cooling',/^\d+s$/.test(lock));
        if (lock) btn.dataset.lock = lock;
        else delete btn.dataset.lock;
      }
      const count=entry.deployed?world[entry.deployed].filter(a=>a.alive!==false).length:0;
      if(entry.deployed&&entry.count!==count){
        entry.count=count;
        btn.style.setProperty('--deployed',count);
      }
      const nextTitle = entry.baseTitle+(count?' · En el mapa · '+count:'')+(reason?' · '+reason:'');
      if (entry.lastTitle !== nextTitle) {
        entry.lastTitle = nextTitle;
        btn.removeAttribute('title');
        btn.dataset.info = nextTitle;
        btn.setAttribute('aria-label',btn.querySelector('.tool-name').textContent+' · '+btn.querySelector('.tool-key').textContent+' · '+nextTitle);
      }
    }
  }

  updateFpvHud(world, scene, s) {
    const isSniper = scene.fpvScoped;
    const manual = world.fpvAim?.id === s.id;
    const action = scene.fpvAction;
    const down = action === 'down';
    const locked = Boolean(document.pointerLockElement);
    this.el.fpvOverlay.classList.toggle('incapacitated', down || action === 'stun');
    this.el.fpvOverlay.classList.toggle('wounded', s.hitFlash > 0);
    this.el.fpvOverlay.classList.toggle('manual', manual);
    this.el.fpvReticle.classList.toggle('hidden', Boolean(action));
    if (this.el.btnFpvAim.disabled !== Boolean(action)) this.el.btnFpvAim.disabled = Boolean(action);
    if (this.el.btnFpvAim.getAttribute('aria-pressed') !== String(manual)) {
      this.el.btnFpvAim.setAttribute('aria-pressed', String(manual));
    }
    setText(this.el.btnFpvAim, manual ? 'OBSERVAR (F)' : 'APUNTAR (F)');
    this.el.btnFpvLock.classList.toggle('hidden', !manual);
    setText(this.el.fpvLockPill, !manual ? 'VISTA DEL SOLDADO' : locked ? 'RATÓN · CLIC DISPARAR' : 'ARRASTRAR O WASD · CLIC DISPARAR');
    setText(this.el.fpvKeyHint, manual ? 'Clic disparar · F observar · Q/E cambiar' : 'Q/E cambiar · Espacio pausa · V salir');
    setText(this.el.fpvAction, fpvActionLabel(s, action, manual));
    this.updateFpvSpeech(world, s);
    this.el.fpvVisor.classList.toggle('hidden', isSniper);
    this.el.fpvScope.classList.toggle('hidden', !isSniper);

    const roleCls = `unit-role role-${String(s.role || 'fus').toLowerCase()}`;
    if (this.el.fpvRoleBadge.className !== roleCls) this.el.fpvRoleBadge.className = roleCls;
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

    // The automatic sight reads the actual tracked point, even when sweeping a
    // sector. A manual sight only ranges bodies intersecting its vertical aim.
    if (isSniper) {
      let bestDist = scene.fpvTargetDistance;
      if (manual) {
        const slope = Math.tan(aim.pitch);
        const eyeY = (s.y || 0) + eyeHeight(s);
        for (const z of world.zombies) {
          if (!z.alive) continue;
          const dx = z.x - s.x, dz = z.z - s.z;
          const forward = dx * aim.dirX + dz * aim.dirZ;
          if (forward <= 0.35 || forward > 85) continue;
          const perp = Math.abs(dx * aim.dirZ - dz * aim.dirX);
          if (perp > 0.72 * z.scale + (forward < 10 ? 0.16 : 0.08) ||
              !fpvHitHeight(z, eyeY, slope, forward)) continue;
          const range = forward / Math.cos(aim.pitch);
          if (bestDist === null || range < bestDist) bestDist = range;
        }
      }
      setText(this.el.scopeDamage, String(Math.round(s.damage)));
      setText(this.el.scopeDist, bestDist !== null ? `${bestDist.toFixed(1)} m` : '--- m');
      const pitchMil = ((aim.pitch || 0) * 1000).toFixed(1);
      setText(this.el.scopeElev, `${Number(pitchMil) >= 0 ? '+' : ''}${pitchMil} MIL`);
    }

    const bpmInt = Math.round(s.bpm);
    setText(this.el.fpvBpm, s.alive ? `${bpmInt} BPM` : 'Baja');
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
    const posture = s.posture === 'prone' ? 'A tierra' : s.posture === 'crouch' ? 'Agachado' : 'De pie';
    const order = ORDER_LABELS[s.order?.type] || (s.stance === 'hold' ? 'Mantener posición' : 'Autónomo');
    setText(this.el.fpvState, down ? (s.draggedBy ? 'Siendo arrastrado' : s.pinnedBy ? 'Forcejeando' : s.state) :
      `${posture} · ${order}${s.panic ? ' · Pánico' : ''}`);

    setText(this.el.fpvWeaponLabel, WEAPON_LABELS[s.role] || 'CARABINA TÁCTICA');
    setText(this.el.fpvKillsBadge, `NV.${s.weaponTier || 1} · ${s.kills || 0} BAJAS`);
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

  updateFpvSpeech(world, s) {
    const line = world.bubbles.find(b => b.entityId === s.id && b.ttl > 0)
      || (s.lastSpeech?.until > world.time ? s.lastSpeech : null);
    this.el.fpvSpeech.classList.toggle('hidden', !line);
    setText(this.el.fpvLine, line?.text || '');
    if (!line) return;
    setText(this.el.fpvSpeaker, s.name);
    const tone = line.tone || 'white';
    if (this.el.fpvSpeech.dataset.tone !== tone) this.el.fpvSpeech.dataset.tone = tone;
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
    const width=innerWidth, heightLimit=innerHeight+40;
    // Separar avisos próximos sin consultar el tamaño del DOM a cada fotograma.
    const add = (pt, cls, text, stack=false) => {
      if (pt.x < 0 || pt.x > width || pt.y < 0 || pt.y > heightLimit) return;
      const bubble = cls.startsWith('bubble');
      const height = bubble ? 30 : 21;
      const half = Math.min(110, 8 + text.length * (bubble ? 3.45 : 3.15));
      const x = Math.round(Math.max(half,Math.min(width-half,pt.x)));
      let y = Math.round(pt.y);
      if (stack) {
        for (let row=0; row<3; row++) {
          let next=y;
          for (let i=0; i<used; i++) {
            const other = tagState[i];
            if (Math.abs(x-other.x)<half+other.half && y>other.y-other.height && y-height<other.y) {
              next = Math.min(next, other.y-other.height);
            }
          }
          if (next===y) break;
          y=next;
        }
      }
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
      st.half = half;
      st.height = height;
      if (st.x !== x || st.y !== y) {
        node.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -100%)`;
        st.x = x;
        st.y = y;
      }
    };

    if(world.op){
      const mark=(a,h,c,t)=>{
        const pt=scene.projectToScreen(a.x,h,a.z);
        if(pt)add(pt,'world-tag '+c,t,true);
      };
      for(const n of world.op.nodes)if(isAvailable(world,n))
        mark(n,2.4,'objective',n.label+(n.kind==='dock'||n.kind==='escort'?' '+Math.ceil(n.hp)+'%':n.progress?' '+Math.floor(n.progress*100)+'%':''));
      const help=world.op.aid;
      if(help)mark(help,3.8,'rescue',help.label+' · '+Math.ceil(help.left)+' s');
      for(const h of world.op.hazards)if(h.title)mark(h,1.3,'rush',h.title+' · '+Math.ceil(h.left)+' s');
      for(const a of world.op.assets)if(a.blocked||a.hp<110)
        mark(a,3.8,'rush',a.blocked?'Sin paso':Math.ceil(a.hp/2.2)+'%');
    }
    for (const b of world.bubbles) {
      if (b.entityId === this.activeFpvId) continue;
      const pt = scene.projectToScreen(b.x, (b.y || 1.8) + 0.35, b.z);
      if (!pt) continue;
      // Mantener el aviso de rescate junto al herido, por debajo de su diálogo.
      const owner = world.soldiers.find(s=>s.id===b.entityId);
      if (owner?.downed || owner?.airstrikeCallTimer>0 || owner?.draggedBy) pt.y -= 28;
      add(pt,'bubble '+b.tone,b.text,true);
    }

    const details = world.tacView || document.body.classList.contains('show-tags');
    const raid = world.raids[0];
    const front = leadingRaider(world);
    if (front) {
      const pt = scene.projectToScreen(front.x, 2.4, front.z);
      if (pt) add(pt,'world-tag rush',details ? '↓ PUENTE' : '▼',true);
    }
    for (const f of world.flares) {
      const pt = scene.projectToScreen(f.x, 1.3, f.z);
      if (pt) add(pt,'world-tag low flare-time','Bengala · '+Math.ceil(f.life)+' s',true);
    }
    for (const t of world.turrets) {
      if (!details && t.ammo>120) continue;
      const pt = scene.projectToScreen(t.x, 2.0, t.z);
      if (!pt) continue;
      const cls = t.ammo <= 0 ? 'empty' : (t.ammo <= 120 ? 'low' : '');
      const txt = t.ammo <= 0 ? 'CENT 000 · VACÍA' : `CENT ${String(t.ammo).padStart(3, '0')}`;
      add(pt,`world-tag ${cls}`,`${txt}`);
    }

    for (const g of world.grates) {
      if (g.id === raid?.grateId) {
        const pt = scene.projectToScreen(g.x,2.1,g.z);
        if (pt) add(pt,'world-tag rush',world.phase==='prep' ? '⚠ ×'+raid.size : '⚠ '+raidCountdown(world)+' s · '+Math.round(g.seal)+'%',true);
        continue;
      }
      if (!g.open && g.seal >= 100) continue;
      const pt = scene.projectToScreen(g.x, 3.1, g.z - 0.5);
      if (!pt) continue;
      const label = details && g.open ? 'METRO ABIERTO' : 'Metro';
      add(pt,'world-tag grate',label+' · '+Math.round(g.seal)+'%',true);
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
        if (pt && (details || pct<=35)) add(pt, `world-tag medbay${pct <= 35 ? ' low' : ''}`, `HOSPITAL · ${pct}%`);
      }
    }

    if (details && Array.isArray(world.drones)) {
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
      add(pt,'world-tag civ', details ? (c.escorted ? 'Evacuando' : 'Civil') : (c.escorted ? '✓' : '↗'));
    }

    if (Array.isArray(world.sniperPosts)) {
      for (const p of world.sniperPosts) {
        if (p.collapsed) {
          if (!details) continue; // El derrumbe ya tuvo un aviso puntual.
          const pt = scene.projectToScreen(p.x, 3.2, p.z);
          if (pt) add(pt, 'world-tag tower-collapsed', 'Torre derribada',true);
        } else if (typeof p.hp === 'number' && typeof p.maxHp === 'number' && p.maxHp > 0 && p.hp < p.maxHp * 0.92) {
          const pct = Math.max(0, Math.round((p.hp / p.maxHp) * 100));
          if (!details && pct>55) continue;
          const shortName = p.id === 'post-nw' ? 'TORRE NW'
            : (p.id === 'post-se' ? 'TORRE SE' : (p.label || 'TORRE'));
          const pt = scene.projectToScreen(p.x, (p.y || 4.5) + 1.4, p.z);
          if (pt) add(pt, `world-tag ${pct <= 35 ? 'empty' : 'low'}`, `${shortName} · ${pct}%`,true);
        }
      }
    }

    if (world.tank && world.tank.active) {
      const maxHp = Number(world.tank.maxHp) || 100;
      const hpPct = Math.max(0, Math.min(100, Math.round(((Number(world.tank.hp) || 0) / maxHp) * 100)));
      const pt = scene.projectToScreen(world.tank.x, (world.tank.y || 0) + 3.2, world.tank.z);
      if (pt && (details || hpPct<=55)) {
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
        const charging = isCharger && (z.chargeState === 'windup' || z.chargeState === 'charging');
        if (!isFocus && !isAmalgam && !charging && !(isCharger && world.tacView)) continue;
        const h = isAmalgam ? 3.8 : 2.6;
        const pt = scene.projectToScreen(z.x, (z.y || 0) + h, z.z);
        if (!pt) continue;
        if (isFocus) {
          // Un solo blanco compartido, que también puede ser un lanzador o un aullador.
          add(pt,'world-tag focus-boss','FOCO · '+ZOMBIE_TYPES[z.type].label.toUpperCase(),true);
        } else if (world.tacView) {
          add(pt,isAmalgam ? 'world-tag amalgam' : 'world-tag charger',isAmalgam ? 'Coloso' : 'Embestidor');
        } else {
          add(pt,isAmalgam ? 'world-tag hazard-mark amalgam' : 'world-tag hazard-mark charger',isAmalgam ? '◆' : '!');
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
        if (!s || !s.alive || s.id === this.activeFpvId) continue;
        const baseH = (s.y || 0) + (s.downed ? 1.45 : 2.35);
        if (s.downed && s.pinnedBy) {
          const pt = scene.projectToScreen(s.x, baseH, s.z);
          if (pt) add(pt, 'world-tag soldier-pinned', '¡PLACADO!',true);
        } else if (s.downed && (s.devourProgress || 0) > 0.1) {
          const pt = scene.projectToScreen(s.x, baseH, s.z);
          if (pt) add(pt, 'world-tag soldier-devoured', '¡MORDIDO!',true);
        } else if (s.draggedBy) {
          const pt = scene.projectToScreen(s.x, baseH, s.z);
          if (pt) add(pt, 'world-tag soldier-rescue', 'RESCATE');
        } else if ((s.airstrikeCallTimer || 0) > 0) {
          const pt = scene.projectToScreen(s.x, baseH + 0.1, s.z);
          if (pt) add(pt, 'world-tag soldier-comms', 'APOYO');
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

    this.el.raid.classList.add('hidden');
    this.el.tip.classList.add('hidden');
    const endless=world.op?.mode==='survival';
    const levelNum = endless ? world.op.round : Math.min(world.waveIndex + 1, WAVES.length);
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
      ['PELOTÓN SUPERVIVIENTE', `${alive} / ${world.soldiers.length + world.replacements}`],
      [DIFFICULTIES[world.difficulty].name.toUpperCase()+' · OLEADA', `${levelNum} / ${endless?'∞':WAVES.length}`],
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

    this.stopReplay?.();
    this.stopReplay = startReplay(world);
  }
}
