import * as THREE from 'three';
import stairwells from '../../data/config/stairs.json';
import { batch } from '../../render/geometry/batch.js';
import { block, prism } from '../../render/geometry/mesh-primitives.js';
import { distanceToSegmentSq, inPolygon } from '../../scene/spatial/polygons.js';
import { finish } from '../../render/materials/finishes.js';
import { sign } from '../../models/signage/framed-sign.js';
import { MAT } from '../../render/materials/palette.js';
import { outdoorClear, outdoorHeight } from '../../scene/spatial/outdoor-surfaces.js';
import { STOREY, floorElevation } from '../../data/floor-levels.js';
import ward from '../../data/generated/ward-structure.json';
import { flightEdges, halfLandingRing, stairEnclosure, HALF_LANDING_THICKNESS } from './stair-enclosure.js';
import { buildStairCeilings } from './stair-ceilings.js';
import { buildStairSigns } from '../../spaces/wayfinding/stair-signs.js';

const HALF = STOREY / 2, STEPS = 14;
const LEVELS = [0, 1, 2, 3, 4].map(floorElevation);
const rect = ([x, z, X, Z]) => [[x, z], [X, z], [X, Z], [x, Z]];
const inside = (s, x, z) => {
  const [a, b, c, d] = s.bounds;
  return x >= a && x <= c && z >= b && z <= d;
};

export function stairAt(x, z) { return stairwells.find(s => inside(s, x, z)); }

// The rendered tread tops and collision heights share this exact formula.
export function stairSurface(x, z, currentY, radius = .235) {
  const s = stairAt(x, z);
  if (!s) return null;
  const [a, b, c, d] = s.bounds;
  const firstFloor = s.firstFloor ?? 0;
  const levels = LEVELS.slice(firstFloor);
  // Main-floor landings connect through CAD doors at the shaft boundary.
  // Their actual walls/jambs/leaves are checked by world.collision below.
  // Only flights, half landings and reserved levels need a perimeter inset.
  const mainLanding = x <= s.start && currentY >= -.2 && currentY <= 9.2;
  if (!mainLanding && (z < b + radius || z > d - radius || x > c - radius)) return null;
  const heights = [];
  if (x <= s.start) {
    if (currentY < -.2 || currentY > 9.2) {
      if (x < a + radius) return null; // Reserved outer door stays locked.
    }
    heights.push(...levels);
  } else if (inPolygon([s.turn], x, z)) {
    for (let i = 1; i < s.turn.length - 1; i++)
      if (distanceToSegmentSq(x, z, s.turn[i], s.turn[i + 1]) < radius ** 2) return null;
    if (firstFloor > 0) heights.push(levels[0]);
    for (const y of levels.slice(0, -1)) heights.push(y + HALF);
  } else {
    for (const lane of ['north', 'south']) {
      const [low, high] = s[lane];
      if (z < low + radius || z > high - radius) continue;
      const t = THREE.MathUtils.clamp((x - s.start) / (s.end - s.start), 0, 1);
      const ascending = lane === s.ascending;
      const step = Math.ceil((ascending ? t : 1 - t) * STEPS - 1e-7);
      if (firstFloor > 0 && !ascending) heights.push(levels[0]);
      for (const y of levels.slice(0, -1)) heights.push(y + (ascending ? 0 : HALF) + step * HALF / STEPS);
    }
  }
  const y = heights.sort((v, w) => Math.abs(v - currentY) - Math.abs(w - currentY))[0];
  return y !== undefined && Math.abs(y - currentY) < .245 ? { y, stair: s } : null;
}

const RAIL_HEIGHT = .98, RAIL_RADIUS = .023;
const railJoint = new THREE.SphereGeometry(RAIL_RADIUS, 10, 6);
const railTube = new THREE.CylinderGeometry(1, 1, 1, 10);

function rod(group, from, to, radius = RAIL_RADIUS) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), direction = b.clone().sub(a);
  const mesh = new THREE.Mesh(railTube, MAT.steel);
  mesh.position.copy(a).add(b).multiplyScalar(.5);
  mesh.scale.set(radius, direction.length(), radius);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  group.add(mesh);
}

function railPost(group, foot, top) {
  const audit = group.userData.handrails;
  if (audit.posts.some(post => post.foot.every((v, i) => Math.abs(v - foot[i]) < 1e-6)
    && post.top.every((v, i) => Math.abs(v - top[i]) < 1e-6))) return;
  rod(group, foot, top, .014); audit.posts.push({ foot, top });
}

function railPath(group, points, feet = null) {
  const audit = group.userData.handrails ??= { paths: [], posts: [] };
  audit.paths.push(points);
  for (const [i, point] of points.entries()) {
    const joint = new THREE.Mesh(railJoint, MAT.steel);
    joint.position.set(...point); group.add(joint);
    if (!i) continue;
    const from = points[i - 1];
    rod(group, from, point);
    if (!feet) continue;
    const count = Math.max(1, Math.ceil(Math.hypot(point[0] - from[0], point[2] - from[2]) / .85));
    for (let j = 0; j <= count; j++) {
      const t = j / count, top = from.map((v, axis) => v + (point[axis] - v) * t);
      const y = feet(top[0], top[2]);
      if (y === null) continue;
      const foot = [top[0], y, top[2]];
      railPost(group, foot, top);
    }
  }
}

function rail(group, s, nearY, farY, z, ascending) {
  railPath(group, [[s.start, nearY + RAIL_HEIGHT, z], [s.end, farY + RAIL_HEIGHT, z]]);
  for (let i = 0; i <= 5; i++) {
    const x = s.start + .04 + (s.end - s.start - .08) * i / 5;
    const t = (x - s.start) / (s.end - s.start);
    const y = ascending ? nearY + Math.ceil(t * STEPS - 1e-7) * HALF / STEPS
      : farY + Math.ceil((1 - t) * STEPS - 1e-7) * HALF / STEPS;
    const foot = [x, y, z], top = [x, nearY + (farY - nearY) * t + RAIL_HEIGHT, z];
    railPost(group, foot, top);
  }
}

function flight(group, s, lane, base, enclosure) {
  const [low, high] = flightEdges(s, lane, enclosure), ascending = lane === s.ascending;
  const tread = (s.end - s.start) / STEPS;
  const nearY = base + (ascending ? 0 : STOREY), farY = base + HALF;
  const stepY = i => base + (ascending ? i + 1 : 2 * STEPS - i) * HALF / STEPS;
  const profile = new THREE.Shape();
  profile.moveTo(s.start, nearY - HALF_LANDING_THICKNESS);
  profile.lineTo(s.end, farY - HALF_LANDING_THICKNESS);
  profile.lineTo(s.end, stepY(STEPS - 1));
  for (let i = STEPS - 1; i >= 0; i--) {
    profile.lineTo(s.start + i * tread, stepY(i));
    if (i) profile.lineTo(s.start + i * tread, stepY(i - 1));
  }
  profile.closePath();
  const solid = new THREE.ExtrudeGeometry(profile, { depth: high - low, bevelEnabled: false, steps: 1 });
  solid.translate(0, 0, low);
  const positions = solid.getAttribute('position'), normals = solid.getAttribute('normal'), uv = solid.getAttribute('uv');
  const bins = [[], [], []], materials = [finish.stairTread, finish.cladding, MAT.wall];
  for (let i = 0; i < positions.count; i += 3) {
    const y = normals.getY(i);
    if (y > .9) {
      // Reset the full slab texture at each step instead of cutting a hall grid.
      const x = Math.min(positions.getX(i), positions.getX(i + 1), positions.getX(i + 2));
      for (let j = i; j < i + 3; j++) {
        const v = (positions.getX(j) - x) / tread;
        uv.setXY(j, (positions.getZ(j) - low) / (high - low), ascending ? v : 1 - v);
      }
    }
    bins[y > .9 ? 0 : y < -.5 ? 2 : 1].push(i, i + 1, i + 2);
  }
  for (const [bin, indices] of bins.entries()) {
    const geometry = new THREE.BufferGeometry();
    for (const [name, source] of [['position', positions], ['normal', normals], ['uv', uv]]) {
      const values = indices.flatMap(i => Array.from(source.array.slice(i * source.itemSize, (i + 1) * source.itemSize)));
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, source.itemSize));
    }
    group.add(new THREE.Mesh(geometry, materials[bin]));
  }
  solid.dispose();
}

function reservedRoom(group, s, y, top) {
  // B1 meets 建筑14; 4F meets 建筑16. The navigation bounds/old turn are
  // deliberately conservative and must never become another inner wall.
  const ring = s.enclosures[top ? 2 : 0], [x, z] = ring[0], Z = ring.at(-1)[1];
  // Offset adjoining faces together so the actual CAD chamfer and LT2's
  // column notch have shared, mitred corners rather than overlapping boxes.
  const normals = ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[1] - a[1]) / length, -(b[0] - a[0]) / length];
  });
  const outer = ring.map((p, i) => {
    const a = normals[(i + ring.length - 1) % ring.length], b = normals[i];
    const amount = .14 / (1 + a[0] * b[0] + a[1] * b[1]);
    return [p[0] + (a[0] + b[0]) * amount, p[1] + (a[1] + b[1]) * amount];
  });
  const standalone = !ward.towerStairs.includes(s.id);
  const height = top ? STOREY - .29 : STOREY;
  const middle = (s.bounds[1] + s.bounds[3]) / 2, doorW = 1.05, doorH = 2.15;
  const room = new THREE.Group();
  room.name = `${s.id} · ${top ? '4F' : 'B1'} 预留楼梯间`;
  room.position.y = y;
  group.add(room);
  const wall = (polygon, low, high) => {
    const mesh = prism(room, polygon, low, high, MAT.wall);
    // B1 walls meet the first-floor doorway/slab. Omit their shared upward
    // cap to retain one finished floor surface, as for the CAD stair heads.
    if (!top && high === STOREY) {
      const geometry = mesh.geometry, normal = geometry.getAttribute('normal');
      geometry.setIndex(Array.from({ length: normal.count }, (_, i) => i).filter(i => normal.getY(i) < .5));
      geometry.clearGroups();
    }
  };
  if (standalone && top) {
    prism(room, [rect([x, z, s.start, Z])], -.29, 0, MAT.stone);
    prism(room, [outer], height, STOREY, MAT.concrete);
  }
  const southDoor = middle + doorW / 2, northDoor = middle - doorW / 2;
  const doorway = [...outer, [outer.at(-1)[0], southDoor], [x, southDoor],
    ...[...ring].reverse(), [x, northDoor], [outer[0][0], northDoor]];
  wall([doorway], 0, doorH);
  wall([outer, [...ring].reverse()], doorH, height);
  const door = new THREE.Group();
  door.name = `${s.id} · ${top ? '4F' : 'B1'} 外门（预留锁定）`;
  door.position.set(x, 0, middle); door.rotation.y = Math.PI / 2;
  room.add(door);
  block(door, finish.fireDoorLeaf, 0, doorH / 2, 0, doorW, doorH, .065);
  for (const side of [-1, 1]) block(door, finish.doorFrame, side * doorW / 2, (doorH - .0225) / 2, .02, .045, doorH - .0225, .095);
  block(door, finish.doorFrame, 0, doorH, .02, doorW + .045, .045, .095);
  block(door, MAT.steel, -.34, 1.02, .055, .10, .028, .03);
  sign(door, 0, 1.53, .052, 0, .84, .38, '预留 · 暂不开放', '待补充图纸后开放', { kind: 'tall', theme: 'staff' });
  sign(room, s.start - .72, 2.52, z + .025, 0, 1.20, .30, `${top ? '4F' : 'B1'} 楼梯间`, `${s.id} · 预留`, { kind: 'room' });
}

function stairFlight(s, base, enclosure) {
  const assembly = new THREE.Group();
  assembly.name = `${s.id} · ${base.toFixed(2)}–${(base + STOREY).toFixed(2)}m`;
  for (const lane of ['north', 'south']) {
    const [low, high] = flightEdges(s, lane, enclosure);
    const ascending = lane === s.ascending;
    const tread = (s.end - s.start) / STEPS;
    flight(assembly, s, lane, base, enclosure);
    for (let i = 0; i < STEPS; i++) {
      const y = base + (ascending ? (i + 1) : 2 * STEPS - i) * HALF / STEPS;
      const x = s.start + (i + .5) * tread;
      block(assembly, finish.frame, x + (ascending ? -1 : 1) * tread * .43, y + .002, (low + high) / 2,
        .024, .005, high - low - .04);
    }
    const inner = lane === 'north' ? high - .035 : low + .035;
    rail(assembly, s, base + (ascending ? 0 : STOREY), base + HALF, inner, ascending);
  }
  const landing = halfLandingRing(s, enclosure);
  prism(assembly, [landing], base + HALF - HALF_LANDING_THICKNESS, base + HALF, MAT.stone);
  // Half landings terminate against the shaft walls. Guard the open edge
  // between the two flights, which meet at the same elevation here.
  railPath(assembly, [[s.end, base + HALF + RAIL_HEIGHT, s.north[1] - .035],
    [s.end, base + HALF + RAIL_HEIGHT, s.south[0] + .035]]);
  batch(assembly);
  return assembly;
}

function landingRail(group, s, y) {
  const north = s.north[1] - .035, south = s.south[0] + .035;
  railPath(group, [[s.start, y + RAIL_HEIGHT, north], [s.start - .09, y + RAIL_HEIGHT, north],
    [s.start - .09, y + RAIL_HEIGHT, south], [s.start, y + RAIL_HEIGHT, south]], x => x >= s.start - .02 ? null : y);
}

export function createStaircases(scene, basement) {
  const group = new THREE.Group(); group.name = 'LT1、LT2 · B1起；LT3 · 1F起';
  const upper = new THREE.Group(); upper.name = 'LT1、LT2 · 4–16F 连续楼梯';
  const overhead = new THREE.Group(); overhead.name = '楼梯间 · 平台吊顶与井顶灯具';
  const lights = new Map();
  group.add(upper, overhead);
  scene.add(group);
  for (const s of stairwells) {
    const firstFloor = s.firstFloor ?? 0;
    const tower = ward.towerStairs.includes(s.id);
    lights.set(s.id, buildStairCeilings(overhead, s, tower ? 16 : 4));
    for (const base of LEVELS.slice(firstFloor, -1)) {
      group.add(stairFlight(s, base, stairEnclosure(s, Math.round(base / STOREY) + 1)));
    }
    const mainRails = new THREE.Group(); mainRails.name = `${s.id} · 楼层平台扶手转接`;
    group.add(mainRails);
    for (const y of LEVELS.slice(firstFloor + 1, -1)) landingRail(mainRails, s, y);
    if (firstFloor === 0) reservedRoom(group, s, -STOREY, false);
    reservedRoom(group, s, STOREY * 3, true);
    if (tower) {
      basement.collision.add([rect(s.bounds)]);
      const template = stairFlight(s, 0, s.enclosures[2]);
      for (let floor = 4; floor < 16; floor++) {
        const flight = template.clone();
        flight.position.y = floorElevation(floor);
        flight.name = `${s.id} · ${floor}–${floor + 1}F`;
        upper.add(flight);
        landingRail(mainRails, s, floorElevation(floor));
      }
    }
    batch(mainRails);
  }
  batch(overhead);
  buildStairSigns(group);
  return {
    group, lights,
    at: stairAt,
    near(x, z, range) {
      return stairwells.find(({ bounds: [a, b, c, d] }) => x >= a - range && x <= c + range && z >= b - range && z <= d + range);
    },
    navigation(world, pos) {
      if (world.floor.id === 0) return { clear: (x, z) => world.collision.clear(x, z), height: () => world.floor.y };
      const floorClear = (x, z) => (!world.envelope || world.detailRoot) && world.collision.clear(x, z, .235, true, 0, pos);
      return {
        clear(x, z) {
          const s = stairAt(x, z), current = stairAt(pos.x, pos.z);
          const outdoor = outdoorHeight(world.floor, x, z);
          const fromOutdoor = outdoorHeight(world.floor, pos.x, pos.z);
          if (!s && (outdoor !== null || fromOutdoor !== null))
            return outdoorClear(world.floor, x, z, pos.y) && floorClear(x, z);
          if (!s) return (!current || Math.abs(pos.y / STOREY - Math.round(pos.y / STOREY)) < .025 && pos.y >= 0 && pos.y <= 9)
            && floorClear(x, z);
          const hit = stairSurface(x, z, pos.y);
          if (!hit) return false;
          const onFloor = (x <= s.start || s.firstFloor > 0 && hit.y === floorElevation(s.firstFloor)) && hit.y >= 0 && hit.y <= 9;
          return !onFloor || floorClear(x, z);
        },
        height(x, z) { return stairSurface(x, z, pos.y)?.y ?? outdoorHeight(world.floor, x, z) ?? world.floor.y; },
      };
    },
  };
}
