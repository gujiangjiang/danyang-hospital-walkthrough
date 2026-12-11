// GPU checks use an independent, seamless plane. Any dark AO pixel on that
// plane is a false occluder, regardless of how the hospital was constructed.
export function checkPlanarLighting(h, THREE, contactLighting) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const renderer = h.renderer, size = renderer.getSize(new THREE.Vector2());
  const previous = renderer.getRenderTarget();
  const scene = new THREE.Scene();
  const geometry = new THREE.PlaneGeometry(400, 400);
  const material = new THREE.MeshBasicMaterial({ color: 0x808080 });
  const plane = new THREE.Mesh(geometry, material);
  scene.add(plane);
  const camera = new THREE.PerspectiveCamera(63, 1, .035, 260);
  const pipeline = contactLighting(renderer, scene, camera);
  assert(pipeline.ao, '桌面 GPU 必须实际执行 AO 回归');
  const read = () => {
    const target = pipeline.ao.pdRenderTarget;
    const pixels = new Uint16Array(target.width * target.height * 4);
    renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, pixels);
    let min = 1, max = 0, dark = 0, samples = 0;
    for (let y = Math.floor(target.height * .3); y < target.height * .7; y++)
      for (let x = Math.floor(target.width * .3); x < target.width * .7; x++) {
        const value = THREE.DataUtils.fromHalfFloat(pixels[(y * target.width + x) * 4]);
        assert(Number.isFinite(value), 'AO 含无效像素');
        min = Math.min(min, value); max = Math.max(max, value); samples++;
        // Allow 1% for 24-bit depth / half-float rounding at the 80 m views.
        // The original defect produces 20–50% local losses on this surface.
        if (value < .99) dark++;
      }
    return { min, max, dark, samples };
  };
  const result = { frames: 0, pixels: 0, min: 1, falseOcclusionPixels: 0, contactPixels: 0 };
  let boxGeometry, cornerGeometry;
  try {
    // 1000 × .58 is an exact integer. This catches ambiguous depth/normal
    // rounding at UVs on texel boundaries, invisible at many other sizes.
    for (const [width, height] of [[512, 384], [723, 694], [1440, 1000]]) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height; camera.updateProjectionMatrix(); pipeline.resize();
      for (const rotation of [[0, 0, 0], [0, .57, 0], [-Math.PI / 2, 0, 0]]) {
        plane.rotation.set(...rotation); plane.updateMatrixWorld(true);
        for (const angle of [.6, .95, .99]) for (const distance of [3, 10, 40, 80])
          for (const jitter of [0, .007, .019]) {
            camera.position.set(distance * angle + jitter, 2, distance * Math.sqrt(1 - angle * angle))
              .applyQuaternion(plane.quaternion);
            camera.lookAt(new THREE.Vector3(0, 3, 0).applyQuaternion(plane.quaternion));
            camera.updateMatrixWorld(true); pipeline.draw();
            const frame = read();
            result.frames++; result.pixels += frame.samples;
            result.min = Math.min(result.min, frame.min); result.falseOcclusionPixels += frame.dark;
          }
      }
    }
    assert(result.falseOcclusionPixels === 0,
      '无接缝平面出现点状假阴影：' + JSON.stringify(result));
    // A real solid touching the plane must still cast contact occlusion.
    plane.rotation.set(0, 0, 0);
    boxGeometry = new THREE.BoxGeometry(.8, .8, .8);
    const box = new THREE.Mesh(boxGeometry, material); box.position.z = .4; scene.add(box);
    camera.position.set(1.1, .8, 2.8); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(true);
    pipeline.draw();
    result.contactPixels = read().dark;
    assert(result.contactPixels > 40, '真实接触阴影丢失，不能以禁用 AO 通过平面检查');
    // A solid convex corner must not shadow either of its own outer faces.
    // Include the crease: a seamless plane alone cannot test depth derivatives
    // across surfaces that have different normals.
    plane.visible = false; box.visible = false;
    cornerGeometry = new THREE.BoxGeometry(20, 20, 20);
    const corner = new THREE.Mesh(cornerGeometry, material); corner.position.set(-10, 0, -10); scene.add(corner);
    result.convexCorner = { frames: 0, pixels: 0, falseOcclusionPixels: 0, min: 1 };
    for (const [width, height] of [[723, 694], [1440, 1000]]) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height; camera.updateProjectionMatrix(); pipeline.resize();
      for (const jitter of [0, .007, .019]) {
        camera.position.set(3.28 + jitter, 0, 8.85 + jitter); camera.lookAt(0, 0, 0);
        camera.updateMatrixWorld(true); pipeline.draw();
        const frame = read();
        result.convexCorner.frames++; result.convexCorner.pixels += frame.samples;
        result.convexCorner.min = Math.min(result.convexCorner.min, frame.min);
        result.convexCorner.falseOcclusionPixels += frame.dark;
      }
    }
    assert(result.convexCorner.falseOcclusionPixels === 0,
      '凸转角出现点状假阴影：' + JSON.stringify(result.convexCorner));
    return result;
  } finally {
    pipeline.dispose(); geometry.dispose(); boxGeometry?.dispose(); cornerGeometry?.dispose(); material.dispose();
    renderer.setSize(size.x, size.y, false); renderer.setRenderTarget(previous);
  }
}

// Inspect the real acute corner reported beside 310. Its joined wall meshes
// must remain covered, and the contact pass must not turn the crease white.
export async function checkTriangleShaftLighting(h, THREE) {
  const renderer = h.renderer, pipeline = h.lightingRenderer;
  if (!pipeline.ao) return { mobileDirect: true };
  const size = renderer.getSize(new THREE.Vector2()), aspect = h.camera.aspect;
  const result = { frames: 0, pixels: 0, maxCornerAo: 0, wallRays: 0 };
  try {
    for (const [width, height] of [[723, 694], [1440, 1000]]) for (const jitter of [0, .007, .019]) {
      await h.go(3, 55.75 + jitter, 12.13, 55.317, 12.264, 9, -.68);
      renderer.setSize(width, height, false);
      h.camera.aspect = width / height; h.camera.updateProjectionMatrix();
      h.scene.updateMatrixWorld(true); pipeline.resize(); pipeline.draw();
      const target = pipeline.ao.pdRenderTarget;
      const pixels = new Uint16Array(target.width * target.height * 4);
      renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, pixels);
      let sampled = 0;
      for (const y of [.15, .25, .4, .55, .7, .85, 1, 1.15, 1.3]) {
        const at = new THREE.Vector3(55.061, 9 + y, 12.516).project(h.camera);
        const x = Math.round((at.x + 1) * target.width / 2), row = Math.round((at.y + 1) * target.height / 2);
        if (x < 3 || x >= target.width - 3 || row < 0 || row >= target.height) continue;
        for (let offset = -2; offset <= 2; offset++) {
          const ao = THREE.DataUtils.fromHalfFloat(pixels[(row * target.width + x + offset) * 4]);
          if (!Number.isFinite(ao) || ao > .65)
            throw new Error('310旁连续墙角出现假亮缝：' + JSON.stringify({ width, height, jitter, y, offset, ao }));
          result.maxCornerAo = Math.max(result.maxCornerAo, ao); result.pixels++; sampled++;
        }
      }
      if (sampled < 30) throw new Error('实际墙角的亮缝检查未覆盖足够像素');
      result.frames++;
    }
    const root = h.built[2].detailRoot ?? h.built[2].group;
    const meshes = [];
    root.traverse(o => { if (o.isMesh && !o.material.transparent) meshes.push(o); });
    for (const y of [.055, .35, 1.48, 2.63, 2.87]) for (let step = -20; step <= 20; step++) {
      const from = new THREE.Vector3(55.85, 9 + y, 12.12);
      const at = new THREE.Vector3(55.061 + step * .00001, 9 + y, 12.516);
      const delta = at.clone().sub(from);
      if (!new THREE.Raycaster(from, delta.clone().normalize(), 0, delta.length() + .008).intersectObjects(meshes, false).length)
        throw new Error('310旁实际斜墙接头存在穿透：' + [y, step]);
      result.wallRays++;
    }
    return result;
  } finally {
    renderer.setSize(size.x, size.y, false); h.camera.aspect = aspect;
    h.camera.updateProjectionMatrix(); pipeline.resize();
  }
}

export function checkOutdoorJoints(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  h.scene.updateMatrixWorld(true);
  const meshes = [];
  h.scene.traverseVisible(o => { if (o.isMesh && !o.material.transparent) meshes.push(o); });
  const across = (x, y, z, nx, nz) => {
    const at = new THREE.Vector3(x, y, z), normal = new THREE.Vector3(nx, 0, nz);
    return [-1, 1].flatMap(side => new THREE.Raycaster(at.clone().addScaledVector(normal, side * .04),
      normal.clone().multiplyScalar(-side), 0, .08).intersectObjects(meshes, false))
      .filter(hit => Math.abs((hit.point.x - x) * nx + (hit.point.z - z) * nz) < .0001);
  };
  const result = { hiddenFaces: 0, risers: 0, equalHeightJoints: 0, retainingWalls: 0, slabJoints: 0 };
  for (const [z, low, high] of [[-.119, -.75, -.5575], [.229, -.5575, -.365],
    [.58, -.365, -.1725], [.931, -.1725, .02]]) for (const x of [.7, 2.37, 4.2]) {
    assert(across(x, low - .045, z, 0, 1).length === 0, '台阶下面残留重叠内部侧壁：' + [x, z]);
    result.hiddenFaces++;
    const hits = across(x, (low + high) / 2, z, 0, 1);
    assert(hits.length === 1, '外露踢面须由一张连续表面承托：' + [x, z, hits.length]);
    result.risers++;
  }
  for (const [x, z, y] of [[.7, 1.278, .005], [2.37, 1.278, .005], [4.2, 1.278, .005],
    [39, 41.856, -.15], [42, 41.856, -.15], [45, 41.856, -.15],
    [39, 47.856, -.4], [42, 47.856, -.4], [45, 47.856, -.4]]) {
    assert(across(x, y, z, 0, 1).length === 0, '齐平接边残留重复侧壁：' + [x, z]);
    result.equalHeightJoints++;
  }
  for (const [z, y] of [[-.8, -.55], [.05, -.42]]) {
    const hits = across(4.881, y, z, 1, 0);
    assert(hits.length === 1, '下沉台阶边缘须有唯一且齐边的挡土面'); result.retainingWalls++;
  }
  for (const floor of [1, 2]) for (const x of [20.3, 22.3, 24.3]) {
    // The former wall extended 12 mm into the next slab's fascia. Count both
    // nearby faces, including the source CAD's 1–2 mm outline rounding.
    const at = new THREE.Vector3(x, (floor - 1) * 4.5 + 4.216, 44.02);
    const hits = new THREE.Raycaster(at, new THREE.Vector3(0, 0, -1), 0, .16)
      .intersectObjects(meshes, false).filter(hit => hit.face.normal.z > .99);
    const front = hits.filter(hit => hit.distance - hits[0].distance < .001);
    assert(front.length === 1, '外墙与上层楼板饰带重复覆盖：' + [floor, x, front.length]);
    result.slabJoints++;
  }
  return result;
}

// Probe every short exterior CAD edge directly, without going through either
// surface classifier. This covers other floors and facades beyond the GPU crop.
export function checkShortFacadeFaces(h, THREE, polygonEdges, inPolygon) {
  h.scene.updateMatrixWorld(true);
  const meshes = [];
  h.scene.traverseVisible(object => {
    if (object.isMesh && !object.material.transparent) meshes.push(object);
  });
  const result = { floors: 0, faces: 0, rays: 0 };
  for (const { floor } of h.built) {
    let faces = 0;
    const columns = floor.columns.filter((p, i) => !floor.canopyColumnIndices?.includes(i)
      && !floor.openColonnade?.columnIndices.includes(i));
    for (const poly of [...floor.walls, ...columns]) for (const [a, b] of polygonEdges(poly)) {
      const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
      if (length < 1e-6 || length >= .003) continue;
      const normal = new THREE.Vector3(-dz / length, 0, dx / length);
      const tangent = new THREE.Vector3(dx / length, 0, dz / length);
      const at = new THREE.Vector3((a[0] + b[0]) / 2, floor.y + 3.8, (a[1] + b[1]) / 2);
      if (inPolygon(floor.facade, at.x + normal.x * .01, at.z + normal.z * .01)) continue;
      for (const skew of [-.85, 0, .85]) {
        const from = at.clone().addScaledVector(normal, .003).addScaledVector(tangent, skew * .003);
        const hit = new THREE.Raycaster(from, at.clone().sub(from).normalize(), 0, .008)
          .intersectObjects(meshes, false)[0];
        if (!hit || hit.distance > from.distanceTo(at) + .00001)
          throw new Error('毫米级外墙面片缺失：' + JSON.stringify({ floor: floor.id, a, b, skew }));
        result.rays++;
      }
      faces++;
    }
    if (!faces) throw new Error('短边检查未覆盖楼层：' + floor.id);
    result.faces += faces; result.floors++;
  }
  return result;
}

// Red real facade skins against a green background expose subpixel holes.
// Rays through pixel centres alone miss gaps hit by individual MSAA samples.
export function checkFacadeCoverage(h, THREE) {
  const renderer = h.renderer, previous = renderer.getRenderTarget();
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x00ff00);
  const red = new THREE.MeshBasicMaterial({ color: 0xff0000, toneMapped: false });
  h.scene.updateMatrixWorld(true);
  h.scene.traverseVisible(object => {
    if (!object.isMesh || object.material.name !== '外立面大理石') return;
    const mesh = new THREE.Mesh(object.geometry, red);
    mesh.matrixAutoUpdate = false; mesh.matrix.copy(object.matrixWorld); scene.add(mesh);
  });
  const camera = new THREE.PerspectiveCamera(63, 1, .035, 260);
  const corners = [[27.72, 2.95, 34.5], [27.72, 2.95, 40.7],
    [27.72, 4.05, 40.7], [27.72, 4.05, 34.5]];
  const result = { frames: 0, pixels: 0, uncoveredSamples: 0, maxGreen: 0 };
  const leaks = [];
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(1, 1), samples: 2,
  });
  try {
    for (const [width, height] of [[723, 694], [1440, 1000]]) {
      target.setSize(width, height); camera.aspect = width / height; camera.updateProjectionMatrix();
      for (const jitter of [0, .007, .019, .043, .071]) {
        camera.position.set(31 + jitter, 1.32, 50 + jitter);
        camera.lookAt(15 + jitter, 1.32 + Math.hypot(16, 19) * Math.tan(.26), 31 + jitter);
        camera.updateMatrixWorld(true);
        renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.setRenderTarget(null);
        const pixels = new Uint16Array(width * height * 4);
        renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
        const polygon = corners.map(p => {
          const at = new THREE.Vector3(...p).project(camera);
          return [(at.x + 1) * width / 2, (at.y + 1) * height / 2];
        });
        // Stay two pixels inside the patch to exclude silhouette antialiasing.
        const inside = (x, y) => {
          let sign = 0;
          for (let i = 0; i < polygon.length; i++) {
            const [a, b] = polygon[i], [c, d] = polygon[(i + 1) % polygon.length];
            const cross = (c - a) * (y - b) - (d - b) * (x - a);
            if (Math.abs(cross) / Math.hypot(c - a, d - b) < 2) return false;
            if (sign && Math.sign(cross) !== sign) return false;
            sign = Math.sign(cross);
          }
          return true;
        };
        for (let y = Math.max(0, Math.floor(Math.min(...polygon.map(p => p[1]))));
          y < Math.min(height, Math.ceil(Math.max(...polygon.map(p => p[1])))); y++)
          for (let x = Math.max(0, Math.floor(Math.min(...polygon.map(p => p[0]))));
            x < Math.min(width, Math.ceil(Math.max(...polygon.map(p => p[0])))); x++) {
            if (!inside(x + .5, y + .5)) continue;
            const green = THREE.DataUtils.fromHalfFloat(pixels[(y * width + x) * 4 + 1]);
            result.pixels++; result.maxGreen = Math.max(result.maxGreen, green);
            if (green > .01) {
              result.uncoveredSamples++;
              if (leaks.length < 12) {
                const direction = new THREE.Vector3((x + .5) / width * 2 - 1, (y + .5) / height * 2 - 1, .5)
                  .unproject(camera).sub(camera.position).normalize();
                const at = camera.position.clone().addScaledVector(direction, (27.72 - camera.position.x) / direction.x);
                leaks.push({ width, height, jitter, green, at: at.toArray() });
              }
            }
          }
        result.frames++;
      }
    }
    if (!result.pixels || result.uncoveredSamples)
      throw new Error('连续外墙出现 MSAA 透点：' + JSON.stringify({ ...result, leaks }));
    return result;
  } finally { target.dispose(); red.dispose(); renderer.setRenderTarget(previous); }
}

// Sample the installed slab fascias, independently of the wall-height rule.
// A ray must never find an exterior wall on the same plane as a slab finish.
export function checkFacadeSlabConflicts(h, THREE) {
  h.scene.updateMatrixWorld(true);
  const walls = [], fascias = [];
  h.scene.traverseVisible(mesh => {
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    if (mesh.material.name === '外立面大理石') walls.push(mesh);
    else if (!mesh.material.transparent && mesh.material.color?.getHexString() === 'e4dfd2') fascias.push(mesh);
  });
  const result = { floors: [], triangles: 0, rays: 0, conflicts: 0 };
  const examples = [];
  for (const { floor } of h.built) {
    const low = floor.y + 4.21, high = floor.y + 4.5;
    let triangles = 0, rays = 0;
    for (const mesh of fascias) {
      const p = mesh.geometry.attributes.position, index = mesh.geometry.index;
      for (let i = 0; i < (index?.count ?? p.count); i += 3) {
        const points = [0, 1, 2].map(j => new THREE.Vector3()
          .fromBufferAttribute(p, index ? index.getX(i + j) : i + j).applyMatrix4(mesh.matrixWorld));
        if (Math.abs(Math.min(...points.map(p => p.y)) - low) > .00001
          || Math.abs(Math.max(...points.map(p => p.y)) - high) > .00001) continue;
        const normal = points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])).normalize();
        if (Math.abs(normal.y) > .00001 || normal.lengthSq() < .99) continue;
        triangles++;
        for (const fraction of [.17, .5, .83]) {
          const y = low + (high - low) * fraction, ends = [];
          for (let j = 0; j < 3; j++) {
            const a = points[j], b = points[(j + 1) % 3];
            if ((a.y < y) === (b.y < y)) continue;
            ends.push(a.clone().lerp(b, (y - a.y) / (b.y - a.y)));
          }
          if (ends.length !== 2 || ends[0].distanceTo(ends[1]) < .00001) continue;
          for (const t of [.237, .613]) {
            const at = ends[0].clone().lerp(ends[1], t);
            const hit = new THREE.Raycaster(at.clone().addScaledVector(normal, .004),
              normal.clone().negate(), 0, .008).intersectObjects(walls, false)
              .find(hit => hit.point.distanceTo(at) < .00002
                && hit.face.normal.clone().transformDirection(hit.object.matrixWorld).dot(normal) > .999);
            rays++;
            if (hit) {
              result.conflicts++;
              if (examples.length < 8) examples.push({ floor: floor.id, at: at.toArray() });
            }
          }
        }
      }
    }
    if (!triangles || !rays) throw new Error('楼板饰带检查未覆盖楼层：' + floor.id);
    result.floors.push({ floor: floor.id, triangles, rays });
    result.triangles += triangles; result.rays += rays;
  }
  if (result.conflicts) throw new Error('外墙与楼板饰带共面：' + JSON.stringify({ ...result, examples }));
  return result;
}

// Distinct unlit colours make depth competition visible on the real geometry.
// Both marked courtyard bands must contain only the slab's green finish at
// different viewport sizes and subpixel camera positions, with AO excluded.
export function checkCourtyardBandRendering(h, THREE) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
  const wall = new THREE.MeshBasicMaterial({ color: 0xff0000, toneMapped: false });
  const slab = new THREE.MeshBasicMaterial({ color: 0x00ff00, toneMapped: false });
  h.scene.updateMatrixWorld(true);
  h.scene.traverseVisible(mesh => {
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const material = mesh.material.name === '外立面大理石' ? wall
      : !mesh.material.transparent && mesh.material.color?.getHexString() === 'e4dfd2' ? slab : null;
    if (!material) return;
    const copy = new THREE.Mesh(mesh.geometry, material);
    copy.matrixAutoUpdate = false; copy.matrix.copy(mesh.matrixWorld); scene.add(copy);
  });
  const camera = new THREE.PerspectiveCamera(63, 1, .035, 260);
  const renderer = h.renderer, previous = renderer.getRenderTarget();
  const target = new THREE.WebGLRenderTarget(1, 1, { samples: 2 });
  const result = { frames: 0, pixels: 0, conflictPixels: 0, uncoveredPixels: 0, maxRed: 0 };
  try {
    for (const [width, height] of [[432, 879], [723, 694], [1440, 1000]]) {
      target.setSize(width, height); camera.aspect = width / height; camera.updateProjectionMatrix();
      for (const jitter of [-.013, 0, .007, .019, .043]) {
        camera.position.set(12 + jitter, 1.32, 23.4 + jitter);
        camera.lookAt(16.5 + jitter, 1.32 + Math.hypot(4.5, 6.1) * Math.tan(.48), 29.5 + jitter);
        camera.updateMatrixWorld(true);
        renderer.setRenderTarget(target); renderer.render(scene, camera);
        const pixels = new Uint8Array(width * height * 4);
        renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
        for (const base of [0, 4.5]) {
          const polygon = [[14.69, base + 4.235, 29.55], [16.27, base + 4.235, 29.55],
            [16.27, base + 4.475, 29.55], [14.69, base + 4.475, 29.55]].map(p => {
            const at = new THREE.Vector3(...p).project(camera);
            return [(at.x + 1) * width / 2, (at.y + 1) * height / 2];
          });
          const inside = (x, y) => {
            let sign = 0;
            for (let i = 0; i < polygon.length; i++) {
              const [a, b] = polygon[i], [c, d] = polygon[(i + 1) % polygon.length];
              const cross = (c - a) * (y - b) - (d - b) * (x - a);
              if (Math.abs(cross) / Math.hypot(c - a, d - b) < 2
                || sign && Math.sign(cross) !== sign) return false;
              sign = Math.sign(cross);
            }
            return true;
          };
          let samples = 0;
          for (let y = Math.max(0, Math.floor(Math.min(...polygon.map(p => p[1]))));
            y < Math.min(height, Math.ceil(Math.max(...polygon.map(p => p[1])))); y++)
            for (let x = Math.max(0, Math.floor(Math.min(...polygon.map(p => p[0]))));
              x < Math.min(width, Math.ceil(Math.max(...polygon.map(p => p[0])))); x++) {
              if (!inside(x + .5, y + .5)) continue;
              const offset = (y * width + x) * 4, red = pixels[offset], green = pixels[offset + 1];
              samples++; result.pixels++; result.maxRed = Math.max(result.maxRed, red);
              if (red > 2) result.conflictPixels++;
              if (red + green < 253) result.uncoveredPixels++;
            }
          if (!samples) throw new Error('天井 GPU 检查区域未进入画面：' + [width, height, base]);
        }
        result.frames++;
      }
    }
    if (result.conflictPixels || result.uncoveredPixels)
      throw new Error('天井楼板饰带闪烁或透空：' + JSON.stringify(result));
    return result;
  } finally { target.dispose(); wall.dispose(); slab.dispose(); renderer.setRenderTarget(previous); }
}
