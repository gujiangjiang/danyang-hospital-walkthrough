import * as THREE from 'three';
import { ceilingFittings, ATRIUM_CEILING } from '../../../../src/building/ceilings/layout.js';
import { rectangle, inPolygon } from '../../../../src/scene/spatial/polygons.js';
import { footprintsOverlap } from '../../../../src/scene/spatial/opening-clearance.js';
import { MAT } from '../../../../src/render/materials/palette.js';
import { finish } from '../../../../src/render/materials/finishes.js';

export async function checkCeilings(h, floors = [1, 2, 3]) {
  const plans = await fetch('/src/data/generated/ceiling-plans.json').then(response => response.json());
  const assert = (value, message) => { if (!value) throw new Error(message); };
  const up = new THREE.Vector3(0, 1, 0);
  const at = ({ x, z, yaw }, u, v) => [x + u * Math.cos(yaw) + v * Math.sin(yaw), z - u * Math.sin(yaw) + v * Math.cos(yaw)];
  const meshBoxes = (group, skip = null) => {
    const meshes = [];
    group.traverseVisible(mesh => {
      if (!mesh.isMesh || mesh.material.transparent) return;
      for (let ancestor = mesh; ancestor; ancestor = ancestor.parent) if (ancestor === skip) return;
      const geometry = mesh.geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      meshes.push({ mesh, bounds: geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld) });
    });
    return meshes;
  };
  const ray = (meshes, x, y, z) => {
    const candidates = meshes.filter(({ bounds: { min, max } }) => x >= min.x && x <= max.x
      && z >= min.z && z <= max.z && max.y >= y - .085 && min.y <= y + .04);
    return new THREE.Raycaster(new THREE.Vector3(x, y - .085, z), up, 0, .125)
      .intersectObjects(candidates.map(({ mesh }) => mesh), false);
  };

  // Clip actual triangles to the empty volume needed by the fittings. Using
  // just a ray at the centre misses thin curtain rods and mounting plates.
  const clip = (vertices, axis, plane, side) => vertices.flatMap((a, i) => {
    const b = vertices[(i + 1) % vertices.length];
    const da = (a[axis] - plane) * side, db = (b[axis] - plane) * side;
    const points = da >= 0 ? [a] : [];
    if ((da >= 0) !== (db >= 0)) points.push(a.map((v, k) => v + (b[k] - v) * da / (da - db)));
    return points;
  });
  const occupied = (mounts, fitting) => {
    const { x, z, y, yaw, w, d, footprint } = fitting;
    const [minX, maxX] = [Math.min, Math.max].map(fn => fn(...footprint.map(p => p[0])));
    const [minZ, maxZ] = [Math.min, Math.max].map(fn => fn(...footprint.map(p => p[1])));
    const low = y - .025, high = y + .026;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const point = new THREE.Vector3();
    for (const { mesh, bounds: { min, max } } of mounts) {
      if (max.x < minX || min.x > maxX || max.z < minZ || min.z > maxZ || max.y < low || min.y > high) continue;
      const positions = mesh.geometry.attributes.position, index = mesh.geometry.index;
      for (let i = 0, length = index?.count ?? positions.count; i < length; i += 3) {
        const p = [i, i + 1, i + 2].map(j => point.fromBufferAttribute(positions, index?.getX(j) ?? j)
          .applyMatrix4(mesh.matrixWorld).toArray());
        if ([0, 1, 2].some(k => p.every(v => v[k] < [minX, low, minZ][k]) || p.every(v => v[k] > [maxX, high, maxZ][k]))) continue;
        let area = p.map(([tx, ty, tz]) => [(tx - x) * c - (tz - z) * s, ty, (tx - x) * s + (tz - z) * c]);
        for (const [axis, a, b] of [[1, low, high], [0, .002 - w / 2, w / 2 - .002], [2, .002 - d / 2, d / 2 - .002]]) {
          area = clip(clip(area, axis, a, 1), axis, b, -1);
        }
        if (area.length >= 3) return mesh.name || mesh.parent.name || mesh.material.name || mesh.material.color?.getHexString();
      }
    }
    return null;
  };

  h.scene.updateMatrixWorld(true);
  const findings = [], collisions = [];
  for (const [index, plan] of plans.entries()) {
    if (!floors.includes(index + 1)) continue;
    const world = h.built[index], meshes = meshBoxes(world.overhead);
    const mounts = meshBoxes(world.group, world.overhead);
    const fittings = plan.zones.flatMap(zone => ceilingFittings(zone).map((item, i) => ({
      ...item, zone, local: zone.fixtures[i], y: world.floor.y + (zone.kind === 'atrium' ? ATRIUM_CEILING : world.floor.ceiling),
      footprint: rectangle(item.x, item.z, item.w, item.d, item.yaw),
    })));
    let gridModules = 0, rays = 0, textureRays = 0;
    for (const [i, item] of fittings.entries()) {
      const { kind, zone, local: [, u, v, w, d], y } = item;
      const label = `${world.floor.id}F ${zone.name} ${kind} (${item.x.toFixed(3)}, ${item.z.toFixed(3)})`;
      assert(!fittings.slice(0, i).some(other => y === other.y && footprintsOverlap(item.footprint, other.footprint)), `吊顶部件重叠：${label}`);
      if (zone.grid && kind !== 'downlight') {
        const [ox, oz, module] = zone.grid;
        const steps = [(u - w / 2 - ox) / module, (v - d / 2 - oz) / module, w / module, d / module];
        assert(steps.every(n => Math.abs(n - Math.round(n)) < .00002), `未替换完整格位：${label}`);
        const p = at(item, -w / 2 - .012, .047);
        const tile = ray(meshes, p[0], y, p[1])[0];
        const expected = [(u - w / 2 - .012 - ox) / module, -(v + .047 - oz) / module];
        const wrapDistance = n => Math.abs(n - Math.round(n));
        assert(tile?.object.material === MAT.ceiling && wrapDistance(tile.uv.x - expected[0]) < .00003
          && wrapDistance(tile.uv.y - expected[1]) < .00003, `灯／风口未与实际吊顶纹理共用格位：${label}`);
        textureRays++;
        gridModules++;
      }
      if (kind !== 'chandelier') {
        for (const [u, v] of [[.104 * w, .089 * d], [.485 * w, 0], [-.48 * w, 0]]) {
          const hits = ray(meshes, ...[at(item, u, v)[0], y, at(item, u, v)[1]]);
          const hit = hits[0];
          const light = ['panel', 'task', 'downlight', 'wash-front', 'wash-rear'].includes(kind);
          assert(hit && hit.point.y > y - .0001 && hit.point.y <= y + (light && zone.kind !== 'triage' ? .0001 : .027), `下凸、缺面或过深：${label}`);
          if (light && Math.abs(u) < w * .2) {
            const material = hit.object.material;
            assert(material === MAT.lightPanel || material.emissiveIntensity > .3 && material.emissive?.getHex() > 0,
              `灯罩被天花盖住：${label}`);
          }
          assert(hits.every(result => result.object.material !== MAT.ceiling), `风口或灯具后仍叠着吊顶板：${label}`);
          rays++;
        }
      }
      const obstacle = occupied(mounts, item);
      if (obstacle) collisions.push(`${label} / ${obstacle}`);
    }
    findings.push({ floor: world.floor.id, zones: plan.zones.length, fixtures: fittings.length, gridModules, rays, textureRays });
  }

  if (!floors.includes(1)) return { findings, collisions };
  const emergency = plans[0].zones.find(zone => zone.name === '急救大厅');
  const panels = ceilingFittings(emergency).filter(item => item.kind === 'panel');
  const entrance = h.built[0].floor.doors.find(item => item.type === 'entrance' && item.a[1] > 43);
  const axis = (entrance.a[0] + entrance.b[0]) / 2;
  const triage = plans[0].zones.find(zone => zone.kind === 'triage');
  assert(panels.filter(p => Math.abs(p.x - axis) < .001).length === 3 && panels.every(p =>
    panels.some(q => Math.abs(p.x + q.x - 2 * axis) < .001 && p.z === q.z)
      || triage?.polygons.some(polygon => inPolygon(polygon, 2 * axis - p.x, p.z))),
    '急救大厅入户门轴线须有居中灯列，分诊局部改动之外保留镜像灯组');
  const high = plans[0].zones.find(zone => zone.kind === 'atrium');
  const [pendant] = ceilingFittings(high).filter(item => item.kind === 'chandelier');
  const fittings = meshBoxes(h.built[0].overhead);
  const first = ray(fittings, pendant.x + .11, ATRIUM_CEILING, pendant.z + .044)[0];
  assert(first?.object.material === finish.brass, '挑空吊灯吊点须固定到顶面');

  return { findings, collisions };
}
