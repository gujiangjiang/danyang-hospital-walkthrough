import ward from '../../../../src/data/generated/ward-structure.json';

// The outer and inner faces are read from 建筑15 CURTWALL17940/17941/17947/17948
// and the 17922 return. The probes do not derive the target from frame metadata.
function checkSillCorners(world, THREE, finish) {
  const meshes = [];
  world.group.traverseVisible(o => {
    if (o.isMesh && !o.material.transparent) meshes.push(o);
  });
  let rays = 0;
  const lines = [
    { points: [[11.2903, 17.1619], [11.8067, 16.6497], [15.7395, 16.6497], [15.7395, 17.5175]],
      ys: [.046, .427, .883], skirting: true },
    { points: [[15.5575, 17.5175], [15.5575, 16.8275], [11.8829, 16.8275], [11.4173, 17.2889]],
      ys: [.046, .427, .883], skirting: true },
    // 大型输液库南侧外角 CURTWALL17836/17916、北侧内角 17832/17912。
    { points: [[18.5885, 23.292], [18.5885, 25.2687], [16.798, 25.2687]], ys: [.032, .071] },
    { points: [[18.4107, 21.713], [18.4107, 21.5688], [16.891, 21.5688]], ys: [.032, .071] },
  ];
  for (const { points, ys, skirting } of lines) for (let i = 1; i < points.length - 1; i++) {
    const [x, z] = points[i];
    for (const [j, sign] of [[i - 1, -1], [i + 1, 1]]) {
      const dx = points[j][0] - x, dz = points[j][1] - z, len = Math.hypot(dx, dz);
      const toward = new THREE.Vector3(dx / len, 0, dz / len);
      const normal = new THREE.Vector3(toward.z * sign, 0, -toward.x * sign);
      for (const offset of [.0067, .0227, .0517]) for (const y of ys) {
        const expected = new THREE.Vector3(x, world.floor.y + y, z).addScaledVector(toward, offset);
        const from = expected.clone().addScaledVector(normal, .017);
        const hits = new THREE.Raycaster(from, normal.clone().negate(), 0, .023).intersectObjects(meshes, false);
        if (!hits[0] || Math.abs(hits[0].distance - .017) > .003
          || skirting && y < .1 && hits[0].object.material !== finish.skirting)
          throw new Error('窗下墙或踢脚未接齐CAD转角：' + [x, z, y, j, offset]);
        rays++;
      }
      const inside = new THREE.Vector3(x, 0, z).addScaledVector(toward, .025).addScaledVector(normal, -.010);
      if (world.collision.clear(inside.x, inside.z, 0, false))
        throw new Error('窗台转角未同步行走碰撞：' + [x, z]);
    }
  }
  return rays;
}

// Probe the actual batched surfaces, including the outer half of each jamb.
// Mid-span reveal checks cannot detect a short cap or two coplanar corner faces.
export async function checkFrameCorners(h, THREE, { structure = true } = {}) {
  const { span } = await import('../../shared/scene-geometry.mjs');
  const { clinicalOpening } = await import('../../../../src/building/clinical/layout.js');
  const { doorDesign, doorRoom } = await import('../../../../src/building/openings/door-specs.js');
  const { finish } = await import('../../../../src/render/materials/finishes.js');
  const counts = { doors: 0, windows: 0, samplingWindows: 0, miteredEnds: 0,
    glazedLeaves: 0, stairDoors: 0, towerWindows: 0, surfaceRays: 0, sillCornerRays: 0 };
  h.scene.updateMatrixWorld(true);
  const meshes = (root, material) => {
    const result = []; root.traverseVisible(o => { if (o.isMesh && o.material === material) result.push(o); }); return result;
  };
  const surface = (objects, at, normal, label, expected = 1) => {
    const hits = new THREE.Raycaster(at.clone().addScaledVector(normal, .06), normal.clone().negate(), 0, .062)
      .intersectObjects(objects, false).filter(hit => Math.abs(hit.distance - .06) < .001);
    if (hits.length !== expected) throw new Error(`门窗框接头缺失、重复或越界：${label} / ${hits.length}`);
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
        const shared = item.sharedJamb === (side < 0 ? 'a' : 'b');
        const jamb = clinical?.jambs[side < 0 ? 0 : 1];
        const near = (jamb?.near ?? clinical?.near ?? -(item.depth || .18) / 2) - .0055;
        const far = (jamb?.far ?? clinical?.far ?? (item.depth || .18) / 2) + .0055;
        for (const face of [-1, 1]) for (const outside of clinical?.polygons ? [1] : [-1, 1]) {
          const along = side * (edge.length / 2 + outside * .0081), depth = face < 0 ? near : far;
          const at = new THREE.Vector3(edge.x + edge.dx * along - edge.dz * depth,
            b.floor.y + head, edge.z + edge.dz * along + edge.dx * depth);
          const normal = new THREE.Vector3(-edge.dz * face, 0, edge.dx * face);
          const label = `${b.floor.id}F/门/${edge.x},${edge.z}/${side},${face},${outside}`;
          const expected = shared && outside > 0 ? 0 : 1;
          surface(doorFrames, at, normal, label, expected);
          if (shared) {
            at.y = b.floor.y + high / 2;
            surface(doorFrames, at, normal, label + '/共用立框', expected);
          }
        }
      }
      counts.doors++;
    }
    let samplingWindows = 0, miteredEnds = 0;
    b.group.traverseVisible(glass => {
      const kind = glass.userData.architecturalGlass?.kind;
      if (kind === 'window' || kind === 'partition') {
        const frame = glass.parent.userData.glazingAssembly, width = glass.scale.x + .04;
        if (!frame) throw new Error(`${b.floor.id}F 缺少窗框总成：${glass.name}`);
        miteredEnds += Object.keys(frame.miter ?? {}).length;
        const along = new THREE.Vector3(1, 0, 0).transformDirection(glass.matrixWorld);
        for (const side of [-1, 1]) for (const end of [-1, 1]) for (const inset of [-1, 1]) for (const face of [-1, 1]) {
          const y = end < 0 ? frame.low + .0231 : frame.high - .0221;
          const joint = (side < 0 ? frame.miter?.start : frame.miter?.end)?.[face < 0 ? 0 : 1];
          const shared = frame.sharedJamb === (side < 0 ? 'a' : 'b');
          const at = joint
            ? glass.parent.localToWorld(new THREE.Vector3(joint[0], y, joint[1]))
              .addScaledVector(along, -side * (inset < 0 ? .0031 : .0171))
            : glass.localToWorld(new THREE.Vector3((side * (width / 2 + inset * .0101)) / glass.scale.x,
              (y - glass.position.y) / glass.scale.y, face * frame.frameDepth / 2));
          const normal = glass.getWorldDirection(new THREE.Vector3()).multiplyScalar(face);
          const label = `${b.floor.id}F/窗/${frame.index}/${side},${end},${inset},${face}`;
          const expected = shared && inset > 0 ? 0 : 1;
          surface(windowFrames, at, normal, label, expected);
          if (shared) {
            at.y = b.floor.y + (frame.low + frame.high) / 2;
            surface(windowFrames, at, normal, label + '/共用立框', expected);
          }
          if (joint && inset < 0) {
            // Verify the exposed post also reaches the same corner line.
            at.y = b.floor.y + (end < 0 ? frame.low + .14 : frame.high - .13);
            surface(windowFrames, at, glass.getWorldDirection(new THREE.Vector3()).multiplyScalar(face),
              `${b.floor.id}F/斜拼竖框/${frame.index}/${side},${end},${face}`);
          }
        }
        counts.windows++;
      }
      if (kind === 'sampling') {
        const bay = glass.parent, window = bay.userData.samplingWindow;
        if (!window) throw new Error('缺少采血窗的专用框体');
        // The upper glass half has rails inset between deeper outer jambs.
        const height = [window.glassBottom + .015, glass.position.y + glass.scale.y / 2 + .015];
        for (const side of [-1, 1]) for (const y of height) for (const face of [-1, 1]) {
          for (const [offset, depth] of [[-.0121, .0305], [.0265, .0345]]) {
            const at = bay.localToWorld(new THREE.Vector3(side * (glass.scale.x / 2 + offset), y, face * depth));
            surface(windowFrames, at, new THREE.Vector3(0, 0, face).transformDirection(bay.matrixWorld),
              `${b.floor.id}F/采血窗/${window.number}/${side},${y},${face}`);
          }
        }
        samplingWindows++;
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
    const frames = [...b.floor.windows, ...(b.floor.glassPartitionFrames ?? [])];
    if (samplingWindows !== b.floor.windows.filter(w => w.type === 'sampling').length
      || miteredEnds !== frames.reduce((count, w) => count + Object.keys(w.frameCorners ?? {}).length, 0))
      throw new Error(`${b.floor.id}F 采血窗或斜拼框检查覆盖不完整`);
    if (b.floor.id === 2) counts.sillCornerRays += checkSillCorners(b, THREE, finish);
    counts.samplingWindows += samplingWindows;
    counts.miteredEnds += miteredEnds;
  }
  if (!structure) return counts;
  h.scene.traverse(door => {
    if (!door.userData.lockedAccess?.name.includes('楼梯间出口')) return;
    const frames = meshes(door, finish.doorFrame);
    for (const side of [-1, 1]) for (const inset of [-1, 1]) for (const y of [2.11, 2.14]) for (const face of [-1, 1]) {
      const at = door.localToWorld(new THREE.Vector3(side * (.525 + inset * .0101), y, .02 + face * .0475));
      surface(frames, at, new THREE.Vector3(0, 0, face).transformDirection(door.matrixWorld), door.name);
    }
    counts.stairDoors++;
  });
  if (counts.stairDoors !== 29) throw new Error('楼梯出口门框检查覆盖不完整');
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
