// Independent observations from the annotated CAD, checked in the built scene.
export function checkAllGlazing(h, THREE, source) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const distance = (p, a, b) => {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t);
  };
  const inside = (p, polygon, margin = .003) => {
    let contained = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const a = polygon[i], b = polygon[j];
      if (distance(p, a, b) <= margin) return true;
      if ((a[1] > p[1]) !== (b[1] > p[1])
        && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) contained = !contained;
    }
    return contained;
  };
  const counts = { windows: 0, serviceWindows: 0, glassPartitions: 0, addedFireWindows: 0,
    sightlines: 0, samplingRays: 0, clearSightlines: 0, retainedJunctionHits: 0, radiationClosureHits: 0,
    furnitureHits: 0, clinicalEquipmentHits: 0 };
  const junctions = new Set(), furnishings = new Set();
  h.scene.updateMatrixWorld(true);
  for (const b of h.built) {
    const furniture = b.group.children.find(o => o.userData.furnitureClearance).userData.furnitureClearance.placed;
    const allowed = [...source.junctions, ...(source.continuousPiers ?? [])].filter(r => r.floor === b.floor.id);
    const closures = source.radiationClosures.filter(r => r.floor === b.floor.id);
    const scan = (a, end, type, label, partition = false, single = false, corners) => {
      const length = Math.hypot(end[0] - a[0], end[1] - a[1]);
      const dx = (end[0] - a[0]) / length, dz = (end[1] - a[1]) / length, nx = -dz, nz = dx;
      const panes = single ? 1 : Math.max(1, Math.ceil(length / (type === 'glass' ? 1.38 : 1.30)));
      for (let i = 0; i < panes; i++) for (const fraction of [.2, .5, .8]) {
        // On a short angled return a shallow cross-ray can hit the ordinary
        // mitred post even beyond its glass-axis intersection. The frame
        // corner audit probes the post itself; these rays sample open glass.
        const start = length * i / panes + (i === 0 && corners?.a ? .085 : 0);
        const stop = length * (i + 1) / panes - (i === panes - 1 && corners?.b ? .085 : 0);
        const offset = start + (stop - start) * fraction;
        const t = offset / length, x = a[0] + dx * offset, z = a[1] + dz * offset;
        for (const y of [1.4, 1.7, 2.1]) for (const side of [-1, 1]) {
          // Cover the whole outer/inner assembly and nearby backing, including
          // the 330mm-offset north fire windows. Stay above sill/manifest bands.
          const hits = new THREE.Raycaster(new THREE.Vector3(x + nx * .43 * side, b.floor.y + y, z + nz * .43 * side),
            new THREE.Vector3(-nx * side, 0, -nz * side), 0, .86).intersectObject(b.group, true);
          const context = [b.floor.id, label, t.toFixed(3), y, side].join('/');
          assert(hits.some(hit => hit.object.material.transparent), 'Missing glass surface: ' + context);
          let opaque = false;
          for (const hit of hits.filter(hit => !hit.object.material.transparent)) {
            const p = [hit.point.x, hit.point.z], color = hit.object.material.color?.getHexString();
            const closure = closures.find(r => p[0] >= r.bounds[0] - .003 && p[0] <= r.bounds[2] + .003
              && p[1] >= r.bounds[1] - .003 && p[1] <= r.bounds[3] + .003);
            const junction = allowed.find(r => r.edges.some(([a, b]) => distance(p, a, b) < .035));
            if (closure) {
              counts.radiationClosureHits++;
            } else if (['f3f1ea', 'e4dfd2', 'e0e8de'].includes(color)) {
              assert(closure || junction, 'Unreviewed opaque wall behind glass: ' + context + ' at ' + p);
              counts.retainedJunctionHits++; junctions.add(b.floor.id + 'F ' + junction.label);
            } else {
              // Clinical fittings carry their own geometry-derived collision
              // footprint. Require the hit to belong to that actual fitting;
              // a nearby equipment footprint must never excuse a backing wall.
              let equipment;
              for (let object = hit.object; object && object !== b.group; object = object.parent)
                if (object.userData.clinicalFootprint) { equipment = object; break; }
              let item;
              if (equipment) {
                const local = equipment.parent.worldToLocal(hit.point.clone());
                assert(inside([local.x, local.z], equipment.userData.clinicalFootprint),
                  'Clinical glazing hit outside its collision footprint: ' + context + ' / ' + equipment.name);
                item = equipment; counts.clinicalEquipmentHits++;
              } else {
                const fitting = hit.object.userData.glazingFitting
                  || hit.object.userData.glazingFittings?.find(part => hit.faceIndex >= part.start && hit.faceIndex < part.end)?.name;
                item = fitting ? { name: fitting } : furniture.find(item => inside(p, item.polygon, .16));
              }
              assert(item, 'Unidentified opaque object behind glass: ' + context + ' at ' + p + ' color ' + color);
              counts.furnitureHits++; furnishings.add(b.floor.id + 'F ' + item.name);
            }
            opaque = true;
          }
          if (!opaque) counts.clearSightlines++;
          counts.sightlines++;
        }
      }
      if (partition) counts.glassPartitions++;
    };
    for (const [index, w] of b.floor.windows.entries()) {
      counts.windows++;
      if (w.type === 'sampling') {
        const number = String(w.number).padStart(2, '0');
        const bay = b.group.getObjectByName(`检验科 · ${number}号采血窗口`);
        const pc = bay?.getObjectByName(`${number} · 采样工位电脑`);
        assert(pc && new THREE.Box3().setFromObject(pc).min.x > w.a[0] + .30,
          '采样电脑和外设须位于员工侧：' + number);
        assert(bay.getObjectByName(`${number} · 采样叫号屏`), '采样窗口缺少对应叫号屏：' + number);
        const z = (w.a[1] + w.b[1]) / 2;
        for (const offset of [-.065, 0, .065]) for (const y of [1.02, 1.28, 1.62, 2.18]) {
          const hits = new THREE.Raycaster(new THREE.Vector3(w.a[0] - .55, b.floor.y + y, z + offset),
            new THREE.Vector3(1, 0, 0), 0, 1.43).intersectObject(b.group, true);
          const panes = new Set(hits.filter(hit => hit.object.userData.architecturalGlass?.kind === 'sampling').map(hit => hit.object));
          assert(hits.every(hit => hit.object.material.transparent) && panes.size === (y < 1.36 ? 0 : 1),
            '采样窗口下部须实际贯通、上部只保留一道玻璃：' + [number, offset, y]);
          counts.samplingRays++;
        }
        assert(!b.collision.clear(w.a[0], z, .235, false), '采样台须阻止人物从窗口穿越');
        counts.serviceWindows++;
        continue;
      }
      if (['cashier', 'pharmacy'].includes(w.type)) { counts.serviceWindows++; continue; }
      const single = w.type === 'vision' && w.evidence?.some(s => /^(CT|DR|DSA) 防护观察窗$/.test(s));
      scan(w.a, w.b, w.type, 'window ' + index, false, single, w.frameCorners);
      if (w.innerFireWindow) counts.addedFireWindows++;
    }
    for (const [index, polygon] of b.floor.glassPartitions.entries()) {
      const frame = b.floor.glassPartitionFrames?.[index];
      if (frame) {
        scan(frame.a, frame.b, 'window', 'partition ' + index, true, false, frame.frameCorners);
        continue;
      }
      const ring = polygon[0];
      const edges = ring.map((p, i) => [p, ring[(i + 1) % ring.length]]);
      const [a, end] = edges.sort(([a, b], [c, d]) => Math.hypot(d[0] - c[0], d[1] - c[1])
        - Math.hypot(b[0] - a[0], b[1] - a[1]))[0];
      const center = ring.reduce((p, q) => [p[0] + q[0] / ring.length, p[1] + q[1] / ring.length], [0, 0]);
      const shift = [center[0] - (a[0] + end[0]) / 2, center[1] - (a[1] + end[1]) / 2];
      scan([a[0] + shift[0], a[1] + shift[1]], [end[0] + shift[0], end[1] + shift[1]],
        'window', 'partition ' + index, true);
    }
  }
  assert(counts.windows === 207 && counts.serviceWindows === 5 && counts.samplingRays === 36 && counts.glassPartitions === 4
    && counts.addedFireWindows === 20, 'Full glazing inventory changed without review');
  return { ...counts, retainedJunctions: [...junctions].sort(), furnishings: [...furnishings].sort() };
}

export function checkExteriorGlazing(h, THREE, source) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const counts = { sightlines: 0, protectedWallFaces: 0, retainedPartitionHits: 0 };
  const samples = [
    [1, 11.85, 0, 0, 1],
    ...[2, 3].flatMap(id => [9.2, 11.2, 11.9].map(z => [id, 66, z, 1, 0])),
    ...[.17, .57, .82].map(t => [2, 56.5868 + 3.2174 * t, 19.0119 - 3.2173 * t, Math.SQRT1_2, Math.SQRT1_2]),
  ];
  h.scene.updateMatrixWorld(true);
  for (const [id, x, z, nx, nz] of samples) {
    const b = h.built[id - 1];
    for (const y of [1.4, 1.7, 2.1]) for (const side of [-1, 1]) {
      const hits = new THREE.Raycaster(new THREE.Vector3(x + nx * .145 * side, b.floor.y + y, z + nz * .145 * side),
        new THREE.Vector3(-nx * side, 0, -nz * side), 0, .29).intersectObject(b.group, true);
      assert(hits.some(hit => hit.object.material.transparent), 'Corrected exterior pane missing: ' + [id, x, z]);
      for (const hit of hits.filter(hit => !hit.object.material.transparent)) {
        // This wider ray extends beyond the 240 mm frame into the original
        // changing-room partition. Require both its exact PDF edge and a hit
        // strictly outside the full frame; no backing within the pane is allowed.
        const junction = source.junctions.find(r => r.floor === id && r.layer === 'PM-成品隔断'
          && r.edges.some(([a, end]) => {
            const dx = end[0] - a[0], dz = end[1] - a[1];
            const t = Math.max(0, Math.min(1, ((hit.point.x - a[0]) * dx + (hit.point.z - a[1]) * dz) / (dx * dx + dz * dz)));
            return Math.hypot(hit.point.x - a[0] - t * dx, hit.point.z - a[1] - t * dz) < .003;
          }));
        const w = b.floor.windows.find(w => {
          const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], length = Math.hypot(dx, dz);
          const along = ((x - w.a[0]) * dx + (z - w.a[1]) * dz) / length;
          return along >= 0 && along <= length && Math.abs((x - w.a[0]) * nx + (z - w.a[1]) * nz) < .002;
        });
        assert(junction && w && hit.object.material.color?.getHex() === 0xe0e8de
          && Math.abs((hit.point.x - x) * nx + (hit.point.z - z) * nz) > w.depth / 2 + .003,
          'Opaque corrected exterior pane: ' + [id, x, z]);
        counts.retainedPartitionHits++;
      }
      counts.sightlines++;
    }
  }
  const b = h.built[0];
  for (const x of [22.2, 25.8, 33, 36.6]) for (const y of [1.4, 1.7, 2.1]) {
    const hits = new THREE.Raycaster(new THREE.Vector3(x, b.floor.y + y, 1.0), new THREE.Vector3(0, 0, -1), 0, .35)
      .intersectObject(b.group, true);
    assert(hits.some(hit => !hit.object.material.transparent), 'CAD radiation-protection window closure must remain opaque');
    counts.protectedWallFaces++;
  }
  return counts;
}

export function checkInteriorScreens(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const counts = { glassSightlines: 0, sillFaces: 0, collisions: 0, privacyPanes: 0, doorModes: 0, walkingSamples: 0 };
  const samples = [
    ...[32.85, 33, 33.12].map(z => [1, 1.4055, z, 1, 0, false]),
    ...[12.2, 13.5, 14.8, 15.3].map(x => [2, x, 16.7386, 0, 1, false]),
    ...[16.95, 17.2, 17.4].map(z => [2, 15.6485, z, 1, 0, false]),
    ...[28.15, 29.5, 32.8, 34.25].map(x => [3, x, 22.7245, 0, 1, true]),
    ...[-1.3, -.4, .6, 1.4, 1.82].map(x => [3, x, 18.7007, 0, 1, false]),
  ];
  h.scene.updateMatrixWorld(true);
  for (const [id, x, z, nx, nz, privacy] of samples) {
    const b = h.built[id - 1];
    for (const side of [-1, 1]) {
      for (const y of [1.4, 1.75, 2.2]) {
        const hits = new THREE.Raycaster(new THREE.Vector3(x + nx * .23 * side, b.floor.y + y, z + nz * .23 * side),
          new THREE.Vector3(-nx * side, 0, -nz * side), 0, .46).intersectObject(b.group, true)
          .filter(hit => Math.abs((hit.point.x - x) * nx + (hit.point.z - z) * nz) < .125);
        assert(hits.some(hit => hit.object.material.transparent), 'Missing actual glass: ' + [id, x, z, y]);
        assert(!hits.some(hit => !hit.object.material.transparent), 'Opaque backing or misplaced frame: ' + [id, x, z, y]);
        if (privacy) assert(hits.some(hit => hit.object.material.opacity === .55 && hit.object.material.roughness === .35),
          'Ward washing-area screen must use the frosted preview finish');
        counts.glassSightlines++;
      }
      if (id === 2 || (id === 3 && z < 20)) {
        const hits = new THREE.Raycaster(new THREE.Vector3(x + nx * .23 * side, b.floor.y + .45, z + nz * .23 * side),
          new THREE.Vector3(-nx * side, 0, -nz * side), 0, .46).intersectObject(b.group, true);
        assert(hits.some(hit => !hit.object.material.transparent), 'Missing 900mm opaque sill');
        counts.sillFaces++;
      }
    }
    assert(!b.collision.clear(x, z, .02, false), 'Fixed glass must still block walking');
    counts.collisions++;
  }
  const b = h.built[2], privacy = [];
  b.group.traverse(o => {
    if (!o.userData.doorGlass) return;
    const at = o.getWorldPosition(new THREE.Vector3());
    if (Math.abs(at.z - 22.724) < .03 && at.x > 28 && at.x < 34.5) privacy.push(o);
  });
  assert(privacy.length === 4 && privacy.every(o => o.material.opacity === .55 && o.material.roughness === .35),
    'Both washing-area doors and their transoms must use frosted glass');
  counts.privacyPanes = privacy.length;
  for (const x of [28.7955, 33.6045]) {
    const door = b.doors.find(d => Math.hypot(d.x - x, d.z - 22.724) < .003);
    assert(door, 'Original washing-area door missing');
    for (const mode of ['manual', 'auto']) {
      door.hold = 0; door.update(10, null, 'manual');
      if (mode === 'manual') { door.activate(); door.update(.5, null, mode); }
      else door.update(.5, { x, z: 22.15 }, mode);
      assert(door.open > .99, 'Washing-area door cannot open: ' + mode);
      for (let i = 0; i <= 20; i++) {
        const z = 22.724 - .50 + i * .05;
        assert(b.collision.clear(x, z), 'Glass or furnishings block washing-area entrance: ' + [x, z]);
        counts.walkingSamples++;
      }
      counts.doorModes++;
    }
    door.hold = 0; door.update(10, null, 'manual');
  }
  return counts;
}
