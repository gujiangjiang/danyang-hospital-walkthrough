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

export function checkColumnCladding(h, THREE) {
  const assert = (test, message) => { if (!test) throw new Error(message); };
  const inside = (ring, x, z) => {
    let hit = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [a, b] = ring[i], [c, d] = ring[j];
      if ((b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a) hit = !hit;
    }
    return hit;
  };
  const counts = { columns: 0, exterior: 0, interior: 0, boundarySamples: 0, courtyardViews: 0 };
  h.scene.updateMatrixWorld(true);
  for (const b of h.built) {
    const envelope = b.floor.facade;
    assert(envelope?.length === 2, 'Missing actual facade material envelope');
    const meshes = [];
    b.group.children[0].traverse(o => {
      if (o.isMesh && !o.material.transparent &&
        (o.material.name === '外立面大理石' || [0xaeb8b8, 0xe4dfd2, 0x7a827d, 0xe0e8de, 0xf3f1ea]
          .includes(o.material.color?.getHex()))) meshes.push(o);
    });
    for (const polygon of b.floor.columns) {
      counts.columns++;
      const ring = [...polygon[0]];
      if (ring.reduce((sum, a, i) => {
        const c = ring[(i + 1) % ring.length]; return sum + a[0] * c[1] - a[1] * c[0];
      }, 0) > 0) ring.reverse();
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], c = ring[(i + 1) % ring.length];
        const dx = c[0] - a[0], dz = c[1] - a[1], len = Math.hypot(dx, dz);
        if (len < .003) continue;
        const normal = new THREE.Vector3(-dz / len, 0, dx / len);
        for (const t of [.21, .53, .81]) {
          const x = a[0] + dx * t, z = a[1] + dz * t;
          const px = x + normal.x * .01, pz = z + normal.z * .01;
          const exterior = !inside(envelope[0], px, pz) || inside(envelope[1], px, pz);
          for (const y of [.06, .55, 1.5]) {
            const at = new THREE.Vector3(x, b.floor.y + y, z);
            const ray = new THREE.Raycaster(at.clone().addScaledVector(normal, .012),
              normal.clone().negate(), 0, .024);
            const hits = ray.intersectObjects(meshes, false).filter(hit => hit.point.distanceTo(at) < .0015);
            assert(hits.length, 'Missing actual column face: ' + b.floor.id + 'F / ' + i);
            const expected = y < .12 ? 0x7a827d : y < 1.02 ? 0xaeb8b8 : 0xe4dfd2;
            if (exterior) {
              assert(hits.every(hit => hit.object.material.name === '外立面大理石'),
                'Exterior column retains an indoor finish: ' + b.floor.id + 'F / ' + x + ',' + z);
              assert(hits.every(hit => hit.object.material.metalness === 0 && hit.object.material.map),
                'Exterior column must use nonmetallic marble tiling');
              counts.exterior++;
            } else {
              assert(hits.some(hit => hit.object.material.color.getHex() === expected),
                'Interior column finish changed: ' + b.floor.id + 'F / ' + x + ',' + z);
              counts.interior++;
            }
            counts.boundarySamples++;
          }
        }
      }
    }
    // Independent sight lines from courtyard air to the exposed column
    // returns that the old slab-only boundary misclassified as indoors.
    for (const y of [.55, 1.5]) {
      for (const [x, z, dx, dz] of [[15.8, 22.3, 1, 0], [9.5, 22.8, -1, 0], [14.4, 28.8, 0, 1]]) {
        const ray = new THREE.Raycaster(new THREE.Vector3(x, b.floor.y + y, z),
          new THREE.Vector3(dx, 0, dz), 0, 1.4);
        const hit = ray.intersectObjects(meshes, false)[0];
        assert(hit?.object.material.name === '外立面大理石', 'Lightwell column has exposed indoor cladding');
        counts.courtyardViews++;
      }
    }
  }
  assert(counts.columns === 253 && counts.exterior > 0 && counts.interior > 0, 'Column coverage is incomplete');
  return counts;
}
