import { MAT } from '../../../../src/render/materials/palette.js';
import { finish } from '../../../../src/render/materials/finishes.js';
import { inPolygon, span } from '../../../../src/scene/spatial/polygons.js';

// The reference is the extracted masonry/window/door boundary, independently
// of the room-lookup cells and the meshes chosen by the floor-finish builder.
export function checkFloorFinishes(world, THREE) {
  const { floor, group } = world;
  group.updateMatrixWorld(true);
  const materials = new Map([
    [MAT.terrazzo, 'terrazzo'], [MAT.stone, 'stone'], [MAT.tileFloor, 'tile'],
    [finish.warmVinyl, 'warmVinyl'], [finish.blueVinyl, 'blueVinyl'], [finish.greenVinyl, 'greenVinyl'],
  ]);
  const families = {
    warmVinyl: ['ward', 'duty', 'office'], blueVinyl: ['ct', 'dr', 'ecg', 'control', 'dsa'],
    greenVinyl: ['or', 'resus', 'lab', 'sampling'], tile: ['wc', 'wash', 'scrub'],
  };
  const meshes = [];
  group.traverse(object => { if (object.isMesh && materials.has(object.material)) meshes.push(object); });
  const result = { floor: floor.id, regions: 0, edgeSamples: 0, interiorSamples: 0, counterApronSamples: 0, controls: 0,
    missingSamples: 0, conflictingSamples: 0, inventory: [], issues: [] };
  const regions = [], seen = new Set();
  for (const room of floor.districts) {
    if (!room.poly || seen.has(room.poly)) continue;
    const material = room.wardBathroomAnte && !room.anteHasWashbasin ? 'warmVinyl'
      : Object.keys(families).find(name => families[name].includes(room.kind));
    if (!material) continue;
    const index = floor.rooms.indexOf(room.poly);
    if (!floor.finishRooms?.[index]?.length) throw Error('房间缺少CAD饰面边界：' + room.name);
    regions.push({ name: room.name, material, polygons: floor.finishRooms[index] });
    seen.add(room.poly);
  }
  if (floor.id === 1) for (const [name, x, z] of [['急诊候诊大厅', 18, 40], ['住院部门厅', 41, 26]]) {
    const index = floor.rooms.findIndex(poly => inPolygon(poly, x, z));
    const polygon = floor.finishRooms[index]?.find(poly => inPolygon(poly, x, z));
    if (!polygon) throw Error('大厅缺少CAD饰面边界：' + name);
    regions.push({ name, material: 'stone', polygons: [polygon] });
  }
  const down = new THREE.Vector3(0, -1, 0);
  const ray = new THREE.Raycaster();
  const sample = (x, z) => {
    ray.set(new THREE.Vector3(x, floor.y + .035, z), down);
    ray.near = 0; ray.far = .06;
    return ray.intersectObjects(meshes, false).filter(hit => hit.face.normal.y > .99);
  };
  for (const region of regions) {
    let samples = 0, missing = 0, conflicts = 0;
    const examples = [];
    const inspect = (x, z, category) => {
      const hits = sample(x, z), first = hits[0], actual = materials.get(first?.object.material);
      const top = hits.filter(hit => hit.point.y > floor.y + .001);
      const distinct = new Set(top.map(hit => materials.get(hit.object.material)));
      samples++; result[category]++;
      if (actual !== region.material) {
        missing++; result.missingSamples++;
        if (examples.length < 3) examples.push({ at: [x, z], actual });
      }
      if (distinct.size > 1) { conflicts++; result.conflictingSamples++; }
    };
    for (const polygon of region.polygons) {
      for (const ring of polygon) for (let i = 0; i < ring.length; i++) {
        const a = ring[i], edge = span(a, ring[(i + 1) % ring.length]);
        const count = Math.max(1, Math.ceil(edge.length / .45));
        for (let n = 0; n < count; n++) for (const gap of [.015, .065]) {
          const along = edge.length * (n + .5) / count;
          for (const side of [-1, 1]) {
            const x = a[0] + edge.dx * along - edge.dz * gap * side;
            const z = a[1] + edge.dz * along + edge.dx * gap * side;
            if (inPolygon(polygon, x, z)) { inspect(x, z, 'edgeSamples'); break; }
          }
        }
      }
      const xs = polygon[0].map(p => p[0]), zs = polygon[0].map(p => p[1]);
      for (let x = Math.min(...xs) + .31; x < Math.max(...xs); x += .9)
        for (let z = Math.min(...zs) + .29; z < Math.max(...zs); z += .9)
          if (inPolygon(polygon, x, z)) inspect(x, z, 'interiorSamples');
    }
    result.regions++;
    result.inventory.push({ name: region.name, material: region.material, samples, missing, conflicts });
    if (missing || conflicts) result.issues.push({ name: region.name, material: region.material, missing, conflicts, examples });
  }
  // The counter's knee recess sits behind the CAD opening. Find its actual
  // low face in the built model instead of treating the opening as masonry.
  if (floor.id === 1) for (const x of [15.48, 15.85, 16.2, 16.54, 17.1, 17.8]) {
    ray.set(new THREE.Vector3(x, floor.y + .062, 36.2), new THREE.Vector3(0, 0, -1));
    ray.near = 0; ray.far = 1.6;
    const base = ray.intersectObject(group, true).find(hit => !hit.object.material.transparent);
    if (base?.object.material !== finish.skirting) throw Error('收费窗口缺少实际台柜踢脚面：' + x);
    for (const gap of [.02, .07, .14, .25, .4]) {
      const z = base.point.z + gap, hit = sample(x, z)[0];
      if (hit?.object.material !== MAT.stone) result.issues.push({ kind: 'counter-floor-gap', at: [x, z], actual: materials.get(hit?.object.material) });
      result.counterApronSamples++;
    }
  }
  // Intentional terrazzo in corridors, the enlarged lobby and lift landings
  // must survive repairs to the neighbouring stone/vinyl/tile surfaces.
  const controls = { 1: [[7.3, 34.2], [8, 12], [40.2, 10.742]], 2: [[25.38, 23.7]], 3: [[33.2, 14.85]] };
  for (const [x, z] of controls[floor.id]) {
    const hit = sample(x, z)[0];
    if (hit?.object.material !== MAT.terrazzo) result.issues.push({ kind: 'corridor-material', at: [x, z], actual: materials.get(hit?.object.material) });
    result.controls++;
  }
  return result;
}
