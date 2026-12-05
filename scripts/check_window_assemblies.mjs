// Inspect the rendered geometry after batching, independently of its builder.
export function checkWindowAssemblies(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const counts = { windows: 0, partitions: 0, fireRatings: 0, opticalRays: 0,
    frameEdgeRays: 0, wallSections: 0, revealRays: 0, jointRays: 0, collisionSamples: 0 };
  h.scene.updateMatrixWorld(true);
  const ray = (b, from, direction, reach) => new THREE.Raycaster(from, direction, 0, reach)
    .intersectObject(b.group, true);
  for (const b of h.built) {
    const panes = [];
    b.group.traverse(o => { if (o.userData.architecturalGlass) panes.push(o); });
    const windows = b.floor.windows.filter(w => !['cashier', 'pharmacy'].includes(w.type));
    assert(panes.length === windows.length + b.floor.glassPartitions.length, 'Incomplete glazing inventory: ' + b.floor.id);
    for (const glass of panes) {
      const spec = glass.userData.architecturalGlass, frame = glass.parent.userData.glazingAssembly;
      const label = `${b.floor.id}F/${spec.kind}/${spec.index}`;
      const w = spec.kind === 'window' ? b.floor.windows[spec.index] : null;
      counts[w ? 'windows' : 'partitions']++;
      assert(glass.geometry.type === 'PlaneGeometry' && glass.material.side === THREE.DoubleSide
        && glass.material.forceSinglePass && !glass.material.depthWrite, 'Glass must render once from both sides: ' + label);
      assert(frame.frameDepth <= .10 && (!w || frame.frameDepth <= w.depth), 'Frame exceeds the CAD opening: ' + label);
      const centre = glass.getWorldPosition(new THREE.Vector3());
      const along = new THREE.Vector3(1, 0, 0).transformDirection(glass.matrixWorld);
      const normal = glass.getWorldDirection(new THREE.Vector3());
      const width = glass.scale.x, height = glass.scale.y;
      for (const fraction of [.137, .371, .713]) for (const side of [-1, 1]) {
        const at = centre.clone().addScaledVector(along, width * (fraction - .5));
        at.y += height * .173;
        const hits = ray(b, at.clone().addScaledVector(normal, .55 * side), normal.clone().multiplyScalar(-side), 1.10)
          .filter(hit => hit.object.userData.architecturalGlass
            && Math.abs(hit.object.getWorldDirection(new THREE.Vector3()).dot(normal)) > .999);
        assert(new Set(hits.map(hit => hit.object)).size === 1 && hits[0].object === glass,
          'Missing or separated second optical surface: ' + label);
        counts.opticalRays++;
      }
      // From just inside each pane edge, look into the actual frame at three
      // heights/widths and three depths. Missing seals or open frame backs
      // cannot be hidden by a correct-looking assembly metadata record.
      for (const [sx, sy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        for (const fraction of [.19, .47, .81]) for (const depth of [-1, 0, 1]) {
          const at = centre.clone().addScaledVector(along, sx ? sx * (width / 2 - .035) : (fraction - .5) * width);
          at.y += sy ? sy * (height / 2 - .035) : (fraction - .5) * height;
          at.addScaledVector(normal, depth * Math.min(.009, frame.frameDepth * .3));
          const direction = sx ? along.clone().multiplyScalar(sx) : new THREE.Vector3(0, sy, 0);
          const hit = ray(b, at, direction, .055).find(hit => hit.object.material.color?.getHex() === 0x657978);
          assert(hit && hit.distance >= .015 && hit.distance <= .037,
            'Open glazing edge or misplaced frame: ' + label + '/' + [sx, sy, fraction, depth]);
          counts.frameEdgeRays++;
        }
      }
      if (!w) continue;
      if (w.innerFireWindow) {
        counts.fireRatings++;
        assert(spec.fireRating === w.innerFireWindow.evidence[1] && glass.userData.addedFireWindow?.code === spec.fireRating,
          'Fire rating or original source reference was lost: ' + label);
        assert(frame.glassThickness === .024, 'Composite edge preview changed: ' + label);
        // Measure both actual masonry faces, including the sill's stone cap.
        // No helper-produced wall bounds are used in these measurements.
        for (const fraction of [.19, .53, .87]) for (const y of [frame.low / 2, frame.low - .014, frame.high + .15]) {
          const at = centre.clone().addScaledVector(along, (fraction - .5) * (width + .04));
          at.y = b.floor.y + y;
          const faces = [-1, 1].map(side => ray(b, at.clone().addScaledVector(normal, side * .6),
            normal.clone().multiplyScalar(-side), 1.2).find(hit => !hit.object.material.transparent));
          assert(faces.every(Boolean), 'Missing sill/head face: ' + label);
          for (const face of faces) assert(Math.abs(face.point.clone().sub(at).dot(normal)) <= w.depth / 2 + .003,
            'Sill/head has expanded toward a retrofit frame: ' + label + '/' + y);
          assert(Math.abs(faces[0].point.distanceTo(faces[1].point) - w.depth) < .004,
            'Rendered wall thickness differs from CAD: ' + label);
          counts.wallSections++;
        }
      }
      if (w.type !== 'glass') {
        // The optical frame is shallower than the opening. Its end reveals
        // must cover the original wall depth, including oblique facades.
        for (const side of [-1, 1]) for (const fraction of [.13, .5, .87]) {
          const end = centre.clone().addScaledVector(along, side * (width + .04) / 2);
          end.y += (fraction - .5) * height;
          const at = end.clone().addScaledVector(normal, w.depth * .4);
          const hits = ray(b, at.clone().addScaledVector(along, -side * .045), along.clone().multiplyScalar(side), .07)
            .filter(hit => !hit.object.material.transparent);
          assert(hits.length, 'Missing full-depth jamb reveal: ' + label + '/' + side);
          counts.revealRays++;
        }
      }
      const at = centre;
      assert(!b.collision.clear(at.x, at.z, .02, false), 'Fixed glass lost its walking collision: ' + label);
      counts.collisionSamples++;
    }
  }
  // The three short CAD junctions merit dense checks across the actual gap,
  // above and below the door head as well as at normal eye height.
  for (const [id, a, end, normal, metal] of [
    [1, [1.4055, 14.4907], [1.4055, 14.588], [1, 0], true],
    [2, [15.649, 17.517], [15.68, 17.547], [1, 0], false],
    [3, [27.9992, 22.724], [28.012, 22.724], [0, 1], false],
  ]) {
    const b = h.built[id - 1], steps = Math.ceil(Math.hypot(end[0] - a[0], end[1] - a[1]) / .002);
    for (let i = 1; i < steps; i++) for (const y of [.2, 1.5, 2.1, Math.min(3.0, b.floor.ceiling - .06)]) for (const side of [-1, 1]) {
      const x = a[0] + (end[0] - a[0]) * i / steps, z = a[1] + (end[1] - a[1]) * i / steps;
      const hits = ray(b, new THREE.Vector3(x + normal[0] * .15 * side, b.floor.y + y, z + normal[1] * .15 * side),
        new THREE.Vector3(-normal[0] * side, 0, -normal[1] * side), .3);
      const hit = hits.find(hit => !hit.object.material.transparent);
      assert(hit && (!metal || hit.object.material.color?.getHex() === 0x657978),
        'Unconnected CAD frame junction: ' + [id, x, z, y, side]);
      counts.jointRays++;
    }
  }
  assert(counts.windows === 164 && counts.partitions === 4 && counts.fireRatings === 20, 'Glazing coverage changed');
  return counts;
}
