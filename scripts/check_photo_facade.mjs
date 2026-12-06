// Probe installed triangles: a dark panel or a sealed roof must fail these
// checks even if its plan and data fields look like the photographed opening.
export function checkPhotoFacade(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const world = h.built[2], model = world.floor.openColonnade;
  const visible = [];
  h.scene.updateMatrixWorld(true);
  h.scene.traverseVisible(object => { if (object.isMesh && !object.material.transparent) visible.push(object); });
  const cast = (origin, direction, far) => new THREE.Raycaster(new THREE.Vector3(...origin),
    new THREE.Vector3(...direction), 0, far).intersectObjects(visible, false);
  const result = { openFrontRays: 0, openRoofRays: 0, parapetRays: 0, beamRays: 0, columnRays: 0,
    balconyRays: 0, balconySlabs: 0, narrowWindows: 0, wideWindows: 0 };
  assert(model && model.columnIndices.length === 2, 'Missing original southwest roof columns');
  for (const x of [7.2, 9.9, 12.9, 16.1, 19.3]) {
    for (const y of [10.5, 11.2, 12.1]) {
      assert(!cast([x, y, 44.1], [0, 0, -1], 4.05).length, 'Southwest colonnade must open through the facade');
      result.openFrontRays++;
    }
    for (const z of [40.1, 41.5, 43]) {
      assert(!cast([x, 9.03, z], [0, 1, 0], 5.5).length, 'Southwest roof gaps must remain open to the sky');
      result.openRoofRays++;
    }
    assert(cast([x, 9.6, 44.1], [0, 0, -1], .6).length, 'Missing southwest low parapet');
    result.parapetRays++;
    assert(cast([x, 12.8, 44.1], [0, 0, -1], .6).length, 'Missing continuous southwest top beam');
    result.beamRays++;
  }
  for (const [x, z] of [...model.posts, ...model.intermediatePosts]) for (const y of [9.2, 10.7, 12.3]) {
    assert(cast([x, y, z + .5], [0, 0, -1], .8).length, 'Roof column must continuously support the top beam');
    result.columnRays++;
  }
  const tower = h.facade.userData.exteriorTower;
  for (let floor = 4; floor <= 15; floor++) {
    const y = tower.base + (floor - 4) * tower.storey;
    for (const x of [38.55, 41.45]) {
      const hit = cast([x, y + 1.65, 25], [0, 0, -1], 4)[0];
      assert(hit && hit.point.z < 22.4 && hit.point.z > 22,
        'Central balcony stack must have real depth and a back window');
      assert(cast([x, y + .5, 25], [0, 0, -1], .6)[0]?.point.z > 24.5,
        'Missing balcony waist wall');
      result.balconyRays += 2;
    }
    const slab = cast([40, y + .1, 23.5], [0, 1, 0], 3.3)[0];
    assert(slab && Math.abs(slab.point.y - y - 3.12) < .003,
      `Recessed balconies need continuous floor slabs: ${floor}F / ${slab?.point.toArray()}`);
    result.balconySlabs++;
  }
  for (const w of tower.windows) {
    if (w.panes === 2) result.narrowWindows++;
    else if (w.panes === 3) result.wideWindows++;
    else throw new Error('Missing differentiated tower sash count');
  }
  assert(result.narrowWindows && result.wideWindows, 'Tower must retain wide and narrow window groups');
  assert(!new THREE.Raycaster(new THREE.Vector3(12.6, 15, 24), new THREE.Vector3(0, 1, 0), 0, 45)
    .intersectObject(h.facade, true).length, 'Original lightwell must stay open');
  return result;
}
