import * as THREE from '../../vendor/three.module.js';
import { GLTFLoader } from '../../vendor/addons/GLTFLoader.js';
import * as SkeletonUtils from '../../vendor/addons/SkeletonUtils.js';

// Only download the assets actually used by this district. MeshKit builds
// the squad, infected, weapons, street lamps and air support locally.
const CHARACTER_SPECS = {
  // Civilian.glb raw forward in gltf.scene is +Z (verified via Eye/Eyebrows avg Z=+0.144/+0.156, FootL_end Z=+0.239).
  // rotY: +Math.PI/2 rotates local +Z to +X so vis.root matches squad.js/horde.js (grp.rotation.y = -pose.angle).
  civilian: { file: 'Civilian.glb', rotY: Math.PI / 2, height: 1.75, tris: 6206 },
};

const VEHICLE_SPECS = {
  police: { file: 'police.glb', rotY: Math.PI, size: [2.04, 1.58, 4.45], tris: 2304 },
  taxi: { file: 'taxi.glb', rotY: Math.PI, size: [2.00, 1.66, 4.35], tris: 2072 },
  suv: { file: 'suv.glb', rotY: Math.PI, size: [2.14, 1.78, 4.55], tris: 2474 },
  van: { file: 'van.glb', rotY: Math.PI, size: [2.20, 2.02, 5.15], tris: 2082 },
  sedan: { file: 'sedan.glb', rotY: Math.PI, size: [1.96, 1.50, 4.25], tris: 2032 },
  truck: { file: 'truck.glb', rotY: Math.PI, size: [2.28, 2.15, 5.80], tris: 2082 },
  ambulance: { file: 'ambulance.glb', rotY: Math.PI, size: [2.28, 2.52, 5.55], tris: 2804 },
  firetruck: { file: 'firetruck.glb', rotY: Math.PI, size: [2.42, 2.65, 6.45], tris: 2767 },
};

const PROP_SPECS = {
  trafficlight: { file: 'TrafficLight.glb', rotY: 0, height: 5.2, tris: 352 },
  stop: { file: 'Sign_Stop.glb', rotY: 0, height: 2.75, tris: 300 },
  propane: { file: 'PropaneTank.glb', rotY: 0, height: 1.22, tris: 516 },
  firstaid: { file: 'FirstAidKit.glb', rotY: Math.PI / 2, height: 0.48, tris: 754 },
  ac: { file: 'AC.glb', rotY: Math.PI / 2, height: 0.95, tris: 946 },
};

const _AXIS_X = new THREE.Vector3(1, 0, 0);
const _AXIS_Z = new THREE.Vector3(0, 0, 1);
const _TMP_Q1 = new THREE.Quaternion();
const _TMP_Q2 = new THREE.Quaternion();
const _TMP_Q3 = new THREE.Quaternion();

const _TMP_Q4 = new THREE.Quaternion();
const _TMP_V1 = new THREE.Vector3();

/**
 * Aplica una rotación alrededor de un eje definido en el espacio LOCAL de `spaceRoot`
 * (el `clone` del GLB antes de `wrap.rotation.y` / `root.rotation.y`).
 * Así la pose es 100% invariante a hacia dónde mire el personaje en el mundo.
 */
function rotateBoneInSpace(bone, spaceAxis, angle, spaceRoot) {
  if (!bone || !bone.parent || !spaceRoot || Math.abs(angle) < 1e-5) return;
  spaceRoot.getWorldQuaternion(_TMP_Q4);
  _TMP_V1.copy(spaceAxis).applyQuaternion(_TMP_Q4).normalize();
  bone.parent.getWorldQuaternion(_TMP_Q1);
  _TMP_Q2.setFromAxisAngle(_TMP_V1, angle);
  _TMP_Q3.copy(_TMP_Q1).invert().multiply(_TMP_Q2).multiply(_TMP_Q1);
  bone.quaternion.premultiply(_TMP_Q3);
}

function findBonesByName(root, names) {
  const out = {};
  const set = new Set(names);
  root.traverse((obj) => {
    if (obj.isBone && set.has(obj.name)) {
      out[obj.name] = obj;
    }
  });
  return out;
}

const QUAT_BONE_NAMES = [
  'Hips', 'Abdomen', 'Torso', 'Chest', 'Neck', 'Head',
  'UpperArmL', 'UpperArmR', 'LowerArmL', 'LowerArmR',
  'UpperLegL', 'UpperLegR', 'LowerLegL', 'LowerLegR',
];

function captureRestQuats(bones) {
  const rest = {};
  for (const [k, b] of Object.entries(bones)) {
    rest[k] = b.quaternion.clone();
  }
  return rest;
}

function restoreRestQuats(bones, rest) {
  for (const [k, q] of Object.entries(rest)) {
    if (bones[k]) bones[k].quaternion.copy(q);
  }
}

export class ModelLibrary {
  constructor(basePath = './vendor/models/') {
    this.basePath = basePath.endsWith('/') ? basePath : `${basePath}/`;
    this.loader = new GLTFLoader();
    this.ready = false;
    this.loadingPromise = null;
    this.loaded = new Map(); // key -> { gltf, scale, offset, rawSize, rotY, normSize, tris, kind }
    this.failed = new Map();


    this.stats = {
      totalFiles: 0,
      loadedCount: 0,
      failedCount: 0,
      orientations: {
        characters: '+X',
        vehicles: '-Z',
        props: '+X',
      },
    };
  }

  async loadAll(onProgress) {
    if (this.loadingPromise) return this.loadingPromise;

    const entries = [
      ...Object.entries(CHARACTER_SPECS).map(([key, spec]) => ({ key, kind: 'character', spec })),
      ...Object.entries(VEHICLE_SPECS).map(([key, spec]) => ({ key, kind: 'vehicle', spec })),
      ...Object.entries(PROP_SPECS).map(([key, spec]) => ({ key, kind: 'prop', spec })),
    ];

    this.stats.totalFiles = entries.length;
    let done = 0;

    this.loadingPromise = Promise.all(
      entries.map(async ({ key, kind, spec }) => {
        const url = this.basePath + spec.file;
        try {
          const gltf = await this.loader.loadAsync(url);
          const root = gltf.scene;
          root.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(root);
          const rawSize = box.getSize(new THREE.Vector3());
          const rawCenter = box.getCenter(new THREE.Vector3());

          let scaleVec = new THREE.Vector3(1, 1, 1);
          if (kind === 'vehicle' && spec.size) {
            scaleVec.set(
              spec.size[0] / Math.max(0.001, rawSize.x),
              spec.size[1] / Math.max(0.001, rawSize.y),
              spec.size[2] / Math.max(0.001, rawSize.z)
            );
          } else if (spec.height) {
            const s = spec.height / Math.max(0.001, rawSize.y);
            scaleVec.setScalar(s);
          } else if (spec.length) {
            const maxHoriz = Math.max(rawSize.x, rawSize.z, 0.001);
            const s = spec.length / maxHoriz;
            scaleVec.setScalar(s);
          }

          const offset = new THREE.Vector3(
            -rawCenter.x * scaleVec.x,
            -box.min.y * scaleVec.y,
            -rawCenter.z * scaleVec.z
          );

          this._tuneSourceMaterials(kind, root);

          const normSize = new THREE.Vector3(
            rawSize.x * scaleVec.x,
            rawSize.y * scaleVec.y,
            rawSize.z * scaleVec.z
          );

          this.loaded.set(key, {
            key,
            kind,
            spec,
            gltf,
            scale: scaleVec,
            offset,
            rawSize,
            normSize,
            rotY: spec.rotY || 0,
            tris: spec.tris || 0,
          });
          this.stats.loadedCount++;
        } catch (err) {
          this.failed.set(key, String(err));
          this.stats.failedCount++;
          console.warn(`[ModelLibrary] Fallo cargando ${spec.file}, se usará fallback procedural:`, err);
        } finally {
          done++;
          if (typeof onProgress === 'function') {
            try { onProgress(done, entries.length, key); } catch { /* noop */ }
          }
        }
      })
    ).then(() => {
      this.ready = true;
      return this.stats;
    });

    return this.loadingPromise;
  }

  _tuneSourceMaterials(kind, root) {
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        if (kind === 'vehicle') {
          m.roughness = 0.48;
          m.metalness = 0.24;
        } else if (kind === 'character') {
          const mn = (m.name || '').toLowerCase();
          if (mn.includes('visor') || mn.includes('glass')) {
            m.roughness = 0.18;
            m.metalness = 0.72;
          } else {
            m.roughness = Math.max(m.roughness ?? 0.5, 0.74);
            m.metalness = Math.min(m.metalness ?? 0.2, 0.14);
          }
          // Los vecinos comparten tonos planos y capa de contorno con el pelotón.
          m.onBeforeCompile = shader => {
            shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
              float light=dot(normal,normalize(vec3(-.3,.82,.4)));
              vec3 tone=mix(vec3(.4,.46,.7),vec3(.95,.92,.92),smoothstep(-.04,.03,light));
              outgoingLight=min(outgoingLight,vec3(1.15))*.4+diffuseColor.rgb*tone*.8;
              #include <opaque_fragment>
              gl_FragColor.a=.5;
            `);
          };
        }
      }
    });
  }

  _wrapNormalized(entry, cloneScene) {
    const inner = cloneScene;
    inner.scale.copy(entry.scale);
    inner.position.copy(entry.offset);
    const wrap = new THREE.Group();
    wrap.add(inner);
    wrap.rotation.y = entry.rotY;
    return { wrap, inner };
  }

  createVehicleVisual(type) {
    const spec = VEHICLE_SPECS[type] || VEHICLE_SPECS.sedan;
    const entry = this.loaded.get(type);
    const root = new THREE.Group();

    if (entry) {
      const clone = entry.gltf.scene.clone(true);
      clone.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      const { wrap } = this._wrapNormalized(entry, clone);
      root.add(wrap);
      return {
        root,
        size: { x: spec.size[0], y: spec.size[1], z: spec.size[2] },
        isGLB: true,
      };
    }
    return null;
  }

  createCivilianVisual() {
    const entry = this.loaded.get('civilian');
    if (!entry) return null;
    const spaceRoot = SkeletonUtils.clone(entry.gltf.scene);
    spaceRoot.traverse(o => { if (o.isMesh) o.castShadow = false; });
    // _wrapNormalized applies entry.rotY (+Math.PI/2), turning Civilian.glb raw +Z forward into +X local.
    const { wrap: root } = this._wrapNormalized(entry, spaceRoot);
    root.rotation.y = Math.PI / 2;
    root.updateMatrixWorld(true);
    const bones = findBonesByName(spaceRoot, QUAT_BONE_NAMES);
    const restQuats = captureRestQuats(bones);
    const updateAnim = (moving, speed, dt, phase) => {
      restoreRestQuats(bones, restQuats);
      const sw = moving ? Math.sin(phase) * 0.45 : 0;
      rotateBoneInSpace(bones.UpperArmR, _AXIS_Z, 1.22, spaceRoot);
      rotateBoneInSpace(bones.UpperArmR, _AXIS_X, -sw * 0.6, spaceRoot);
      rotateBoneInSpace(bones.UpperArmL, _AXIS_Z, -1.22, spaceRoot);
      rotateBoneInSpace(bones.UpperArmL, _AXIS_X, sw * 0.6, spaceRoot);
      rotateBoneInSpace(bones.UpperLegL, _AXIS_X, -sw, spaceRoot);
      rotateBoneInSpace(bones.UpperLegR, _AXIS_X, sw, spaceRoot);
    };
    return { root, forwardAxis: '+X', updateAnim, dispose() {
      spaceRoot.traverse(o => o.skeleton?.dispose());
    }};
  }

  createPropVisual(name) {
    const spec = PROP_SPECS[name];
    const entry = spec ? this.loaded.get(name) : null;
    const root = new THREE.Group();

    if (entry) {
      let hasSkin = false;
      entry.gltf.scene.traverse((o) => { if (o.isSkinnedMesh) hasSkin = true; });
      const clone = hasSkin ? SkeletonUtils.clone(entry.gltf.scene) : entry.gltf.scene.clone(true);
      clone.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = name !== 'firstaid';
          o.receiveShadow = true;
        }
      });
      const { wrap } = this._wrapNormalized(entry, clone);
      root.add(wrap);
      return {
        root,
        size: { x: entry.normSize.x, y: entry.normSize.y, z: entry.normSize.z },
        isGLB: true,
      };
    }
    return null;
  }
}
