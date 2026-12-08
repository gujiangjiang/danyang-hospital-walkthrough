import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function batch(group) { batchPhases(group, false).next(); }

export function* batchPhases(group, incremental) {
  group.updateMatrixWorld(true);
  const bins = new Map();
  const remove = [];
  const p = new THREE.Vector3();
  const inverse = group.matrixWorld.clone().invert();
  group.traverse(mesh => {
    if (!mesh.isMesh || Array.isArray(mesh.material) || mesh.userData.keepSeparate) return;
    const mat = mesh.material;
    // Open glass panes retain independent depth sorting. Other opaque models
    // are batched spatially so entire rooms can be culled by the renderer.
    if (mat.transparent && !mat.mergeOK) return;
    const local = new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
    p.setFromMatrixPosition(local);
    const key = `${mat.id}:${Math.floor(p.x / 11)}:${Math.floor(p.z / 11)}`;
    if (!bins.has(key)) bins.set(key, { mat, meshes: [] });
    bins.get(key).meshes.push({ mesh, local });
  });
  let processed = 0;
  for (const { mat, meshes } of bins.values()) {
    if (meshes.length < 2) continue;
    if (incremental && processed++ % 5 === 0) yield;
    // Preserve shared vertices instead of expanding every indexed box/cylinder
    // into independent triangle vertices. Mixed inputs need a trivial index.
    const geometries = meshes.map(({ mesh, local }) => {
      const geo = mesh.geometry.clone();
      if (!geo.index) {
        const count = geo.attributes.position.count;
        const index = count > 65535 ? new Uint32Array(count) : new Uint16Array(count);
        for (let i = 0; i < count; i++) index[i] = i;
        geo.setIndex(new THREE.BufferAttribute(index, 1));
      }
      geo.applyMatrix4(local);
      for (const attr of Object.keys(geo.attributes)) {
        if (!['position', 'normal', 'uv'].includes(attr)) geo.deleteAttribute(attr);
      }
      return geo;
    });
    const merged = mergeGeometries(geometries);
    geometries.forEach(geo => geo.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.renderOrder = mat.userData.order || 0;
    if (import.meta.env?.DEV) {
      let triangle = 0;
      const fittings = [];
      for (const { mesh: source } of meshes) {
        const count = (source.geometry.index?.count ?? source.geometry.attributes.position.count) / 3;
        if (source.userData.glazingFitting) fittings.push({ start: triangle, end: triangle + count,
          name: source.userData.glazingFitting });
        for (const fitting of source.userData.glazingFittings ?? [])
          fittings.push({ ...fitting, start: triangle + fitting.start, end: triangle + fitting.end });
        triangle += count;
      }
      if (fittings.length) mesh.userData.glazingFittings = fittings;
    }
    group.add(mesh);
    remove.push(...meshes.map(entry => entry.mesh));
  }
  remove.forEach(mesh => mesh.removeFromParent());
}
