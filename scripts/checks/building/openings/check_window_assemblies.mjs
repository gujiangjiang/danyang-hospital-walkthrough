// Inspect the rendered geometry after batching, independently of its builder.
export function checkWindowAssemblies(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const counts = { windows: 0, partitions: 0, fireRatings: 0, opticalRays: 0,
    frameEdgeRays: 0, wallSections: 0, revealRays: 0, jointRays: 0, collisionSamples: 0,
    flushJambRays: 0, clearWindowEndRays: 0 };
  h.scene.updateMatrixWorld(true);
  const ray = (b, from, direction, reach) => new THREE.Raycaster(from, direction, 0, reach)
    .intersectObject(b.group, true);
  for (const b of h.built) {
    const panes = [];
    b.group.traverse(o => {
      if (['window', 'partition'].includes(o.userData.architecturalGlass?.kind)) panes.push(o);
    });
    // The photographed diagonal apertures are guarded openings behind the
    // outer curtain wall, audited by checkTriageWindowBand rather than sashes.
    const windows = b.floor.windows.filter(w => !['cashier', 'pharmacy', 'sampling'].includes(w.type)
      && !(w.outside && Math.abs((w.a[0] + w.b[0]) / 2 - 26.27) < .04
        && Math.abs((w.a[1] + w.b[1]) / 2 - 42.43) < .04));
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
          const mitred = sx && (sx < 0 ? frame.miter?.start : frame.miter?.end);
          const inset = mitred ? .060 : .035;
          const at = centre.clone().addScaledVector(along, sx ? sx * (width / 2 - inset) : (fraction - .5) * width);
          at.y += sy ? sy * (height / 2 - .035) : (fraction - .5) * height;
          at.addScaledVector(normal, depth * Math.min(.009, frame.frameDepth * .3));
          const direction = sx ? along.clone().multiplyScalar(sx) : new THREE.Vector3(0, sy, 0);
          const hit = ray(b, at, direction, .055).find(hit => hit.object.material.color?.getHex() === 0x657978);
          assert(hit && hit.distance >= .015 && hit.distance <= (mitred ? .055 : .037),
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
        // Sample the masonry beyond the photographed exterior mouldings.
        for (const fraction of [.19, .53, .87]) for (const y of [frame.low / 2, frame.low - .23, frame.high + .35]) {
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
          // A sealed cover window sits in front of the retained radiation
          // wall. Its masonry jamb remains at the original CAD axis.
          if (w.radiationProtection) {
            end.x -= -along.z * frame.exteriorCoverOffset;
            end.z -= along.x * frame.exteriorCoverOffset;
          }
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
  // The short CAD junctions merit dense checks across the actual gap,
  // above and below the door head as well as at normal eye height.
  for (const [id, a, end, normal, metal] of [
    [1, [1.4055, 14.4907], [1.4055, 14.588], [1, 0], true],
    [2, [15.649, 17.517], [15.68, 17.547], [1, 0], false],
    [2, [18.5, 23.19], [18.5, 23.292], [1, 0], true],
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
  // A sparse centre-of-pane audit missed the 698 mm opaque overlay at the
  // west window end. Check the entire former strip and the original flush
  // column face from both the corridor and courtyard at several heights.
  for (const b of h.built) {
    for (const z of [22.66, 22.80, 22.94]) for (const y of [.20, 1.40, 2.10, 2.80]) {
      const hit = ray(b, new THREE.Vector3(8.20, b.floor.y + y, z), new THREE.Vector3(1, 0, 0), 1)
        .find(hit => !hit.object.material.transparent);
      assert(hit && Math.abs(hit.point.x - 8.61) < .003,
        'Courtyard column/jamb must retain its original flush corridor face: ' + [b.floor.id, z, y]);
      counts.flushJambRays++;
    }
    for (let i = 0; i < 33; i++) for (const y of [1.4, 1.7, 2.1]) for (const side of [-1, 1]) {
      const z = 23.05 + i * .02;
      const hits = ray(b, new THREE.Vector3(8.73 + side * .43, b.floor.y + y, z),
        new THREE.Vector3(-side, 0, 0), .86);
      assert(hits.some(hit => hit.object.userData.architecturalGlass), 'West window end pane is missing');
      assert(!hits.some(hit => !hit.object.material.transparent && ![0x657978, 0x465a55].includes(hit.object.material.color?.getHex())),
        'Opaque wall covers the courtyard west window end: ' + [b.floor.id, z, y, side]);
      counts.clearWindowEndRays++;
    }
  }
  // Three diagonal apertures use the separately audited exterior curtain wall.
  assert(counts.windows === 199 && counts.partitions === 4 && counts.fireRatings === 20, 'Glazing coverage changed');
  return counts;
}
