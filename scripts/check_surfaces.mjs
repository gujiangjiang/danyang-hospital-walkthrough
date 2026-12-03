// Run against the actual constructed scene, including batched surfaces.
export function checkDoorGlass(h, THREE) {
  const assert = (test, message) => { if (!test) throw new Error(message); };
  const counts = { leaf: 0, vision: 0, transom: 0, raySamples: 0, openStates: 0 };
  for (const b of h.built) {
    const panes = [];
    b.group.traverse(o => {
      if (o.userData.doorGlass) panes.push(o);
    });
    b.group.children[1].traverse(o => {
      if (o.isMesh && o.material.transparent && o.material.color?.getHex() === 0xb5dcd2) {
        assert(o.userData.doorGlass, 'An untested door glass surface remains');
      }
    });
    for (const glass of panes) {
      counts[glass.userData.doorGlass]++;
      assert(glass.geometry.type === 'PlaneGeometry', 'Door glass must have only one surface');
      assert(glass.material.side === THREE.DoubleSide && glass.material.forceSinglePass,
        'Door glass must render once and remain visible from both sides');
      assert(!glass.material.depthWrite && glass.material.opacity > 0 && glass.material.opacity < 1,
        'Door glass must preserve transparency');
    }
    const probe = () => {
      b.group.updateMatrixWorld(true);
      for (const glass of panes) {
        // Avoid triangle seams, handles, manifestation strips and top mullions.
        const at = glass.localToWorld(new THREE.Vector3(.17, .09, 0));
        const normal = glass.getWorldDirection(new THREE.Vector3());
        for (const side of [-1, 1]) {
          const ray = new THREE.Raycaster(at.clone().addScaledVector(normal, .09 * side),
            normal.clone().multiplyScalar(-side), 0, .18);
          const hits = ray.intersectObjects(panes, false);
          assert(hits.length === 1 && hits[0].object === glass,
            'Door glass has a second surface or a missing back face: ' + b.floor.id + 'F / ' + glass.name);
          if (glass.userData.doorGlass === 'vision') {
            const opaque = ray.intersectObject(glass.parent, true).find(hit => !hit.object.material.transparent);
            assert(!opaque, 'An opaque door panel blocks the observation window');
          }
          counts.raySamples++;
        }
      }
    };
    for (const door of b.doors) { door.hold = 0; door.update(10, null, 'manual'); }
    probe();
    for (const step of [.18, .24]) {
      for (const door of b.doors) { door.activate(); door.update(step, null, 'manual'); }
      probe();
      counts.openStates++;
    }
    for (const door of b.doors) { door.hold = 0; door.update(10, null, 'manual'); }
  }
  assert(counts.leaf > 0 && counts.vision > 0 && counts.transom > 0, 'Door glass categories were not all tested');
  return counts;
}
