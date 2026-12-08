// Capture actual fixed ceiling attachments before spatial batching. These
// reservations are an input to the offline layout generator, never live GPU
// or walking collision data. Regenerate after moving beds, curtains or signs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { browserSession } from '../checks/shared/browser-session.mjs';

async function collect() {
  const THREE = await import('/node_modules/three/build/three.module.js');
  const { buildFloorPhases } = await import('/src/scene/floors/assemble.js');
  const point = new THREE.Vector3();
  const clip = (vertices, plane, side) => vertices.flatMap((a, i) => {
    const b = vertices[(i + 1) % vertices.length];
    const da = (a[1] - plane) * side, db = (b[1] - plane) * side;
    const points = da >= 0 ? [a] : [];
    if ((da >= 0) !== (db >= 0)) points.push(a.map((v, k) => v + (b[k] - v) * da / (da - db)));
    return points;
  });
  const mergeBounds = input => {
    const merged = [];
    for (let bounds of input) {
      for (let i = 0; i < merged.length;) {
        const other = merged[i];
        if (bounds[0] > other[2] + .001 || other[0] > bounds[2] + .001
          || bounds[1] > other[3] + .001 || other[1] > bounds[3] + .001) { i++; continue; }
        bounds = [Math.min(bounds[0], other[0]), Math.min(bounds[1], other[1]), Math.max(bounds[2], other[2]), Math.max(bounds[3], other[3])];
        merged.splice(i, 1); i = 0;
      }
      merged.push(bounds);
    }
    return merged.map(bounds => bounds.map(n => +n.toFixed(4))).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  };

  return window.__hospital.built.map(({ floor }) => {
    const phases = buildFloorPhases(floor);
    // Five yields end after furnishings, immediately before batch(still).
    let root;
    for (let i = 0; i < 5; i++) root = phases.next().value;
    phases.return();
    root.updateMatrixWorld(true);
    const attachments = [];
    root.traverse(object => {
      const kind = object.userData.ceilingAttachment ?? (object.userData.hanging || object.userData.nurseHeader ? 'sign' : null);
      if (!kind) return;
      const bounds = [];
      object.traverse(mesh => {
        if (!mesh.isMesh || mesh.material.transparent) return;
        const geometry = mesh.geometry, position = geometry.attributes.position, index = geometry.index;
        for (let i = 0, count = index?.count ?? position.count; i < count; i += 3) {
          let triangle = [i, i + 1, i + 2].map(j => point.fromBufferAttribute(position, index?.getX(j) ?? j)
            .applyMatrix4(mesh.matrixWorld).toArray());
          triangle = clip(clip(triangle, floor.ceiling - .025, 1), floor.ceiling + .10, -1);
          if (triangle.length < 3) continue;
          bounds.push([Math.min(...triangle.map(p => p[0])), Math.min(...triangle.map(p => p[2])),
            Math.max(...triangle.map(p => p[0])), Math.max(...triangle.map(p => p[2]))]);
        }
      });
      if (bounds.length) attachments.push({ name: object.name || '悬挂标识', kind, bounds: mergeBounds(bounds) });
    });
    return attachments.sort((a, b) => a.kind.localeCompare(b.kind) || a.bounds[0][0] - b.bounds[0][0]
      || a.bounds[0][1] - b.bounds[0][1]);
  });
}

const browser = await browserSession();
try {
  await browser.navigate(new URL('?scene=full', process.env.TEST_URL || 'http://127.0.0.1:5196/').href);
  const floors = await browser.evaluate(`(${collect})()`);
  assert.deepEqual(browser.errors, []);
  const data = '[\n' + floors.map(floor => '  [\n' + floor.map(mount => '    ' + JSON.stringify(mount)).join(',\n') + '\n  ]').join(',\n') + '\n]\n';
  const target = new URL('./mounts.json', import.meta.url);
  if (process.argv.includes('--check')) assert.equal(fs.readFileSync(target, 'utf8'), data, 'Ceiling mount reservations changed; regenerate them');
  else fs.writeFileSync(target, data);
  console.log(floors.map((floor, i) => ({ floor: i + 1, attachments: floor.length,
    mounts: floor.reduce((count, item) => count + item.bounds.length, 0) })));
} finally { await browser.close(); }
