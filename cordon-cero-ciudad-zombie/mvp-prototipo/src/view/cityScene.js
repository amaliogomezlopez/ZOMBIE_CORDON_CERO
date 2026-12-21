import * as THREE from '../../vendor/three.module.js';
import {
  WORLD_SIZE,
  WORLD_HALF,
  NOISE_RES,
  MAX_CRATERS, MAX_BLOOD_DECALS,
  KEY_LOCATIONS,
  STREET_LAMPS,
} from '../config.js';
import { ModelLibrary } from './modelLibrary.js';
import { Motion } from './motion.js';
import { updateFpvCamera } from './fpvCamera.js';
import { Horde } from './horde.js';
import { packSteel, instanceFixtures } from './batchStatic.js';
import { makeCrate, makeBarrels, buildMineMesh, buildDroneMesh, buildMedbayMesh } from './logistics.js';
import { buildOmens } from './omens.js';
import { buildBarricade } from './fortifications.js';
import { makeSpecialist } from './squad.js';
import { InkPass } from './inkPass.js';
import { Burst } from './burst.js';
import { flashMaterial } from './arsenalStyle.js';
import { buildDistrict } from './district.js';
import { Field } from './field.js';
import { paintDistrict } from './landmarks.js';
import { buildOutpost } from './outpost.js';
import { detailBridge } from './canal.js';
import { MeshKit } from './meshKit.js';
import { dressVehicles, buildTank, updateTankMesh, buildGunTruckTurret, createBusMesh } from './vehicles.js';
import { buildTurret, updateTurret, syncTurretWrecks, buildHelicopter, updateHelicopter, buildViewmodel, syncWeaponVariant } from './arsenal.js';
import {
  createTwilightEnvMap,
  createGroundTextures,
  createCorridorGroundTextures,
  createFacadeTextures,
  createPlatformTexture,
  createGlowSpriteTexture,
  createAcidTexture,
  createScorchDecalTexture,
  createBloodDecalTexture,
  createFlashlightBeamTexture,
  createNeonSignTexture,
  createMetroSignTexture,
} from './textures.js';

const SNIPER_PLATFORMS = [
  { id: 'plat-nw', x: -13.8, z: -14.8, y: 4.5, size: 3.2, ladderSide: 'west', faceDir: 1 },
  { id: 'plat-se', x: 13.8, z: 12.8, y: 4.5, size: 3.2, ladderSide: 'east', faceDir: -1 },
];

const TRAFFIC_LIGHT_CORNERS = [
  { x: -10.4, z: -8.6, rot: 0, phase: 0 },
  { x: 10.4, z: -8.6, rot: Math.PI * 0.5, phase: 1 },
  { x: -10.4, z: 8.6, rot: -Math.PI * 0.5, phase: 1 },
  { x: 10.4, z: 8.6, rot: Math.PI, phase: 0 },
];

const STOP_SIGN_SPOTS = [
  { x: -10.6, z: 12.2, rot: -Math.PI * 0.5 },
  { x: 10.6, z: -12.2, rot: Math.PI * 0.5 },
  { x: -14.2, z: -8.8, rot: Math.PI },
  { x: 14.2, z: 8.8, rot: 0 },
];

const PROPANE_SPOTS = [
  { x: -18.2, z: 12.8, rot: 0.4 },
  { x: -17.3, z: 13.3, rot: -0.7 },
  { x: 18.8, z: 15.8, rot: 0.2 },
  { x: -19.2, z: -12.6, rot: 1.1 },
  { x: 18.2, z: -12.8, rot: -0.4 },
];

const MAX_TRACERS = 320;
const MAX_CASINGS = 140;
const MAX_VAPORS = 42;
const MAX_CONTRAILS = 24;
const MAX_EXPLOSION_POOL = 20;
const MAX_DEBRIS_INSTANCES = 240;
const MAX_ACID_POOL = 48;
const MAX_SCREAM_POOL = 24;
const MAX_ROCKS = 28;
const MAX_FUSIONS = 8;
const MAX_TANK_SHELLS = 12;
const MAX_FLAME_PUFFS = 96;
const MAX_GRENADES = 24;
const MAX_AIRSTRIKES = 6;
const MAX_MARKERS = MAX_AIRSTRIKES + MAX_ACID_POOL + MAX_ROCKS + 1;

function markAttrRange(attr, itemCount, itemSize) {
  if (!attr || itemCount <= 0) return;
  if (typeof attr.clearUpdateRanges === 'function') {
    attr.clearUpdateRanges();
    attr.addUpdateRange(0, itemCount * itemSize);
  }
  attr.needsUpdate = true;
}

function disposeFallbackGeos(obj) {
  if (!obj) return;
  obj.traverse((child) => {
    if (child.geometry && typeof child.geometry.dispose === 'function') {
      child.geometry.dispose();
    }
  });
}

export class CityScene {
  constructor(container, world) {
    this.container = container;
    this.screenSize = new THREE.Vector2();
    this.screenPoint = new THREE.Vector3();
    this.world = world;
    this.mapDef = world?.mapDef || null;
    this.isCorridor = world?.mapId === 'corredor';
    this.mapWidth = this.mapDef?.worldWidth || WORLD_SIZE;
    this.mapDepth = this.mapDef?.worldDepth || WORLD_SIZE;
    this.mapHalfX = this.mapDef?.halfX || WORLD_HALF;
    this.mapHalfZ = this.mapDef?.halfZ || WORLD_HALF;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x111a28);
    this.scene.fog = new THREE.FogExp2(0x111a28, 0.0046);

    this.renderer = new THREE.WebGLRenderer({ antialias:false, powerPreference:'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.ink = new InkPass(this.renderer);
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // The light direction is fixed. Re-bake occlusion on scenery changes only.
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.30;
    container.appendChild(this.renderer.domElement);

    // Subtle procedural twilight PMREM environment map for PBR sheen without black metal holes
    this.envTex = createTwilightEnvMap(this.renderer);
    this.scene.environment = this.envTex;
    if ('environmentIntensity' in this.scene) {
      this.scene.environmentIntensity = 0.72;
    }

    // Camera state (tactical | free | fpv)
    this.cameraMode = 'tactical';
    this.camera = new THREE.PerspectiveCamera(
      31,
      (container.clientWidth || 1280) / (container.clientHeight || 720),
      0.8,
      280
    );
    this.scene.add(this.camera); // Required for attached FPV weapon viewmodel

    const camDef = this.mapDef?.camDefault || { x: 0, y: 0, z: 4.5, dist: 64, yaw: Math.PI * 0.14 };
    this.camTarget = new THREE.Vector3(camDef.x ?? 0, camDef.y ?? 0, camDef.z ?? 4.5);
    this.camYaw = camDef.yaw ?? (Math.PI * 0.14);
    this.camDist = camDef.dist ?? 64;
    this.camDistMin = 3.5;
    this.camDistMax = 120;
    this.freePitchDeg = 38;
    this.customTacticalPitchDeg = null;
    this.customCamHeight = false;
    this.fpvSoldierId = null;
    this.fpvYaw = -Math.PI / 2;
    this.fpvPitch = 0;
    this.fpvScoped = false;
    this.fpvAction = '';
    this.hiddenFpvSoldierId = null;
    this.currentFov = 31;

    // Shared textures
    this.glowOrange = createGlowSpriteTexture(255, 168, 66);
    this.glowWhite = createGlowSpriteTexture(255, 248, 224, 1.5);
    this.glowRed = createGlowSpriteTexture(255, 62, 48);
    this.glowGreen = createGlowSpriteTexture(80, 245, 130);
    this.glowAmber = createGlowSpriteTexture(255, 190, 58);
    this.glowSpark = createGlowSpriteTexture(175, 232, 255, 1.4);
    this.glowBlue = createGlowSpriteTexture(72, 162, 255);
    this.glowCyan = createGlowSpriteTexture(82, 228, 246);
    this.glowSodium = createGlowSpriteTexture(255, 198, 112);
    // Identifiers in the shared particle sheet.
    this.fireTex = 'flame';
    this.smokeTex = 'smoke';
    this.acidTex = createAcidTexture();
    this.scorchTex = createScorchDecalTexture();
    this.bloodTex = createBloodDecalTexture();
    this.flashBeamTex = createFlashlightBeamTexture();
    this.platformTex = createPlatformTexture();

    // Shared geometries & materials for high zombie/decal counts
    this.sharedDecalPlaneGeo = new THREE.PlaneGeometry(1, 1);
    this.sharedCraterMat = new THREE.MeshBasicMaterial({
      map: this.scorchTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.sharedBloodMat = new THREE.MeshBasicMaterial({
      map: this.bloodTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.sharedRingGeo = new THREE.RingGeometry(0.955, 1.0, 48);
    this.sharedScreamRingGeo = new THREE.RingGeometry(0.97, 1.0, 48);
    this.sharedAcidGeo = new THREE.SphereGeometry(0.1, 8, 8);
    this.sharedAcidMat = new THREE.MeshBasicMaterial({ color: 0xa8ff42 });
    this.sharedLaserGeo = new THREE.CylinderGeometry(0.018, 0.018, 1, 5);
    this.sharedLaserGeo.rotateZ(-Math.PI / 2); // Align along +X
    this.sharedLaserGeo.translate(0.5, 0, 0);
    this.sharedLaserRedMat = new THREE.MeshBasicMaterial({
      color: 0xff2f2f,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sharedLaserGreenMat = new THREE.MeshBasicMaterial({
      color: 0x3dff8c,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.sharedSelRingGeo = new THREE.RingGeometry(0.66, 0.86, 22);
    this.sharedFlashPlaneGeo = new THREE.PlaneGeometry(8.8, 3.8);
    this.sharedFlareStickGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.44, 6);
    this.sharedFlareStickMat = new THREE.MeshBasicMaterial({ color: 0xff3b2f });
    this.sharedFlarePoolGeo = new THREE.PlaneGeometry(14, 14);
    this.sharedCivRingGeo = new THREE.RingGeometry(0.55, 0.74, 18);
    this.sharedCivRingMat = new THREE.MeshBasicMaterial({ color: 0x59c8e8, side: THREE.DoubleSide, transparent: true, opacity: 0.88 });
    this.sharedFlashMatOn = new THREE.MeshBasicMaterial({
      map: this.flashBeamTex,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      // Suma luz sin tocar el alfa, que identifica la capa en el pase de contornos.
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      side: THREE.DoubleSide,
    });
    this.sharedFlashMatOff = new THREE.MeshBasicMaterial({
      map: this.flashBeamTex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      // Suma luz sin tocar el alfa, que identifica la capa en el pase de contornos.
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      side: THREE.DoubleSide,
    });
    this.sharedSelRingMat = new THREE.MeshBasicMaterial({ color: 0xf2b441, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
    this._activeSet = new Set();
    this._raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();
    this._groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._rayHit = new THREE.Vector3();
    this._domRect = null;
    this._tacNextUpdate = 0;
    this._lastTacSimTime = -1;
    this._lastTacTurrets = -1;
    this._prevPowerOnline = null;
    this._prevEmergencyBlink = null;

    // Dynamic mesh maps
    this.soldierMeshes = new Map();
    this.motion = new Motion();
    this.fx = new THREE.Group();
    this.scene.add(this.fx);
    this.horde = new Horde(this.fx);
    this.barricadeMeshes = new Map();
    this.turretMeshes = new Map();
    this.flareMeshes = new Map();
    this.mineMeshes = new Map();
    this.droneMeshes = new Map();
    this.medbayMeshes = new Map();
    this.barrelMeshes = new Map();
    this.grateMeshes = new Map();
    this.civMeshes = new Map();
    this.crateMeshes = new Map();
    this.craters = this.buildDecals(MAX_CRATERS, this.sharedCraterMat);
    this.blood = this.buildDecals(MAX_BLOOD_DECALS, this.sharedBloodMat);
    this.decalTransform = new THREE.Object3D();

    // Hot-swap slots for GLB upgrades
    this.vehicleEntries = [];
    this.trafficLightEntries = [];
    this.stopSignSlots = [];
    this.propaneSlots = [];
    this.firstAidSlots = [];
    this.acSlots = [];
    this.neonLights = [];
    this.aviationBeacons = [];
    this.platformBeacons = [];
    this.emergencyBars = [];
    this.lampLights = [];
    this.lampBulbs = [];
    this.lampPools = [];
    this.lampEntries = [];
    this.dynamicLamps = true;
    this.flashPool = [];
    this.explosionFlashPool = [];
    // Scene setup
    this.setupLighting();
    this.buildEnvironment();
    this.buildSniperPlatforms();
    this.buildStaticProps();
    buildDistrict(this);
    buildOmens(this);
    if(this.world.op)this.field=new Field(this);
    buildOutpost(this);
    if(!['metro','aeropuerto'].includes(world.mapId))detailBridge(this);
    this.buildRain();
    this.buildSupplyTruckMesh();
    buildHelicopter(this);
    this.heliMesh.traverse(o=>{o.castShadow=false;});
    this.truckMesh.traverse(o=>{o.castShadow=false;});
    buildViewmodel(this);
    this.buildTacOverlay();
    this.buildPreviewGroup();

    // Pooled zero-churn VFX systems
    this.buildTracerPool();
    this.buildExplosionPool();
    this.buildDebrisPool();
    this.buildAcidPool();
    this.buildScreamPool();
    this.buildMutantPools();
    this.tankMesh = buildTank(this);
    this.tankMesh.grp.visible = false;
    this.scene.add(this.tankMesh.grp);
    this.burst = new Burst(this);
    this.fx.add(...this.burst.batches);

    this.updateCameraTransform(0);

    // Non-blocking background GLB loading via ModelLibrary
    this.models = new ModelLibrary('./vendor/models/');
    this.modelsLoaded = false;
    this.models.loadAll()
      .then(() => {
        if(!this.disposed)this.onModelsLoaded();
      })
      .catch((err) => {
        console.warn('[CityScene] GLB background load warning:', err);
      });

    this._onResizeBound = () => this.onResize();
    window.addEventListener('resize', this._onResizeBound);
  }

  // Compile the variations used by the first firefight before they're seen.
  prewarmEffects() {
    if (this.effectsReady) return this.effectsReady;
    // Compiling a shader alone doesn't upload its canvas textures.
    this.renderer.initTexture(this.burst.map);
    this.renderer.initTexture(this.acidTex);
    this.renderer.initTexture(this.glowOrange);
    // Reserve the first wreck batch without adding anything to the simulation.
    // The Lambert shader with vertex colors + instancing is unique to this mesh.
    if (!this.wreckMesh) {
      syncTurretWrecks(this, [{ x:0, z:0, angle:0 }]);
      this.wreckMesh.count = 0;
      this.wreckMesh.visible = false;
      this.wreckMesh.userData.source = null;
      this.fx.add(this.wreckMesh);
    }
    // The muzzle is a child of a rotating turret. Only borrow its shared
    // geometry/material while compileAsync traverses the otherwise hidden FX.
    const jet = this.turretMeshes.values().next().value?.jet?.clone(false);
    if (jet) this.fx.add(jet);
    this.renderer.setRenderTarget(this.ink.target);
    try {
      this.effectsReady = this.renderer.compileAsync(this.fx,this.camera,this.scene);
      return this.effectsReady;
    } finally {
      jet?.removeFromParent();
      this.renderer.setRenderTarget(null);
    }
  }

  getCamBounds(mode = this.cameraMode) {
    const ext = Math.max(this.mapHalfX || WORLD_HALF, this.mapHalfZ || WORLD_HALF);
    if (mode === 'free') {
      return {
        minDist: 1.6,
        maxDist: Math.max(135, ext * 2.5),
        minPitch: -50,
        maxPitch: 89,
        minTargetY: 0.35,
        maxTargetY: 28,
        targetLim: Math.max(44, ext + 2),
      };
    }
    return {
      minDist: this.camDistMin,
      maxDist: Math.max(this.camDistMax, ext * 2.2),
      minPitch: -35,
      maxPitch: 89,
      minTargetY: 0.35,
      maxTargetY: 28,
      targetLim: Math.max(38, ext - 4),
    };
  }

  getZoomT() {
    const { minDist, maxDist } = this.getCamBounds();
    return THREE.MathUtils.clamp((this.camDist - minDist) / (maxDist - minDist), 0, 1);
  }

  onResize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this._domRect = this.renderer.domElement.getBoundingClientRect();
  }

  // ==================== CAMERA MODES & FPV ====================

  setCameraMode(mode, soldierId = null) {
    const next = mode === 'free' || mode === 'fpv' ? mode : 'tactical';
    if (this.cameraMode === 'fpv' && next !== 'fpv') {
      this._restoreHiddenFpvSoldier();
      this.fpvSoldierId = null;
      this.world.fpvAim = null;
      this.fpvScoped = false;
      this.fpvAction = '';
      this.fpvProps.visible = false;
      this.fpvViewGroup.visible = false;
      this.camera.near = 0.8;
      this.camera.far = 280;
    }

    this.cameraMode = next;
    if (next === 'tactical') {
      const bounds = this.getCamBounds('tactical');
      this.camDist = THREE.MathUtils.clamp(this.camDist, bounds.minDist, bounds.maxDist);
      this.customTacticalPitchDeg = null;
      this.customCamHeight = false;
      this.camTarget.y = 0;
      this.camera.near = this.camDist < 12 ? 0.2 : 0.6;
      this._setFov(31);
      this.fpvViewGroup.visible = false;
    } else if (next === 'free') {
      const bounds = this.getCamBounds('free');
      this.camDist = THREE.MathUtils.clamp(this.camDist, bounds.minDist, bounds.maxDist);
      this.freePitchDeg = THREE.MathUtils.clamp(this.freePitchDeg, bounds.minPitch, bounds.maxPitch);
      this.camera.near = this.camDist < 12 ? 0.2 : 0.6;
      this._setFov(44);
      this.fpvViewGroup.visible = false;
    } else if (next === 'fpv') {
      let target = null;
      if (soldierId) {
        target = this.world.soldiers.find((s) => s.id === soldierId && s.alive);
      }
      if (!target) {
        target = this.world.soldiers.find((s) => s.alive && s.selected && !s.downed)
          || this.world.soldiers.find((s) => s.alive && s.selected)
          || this.world.soldiers.find((s) => s.alive && !s.downed)
          || this.world.soldiers.find((s) => s.alive);
      }
      if (!target) {
        this.cameraMode = 'tactical';
        this._setFov(31);
        return null;
      }
      this.fpvSoldierId = target.id;
      this.world.fpvAim = null;
      this.fpvFall = { ready: false, down: false, start: -1, fromRoll: 0, fromPitch: 0, fromY: 0, roll: 0 };
      this.fpvYaw = Number.isFinite(target.angle) ? target.angle : -Math.PI / 2;
      this.camera.near = 0.08;
      this.camera.far = 280;
      this._syncFpvWeaponVariant(target.role,target.kit);
      updateFpvCamera(this, target, 0);
      return target.id;
    }
    return null;
  }

  setGroundLevelPreset() {
    this.setCameraMode('free');
    if (this.isCorridor) {
      this.camTarget.set(0, 1.85, 6.0);
      this.camYaw = 0.04;
      this.camDist = 14.0;
    } else {
      this.camTarget.set(0, 1.85, 11.5);
      this.camYaw = 0.08;
      this.camDist = 11.5;
    }
    this.customCamHeight = true;
    this.freePitchDeg = 3.2; // Places eye height around y ~ 2.49m down the main lit avenue!
    this._setFov(44);
    this.updateCameraTransform(0);
  }

  adjustFreeOrbit(dyaw, dpitch) {
    if (this.cameraMode === 'fpv') {
      this.adjustFpvLook(dyaw, dpitch);
      return;
    }
    const bounds = this.getCamBounds();
    this.camYaw += dyaw;
    if (this.cameraMode === 'free') {
      const deg = THREE.MathUtils.radToDeg(dpitch);
      this.freePitchDeg = THREE.MathUtils.clamp(this.freePitchDeg + deg, bounds.minPitch, bounds.maxPitch);
    } else if (this.cameraMode === 'tactical') {
      const base = this.customTacticalPitchDeg ?? (32 + this.getZoomT() * 26);
      this.customTacticalPitchDeg = THREE.MathUtils.clamp(
        base + THREE.MathUtils.radToDeg(dpitch),
        bounds.minPitch,
        bounds.maxPitch
      );
    }
  }

  adjustCameraHeight(deltaY) {
    if (this.cameraMode === 'fpv') return;
    const bounds = this.getCamBounds();
    if (!this.customCamHeight) {
      this.camTarget.y = this.cameraMode === 'tactical'
        ? (this.camDist < 18
          ? THREE.MathUtils.lerp(1.45, 0.8, THREE.MathUtils.clamp((this.camDist - 3.5) / 14.5, 0, 1))
          : 0.8)
        : Math.max(0.8, this.camTarget.y);
      this.customCamHeight = true;
    }
    this.camTarget.y = THREE.MathUtils.clamp(this.camTarget.y + deltaY, bounds.minTargetY, bounds.maxTargetY);
  }

  adjustFpvLook(dyaw, dpitch) {
    const aim = this.world.fpvAim;
    if (!aim || aim.id !== this.fpvSoldierId) return;
    this.fpvYaw = aim.yaw += dyaw;
    this.fpvPitch = aim.pitch = THREE.MathUtils.clamp(aim.pitch + dpitch, -1.5, 1.35);
  }

  getFpvAimVector() {
    const dirX = Math.cos(this.fpvYaw);
    const dirZ = Math.sin(this.fpvYaw);
    return { dirX, dirZ, pitch: this.fpvPitch };
  }

  _setFov(fov, nearOverride = null) {
    const desiredNear = nearOverride !== null
      ? nearOverride
      : (this.cameraMode === 'fpv' ? 0.08 : (this.camDist < 12 ? 0.2 : 0.6));
    const fovChanged = Math.abs(this.currentFov - fov) > 0.05;
    const nearChanged = Math.abs(this.camera.near - desiredNear) > 0.005;
    if (fovChanged || nearChanged) {
      this.currentFov = fov;
      this.camera.fov = fov;
      this.camera.near = desiredNear;
      this.camera.updateProjectionMatrix();
    }
  }

  _restoreHiddenFpvSoldier() {
    if (this.hiddenFpvSoldierId) {
      const prev = this.soldierMeshes.get(this.hiddenFpvSoldierId);
      if (prev) {
        prev.grp.visible = true;
        if (prev.visual && prev.visual.setFpvHidden) prev.visual.setFpvHidden(false);
      }
      this.hiddenFpvSoldierId = null;
    }
  }

  updateCameraTransform(shake) {
    if (this.cameraMode === 'fpv') {
      let s = this.world.soldiers.find((u) => u.id === this.fpvSoldierId && u.alive);
      if (!s) {
        s = this.world.soldiers.find((u) => u.alive && !u.downed) || this.world.soldiers.find((u) => u.alive);
        this.setCameraMode(s ? 'fpv' : 'tactical', s?.id);
        return;
      }
      updateFpvCamera(this, s, shake);
      return;
    }

    // Free & Tactical unified full-range orbit camera
    const bounds = this.getCamBounds();
    this.camDist = THREE.MathUtils.clamp(this.camDist, bounds.minDist, bounds.maxDist);
    const zoomT = this.getZoomT();

    const rawPitchDeg = this.cameraMode === 'free'
      ? this.freePitchDeg
      : (this.customTacticalPitchDeg !== null ? this.customTacticalPitchDeg : 32 + zoomT * 26);
    const pitchDeg = THREE.MathUtils.clamp(rawPitchDeg, bounds.minPitch, bounds.maxPitch);
    const pitch = THREE.MathUtils.degToRad(pitchDeg);

    // Smoothly frame soldier height when zooming close without manual vertical offset
    let pivotY = this.camTarget.y;
    if (!this.customCamHeight) {
      if (this.cameraMode === 'free') {
        pivotY = Math.max(1.2, this.camTarget.y);
      } else {
        const closeT = THREE.MathUtils.clamp((this.camDist - bounds.minDist) / 14.5, 0, 1);
        pivotY = THREE.MathUtils.lerp(1.45, 0.8, closeT);
      }
    } else {
      pivotY = THREE.MathUtils.clamp(this.camTarget.y, bounds.minTargetY, bounds.maxTargetY);
    }

    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);
    const distH = cosP * this.camDist;
    const h = sinP * this.camDist;
    const shakeScale = this.cameraMode === 'free' ? 0.7 : 0.85;
    const shakeDamp = THREE.MathUtils.clamp(this.camDist / 24, 0.25, 1);
    const sx = shake > 0 ? (Math.random() - 0.5) * shake * shakeScale * shakeDamp : 0;
    const sy = shake > 0 ? (Math.random() - 0.5) * shake * 0.35 * shakeDamp : 0;
    const sz = shake > 0 ? (Math.random() - 0.5) * shake * shakeScale * shakeDamp : 0;

    const minCamY = 0.55;
    const rawCamY = pivotY + h;
    const camX = this.camTarget.x + Math.sin(this.camYaw) * distH;
    const camZ = this.camTarget.z + Math.cos(this.camYaw) * distH;
    const camY = Math.max(minCamY, rawCamY);

    // Continuous look target: orbits pivotY normally, and tilts smoothly upward if camY touches ground
    const lookY = rawCamY < minCamY ? camY - sinP * this.camDist : pivotY;

    this.camera.position.set(camX + sx, camY + sy, camZ + sz);
    this.camera.lookAt(this.camTarget.x, lookY, this.camTarget.z);

    if (this.cameraMode === 'free') {
      this._setFov(44);
    } else {
      const closeFovBoost = THREE.MathUtils.lerp(12, 0, THREE.MathUtils.clamp((this.camDist - bounds.minDist) / 14, 0, 1));
      this._setFov(30 + zoomT * 4 + closeFovBoost);
    }
  }

  _syncFpvWeaponVariant(role,kit) {
    syncWeaponVariant(this,role,kit);
  }

  // ==================== LIGHTING ====================

  setupLighting() {
    this.hemi = new THREE.HemisphereLight(0x6c90c2, 0x2d322c, 0.95);
    this.scene.add(this.hemi);

    this.moonLight = new THREE.DirectionalLight(0xb6d6ff, 1.15);
    this.moonLight.position.set(-32, 52, 24);
    this.moonLight.castShadow = true;
    this.moonLight.shadow.mapSize.set(2048, 2048);
    this.moonLight.shadow.camera.near = 10;
    this.moonLight.shadow.camera.far = 160;
    const d = this.isCorridor ? 62 : 46;
    this.moonLight.shadow.camera.left = -d;
    this.moonLight.shadow.camera.right = d;
    this.moonLight.shadow.camera.top = d;
    this.moonLight.shadow.camera.bottom = -d;
    this.moonLight.shadow.bias = -0.0004;
    this.moonLight.shadow.normalBias = 0.02;
    this.scene.add(this.moonLight);

    // Subtle warm city horizon rim light for figure/silhouette separation
    this.rimLight = new THREE.DirectionalLight(0x7c5c42, 0.34);
    this.rimLight.position.set(30, 18, -28);
    this.scene.add(this.rimLight);

    // Emergency blackout alarm
    // Fixed light count keeps active flares and supply drops on the same shader.
    this.flareLight = new THREE.PointLight(0xff3e2c, 0, 30, 1.25);
    this.scene.add(this.flareLight);
    this.emergencyLight = new THREE.PointLight(0xff3828, 0, 58, 1.3);
    this.emergencyLight.position.set(0, 8, 8);
    this.scene.add(this.emergencyLight);

    // Muzzle flash dynamic light (1 shared light for brightest active muzzle flash)
    const muzzleLight = new THREE.PointLight(0xffcb6e, 0, 22, 1.65);
    muzzleLight.position.set(0, -10, 0);
    this.scene.add(muzzleLight);
    this.flashPool.push(muzzleLight);

    // Warm amber explosion flash light (1 shared light for strongest active blast)
    const blastLight = new THREE.PointLight(0xffab4a, 0, 34, 1.45);
    blastLight.position.set(0, -10, 0);
    this.scene.add(blastLight);
    this.explosionFlashPool.push(blastLight);

    // Burning vehicle glow (follows map's initial burning wreck)
    const burnVeh = (this.world.vehicles || []).find((v) => v.burning);
    this.burnLight = new THREE.PointLight(0xff7724, burnVeh ? 11 : 0, 24, 1.45);
    this.burnLight.position.set(burnVeh ? burnVeh.x : -20.5, 2.5, burnVeh ? burnVeh.z : -2.2);
    this.scene.add(this.burnLight);
  }

  // ==================== ENVIRONMENT & SNIPER PLATFORMS ====================

  buildEnvironment() {
    const mapW = this.mapWidth;
    const mapD = this.mapDepth;
    const gTex = this.isCorridor
      ? createCorridorGroundTextures(mapW, mapD, this.mapDef?.defenseLines || [], !this.world.op)
      : createGroundTextures(mapW, this.mapHalfX, this.world.vehicles, !this.world.op);
    paintDistrict(this,gTex);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(mapW, mapD),
      new THREE.MeshStandardMaterial({
        map: gTex.map,
        emissive: 0xffffff,
        emissiveMap: gTex.emissiveMap,
        roughnessMap: gTex.roughnessMap,
        roughness: 0.88,
        metalness: 0.14,
      })
    );
    ground.material.onBeforeCompile = shader => {
      shader.uniforms.aggregate = { value: gTex.aggregate };
      shader.fragmentShader = 'uniform sampler2D aggregate;\n' + shader.fragmentShader.replace(
        '#include <map_fragment>', `
          #include <map_fragment>
          diffuseColor.rgb *= 0.52 + texture2D(aggregate,vMapUv * 31.).r;
        `
      );
    };
    ground.onBeforeRender = () => { ground.material.emissiveIntensity = this.world.power.online ? .89 : .035; };
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Outer continuous apron
    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(280, 280),
      new THREE.MeshStandardMaterial({ color: 0x111720, roughness: 0.94 })
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.18;
    this.scene.add(apron);

    // Flooded canal flanking south bridge (aligned with canal.js per map)
    const canalMat = new THREE.MeshStandardMaterial({
      color: 0x10283d,
      roughness: 0.22,
      metalness: 0.58,
    });
    const cw = this.isCorridor ? 20 : 36;
    const cx = this.isCorridor ? 24.5 : 29;
    const railX = this.isCorridor ? 14.6 : 10.8;
    const canalW = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.22, 13), canalMat);
    canalW.position.set(-cx, 0.03, 34);
    this.scene.add(canalW);
    const canalE = canalW.clone();
    canalE.position.set(cx, 0.03, 34);
    this.scene.add(canalE);

    // Bridge concrete parapets & amber edge beacons
    const railMat = new THREE.MeshStandardMaterial({ color: 0x67727c, roughness: 0.85 });
    for (const side of [-railX, railX]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.35, 16), railMat);
      rail.position.set(side, 0.68, 34);
      rail.castShadow = true;
      rail.receiveShadow = true;
      this.scene.add(rail);
      for (const bz of [27.5, 34, 40.5]) {
        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xffb84a })
        );
        beacon.position.set(side, 1.56, bz);
        this.scene.add(beacon);
      }
    }

    // A single material per shell. The raised rooftop hides the top UV face.
    const facades = createFacadeTextures();
    const lipMat = new THREE.MeshStandardMaterial({ color: 0x39424b, roughness: 0.82 });
    const acFallbackGeo = new THREE.BoxGeometry(1.9, 1.0, 1.6);
    const acFallbackMat = new THREE.MeshStandardMaterial({ color: 0x525e68, roughness: 0.68, metalness: 0.25 });

    for (const b of this.world.buildings) {
      if(b.model)continue;
      const styleKey = b.id === 'b-se' ? 'commercial' : (facades[b.style] ? b.style : 'brick');
      const ft = facades[styleKey];
      const fMat = new THREE.MeshStandardMaterial({
        map: ft.map,
        emissiveMap: ft.emissiveMap,
        roughness: styleKey === 'office' ? 0.59 : 0.86,
        metalness: 0.08,
        emissive: new THREE.Color(0xfff0d7),
        emissiveIntensity: 0.81,
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), fMat);
      mesh.onBeforeRender = () => { fMat.emissiveIntensity = this.world.power.online ? .81 : .08; };
      mesh.position.set(b.cx, b.h / 2, b.cz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);

      // Rooftop parapet lip
      const lip = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.55, 0.58, b.d + 0.55), lipMat);
      lip.position.set(b.cx, b.h + 0.26, b.cz);
      this.scene.add(lip);

      // Rooftop AC slots (replaced by AC.glb when ready!)
      for (let i = 0; i < 3; i++) {
        const ax = b.cx + (i - 1) * (b.w * 0.26);
        const az = b.cz + (i % 2 === 0 ? -2.2 : 2.5);
        const slot = new THREE.Group();
        slot.position.set(ax, b.h + 0.52, az);
        const fallback = new THREE.Mesh(acFallbackGeo, acFallbackMat);
        fallback.position.y = 0.5;
        fallback.castShadow = true;
        slot.add(fallback);
        this.scene.add(slot);
        this.acSlots.push({ slot, fallback, rot: (i * 0.5) * Math.PI });
      }

      // Tall tower antenna & aviation strobe
      if (b.h >= 19) {
        const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 6.2, 6), lipMat);
        ant.position.set(b.cx + b.w * 0.28, b.h + 3.4, b.cz - b.d * 0.22);
        this.scene.add(ant);
        const bcn = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 6, 6),
          new THREE.MeshBasicMaterial({ color: 0xff3b2f })
        );
        bcn.position.set(ant.position.x, b.h + 6.6, ant.position.z);
        this.scene.add(bcn);
        this.aviationBeacons.push(bcn);
      }

      // Crisp Neon Sign + sidewalk light wash (faces inward on corridor canyon)
      if (b.sign) {
        const signTex = createNeonSignTexture(b.sign, b.signColor);
        const signMat = new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false });
        const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1.53), signMat);
        const backMat = new THREE.MeshStandardMaterial({ color: 0x1a2026, roughness: 0.7, metalness: 0.5 });
        const nColor = new THREE.Color(b.signColor);
        const washMat = new THREE.MeshBasicMaterial({
          map: this.glowWhite,
          color: nColor,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const wash = new THREE.Mesh(new THREE.PlaneGeometry(12.2, 5.2), washMat);
        const back = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.64, 0.24), backMat);

        if (this.isCorridor) {
          const dirX = b.cx < 0 ? 1 : -1;
          const faceX = b.cx + dirX * (b.w / 2 + 0.34);
          const rotY = dirX > 0 ? Math.PI / 2 : -Math.PI / 2;
          signMesh.position.set(faceX, 5.2, b.cz);
          signMesh.rotation.y = rotY;
          back.position.set(faceX - dirX * 0.16, 5.2, b.cz);
          back.rotation.y = rotY;
          wash.position.set(faceX + dirX * 0.08, 5.2, b.cz);
          wash.rotation.y = rotY;
        } else {
          const dir = b.cz < 0 ? 1 : -1;
          const faceZ = b.cz + dir * (b.d / 2 + 0.34);
          const signX = b.cx + (b.cx < 0 ? 3.5 : -3.5);
          signMesh.position.set(signX, 4.1, faceZ);
          if (b.cz > 0) signMesh.rotation.y = Math.PI;
          back.position.set(signX, 4.1, faceZ - dir * 0.16);
          wash.position.set(signX, 4.1, faceZ + dir * 0.08);
          if (b.cz > 0) wash.rotation.y = Math.PI;
        }
        this.scene.add(signMesh);
        this.scene.add(back);
        this.scene.add(wash);
        this.neonLights.push({ mat: signMat, washMat, baseColor: nColor, baseOpacity: 0.24 });
      }
    }
  }

  buildSniperPlatforms() {
    this.sniperPlatformMeshes = new Map();
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b444d, metalness: 0.72, roughness: 0.42 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xc99c32, metalness: 0.35, roughness: 0.55 });
    const deckMat = new THREE.MeshStandardMaterial({
      map: this.platformTex,
      roughness: 0.68,
      metalness: 0.32,
    });

    const posts = (this.world.sniperPosts && this.world.sniperPosts.length > 0)
      ? this.world.sniperPosts
      : SNIPER_PLATFORMS;
    for (const rawP of posts) {
      const p = {
        id: rawP.id,
        x: rawP.x,
        z: rawP.z,
        y: rawP.y ?? 4.5,
        size: rawP.size ?? 3.2,
        ladderSide: rawP.ladderSide || (rawP.x < 0 ? 'west' : 'east'),
        faceDir: rawP.faceDir ?? (rawP.z < 0 ? 1 : -1),
      };
      const grp = new THREE.Group();
      grp.position.set(p.x, 0, p.z);
      const hs = p.size * 0.5;

      // Deck slab with top surface EXACTLY at y = p.y (4.5m)
      const deckH = 0.28;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(p.size, deckH, p.size), deckMat);
      deck.position.y = p.y - deckH * 0.5;
      deck.castShadow = true;
      deck.receiveShadow = true;
      grp.add(deck);

      // 4 heavy steel legs
      const legGeo = new THREE.BoxGeometry(0.24, p.y, 0.24);
      const corners = [[-hs + 0.16, -hs + 0.16], [hs - 0.16, -hs + 0.16], [-hs + 0.16, hs - 0.16], [hs - 0.16, hs - 0.16]];
      for (const [cx, cz] of corners) {
        const leg = new THREE.Mesh(legGeo, steelMat);
        leg.position.set(cx, p.y * 0.5, cz);
        leg.castShadow = true;
        grp.add(leg);
        // Corner guardrail post
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.05, 0.11), steelMat);
        post.position.set(cx, p.y + 0.525, cz);
        grp.add(post);
      }

      // Cross-braces for industrial scaffolding look
      const braceLen = Math.hypot(p.size - 0.3, p.y * 0.88);
      const braceGeo = new THREE.BoxGeometry(0.08, 0.08, braceLen);
      const braceAngle = Math.atan2(p.y * 0.88, p.size - 0.3);
      for (const side of [-hs + 0.16, hs - 0.16]) {
        const b1 = new THREE.Mesh(braceGeo, steelMat);
        b1.position.set(side, p.y * 0.46, 0);
        b1.rotation.x = braceAngle;
        grp.add(b1);
        const b2 = new THREE.Mesh(braceGeo, steelMat);
        b2.position.set(side, p.y * 0.46, 0);
        b2.rotation.x = -braceAngle;
        grp.add(b2);
      }

      // Mid crossbar & safety rails
      const railBarX = new THREE.BoxGeometry(p.size, 0.08, 0.08);
      const railBarZ = new THREE.BoxGeometry(0.08, 0.08, p.size);
      for (const ry of [p.y + 0.52, p.y + 1.02]) {
        const mat = ry > p.y + 0.8 ? railMat : steelMat;
        const rn = new THREE.Mesh(railBarX, mat); rn.position.set(0, ry, -hs + 0.1); grp.add(rn);
        const rs = new THREE.Mesh(railBarX, mat); rs.position.set(0, ry, hs - 0.1); grp.add(rs);
        const rw = new THREE.Mesh(railBarZ, mat); rw.position.set(-hs + 0.1, ry, 0); grp.add(rw);
        const re = new THREE.Mesh(railBarZ, mat); re.position.set(hs - 0.1, ry, 0); grp.add(re);
      }

      // Sandbag low cover wall facing the avenue center
      const { bags:cover, wire } = buildBarricade({ x:p.x, z:p.z, length:p.size*.78, angle:0 });
      cover.scale.set(1,.78,.62);
      wire.geometry.dispose();
      cover.position.set(0, p.y + 0.36, p.faceDir > 0 ? hs - 0.34 : -hs + 0.34);
      cover.castShadow = true;
      grp.add(cover);

      // Vertical steel access ladder on outer side
      const lx = p.ladderSide === 'west' ? -hs - 0.18 : hs + 0.18;
      for (const rz of [-0.3, 0.3]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, p.y + 0.8, 0.07), steelMat);
        rail.position.set(lx, (p.y + 0.8) * 0.5, rz);
        grp.add(rail);
      }
      for (let ry = 0.38; ry < p.y; ry += 0.42) {
        const rung = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.62), railMat);
        rung.position.set(lx, ry, 0);
        grp.add(rung);
      }

      // Subtle tactical corner beacon (zero extra PointLight overhead)
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x4bff9c })
      );
      beacon.position.set(p.faceDir > 0 ? hs - 0.12 : -hs + 0.12, p.y + 1.15, p.faceDir > 0 ? hs - 0.12 : -hs + 0.12);
      grp.add(beacon);
      this.platformBeacons.push(beacon);
      packSteel(grp,steelMat,railMat);

      const postId = p.id === 'plat-nw' ? 'post-nw' : (p.id === 'plat-se' ? 'post-se' : p.id);
      this.sniperPlatformMeshes.set(postId, {
        id: postId,
        grp,
        baseX: p.x,
        baseZ: p.z,
        beacon,
        baseColor: 0x4bff9c,
        collapseAnim: 0,
      });

      this.scene.add(grp);
    }
  }

  // ==================== STATIC PROPS & VEHICLES ====================

  buildStaticProps() {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x303840, metalness: 0.65, roughness: 0.38 });

    // Streetlights share one set of poles, brackets and shades in district.js.
    // These are the animated bulbs and the light pools used by the power grid.
    // Articulated destructible streetlamps (shared pole+arm+shade MeshKit geometry)
    const lampKit = new MeshKit();
    lampKit.cylinder(0x17202e, 0, 0.115, 0, 0.286, 0.23, null, 8);
    lampKit.cylinder(0x344962, 0, 2.77, 0, 0.123, 5.54, null, 8, 0.74);
    lampKit.box(0x28384d, 0.68, 5.62, 0, 1.44, 0.12, 0.14, [0, 0, 0.14]);
    lampKit.box(0x17202e, 1.35, 5.95, 0, 0.68, 0.12, 0.42);
    lampKit.box(0x4e6478, 1.35, 6.02, 0, 0.56, 0.06, 0.34);
    this._lampGeo = lampKit.geometry();
    this._lampMat = new THREE.MeshLambertMaterial({ vertexColors: true });

    const mapLamps = this.mapDef?.streetLamps || STREET_LAMPS;
    for (let li = 0; li < mapLamps.length; li++) {
      const lp = mapLamps[li];
      const dir = -Math.sign(lp.x || 1);
      const lampRoot = new THREE.Group();
      lampRoot.position.set(lp.x, 0, lp.z);
      const lampPivot = new THREE.Group();
      lampRoot.add(lampPivot);

      const poleWrap = new THREE.Group();
      poleWrap.rotation.y = dir > 0 ? 0 : Math.PI;
      const poleMesh = new THREE.Mesh(this._lampGeo, this._lampMat);
      poleWrap.add(poleMesh);
      lampPivot.add(poleWrap);

      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 10, 6),
        new THREE.MeshBasicMaterial({ color: 0xffc872, toneMapped: false })
      );
      bulb.scale.y = 0.58;
      bulb.position.set(dir * 1.35, 5.84, 0);
      lampPivot.add(bulb);
      this.scene.add(lampRoot);
      this.lampBulbs.push(bulb);

      let light = null;
      const isLitPair = this.isCorridor
        ? ((lp.x < 0 && lp.z === -18.0) || (lp.x > 0 && lp.z === 4.0))
        : ((lp.x < 0 && lp.z === -9.5) || (lp.x > 0 && lp.z === 9.5));
      if (isLitPair) {
        light = new THREE.PointLight(0xffaa4b, 22, 30, 1.25);
        light.position.set(lp.x + dir * 1.35, 5.53, lp.z);
        this.scene.add(light);
      }
      this.lampLights.push(light);
      const pool = new THREE.Mesh(
        new THREE.PlaneGeometry(13, 13),
        new THREE.MeshBasicMaterial({
          map: this.glowSodium, transparent: true, opacity: 0.22, depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(lp.x + dir * 2.5, 0.04, lp.z);
      this.scene.add(pool);
      this.lampPools.push(pool);
      this.lampEntries.push({
        id: 'lamp-' + li,
        root: lampRoot,
        pivot: lampPivot,
        poleWrap,
        dir,
        bulb,
        light,
        pool,
        baseX: lp.x,
        baseZ: lp.z,
        wasFallen: false,
      });
    }

    // Real Animated Traffic Lights at intersection corners
    const mapTrafficLights = this.mapDef?.trafficLights || TRAFFIC_LIGHT_CORNERS;
    for (const tl of mapTrafficLights) {
      const grp = new THREE.Group();
      grp.position.set(tl.x, 0, tl.z);
      grp.rotation.y = tl.rot;

      const fallback = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.2, 6), poleMat);
      post.position.y = 2.6;
      fallback.add(post);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.15, 0.34), new THREE.MeshStandardMaterial({ color: 0x1a1e22, roughness: 0.6 }));
      box.position.set(0, 4.9, 0.22);
      fallback.add(box);
      grp.add(fallback);

      const redMat = new THREE.MeshBasicMaterial({ color: 0x4a1010 });
      const amberMat = new THREE.MeshBasicMaterial({ color: 0x4a330a });
      const greenMat = new THREE.MeshBasicMaterial({ color: 0x0d4a22 });
      const bulbGeo = new THREE.SphereGeometry(0.11, 8, 8);
      const redBulb = new THREE.Mesh(bulbGeo, redMat); redBulb.position.set(0, 5.24, 0.36); grp.add(redBulb);
      const amberBulb = new THREE.Mesh(bulbGeo, amberMat); amberBulb.position.set(0, 4.9, 0.36); grp.add(amberBulb);
      const greenBulb = new THREE.Mesh(bulbGeo, greenMat); greenBulb.position.set(0, 4.56, 0.36); grp.add(greenBulb);

      // Crisp additive halo sprite instead of extra PointLight per traffic signal
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowRed,
          transparent: true,
          opacity: 0.62,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.position.set(0, 5.24, 0.44);
      halo.scale.set(0.62, 0.62, 1);
      grp.add(halo);

      this.scene.add(grp);
      this.trafficLightEntries.push({
        grp, fallback, redMat, amberMat, greenMat, halo, phase: tl.phase, rot: tl.rot,
        bulbs: [redBulb, amberBulb, greenBulb],
      });
    }

    // STOP sign slots (Sign_Stop.glb) — crossroads only
    if (!this.isCorridor && !this.mapDef.theme) {
      for (const sp of STOP_SIGN_SPOTS) {
        const slot = new THREE.Group();
        slot.position.set(sp.x, 0, sp.z);
        slot.rotation.y = sp.rot;
        const fallback = new THREE.Group();
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.3, 6), poleMat);
        post.position.y = 1.15;
        fallback.add(post);
        const oct = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 8), new THREE.MeshStandardMaterial({ color: 0xc92c24, roughness: 0.45 }));
        oct.rotation.z = Math.PI / 2;
        oct.position.y = 2.25;
        fallback.add(oct);
        slot.add(fallback);
        this.scene.add(slot);
        this.stopSignSlots.push({ slot, fallback });
      }
    }

    // Propane tanks (PropaneTank.glb) — crossroads only
    const propFallbackGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.9, 8);
    const propFallbackMat = new THREE.MeshStandardMaterial({ color: 0xbec8d0, roughness: 0.4, metalness: 0.45 });
    if (!this.isCorridor && !this.mapDef.theme) {
      for (const pr of PROPANE_SPOTS) {
        const slot = new THREE.Group();
        slot.position.set(pr.x, 0, pr.z);
        slot.rotation.y = pr.rot;
        const fallback = new THREE.Mesh(propFallbackGeo, propFallbackMat);
        fallback.position.y = 0.45;
        fallback.castShadow = true;
        slot.add(fallback);
        this.scene.add(slot);
        this.propaneSlots.push({ slot, fallback });
      }
    }

    // FOB / Command tent & medZone
    const fob = this.mapDef?.fobDepot || KEY_LOCATIONS.fobDepot;
    const medZone = this.mapDef?.medZone || KEY_LOCATIONS.medZone;
    const tent = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 2.7, 4.4),
      new THREE.MeshStandardMaterial({ color: 0x3e4d37, roughness: 0.88 })
    );
    tent.position.set(fob.x + 1.1, 1.35, fob.z + 1.2);
    tent.castShadow = true;
    tent.receiveShadow = true;
    this.scene.add(tent);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 9.5, 6), poleMat);
    mast.position.set(fob.x + 3.2, 4.75, fob.z + 2.8);
    this.scene.add(mast);
    const fobBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: 0x52ff9a }));
    fobBeacon.position.set(fob.x + 3.2, 9.6, fob.z + 2.8);
    this.scene.add(fobBeacon);
    const fobPool = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 11),
      new THREE.MeshBasicMaterial({ map: this.glowGreen, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    fobPool.rotation.x = -Math.PI / 2;
    fobPool.position.set(fob.x, 0.045, fob.z);
    this.scene.add(fobPool);

    // Medical cross + FirstAidKit.glb slots at FOB medZone
    const crossMat = new THREE.MeshBasicMaterial({ color: 0xe84a3c });
    const c1 = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.5), crossMat);
    c1.rotation.x = -Math.PI / 2;
    c1.position.set(medZone.x, 0.035, medZone.z);
    this.scene.add(c1);
    const c2 = c1.clone();
    c2.rotation.z = Math.PI / 2;
    this.scene.add(c2);

    for (const [ox, oz] of [[0.7, -0.8], [-0.8, 0.7]]) {
      const slot = new THREE.Group();
      slot.position.set(medZone.x + ox, 0, medZone.z + oz);
      slot.rotation.y = ox > 0 ? 0.4 : -0.8;
      const fallback = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.28, 0.4),
        new THREE.MeshStandardMaterial({ color: 0xebebeb, roughness: 0.45 })
      );
      fallback.position.y = 0.14;
      slot.add(fallback);
      this.scene.add(slot);
      this.firstAidSlots.push({ slot, fallback });
    }

    // Power generator substation
    const gen = this.mapDef?.generator || KEY_LOCATIONS.generator;
    const genBase = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 1.9, 3.0),
      new THREE.MeshStandardMaterial({ color: 0x3f4e58, metalness: 0.5, roughness: 0.5 })
    );
    genBase.position.set(gen.x, 0.95, gen.z);
    genBase.castShadow = true;
    this.scene.add(genBase);
    this.genCoilMat = new THREE.MeshBasicMaterial({ color: 0x45e8ff });
    for (let i = -1; i <= 1; i++) {
      const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.95, 10), this.genCoilMat);
      coil.position.set(gen.x + i * 1.0, 2.25, gen.z);
      this.scene.add(coil);
    }
    this.genPoolMat = new THREE.MeshBasicMaterial({
      map: this.glowCyan,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const genPool = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), this.genPoolMat);
    genPool.rotation.x = -Math.PI / 2;
    genPool.position.set(gen.x, 0.05, gen.z);
    this.scene.add(genPool);

    // Metro grates (weldable)
    for (const g of this.world.grates) {
      const grp = new THREE.Group();
      grp.position.set(g.x, 0, g.z);
      const pit = new THREE.Mesh(
        new THREE.BoxGeometry(3.6, 0.2, 2.6),
        new THREE.MeshStandardMaterial({ color: 0x090b0f, roughness: 0.92 })
      );
      pit.position.y = 0.05;
      grp.add(pit);

      // The packed frame and the moving grille are installed in buildDistrict().
      const bars = new THREE.Group();
      grp.add(bars);

      if (!this.metroSignTex) this.metroSignTex = createMetroSignTexture();
      const metroFaceMat = new THREE.MeshBasicMaterial({ map: this.metroSignTex });
      const metroSideMat = new THREE.MeshStandardMaterial({ color: 0x22282e, roughness: 0.6, metalness: 0.5 });
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.95, 0.14),
        [metroSideMat, metroSideMat, metroSideMat, metroSideMat, metroFaceMat, metroFaceMat]
      );
      sign.position.set(0, 2.8, -1.35);
      grp.add(sign);
      const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), poleMat);
      signPole.position.set(0, 1.3, -1.35);
      grp.add(signPole);

      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(5.6, 4.6),
        new THREE.MeshBasicMaterial({
          map: this.glowGreen,
          transparent: true,
          opacity: 0.25,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(0, 0.39, 0);
      grp.add(glow);

      this.scene.add(grp);
      this.grateMeshes.set(g.id, { grp, bars, glow });
    }

    // Abandoned vehicles (police, taxi, suv, van, sedan, ambulance, firetruck, truck, delivery)
    for (const v of this.world.vehicles) {
      const entry = this.createVehicleEntry(v);
      entry.grp.position.set(v.x, 0, v.z);
      entry.grp.rotation.y = v.rot;
      this.scene.add(entry.grp);
      this.vehicleEntries.push(entry);
    }

    // Explosive red barrels (ribbed hazard-striped steel drums, slightly spaced)
    for (const br of this.world.barrels) {
      const grp = makeBarrels(br);
      this.scene.add(grp);
      this.barrelMeshes.set(br.id, grp);
    }
  }

  createVehicleEntry(v) {
    const grp = new THREE.Group();
    const modelWrap = new THREE.Group();
    grp.add(modelWrap);

    if (v.type === 'bus') {
      const busMesh = createBusMesh(v);
      modelWrap.add(busMesh);
      return {
        v,
        grp,
        modelWrap,
        fallback: busMesh,
        upgraded: true,
        emergencyRig: null,
        lastDamageState: null,
        material: null,
        trimMaterial: null,
        disposeBus: () => busMesh.userData?.dispose?.(),
      };
    }

    const fallback = this._buildVehicleFallback(v);
    modelWrap.add(fallback);

    let emergencyRig = null;
    if (v.type === 'police' || v.type === 'ambulance' || v.type === 'firetruck') {
      const barY = v.type === 'police' ? 1.88 : (v.type === 'ambulance' ? 2.45 : 2.65);
      const barZ = v.type === 'police' ? -0.15 : (v.type === 'ambulance' ? -1.1 : -1.55);
      const colA = v.type === 'firetruck' ? 0xff2b20 : 0xff2f26;
      const colB = v.type === 'police' ? 0x2f88ff : (v.type === 'ambulance' ? 0xeef6ff : 0xffab24);
      const barA = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.2, 0.26), new THREE.MeshBasicMaterial({ color: colA }));
      barA.position.set(-0.34, barY, barZ);
      grp.add(barA);
      const barB = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.2, 0.26), new THREE.MeshBasicMaterial({ color: colB }));
      barB.position.set(0.34, barY, barZ);
      grp.add(barB);
      // Emergency vehicles use additive asphalt light pools to keep the PointLight budget lean
      const pPool = new THREE.Mesh(
        new THREE.PlaneGeometry(12, 12),
        new THREE.MeshBasicMaterial({
          map: v.type === 'police' ? this.glowBlue : this.glowRed,
          transparent: true,
          opacity: 0.26,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      pPool.rotation.x = -Math.PI / 2;
      pPool.position.set(0, 0.055, barZ);
      grp.add(pPool);
      emergencyRig = {
        type: v.type,
        barA, barB, pPool,
        colA, colB,
        phase: Math.random() * Math.PI * 2,
        lastAOn: null,
      };
      this.emergencyBars.push(emergencyRig);
    }

    return { v, grp, modelWrap, fallback, emergencyRig, upgraded: false };
  }

  _buildVehicleFallback(v) {
    const grp = new THREE.Group();
    const w = v.w || 2.2;
    const d = v.d || 4.5;
    const bodyColors = {
      police: 0x202731,
      taxi: 0xc99c22,
      suv: 0x45312a,
      van: 0x677278,
      sedan: 0x4b5b69,
      ambulance: 0xdce2e8,
      firetruck: 0xb82924,
      truck: 0x4f5c45,
      delivery: 0xc4ccd2,
    };
    const col = bodyColors[v.type] || 0x48545e;
    const tall = v.type === 'van' || v.type === 'ambulance' || v.type === 'firetruck' || v.type === 'delivery';
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, tall ? 1.15 : 0.92, d),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.46, metalness: 0.42 })
    );
    body.position.y = tall ? 0.78 : 0.65;
    body.castShadow = true;
    body.receiveShadow = true;
    grp.add(body);

    const cabH = tall ? 1.15 : 0.72;
    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.88, cabH, d * (tall ? 0.78 : 0.52)),
      new THREE.MeshStandardMaterial({
        color: v.type === 'police' ? 0xd2d8de : (v.type === 'ambulance' ? 0xc6352f : (v.type === 'firetruck' ? 0x99201c : 0x1c2329)),
        roughness: 0.35,
        metalness: 0.48,
      })
    );
    cab.position.set(0, tall ? 1.78 : 1.38, tall ? 0.1 : -0.15);
    cab.castShadow = true;
    grp.add(cab);

    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x14171a, roughness: 0.9 });
    const wGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 10);
    for (const sx of [-w * 0.48, w * 0.48]) {
      for (const sz of [-d * 0.33, d * 0.33]) {
        const wh = new THREE.Mesh(wGeo, wheelMat);
        wh.rotation.z = Math.PI / 2;
        wh.position.set(sx, 0.38, sz);
        grp.add(wh);
      }
    }
    return grp;
  }

  buildSupplyTruckMesh() {
    const grp = new THREE.Group();
    this.truckModelWrap = new THREE.Group();
    grp.add(this.truckModelWrap);

    this.truckFallback = this._buildVehicleFallback({ type: 'truck', w: 2.6, d: 6.4 });
    this.truckModelWrap.add(this.truckFallback);

    // Soft twin headlight beams facing -Z (north)
    for (const sx of [-0.85, 0.85]) {
      const beam = new THREE.Mesh(
        new THREE.PlaneGeometry(10.5, 4.2),
        new THREE.MeshBasicMaterial({
          map: this.flashBeamTex,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        })
      );
      beam.rotation.x = -Math.PI / 2;
      beam.rotation.z = Math.PI / 2;
      beam.position.set(sx, 0.16, -8.2);
      grp.add(beam);
    }
    this.truckTurret = buildGunTruckTurret(this);
    this.truckTurret.pivot.position.set(0, 2.38, -0.35);
    grp.add(this.truckTurret.pivot);
    grp.visible = false;
    this.scene.add(grp);
    this.truckMesh = grp;
  }


  // ==================== MODEL LIBRARY HOT-SWAP ====================

  onModelsLoaded() {
    if (!this.models || !this.models.ready) return;
    this.modelsLoaded = true;

    // 1. Upgrade vehicles
    for (const entry of this.vehicleEntries) {
      if (entry.upgraded) continue;
      const vis = this.models.createVehicleVisual(entry.v.type);
      if (vis && vis.root && vis.isGLB) {
        entry.modelWrap.remove(entry.fallback);
        disposeFallbackGeos(entry.fallback);
        entry.modelWrap.add(vis.root);
        entry.upgraded = true;
        if (entry.emergencyRig && vis.size && vis.size.y > 0.5) {
          entry.emergencyRig.barA.position.y = vis.size.y + 0.08;
          entry.emergencyRig.barB.position.y = vis.size.y + 0.08;
        }
      }
    }

    // 2. Upgrade supply truck
    const truckVis = this.models.createVehicleVisual('truck');
    if (truckVis && truckVis.root && truckVis.isGLB) {
      this.truckModelWrap.remove(this.truckFallback);
      disposeFallbackGeos(this.truckFallback);
      this.truckModelWrap.add(truckVis.root);
    }


    // 4. Upgrade traffic lights (remove only fallback pole, keep live animated R/A/G bulbs!)
    for (const tl of this.trafficLightEntries) {
      const vis = this.models.createPropVisual('trafficlight');
      if (vis && vis.root && vis.isGLB) {
        vis.root.rotation.y = -Math.PI / 2;
        tl.grp.remove(tl.fallback);
        disposeFallbackGeos(tl.fallback);
        tl.grp.add(vis.root);
        if (vis.size && vis.size.y > 2) {
          const top = vis.size.y;
          tl.bulbs[0].position.y = top - 0.35;
          tl.bulbs[1].position.y = top - 0.68;
          tl.bulbs[2].position.y = top - 1.01;
          if (tl.halo) tl.halo.position.y = top - 0.68;
        }
      }
    }

    // 5. Upgrade STOP signs, Propane tanks, FirstAid kits, Rooftop AC units
    for (const item of this.stopSignSlots) {
      const vis = this.models.createPropVisual('stop');
      if (vis && vis.root && vis.isGLB) {
        item.slot.remove(item.fallback);
        disposeFallbackGeos(item.fallback);
        item.slot.add(vis.root);
      }
    }
    for (const item of this.propaneSlots) {
      const vis = this.models.createPropVisual('propane');
      if (vis && vis.root && vis.isGLB) {
        item.slot.remove(item.fallback);
        disposeFallbackGeos(item.fallback);
        item.slot.add(vis.root);
      }
    }
    for (const item of this.firstAidSlots) {
      const vis = this.models.createPropVisual('firstaid');
      if (vis && vis.root && vis.isGLB) {
        item.slot.remove(item.fallback);
        disposeFallbackGeos(item.fallback);
        item.slot.add(vis.root);
      }
    }
    for (const item of this.acSlots) {
      const vis = this.models.createPropVisual('ac');
      if (vis && vis.root && vis.isGLB) {
        vis.root.rotation.y = item.rot;
        item.slot.remove(item.fallback);
        disposeFallbackGeos(item.fallback);
        item.slot.add(vis.root);
      }
    }



    dressVehicles(this);
    instanceFixtures(this);
    this.truckMesh.traverse(o=>{o.castShadow=false;});
    this.renderer.shadowMap.needsUpdate = true;
    for (const [id, m] of Array.from(this.civMeshes.entries())) {
      const c = this.world.civilians.find((u) => u.id === id);
      this.scene.remove(m.grp);
      if (m.visual && m.visual.dispose) m.visual.dispose();
      this.civMeshes.delete(id);
      if (c && c.alive && !c.saved) {
        this.civMeshes.set(id, this.createCivilianMesh(c));
      }
    }
  }

  // ==================== RAIN & OVERLAYS ====================

  buildRain() {
    // Very subtle rain (~380 fine streaks, opacity 0.11) so combat is crystal clear!
    const count = 380;
    const positions = new Float32Array(count * 6);
    this.rainSeeds = [];
    for (let i = 0; i < count; i++) {
      this.rainSeeds.push({
        x: (Math.random() - 0.5) * this.mapWidth,
        y: Math.random() * 26,
        z: (Math.random() - 0.5) * this.mapDepth,
        spd: 17 + Math.random() * 8,
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0x9bb8da,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(geo, mat);
    this.scene.add(this.rainLines);
  }

  buildTacOverlay() {
    this.tacCanvas = document.createElement('canvas');
    this.tacCanvas.width = 256;
    this.tacCanvas.height = this.isCorridor ? 384 : 256;
    this.tacCtx = this.tacCanvas.getContext('2d');
    this.tacTex = new THREE.CanvasTexture(this.tacCanvas);
    this.tacPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(this.mapWidth, this.mapDepth),
      new THREE.MeshBasicMaterial({ map: this.tacTex, transparent: true, opacity: 0.72, depthWrite: false })
    );
    this.tacPlane.rotation.x = -Math.PI / 2;
    this.tacPlane.position.y = 0.14;
    this.tacPlane.visible = false;
    this.scene.add(this.tacPlane);
  }

  buildPreviewGroup() {
    this.previewGroup = new THREE.Group();
    this.scene.add(this.previewGroup);

    this.previewLine = new THREE.Mesh(
      new THREE.BoxGeometry(1, 0.7, 0.7),
      new THREE.MeshBasicMaterial({ color: 0xf2b441, transparent: true, opacity: 0.58 })
    );
    this.previewLine.visible = false;
    this.previewGroup.add(this.previewLine);

    this.previewRing = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 1.0, 32),
      new THREE.MeshBasicMaterial({ color: 0xff5a45, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
    );
    this.previewRing.rotation.x = -Math.PI / 2;
    this.previewRing.position.y = 0.18;
    this.previewRing.visible = false;
    this.previewGroup.add(this.previewRing);
  }

  updatePreview(preview) {
    this.previewLine.visible = false;
    this.previewRing.visible = false;
    if (!preview) return;
    if (preview.type === 'barricade') {
      const dx = preview.x2 - preview.x1;
      const dz = preview.z2 - preview.z1;
      const len = Math.max(0.8, Math.hypot(dx, dz));
      this.previewLine.visible = true;
      this.previewLine.scale.set(len, preview.height || 1, 1);
      this.previewLine.position.set((preview.x1 + preview.x2) * 0.5, 0.45, (preview.z1 + preview.z2) * 0.5);
      this.previewLine.rotation.y = -Math.atan2(dz, dx);
      this.previewLine.material.color.setHex(preview.color || 0xf2b441);
    } else if (preview.type === 'ring') {
      this.previewRing.visible = true;
      this.previewRing.position.set(preview.x, 0.22, preview.z);
      const r = preview.radius || 3.5;
      this.previewRing.scale.set(r, r, 1);
      this.previewRing.material.color.setHex(preview.color || 0xf2b441);
    }
  }

  // ==================== POOLED ZERO-CHURN VFX ====================

  buildTracerPool() {
    // Sistema balístico 3D instanciado: proyectiles físicos viajando uno detrás de otro,
    // estela cónica translúcida, casquillos de latón, anillos Mach y estelas de francotirador.
    this.activeBullets = [];
    this.lastSeenTracerId = 0;
    this.activeCasings = [];
    this.activeVapors = [];
    this.activeContrails = [];

    this._tmpQuat = new THREE.Quaternion();
    this._tmpDir = new THREE.Vector3();
    this._tmpUp = new THREE.Vector3(0, 0, 1);
    this._tmpPos = new THREE.Vector3();
    this._tmpScale = new THREE.Vector3();
    this._tmpEuler = new THREE.Euler();
    this._tmpColor = new THREE.Color();

    // 1. Bala / núcleo ojival apuntando en +Z
    const slugProfile = [
      new THREE.Vector2(0.004, -0.5),
      new THREE.Vector2(0.40, -0.44),
      new THREE.Vector2(0.50, -0.05),
      new THREE.Vector2(0.46, 0.24),
      new THREE.Vector2(0.24, 0.44),
      new THREE.Vector2(0.004, 0.5),
    ];
    const slugGeo = new THREE.LatheGeometry(slugProfile, 8);
    slugGeo.rotateX(Math.PI / 2); // +Y -> +Z (punta hacia adelante)
    const slugMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
      depthWrite: false,
    });
    this.bulletMesh = new THREE.InstancedMesh(slugGeo, slugMat, MAX_TRACERS);
    this.bulletMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Allocate before compileAsync so Three selects USE_INSTANCING_COLOR.
    this.bulletMesh.setColorAt(0, this._tmpColor);
    this.bulletMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.bulletMesh.frustumCulled = false;
    this.bulletMesh.count = 0;
    this.fx.add(this.bulletMesh);

    // 2. Estela corta cónica (cola brillante detrás de la bala, nunca línea infinita)
    const wakeGeo = new THREE.ConeGeometry(0.5, 1.0, 6, 1, true);
    wakeGeo.rotateX(-Math.PI / 2); // punta hacia -Z (cola), base junto a la bala
    wakeGeo.translate(0, 0, -0.5);
    const wakeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.bulletWakeMesh = new THREE.InstancedMesh(wakeGeo, wakeMat, MAX_TRACERS);
    this.bulletWakeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.bulletWakeMesh.setColorAt(0, this._tmpColor);
    this.bulletWakeMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.bulletWakeMesh.frustumCulled = false;
    this.bulletWakeMesh.count = 0;
    this.fx.add(this.bulletWakeMesh);

    // 3. Casquillos metálicos de latón expulsados lateralmente
    const casingGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.095, 6);
    const casingMat = new THREE.MeshStandardMaterial({
      color: 0xe7b94f,
      metalness: 0.88,
      roughness: 0.25,
      emissive: 0x5c3e08,
      emissiveIntensity: 0.35,
    });
    this.casingMesh = new THREE.InstancedMesh(casingGeo, casingMat, MAX_CASINGS);
    this.casingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.casingMesh.frustumCulled = false;
    this.casingMesh.count = 0;
    this.fx.add(this.casingMesh);

    // 4. Anillos de condensación Mach (instanciado en 1 draw call)
    const vaporGeo = new THREE.TorusGeometry(0.42, 0.045, 5, 14);
    const vaporMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.vaporMesh = new THREE.InstancedMesh(vaporGeo, vaporMat, MAX_VAPORS);
    this.vaporMesh.count = 0;
    this.vaporMesh.visible = false;
    this.vaporMesh.frustumCulled = false;
    this.vaporMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.vaporMesh.setColorAt(0, new THREE.Color(0xd9f9ff));
    this.vaporMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.fx.add(this.vaporMesh);

    // 5. Estelas de vapor muy finas y efímeras para disparos de francotirador
    const cPos = new Float32Array(MAX_CONTRAILS * 6);
    const cCol = new Float32Array(MAX_CONTRAILS * 6);
    const cGeo = new THREE.BufferGeometry();
    cGeo.setAttribute('position', new THREE.BufferAttribute(cPos, 3));
    cGeo.setAttribute('color', new THREE.BufferAttribute(cCol, 3));
    cGeo.setDrawRange(0, 0);
    const cMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.contrailLines = new THREE.LineSegments(cGeo, cMat);
    this.contrailLines.frustumCulled = false;
    this.fx.add(this.contrailLines);
  }

  _ammoSpec(ammo) {
    switch (ammo) {
      case 'TURRET':
        return { speed: 44, coreW: 0.115, coreL: 0.62, wakeW: 0.145, wakeL: 1.25, coreColor: 0xffe49e, wakeColor: 0xff8c1a, casing: true, casingScale: 1.12, ejectSpd: 3.4 };
      case 'MG':
        return { speed: 47, coreW: 0.13, coreL: 0.78, wakeW: 0.165, wakeL: 1.65, coreColor: 0xffd082, wakeColor: 0xff5a1f, casing: true, casingScale: 1.22, ejectSpd: 3.0 };
      case 'SNP':
        return { speed: 118, coreW: 0.085, coreL: 1.28, wakeW: 0.075, wakeL: 3.6, coreColor: 0xebffff, wakeColor: 0x74eaff, casing: true, casingScale: 1.38, ejectSpd: 2.2 };
      case 'TAC':
        return { speed: 74, coreW: 0.092, coreL: 0.84, wakeW: 0.105, wakeL: 2.05, coreColor: 0xfff8cf, wakeColor: 0xffc857, casing: true, casingScale: 1.15, ejectSpd: 2.6 };
      case 'MED':
      case 'ING':
        return { speed: 54, coreW: 0.068, coreL: 0.36, wakeW: 0.075, wakeL: 0.62, coreColor: 0xffe8b8, wakeColor: 0xffa64d, casing: false, casingScale: 0.85, ejectSpd: 2.1 };
      default: // FUS, SGT
        return { speed: 58, coreW: 0.08, coreL: 0.48, wakeW: 0.092, wakeL: 0.90, coreColor: 0xfff0c4, wakeColor: 0xff9f38, casing: true, casingScale: 0.95, ejectSpd: 2.4 };
    }
  }

  _spawnBallisticTracer(tr) {
    const ammo = tr.ammo || (tr.pierce ? 'SNP' : 'FUS');
    const spec = this._ammoSpec(ammo);
    const dx = tr.x2 - tr.x1;
    const dy = (tr.y2 ?? 1.0) - (tr.y1 ?? 1.18);
    const dz = tr.z2 - tr.z1;
    const totalDist = Math.max(0.4, Math.hypot(dx, dy, dz));
    const nx = dx / totalDist;
    const ny = dy / totalDist;
    const nz = dz / totalDist;
    const travelTime = Math.max(0.055, totalDist / spec.speed);

    if (this.activeBullets.length >= MAX_TRACERS) {
      this.activeBullets.shift();
    }
    this.activeBullets.push({
      x1: tr.x1, y1: tr.y1 ?? 1.18, z1: tr.z1,
      x2: tr.x2, y2: tr.y2 ?? 1.0, z2: tr.z2,
      nx, ny, nz, totalDist,
      age: 0, travelTime, ammo, spec,
      vaporStep: 0,
    });

    // Casquillos de latón expulsados lateralmente hacia la derecha del arma
    if (spec.casing && this.activeCasings.length < MAX_CASINGS && (ammo === 'TURRET' || ammo === 'MG' || ammo === 'SNP' || Math.random() < 0.72)) {
      const rightX = -nz;
      const rightZ = nx;
      const side = (ammo === 'TURRET' && Math.random() < 0.25) ? -1 : 1;
      const sp = spec.ejectSpd * (0.78 + Math.random() * 0.44);
      this.activeCasings.push({
        x: tr.x1 - nx * 0.32,
        y: (tr.y1 ?? 1.12) + 0.04,
        z: tr.z1 - nz * 0.32,
        vx: rightX * side * sp + (Math.random() - 0.5) * 0.9 - nx * 0.6,
        vy: 2.3 + Math.random() * 1.4,
        vz: rightZ * side * sp + (Math.random() - 0.5) * 0.9 - nz * 0.6,
        rx: Math.random() * Math.PI * 2,
        ry: Math.random() * Math.PI * 2,
        rz: Math.random() * Math.PI * 2,
        srx: (Math.random() - 0.5) * 28,
        sry: (Math.random() - 0.5) * 24,
        srz: (Math.random() - 0.5) * 28,
        scale: spec.casingScale,
        age: 0,
        maxAge: 0.95 + Math.random() * 0.35,
      });
    }

    // Estela de vapor sutil y efímera para francotiradores (no barra sólida permanente)
    if (ammo === 'SNP') {
      if (this.activeContrails.length >= MAX_CONTRAILS) this.activeContrails.shift();
      this.activeContrails.push({
        x1: tr.x1, y1: tr.y1 ?? 1.32, z1: tr.z1,
        x2: tr.x2, y2: tr.y2 ?? 1.05, z2: tr.z2,
        age: 0, maxAge: 0.85,
      });
      // Anillo Mach inicial en la boca del cañón
      if (this.activeVapors.length < MAX_VAPORS) {
        this.activeVapors.push({
          x: tr.x1 + nx * 0.9, y: (tr.y1 ?? 1.32) + ny * 0.9, z: tr.z1 + nz * 0.9,
          nx, ny, nz, age: 0, maxAge: 0.42, startScale: 0.28, endScale: 1.05,
        });
      }
    }
  }

  updateBallisticVfx(w, dt) {
    // 1. Ingerir disparos nuevos emitidos por la simulación (monotonic integer ID, zero Set churn)
    const trList = w.tracers || [];
    for (let i = 0; i < trList.length; i++) {
      const tr = trList[i];
      if (tr.id !== undefined) {
        if (tr.id <= this.lastSeenTracerId) continue;
        this.lastSeenTracerId = tr.id;
      }
      this._spawnBallisticTracer(tr);
    }

    // 2. Actualizar proyectiles en vuelo + chispas de impacto al llegar
    const dummy = this._dummyObj;
    let bCount = 0;
    let wWrite = 0;
    for (let i = 0; i < this.activeBullets.length; i++) {
      const b = this.activeBullets[i];
      b.age += dt;
      const p = b.age / b.travelTime;
      if (p >= 1.0) {
        // Destello/chispa de impacto justo cuando la bala física toca el blanco
        if (b.ammo === 'SNP') {
          this.spawnParticle(b.x2, b.y2, b.z2, this.glowSpark, 1.35, 1.6, 0.26, { additive: true, opacity: 0.95, grow: 0.8 });
        } else if (b.ammo === 'TURRET' || b.ammo === 'MG') {
          if (Math.random() < 0.7) {
            this.spawnParticle(b.x2, b.y2, b.z2, this.glowOrange, 0.58, 1.1, 0.16, { additive: true, opacity: 0.88, grow: 0.4 });
          }
        } else if (Math.random() < 0.45) {
          this.spawnParticle(b.x2, b.y2, b.z2, this.glowSpark, 0.38, 0.8, 0.14, { additive: true, opacity: 0.78, grow: 0.2 });
        }
        continue;
      }
      this.activeBullets[wWrite++] = b;

      const traveled = b.totalDist * p;
      const px = b.x1 + b.nx * traveled;
      const py = b.y1 + b.ny * traveled;
      const pz = b.z1 + b.nz * traveled;

      // Dejar 2–3 anillos de condensación Mach en el trayecto del francotirador
      if (b.ammo === 'SNP' && b.totalDist > 7) {
        const nextRingDist = (b.vaporStep + 1) * 7.5;
        if (traveled >= nextRingDist && nextRingDist < b.totalDist - 1.5 && this.activeVapors.length < MAX_VAPORS) {
          b.vaporStep++;
          this.activeVapors.push({
            x: px, y: py, z: pz, nx: b.nx, ny: b.ny, nz: b.nz,
            age: 0, maxAge: 0.48, startScale: 0.22, endScale: 0.88,
          });
        }
      }

      if (bCount < MAX_TRACERS) {
        this._tmpDir.set(b.nx, b.ny, b.nz);
        this._tmpQuat.setFromUnitVectors(this._tmpUp, this._tmpDir);

        // Bala sólida brillante (tamaño compacto, viaja de verdad por el aire)
        dummy.position.set(px, py, pz);
        // The tactical tracer width is larger than a real round. Reduce the
        // apparent diameter near the scope so the shot never fills the lens.
        const widthFactor = this.fpvScoped ? Math.min(1, dummy.position.distanceTo(this.camera.position) * 0.078) : 1;
        dummy.quaternion.copy(this._tmpQuat);
        dummy.scale.set(b.spec.coreW * widthFactor, b.spec.coreW * widthFactor, b.spec.coreL * widthFactor);
        dummy.updateMatrix();
        this.bulletMesh.setMatrixAt(bCount, dummy.matrix);
        this._tmpColor.setHex(b.spec.coreColor);
        this.bulletMesh.setColorAt(bCount, this._tmpColor);

        // Estela cónica acotada al tramo ya recorrido (nunca cruza toda la calle)
        const wakeLen = Math.min(b.spec.wakeL, Math.max(0.18, traveled));
        dummy.scale.set(b.spec.wakeW * widthFactor, b.spec.wakeW * widthFactor, wakeLen * widthFactor);
        dummy.updateMatrix();
        this.bulletWakeMesh.setMatrixAt(bCount, dummy.matrix);
        this._tmpColor.setHex(b.spec.wakeColor);
        this.bulletWakeMesh.setColorAt(bCount, this._tmpColor);
        bCount++;
      }
    }
    this.activeBullets.length = wWrite;
    this.bulletMesh.count = bCount;
    this.bulletMesh.visible = bCount > 0;
    this.bulletWakeMesh.count = bCount;
    this.bulletWakeMesh.visible = bCount > 0;
    if (bCount > 0) {
      markAttrRange(this.bulletMesh.instanceMatrix, bCount, 16);
      if (this.bulletMesh.instanceColor) markAttrRange(this.bulletMesh.instanceColor, bCount, 3);
      markAttrRange(this.bulletWakeMesh.instanceMatrix, bCount, 16);
      if (this.bulletWakeMesh.instanceColor) markAttrRange(this.bulletWakeMesh.instanceColor, bCount, 3);
    }

    // 3. Actualizar casquillos de latón rebotando en el asfalto mojado
    let cCount = 0;
    let cWrite = 0;
    for (let i = 0; i < this.activeCasings.length; i++) {
      const c = this.activeCasings[i];
      c.age += dt;
      if (c.age >= c.maxAge) continue;
      this.activeCasings[cWrite++] = c;
      c.vy -= 14.5 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      if (c.y < 0.035) {
        c.y = 0.035;
        c.vy = Math.abs(c.vy) * 0.36;
        c.vx *= 0.62;
        c.vz *= 0.62;
        c.srx *= 0.55;
        c.srz *= 0.55;
      }
      c.rx += c.srx * dt;
      c.ry += c.sry * dt;
      c.rz += c.srz * dt;
      if (cCount < MAX_CASINGS) {
        const fade = Math.min(1, (c.maxAge - c.age) / 0.22);
        dummy.position.set(c.x, c.y, c.z);
        dummy.rotation.set(c.rx, c.ry, c.rz);
        // Keep a casing crossing the first-person near plane from filling the lens.
        const factor = this.cameraMode==='fpv'
          ? Math.min(1,dummy.position.distanceTo(this.camera.position)*(this.fpvScoped ? .16 : 1.13)) : 1;
        dummy.scale.setScalar(c.scale * fade * factor);
        dummy.updateMatrix();
        this.casingMesh.setMatrixAt(cCount, dummy.matrix);
        cCount++;
      }
    }
    this.activeCasings.length = cWrite;
    this.casingMesh.count = cCount;
    this.casingMesh.visible = cCount > 0;
    if (cCount > 0) markAttrRange(this.casingMesh.instanceMatrix, cCount, 16);

    // 4. Anillos de vapor Mach de francotirador (InstancedMesh)
    let vWrite = 0;
    for (let i = 0; i < this.activeVapors.length; i++) {
      const v = this.activeVapors[i];
      v.age += dt;
      if (v.age >= v.maxAge) continue;
      this.activeVapors[vWrite++] = v;
      if (vWrite <= MAX_VAPORS) {
        const u = v.age / v.maxAge;
        const idx = vWrite - 1;
        dummy.position.set(v.x, v.y, v.z);
        this._tmpDir.set(v.nx, v.ny, v.nz);
        this._tmpQuat.setFromUnitVectors(this._tmpUp, this._tmpDir);
        dummy.quaternion.copy(this._tmpQuat);
        const sc = (v.startScale + (v.endScale - v.startScale) * u)
          * (this.fpvScoped ? Math.min(1, dummy.position.distanceTo(this.camera.position) * .145) : 1);
        dummy.scale.set(sc, sc, 1);
        dummy.updateMatrix();
        this.vaporMesh.setMatrixAt(idx, dummy.matrix);
        const alpha = (1 - u) * (1 - u) * 0.42;
        this._tmpColor.setRGB(0.85 * alpha, 0.97 * alpha, 1.0 * alpha);
        this.vaporMesh.setColorAt(idx, this._tmpColor);
      }
    }
    this.activeVapors.length = vWrite;
    const vCount = Math.min(MAX_VAPORS, vWrite);
    this.vaporMesh.count = vCount;
    this.vaporMesh.visible = vCount > 0;
    if (vCount > 0) {
      markAttrRange(this.vaporMesh.instanceMatrix, vCount, 16);
      if (this.vaporMesh.instanceColor) markAttrRange(this.vaporMesh.instanceColor, vCount, 3);
    }

    // 5. Estelas vaporosas efímeras de francotirador (se disipan con el viento)
    const ctPos = this.contrailLines.geometry.attributes.position.array;
    const ctCol = this.contrailLines.geometry.attributes.color.array;
    const windX = w.wind ? w.wind.x * w.wind.speed * 0.14 : 0.08;
    let ctWrite = 0;
    for (let i = 0; i < this.activeContrails.length; i++) {
      const ct = this.activeContrails[i];
      ct.age += dt;
      if (ct.age >= ct.maxAge) continue;
      this.activeContrails[ctWrite++] = ct;
      const u = ct.age / ct.maxAge;
      const drift = windX * ct.age;
      const fade = (1 - u) * (1 - u);
      const o = (ctWrite - 1) * 6;
      ctPos[o] = ct.x1 + drift * 0.3;
      ctPos[o + 1] = ct.y1 + ct.age * 0.12;
      ctPos[o + 2] = ct.z1;
      ctPos[o + 3] = ct.x2 + drift;
      ctPos[o + 4] = ct.y2 + ct.age * 0.22;
      ctPos[o + 5] = ct.z2;
      ctCol[o] = 0.55 * fade; ctCol[o + 1] = 0.92 * fade; ctCol[o + 2] = 1.0 * fade;
      ctCol[o + 3] = 0.18 * fade; ctCol[o + 4] = 0.48 * fade; ctCol[o + 5] = 0.62 * fade;
    }
    this.activeContrails.length = ctWrite;
    this.contrailLines.visible = ctWrite > 0;
    this.contrailLines.geometry.setDrawRange(0, ctWrite * 2);
    if (ctWrite > 0) {
      markAttrRange(this.contrailLines.geometry.attributes.position, ctWrite * 2, 3);
      markAttrRange(this.contrailLines.geometry.attributes.color, ctWrite * 2, 3);
    }
  }

  buildExplosionPool() {
    this.lastSeenExplosionId = 0;
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 1,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.explosionRingMesh = new THREE.InstancedMesh(this.sharedRingGeo, ringMat, MAX_EXPLOSION_POOL);
    this.explosionRingMesh.count = 0;
    this.explosionRingMesh.visible = false;
    this.explosionRingMesh.frustumCulled = false;
    this.explosionRingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.explosionRingMesh.setColorAt(0, new THREE.Color(0xffb854));
    this.explosionRingMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.fx.add(this.explosionRingMesh);

    const coreMat = new THREE.MeshBasicMaterial({
      map: this.glowWhite,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.explosionCoreMesh = new THREE.InstancedMesh(this.sharedDecalPlaneGeo, coreMat, MAX_EXPLOSION_POOL);
    this.explosionCoreMesh.count = 0;
    this.explosionCoreMesh.visible = false;
    this.explosionCoreMesh.frustumCulled = false;
    this.explosionCoreMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.explosionCoreMesh.setColorAt(0, new THREE.Color(0xffffff));
    this.explosionCoreMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.fx.add(this.explosionCoreMesh);
  }

  buildDebrisPool() {
    const geo = new THREE.BoxGeometry(0.22, 0.14, 0.26);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.22 });
    this.debrisMesh = new THREE.InstancedMesh(geo, mat, MAX_DEBRIS_INSTANCES);
    this.debrisMesh.count = 0;
    this.debrisMesh.frustumCulled = false;
    const palette = [0x2a2522, 0x453b34, 0x5c534b, 0x26292e, 0xd46a22];
    const tmpCol = new THREE.Color();
    for (let i = 0; i < MAX_DEBRIS_INSTANCES; i++) {
      tmpCol.setHex(palette[i % palette.length]);
      this.debrisMesh.setColorAt(i, tmpCol);
    }
    if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
    this.fx.add(this.debrisMesh);
    this._dummyObj = new THREE.Object3D();
  }

  buildAcidPool() {
    this.acidOrbMesh = new THREE.InstancedMesh(this.sharedAcidGeo, this.sharedAcidMat, MAX_ACID_POOL);
    this.acidOrbMesh.count = 0;
    this.acidOrbMesh.visible = false;
    this.acidOrbMesh.frustumCulled = false;
    this.acidOrbMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.fx.add(this.acidOrbMesh);

    const haloMat = new THREE.MeshBasicMaterial({
      map: this.acidTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.46,
    });
    this.acidHaloMesh = new THREE.InstancedMesh(this.sharedDecalPlaneGeo, haloMat, MAX_ACID_POOL);
    this.acidHaloMesh.count = 0;
    this.acidHaloMesh.visible = false;
    this.acidHaloMesh.frustumCulled = false;
    this.acidHaloMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.fx.add(this.acidHaloMesh);
  }

  buildScreamPool() {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 1,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.screamMesh = new THREE.InstancedMesh(this.sharedScreamRingGeo, mat, MAX_SCREAM_POOL);
    this.screamMesh.count = 0;
    this.screamMesh.visible = false;
    this.screamMesh.frustumCulled = false;
    this.screamMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.screamMesh.setColorAt(0, new THREE.Color(0xff3b5c));
    this.screamMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.fx.add(this.screamMesh);
  }

  buildMutantPools() {
    // Hurler parabolic boulders
    const rockGeo = new THREE.DodecahedronGeometry(0.42, 0);
    const rockMat = new THREE.MeshLambertMaterial({ color: 0x5c554d });
    this.rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, MAX_ROCKS);
    this.rockMesh.count = 0;
    this.rockMesh.visible = false;
    this.rockMesh.frustumCulled = false;
    this.rockMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.fx.add(this.rockMesh);

    // Amalgam fusion vortex rings
    const fusGeo = new THREE.RingGeometry(0.8, 1.0, 32);
    const fusMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 1,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.fusionMesh = new THREE.InstancedMesh(fusGeo, fusMat, MAX_FUSIONS);
    this.fusionMesh.count = 0;
    this.fusionMesh.visible = false;
    this.fusionMesh.frustumCulled = false;
    this.fusionMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.fusionMesh.setColorAt(0, new THREE.Color(0xff2f88));
    this.fusionMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.fx.add(this.fusionMesh);

    // Tank 120mm HE shell bolts
    const shGeo = new THREE.CapsuleGeometry(0.14, 0.72, 4, 6);
    const shMat = new THREE.MeshBasicMaterial({ color: 0xffe27a, toneMapped: false });
    this.tankShellMesh = new THREE.InstancedMesh(shGeo, shMat, MAX_TANK_SHELLS);
    this.tankShellMesh.count = 0;
    this.tankShellMesh.visible = false;
    this.tankShellMesh.frustumCulled = false;
    this.tankShellMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.fx.add(this.tankShellMesh);

    // Pyro flamethrower cone puffs
    const flMat = new THREE.MeshBasicMaterial({
      map: this.glowOrange,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.flamePoolMesh = new THREE.InstancedMesh(this.sharedDecalPlaneGeo, flMat, MAX_FLAME_PUFFS);
    this.flamePoolMesh.count = 0;
    this.flamePoolMesh.visible = false;
    this.flamePoolMesh.frustumCulled = false;
    this.flamePoolMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.flamePoolMesh.setColorAt(0, new THREE.Color(0xffaa33));
    this.flamePoolMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.fx.add(this.flamePoolMesh);

    // Squad focus-fire reticle ring under target monster
    this.focusRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 1.0, 28),
      new THREE.MeshBasicMaterial({
        color: 0xff3b52,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.focusRingMesh.rotation.x = -Math.PI / 2;
    this.focusRingMesh.position.y = 0.16;
    this.focusRingMesh.visible = false;
    this.fx.add(this.focusRingMesh);

    // Autonomous soldier grenades (instanced inside this.fx for prewarm compilation)
    const grGeo = new THREE.SphereGeometry(0.16, 8, 6);
    const grMat = new THREE.MeshLambertMaterial({ color: 0x3b4e2f, emissive: 0xd9822b, emissiveIntensity: 0.25 });
    this.grenadeMesh = new THREE.InstancedMesh(grGeo, grMat, MAX_GRENADES);
    this.grenadeMesh.count = 0;
    this.grenadeMesh.visible = false;
    this.grenadeMesh.frustumCulled = false;
    this.grenadeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.fx.add(this.grenadeMesh);

    // Incoming officer radio airstrike warning rings (instanced inside this.fx)
    const asGeo = new THREE.RingGeometry(0.82, 1.0, 32);
    const asMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 1,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.airstrikeMarkerMesh = new THREE.InstancedMesh(asGeo, asMat, MAX_MARKERS);
    this.airstrikeMarkerMesh.count = 0;
    this.airstrikeMarkerMesh.visible = false;
    this.airstrikeMarkerMesh.frustumCulled = false;
    this.airstrikeMarkerMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.airstrikeMarkerMesh.setColorAt(0, new THREE.Color(0xff4230));
    this.airstrikeMarkerMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.fx.add(this.airstrikeMarkerMesh);
  }

  spawnParticle(x,y,z,map,scale,vy,life,opts) {
    this.burst.spawn(x,y,z,map,scale,vy,life,opts);
  }

  // ==================== ENTITY MESH FACTORIES ====================

  createSoldierMesh(s) {
    const grp = new THREE.Group();
    const visual = makeSpecialist(s.role,s.kit);
    const contact = new THREE.Mesh(this.horde.shadow.geometry, this.horde.shadow.material);
    contact.scale.set(1.3,1,.95);
    contact.position.y=.025;
    grp.add(visual.root,contact);

    // Soft tactical flashlight beam on ground (+X local) — shared material
    const flash = new THREE.Mesh(this.sharedFlashPlaneGeo, this.sharedFlashMatOn);
    flash.rotation.x = -Math.PI / 2;
    flash.position.set(4.5, 0.14, 0.1);
    grp.add(flash);

    // Carried ammo crate (hidden until reloading turret)
    const crate = makeCrate(true);
    crate.position.set(0.32, 0.9, -0.2);
    crate.visible = false;
    grp.add(crate);

    // Selection ring — shared material
    const selRing = new THREE.Mesh(this.sharedSelRingGeo, this.sharedSelRingMat);
    selRing.rotation.x = -Math.PI / 2;
    selRing.position.y = 0.08;
    selRing.visible = false;
    grp.add(selRing);

    // Muzzle flash sprite
    const mx = visual.muzzleOffset ? visual.muzzleOffset.x : 0.95;
    const my = visual.muzzleOffset ? visual.muzzleOffset.y : 1.18;
    const mz = visual.muzzleOffset ? visual.muzzleOffset.z : 0.18;
    const flashSprite = new THREE.Sprite(flashMaterial());
    flashSprite.position.set(mx, my, mz);
    flashSprite.scale.set(s.role === 'SNP' ? 1.75 : 1.35, s.role === 'SNP' ? 1.75 : 1.35, 1);
    flashSprite.visible = false;
    grp.add(flashSprite);

    // Crisp designation laser for Snipers (SNP) and Railgun (EXO)
    let sniperLaser = null;
    let laserDot = null;
    if (s.role === 'SNP' || s.role === 'EXO') {
      const isExo = s.role === 'EXO';
      const isRed = !isExo && (s.id === 's9' || (s.z || 0) < 0);
      const laserMat = isExo
        ? (this.sharedLaserCyanMat || (this.sharedLaserCyanMat = new THREE.MeshBasicMaterial({
            color: 0x52ecff, transparent: true, opacity: 0.44, blending: THREE.AdditiveBlending, depthWrite: false,
          })))
        : (isRed ? this.sharedLaserRedMat : this.sharedLaserGreenMat);
      sniperLaser = new THREE.Mesh(this.sharedLaserGeo, laserMat);
      sniperLaser.position.set(mx, my, mz);
      grp.add(sniperLaser);

      laserDot = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: isExo ? this.glowCyan : (isRed ? this.glowRed : this.glowGreen),
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      laserDot.scale.set(0.65, 0.65, 1);
      laserDot.visible = false;
      this.scene.add(laserDot);
    }

    this.scene.add(grp);
    return { grp, visual, flash, crate, selRing, flashSprite, sniperLaser, laserDot, muzzle: visual.muzzleOffset,
      dispose() {
        visual.dispose();
        flashSprite.material.dispose();
        laserDot?.material.dispose();
      }
    };
  }

  createCivilianMesh(c) {
    const grp = new THREE.Group();
    let visual = this.modelsLoaded && this.models.createCivilianVisual();
    if (visual) {
      grp.add(visual.root);
    } else {
      const root = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.9, 0.4), new THREE.MeshStandardMaterial({ color: 0x4ca6d6, roughness: 0.7 }));
      body.position.y = 0.85;
      root.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshStandardMaterial({ color: 0xd9b396 }));
      head.position.y = 1.48;
      root.add(head);
      grp.add(root);
      visual = { root, updateAnim() {}, dispose() {} };
    }
    const ring = new THREE.Mesh(this.sharedCivRingGeo, this.sharedCivRingMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    grp.add(ring);
    grp.position.set(c.x, c.y || 0, c.z);
    grp.rotation.y = -(c.angle ?? Math.PI / 2);
    this.scene.add(grp);
    return { grp, visual };
  }


  // ==================== MAIN SYNC & RENDER LOOP ====================

  syncAndRender(dt, alpha=1) {
    this.motion.alpha = alpha;
    const w = this.world;
    this.updateCameraTransform(dt > 0 ? w.cameraShake : 0);
    this.field?.update(w);

    // 1. Dynamic Twilight -> Night -> Dawn lighting (bright, crisp & legible)
    const hr = w.clockHour;
    const nightness = hr >= 20 && hr <= 23.9
      ? Math.min(1, (hr - 19.5) / 2.2)
      : (hr < 4.4 ? 1.0 : Math.max(0.22, 1 - (hr - 4.4) * 0.9));
    const powerFactor = w.power.online && w.op?.power?.lights!==false ? 1.0 : 0.22;

    this.hemi.intensity = 0.85 + (1 - nightness) * 0.55;
    this.moonLight.intensity = 1.02 + (1 - nightness) * 0.62;
    if(w.op) {
      const sunny=hr>5&&hr<20,wet=w.op.weather==='rain';
      this.moonLight.color.setHex(sunny?0xffcf9a:0xb9c6ea);
      this.hemi.color.setHex(sunny?0xc3ccc4:0x8b9cc4);
      this.hemi.intensity=sunny?1.35:1.02;
      this.moonLight.intensity=sunny?1.9:1.2;
      this.scene.fog.density=wet?.0062:.004;
      this.rainLines.visible=wet;
      this.rainLines.material.opacity=.29;
    }
    this.scene.background.setRGB(
      0.072 + (1 - nightness) * 0.09,
      0.052 + (1 - nightness) * 0.05,
      0.078 + (1 - nightness) * 0.05
    );
    this.scene.fog.color.copy(this.scene.background);
    if(w.op&&hr>5&&hr<20){
      this.scene.fog.color.setHex(hr<8||hr>=17?0x8a4a36:0x8b8c74);
      this.scene.fog.density=w.op.weather==='rain'?.0062:.0036;
    }
    this.ink.uniforms.time.value=w.time;
    this.ink.uniforms.day.value=w.op&&hr>5&&hr<20?1:0;

    // Sodium streetlamps (articulated fall physics + blackout/power reaction)
    const powerChanged = this._prevPowerOnline !== w.power.online;
    this._prevPowerOnline = w.power.online;
    const lampStates = w.lampStates || [];
    for (let i = 0; i < this.lampLights.length; i++) {
      const st = lampStates[i];
      const entry = this.lampEntries[i];
      const isFallen = Boolean(st && st.fallen);
      if (entry) {
        if (isFallen) {
          const fallDir = st.fallDir ?? Math.atan2(0, entry.dir);
          const fallAngle = st.fallAngle ?? Math.PI * 0.48;
          entry.root.rotation.y = -fallDir;
          entry.poleWrap.rotation.y = (entry.dir > 0 ? 0 : Math.PI) + fallDir;
          entry.pivot.rotation.z = -fallAngle;
          entry.wasFallen = true;
        } else {
          if (entry.wasFallen) {
            entry.root.rotation.y = 0;
            entry.poleWrap.rotation.y = entry.dir > 0 ? 0 : Math.PI;
            entry.wasFallen = false;
          }
          const sh = st?.shake || 0;
          entry.pivot.rotation.z = sh > 0.01 ? Math.sin(w.time * 40 + i) * sh * 0.09 : 0;
        }
      }
      const flicker = (!isFallen && w.power.online) ? 1 : ((!isFallen && Math.sin(w.time * 18 + i) > 0.7) ? 0.28 : 0.0);
      if (this.lampLights[i]) {
        this.lampLights[i].intensity = isFallen ? 0 : (22 * powerFactor + flicker * 3.5);
      }
      if (powerChanged || isFallen || (entry && entry.lastFallen !== isFallen)) {
        if (entry) entry.lastFallen = isFallen;
        this.lampBulbs[i].material.color.setHex((!isFallen && w.power.online) ? 0xffc872 : 0x261c14);
      }
      if (this.lampPools[i]) {
        this.lampPools[i].material.opacity = isFallen ? 0 : (w.power.online ? 0.24 : flicker * 0.08);
      }
    }

    // Traffic lights cycling (R/A/G; flashing amber on blackout; hide halo when viewed from behind!)
    const cycle = w.time % 14;
    const camPosTL = this.camera.position;
    const blinkGlobal = Math.sin(w.time * 4.5) > 0;
    for (const tl of this.trafficLightEntries) {
      const fwdX = Math.sin(tl.rot || 0);
      const fwdZ = Math.cos(tl.rot || 0);
      const toCamX = camPosTL.x - tl.grp.position.x;
      const toCamZ = camPosTL.z - tl.grp.position.z;
      const facingFront = (fwdX * toCamX + fwdZ * toCamZ) > -0.2;
      if (!w.power.online) {
        const key = blinkGlobal ? 'off1' : 'off0';
        if (tl.lastKey !== key) {
          tl.lastKey = key;
          tl.redMat.color.setHex(0x220808);
          tl.amberMat.color.setHex(blinkGlobal ? 0xffb336 : 0x261a08);
          tl.greenMat.color.setHex(0x081e10);
          if (tl.halo) {
            tl.halo.material.map = this.glowAmber;
            tl.halo.position.y = tl.bulbs[1].position.y;
          }
        }
        if (tl.halo) tl.halo.visible = blinkGlobal && facingFront;
      } else {
        const localT = (cycle + tl.phase * 7) % 14;
        const isGreen = localT < 5.2;
        const isAmber = localT >= 5.2 && localT < 7.0;
        const key = isGreen ? 'g' : (isAmber ? 'a' : 'r');
        if (tl.lastKey !== key) {
          tl.lastKey = key;
          const isRed = key === 'r';
          tl.redMat.color.setHex(isRed ? 0xff3b2f : 0x2a0a0a);
          tl.amberMat.color.setHex(isAmber ? 0xffbe3a : 0x2a1c08);
          tl.greenMat.color.setHex(isGreen ? 0x36f082 : 0x0a2614);
          if (tl.halo) {
            tl.halo.material.map = isRed ? this.glowRed : (isAmber ? this.glowAmber : this.glowGreen);
            tl.halo.position.y = isRed ? tl.bulbs[0].position.y : (isAmber ? tl.bulbs[1].position.y : tl.bulbs[2].position.y);
          }
        }
        if (tl.halo) tl.halo.visible = facingFront;
      }
    }

    // Neon signs & aviation beacons
    if (powerChanged || !w.power.online) {
      for (let i = 0; i < this.neonLights.length; i++) {
        const nl = this.neonLights[i];
        const flick = w.power.online ? 1 : (Math.sin(w.time * 24 + i * 1.9) > 0.65 ? 0.35 : 0.08);
        if (nl.washMat) nl.washMat.opacity = nl.baseOpacity * flick;
        nl.mat.color.setRGB(flick * 0.95 + 0.05, flick * 0.95 + 0.05, flick * 0.95 + 0.05);
      }
    }
    const avPulse = Math.sin(w.time * 3.1) > 0.35;
    if (this._prevAvPulse !== avPulse) {
      this._prevAvPulse = avPulse;
      for (const ab of this.aviationBeacons) ab.visible = avPulse;
    }
    const platPulse = Math.sin(w.time * 4.2) * 0.5 + 0.5;
    for (const pb of this.platformBeacons) {
      pb.material.color.setRGB(0.2 + platPulse * 0.3, 0.75 + platPulse * 0.25, 0.45 + platPulse * 0.2);
    }

    // Blackout emergency light & generator coils/pool
    this.emergencyLight.intensity = w.power.online ? 0 : (Math.sin(w.time * 5.2) * 0.5 + 0.5) * 18;
    if (powerChanged) {
      this.genCoilMat.color.setHex(w.power.online ? 0x45e8ff : 0xff4236);
      this.genPoolMat.map = w.power.online ? this.glowCyan : this.glowRed;
    }
    this.genPoolMat.opacity = w.power.online ? 0.24 : (Math.sin(w.time * 8) * 0.5 + 0.5) * 0.34;

    // Emergency vehicle rotators (police, ambulance, firetruck)
    for (const eb of this.emergencyBars) {
      const spd = eb.type === 'police' ? 11.5 : 8.5;
      const aOn = Math.sin(w.time * spd + eb.phase) > 0;
      if (eb.lastAOn !== aOn) {
        eb.lastAOn = aOn;
        eb.barA.material.color.setHex(aOn ? eb.colA : 0x260c0b);
        eb.barB.material.color.setHex(!aOn ? eb.colB : 0x0c1926);
        if (eb.pPool) eb.pPool.material.map = aOn ? this.glowRed : (eb.type === 'police' ? this.glowBlue : (eb.type === 'ambulance' ? this.glowCyan : this.glowAmber));
      }
    }

    // Burning vehicle light (tracks first active burning wreck or goes dark)
    let burningVeh = null;
    for (let i = 0; i < (w.vehicles || []).length; i++) {
      if (w.vehicles[i].burning) {
        burningVeh = w.vehicles[i];
        break;
      }
    }
    if (burningVeh) {
      this.burnLight.position.set(burningVeh.x, 2.5, burningVeh.z);
      this.burnLight.intensity = 10.0 + Math.sin(w.time * 16) * 2.8 + Math.sin(w.time * 24.2);
    } else {
      this.burnLight.intensity = 0;
    }

    // Muzzle flash PointLight (single shared light picks brightest active flash)
    const muzzleLight = this.flashPool[0];
    if (muzzleLight) {
      let bestMf = null;
      for (let i = 0; i < w.muzzleFlashes.length; i++) {
        const mf = w.muzzleFlashes[i];
        if (!bestMf || mf.power > bestMf.power) bestMf = mf;
      }
      if (bestMf) {
        muzzleLight.position.set(bestMf.x, bestMf.y !== undefined ? bestMf.y : 1.5, bestMf.z);
        muzzleLight.intensity = bestMf.power * 8.2;
      } else {
        muzzleLight.intensity = 0;
      }
    }

    // 2. Sync Soldiers (including elevated snipers at y=4.5 & FPV hiding!)
    const activeS = this._activeSet;
    activeS.clear();
    const flashMat = w.power.online ? this.sharedFlashMatOn : this.sharedFlashMatOff;
    for (const s of w.soldiers) {
      activeS.add(s.id);
      let m = this.soldierMeshes.get(s.id);
      if (!m) {
        m = this.createSoldierMesh(s);
        this.soldierMeshes.set(s.id, m);
      }
      const isFpvSelf = this.cameraMode === 'fpv' && s.id === this.fpvSoldierId;
      m.grp.visible = s.alive && !isFpvSelf && !s.passenger;
      if (isFpvSelf) this.hiddenFpvSoldierId = s.id;
      if (!s.alive) {
        if (m.laserDot) m.laserDot.visible = false;
        continue;
      }

      const pose = this.motion.sample(s);
      const sy = pose.y || 0; // y already includes the vault arc sampled by FPV.
      m.grp.position.set(pose.x, sy, pose.z);
      m.grp.rotation.y = -pose.angle;
      m.selRing.visible = s.selected && !isFpvSelf;
      m.crate.visible = Boolean(s.carryingCrate);
      m.flash.visible = !s.downed && !s.isElevated && sy < 0.5;
      if (m.flash.material !== flashMat) m.flash.material = flashMat;
      m.flashSprite.visible = (s.muzzleTimer || 0) > 0;
      if (m.flashSprite.visible) m.flashSprite.material.rotation = s.ammo * 2.14;

      if (m.visual) {
        const spd = Math.hypot(s.vx || 0, s.vz || 0);
        m.visual.updateAnim?.(spd > 0.2, spd, s.downed, dt, pose.walkPhase, s.posture || 'stand', Boolean(s.pinnedBy));
        m.visual.setHitFlash?.(s.hitFlash || 0, s.panic);
        m.visual.setWeaponRecoil?.(s.recoil || 0);
      }
      // Subtle radio-call & devoured-danger visual pulses using existing burst pool (zero extra lights)
      if (dt > 0) {
        if ((s.airstrikeCallTimer || 0) > 0 && Math.random() < dt * 10) {
          this.spawnParticle(pose.x, sy + 1.85, pose.z, this.glowSpark, 0.34, 1.4, 0.28, { opacity: 0.92, grow: 0.6 });
        } else if (s.downed && (s.devourProgress || 0) > 0.05 && Math.random() < dt * 9) {
          this.spawnParticle(pose.x, sy + 0.45, pose.z, this.glowRed, 0.55, 0.9, 0.35, { opacity: 0.75, grow: 0.3 });
        }
      }

      // Sniper designation laser (reads s.aimTarget* written by AI — zero per-frame horde scan!)
      if (m.sniperLaser) {
        const showLaser = s.alive && !s.downed && !isFpvSelf && !s.passenger && !w.op?.intro && !w.op?.outro;
        m.sniperLaser.visible = showLaser;
        if (showLaser) {
          const tx = s.aimTargetX;
          const ty = s.aimTargetY !== undefined ? s.aimTargetY : 1.05;
          const tz = s.aimTargetZ;
          let laserLen = 28;
          let slope = -Math.atan2(sy + m.muzzle.y - 1.0, 22);
          if (tx !== undefined && tz !== undefined) {
            const dx = tx - s.x;
            const dz = tz - s.z;
            const hd = Math.hypot(dx, dz);
            const dy = ty - (sy + m.muzzle.y);
            laserLen = Math.max(4, Math.hypot(hd, dy));
            slope = Math.atan2(dy, hd);
            if (m.laserDot) {
              m.laserDot.visible = true;
              m.laserDot.position.set(tx, Math.max(0.2, ty), tz);
            }
          } else if (m.laserDot) {
            m.laserDot.visible = false;
          }
          m.sniperLaser.scale.set(laserLen, 1, 1);
          m.sniperLaser.rotation.z = slope;
        } else if (m.laserDot) {
          m.laserDot.visible = false;
        }
      }
    }
    for (const [id, m] of this.soldierMeshes) {
      if (!activeS.has(id)) {
        this.scene.remove(m.grp);
        if (m.laserDot) this.scene.remove(m.laserDot);
        m.dispose();
        this.soldierMeshes.delete(id);
      }
    }

    this.horde.update(w.zombies, this.camera, this.motion);

    // Staggered sandbags and coiled razor wire.
    const activeB = this._activeSet;
    activeB.clear();
    for (const b of w.barricades) {
      activeB.add(b.id);
      let mesh = this.barricadeMeshes.get(b.id);
      if (!mesh) {
        mesh = buildBarricade(b);
        this.scene.add(mesh.grp);
        this.barricadeMeshes.set(b.id, mesh);
      }
      const isHeavy = b.kind === 'concrete' || b.kind === 'bunker';
      const hScale = b.kind === 'bunker'
        ? (0.72 + 0.28 * b.built)
        : (b.kind === 'concrete' ? (0.62 + 0.38 * b.built) : (0.35 + 0.65 * b.built));
      mesh.bags.scale.y = hScale;
      mesh.bags.position.y = 0.46 * hScale;
      mesh.wire.position.y = .92 * hScale;
      mesh.wire.visible = b.built >= 0.7;
      const dmgThreshold = (b.maxHp || (isHeavy ? 400 : 120)) * 0.45;
      if (mesh.setDamaged) mesh.setDamaged(b.hp < dmgThreshold);
      else mesh.bags.material.color.setHex(b.hp < dmgThreshold ? 0x9c6044 : 0xffffff);
    }
    for (const [id, m] of this.barricadeMeshes) {
      if (!activeB.has(id)) {
        this.scene.remove(m.grp);
        m.dispose();
        this.barricadeMeshes.delete(id);
      }
    }

    // 5. Turrets
    syncTurretWrecks(this,w.turretWrecks);
    const activeT = this._activeSet;
    activeT.clear();
    for (const t of w.turrets) {
      activeT.add(t.id);
      let m = this.turretMeshes.get(t.id);
      if (!m) {
        m = buildTurret(this);
        m.grp.traverse(o=>{o.castShadow=false;});
        this.turretMeshes.set(t.id, m);
      }
      updateTurret(this,m,t,dt);
    }
    for (const [id, m] of this.turretMeshes) {
      if (!activeT.has(id)) {
        this.scene.remove(m.grp);
        m.flashSprite.material.dispose();
        this.turretMeshes.delete(id);
      }
    }

    // 6. Flares
    const activeF = this._activeSet;
    activeF.clear();
    this.flareLight.intensity = 0;
    for (const f of w.flares) {
      activeF.add(f.id);
      let m = this.flareMeshes.get(f.id);
      if (!m) {
        const grp = new THREE.Group();
        const stick = new THREE.Mesh(this.sharedFlareStickGeo, this.sharedFlareStickMat);
        stick.position.y = 0.14;
        grp.add(stick);
        const fPool = new THREE.Mesh(
          this.sharedFlarePoolGeo,
          new THREE.MeshBasicMaterial({ map: this.glowRed, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending })
        );
        fPool.rotation.x = -Math.PI / 2;
        fPool.position.y = 0.08;
        grp.add(fPool);
        const spr = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: this.glowRed, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        spr.position.y = 0.52;
        spr.scale.set(2.5, 2.5, 1);
        grp.add(spr);
        grp.position.set(f.x, 0, f.z);
        this.scene.add(grp);
        m = { grp, fPool, spr };
        this.flareMeshes.set(f.id, m);
      }
      const pulse = 18 + Math.sin(w.time * 18) * 5;
      this.flareLight.position.set(f.x,1.6,f.z);
      this.flareLight.intensity = pulse * Math.min(1, f.life / 4);
      m.fPool.material.opacity = this.flareLight.intensity / 45;
      if (Math.random() < dt * 15) {
        this.spawnParticle(f.x, 0.42, f.z, this.glowRed, 0.95, 1.4, 0.72, { opacity: 0.85 });
      }
    }
    for (const [id, m] of this.flareMeshes) {
      if (!activeF.has(id)) {
        this.scene.remove(m.grp);
        m.fPool.material.dispose();
        m.spr.material.dispose();
        this.flareMeshes.delete(id);
      }
    }

    // 7. Barrels & ground ammo crates
    for (const br of w.barrels) {
      const m = this.barrelMeshes.get(br.id);
      if (m) m.visible = br.alive;
    }

    const activeCr = this._activeSet;
    activeCr.clear();
    for (const c of w.cratesOnGround) {
      activeCr.add(c.id);
      let m = this.crateMeshes.get(c.id);
      if (!m) {
        m = makeCrate();
        m.position.set(c.x, 0.28, c.z);
        this.scene.add(m);
        this.crateMeshes.set(c.id, m);
      }
    }
    for (const [id, m] of this.crateMeshes) {
      if (!activeCr.has(id)) {
        this.scene.remove(m);
        this.crateMeshes.delete(id);
      }
    }

    // 8. Metro grates
    for (const g of w.grates) {
      const m = this.grateMeshes.get(g.id);
      if (!m) continue;
      m.bars.position.x = g.open ? 1.45 : 0;
      m.glow.material.map = g.open ? this.glowRed : this.glowGreen;
      m.glow.material.opacity = g.open ? 0.36 + Math.sin(w.time * 7) * 0.14 : 0.16;
    }

    // 9. Civilians (rotated to face forward along travel direction + vault height)
    const activeCiv = this._activeSet;
    activeCiv.clear();
    for (const c of w.civilians) {
      if (!c.alive || c.saved) continue;
      activeCiv.add(c.id);
      let m = this.civMeshes.get(c.id);
      if (!m) {
        m = this.createCivilianMesh(c);
        this.civMeshes.set(c.id, m);
      }
      const pose = this.motion.sample(c);
      m.grp.position.set(pose.x, pose.y || 0, pose.z);
      m.grp.rotation.y = -(pose.angle ?? 0);
      m.visual?.updateAnim?.(Boolean(c.vx || c.vz), Math.hypot(c.vx, c.vz), dt, pose.walkPhase);
    }
    for (const [id, m] of this.civMeshes) {
      if (!activeCiv.has(id)) {
        this.scene.remove(m.grp);
        m.visual?.dispose?.();
        this.civMeshes.delete(id);
      }
    }

    // 9b. Strategic Mines
    const activeMines = this._activeSet;
    activeMines.clear();
    const mineList = w.mines || [];
    for (let i = 0; i < mineList.length; i++) {
      const mn = mineList[i];
      if (mn.alive === false) continue;
      activeMines.add(mn.id);
      let m = this.mineMeshes.get(mn.id);
      if (!m) {
        m = buildMineMesh();
        m.grp.position.set(mn.x, 0, mn.z);
        this.scene.add(m.grp);
        this.mineMeshes.set(mn.id, m);
      }
      if (m.led) {
        const blinkFreq = mn.armed ? 7 : 20;
        m.led.visible = Math.sin(w.time * blinkFreq + i * 1.1) > -0.15;
        m.led.material.color.setHex(mn.armed ? 0xff2b22 : 0xffbe32);
      }
    }
    for (const [id, m] of this.mineMeshes) {
      if (!activeMines.has(id)) {
        this.scene.remove(m.grp);
        m.dispose?.();
        this.mineMeshes.delete(id);
      }
    }

    // 9c. Autonomous Attack Drones (AVISPA)
    const activeDrones = this._activeSet;
    activeDrones.clear();
    const droneList = w.drones || [];
    for (let i = 0; i < droneList.length; i++) {
      const dr = droneList[i];
      if (dr.alive === false || (dr.hp !== undefined && dr.hp <= 0)) continue;
      activeDrones.add(dr.id);
      let m = this.droneMeshes.get(dr.id);
      if (!m) {
        m = buildDroneMesh();
        this.scene.add(m.grp);
        this.droneMeshes.set(dr.id, m);
      }
      m.grp.position.set(dr.x, dr.y ?? 6.2, dr.z);
      m.grp.rotation.y = -(dr.angle ?? -Math.PI / 2);
      if (m.rotors) {
        const rAng = dr.rotorAngle ?? (w.time * 32);
        for (let r = 0; r < m.rotors.length; r++) {
          m.rotors[r].rotation.y = rAng * (r % 2 === 0 ? 1 : -1);
        }
      }
      if (m.beacon) {
        m.beacon.material.color.setHex((dr.ammo ?? 1) <= 0 ? 0xffb336 : 0x3ef2ff);
      }
      if (m.flashSprite) {
        m.flashSprite.visible = (dr.muzzleTimer || 0) > 0;
        if (m.flashSprite.visible) m.flashSprite.material.rotation = w.time * 27;
      }
    }
    for (const [id, m] of this.droneMeshes) {
      if (!activeDrones.has(id)) {
        this.scene.remove(m.grp);
        m.dispose?.();
        this.droneMeshes.delete(id);
      }
    }

    // 9d. Field Hospital Medbays
    const activeMedbays = this._activeSet;
    activeMedbays.clear();
    const medList = w.medbays || [];
    for (let i = 0; i < medList.length; i++) {
      const mb = medList[i];
      if (mb.alive === false || (mb.hp !== undefined && mb.hp <= 0)) continue;
      activeMedbays.add(mb.id);
      let m = this.medbayMeshes.get(mb.id);
      if (!m) {
        m = buildMedbayMesh();
        m.grp.position.set(mb.x, 0, mb.z);
        this.scene.add(m.grp);
        this.medbayMeshes.set(mb.id, m);
      }
      if (m.ring) {
        const pulse = Math.sin(w.time * 3.2 + i) * 0.08;
        m.ring.material.opacity = Math.min(0.95, 0.36 + (mb.healPulse || 0) * 0.42 + pulse);
      }
      if (m.beacon) {
        m.beacon.material.color.setHex((mb.damageFlash || 0) > 0 ? 0xff3b2f : 0x2eff78);
      }
    }
    for (const [id, m] of this.medbayMeshes) {
      if (!activeMedbays.has(id)) {
        this.scene.remove(m.grp);
        m.dispose?.();
        this.medbayMeshes.delete(id);
      }
    }

    // 10. Supply truck (with active roof MG turret), AI Tank CENTAURO-1 & helicopter ÁGUILA-1
    this.truckMesh.visible = Boolean(w.truck && w.truck.active);
    if (this.truckMesh.visible) {
      this.truckMesh.position.set(w.truck.x, 0, w.truck.z);
      this.truckMesh.rotation.y = -(w.truck.steer || 0);
      if (this.truckTurret) {
        this.truckTurret.pivot.rotation.y = -(w.truck.gunAngle ?? -Math.PI / 2) - this.truckMesh.rotation.y;
        this.truckTurret.flashSprite.visible = (w.truck.muzzleTimer || 0) > 0;
        if (this.truckTurret.flashSprite.visible) {
          this.truckTurret.flashSprite.material.rotation = w.time * 24;
        }
      }
    }
    if (this.tankMesh) {
      updateTankMesh(this, this.tankMesh, w.tank, dt);
    }
    // Sync destructible sniper towers (shake + collapse tilt/sink)
    if (this.sniperPlatformMeshes && w.sniperPosts) {
      for (let i = 0; i < w.sniperPosts.length; i++) {
        const post = w.sniperPosts[i];
        const pm = this.sniperPlatformMeshes.get(post.id);
        if (!pm) continue;
        // The sniper's own rail and beacon sit inside the telescopic sight.
        // Leave the other platform and all targets in the world pass.
        pm.grp.visible = !this.fpvScoped || post.id !== this.fpvPostId;
        const sh = post.shake || 0;
        const jx = sh > 0.01 ? (Math.random() - 0.5) * sh * 1.4 : 0;
        const jz = sh > 0.01 ? (Math.random() - 0.5) * sh * 1.4 : 0;
        if (post.collapsed) {
          pm.collapseAnim = Math.min(1, pm.collapseAnim + dt * 2.2);
          const e = 1 - (1 - pm.collapseAnim) ** 2;
          pm.grp.position.set(pm.baseX + jx, -e * 3.1, pm.baseZ + jz);
          pm.grp.rotation.set(e * 0.22, 0, e * (pm.baseX < 0 ? -0.78 : 0.78));
          pm.beacon.material.color.setHex(0xff3028);
          if (pm.collapseAnim < 0.9 && Math.random() < dt * 10) {
            this.spawnParticle(pm.baseX, 1.4, pm.baseZ, this.smokeTex, 1.6, 2.2, 0.9, { opacity: 0.72, grow: 0.8 });
          }
        } else {
          pm.collapseAnim = 0;
          pm.grp.position.set(pm.baseX + jx, 0, pm.baseZ + jz);
          pm.grp.rotation.set(0, 0, sh * Math.sin(w.time * 42) * 0.08);
          const dmgRatio = post.hp / (post.maxHp || 340);
          if (dmgRatio < 0.7) {
            pm.beacon.material.color.setHex(dmgRatio < 0.35 ? 0xff3b2f : 0xffaa33);
          }
        }
      }
    }
    // Sync destructible/flippable vehicles
    for (let i = 0; i < this.vehicleEntries.length; i++) {
      const entry = this.vehicleEntries[i];
      const vState = w.vehicles[i];
      if (!vState) continue;
      entry.grp.position.x=vState.x;
      entry.grp.position.z=vState.z;
      entry.grp.visible=!vState.removed;
      const flip = vState.flipAngle || 0;
      entry.grp.rotation.z = flip;
      entry.grp.position.y = Math.abs(Math.sin(flip)) * 0.48;
      if (entry.lastDamageState !== vState.damageState) {
        entry.lastDamageState = vState.damageState;
        const tint = vState.damageState === 'burning' ? 0x3b302b
          : (vState.damageState === 'flipped' ? 0x6b5c56
          : (vState.damageState === 'damaged' ? 0xb5aba4 : 0xffffff));
        if (entry.material?.color) entry.material.color.setHex(tint);
        if (entry.trimMaterial?.color) entry.trimMaterial.color.setHex(tint);
      }
    }
    updateHelicopter(this,w,dt);
    this.syncDecals(w.craters, this.craters, 0.045, 3.2);
    this.syncDecals(w.bloodDecals, this.blood, 0.032, 1.45);

    // 13. Proyectiles balísticos 3D, estelas cortas, casquillos y vapor de francotirador
    this.updateBallisticVfx(w, dt);

    // 14. Multi-phase Explosions (InstancedMesh rings + cores + 1 shared blast PointLight)
    const exList = w.explosions || [];
    const blastLight = this.explosionFlashPool[0];
    if (blastLight) {
      let bestEx = null;
      let bestI = 0;
      for (let i = 0; i < exList.length; i++) {
        const ex = exList[i];
        const cap = (ex.maxAge || 0.7) * 0.55;
        if (ex.age < cap) {
          const f = 1 - ex.age / cap;
          const intensity = f * f * 20;
          if (intensity > bestI) { bestI = intensity; bestEx = ex; }
        }
      }
      if (bestEx) {
        blastLight.position.set(bestEx.x, 3.0, bestEx.z);
        blastLight.intensity = bestI;
      } else {
        blastLight.intensity = 0;
      }
    }
    const exCount = Math.min(MAX_EXPLOSION_POOL, exList.length);
    const dummy = this._dummyObj;
    const camQuat = this.camera.quaternion;
    for (let i = 0; i < exCount; i++) {
      const ex = exList[i];
      const p = THREE.MathUtils.clamp(ex.age / (ex.maxAge || 0.7), 0, 1);
      const rad = ex.radius || 6.5;

      const rr = 0.8 + (1 - (1 - p) ** 3) * rad;
      dummy.position.set(ex.x, 0.22, ex.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(rr, rr, 1);
      dummy.updateMatrix();
      this.explosionRingMesh.setMatrixAt(i, dummy.matrix);
      const rAlpha = (1 - p) ** 3 * 0.48;
      this._tmpColor.setRGB(1.0 * rAlpha, 0.72 * rAlpha, 0.33 * rAlpha);
      this.explosionRingMesh.setColorAt(i, this._tmpColor);

      const cs = Math.max(0.2, rad * (0.42 - p * 0.22));
      dummy.position.set(ex.x, 1.3 + p * 1.1, ex.z);
      dummy.quaternion.copy(camQuat);
      dummy.scale.set(cs, cs, 1);
      dummy.updateMatrix();
      this.explosionCoreMesh.setMatrixAt(i, dummy.matrix);
      const cAlpha = Math.max(0, 0.55 - p * 1.9);
      this._tmpColor.setRGB(cAlpha, cAlpha, cAlpha);
      this.explosionCoreMesh.setColorAt(i, this._tmpColor);

      if (ex.id > this.lastSeenExplosionId) {
        this.lastSeenExplosionId = ex.id;
        this.burst.explode(ex);
      }
    }
    this.explosionRingMesh.count = exCount;
    this.explosionRingMesh.visible = exCount > 0;
    this.explosionCoreMesh.count = exCount;
    this.explosionCoreMesh.visible = exCount > 0;
    if (exCount > 0) {
      markAttrRange(this.explosionRingMesh.instanceMatrix, exCount, 16);
      if (this.explosionRingMesh.instanceColor) markAttrRange(this.explosionRingMesh.instanceColor, exCount, 3);
      markAttrRange(this.explosionCoreMesh.instanceMatrix, exCount, 16);
      if (this.explosionCoreMesh.instanceColor) markAttrRange(this.explosionCoreMesh.instanceColor, exCount, 3);
    }

    // 15. Physical Flying Debris (world.debris via InstancedMesh!)
    const debList = w.debris || [];
    const debCount = Math.min(MAX_DEBRIS_INSTANCES, debList.length);
    for (let i = 0; i < debCount; i++) {
      const db = debList[i];
      dummy.position.set(db.x, Math.max(0.06, db.y || 0.4), db.z);
      const rot = (db.life || 1) * 7 + i;
      dummy.rotation.set(rot, rot * 0.7, rot * 0.5);
      const sc = db.size || (0.65 + (i % 4) * 0.28);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, dummy.matrix);
    }
    this.debrisMesh.count = debCount;
    this.debrisMesh.visible = debCount > 0;
    if (debCount > 0) markAttrRange(this.debrisMesh.instanceMatrix, debCount, 16);

    // 16. Acid Projectiles (world.acidProjectiles via InstancedMesh!)
    const acidList = w.acidProjectiles || [];
    const acidCount = Math.min(MAX_ACID_POOL, acidList.length);
    for (let i = 0; i < acidCount; i++) {
      const ap = acidList[i];
      const ay = ap.y !== undefined ? ap.y : 1.15;
      dummy.position.set(ap.x, ay, ap.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      this.acidOrbMesh.setMatrixAt(i, dummy.matrix);

      dummy.quaternion.copy(camQuat);
      dummy.scale.set(0.36, 0.36, 1);
      dummy.updateMatrix();
      this.acidHaloMesh.setMatrixAt(i, dummy.matrix);
      if (Math.random() < dt * 18) {
        this.spawnParticle(ap.x, ay, ap.z, this.acidTex, 0.43, -0.25, 0.28, { opacity: 0.91, grow: 0.2 });
      }
    }
    this.acidOrbMesh.count = acidCount;
    this.acidOrbMesh.visible = acidCount > 0;
    this.acidHaloMesh.count = acidCount;
    this.acidHaloMesh.visible = acidCount > 0;
    if (acidCount > 0) {
      markAttrRange(this.acidOrbMesh.instanceMatrix, acidCount, 16);
      markAttrRange(this.acidHaloMesh.instanceMatrix, acidCount, 16);
    }

    // 17. Screamer Acoustic Shock Rings (InstancedMesh, capped at 3 visible)
    const scList = w.screams || [];
    const scCount = Math.min(3, scList.length);
    for (let i = 0; i < scCount; i++) {
      const sc = scList[scList.length - 1 - i];
      const p = THREE.MathUtils.clamp((sc.age !== undefined ? sc.age / (sc.maxAge || 1.1) : 1 - (sc.life || 0) / (sc.maxLife || 1.1)), 0, 1);
      const rad = 1.0 + p * (sc.radius || 11);
      dummy.position.set(sc.x, 0.28, sc.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(rad, rad, 1);
      dummy.updateMatrix();
      this.screamMesh.setMatrixAt(i, dummy.matrix);
      const sAlpha = (1 - p) * 0.34;
      this._tmpColor.setRGB(1.0 * sAlpha, 0.23 * sAlpha, 0.36 * sAlpha);
      this.screamMesh.setColorAt(i, this._tmpColor);
    }
    this.screamMesh.count = scCount;
    this.screamMesh.visible = scCount > 0;
    if (scCount > 0) {
      markAttrRange(this.screamMesh.instanceMatrix, scCount, 16);
      if (this.screamMesh.instanceColor) markAttrRange(this.screamMesh.instanceColor, scCount, 3);
    }

    // 18. Hurler boulders, Amalgam fusion rings, Tank HE shells, Pyro flames & Focus reticle
    const rocks = w.thrownRocks || [];
    const rockCount = Math.min(MAX_ROCKS, rocks.length);
    for (let i = 0; i < rockCount; i++) {
      const rk = rocks[i];
      dummy.position.set(rk.x, Math.max(0.25, rk.y || 1.2), rk.z);
      const spin = (rk.age || 0) * 6.5 + i;
      dummy.rotation.set(spin, spin * 0.7, spin * 0.4);
      dummy.scale.setScalar(1.1);
      dummy.updateMatrix();
      this.rockMesh.setMatrixAt(i, dummy.matrix);
    }
    this.rockMesh.count = rockCount;
    this.rockMesh.visible = rockCount > 0;
    if (rockCount > 0) markAttrRange(this.rockMesh.instanceMatrix, rockCount, 16);

    const fList = w.fusionEvents || [];
    const fCount = Math.min(MAX_FUSIONS, fList.length);
    for (let i = 0; i < fCount; i++) {
      const fe = fList[i];
      const p = THREE.MathUtils.clamp((fe.age || 0) / (fe.maxAge || 1.25), 0, 1);
      const rad = (fe.radius || 4.0) * (1.0 - p * 0.55) + Math.sin(w.time * 28) * 0.2;
      dummy.position.set(fe.x, 0.22, fe.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(rad, rad, 1);
      dummy.updateMatrix();
      this.fusionMesh.setMatrixAt(i, dummy.matrix);
      const fAlpha = 0.45 + Math.sin(p * Math.PI) * 0.55;
      this._tmpColor.setRGB(1.0 * fAlpha, 0.16 * fAlpha, 0.52 * fAlpha);
      this.fusionMesh.setColorAt(i, this._tmpColor);
    }
    this.fusionMesh.count = fCount;
    this.fusionMesh.visible = fCount > 0;
    if (fCount > 0) {
      markAttrRange(this.fusionMesh.instanceMatrix, fCount, 16);
      if (this.fusionMesh.instanceColor) markAttrRange(this.fusionMesh.instanceColor, fCount, 3);
    }

    const tShells = w.tankShells || [];
    const shCount = Math.min(MAX_TANK_SHELLS, tShells.length);
    for (let i = 0; i < shCount; i++) {
      const sh = tShells[i];
      const sdx = (sh.x2 ?? sh.x) - (sh.x1 ?? sh.x);
      const sdy = (sh.y2 ?? sh.y) - (sh.y1 ?? sh.y);
      const sdz = (sh.z2 ?? sh.z) - (sh.z1 ?? sh.z);
      const slen = Math.hypot(sdx, sdy, sdz) || 1;
      dummy.position.set(sh.x, sh.y, sh.z);
      this._tmpDir.set(sdx / slen, sdy / slen, sdz / slen);
      this._tmpQuat.setFromUnitVectors(this._tmpUp, this._tmpDir);
      dummy.quaternion.copy(this._tmpQuat);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      this.tankShellMesh.setMatrixAt(i, dummy.matrix);
    }
    this.tankShellMesh.count = shCount;
    this.tankShellMesh.visible = shCount > 0;
    if (shCount > 0) markAttrRange(this.tankShellMesh.instanceMatrix, shCount, 16);

    const flList = w.flames || [];
    const flCount = Math.min(MAX_FLAME_PUFFS, flList.length);
    for (let i = 0; i < flCount; i++) {
      const fl = flList[i];
      const p = fl.maxLife ? THREE.MathUtils.clamp(fl.life / fl.maxLife, 0, 1) : 0.7;
      dummy.position.set(fl.x, fl.y ?? 1.0, fl.z);
      dummy.quaternion.copy(camQuat);
      dummy.scale.setScalar((fl.scale || 0.85) * (1.25 - p * 0.45));
      dummy.updateMatrix();
      this.flamePoolMesh.setMatrixAt(i, dummy.matrix);
      this._tmpColor.setHex(fl.color || 0xff7a18).multiplyScalar(p * 0.95);
      this.flamePoolMesh.setColorAt(i, this._tmpColor);
    }
    this.flamePoolMesh.count = flCount;
    this.flamePoolMesh.visible = flCount > 0;
    if (flCount > 0) {
      markAttrRange(this.flamePoolMesh.instanceMatrix, flCount, 16);
      if (this.flamePoolMesh.instanceColor) markAttrRange(this.flamePoolMesh.instanceColor, flCount, 3);
    }

    if (w.focusTargetId) {
      let focusZm = null;
      for (let i = 0; i < w.zombies.length; i++) {
        if (w.zombies[i].id === w.focusTargetId && w.zombies[i].alive) {
          focusZm = w.zombies[i];
          break;
        }
      }
      if (focusZm) {
        const pose = this.motion.sample(focusZm);
        const rad = (focusZm.scale || 1.2) * 1.15 + Math.sin(w.time * 10) * 0.14;
        this.focusRingMesh.visible = true;
        this.focusRingMesh.position.set(pose.x, (pose.y || 0) + 0.18, pose.z);
        this.focusRingMesh.scale.set(rad, rad, 1);
      } else {
        this.focusRingMesh.visible = false;
      }
    } else {
      this.focusRingMesh.visible = false;
    }

    // Autonomous thrown grenades
    const gList = w.grenades || [];
    const gCount = Math.min(MAX_GRENADES, gList.length);
    for (let i = 0; i < gCount; i++) {
      const gr = gList[i];
      dummy.position.set(gr.x, Math.max(0.14, gr.y ?? 1.0), gr.z);
      const spin = gr.rot || ((gr.age || 0) * 11 + i);
      dummy.rotation.set(spin, spin * 0.65, spin * 0.4);
      dummy.scale.setScalar(1.0);
      dummy.updateMatrix();
      this.grenadeMesh.setMatrixAt(i, dummy.matrix);
    }
    this.grenadeMesh.count = gCount;
    this.grenadeMesh.visible = gCount > 0;
    if (gCount > 0) markAttrRange(this.grenadeMesh.instanceMatrix, gCount, 16);

    // Incoming officer radio airstrike target reticles + warning smoke flare
    const asList = w.pendingAirstrikes || [];
    const asCount = Math.min(MAX_AIRSTRIKES, asList.length);
    for (let i = 0; i < asCount; i++) {
      const a = asList[i];
      const maxD = Math.max(0.1, a.maxDelay || 2.3);
      const frac = THREE.MathUtils.clamp((a.delay ?? 0) / maxD, 0, 1);
      const pulse = 0.92 + Math.sin(w.time * 18 + i) * 0.08;
      const rad = Math.max(1.2, (a.radius || 8.6) * (0.35 + 0.65 * frac) * pulse);
      dummy.position.set(a.x, 0.22, a.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(rad, rad, 1);
      dummy.updateMatrix();
      this.airstrikeMarkerMesh.setMatrixAt(i, dummy.matrix);
      this._tmpColor.setRGB(1.0, 0.2 + 0.55 * frac, 0.14);
      this.airstrikeMarkerMesh.setColorAt(i, this._tmpColor);
      if (dt > 0 && Math.random() < dt * 16) {
        this.spawnParticle(a.x, 0.45, a.z, this.glowRed, 0.95, 2.2, 0.65, { opacity: 0.85, grow: 0.5 });
      }
    }
    // La misma tanda de anillos marca el riesgo para tropas de suelo.
    // El radio coincide con el daño directo y el color se ilumina al caer.
    let markers = asCount;
    dummy.rotation.set(-Math.PI / 2,0,0);
    for (let i=0; i<acidCount+rockCount; i++) {
      const acid = i < acidCount;
      const p = acid ? acidList[i] : rocks[i-acidCount];
      const radius = p.radius ?? (acid ? 1.95 : 3.3);
      const glow = .35 + .65 * Math.min(1,p.age / p.maxAge);
      dummy.position.set(p.targetX,.16,p.targetZ);
      dummy.scale.set(radius,radius,1);
      dummy.updateMatrix();
      this.airstrikeMarkerMesh.setMatrixAt(markers,dummy.matrix);
      if (acid) this._tmpColor.setRGB(.25*glow,glow,.03);
      else this._tmpColor.setRGB(glow,.08,.04);
      this.airstrikeMarkerMesh.setColorAt(markers++,this._tmpColor);
    }
    const raid = w.raids[0];
    const gate = raid && w.grates.find(g=>g.id===raid.grateId);
    if (gate) {
      dummy.position.set(gate.x,.19,gate.z);
      const r = 2.45 + Math.sin(w.time * 4) * .15;
      dummy.scale.set(r,r,1);
      dummy.updateMatrix();
      this.airstrikeMarkerMesh.setMatrixAt(markers,dummy.matrix);
      this.airstrikeMarkerMesh.setColorAt(markers++,this._tmpColor.setHex(0xff982b));
    }
    this.airstrikeMarkerMesh.count = markers;
    this.airstrikeMarkerMesh.visible = markers > 0;
    if (markers) {
      markAttrRange(this.airstrikeMarkerMesh.instanceMatrix,markers,16);
      markAttrRange(this.airstrikeMarkerMesh.instanceColor,markers,3);
    }

    // Emit in simulation time so higher refresh rates and tactical pause
    // don't inflate particle counts. Each flame's footprint reflects its radius.
    if (dt>0) {
      const r=this.burst.random;
      for(const f of w.fires) {
        const permanent = !Number.isFinite(f.life);
        const intensity = f.intensity*Math.min(1,f.life*.7);
        // Keep particle capacity for impacts when several Hazmats set each other alight.
        const rate = permanent?16:Math.min(16,87/w.fires.length);
        for(let n=dt*rate+r();n>=1;n--) {
          const a=r()*6.28, d=Math.sqrt(r())*f.radius*.74;
          const x=f.x+Math.cos(a)*d,z=f.z+Math.sin(a)*d;
          const height = (permanent?1.32+r()*1.38:.79+r()*1.39)*intensity;
          this.spawnParticle(x,height*.397,z,this.fireTex,height,.76+r()*1.42,.42+r()*.37,
            {width:.48+r()*.53,opacity:.76+r()*.23,grow:-.24-r()*.35});
          if(r()<.27) this.spawnParticle(x,1.45,z,this.smokeTex,1.28*intensity,1.9,1.37,
            {opacity:.55,grow:1.04});
          if(r()<.55) this.spawnParticle(x,1.16,z,this.glowOrange,.21,3.8+r()*2,.82,
            {opacity:1,vx:r()*1.5-.75,grow:-.51});
        }
      }
      for(const sp of w.weldSparks) {
        if (r()<dt*24) this.spawnParticle(sp.x,.85,sp.z,r()<.74?this.glowSpark:this.glowOrange,
          .63,2.8+r()*1.4,.31,{opacity:1,gravity:8,vx:r()*2-1,grow:-.36});
      }
    }
    this.burst.update(dt,w.wind);

    // 19. Subtle angled rain + helicopter downwash
    if (dt>0 || !this.rainInitialized) {
      this.updateRain(dt);
      this.rainInitialized = true;
    }

    // 20. Tactical overlay (TAB) — throttled to sim rate
    this.tacPlane.visible = w.tacView && this.cameraMode !== 'fpv';
    if (this.tacPlane.visible) {
      if (w.time !== this._lastTacSimTime || w.turrets.length !== this._lastTacTurrets) {
        this._lastTacSimTime = w.time;
        this._lastTacTurrets = w.turrets.length;
        this.renderTacOverlay();
      }
    }

    if(w.op?.outro)this.field.presentOutro(w,()=>this.ink.render(this.scene,this.camera,false));
    else this.ink.render(this.scene, this.camera, Boolean(w.started && !w.ended && w.speed > 0));
    // Map switches and a quick start can bypass the menu's prewarm.
    if (w.started && this.modelsLoaded && !this.effectsReady) {
      this.prewarmEffects().catch(error => console.warn('Precarga de efectos', error));
    }
  }

  buildDecals(capacity, material) {
    const batch = new THREE.InstancedMesh(this.sharedDecalPlaneGeo, material, capacity);
    batch.count = 0;
    batch.frustumCulled = false;
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(batch);
    return batch;
  }

  syncDecals(list, batch, y, defaultScale) {
    // Static circular lists only change when a fresh mark is appended.
    const count = Math.min(batch.instanceMatrix.count, list.length);
    if (count === batch.count && batch.lastMark === list[count-1]) return;
    batch.count = count;
    batch.lastMark = list[count-1];
    const pose = this.decalTransform;
    for (let i=0; i<count; i++) {
      const item = list[i];
      const size = item.radius ? item.radius*1.45 : (item.scale || defaultScale);
      pose.rotation.set(-Math.PI/2, 0, item.rot ?? i*2.39);
      pose.scale.set(size, size, 1);
      pose.position.set(item.x, y + (i%5)*.001, item.z);
      pose.updateMatrix();
      batch.setMatrixAt(i,pose.matrix);
    }
    markAttrRange(batch.instanceMatrix, count, 16);
  }

  updateRain(dt) {
    const pos = this.rainLines.geometry.attributes.position.array;
    const wx = this.world.wind.x * this.world.wind.speed * 0.72;
    const wz = this.world.wind.z * this.world.wind.speed * 0.72;
    const h = this.world.heli;
    for (let i = 0; i < this.rainSeeds.length; i++) {
      const r = this.rainSeeds[i];
      let dx = wx;
      let dz = wz;
      if (h && h.active) {
        const hx = r.x - h.x;
        const hz = r.z - h.z;
        const hd2 = hx * hx + hz * hz;
        if (hd2 < 289 && hd2 > 0.04) {
          const hd = Math.sqrt(hd2);
          const force = (1 - hd / 17) * 15 * (h.downwash || 0.7);
          dx += (hx / hd) * force;
          dz += (hz / hd) * force;
        }
      }
      r.x += dx * dt;
      r.y -= r.spd * dt;
      r.z += dz * dt;
      if (r.y < 0) {
        r.y = 24 + Math.random() * 4;
        r.x = (Math.random() - 0.5) * this.mapWidth;
        r.z = (Math.random() - 0.5) * this.mapDepth;
      }
      const o = i * 6;
      pos[o] = r.x;
      pos[o + 1] = r.y;
      pos[o + 2] = r.z;
      pos[o + 3] = r.x - dx * 0.032;
      pos[o + 4] = r.y + 0.58; // Fine subtle streaks
      pos[o + 5] = r.z - dz * 0.032;
    }
    this.rainLines.geometry.attributes.position.needsUpdate = true;
  }

  renderTacOverlay() {
    const ctx = this.tacCtx || (this.tacCtx = this.tacCanvas.getContext('2d'));
    const w = this.tacCanvas.width;
    const h = this.tacCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const mapW = this.mapWidth || WORLD_SIZE;
    const mapD = this.mapDepth || WORLD_SIZE;
    const halfX = this.mapHalfX || WORLD_HALF;
    const halfZ = this.mapHalfZ || WORLD_HALF;
    const cellW = w / NOISE_RES;
    const cellH = h / NOISE_RES;
    const g = this.world.noiseGrid;
    for (let gz = 0; gz < NOISE_RES; gz++) {
      for (let gx = 0; gx < NOISE_RES; gx++) {
        const v = g[gz * NOISE_RES + gx];
        if (v < 0.08) continue;
        ctx.fillStyle = `rgba(245, ${Math.round(190 - v * 140)}, 50, ${Math.min(0.62, v * 0.65)})`;
        ctx.fillRect(gx * cellW, gz * cellH, cellW, cellH);
      }
    }

    const toPxX = (val) => ((val + halfX) / mapW) * w;
    const toPxZ = (val) => ((val + halfZ) / mapD) * h;
    const scaleX = w / mapW;

    // Corridor defense lines (A -> B -> C)
    const defLines = this.mapDef?.defenseLines || [];
    if (defLines.length > 0) {
      const curZone = this.world.currentZone || 0;
      for (let i = 0; i < defLines.length; i++) {
        const ln = defLines[i];
        const py = toPxZ(ln.z);
        const breached = i < curZone;
        const active = i === curZone;
        ctx.strokeStyle = breached
          ? 'rgba(255, 76, 62, 0.55)'
          : (active ? 'rgba(82, 249, 187, 0.92)' : 'rgba(255, 196, 86, 0.55)');
        ctx.lineWidth = active ? 3 : 2;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.moveTo(toPxX(-14.5), py);
        ctx.lineTo(toPxX(14.5), py);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // Supply truck path
    const tSpawn = this.mapDef?.truckSpawn || KEY_LOCATIONS.truckSpawn;
    const tStop = this.mapDef?.truckStop || KEY_LOCATIONS.truckStop;
    ctx.strokeStyle = 'rgba(89, 200, 232, 0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(toPxX(tSpawn.x), toPxZ(Math.min(halfZ - 2, tSpawn.z)));
    ctx.lineTo(toPxX(tStop.x), toPxZ(tStop.z));
    ctx.stroke();
    ctx.setLineDash([]);

    // Turret cones
    for (const t of this.world.turrets) {
      ctx.fillStyle = t.ammo > 0 ? 'rgba(88, 227, 140, 0.2)' : 'rgba(235, 77, 61, 0.22)';
      ctx.beginPath();
      ctx.moveTo(toPxX(t.x), toPxZ(t.z));
      ctx.arc(toPxX(t.x), toPxZ(t.z), t.range * scaleX, t.baseAngle - t.arc, t.baseAngle + t.arc);
      ctx.closePath();
      ctx.fill();
    }

    // Mines, Medbays & Drones tactical markers
    for (const mn of (this.world.mines || [])) {
      if (mn.alive === false) continue;
      ctx.fillStyle = mn.armed ? 'rgba(255, 86, 62, 0.92)' : 'rgba(255, 198, 72, 0.8)';
      ctx.beginPath();
      ctx.arc(toPxX(mn.x), toPxZ(mn.z), 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const mb of (this.world.medbays || [])) {
      if (mb.alive === false) continue;
      ctx.strokeStyle = 'rgba(46, 255, 126, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(toPxX(mb.x), toPxZ(mb.z), (mb.radius || 5.2) * scaleX, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const dr of (this.world.drones || [])) {
      if (dr.alive === false) continue;
      ctx.strokeStyle = 'rgba(62, 242, 255, 0.8)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(toPxX(dr.x), toPxZ(dr.z), 4.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const as of (this.world.pendingAirstrikes || [])) {
      ctx.strokeStyle = 'rgba(255, 66, 48, 0.92)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(toPxX(as.x), toPxZ(as.z), (as.radius || 8.6) * scaleX, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Sniper platform coverage rings
    const posts = this.world.sniperPosts || [];
    for (const p of posts) {
      if (p.collapsed) continue;
      ctx.strokeStyle = 'rgba(75, 255, 156, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(toPxX(p.x), toPxZ(p.z), 38 * scaleX, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Generator ring
    const gen = this.mapDef?.generator || KEY_LOCATIONS.generator;
    ctx.strokeStyle = this.world.power.online ? 'rgba(69, 232, 255, 0.8)' : 'rgba(235, 77, 61, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(toPxX(gen.x), toPxZ(gen.z), 15 * scaleX * 3, 0, Math.PI * 2);
    ctx.stroke();

    // Autonomous AI soldier intention lines (color-coded by tactical role/intent)
    const intentColors = {
      rescue: 'rgba(89, 224, 246, 0.88)',
      escort: 'rgba(89, 224, 246, 0.72)',
      protectVip: 'rgba(255, 220, 96, 0.88)',
      revive: 'rgba(255, 92, 92, 0.9)',
      retreat: 'rgba(255, 184, 72, 0.85)',
      retreatZone: 'rgba(255, 156, 62, 0.95)',
      healMedbay: 'rgba(46, 255, 126, 0.92)',
      reload: 'rgba(255, 198, 86, 0.78)',
      resupply: 'rgba(255, 198, 86, 0.78)',
      weld: 'rgba(110, 190, 255, 0.85)',
      power: 'rgba(110, 190, 255, 0.85)',
      barricade: 'rgba(160, 210, 255, 0.75)',
      flank: 'rgba(104, 242, 152, 0.72)',
      cover: 'rgba(88, 227, 140, 0.56)',
      patrol: 'rgba(130, 220, 170, 0.45)',
    };
    ctx.lineWidth = 1.4;
    for (const s of this.world.soldiers) {
      if (!s.alive || s.downed || s.isElevated) continue;
      if (s.intentGoalX === null || s.intentGoalX === undefined || s.intentGoalZ === null || s.intentGoalZ === undefined) continue;
      const dx = s.intentGoalX - s.x;
      const dz = s.intentGoalZ - s.z;
      if (dx * dx + dz * dz < 1.2) continue;
      ctx.strokeStyle = intentColors[s.intent] || 'rgba(88, 227, 140, 0.55)';
      ctx.beginPath();
      ctx.moveTo(toPxX(s.x), toPxZ(s.z));
      ctx.lineTo(toPxX(s.intentGoalX), toPxZ(s.intentGoalZ));
      ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath();
      ctx.arc(toPxX(s.intentGoalX), toPxZ(s.intentGoalZ), 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Upload updated NoiseGrid + turret cones + AI intents to GPU!
    this.tacTex.needsUpdate = true;
  }

  projectToScreen(x, y, z) {
    const v = this.screenPoint.set(x,y,z).project(this.camera);
    if (v.z > 1 || v.z < -1) return null;
    const { x:w, y:h } = this.renderer.getSize(this.screenSize);
    return {
      x: (v.x * 0.5 + 0.5) * w,
      y: (-v.y * 0.5 + 0.5) * h,
    };
  }

  raycastGround(clientX, clientY) {
    const rect = this._domRect || (this._domRect = this.renderer.domElement.getBoundingClientRect());
    this._ndc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this._raycaster.setFromCamera(this._ndc, this.camera);
    if (!this._raycaster.ray.intersectPlane(this._groundPlane, this._rayHit)) return null;
    // Clamp extreme horizon intersections when camera is nearly horizontal (free ground level)
    const limX = Math.max(80, (this.mapHalfX || WORLD_HALF) + 25);
    const limZ = Math.max(80, (this.mapHalfZ || WORLD_HALF) + 25);
    if (Math.abs(this._rayHit.x) > limX || Math.abs(this._rayHit.z) > limZ) return null;
    return this._rayHit;
  }

  resetDynamic(nextWorld = null) {
    if (nextWorld) this.world = nextWorld;
    this.renderer.shadowMap.needsUpdate = true;
    this._restoreHiddenFpvSoldier();

    this.motion = new Motion();
    this.craters.count = this.blood.count = 0;
    this.craters.lastMark = this.blood.lastMark = undefined;

    // Clear dynamic entity maps cleanly
    for (const [, m] of this.soldierMeshes) {
      this.scene.remove(m.grp);
      if (m.laserDot) this.scene.remove(m.laserDot);
      m.dispose();
    }
    this.soldierMeshes.clear();

    this.horde.update([],this.camera);

    for (const [, m] of this.barricadeMeshes) {
      this.scene.remove(m.grp);
      m.dispose();
    }
    this.barricadeMeshes.clear();

    for (const [, m] of this.turretMeshes) {
      this.scene.remove(m.grp);
      m.flashSprite.material.dispose();
    }
    this.turretMeshes.clear();
    if (this.wreckMesh) this.wreckMesh.visible = false;

    for (const [, m] of this.flareMeshes) {
      this.scene.remove(m.grp);
      m.fPool.material.dispose();
      m.spr.material.dispose();
    }
    this.flareMeshes.clear();

    for (const [, m] of this.mineMeshes) {
      this.scene.remove(m.grp);
      m.dispose?.();
    }
    this.mineMeshes.clear();

    for (const [, m] of this.droneMeshes) {
      this.scene.remove(m.grp);
      m.dispose?.();
    }
    this.droneMeshes.clear();

    for (const [, m] of this.medbayMeshes) {
      this.scene.remove(m.grp);
      m.dispose?.();
    }
    this.medbayMeshes.clear();

    for (const [, m] of this.crateMeshes) this.scene.remove(m);
    this.crateMeshes.clear();

    for (const [, m] of this.civMeshes) {
      this.scene.remove(m.grp);
      m.visual?.dispose?.();
    }
    this.civMeshes.clear();

    // Reset pooled VFX
    this.lastSeenExplosionId = 0;
    this.explosionRingMesh.count = 0;
    this.explosionRingMesh.visible = false;
    this.explosionCoreMesh.count = 0;
    this.explosionCoreMesh.visible = false;
    for (const pl of this.explosionFlashPool) pl.intensity = 0;
    for (const pl of this.flashPool) pl.intensity = 0;
    this.acidOrbMesh.count = 0;
    this.acidOrbMesh.visible = false;
    this.acidHaloMesh.count = 0;
    this.acidHaloMesh.visible = false;
    this.screamMesh.count = 0;
    this.screamMesh.visible = false;
    this.debrisMesh.count = 0;
    this.debrisMesh.visible = false;
    this.activeBullets.length = 0;
    this.lastSeenTracerId = 0;
    this.activeCasings.length = 0;
    this.activeVapors.length = 0;
    this.activeContrails.length = 0;
    this.bulletMesh.count = 0;
    this.bulletMesh.visible = false;
    this.bulletWakeMesh.count = 0;
    this.bulletWakeMesh.visible = false;
    this.casingMesh.count = 0;
    this.casingMesh.visible = false;
    this.vaporMesh.count = 0;
    this.vaporMesh.visible = false;
    this.contrailLines.visible = false;
    this.contrailLines.geometry.setDrawRange(0, 0);
    this.rockMesh.count = 0;
    this.rockMesh.visible = false;
    this.fusionMesh.count = 0;
    this.fusionMesh.visible = false;
    this.tankShellMesh.count = 0;
    this.tankShellMesh.visible = false;
    this.flamePoolMesh.count = 0;
    this.flamePoolMesh.visible = false;
    if (this.grenadeMesh) {
      this.grenadeMesh.count = 0;
      this.grenadeMesh.visible = false;
    }
    if (this.airstrikeMarkerMesh) {
      this.airstrikeMarkerMesh.count = 0;
      this.airstrikeMarkerMesh.visible = false;
    }
    for (const entry of (this.lampEntries || [])) {
      entry.root.rotation.y = 0;
      entry.poleWrap.rotation.y = entry.dir > 0 ? 0 : Math.PI;
      entry.pivot.rotation.z = 0;
      entry.wasFallen = false;
      entry.lastFallen = false;
      if (entry.bulb?.material?.color) entry.bulb.material.color.setHex(0xffc872);
      if (entry.pool?.material) entry.pool.material.opacity = 0.24;
    }
    this.focusRingMesh.visible = false;
    if (this.tankMesh) this.tankMesh.grp.visible = false;
    if (this.sniperPlatformMeshes) {
      for (const pm of this.sniperPlatformMeshes.values()) {
        pm.collapseAnim = 0;
        pm.grp.position.set(pm.baseX, 0, pm.baseZ);
        pm.grp.rotation.set(0, 0, 0);
        pm.beacon.material.color.setHex(pm.baseColor);
      }
    }
    for (const entry of this.vehicleEntries) {
      entry.grp.rotation.z = 0;
      entry.grp.position.y = 0;
      entry.lastDamageState = null;
      if (entry.material?.color) entry.material.color.setHex(0xffffff);
      if (entry.trimMaterial?.color) entry.trimMaterial.color.setHex(0xffffff);
    }
    this._lastTacSimTime = -1;
    this._prevPowerOnline = null;

    this.burst.reset();

    if (this.cameraMode === 'fpv') {
      this.setCameraMode('tactical');
    }
  }

  dispose() {
    this.disposed=true;
    window.removeEventListener('resize', this._onResizeBound);
    for (const [, m] of this.soldierMeshes) m.dispose?.();
    for (const [, m] of this.barricadeMeshes) m.dispose?.();
    for (const [, m] of this.turretMeshes) m.flashSprite?.material?.dispose?.();
    for (const [, m] of this.flareMeshes) { m.fPool?.material?.dispose?.(); m.spr?.material?.dispose?.(); }
    for (const [, m] of this.mineMeshes) m.dispose?.();
    for (const [, m] of this.droneMeshes) m.dispose?.();
    for (const [, m] of this.medbayMeshes) m.dispose?.();
    for (const [, m] of this.civMeshes) m.visual?.dispose?.();
    for (const entry of (this.vehicleEntries || [])) entry.disposeBus?.();
    this.soldierMeshes.clear();
    this.barricadeMeshes.clear();
    this.turretMeshes.clear();
    this.flareMeshes.clear();
    this.mineMeshes.clear();
    this.droneMeshes.clear();
    this.medbayMeshes.clear();
    this.civMeshes.clear();
    this.truckTurret?.flashSprite?.material?.dispose?.();
    this.tankMesh?.dispose();
    this.wreckMesh?.dispose();
    this.wreckMesh?.geometry.dispose();
    this.wreckMesh?.material.dispose();
    this.tacTex?.dispose?.();
    this.glowOrange?.dispose?.();
    this.glowWhite?.dispose?.();
    this.glowRed?.dispose?.();
    this.glowGreen?.dispose?.();
    this.glowAmber?.dispose?.();
    this.glowSpark?.dispose?.();
    this.glowBlue?.dispose?.();
    this.glowCyan?.dispose?.();
    this.glowSodium?.dispose?.();
    this.acidTex?.dispose?.();
    this.scorchTex?.dispose?.();
    this.bloodTex?.dispose?.();
    this.flashBeamTex?.dispose?.();
    this.platformTex?.dispose?.();
    this.metroSignTex?.dispose?.();
    this._lampGeo?.dispose?.();
    this._lampMat?.dispose?.();
    this.burst.dispose();
    this.field?.dispose();
    this.ink.dispose();
    this.horde.dispose();
    this.blood.dispose();
    this.craters.dispose();
    this.envTex?.dispose();
    this.renderer?.dispose();
    if (this.renderer?.domElement?.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
