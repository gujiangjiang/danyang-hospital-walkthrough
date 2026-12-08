// Inspect actual installed stickers after batching, with independent coverage,
// surveyed doorway directions, full footprints and grazing-view GPU checks.
export function checkFloorGuides(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const counts = { overviews: 0, arrows: 0, footprintSamples: 0, textures: 0, destinations: 0,
    walkingSamples: 0, eicuOnly: false, legacyLines: 0 };
  const textures = new Set(), installed = new Map();
  const inRing = (ring, x, z) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i], b = ring[j];
      if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
    return inside;
  };
  const inRoom = (poly, x, z) => inRing(poly[0], x, z) && !poly.slice(1).some(ring => inRing(ring, x, z));
  const overlap = (a, b) => [a, b].every(ring => ring.every((p, i) => {
    const q = ring[(i + 1) % ring.length], nx = p[1] - q[1], nz = q[0] - p[0];
    const aa = a.map(([x, z]) => x * nx + z * nz), bb = b.map(([x, z]) => x * nx + z * nz);
    return Math.max(...aa) > Math.min(...bb) + 1e-6 && Math.max(...bb) > Math.min(...aa) + 1e-6;
  }));
  h.scene.updateMatrixWorld(true);
  for (const b of h.built) {
    const stickers = [];
    b.group.traverse(o => {
      if (o.userData.floorRoute || o.name.includes('连续地面引导线')) counts.legacyLines++;
      if (o.userData.floorGuide) stickers.push(o);
    });
    const inventory = b.group.children.flatMap(c => c.userData.floorWayfinding || []);
    assert(stickers.length === inventory.length && stickers.length > 0, 'Missing installed floor stickers: ' + b.floor.id);
    const corridor = b.floor.id === 3 ? b.floor.rooms.find(poly => inRoom(poly, 7.35, 6.8)) : null;
    const waiting = b.group.children.map(c => c.userData.pharmacyWaiting).find(Boolean);
    for (const [index, sticker] of stickers.entries()) {
      const spec = sticker.userData.floorGuide, key = b.floor.id + ':' + spec.id;
      assert(!installed.has(key), 'Duplicate floor sticker: ' + key); installed.set(key, sticker);
      assert(sticker.userData.keepSeparate && sticker.geometry.type === 'PlaneGeometry', 'Sticker lost its native footprint: ' + key);
      assert(Math.abs(sticker.position.y - .014) < .001 && !sticker.material.depthWrite
        && sticker.material.polygonOffset && sticker.material.alphaTest > .4, 'Unstable floor-sticker depth: ' + key);
      const [width, depth] = spec.size;
      for (let x = -width / 2; x < width / 2 + .079; x += .08) for (let z = -depth / 2; z < depth / 2 + .079; z += .08) {
        const p = sticker.localToWorld(new THREE.Vector3(Math.min(width / 2, x), Math.min(depth / 2, z), 0));
        assert(b.collision.clear(p.x, p.z, .025, false), 'Floor sticker clips a wall, column or furniture: ' + key);
        if (b.floor.id === 3) assert(p.x < 9 && corridor && inRoom(corridor, p.x, p.z), '3F ward side must have no floor stickers: ' + key);
        counts.footprintSamples++;
      }
      for (const other of stickers.slice(index + 1))
        assert(!overlap(spec.polygon, other.userData.floorGuide.polygon), 'Floor stickers overlap: ' + key);
      if (waiting) for (const p of Object.values(waiting).filter(Array.isArray))
        assert(!overlap(spec.polygon, p), 'Floor sticker covers pharmacy waiting area: ' + key);
      if (!textures.has(sticker.material.map)) {
        textures.add(sticker.material.map);
        const image = sticker.material.map.image;
        assert(image?.getContext && image.width >= 256 && image.height >= (spec.kind === 'overview' ? 230 : 480), 'Floor-sticker texture is missing or too small: ' + key);
        const pixels = image.getContext('2d').getImageData(0, 0, image.width, image.height).data;
        let color = 0, white = 0, clear = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          if (!pixels[i + 3]) clear++;
          else if (Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) > 230) white++;
          else color++;
        }
        assert(color > image.width * image.height * .2 && white > 1800 && clear > 1800,
          'Floor sticker must have solid color, white lettering and a cut-out silhouette: ' + key);
        counts.textures++;
      }
      counts[spec.kind === 'overview' ? 'overviews' : 'arrows']++;
    }
  }
  assert(counts.legacyLines === 0, 'Legacy painted routes remain');
  assert(counts.overviews === 12 && counts.arrows === 46, 'Missing entrance overviews or corridor arrows');
  for (const key of ['1:emergency-clinics', '1:emergency-service', '1:emergency-resuscitation',
    '1:inpatient-clinics', '1:inpatient-lifts', '1:inpatient-emergency', '2:emergency-lift-lab',
    '2:emergency-lift-treatment', '2:patient-lift-infusion', '2:patient-lift-lab', '2:infusion-zones', '3:eicu-lift'])
    assert(installed.get(key)?.userData.floorGuide.kind === 'overview', 'Missing entrance overview: ' + key);
  for (const [floor, id, x, z] of [
    [1, 'hall-resuscitation', 22.4725, 35.399], [1, 'hall-inpatient', 27.599, 37.5135],
    [1, 'imaging-ct', 22.0495, 5.689], [1, 'imaging-dr', 33.2695, 5.689],
    [2, 'lab-east-entry', 46.9985, 5.499], [2, 'surgery-entry', 4.801, 23.749],
    [2, 'dsa-entry', 14.290, 34.0045], [3, 'eicu-entry', 5.781, 21.5495],
  ]) {
    const b = h.built[floor - 1], sticker = installed.get(floor + ':' + id);
    const door = b.floor.doors.find(d => Math.hypot((d.a[0] + d.b[0]) / 2 - x, (d.a[1] + d.b[1]) / 2 - z) < .02);
    assert(door && sticker, 'Missing surveyed destination: ' + id);
    const from = sticker.getWorldPosition(new THREE.Vector3()), direction = new THREE.Vector3(0, 1, 0).transformDirection(sticker.matrixWorld);
    const delta = new THREE.Vector3(x - from.x, 0, z - from.z), distance = delta.length();
    assert(direction.dot(delta.normalize()) > .999, 'Floor arrow points away from the real destination: ' + id);
    for (let d = 0; d <= distance; d += .06) {
      assert(b.collision.clear(from.x + delta.x * d, from.z + delta.z * d, .235, false), 'Destination approach is obstructed: ' + id);
      counts.walkingSamples++;
    }
    counts.destinations++;
  }
  // The sampling queue is in the open north-side lobby. The south door at
  // x=18.855 leads to 弱电间 and must never be treated as the sampling entrance.
  const sampling = installed.get('2:sampling'), labApproach = installed.get('2:lab-west-approach');
  const samplingHeading = new THREE.Vector3(0, 1, 0).transformDirection(sampling.matrixWorld);
  const labHeading = new THREE.Vector3(0, 1, 0).transformDirection(labApproach.matrixWorld);
  assert(samplingHeading.z < -.999 && labHeading.x > .999,
    'Sampling must point north into its public waiting area; laboratory guidance must continue east to the main entrance');
  const second = h.built[1];
  const samplingLobby = second.floor.rooms.find(poly => inRoom(poly, 18.85, 4.2));
  for (let z = 6.85; z >= 4.2; z -= .06) {
    assert(samplingLobby && inRoom(samplingLobby, 18.85, z) && second.collision.clear(18.85, z, .235, false),
      'Sampling arrow leaves its real public approach');
    counts.walkingSamples++;
  }
  const nebulizer = installed.get('2:infusion-nebulizer');
  assert(nebulizer, 'Missing nebulizer approach arrow');
  const face = new THREE.Vector3(0, 0, 1).transformDirection(nebulizer.matrixWorld);
  const heading = new THREE.Vector3(0, 1, 0).transformDirection(nebulizer.matrixWorld);
  assert(face.y > .999999 && Math.abs(heading.x) < .0001 && heading.z < -.999999,
    'Nebulizer floor arrow must lie flat and point straight along the north–south aisle');
  const approach = nebulizer.getWorldPosition(new THREE.Vector3());
  for (let z = approach.z; z >= 11.07; z -= .06) {
    assert(second.collision.clear(approach.x, z, .235, false), 'Nebulizer arrow points into furniture or a column');
    counts.walkingSamples++;
  }
  counts.serviceDirections = 3;
  counts.eicuOnly = true;
  return counts;
}

export function checkFloorGuideRendering(h, THREE) {
  const counts = { stickers: 0, frames: 0, visiblePixels: 0 };
  const target = new THREE.WebGLRenderTarget(960, 640);
  const camera = new THREE.PerspectiveCamera(63, 1.5, .035, 50);
  const black = new THREE.MeshBasicMaterial({ color: 0, side: THREE.DoubleSide });
  const saved = [], previous = h.renderer.getRenderTarget(), fog = h.scene.fog, background = h.scene.background;
  h.scene.traverse(o => {
    if (!o.isMesh) return;
    saved.push([o, o.material, o.visible]);
    if (o.material.transparent) o.visible = false;
    else o.material = black;
  });
  h.scene.fog = null; h.scene.background = new THREE.Color(0);
  try {
    for (const b of h.built) {
      const guides = saved.filter(([o]) => o.userData.floorGuide && b.group.getObjectById(o.id));
      for (const [sticker, original] of guides) {
        const image = original.map.image, canvas = document.createElement('canvas');
        canvas.width = image.width; canvas.height = image.height;
        const context = canvas.getContext('2d'); context.drawImage(image, 0, 0);
        context.globalCompositeOperation = 'source-in'; context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        const mask = new THREE.CanvasTexture(canvas);
        const material = original.clone(); material.map = mask; material.color.setHex(0x00ff00); sticker.material = material;
        const at = sticker.getWorldPosition(new THREE.Vector3());
        const forward = new THREE.Vector3(0, 1, 0).transformDirection(sticker.matrixWorld);
        // Test both standing distance and a longer grazing view, preserving the
        // real floor and real occluders in the same GPU depth buffer.
        for (const distance of [2.6, 5.2]) {
          let found = false;
          for (const angle of [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2, Math.PI]) {
            const approach = forward.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
            camera.position.copy(at).addScaledVector(approach, -distance); camera.position.y = b.floor.y + 1.67;
            if (!b.collision.clear(camera.position.x, camera.position.z, .235, false)) continue;
            const delta = at.clone().sub(camera.position);
            const hits = new THREE.Raycaster(camera.position, delta.clone().normalize(), 0, delta.length() + .01).intersectObject(b.group, true);
            if (hits.find(hit => hit.object.visible)?.object === sticker) { found = true; break; }
          }
          if (!found) throw new Error('No public viewing position for floor sticker: ' + sticker.userData.floorGuide.id + ' / ' + distance);
          camera.lookAt(at); camera.updateMatrixWorld(true);
          h.renderer.setRenderTarget(target);
          material.depthTest = false; h.renderer.render(h.scene, camera);
          const expected = new Uint8Array(960 * 640 * 4); h.renderer.readRenderTargetPixels(target, 0, 0, 960, 640, expected);
          material.depthTest = true; h.renderer.render(h.scene, camera);
          const actual = new Uint8Array(expected.length); h.renderer.readRenderTargetPixels(target, 0, 0, 960, 640, actual);
          let visible = 0, missing = 0;
          const [width, depth] = sticker.userData.floorGuide.size;
          for (let x = -.35; x <= .35; x += .175) for (let y = -.36; y <= .36; y += .09) {
            const p = sticker.localToWorld(new THREE.Vector3(x * width, y * depth, 0));
            const delta = p.clone().sub(camera.position);
            const hit = new THREE.Raycaster(camera.position, delta.clone().normalize(), 0, delta.length() + .002)
              .intersectObject(b.group, true).find(hit => hit.object.visible);
            if (hit?.object !== sticker) continue;
            const screen = p.project(camera), px = Math.round((screen.x + 1) * 480), py = Math.round((screen.y + 1) * 320);
            if (px < 2 || px > 957 || py < 2 || py > 637) continue;
            for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
              const i = ((py + dy) * 960 + px + dx) * 4;
              if (expected[i + 1] < 35 || expected[i] > 8 || expected[i + 2] > 8) continue;
              if (actual[i + 1] + 12 >= expected[i + 1] * .85) visible++;
              else {
                // The centre probe may be visible while an adjacent pixel is
                // behind the real door frame. Exclude that pixel only when an
                // independent ray proves a nearer architectural occluder.
                const ray = new THREE.Raycaster();
                ray.setFromCamera(new THREE.Vector2((px + dx + .5) / 480 - 1, (py + dy + .5) / 320 - 1), camera);
                const first = ray.intersectObject(b.group, true).find(hit => hit.object.visible);
                if (first?.object === sticker) missing++;
              }
            }
          }
          if (visible < 20 || missing > (visible + missing) * .025)
            throw new Error('Floor hides or clips a sticker in the real depth buffer: ' + b.floor.id + ':' + sticker.userData.floorGuide.id
              + ' / distance ' + distance + ' / ' + visible + ',' + missing);
          counts.visiblePixels += visible; counts.frames += 2;
        }
        sticker.material = black; material.dispose(); mask.dispose(); counts.stickers++;
      }
    }
  } finally {
    for (const [o, material, visible] of saved) { o.material = material; o.visible = visible; }
    h.scene.fog = fog; h.scene.background = background;
    h.renderer.setRenderTarget(previous); target.dispose(); black.dispose();
  }
  return counts;
}
