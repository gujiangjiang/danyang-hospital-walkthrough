import ward from '../../../../src/data/generated/ward-structure.json';

// Probe the actual batched surfaces, including the outer half of each jamb.
// Mid-span reveal checks cannot detect a short cap or two coplanar corner faces.
export async function checkFrameCorners(h, THREE, { structure = true } = {}) {
  const { span } = await import('../../shared/scene-geometry.mjs');
  const { clinicalOpening } = await import('../../../../src/building/clinical/layout.js');
  const { doorDesign, doorRoom } = await import('../../../../src/building/openings/door-specs.js');
  const { finish } = await import('../../../../src/render/materials/finishes.js');
  const counts = { doors: 0, windows: 0, glazedLeaves: 0, stairDoors: 0, towerWindows: 0, surfaceRays: 0 };
  h.scene.updateMatrixWorld(true);
  const meshes = (root, material) => {
    const result = []; root.traverse(o => { if (o.isMesh && o.material === material) result.push(o); }); return result;
  };
  const surface = (objects, at, normal, label) => {
    const hits = new THREE.Raycaster(at.clone().addScaledVector(normal, .06), normal.clone().negate(), 0, .062)
      .intersectObjects(objects, false).filter(hit => Math.abs(hit.distance - .06) < .001);
    if (hits.length !== 1) throw new Error(`门窗框接头表面不连续或重复：${label} / ${hits.length}`);
    counts.surfaceRays++;
  };
  for (const b of h.built) {
    const doorFrames = meshes(b.group, finish.doorFrame), windowFrames = meshes(b.group, finish.frame);
    for (const item of b.floor.doors) {
      const edge = span(item.a, item.b), clinical = clinicalOpening(b.floor, item);
      const high = item.height ?? (['auto', 'entrance'].includes(item.type) ? 2.10 : edge.length > 1.56 ? 2.30 : 2.22);
      const glazed = item.glazed && item.type !== 'auto'
        && doorDesign(b.floor, item, edge, doorRoom(b.floor, item, edge).room).kind !== 'shaft';
      if (item.medicalSlide && clinical?.polygons) {
        // Clinical sliders use the independent surface-mounted seal; their
        // deep original reveals are now finished as wall, not solid metal.
        const { face } = item.medicalSlide, depth = item.depth / 2;
        for (const side of [-1, 1]) for (const inset of [-1, 1]) for (const normal of [-1, 1]) {
          const along = side * (edge.length / 2 + inset * .0081);
          const offset = face * (depth + (normal === face ? .012 : 0));
          surface(doorFrames, new THREE.Vector3(edge.x + edge.dx * along - edge.dz * offset,
            b.floor.y + high + .0121, edge.z + edge.dz * along + edge.dx * offset),
            new THREE.Vector3(-edge.dz * normal, 0, edge.dx * normal), `${b.floor.id}F/横拉门薄框`);
        }
        counts.doors++;
        continue;
      }
      const head = item.type === 'auto' ? 2.664 : glazed ? Math.min(b.floor.ceiling - .19, 4.21) - .016 : high + .016;
      for (const side of [-1, 1]) {
        const jamb = clinical?.jambs[side < 0 ? 0 : 1];
        const near = (jamb?.near ?? clinical?.near ?? -(item.depth || .18) / 2) - .0055;
        const far = (jamb?.far ?? clinical?.far ?? (item.depth || .18) / 2) + .0055;
        for (const face of [-1, 1]) for (const outside of clinical?.polygons ? [1] : [-1, 1]) {
          const along = side * (edge.length / 2 + outside * .0081), depth = face < 0 ? near : far;
          const at = new THREE.Vector3(edge.x + edge.dx * along - edge.dz * depth,
            b.floor.y + head, edge.z + edge.dz * along + edge.dx * depth);
          surface(doorFrames, at, new THREE.Vector3(-edge.dz * face, 0, edge.dx * face),
            `${b.floor.id}F/门/${edge.x},${edge.z}/${side},${face},${outside}`);
        }
      }
      counts.doors++;
    }
    b.group.traverse(glass => {
      if (glass.userData.architecturalGlass) {
        const frame = glass.parent.userData.glazingAssembly, width = glass.scale.x + .04;
        for (const side of [-1, 1]) for (const end of [-1, 1]) for (const inset of [-1, 1]) for (const face of [-1, 1]) {
          const at = glass.localToWorld(new THREE.Vector3((side * (width / 2 + inset * .0101)) / glass.scale.x,
            ((end < 0 ? frame.low + .0231 : frame.high - .0221) - glass.position.y) / glass.scale.y,
            face * frame.frameDepth / 2));
          surface(windowFrames, at, glass.getWorldDirection(new THREE.Vector3()).multiplyScalar(face),
            `${b.floor.id}F/窗/${frame.index}/${side},${end},${inset},${face}`);
        }
        counts.windows++;
      }
      if (glass.userData.doorGlass === 'leaf') {
        const leaf = glass.parent, width = glass.scale.x + .072, height = glass.scale.y + .095;
        for (const x of [-1, 1]) for (const y of [.0221, height - .0221]) for (const face of [-1, 1]) {
          const at = leaf.localToWorld(new THREE.Vector3(x * (width / 2 - .0121), y, face * .028));
          surface(doorFrames, at, new THREE.Vector3(0, 0, face).transformDirection(leaf.matrixWorld), '玻璃门扇框');
        }
        counts.glazedLeaves++;
      }
    });
  }
  if (!structure) return counts;
  h.scene.traverse(door => {
    if (!door.name.endsWith('外门（预留锁定）')) return;
    const frames = meshes(door, finish.doorFrame);
    for (const side of [-1, 1]) for (const inset of [-1, 1]) for (const y of [2.11, 2.14]) for (const face of [-1, 1]) {
      const at = door.localToWorld(new THREE.Vector3(side * (.525 + inset * .0101), y, .02 + face * .0475));
      surface(frames, at, new THREE.Vector3(0, 0, face).transformDirection(door.matrixWorld), door.name);
    }
    counts.stairDoors++;
  });
  if (counts.stairDoors !== 5) throw new Error('预留楼梯门框检查覆盖不完整');
  const frameMeshes = [];
  // The facade is batched across storeys; original floor groups are empty.
  h.facade.traverse(o => { if (o.isMesh && o.material.name === '塔楼窗框') frameMeshes.push(o); });
  for (const profile of ward.profiles) for (const floor of profile.floors) {
    if (floor === 0) continue;
    for (const w of profile.windows) {
      const edge = span(w.a, w.b);
      for (const side of [-1, 1]) for (const y of [w.sill, w.head]) for (const inset of [-1, 1]) for (const face of [-1, 1]) {
        const along = side * (edge.length / 2 + inset * .0121), depth = -.10 + face * .045;
        const at = new THREE.Vector3(edge.x + edge.dx * along - edge.dz * depth,
          (floor - 1) * 4.5 + y + .0071, edge.z + edge.dz * along + edge.dx * depth);
        surface(frameMeshes, at, new THREE.Vector3(-edge.dz * face, 0, edge.dx * face), `${floor}F/塔楼窗框`);
      }
      counts.towerWindows++;
    }
  }
  return counts;
}
