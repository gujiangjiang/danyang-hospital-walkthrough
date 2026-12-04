import * as THREE from 'three';
import { MAT } from './materials.js';
import { finish, lamp, sign } from './finishes.js';
import { batch, block, boundaryDistanceSq, CollisionMap, facadeSegments, inPolygon, onSpan, pane, rectangle, span, surface } from './geometry.js';
import { buildCashierWindow, furnish } from './interior.js';
import { STOREY } from './plan.js';
import { wayfinding } from './wayfinding.js';
import { doorDesign, doorLeaf, doorRoom } from './doors.js';
import { floorRoutes } from './routes.js';
import stairwells from './stairs.json';
import { restroomAtDoor } from './restrooms.js';
import { buildPharmacyWindow } from './pharmacy.js';

const publicHalls = {
  1: [
    [[9.0, 35.68], [24.6, 35.68], [27.55, 35.68], [27.55, 40.36], [24.58, 43.78], [8.64, 43.78]],
    [[34.64, 14.15], [48.52, 14.15], [48.52, 30.17], [34.64, 30.17]],
  ],
  2: [],
  3: [],
};

function sides(group, polygon, low, high, material, facade = null) {
  const bins = new Map();
  const ccw = ring => ring.reduce((acc, a, i) => {
    const b = ring[(i + 1) % ring.length];
    return acc + a[0] * b[1] - a[1] * b[0];
  }, 0) > 0;
  polygon.forEach((ring, hole) => {
    const loop = ccw(ring) !== Boolean(hole) ? [...ring].reverse() : ring;
    loop.forEach(([x, z], i) => {
      const [X, Z] = loop[(i + 1) % loop.length];
      const edges = facade ? facadeSegments([x, z], [X, Z], facade)
        : [{ a: [x, z], b: [X, Z], outside: false }];
      for (const { a: [a, b], b: [c, d], outside } of edges) {
        const len = Math.hypot(c - a, d - b);
        if (len < 1e-6) continue;
        const mat = outside ? finish.facadeStone : material;
        if (!bins.has(mat)) bins.set(mat, { positions: [], uv: [] });
        const bin = bins.get(mat);
        bin.positions.push(a, low, b, c, low, d, c, high, d, a, low, b, c, high, d, a, high, b);
        const start = outside ? (a * (c - a) + b * (d - b)) / len : 0;
        bin.uv.push(start, low, start + len, low, start + len, high,
          start, low, start + len, high, start, high);
      }
    });
  });
  for (const [mat, { positions, uv }] of bins) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry, mat));
  }
}

function cladSpan(group, material, edge, low, high, depth, facade) {
  if (high <= low) return;
  const polygon = [rectangle(edge.x, edge.z, edge.length, depth, edge.yaw)];
  sides(group, polygon, low, high, material, facade);
  surface(group, polygon, high, material);
  surface(group, polygon, low, material, 1, true);
}

function ceilingHeight(floor, x, z) {
  return floor.id === 1 && inPolygon([floor.atrium], x, z) ? 7.5 : floor.ceiling;
}

function walls(group, floor, collision) {
  // The lightwell is an exterior facade too. Its walls and columns must meet
  // the next slab instead of stopping above the interior suspended ceiling.
  const facade = [floor.slab[0][0], floor.court];
  const materialEnvelope = floor.facade ?? facade;
  const structureTop = floor.id < 3 ? STOREY - .29 : floor.ceiling + .09;
  for (const poly of floor.walls) {
    const exterior = poly[0].some(([x, z]) => boundaryDistanceSq(facade, x, z) < .22 ** 2);
    const stairWall = stairwells.some(({ bounds: [a, b, c, d] }) => poly[0].some(([x, z]) => x > a - .22 && x < c + .22 && z > b - .22 && z < d + .22));
    const top = exterior || stairWall ? structureTop : floor.ceiling + .09;
    sides(group, poly, 0, .105, finish.skirting, materialEnvelope);
    sides(group, poly, .105, .96, finish.panel, materialEnvelope);
    sides(group, poly, .96, top, MAT.wall, materialEnvelope);
    collision.add(poly);
  }
  for (const poly of floor.columns) {
    const exterior = poly[0].some(([x, z]) => boundaryDistanceSq(facade, x, z) < .22 ** 2);
    const top = exterior ? structureTop : floor.ceiling + .14;
    sides(group, poly, 0, .12, finish.skirting, materialEnvelope);
    sides(group, poly, .12, 1.02, finish.columnGuard, materialEnvelope);
    sides(group, poly, 1.02, top, finish.cladding, materialEnvelope);
    surface(group, poly, top, finish.cladding);
    collision.add(poly);
  }

  if (floor.id === 1) {
    // Close the space between the first-floor soffit and the second slab
    // around the double-height lobby, leaving its circulation open below.
    for (let i = 0; i < floor.atrium.length; i++) {
      const edge = span(floor.atrium[i], floor.atrium[(i + 1) % floor.atrium.length]);
      onSpan(group, i === 2 ? finish.cladding : MAT.wall, edge, floor.ceiling - .012, structureTop, .215);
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
  const facade = floor.facade ?? [floor.slab[0][0], floor.court];
  for (const w of floor.windows) {
    if (w.type === 'cashier') {
      buildCashierWindow(group, floor, w, collision);
      continue;
    }
    if (w.type === 'pharmacy') {
      buildPharmacyWindow(group, floor, w, collision);
      continue;
    }
    const edge = span(w.a, w.b);
    const ceil = ceilingHeight(floor, edge.x, edge.z);
    const feature = w.type === 'glass';
    // 建筑14 FHC1512：CT/DR 防护观察窗为整块玻璃，仅保留周边框。
    const singlePane = w.type === 'vision'
      && w.evidence?.some(note => /^(CT|DR) 防护观察窗$/.test(note));
    const courtyard = edge.x > 8 && edge.x < 16.8 && edge.z > 16.0 && edge.z < 30.1;
    let low = feature ? .09 : .86;
    let high = feature ? floor.ceiling - .19 : 2.52;
    if (courtyard) low = feature ? .9 : .70;
    if (w.type === 'vision') {
      low = edge.z < 6 && floor.id === 1 ? 1.05 : .92;
      high = 2.31;
    }
    low = w.low ?? low;
    high = w.high ?? high;
    const depth = Math.max(.055, w.depth);
    const frameDepth = w.frameDepth ?? depth * .67;
    const inner = w.innerFireWindow;
    const fire = inner ? span(inner.a, inner.b) : null;
    // The two physical frames share a continuous sill/head. In particular,
    // north FC甲3 has an 80 mm space between its outer and inner assemblies:
    // close that space below/above the aperture, never across the glazing.
    const offset = fire ? -(fire.x - edge.x) * edge.dz + (fire.z - edge.z) * edge.dx : 0;
    const near = Math.min(-depth / 2, offset - (inner?.depth ?? depth) / 2);
    const far = Math.max(depth / 2, offset + (inner?.depth ?? depth) / 2);
    const body = { ...edge, x: edge.x - edge.dz * (near + far) / 2,
      z: edge.z + edge.dx * (near + far) / 2 };
    const bodyDepth = far - near;
    if (low > .3) {
      cladSpan(group, finish.skirting, body, 0, .105, bodyDepth, facade);
      cladSpan(group, finish.panel, body, .105, low, bodyDepth, facade);
    } else {
      cladSpan(group, finish.panel, body, 0, low, bodyDepth, facade);
    }
    const windowTop = w.outside && floor.id < 3 ? STOREY - .29 : Math.min(ceil, floor.ceiling);
    // For enclosed interior screens, use the same top band as over their doors.
    if (!w.openAbove) {
      cladSpan(group, feature && !w.outside ? finish.frame : MAT.wall, body, high, windowTop, bodyDepth, facade);
    }
    onSpan(group, finish.frame, edge, low, low + .046, frameDepth);
    onSpan(group, finish.frame, edge, high - .045, high, frameDepth);
    if (w.openAbove) {
      pane(group, finish.glass, edge.x, (low + high) / 2, edge.z, edge.length, high - low - .08, edge.yaw);
    } else {
      onSpan(group, w.type === 'vision' && edge.x < 5 ? MAT.glassFrost : finish.glass, edge, low + .04, high - .04, .014);
    }
    if (!singlePane && (feature || w.type === 'vision')) {
      onSpan(group, pale, edge, Math.max(low + .06, 1.07), 1.17, .018);
      onSpan(group, pale, edge, Math.max(low + .08, 1.217), 1.245, .019);
    }
    if (low > .3) onSpan(group, MAT.corian, body, low - .028, low + .012, bodyDepth + .066);
    const count = singlePane ? 1 : Math.max(1, Math.ceil(edge.length / (feature ? 1.38 : 1.30)));
    for (let i = 0; i <= count; i++) {
      const s = (i / count - .5) * edge.length;
      block(group, finish.frame, edge.x + edge.dx * s, (low + high) / 2, edge.z + edge.dz * s,
        .043, high - low, w.frameDepth ?? depth * .68, edge.yaw);
    }
    collision.add([rectangle(body.x, body.z, body.length, bodyDepth, body.yaw)]);
    if (inner) {
      // 建筑14–16 FC甲1–5: preserve both original physical window layers.
      onSpan(group, finish.frame, fire, low, low + .046, inner.frameDepth);
      onSpan(group, finish.frame, fire, high - .045, high, inner.frameDepth);
      const glass = pane(group, finish.glass, fire.x, (low + high) / 2, fire.z,
        fire.length, high - low - .08, fire.yaw);
      glass.name = `${inner.evidence[1]} · 内侧甲级防火窗`;
      glass.userData.courtyardFireWindow = { code: inner.evidence[1], low, high };
      for (let i = 0; i <= count; i++) {
        const shift = (i / count - .5) * fire.length;
        block(group, finish.frame, fire.x + fire.dx * shift, (low + high) / 2,
          fire.z + fire.dz * shift, .043, high - low, inner.frameDepth, fire.yaw);
      }
      collision.add([rectangle(fire.x, fire.z, fire.length, inner.depth, fire.yaw)]);
    }
  }
}

function doors(group, moving, floor, collision, signs) {
  const live = [];
  const facade = floor.facade ?? [floor.slab[0][0], floor.court];
  const assigned = new Set();
  const departments = new Set();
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
    const { room: nearest, outward } = doorRoom(floor, item, edge);
    const restroom = restroomAtDoor(floor.id, item);
    const design = doorDesign(floor, item, edge, nearest);
    const high = item.height ?? (item.type === 'auto' || item.type === 'entrance' ? 2.10 : edge.length > 1.56 ? 2.30 : 2.22);
    const node = new THREE.Group();
    node.rotation.y = edge.yaw;
    node.position.set(edge.x, 0, edge.z);
    moving.add(node);
    const sliding = item.type === 'auto' || item.type === 'slide';
    const glazed = design.glazed;
    const frame = finish.doorFrame;
    const width = edge.length;
    node.name = `${nearest?.name || '通道'} · ${design.kind} 门`;
    const side = [-1, 1];
    const jambFace = .037;
    const glazedOpening = Boolean(item.glazed && item.type !== 'auto' && !item.openAbove);
    const glassHead = Math.min(floor.ceiling - .19, STOREY - .29);
    const top = item.type === 'auto' ? 2.68 : glazedOpening ? glassHead : high + jambFace;
    const exterior = boundaryDistanceSq([floor.slab[0][0], floor.court], edge.x, edge.z) < .30 ** 2;
    const wallTop = exterior && floor.id < 3 ? STOREY - .29 : floor.ceiling + .09;
    const screenFrame = glazedOpening && item.type !== 'entrance' ? finish.frame : frame;
    if (!item.openAbove) {
      cladSpan(group, glazedOpening && item.type !== 'entrance' ? screenFrame : MAT.wall, edge, top, wallTop, depth, facade);
    }
    if (glazedOpening && glassHead > high + jambFace) {
      const glass = pane(group, finish.glass, edge.x, (high + jambFace + glassHead - .035) / 2,
        edge.z, edge.length, glassHead - .035 - high - jambFace, edge.yaw);
      glass.name = '门上固定玻璃';
      glass.userData.doorGlass = 'transom';
      onSpan(group, screenFrame, edge, glassHead - .035, glassHead, .064);
    }
    if (item.type === 'auto') {
      const glass = pane(group, finish.glass, edge.x, (high + .051 + top - .032) / 2,
        edge.z, edge.length, top - .032 - high - .051, edge.yaw);
      glass.name = '自动门上固定玻璃';
      glass.userData.doorGlass = 'transom';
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
      const text = design.lettering && paired ? (s * outward < 0 ? '抢救' : '大厅') : '';
      doorLeaf(pivot, design, leafX, leafWidth, leafHeight, text);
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

    if (restroom) {
      const title = restroom.name;
      const plate = signs.header(edge, high + .20, outward, Math.min(width - .02, 1.16), .25,
        title, '', { kind: 'room', theme: 'clinical', icons: restroom.icons });
      if (plate) plate.name = `${restroom.id} · ${title}`;
      // A leaf plaque stays identifiable at eye height even with a low lintel.
      const leaf = leaves[0];
      const badge = sign(leaf.pivot, -leaf.s * leaf.doorWidth / 2, 1.58,
        outward * .052, outward < 0 ? Math.PI : 0,
        .45, .30, restroom.name, '', { theme: 'clinical', icons: restroom.icons });
      badge.name = `${restroom.id} · 入口标识`;
    }
    if (!restroom && nearest && !item.openAbove && item.type !== 'auto' && item.type !== 'entrance' && !design.lettering
      && !['or', 'dsa', 'shielded'].includes(design.kind)
      && !assigned.has(nearest)) {
      const name = nearest.name === 'CT' || nearest.name === 'DR' ? `${nearest.name} 检查室` : nearest.name;
      const size = Math.min(width - .075, 1.07);
      const plate = signs.header(edge, high + .20, outward, size, .205, name, '',
        { kind: 'room', theme: nearest.kind === 'resus' ? 'emergency' : 'clinical' });
      if (plate) assigned.add(nearest);
    }
    if (nearest && ['clinic', 'ecg', 'dental', 'ultrasound', 'ct', 'dr', 'lab'].includes(nearest.kind)
      && !departments.has(nearest) && !item.glazed && item.type !== 'entrance') {
      if (signs.department(edge, outward, nearest.name)) departments.add(nearest);
    }
    if (nearest && ['or', 'dsa', 'shielded'].includes(design.kind)
      && !['ct', 'dr'].includes(nearest.kind) && nearest.name !== '预留急诊手术') {
      signs.roomSide(edge, outward, nearest.name);
    }
    if (width > 1.2 && ['or', 'dsa', 'shielded'].includes(design.kind)) {
      signs.warning(edge, high, outward, design.kind === 'or' ? '手术中' : '放射中');
    }
    const clearance = sliding ? .55 : Math.min(1.9, Math.max(...leaves.map(leaf => leaf.doorWidth)) + .23);
    const door = {
      x: edge.x, z: edge.z, type: 'door', targetHeight: 1.29, range: 1.8, open: 0, target: 0, hold: 0,
      label: restroom ? `${restroom.name} · 开门`
        : nearest ? `${nearest.name} · 开门` : glazed ? '打开玻璃门' : '开门',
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
  const exhibits = furnish(still, floor, collision, signs);
  floorRoutes(still, floor, collision);
  batch(still);
  group.position.y = floor.y;
  return { group, collision, doors: liveDoors, lights, exhibits, floor };
}
