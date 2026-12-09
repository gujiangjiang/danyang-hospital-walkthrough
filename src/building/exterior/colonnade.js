import * as THREE from 'three';
import { finish } from '../../render/materials/finishes.js';
import { batch } from '../../render/geometry/batch.js';
import { block, onSpan, prism } from '../../render/geometry/mesh-primitives.js';
import { span } from '../../scene/spatial/polygons.js';
import { stoneProfileUV } from './window-surrounds.js';

// The roof is open between beams. This assembly lives with each floor shell
// so distant, active and rebuilt streaming shells have the same silhouette.
export function buildColonnade(group, floor, collision) {
  const model = floor.openColonnade;
  if (!model) return;
  const frame = new THREE.Group();
  frame.name = '三楼西南 · 开敞柱廊';
  frame.userData.openColonnade = model;
  const stone = finish.facadeStone;
  for (const profile of [...model.profiles, ...model.corniceProfiles]) for (const polygon of profile.polygons)
    prism(frame, polygon, profile.low, profile.high, stone);
  for (let i = 1; i < model.cornicePath.length; i++) {
    const edge = span(model.cornicePath[i - 1], model.cornicePath[i]);
    const nx = -edge.dz * .19, nz = edge.dx * .19;
    for (let at = .18; at < edge.length - .1; at += .24) {
      block(frame, stone, edge.x + edge.dx * (at - edge.length / 2) + nx,
        model.beamTop - .25, edge.z + edge.dz * (at - edge.length / 2) + nz, .115, .10, .10, edge.yaw);
    }
  }
  // Front columns outside the third-floor indoor slab are rendered here;
  // their original polygons stay in plan-data and in the collision map.
  for (const index of model.columnIndices) prism(frame, floor.columns[index], 0, model.beamBottom, stone);
  block(frame, stone, 5.89, model.beamBottom / 2, 43.719, .46, model.beamBottom, .46);
  for (const [x, z] of model.intermediatePosts)
    block(frame, stone, x, model.beamBottom / 2, z, .32, model.beamBottom, .36);
  onSpan(frame, stone, span(...model.rear), model.beamBottom, model.beamTop - .15, .36);
  for (const x of model.crossBeams) {
    onSpan(frame, stone, span([x, model.rear[0][1]], [x, model.front[0][1]]),
      model.beamTop - .46, model.beamTop - .10, .28);
  }
  if (collision) {
    for (const [a, b] of [model.front, model.return]) {
      const edge = span(a, b), nx = -edge.dz * .12, nz = edge.dx * .12;
      collision.add([[[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz],
        [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]]]);
    }
  }
  frame.traverse(object => { if (object.isMesh) stoneProfileUV(object); });
  batch(frame);
  group.add(frame);
}
