import * as THREE from 'three';
import { MAT } from './materials.js';
import { finish, lamp } from './finishes.js';
import { batch, block, CollisionMap, inPolygon, onSpan, rectangle, span, surface } from './geometry.js';
import { buildCashierWindow, furnish } from './interior.js';
import { wayfinding } from './wayfinding.js';

const publicHalls = {
  1: [
    [[9.0, 35.68], [24.6, 35.68], [27.55, 35.68], [27.55, 40.36], [24.58, 43.78], [8.64, 43.78]],
    [[34.64, 14.15], [48.52, 14.15], [48.52, 30.17], [34.64, 30.17]],
  ],
  2: [],
  3: [],
};

function sides(group, polygon, low, high, material) {
  const positions = [], uv = [];
  const ccw = ring => ring.reduce((acc, a, i) => {
    const b = ring[(i + 1) % ring.length];
    return acc + a[0] * b[1] - a[1] * b[0];
  }, 0) > 0;
  polygon.forEach((ring, hole) => {
    const loop = ccw(ring) !== Boolean(hole) ? [...ring].reverse() : ring;
    loop.forEach(([x, z], i) => {
      const [X, Z] = loop[(i + 1) % loop.length];
      const len = Math.hypot(X - x, Z - z);
      if (len < .003) return;
      positions.push(x, low, z, X, low, Z, X, high, Z, x, low, z, X, high, Z, x, high, z);
      uv.push(0, low, len, low, len, high, 0, low, len, high, 0, high);
    });
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  const wall = new THREE.Mesh(geometry, material);
  group.add(wall);
  return wall;
}

function ceilingHeight(floor, x, z) {
  return floor.id === 1 && inPolygon([floor.atrium], x, z) ? 7.5 : floor.ceiling;
}

function walls(group, floor, collision) {
  for (const poly of floor.walls) {
    sides(group, poly, 0, .105, finish.skirting);
    sides(group, poly, .105, .96, finish.panel);
    sides(group, poly, .96, floor.ceiling + .09, MAT.wall);
    collision.add(poly);
  }
  for (const poly of floor.columns) {
    sides(group, poly, 0, .12, finish.skirting);
    sides(group, poly, .12, floor.ceiling + .14, finish.cladding);
    surface(group, poly, floor.ceiling + .14, finish.cladding);
    collision.add(poly);
  }

  if (floor.id === 1) {
    // Close the space between the first-floor soffit and the second slab
    // around the double-height lobby, leaving its circulation open below.
    for (let i = 0; i < floor.atrium.length; i++) {
      const edge = span(floor.atrium[i], floor.atrium[(i + 1) % floor.atrium.length]);
      onSpan(group, i === 2 ? finish.cladding : MAT.wall, edge, floor.ceiling - .012, 4.51, .215);
    }
  }
  for (const poly of floor.partitions || []) {
    sides(group, poly, 0, 2.02, finish.panel);
    surface(group, poly, 2.02, finish.frame);
    collision.add(poly);
  }
  for (const poly of floor.glassPartitions || []) {
    const sill = floor.id === 3 ? .90 : .065;
    const head = floor.ceiling + .025;
    if (sill > .065) sides(group, poly, 0, sill - .065, finish.panel);
    sides(group, poly, sill - .065, sill, finish.frame);
    sides(group, poly, sill, head - .065, finish.glass);
    sides(group, poly, head - .065, head, finish.frame);
    collision.add(poly);
    const long = poly[0].reduce((best, point, i, ring) => {
      const edge = span(point, ring[(i + 1) % ring.length]);
      return edge.length > best.length ? edge : best;
    }, { length: 0 });
    const xs = poly[0].map(p => p[0]), zs = poly[0].map(p => p[1]);
    const x = (Math.min(...xs) + Math.max(...xs)) / 2;
    const z = (Math.min(...zs) + Math.max(...zs)) / 2;
    const depth = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
    const n = Math.ceil(long.length / 1.30);
    for (let i = 0; i <= n; i++) {
      const shift = (i / n - .5) * long.length;
      block(group, finish.frame, x + long.dx * shift, (sill + head) / 2, z + long.dz * shift,
        .038, head - sill, depth + .012, long.yaw);
    }
  }
}

function glazing(group, floor, collision) {
  const pale = finish.manifest;
  for (const w of floor.windows) {
    if (w.type === 'cashier') {
      buildCashierWindow(group, floor, w, collision);
      continue;
    }
    const edge = span(w.a, w.b);
    const ceil = ceilingHeight(floor, edge.x, edge.z);
    const feature = w.type === 'glass';
    const courtyard = edge.x > 8 && edge.x < 16.8 && edge.z > 16.0 && edge.z < 30.1;
    let low = feature ? .09 : .86;
    let high = feature ? floor.ceiling - .19 : 2.52;
    if (courtyard) low = feature ? .9 : .70;
    if (w.type === 'vision') {
      low = edge.z < 6 && floor.id === 1 ? 1.05 : .92;
      high = 2.31;
    }
    if (floor.id === 1 && w.outside && edge.z > 38 && edge.x > 8.7) low = .14;
    low = w.low ?? low;
    high = w.high ?? high;
    const depth = Math.max(.055, w.depth);
    onSpan(group, finish.panel, edge, 0, low, depth);
    onSpan(group, MAT.wall, edge, high, Math.min(ceil, floor.ceiling), depth);
    onSpan(group, finish.frame, edge, low, low + .046, depth * .67);
    onSpan(group, finish.frame, edge, high - .045, high, depth * .67);
    onSpan(group, w.type === 'vision' && edge.x < 5 ? MAT.glassFrost : finish.glass, edge, low + .04, high - .04, .014);
    if (feature || w.type === 'vision') {
      onSpan(group, pale, edge, Math.max(low + .06, 1.07), 1.17, .018);
      onSpan(group, pale, edge, Math.max(low + .08, 1.217), 1.245, .019);
    }
    if (low > .3) onSpan(group, MAT.corian, edge, low - .028, low + .012, depth + .066);
    const count = Math.max(1, Math.ceil(edge.length / (feature ? 1.38 : 1.30)));
    for (let i = 0; i <= count; i++) {
      const s = (i / count - .5) * edge.length;
      block(group, finish.frame, edge.x + edge.dx * s, (low + high) / 2, edge.z + edge.dz * s,
        .043, high - low, depth * .68, edge.yaw);
    }
    collision.add([rectangle(edge.x, edge.z, edge.length, depth, edge.yaw)]);
  }
}

const typesWithSigns = new Set(['ct', 'dr', 'resus', 'or', 'dsa', 'lab', 'clinic', 'ecg', 'dental', 'ward',
  'control', 'nurse', 'treatment', 'wc', 'duty', 'locker', 'office', 'ultrasound', 'store', 'lift', 'meeting']);

function doors(group, moving, floor, collision, signs) {
  const live = [];
  const assigned = new Set();
  const jambs = new Set();
  if (floor.id === 1) {
    const lobby = { ...span([39.751, 29.936], [44.251, 29.936]), depth: .241 };
    const emergency = { ...span([15.955, 43.799], [18.359, 43.799]), depth: .241 };
    signs.header(lobby, 2.75, 1, 3.32, .31, '内科住院部入口', 'INPATIENT ENTRANCE', { theme: 'inpatient' });
    signs.header(emergency, 2.75, 1, 2.20, .31, '急 诊 急 救', 'EMERGENCY DEPARTMENT', { theme: 'emergency' });
  }
  for (const opening of floor.passages || []) {
    const edge = span(opening.a, opening.b);
    onSpan(group, MAT.wall, edge, opening.height, floor.ceiling + .09, opening.depth);
  }
  for (const item of floor.doors) {
    const edge = span(item.a, item.b);
    const depth = item.depth || .18;
    edge.depth = depth;
    const high = item.height ?? (item.type === 'auto' || item.type === 'entrance' ? 2.10 : edge.length > 1.56 ? 2.30 : 2.22);
    const node = new THREE.Group();
    node.rotation.y = edge.yaw;
    node.position.set(edge.x, 0, edge.z);
    moving.add(node);
    const sliding = item.type === 'auto' || item.type === 'slide';
    const glazed = item.glazed;
    const frame = finish.doorFrame;
    const width = edge.length;
    const side = [-1, 1];
    const jambFace = .037;
    const top = item.type === 'auto' ? 2.68 : high + jambFace;
    onSpan(group, MAT.wall, edge, top, floor.ceiling + .09, depth);
    if (item.type === 'auto') {
      onSpan(group, finish.glass, edge, high + .051, top - .032, .018);
      onSpan(group, frame, edge, top - .041, top + .009, .16);
      for (const s of [-1, 0, 1]) block(node, frame, s * width / 2, (high + top) / 2, 0, .042, top - high, .13);
      const emergency = edge.x < 30;
      signs.header(edge, 2.92, 1, width - .13, .31, emergency ? '急 诊 急 救' : '内科住院部入口',
        emergency ? 'EMERGENCY DEPARTMENT' : 'INPATIENT ENTRANCE', { theme: emergency ? 'emergency' : 'inpatient' });
    }
    onSpan(group, frame, edge, high, high + jambFace, depth + .011);
    side.forEach((s, index) => {
      const key = String(index ? item.b : item.a);
      if (jambs.has(key)) return;
      jambs.add(key);
      const l = width / 2 * s;
      const x = edge.x + edge.dx * l;
      const z = edge.z + edge.dz * l;
      block(group, frame, x, high / 2, z, jambFace, high, depth + .011, edge.yaw);
      collision.add([rectangle(x, z, jambFace, depth, edge.yaw)]);
    });

    const leaves = [];
    const paired = item.pair;
    const pivotSides = paired ? side : [-1];
    const clearWidth = width - jambFace - .012;
    for (const s of pivotSides) {
      const share = item.split ?? .5;
      const doorWidth = clearWidth * (paired ? (s < 0 ? share : 1 - share) : 1);
      const pivot = new THREE.Group();
      pivot.position.x = s * clearWidth / 2;
      if (item.type === 'slide') pivot.position.z = depth / 2 + .032;
      node.add(pivot);
      const leafX = -s * doorWidth / 2;
      const leafWidth = doorWidth - .013;
      const leafHeight = high - .024;
      if (glazed) {
        const stile = .036;
        block(pivot, finish.glass, leafX, high / 2, 0, leafWidth - .042, leafHeight - .080, .016);
        for (const [y, h] of [[.055, .086], [high - .035, .046]]) {
          block(pivot, frame, leafX, y, 0, leafWidth, h, .049);
        }
        for (const side of [-1, 1]) {
          block(pivot, frame, leafX + side * (leafWidth - stile) / 2, high / 2, 0, stile, leafHeight, .049);
        }
        block(pivot, finish.manifest, leafX, 1.13, 0, leafWidth - .069, .043, .021);
      } else {
        const body = item.type === 'fire' || item.type === 'slide' ? finish.fireDoorLeaf : finish.doorLeaf;
        block(pivot, body, leafX, high / 2, 0, leafWidth, leafHeight, .047);
        block(pivot, finish.doorGuard, leafX, .076, 0, leafWidth - .007, .111, .049);
      }
      const handleX = -s * (doorWidth - (glazed ? .038 : .105));
      if (item.type !== 'auto') for (const normal of [-1, 1]) {
        if (glazed || sliding) {
          for (const y of [.90, 1.10]) block(pivot, MAT.steel, handleX, y, normal * .036, .022, .020, .041);
          block(pivot, MAT.steel, handleX, 1, normal * .056, .024, .24, .025);
        } else {
          block(pivot, frame, handleX, 1.002, normal * .026, .041, .092, .012);
          block(pivot, MAT.steel, handleX, 1.016, normal * .039, .022, .022, .031);
          block(pivot, MAT.steel, handleX + s * .045, 1.016, normal * .055, .112, .018, .021);
        }
      }
      leaves.push({ pivot, s, doorWidth, from: pivot.position.x });
    }

    let nearest = item.room ? { name: item.room, kind: 'clinic' } : null;
    let distance = Infinity;
    let outward = 1;
    for (const room of floor.districts) {
      if (item.room ? room.name !== item.room : !typesWithSigns.has(room.kind) || assigned.has(room) || !room.poly) continue;
      const d = Math.hypot(room.x - edge.x, room.z - edge.z);
      if (d >= distance || d > 8) continue;
      const inward = (room.x - edge.x) * -edge.dz + (room.z - edge.z) * edge.dx;
      const s = inward > 0 ? 1 : -1;
      const trace = s * (depth / 2 + .29);
      if (!item.room && !inPolygon(room.poly, edge.x - edge.dz * trace, edge.z + edge.dx * trace)) continue;
      nearest = room;
      distance = d;
      outward = -s;
    }
    if (nearest && item.type !== 'auto' && item.type !== 'entrance' && !assigned.has(nearest)) {
      const name = nearest.name === 'CT' || nearest.name === 'DR' ? `${nearest.name} 检查室` : nearest.name;
      const size = Math.min(width - .075, 1.07);
      const plate = signs.header(edge, high + .20, outward, size, .205, name, '',
        { kind: 'room', theme: nearest.kind === 'resus' ? 'emergency' : 'clinical' });
      if (plate) assigned.add(nearest);
    }
    const clearance = sliding ? .55 : Math.min(1.9, Math.max(...leaves.map(leaf => leaf.doorWidth)) + .23);
    const door = {
      x: edge.x, z: edge.z, type: 'door', targetHeight: 1.29, range: 1.8, open: 0, target: 0, hold: 0,
      label: nearest ? `${nearest.name} · 开门` : glazed ? '打开玻璃门' : '开门',
      activate() { this.hold = 3.5; },
      canReach(pos) {
        for (const t of [.25, .5, .75, .93]) {
          if (!collision.clear(THREE.MathUtils.lerp(pos.x, this.x, t),
            THREE.MathUtils.lerp(pos.z, this.z, t), .035, false)) return false;
        }
        return true;
      },
      update(dt, pos, mode) {
        const dx = pos ? pos.x - this.x : Infinity;
        const dz = pos ? pos.z - this.z : Infinity;
        const across = pos ? Math.abs(-dx * edge.dz + dz * edge.dx) : Infinity;
        const along = pos ? Math.abs(dx * edge.dx + dz * edge.dz) : Infinity;
        const leavingRoom = along < width / 2 + .33 && across < clearance;
        const approaches = mode === 'auto' && along < width / 2 + .31 && across < (sliding ? 1.95 : 1.50)
          && this.canReach(pos);
        this.hold = approaches ? .65 : Math.max(0, this.hold - dt);
        this.target = this.hold > 0 || (leavingRoom && this.open > 0) ? 1 : 0;
        if (this.open === this.target) return;
        const diff = this.target - this.open;
        const speed = this.target ? (sliding ? 2.9 : 2.6) : 1.75;
        this.open += Math.sign(diff) * Math.min(Math.abs(diff), dt * speed);
        const t = this.open * this.open * (3 - 2 * this.open);
        for (const { pivot, s, doorWidth, from } of leaves) {
          if (sliding) pivot.position.x = from + s * (doorWidth + .02) * t;
          else pivot.rotation.y = s * item.swing * 1.49 * t;
        }
      },
    };
    collision.add([rectangle(edge.x, edge.z, width, .078, edge.yaw)], () => door.open < .78);
    live.push(door);
  }
  return live;
}

const skyCourts = {
  1: [[17.35, 45.1, 13.2, 3.6], [42.18, 31.93, 16.2, 3.85], [29.86, 35.2, 5.45, 9.25], [6.5, 40.85, 5.65, 3.2]],
  2: [], 3: [],
};

function walkDecks(group, floor) {
  return skyCourts[floor.id].map(([x, z, w, d]) => {
    const p = [rectangle(x, z, w, d)];
    surface(group, p, -.021, MAT.paving, 2.3);
    sides(group, p, -.31, -.022, finish.cladding);
    return p;
  });
}

function fitOutCeiling(group, floor, collision) {
  const lights = [];
  const h = floor.ceiling;
  for (let x = -.15; x < 66; x += 2.86) {
    for (let z = -.3; z < 44; z += 2.71) {
      if (!floor.slab.some(p => inPolygon(p, x, z)) || !collision.clear(x, z, .48, false)) continue;
      if (floor.id === 1 && ((x >= 9 && x <= 27.6 && z > 35.3) || inPolygon([floor.atrium], x, z))) continue;
      const wide = floor.id !== 3 && x > 12 && x < 48;
      lamp(group, x, z, h, wide ? 1.28 : .62, wide ? .27 : .58, (Math.round(x) + Math.round(z)) % 2 ? 0 : Math.PI / 2);
      lights.push([x, h - .30, z]);
      if ((Math.floor(x + z * 4)) % 5 === 0) {
        block(group, finish.fixture, x + .5, h - .024, z - .38, .49, .045, .48);
        for (let j = 0; j < 5; j++) block(group, MAT.wallDark, x + .5, h - .047, z - .52 + j * .067, .40, .009, .009);
      }
    }
  }
  if (floor.id === 1) {
    // Linear fittings and suspended soffit over the real emergency waiting zone.
    for (const x of [10.3, 13.85, 17.35, 20.85, 24.4]) {
      const z = x > 23 ? 39.25 : 39.65;
      block(group, finish.cladding, x, 3.069, z, .49, .20, 6.03);
      for (const shift of [-1.75, 0, 1.75]) lamp(group, x, z + shift, 2.967, 1.62, .148, Math.PI / 2);
      lights.push([x, 2.65, z - 1], [x, 2.65, z + 2.45]);
    }
    for (const x of [36.2, 39.0, 42.2, 45.15, 47.6]) {
      const z = 25.84;
      for (const shift of [-2.25, 0, 2.25]) lamp(group, x, z + shift, 7.47, 1.75, .21, Math.PI / 2);
      lights.push([x, 3.0, 23.4], [x, 3.1, 27.5]);
    }
  }
  return lights;
}

function stairs(group, floor, collision) {
  // Existing LT1/LT2/LT3 stair wells: the two flights have the drawn tread
  // rhythm, a half landing, and an actual guard/handrail at the open side.
  const list = [[51.48, 9.63, 5.85, 3.05], [13.21, 1.82, 5.52, 2.63], [15.16, 31.38, 5.85, 2.72]];
  for (let stair = 0; stair < list.length; stair++) {
    const [x, z, width, depth] = list[stair];
    if (stair === 2 && floor.id === 1) {
      for (let i = 0; i < 9; i++) block(group, MAT.stone, x - 1.42 + i * .28, -.04 - i * .16, z + .18, .278, .15, 1.3);
    } else {
      const run = width - 1.54;
      for (let i = 0; i < 14; i++) {
        const dx = (i + .5) * run / 14;
        const y = (i + 1) * .1607;
        block(group, MAT.stone, x - width * .5 + .68 + dx, y - .085, z + depth * .247, run / 14, .178, depth * .468);
        if (floor.id < 3) block(group, MAT.stone, x + width * .5 - .84 - dx, y + 2.166, z - depth * .247, run / 14, .177, depth * .468);
        if (i % 3 === 0) block(group, MAT.steel, x - width * .5 + .68 + dx, y + .46, z, .026, .96, .026);
      }
      block(group, MAT.stone, x + width * .5 - .43, 2.15, z, .86, .2, depth);
      const rail = block(group, MAT.steel, x, 2.12, z, run * 1.15, .046, .052);
      rail.rotation.z = .47;
    }
    collision.add([rectangle(x + .56, z, width - 1.1, depth - .27)]);
  }
}

export function buildFloor(floor) {
  const group = new THREE.Group();
  group.name = `${floor.id}F floor model`;
  const still = new THREE.Group();
  const moving = new THREE.Group();
  group.add(still, moving);
  const decks = walkDecks(still, floor);
  const collision = new CollisionMap([...floor.slab, ...decks]);
  for (const poly of floor.slab) {
    surface(still, poly, 0, MAT.terrazzo, 2.65);
    sides(still, poly, -.29, 0, finish.cladding);
    surface(still, poly, -.285, finish.cladding, 2, true);
  }
  for (const ring of publicHalls[floor.id]) surface(still, [ring], .004, MAT.stone, 2.38);
  const finishes = new Set();
  for (const room of floor.districts) {
    if (!room.poly || finishes.has(room.poly)) continue;
    const material = ['ward', 'duty', 'office'].includes(room.kind) ? finish.warmVinyl
      : ['ct', 'dr', 'ecg', 'control', 'dsa'].includes(room.kind) ? finish.blueVinyl
      : ['or', 'resus', 'lab'].includes(room.kind) ? finish.greenVinyl
      : ['wc', 'wash', 'scrub'].includes(room.kind) ? MAT.tileFloor : null;
    if (!material) continue;
    surface(still, room.poly, .003, material, 2.3);
    finishes.add(room.poly);
  }
  for (const soffit of floor.soffit ?? floor.slab) surface(still, soffit, floor.ceiling, MAT.ceiling, .615, true);
  if (floor.id === 1) surface(still, [floor.atrium], 7.54, MAT.ceiling, .72, true);
  walls(still, floor, collision);
  glazing(still, floor, collision);
  const signs = wayfinding(still, floor, decks);
  const liveDoors = doors(still, moving, floor, collision, signs);
  const lights = fitOutCeiling(still, floor, collision);
  stairs(still, floor, collision);
  const exhibits = furnish(still, floor, collision, signs);
  batch(still);
  group.position.y = floor.y;
  return { group, collision, doors: liveDoors, lights, exhibits, floor };
}
