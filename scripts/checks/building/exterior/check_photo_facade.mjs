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
  const result = { openFrontRays: 0, openRoofRays: 0, parapetRays: 0, beamRays: 0, columnRays: 0, corniceRays: 0, westJoints: 0 };
  assert(model && model.columnIndices.length === 2, 'Missing original southwest roof columns');
  for (const z of [43.57, 43.72, 43.82]) {
    const below = cast([5, 8.5, z], [1, 0, 0], 1.3)[0];
    const above = cast([5, 11.5, z], [1, 0, 0], 1.3)[0];
    assert(below && above && Math.abs(below.point.x - above.point.x) < .003,
      'Southwest added corner post must meet the original lower west wall without projecting');
    result.westJoints++;
  }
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
  // Inspect both sides of the former beam ends, including the room fascia.
  // Each row must share the wall's stone, continue over the join and project
  // by the same distance; a white slab edge cannot substitute for this trim.
  for (const [xs, z] of [[[4.8, 5.2, 5.5], 39.521], [[21.25, 21.37, 21.50, 22.0, 24.0], 43.719]]) {
    for (const x of xs) for (const [y, projection] of [[13.25, .26], [13.36, .27], [13.48, .30]]) {
      const hit = cast([x, y, z + .75], [0, 0, -1], 1)[0];
      assert(hit?.object.material.name === '外立面大理石' && Math.abs(hit.point.z - z - projection) < .003,
        'Southwest beam cornice must join the adjacent stone facade: ' + [x, y, z]);
      result.corniceRays++;
    }
  }
  return result;
}
