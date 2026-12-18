import * as THREE from '../../vendor/three.module.js';
import { MeshKit } from './meshKit.js';

// Entirely rigid sets only. Keep the little warning lights separate from the
// three-dimensional steelwork, so each tower can still signal independently.
export function packSteel(group, steel, rail) {
  const kit = new MeshKit();
  for (const mesh of group.children.slice()) {
    if (mesh.material!==steel && mesh.material!==rail) continue;
    mesh.updateMatrix();
    const local=mesh.geometry.clone().applyMatrix4(mesh.matrix);
    kit.add(local,mesh.material.color);
    local.dispose();
    mesh.removeFromParent();
  }
  const tower=kit.mesh(new THREE.MeshStandardMaterial({vertexColors:true,metalness:.45,roughness:.5}));
  tower.name='Estructura de observación';
  group.add(tower);
}

// GLTFLoader clones refer to the same geometry and paint. Batch by both
// identities so UVs, textures, normals, groups and original colours survive.
export function instanceFixtures(view) {
  const groups = new Map();
  for(const entry of [...view.stopSignSlots,...view.propaneSlots,...view.firstAidSlots,...view.acSlots]) {
    const root=entry.slot;
    root.updateWorldMatrix(true,true);
    root.traverseVisible(mesh=>{
      if(!mesh.isMesh || mesh.isSkinnedMesh || mesh.isInstancedMesh || Array.isArray(mesh.material)) return;
      const key=mesh.geometry.id+'-'+mesh.material.id;
      if(!groups.has(key)) groups.set(key,[]);
      groups.get(key).push(mesh);
    });
  }
  for(const meshes of groups.values()) {
    if(meshes.length<2) continue;
    const source=meshes[0];
    const batch = new THREE.InstancedMesh(source.geometry,source.material,meshes.length);
    batch.name='Mobiliario · '+source.name;
    batch.castShadow=source.castShadow;
    batch.receiveShadow=source.receiveShadow;
    for(const [i,mesh] of meshes.entries()) {
      batch.setMatrixAt(i,mesh.matrixWorld);
      mesh.removeFromParent();
    }
    view.scene.add(batch);
  }
}
