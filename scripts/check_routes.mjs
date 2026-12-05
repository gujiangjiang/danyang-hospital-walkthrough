// Verify the installed geometry, including the floor depth buffer in long views.
export function checkFloorRouteSurfaces(h, THREE, specifications) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const counts = { routes: 0, surfaceSamples: 0, walkingSamples: 0, publicCirculationSamples: 0, joints: 0, junctions: 0, destinations: 0, origins: 0, arrows: 0 };
  const inRing = (ring, x, z) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i], c = ring[j];
      if ((a[1] > z) !== (c[1] > z) && x < (c[0] - a[0]) * (z - a[1]) / (c[1] - a[1]) + a[0]) inside = !inside;
    }
    return inside;
  };
  const inRoom = (poly, x, z) => inRing(poly[0], x, z) && !poly.slice(1).some(ring => inRing(ring, x, z));
  const distance = (point, a, c) => {
    const dx = c[0] - a[0], dz = c[1] - a[1];
    const t = Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(point[0] - a[0] - dx * t, point[1] - a[1] - dz * t);
  };
  const recordsFor = b => b.group.children.flatMap(c => c.userData.floorRoutes || []);
  h.scene.updateMatrixWorld(true);
  for (const b of h.built) {
    const records = recordsFor(b);
    for (const spec of specifications[b.floor.id]) {
      const route = records.find(r => r.name === spec.name);
      assert(route?.complete, 'Missing complete route: ' + spec.name);
      const lines = [];
      b.group.traverse(o => { if (o.userData.floorRoute === spec.name) lines.push(o); });
      assert(lines.length === 1, 'Route must have one continuous installed surface: ' + spec.name);
      const line = lines[0], points = route.points;
      // Independently select the original 3F public circulation polygon, not
      // an allowed region copied from the route's own waypoint declaration.
      const publicCorridor = b.floor.id === 3 && spec.name === 'EICU 重症监护'
        ? b.floor.rooms.find(poly => inRoom(poly, 7.35, 6.8)) : null;
      const checkCirculation = (x, z, radius) => {
        if (b.floor.id !== 3 || spec.name !== 'EICU 重症监护') return;
        assert(publicCorridor && inRoom(publicCorridor, x, z), 'EICU route leaves public circulation: ' + [x, z]);
        for (let k = 0; k < 8; k++) {
          const angle = k * Math.PI / 4;
          assert(inRoom(publicCorridor, x + Math.cos(angle) * radius, z + Math.sin(angle) * radius),
            'EICU route clips a treatment room or its boundary: ' + [x, z]);
          counts.publicCirculationSamples++;
        }
      };
      assert(points[0].every((v, i) => v === spec.points[0][i])
        && points.at(-1).every((v, i) => v === spec.points.at(-1)[i]), 'Rounded route endpoint: ' + spec.name);
      for (let i = 1; i < route.segments.length; i++) {
        assert(route.segments[i][0].every((v, axis) => v === route.segments[i - 1].at(-1)[axis]),
          'Disconnected waypoint: ' + spec.name);
        counts.joints++;
      }
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], c = points[i];
        const length = Math.hypot(c[0] - a[0], c[1] - a[1]);
        const nx = -(c[1] - a[1]) / length, nz = (c[0] - a[0]) / length;
        const steps = Math.ceil(length / .04);
        for (let s = 0; s <= steps; s++) {
          const t = Math.max(.00001, Math.min(.99999, s / steps));
          const x = a[0] + (c[0] - a[0]) * t, z = a[1] + (c[1] - a[1]) * t;
          assert(b.collision.clear(x, z, .235, false), 'Route cuts a wall or furniture: ' + spec.name);
          checkCirculation(x, z, .235);
          counts.walkingSamples++;
          for (const offset of [-.036, 0, .036]) {
            const ray = new THREE.Raycaster(new THREE.Vector3(x + nx * offset, b.floor.y + .05, z + nz * offset),
              new THREE.Vector3(0, -1, 0), 0, .06);
            assert(ray.intersectObject(line, false).length > 0, 'Hole in installed route: ' + spec.name + ' / ' + i + ' / ' + t);
            counts.surfaceSamples++;
          }
        }
      }
      const arrows = [];
      b.group.traverse(o => { if (o.name === spec.name + ' · 地面箭头') arrows.push(o); });
      assert(arrows.length > 0 && arrows.length === route.arrows, 'Missing destination arrows: ' + spec.name);
      for (const arrow of arrows) {
        for (const x of [-.36, 0, .36]) for (const y of [-.59, 0, .59]) {
          const p = arrow.localToWorld(new THREE.Vector3(x, y, 0));
          assert(b.collision.clear(p.x, p.z, .025, false), 'Destination arrow clips an obstacle: ' + spec.name);
          checkCirculation(p.x, p.z, .025);
        }
        counts.arrows++;
      }
      counts.routes++;
    }
  }
  // Surveyed destination doors, independent of the route waypoint list. The
  // painted line stops within one step of the actual threshold, not mid-aisle.
  for (const [floor, name, x, z] of [
    [1, '抢救大厅', 22.4725, 35.399],
    [1, '影像检查 CT / DR', 33.2695, 5.689],
    [2, '急诊检验 · 采样', 46.9985, 5.499],
    [2, '急诊手术', 4.801, 23.749],
    [2, 'DSA 介入', 15.949, 35.399],
    [3, '急诊病房', 27.5995, 16.8],
    [3, 'EICU 重症监护', 5.781, 21.5495],
  ]) {
    const b = h.built[floor - 1], route = recordsFor(b).find(r => r.name === name);
    const door = b.floor.doors.find(d => Math.hypot((d.a[0] + d.b[0]) / 2 - x, (d.a[1] + d.b[1]) / 2 - z) < .02);
    assert(door && distance(route.points.at(-1), door.a, door.b) >= .35
      && distance(route.points.at(-1), door.a, door.b) <= .60, 'Route must end at the destination door: ' + name);
    counts.destinations++;
  }
  const ground = h.built[0], groundRoutes = recordsFor(ground);
  const waiting = ground.group.children.map(c => c.userData.pharmacyWaiting).find(Boolean);
  const pharmacy = groundRoutes.find(r => r.name === '急诊药房 取药');
  const turn = waiting.turn.reduce((sum, p) => sum.map((v, axis) => v + p[axis] / 4), [0, 0]);
  assert(Math.hypot(...pharmacy.points.at(-1).map((v, axis) => v - turn[axis])) < .02,
    'Pharmacy line must join the collection turn arrow');
  const lift = ground.floor.lifts.find(l => l.id === 'DT2');
  const inpatient = groundRoutes.find(r => r.name === '住院部 · 电梯').points;
  assert(Math.hypot(...inpatient.at(-1).map((v, axis) => v - lift.front[axis] - lift.normal[axis] * .65)) < .02,
    'Inpatient line must reach a real patient lift');
  counts.destinations += 2;
  for (const [floor, name, anchor, offset] of [
    [1, '抢救大厅', [17.15, 43.799], .499],
    [1, '住院部 · 电梯', [41.9985, 29.936], .486],
    [2, '急诊检验 · 采样', h.built[1].floor.lifts.find(l => l.id === 'JZ1').front, .65],
    [3, '急诊病房', [40.014, 14.37], .45],
  ]) {
    const start = recordsFor(h.built[floor - 1]).find(r => r.name === name).points[0];
    assert(Math.abs(Math.hypot(start[0] - anchor[0], start[1] - anchor[1]) - offset) < .02,
      'Route must start at an entrance or lift: ' + name);
    counts.origins++;
  }
  for (const [floor, branch, trunk, x, z] of [
    [1, '影像检查 CT / DR', '抢救大厅', 17.15, 37.65],
    [1, '急诊药房 取药', '影像检查 CT / DR', 10, 37.65],
    [2, '急诊手术', '急诊检验 · 采样', 7.35, 9.47],
    [2, 'DSA 介入', '急诊手术', 7.35, 23.7],
    [3, 'EICU 重症监护', '急诊病房', 27.6, 15.2],
  ]) {
    const b = h.built[floor - 1];
    for (const name of [branch, trunk]) {
      const line = b.group.getObjectByName(name + ' · 连续地面引导线');
      // A shared endpoint can lie just outside a Float32 triangle cap after
      // conversion. Allow 0.1 mm around that surveyed junction, not a visible gap.
      const hit = [-.0001, 0, .0001].some(dx => [-.0001, 0, .0001].some(dz => {
        const ray = new THREE.Raycaster(new THREE.Vector3(x + dx, b.floor.y + .05, z + dz),
          new THREE.Vector3(0, -1, 0), 0, .06);
        return ray.intersectObject(line, false).length > 0;
      }));
      assert(hit, 'Branch does not meet its trunk: ' + name);
    }
    counts.junctions++;
  }
  assert(counts.routes === 9, 'Not all floor routes were verified');
  return counts;
}

export function checkFloorRouteRendering(h, THREE) {
  const counts = { frames: 0, visibleSamples: 0 };
  const target = new THREE.WebGLRenderTarget(1440, 900, { samples: 2,
    depthTexture: new THREE.DepthTexture(1440, 900) });
  const camera = new THREE.PerspectiveCamera(63, 1440 / 900, .035, 135);
  const lineMaterial = new THREE.MeshBasicMaterial({ color: 0x00ff00, toneMapped: false });
  const black = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
  const saved = [], previous = h.renderer.getRenderTarget(), fog = h.scene.fog, background = h.scene.background;
  h.scene.traverse(o => {
    if (o.isMesh) {
      saved.push([o, o.material, o.visible]);
      if (o.material.transparent) o.visible = false;
      else o.material = black;
    }
  });
  h.scene.fog = null; h.scene.background = new THREE.Color(0x000000);
  try {
    for (const b of h.built) {
      const records = b.group.children.flatMap(c => c.userData.floorRoutes || []);
      for (const record of records) {
        const line = b.group.getObjectByProperty('name', record.name + ' · 连续地面引导线');
        const original = saved.find(([o]) => o === line)[1];
        const green = lineMaterial.clone();
        green.polygonOffset = original.polygonOffset;
        green.polygonOffsetFactor = original.polygonOffsetFactor;
        green.polygonOffsetUnits = original.polygonOffsetUnits;
        line.material = green;
        try {
          // Use each route's longest actual run, retaining the real floor and
          // surrounding geometry. Only visible line samples count; doors and
          // furniture remain genuine occluders rather than getting disabled.
          const edges = record.points.slice(1).map((c, i) => ({ a: record.points[i], c,
            length: Math.hypot(c[0] - record.points[i][0], c[1] - record.points[i][1]) }));
          const edge = edges.sort((a, b) => b.length - a.length)[0];
          const dx = (edge.c[0] - edge.a[0]) / edge.length, dz = (edge.c[1] - edge.a[1]) / edge.length;
          for (const shift of [-.045, 0, .045]) {
            camera.position.set(edge.a[0] + dx * .35 - dz * shift, b.floor.y + 1.65, edge.a[1] + dz * .35 + dx * shift);
            camera.lookAt(edge.a[0] + dx * 8, b.floor.y, edge.a[1] + dz * 8);
            camera.updateMatrixWorld(true);
            const probes = [];
            for (let d = 1; d < edge.length - .3; d += .25) {
              const at = new THREE.Vector3(edge.a[0] + dx * d, b.floor.y + .016, edge.a[1] + dz * d);
              const view = at.clone().sub(camera.position), ray = new THREE.Raycaster(camera.position, view.clone().normalize(), 0, view.length() + .001);
              if (ray.intersectObject(h.scene, true)[0]?.object !== line) continue;
              const screen = at.clone().project(camera);
              if (Math.abs(screen.x) > .95 || Math.abs(screen.y) > .95) continue;
              const x = Math.round((screen.x + 1) * 720), y = Math.round((screen.y + 1) * 450);
              probes.push({ x, y, d });
            }
            if (!probes.length) throw new Error('No visible rendering samples: ' + record.name);
            const coverage = probe => {
              const pixels = new Uint8Array(3 * 3 * 4);
              h.renderer.readRenderTargetPixels(target, probe.x - 1, probe.y - 1, 3, 3, pixels);
              let sum = 0;
              for (let p = 0; p < pixels.length; p += 4) sum += pixels[p + 1];
              return sum;
            };
            // Compare every visible sample against the very same rasterized
            // line without floor depth rejection. Merely finding one coloured
            // pixel misses the partial dropouts that read as a dashed line.
            const order = line.renderOrder;
            green.depthTest = false; line.renderOrder = 1000;
            h.renderer.setRenderTarget(target); h.renderer.render(h.scene, camera);
            const expected = probes.map(coverage);
            green.depthTest = true; line.renderOrder = order;
            h.renderer.render(h.scene, camera);
            for (const [i, probe] of probes.entries()) {
              const actual = coverage(probe);
              if (!expected[i] || actual + 30 < expected[i] * .85)
                throw new Error('Floor hides a visible route in a grazing view: ' + record.name + ' / ' + probe.d);
            }
            counts.visibleSamples += probes.length; counts.frames += 2;
          }
        } finally { line.material = black; green.dispose(); }
      }
    }
  } finally {
    for (const [o, material, visible] of saved) { o.material = material; o.visible = visible; }
    h.scene.fog = fog; h.scene.background = background;
    h.renderer.setRenderTarget(previous);
    target.dispose(); lineMaterial.dispose(); black.dispose();
  }
  return counts;
}
