import * as THREE from 'three';
import stairwells from './stairs.json';
import { block, distanceToSegmentSq, inPolygon, surface } from './geometry.js';
import { finish, sign } from './finishes.js';
import { MAT } from './materials.js';
import { outdoorClear, outdoorHeight } from './outdoor-access.js';

const STOREY = 4.5, HALF = STOREY / 2, STEPS = 14;
const LEVELS = [-STOREY, 0, STOREY, STOREY * 2, STOREY * 3];
// B1 walls meet the 1F slab at y=0. Their top faces would overlap the
// finished floor across the real stair doorways, producing a flickering band.
const basementWallGeometry = new THREE.BoxGeometry(1, 1, 1);
basementWallGeometry.setIndex([...basementWallGeometry.index.array]
  .filter(index => basementWallGeometry.getAttribute('normal').getY(index) < .5));
basementWallGeometry.clearGroups();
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
    heights.push(...LEVELS);
  } else if (inPolygon([s.turn], x, z)) {
    for (let i = 1; i < s.turn.length - 1; i++)
      if (distanceToSegmentSq(x, z, s.turn[i], s.turn[i + 1]) < radius ** 2) return null;
    for (const y of LEVELS.slice(0, -1)) heights.push(y + HALF);
  } else {
    for (const lane of ['north', 'south']) {
      const [low, high] = s[lane];
      if (z < low + radius || z > high - radius) continue;
      const t = THREE.MathUtils.clamp((x - s.start) / (s.end - s.start), 0, 1);
      const ascending = lane === s.ascending;
      const step = Math.ceil((ascending ? t : 1 - t) * STEPS - 1e-7);
      for (const y of LEVELS.slice(0, -1)) heights.push(y + (ascending ? 0 : HALF) + step * HALF / STEPS);
    }
  }
  const y = heights.sort((v, w) => Math.abs(v - currentY) - Math.abs(w - currentY))[0];
  return y !== undefined && Math.abs(y - currentY) < .245 ? { y, stair: s } : null;
}

function rail(group, x0, y0, x1, y1, z) {
  const length = Math.hypot(x1 - x0, y1 - y0);
  const bar = block(group, MAT.steel, (x0 + x1) / 2, (y0 + y1) / 2 + .98, z, length, .045, .045);
  bar.rotation.z = Math.atan2(y1 - y0, x1 - x0);
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    block(group, MAT.steel, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + .49, z, .028, .98, .028);
  }
}

function reservedRoom(group, s, y, top) {
  const [x, z, X, Z] = s.bounds;
  const height = top ? 3.15 : STOREY;
  const middle = (z + Z) / 2, doorW = 1.05, doorH = 2.15;
  const room = new THREE.Group();
  room.name = `${s.id} · ${top ? '4F' : 'B1'} 预留楼梯间`;
  room.position.y = y;
  group.add(room);
  const wall = (...dimensions) => {
    const mesh = block(room, MAT.wall, ...dimensions);
    if (!top && mesh) mesh.geometry = basementWallGeometry;
  };
  if (!top) surface(room, [rect(s.bounds)], 0, MAT.stone);
  else {
    surface(room, [rect([x, z, s.start, Z])], 0, MAT.stone);
    surface(room, [rect(s.bounds)], height, MAT.ceiling, 1, true);
  }
  wall((x + X) / 2, height / 2, z - .07, X - x + .28, height, .14);
  wall((x + X) / 2, height / 2, Z + .07, X - x + .28, height, .14);
  // Follow LT1's chamfer rather than crossing the diagonal exterior wall.
  for (let i = 1; i < s.turn.length - 1; i++) {
    const [a, b] = s.turn[i], [c, d] = s.turn[i + 1];
    const length = Math.hypot(c - a, d - b);
    wall((a + c) / 2, height / 2, (b + d) / 2, length, height, .14, -Math.atan2(d - b, c - a));
  }
  for (const [lo, hi] of [[z, middle - doorW / 2], [middle + doorW / 2, Z]])
    wall(x - .07, height / 2, (lo + hi) / 2, .14, height, hi - lo);
  wall(x - .07, (doorH + height) / 2, middle, .14, height - doorH, doorW);
  const door = new THREE.Group();
  door.name = `${s.id} · ${top ? '4F' : 'B1'} 外门（预留锁定）`;
  door.position.set(x, 0, middle); door.rotation.y = Math.PI / 2;
  room.add(door);
  block(door, finish.fireDoorLeaf, 0, doorH / 2, 0, doorW, doorH, .065);
  for (const side of [-1, 1]) block(door, finish.doorFrame, side * doorW / 2, doorH / 2, .02, .045, doorH, .095);
  block(door, finish.doorFrame, 0, doorH, .02, doorW + .045, .045, .095);
  block(door, MAT.steel, -.34, 1.02, .055, .10, .028, .03);
  sign(door, 0, 1.53, .052, 0, .84, .38, '预留 · 暂不开放', '待补充图纸后开放', { kind: 'tall', theme: 'staff' });
  sign(room, s.start - .72, 2.52, z + .025, 0, 1.20, .30, `${top ? '4F' : 'B1'} 楼梯间`, `${s.id} · 预留`, { kind: 'room' });
}

export function createStaircases(scene, built) {
  const group = new THREE.Group(); group.name = 'LT1–LT3 连续楼梯 · B1–4F';
  scene.add(group);
  for (const s of stairwells) {
    for (const base of LEVELS.slice(0, -1)) {
      const assembly = new THREE.Group(); assembly.name = `${s.id} · ${base.toFixed(2)}–${(base + STOREY).toFixed(2)}m`;
      group.add(assembly);
      for (const lane of ['north', 'south']) {
        const [low, high] = s[lane];
        const ascending = lane === s.ascending;
        const tread = (s.end - s.start) / STEPS;
        for (let i = 0; i < STEPS; i++) {
          const y = base + (ascending ? (i + 1) : 2 * STEPS - i) * HALF / STEPS;
          const x = s.start + (i + .5) * tread;
          block(assembly, MAT.stone, x, y - .09, (low + high) / 2, tread + .002, .18, high - low);
          block(assembly, finish.frame, x + (ascending ? -1 : 1) * tread * .43, y + .002, (low + high) / 2,
            .024, .005, high - low - .04);
        }
        const nearY = base + (ascending ? 0 : STOREY);
        const farY = base + HALF;
        const inner = lane === 'north' ? high + .015 : low - .015;
        rail(assembly, s.start, nearY, s.end, farY, inner);
      }
      surface(assembly, [s.turn], base + HALF, MAT.stone);
      surface(assembly, [s.turn], base + HALF - .18, MAT.stone, 1, true);
      // Guard the open perimeter of the half landing, leaving both flights open.
      for (let i = 1; i < s.turn.length - 1; i++) {
        const [x, z] = s.turn[i], [X, Z] = s.turn[i + 1];
        const length = Math.hypot(X - x, Z - z);
        block(assembly, MAT.steel, (x + X) / 2, base + HALF + 1.0, (z + Z) / 2, length, .045, .045, -Math.atan2(Z - z, X - x));
      }
    }
    reservedRoom(group, s, -STOREY, false);
    reservedRoom(group, s, STOREY * 3, true);
  }
  return {
    group,
    at: stairAt,
    navigation(world, pos) {
      return {
        clear(x, z) {
          const s = stairAt(x, z), current = stairAt(pos.x, pos.z);
          const outdoor = outdoorHeight(world.floor, x, z);
          const fromOutdoor = outdoorHeight(world.floor, pos.x, pos.z);
          if (!s && (outdoor !== null || fromOutdoor !== null))
            return outdoorClear(world.floor, x, z, pos.y) && world.collision.clear(x, z);
          if (!s) return (!current || Math.abs(pos.y / STOREY - Math.round(pos.y / STOREY)) < .025 && pos.y >= 0 && pos.y <= 9)
            && world.collision.clear(x, z);
          const hit = stairSurface(x, z, pos.y);
          if (!hit) return false;
          const onMainLanding = x <= s.start && hit.y >= 0 && hit.y <= 9;
          return !onMainLanding || world.collision.clear(x, z);
        },
        height(x, z) { return stairSurface(x, z, pos.y)?.y ?? outdoorHeight(world.floor, x, z) ?? world.floor.y; },
      };
    },
  };
}
