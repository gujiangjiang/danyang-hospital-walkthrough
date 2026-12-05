// Independent observations from the annotated CAD, checked in the built scene.
export function checkExteriorGlazing(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const counts = { sightlines: 0, protectedWallFaces: 0 };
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
      assert(!hits.some(hit => !hit.object.material.transparent), 'Opaque corrected exterior pane: ' + [id, x, z]);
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
