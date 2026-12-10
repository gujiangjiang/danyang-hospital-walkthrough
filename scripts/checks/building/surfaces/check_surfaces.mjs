// Run against the actual constructed scene, including batched surfaces.
export function checkHallFinishes(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const b = h.built[0], counts = { interiorFaces: 0, exteriorFaces: 0 };
  b.group.updateMatrixWorld(true);
  const probe = (x, z, nx, nz, y) => new THREE.Raycaster(
    new THREE.Vector3(x + nx * .08, y, z + nz * .08),
    new THREE.Vector3(-nx, 0, -nz), 0, .12).intersectObject(b.group, true)
    .find(hit => !hit.object.material.transparent);
  // Probe both sides of the same CAD wall, away from windows and posters.
  // A leaking material envelope used to assign exterior stone to both sides.
  for (const x of [9.5, 13.1, 14.85, 20, 22, 24]) {
    const inside = 43.68, outside = 43.92;
    for (const [y, color] of [[.05, 0x7a827d], [.5, 0xe0e8de], [1.7, 0xf3f1ea], [2.7, 0xf3f1ea]]) {
      const inner = probe(x, inside, 0, -1, y);
      assert(inner?.object.material.color?.getHex() === color && Math.abs(inner.point.z - inside) < .003,
        '急救大厅南侧室内墙面误用外立面材质：' + [x, y, inside]);
      counts.interiorFaces++;
      const outer = probe(x, outside, 0, 1, y);
      assert(outer?.object.material.name === '外立面大理石' && Math.abs(outer.point.z - outside) < .003,
        '大厅南侧室外石材须与原柱外边齐平：' + [x, y, outside]);
      counts.exteriorFaces++;
    }
  }
  return counts;
}

export function checkWallJunctions(h, THREE) {
  const diagonal = Math.SQRT1_2;
  const front = [[27.72, 41.108, 1, 0], [27.707, 41.161, diagonal, diagonal]];
  const profiles = [
    { floors: [1, 2, 3], name: '预检分诊外墙倒角', faces: front, exterior: true },
    { floors: [1, 2, 3], name: 'LT1 东侧斜墙', faces: [[53.831, 10.48, 1, 0], [53.26, 11.095, diagonal, diagonal]] },
    { floors: [1], name: 'LT1 对侧通道', faces: [[55.173, 12.167, -diagonal, -diagonal],
      [55.173, 12.217, -diagonal, diagonal]] },
    { floors: [3], name: '被服间 FMZ1023 门边墙角', faces: [[21.391, 10.635, 1, 0], [21.28, 10.592, 0, -1]] },
    { floors: [1, 2], name: '急诊入口柱两侧外墙及候诊窗上下墙', exterior: true,
      faces: [9.035, 10.21, 13.9, 14.18, 14.4, 14.65].map(x => [x, 43.92, 0, 1]) },
    { floors: [1], name: '预检分诊斜窗端部上下墙', exterior: true,
      faces: [[26.985, 41.882, diagonal, diagonal]] },
  ];
  let rays = 0, collisions = 0;
  for (const { floors, name, faces, exterior } of profiles) for (const number of floors) {
    const b = h.built[number - 1];
    b.group.updateMatrixWorld(true);
    for (const [x, z, nx, nz] of faces) {
      const direction = new THREE.Vector3(-nx, 0, -nz);
      for (const y of exterior ? [.045, .62, 2.7, 4.03] : [.045, .48, 1.61, 2.65]) {
        for (const skew of [-.032, 0, .032]) {
          const at = new THREE.Vector3(x, b.floor.y + y, z);
          const from = at.clone().addScaledVector(direction, -.058)
            .add(new THREE.Vector3(-nz * skew, 0, nx * skew));
          const hit = new THREE.Raycaster(from, at.clone().sub(from).normalize(), 0, .11)
            .intersectObject(b.group, true).find(candidate => !candidate.object.material.transparent);
          if (!hit || hit.point.distanceTo(at) > .005 || (exterior && hit.object.material.name !== '外立面大理石'))
            throw new Error(`${number}F ${name}有断面或错台：${[x, z, y, skew]} / ${hit?.point.toArray()}`);
          rays++;
        }
      }
      if (b.collision.clear(x - nx * .025, z - nz * .025, 0, false))
        throw new Error(`${number}F ${name}的墙体碰撞未接合：${[x, z]}`);
      collisions++;
    }
  }
  return { rays, collisions };
}

export function checkEicuGlazing(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const b = h.built[2], counts = { glassSightlines: 0, sillFaces: 0, storeWallFaces: 0, collisions: 0, doorModes: 0, walkingSamples: 0 };
  b.group.updateMatrixWorld(true);
  const sweep = (x, z, y, nx, nz, side) => new THREE.Raycaster(
    new THREE.Vector3(x + nx * .25 * side, b.floor.y + y, z + nz * .25 * side),
    new THREE.Vector3(-nx * side, 0, -nz * side), 0, .50).intersectObject(b.group, true)
    // Inspect the complete wall/frame thickness, allowing 30 mm at either
    // face, without treating nearby room countertops as opaque pane backing.
    .filter(hit => Math.abs((hit.point.x - x) * nx + (hit.point.z - z) * nz) < .125);
  // Sample both directions across the full 182 mm frame, including its old
  // opaque room-side backing. Avoid the CAD end posts and intermediate posts.
  const apertures = [
    ...[27.65, 28.0, 28.8, 29.6, 30.4, 31.4].map(z => [3.60, z, 1, 0]),
    ...[3.9, 4.2, 4.6].map(x => [x, 27.30, 0, 1]),
  ];
  for (const [x, z, nx, nz] of apertures) {
    for (const side of [-1, 1]) {
      for (const y of [.99, 1.60, 2.92]) {
        const hits = sweep(x, z, y, nx, nz, side);
        assert(hits.some(hit => hit.object.material.transparent && hit.object.material.opacity < .3),
          'EICU治疗室缺少通透玻璃：' + [x, z, y, side]);
        assert(!hits.some(hit => !hit.object.material.transparent),
          'EICU治疗室玻璃被墙体或偏移竖框遮住：' + [x, z, y, side]);
        counts.glassSightlines++;
      }
      for (const [y, color] of [[.45, 0xe0e8de], [.923, 0x657978]]) {
        const hit = sweep(x, z, y, nx, nz, side).find(hit => !hit.object.material.transparent);
        assert(hit?.object.material.color.getHex() === color, 'EICU治疗室须保留900mm实心窗台及顶框');
        counts.sillFaces++;
      }
    }
    assert(!b.collision.clear(x, z), '玻璃隔断必须保留实际行走碰撞');
    counts.collisions++;
  }
  for (const z of [33.3, 33.8, 34.3, 34.9]) for (const side of [-1, 1]) for (const y of [1.30, 2.10, 2.85]) {
    const hits = sweep(3.60, z, y, 1, 0, side);
    assert(hits.length > 0 && hits.every(hit => !hit.object.material.transparent
      && hit.object.material.color?.getHex() === 0xf3f1ea), '库房侧须为连续白墙，不能保留玻璃或金属窗框');
    counts.storeWallFaces++;
  }
  for (const [x, z, nx, nz] of [[5.2685, 27.301, 0, 1], [3.60, 32.5265, -1, 0], [6.001, 32.5265, 1, 0]]) {
    const door = b.doors.find(d => Math.hypot(d.x - x, d.z - z) < .003);
    assert(door, '治疗室/库房原门缺失');
    for (const mode of ['manual', 'auto']) {
      door.hold = 0; door.update(10, null, 'manual');
      if (mode === 'manual') { door.activate(); door.update(.5, null, mode); }
      else door.update(.5, { x: x + nx * .65, z: z + nz * .65 }, mode);
      assert(door.open > .99, '治疗室/库房门无法开启：' + mode);
      for (let i = 0; i <= 20; i++) {
        const offset = -.55 + i * .055;
        assert(b.collision.clear(x + nx * offset, z + nz * offset), '隔断或家具阻挡原门通行');
        counts.walkingSamples++;
      }
      counts.doorModes++;
    }
    door.hold = 0; door.update(10, null, 'manual');
  }
  return counts;
}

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

export function checkDoorReveals(h, THREE) {
  const assert = (test, message) => { if (!test) throw new Error(message); };
  const counts = { windows: 0, shaftLeaves: 0, sideSamples: 0, states: 0 };
  for (const b of h.built) {
    const windows = [];
    b.group.children[1].traverse(o => {
      if (o.userData.doorGlass === 'vision') windows.push(o);
      if (o.userData.shaftDoor) {
        counts.shaftLeaves++;
        o.traverse(child => assert(!child.userData.doorGlass, 'Inspection door must remain opaque'));
      }
    });
    assert(windows.length === [102, 96, 98][b.floor.id - 1], 'Observation-window floor coverage changed');
    counts.windows += windows.length;
    const probe = () => {
      b.group.updateMatrixWorld(true);
      for (const glass of windows) for (const depth of [-.013, .013]) {
        const leaf = glass.parent;
        for (const [dx, dy, distance] of [[-1, 0, glass.scale.x / 2], [1, 0, glass.scale.x / 2],
          [0, -1, glass.scale.y / 2], [0, 1, glass.scale.y / 2]]) {
          const from = leaf.localToWorld(new THREE.Vector3(dy ? glass.scale.x * .137 : 0,
            glass.position.y + (dx ? glass.scale.y * .173 : 0), depth));
          const direction = new THREE.Vector3(dx, dy, 0).transformDirection(leaf.matrixWorld);
          const hits = new THREE.Raycaster(from, direction, 0, distance + .04).intersectObject(leaf, true)
            .filter(hit => !hit.object.material.transparent && Math.abs(hit.distance - distance) < .0005);
          assert(hits.length === 1,
            'Observation-window reveal has overlapping/missing opaque faces: ' + b.floor.id + 'F / ' + dx + ',' + dy);
          assert(hits[0].object.material.color?.getHex() === 0xa0aba1, 'Door panel remains exposed inside the frame');
          counts.sideSamples++;
        }
      }
      counts.states++;
    };
    for (const door of b.doors) { door.hold = 0; door.update(10, null, 'manual'); }
    probe();
    for (const step of [.18, .24]) {
      for (const door of b.doors) { door.activate(); door.update(step, null, 'manual'); }
      probe();
    }
    for (const door of b.doors) { door.hold = 0; door.update(10, null, 'manual'); }
  }
  // The original 321 glazed leaves include 25 now-reviewed opaque shaft leaves.
  assert(counts.windows === 296 && counts.shaftLeaves === 25, 'Observation-window/inspection-door coverage changed');
  return counts;
}

export function checkDoorRevealRendering(h, THREE) {
  // Exercise the real leaf geometry under moving perspective views. Flat
  // material IDs expose even a one-pixel door-panel intrusion into a reveal.
  let source;
  h.built[1].group.children[1].traverse(o => {
    if (!source && o.userData.doorGlass === 'vision' && o.parent.name === 'clinic 门扇') source = o;
  });
  if (!source) throw new Error('Missing clinic observation window for moving render check');
  const root = source.parent.clone(true);
  root.position.set(0, 0, 0); root.rotation.set(0, 0, 0);
  const frame = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
  const panel = new THREE.MeshBasicMaterial({ color: 0xff0000 });
  root.traverse(o => {
    if (!o.isMesh) return;
    if (o.material.transparent) o.visible = false;
    else o.material = o.material.color?.getHex() === 0xa0aba1 ? frame : panel;
  });
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000); scene.add(root);
  const camera = new THREE.PerspectiveCamera(35, 1, .02, 4);
  const target = new THREE.WebGLRenderTarget(512, 512);
  const previous = h.renderer.getRenderTarget();
  const counts = { frames: 0, framePixels: 0, panelPixels: 0, otherPixels: 0 };
  try {
    h.renderer.setRenderTarget(target);
    for (const side of [-1, 1]) for (const front of [-1, 1]) for (let step = 0; step < 9; step++) {
      const at = new THREE.Vector3(side * source.scale.x / 2,
        source.position.y + source.scale.y * .173, front * .013);
      camera.position.set(-side * (.15 + step * .025), at.y + .015 * Math.sin(step), front * .5);
      camera.lookAt(at); camera.updateMatrixWorld(true);
      h.renderer.render(scene, camera);
      const pixels = new Uint8Array(3 * 3 * 4);
      h.renderer.readRenderTargetPixels(target, 255, 255, 3, 3, pixels);
      for (let p = 0; p < pixels.length; p += 4) {
        if (pixels[p + 1] > 150 && pixels[p] < 50) counts.framePixels++;
        else if (pixels[p] > 150 && pixels[p + 1] < 50) counts.panelPixels++;
        else counts.otherPixels++;
      }
      counts.frames++;
    }
  } finally {
    h.renderer.setRenderTarget(previous);
    target.dispose(); frame.dispose(); panel.dispose();
  }
  if (counts.panelPixels || counts.otherPixels) throw new Error('Moving door-reveal render has non-frame pixels: ' + JSON.stringify(counts));
  return counts;
}

export function checkNorthFireWindows(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const counts = { addedPanes: 0, northBays: 0, sightlines: 0, sillHeads: 0, collisions: 0 };
  h.scene.updateMatrixWorld(true);
  for (const b of h.built) b.group.traverse(o => { if (o.userData.addedFireWindow) counts.addedPanes++; });
  assert(counts.addedPanes === 20, 'All 18 courtyard and two north fire ratings must exist');
  const b = h.built[2];
  for (const x0 of [35.399, 38.997]) {
    const w = b.floor.windows.find(w => Math.abs(w.a[0] - x0) < .003 && Math.abs(w.a[1] + 1.2) < .003);
    assert(w?.innerFireWindow?.evidence[1] === 'FC乙1', 'Missing north FC乙1 added pane');
    counts.northBays++;
    for (const t of [.13, .33, .53, .73, .90]) {
      const x = w.a[0] + (w.b[0] - w.a[0]) * t;
      for (const y of [1.3, 1.75, 2.2]) for (const side of [-1, 1]) {
        const hits = new THREE.Raycaster(new THREE.Vector3(x, b.floor.y + y, -1.2 + side * .46),
          new THREE.Vector3(0, 0, -side), 0, .92).intersectObject(b.group, true);
        assert(!hits.some(hit => !hit.object.material.transparent), 'Opaque backing behind north FC乙1');
        assert(new Set(hits.filter(hit => hit.object.material.color?.getHex() === 0xb5dcd2)
           .map(hit => hit.object)).size === 1, 'North FC乙1 must use one compact glazing assembly');
        counts.sightlines++;
      }
      for (const y of [.3, 2.8]) {
        const hits = new THREE.Raycaster(new THREE.Vector3(x, b.floor.y + y, -.73),
          new THREE.Vector3(0, 0, -1), 0, .94).intersectObject(b.group, true);
        assert(hits.some(hit => !hit.object.material.transparent), 'North FC乙1 sill/head missing');
        counts.sillHeads++;
      }
      for (const z of [-1.2 - w.depth * .35, -1.2, -1.2 + w.depth * .35]) {
        assert(!b.collision.clear(x, z, .02, false), 'North window must block walking within its original wall');
        counts.collisions++;
      }
    }
  }
  const pier = new THREE.Raycaster(new THREE.Vector3(38.5, b.floor.y + 1.7, -.7),
    new THREE.Vector3(0, 0, -1), 0, 1);
  assert(pier.intersectObject(b.group, true).some(hit => !hit.object.material.transparent), 'Preserve the north masonry pier');
  return counts;
}

export function checkCourtyardWindows(h, THREE) {
  const assert = (test, message) => { if (!test) throw new Error(message); };
  const counts = { bays: 0, throughSamples: 0, solidSamples: 0, innerFireWindows: 0, collisionSamples: 0 };
  h.scene.updateMatrixWorld(true);
  for (const b of h.built) {
    const innerPanes = [];
    b.group.traverse(o => { if (o.userData.courtyardFireWindow) innerPanes.push(o); });
    assert(innerPanes.length === 6, 'All six courtyard fire ratings must remain on each floor');
    counts.innerFireWindows += innerPanes.length;
    for (const w of b.floor.windows.filter(w => w.outside && w.a[0] > 8 && w.b[0] < 16.8
      && w.a[1] > 16 && w.b[1] < 30.1)) {
      counts.bays++;
      const length = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
      const dx = (w.b[0] - w.a[0]) / length, dz = (w.b[1] - w.a[1]) / length;
      const normal = new THREE.Vector3(-dz, 0, dx);
      // The south C2″ has a real 600×102 mm return behind its jamb: probe
      // its glass locally. Fire bays must remain clear across the original
      // retrofit strokes too, including the former false-wall locations.
      const reach = w.innerFireWindow ? .40 : .10;
      for (const t of [.17, .48, .81]) {
        const x = w.a[0] + (w.b[0] - w.a[0]) * t, z = w.a[1] + (w.b[1] - w.a[1]) * t;
        for (const y of [1.25, 1.7, 2.15]) for (const side of [-1, 1]) {
          const at = new THREE.Vector3(x, b.floor.y + y, z);
          const ray = new THREE.Raycaster(at.clone().addScaledVector(normal, side * reach),
            normal.clone().multiplyScalar(-side), 0, reach * 2);
          const hits = ray.intersectObject(b.group, true);
          assert(!hits.some(hit => !hit.object.material.transparent),
            'A solid surface blocks a courtyard window: ' + b.floor.id + 'F / ' + JSON.stringify(w.a));
          assert(new Set(hits.filter(hit => hit.object.material.color?.getHex() === 0xb5dcd2)
             .map(hit => hit.object)).size === 1, 'Every courtyard window must have one optical surface');
          counts.throughSamples++;
        }
        for (const y of [.30, 2.8]) {
          const ray = new THREE.Raycaster(new THREE.Vector3(x, b.floor.y + y, z).addScaledVector(normal, .30),
            normal.clone().negate(), 0, .60);
          assert(ray.intersectObject(b.group, true).some(hit => !hit.object.material.transparent),
             'Courtyard window sill/head was removed with the false wall');
          counts.solidSamples++;
        }
        assert(!b.collision.clear(x, z, .02, false), 'A restored window must still block walking');
        counts.collisionSamples++;
        if (w.innerFireWindow) {
          for (const offset of [-w.depth * .35, w.depth * .35]) {
            assert(!b.collision.clear(x + normal.x * offset, z + normal.z * offset, .02, false),
              'The compact fire assembly must retain the original opening collision');
            counts.collisionSamples++;
          }
        }
      }
    }
    const pier = new THREE.Raycaster(new THREE.Vector3(13.55, b.floor.y + 1.7, 19.60)
      .add(new THREE.Vector3(-.3, 0, .3)), new THREE.Vector3(1, 0, -1).normalize(), 0, .85);
    assert(pier.intersectObject(b.group, true).some(hit => !hit.object.material.transparent),
      'The masonry pier between the windows must remain solid');
    counts.solidSamples++;
    // The sill/head occupy the measured outer opening only. The historical
    // inner-frame offset is a CAD reference, not an extra wall envelope.
    for (const y of [.4, 2.8]) for (const side of [-1, 1]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(9.43, b.floor.y + y, 16.8 + side * .5),
        new THREE.Vector3(0, 0, -side), 0, 1);
      const hit = ray.intersectObject(b.group, true).find(hit => !hit.object.material.transparent);
      assert(hit && Math.abs(hit.point.z - 16.8) <= .125,
        'North sill/head must stay within the original 240 mm wall');
      counts.solidSamples++;
    }
  }
  // The recovered diagonal end of the 2F injection-room screen is also
  // inside these courtyard bounds and must pass the same opening probes.
  assert(counts.bays === 30 && counts.innerFireWindows === 18 && counts.throughSamples === 540,
    'Courtyard window coverage is incomplete: ' + JSON.stringify(counts));
  return counts;
}

export function checkCourtyardReturns(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  let faces = 0, collision = 0;
  h.scene.updateMatrixWorld(true);
  for (const b of h.built) {
    const patches = [
      { a: [16.11, 22.32], b: [16.29, 22.50], normal: [-Math.SQRT1_2, Math.SQRT1_2] },
      { a: [16.40, 23.21], b: [16.40, b.floor.id === 1 ? 23.54 : b.floor.id === 2 ? 23.44 : 23.23], normal: [-1, 0] },
    ];
    for (const { a, b: end, normal: [nx, nz] } of patches) {
      const steps = Math.max(2, Math.ceil(Math.hypot(end[0] - a[0], end[1] - a[1]) / .01));
      for (let i = 1; i < steps; i++) {
        const t = i / steps, x = a[0] + (end[0] - a[0]) * t, z = a[1] + (end[1] - a[1]) * t;
        for (const y of b.floor.id < 3 ? [.02, .06, .10, .5, .95, 1.6, 2.5, 2.8, 3.55, 4.17]
          : [.02, .06, .10, .5, .95, 1.6, 2.5, 2.8]) {
          const ray = new THREE.Raycaster(new THREE.Vector3(x + nx * .12, b.floor.y + y, z + nz * .12),
            new THREE.Vector3(-nx, 0, -nz), 0, .15);
          const hit = ray.intersectObject(b.group, true).find(hit => !hit.object.material.transparent);
          assert(hit && Math.abs(hit.distance - .12) < .006, 'Missing rendered courtyard return: ' + b.floor.id + 'F / ' + x + ',' + z + ' / ' + y);
          faces++;
        }
        assert(!b.collision.clear(x - nx * .03, z - nz * .03, .02, false), 'Recovered wall must also block walking');
        collision++;
      }
    }
  }
  return { faces, collision };
}

export function checkColumnCladding(h, THREE, wallContinuity, stairs) {
  const assert = (test, message) => { if (!test) throw new Error(message); };
  const inside = (ring, x, z) => {
    let hit = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [a, b] = ring[i], [c, d] = ring[j];
      if ((b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a) hit = !hit;
    }
    return hit;
  };
  const wallColors = [0x7a827d, 0xe0e8de, 0xf3f1ea];
  const metal = 0xaeb8b8;
  const counts = { columns: 0, sharedCanopyRecords: 0, colonnadeRecords: 0, lobbySleeves: 0, exterior: 0, stairFaces: 0, voidFaces: 0, clinicalFaces: 0,
    flush: 0, exposed: 0, boundarySamples: 0, courtyardViews: 0, cadJoints: 0 };
  h.scene.updateMatrixWorld(true);
  for (const b of h.built) {
    const envelope = b.floor.facade;
    // Independent source footprints, not the builder's assembled face list.
    const openingPlanes = [...b.floor.windows, ...b.floor.doors, ...b.floor.passages || []].map(opening => {
      const { a, b: c } = opening, depth = opening.depth || .18;
      const length = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const nx = -(c[1] - a[1]) / length * depth / 2, nz = (c[0] - a[0]) / length * depth / 2;
      return [[[a[0] + nx, a[1] + nz], [c[0] + nx, c[1] + nz],
        [c[0] - nx, c[1] - nz], [a[0] - nx, a[1] - nz]]];
    });
    const continuesWall = wallContinuity([...b.floor.walls, ...openingPlanes, ...b.floor.glassPartitions || []], { tolerance: .025 });
    const masonry = [...b.floor.walls, ...b.floor.columns];
    assert(envelope?.length === 2, 'Missing actual facade material envelope');
    const meshes = [];
    b.group.children[0].traverse(o => {
      if (o.isMesh && !o.material.transparent &&
        (o.material.name === '外立面大理石' || [0xaeb8b8, 0xe4dfd2, 0x7a827d, 0xe0e8de, 0xf3f1ea, 0xe8f0ed]
          .includes(o.material.color?.getHex()))) meshes.push(o);
    });
    for (const [index, polygon] of b.floor.columns.entries()) {
      counts.columns++;
      if (b.floor.canopyColumnIndices?.includes(index)) { counts.sharedCanopyRecords++; continue; }
      // These original free-standing roof columns now have their complete
      // stone surfaces and height verified by checkPhotoFacade, not indoor
      // skirting/guard bands on a nominal slab boundary outside the room.
      if (b.floor.openColonnade?.columnIndices.includes(index)) { counts.colonnadeRecords++; continue; }
      const ring = [...polygon[0]];
      // The two bespoke rounded lobby wraps have their own quartz finish.
      if (b.floor.id === 1 && ring.length === 52) { counts.lobbySleeves++; continue; }
      if (ring.reduce((sum, a, i) => {
        const c = ring[(i + 1) % ring.length]; return sum + a[0] * c[1] - a[1] * c[0];
      }, 0) > 0) ring.reverse();
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], c = ring[(i + 1) % ring.length];
        const dx = c[0] - a[0], dz = c[1] - a[1], len = Math.hypot(dx, dz);
        if (len < .003) continue;
        const normal = new THREE.Vector3(-dz / len, 0, dx / len);
        const flush = continuesWall(a, c);
        for (const t of [.21, .53, .81]) {
          const x = a[0] + dx * t, z = a[1] + dz * t;
          const px = x + normal.x * .01, pz = z + normal.z * .01;
          if (masonry.some(([outer, ...holes]) => inside(outer, px, pz) && !holes.some(hole => inside(hole, px, pz)))) continue;
          const exterior = !inside(envelope[0], px, pz) || inside(envelope[1], px, pz);
          const stair = stairs.some(s => inside(s.enclosures[b.floor.id - 1], x + normal.x * .4, z + normal.z * .4));
          const clinical = (b.floor.clinicalRooms ?? []).some(room => inside(room.inner[0], px, pz)
            && !inside(room.inner[0], x - normal.x * .008, z - normal.z * .008));
          const overAtrium = b.floor.id === 2 && inside(b.floor.atrium, px, pz);
          for (const [band, y] of [.06, .55, 1.5].entries()) {
            const at = new THREE.Vector3(x, b.floor.y + y, z);
            const ray = new THREE.Raycaster(at.clone().addScaledVector(normal, .012),
              normal.clone().negate(), 0, .024);
            const hits = ray.intersectObjects(meshes, false).filter(hit => hit.point.distanceTo(at) < (stair ? .004 : .0015));
            assert(hits.length, 'Missing actual column face: ' + b.floor.id + 'F / ' + [index, x, z, y]);
            if (stair) {
              assert(hits.every(hit => [wallColors[0], wallColors[2]].includes(hit.object.material.color.getHex())
                && hit.object.material.metalness === 0), 'Stair column must continue the shaft wall and trim: ' + b.floor.id + 'F / ' + x + ',' + z);
              counts.stairFaces++;
            } else if (exterior) {
              assert(hits.every(hit => hit.object.material.name === '外立面大理石'),
                'Exterior column retains an indoor finish: ' + b.floor.id + 'F / ' + x + ',' + z);
              assert(hits.every(hit => hit.object.material.metalness === 0 && hit.object.material.map),
                'Exterior column must use nonmetallic marble tiling');
              counts.exterior++;
            } else if (clinical) {
              assert(hits.every(hit => hit.object.material.color.getHex() === 0xe8f0ed && !hit.object.material.map),
                '原柱在洁净完成面上须连续使用手术区墙面：' + b.floor.id + 'F / ' + x + ',' + z);
              counts.clinicalFaces++;
            } else if (overAtrium) {
              assert(hits.every(hit => hit.object.material.color.getHex() === 0xf3f1ea && hit.object.material.metalness === 0),
                '通高门厅柱应连续刷白，不可出现悬空的金属护板：' + b.floor.id + 'F / ' + x + ',' + z);
              counts.voidFaces++;
            } else {
              const nearCorner = band === 1 && Math.min(t, 1 - t) * len <= .0481;
              assert(hits.some(hit => hit.object.material.color.getHex() === wallColors[band]
                || nearCorner && hit.object.material.color.getHex() === metal),
                'Incorrect flush or projecting column finish: ' + b.floor.id + 'F / ' + x + ',' + z);
              if (!nearCorner) assert(hits.every(hit => hit.object.material.color.getHex() !== metal),
                'Metal appears away from an exposed corner');
              counts[flush ? 'flush' : 'exposed']++;
            }
            counts.boundarySamples++;
          }
        }
      }
    }
    // Independent source checks: the same 400 mm west-corridor column is
    // flush east and projects into the clinic west on 建筑14–16. On 建筑15
    // the south pillar at the staff-room glass is flush; the north one projects.
    const joints = [[6.092, 18.68, 1, 0], [5.69, 18.85, -1, 0], [8.61, 22.80, -1, 0]];
    if (b.floor.id === 3) joints.push([21.412, 29.60, 1, 0], [20.35, 5.792, 0, 1], [38.40, 5.792, 0, 1]);
    if (b.floor.id === 2) joints.push([.24, 22.602, 0, -1], [.23, 18.902, 0, 1],
      ...[24.76, 24.888, 25.06, 25.251, 25.4, 29.2, 29.54].map(z => [34.708, z, -1, 0]),
      [34.4, 22.72, -1, 0]);
    for (const [x, z, nx, nz] of joints) for (const [i, y] of [.06, .55, 1.5].entries()) {
      const ray = new THREE.Raycaster(new THREE.Vector3(x + nx * .016, b.floor.y + y, z + nz * .016),
        new THREE.Vector3(-nx, 0, -nz), 0, .032);
      const hit = ray.intersectObjects(meshes, false)[0];
      assert(hit?.object.material.color.getHex() === wallColors[i] && Math.abs(hit.distance - .016) < .0014,
        'CAD clinic joint finish does not follow its exposed profile: ' + b.floor.id + 'F / ' + x + ',' + z);
      counts.cadJoints++;
    }
    if (b.floor.id === 2) {
      // Measure both short legs at every corner, including the 2F pier that
      // used to have a broad stripe only on its north half.
      const guards = [[34.4, 22.312, -1, 0], [34.424, 22.288, 0, -1],
        [34.4, 23.166, -1, 0], [34.424, 23.190, 0, 1]];
      for (const [x, nx] of [[27.318, -1], [27.72, 1]]) for (const [z, nz] of [[24.812, -1], [25.21, 1]]) {
        guards.push([x, z - nz * .024, nx, 0], [x - nx * .024, z, 0, nz]);
      }
      for (const [x, z, nx, nz] of guards) {
        const ray = new THREE.Raycaster(new THREE.Vector3(x + nx * .014, b.floor.y + .55, z + nz * .014),
          new THREE.Vector3(-nx, 0, -nz), 0, .028);
        assert(ray.intersectObjects(meshes, false)[0]?.object.material.color.getHex() === metal,
          '柱角两侧须相接为一条金属护角：' + [x, z, nx, nz]);
        counts.cadJoints++;
      }
    }
    // Independent sight lines from courtyard air to the exposed column
    // returns that the old slab-only boundary misclassified as indoors.
    for (const y of [.55, 1.5]) {
      // The restored FC甲5 jamb now occludes the old z=22.3 sight line.
      // z=22.8 targets the exposed original column instead of its window reveal.
      for (const [x, z, dx, dz] of [[15.8, 22.8, 1, 0], [9.5, 22.8, -1, 0], [14.4, 28.8, 0, 1]]) {
        const ray = new THREE.Raycaster(new THREE.Vector3(x, b.floor.y + y, z),
          new THREE.Vector3(dx, 0, dz), 0, 1.4);
        const hit = ray.intersectObjects(meshes, false)[0];
        assert(hit?.object.material.name === '外立面大理石', 'Lightwell column has exposed indoor cladding: '
          + b.floor.id + 'F / ' + x + ',' + z + ' / ' + y + ' / ' + hit?.point.toArray() + ' / ' + hit?.object.material.name);
        counts.courtyardViews++;
      }
    }
  }
  assert(counts.columns === 251 && counts.lobbySleeves === 2 && counts.sharedCanopyRecords === 4
    && counts.exterior > 0 && counts.flush > 0 && counts.exposed > 0,
    'Column coverage is incomplete');
  return counts;
}
