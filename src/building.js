import * as THREE from 'three';
import { MAT } from './render/materials/palette.js';
import { finish } from './render/materials/finishes.js';
import { batch, batchPhases } from './render/geometry/batch.js';
import { block, onSpan, pane, prism, surface, verticalFace } from './render/geometry/mesh-primitives.js';
import { boundaryDistanceSq, facadeSegments, inPolygon, polygonEdges, rectangle, span, wallContinuity } from './scene/spatial/polygons.js';
import { CollisionMap } from './scene/spatial/collision-map.js';
import { buildCashierWindow, furnish } from './interior.js';
import { STOREY } from './plan.js';
import { surgicalDoorSign, wayfinding } from './wayfinding.js';
import { doorDesign, doorLeaf, doorRoom, suiteRoomEntrance } from './doors.js';
import { gastricLavageDoor } from './gastric-lavage.js';
import { floorWayfinding } from './routes.js';
import { bordersStair, stairFaces } from './stair-enclosure.js';
import { restroomAtDoor } from './restrooms.js';
import { buildPharmacyWindow } from './pharmacy.js';
import { buildSamplingWindow } from './laboratory.js';
import { footSwitch, footSwitchRecesses, medicalDoorDimensions, medicalDoorSeals, medicalDoorTrack, medicalPullHandles } from './medical-doors.js';
import { COURT_BENCHES, COURT_PLANTERS, outdoorEdges, outdoorSurfaces, surfaceHeight } from './outdoor-access.js';
import { clinicalOpening, clinicalRecesses } from './clinical-layout.js';
import { buildClinicalShell, clinicalFinish, clinicalWallFace } from './clinical-shell.js';
import { windowFrame, windowProfile } from './window-assemblies.js';
import { buildColonnade } from './colonnade.js';
import { bordersLobby, lobbyFaces, lobbyWallFaces, lobbyWindowRecesses, LOBBY_COLUMN_SLEEVES } from './lobby-enclosure.js';
import { buildLobbySupplyGrilles, lobbySupplyGrilles } from './lobby-fittings.js';
import { buildFloorCeilings } from './building/ceilings/assemble.js';

const publicHalls = {
  1: [
    [[9.0, 35.68], [24.6, 35.68], [27.55, 35.68], [27.55, 40.36], [24.58, 43.78], [8.64, 43.78]],
    [[34.64, 14.15], [48.52, 14.15], [48.52, 30.17], [34.64, 30.17]],
  ],
  2: [],
  3: [],
};

function drawSides(group, faces, low, high, material, exteriorTop = Infinity) {
  const bins = new Map();
  for (const { a: [a, b], b: [c, d], outside, stair, clinical } of faces) {
    const len = Math.hypot(c - a, d - b);
    if (len < 1e-6) continue;
    // A shaft/lobby needs full-height inner walls, while its exterior skin
    // meets the slab soffit. Extending both faces to the next floor duplicates
    // the slab fascia and makes the two finishes fight for the same depth.
    const top = outside ? Math.min(high, exteriorTop) : high;
    if (top <= low) continue;
    // A stairwell is open vertically: per-floor skirting, metal column guards
    // and misclassified exterior stone would appear to float in mid-air.
    const mat = clinical ? clinicalFinish : stair ? MAT.wall : outside ? finish.facadeStone : material;
    if (!bins.has(mat)) bins.set(mat, { positions: [], uv: [], normals: [] });
    const bin = bins.get(mat);
    bin.positions.push(a, low, b, c, low, d, c, top, d, a, low, b, c, top, d, a, top, b);
    const na = clinical ? [clinical.a[0], 0, clinical.a[1]] : [-(d - b) / len, 0, (c - a) / len];
    const nb = clinical ? [clinical.b[0], 0, clinical.b[1]] : na;
    for (const normal of [na, nb, nb, na, nb, na]) bin.normals.push(...normal);
    const start = outside ? (a * (c - a) + b * (d - b)) / len : 0;
    bin.uv.push(start, low, start + len, low, start + len, top,
      start, low, start + len, top, start, top);
  }
  for (const [mat, { positions, uv, normals }] of bins) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    const mesh = new THREE.Mesh(geometry, mat);
    if (mat === clinicalFinish) mesh.userData.clinicalWallSurface = true;
    group.add(mesh);
  }
}

function enclosureEdge(a, b, facade, floor) {
  return stairFaces(a, b)
    .flatMap(face => face.stair ? [{ ...face, outside: false }] : facadeSegments(face.a, face.b, facade))
    .flatMap(face => lobbyFaces(floor, face.a, face.b).map(part => ({ ...face, ...part })));
}

function enclosureFaces(polygon, facade, floor) {
  return polygonEdges(polygon).flatMap(([a, b]) => enclosureEdge(a, b, facade, floor));
}

function sides(group, polygon, low, high, material, facade = null, exteriorTop = Infinity) {
  const faces = facade ? enclosureFaces(polygon, facade) : polygonEdges(polygon).flatMap(([a, b]) => stairFaces(a, b));
  drawSides(group, faces, low, high, material, exteriorTop);
}

function wallFinish(group, faces, top, recesses = []) {
  for (const [low, high, material] of [[0, .105, finish.skirting], [.105, .96, finish.panel], [.96, top, MAT.wall]]) {
    const bands = new Map();
    for (const face of faces) {
      if (face.clinical && low !== 0) continue;
      const edge = span(face.a, face.b);
      let pieces = [{ start: 0, end: edge.length, low, high: face.clinical ? top : high }];
      for (const recess of recesses) {
        const dx = recess.x - face.a[0], dz = recess.z - face.a[1];
        if (Math.abs(-dx * edge.dz + dz * edge.dx) > .006) continue;
        const at = dx * edge.dx + dz * edge.dz;
        const left = at - recess.width / 2, right = at + recess.width / 2;
        pieces = pieces.flatMap(piece => {
          const a = Math.max(left, piece.start), b = Math.min(right, piece.end);
          const bottom = Math.max(recess.low, piece.low), head = Math.min(recess.high, piece.high);
          if (a >= b || bottom >= head) return [piece];
          return [
            { ...piece, high: bottom }, { ...piece, low: head },
            { start: piece.start, end: a, low: bottom, high: head },
            { start: b, end: piece.end, low: bottom, high: head },
          ].filter(p => p.high > p.low && p.end > p.start);
        });
      }
      for (const piece of pieces) {
        const key = `${piece.low}:${piece.high}`;
        if (!bands.has(key)) bands.set(key, { low: piece.low, high: piece.high, faces: [] });
        bands.get(key).faces.push({ ...face,
          a: [face.a[0] + edge.dx * piece.start, face.a[1] + edge.dz * piece.start],
          b: [face.a[0] + edge.dx * piece.end, face.a[1] + edge.dz * piece.end] });
      }
    }
    for (const band of bands.values()) drawSides(group, band.faces, band.low, band.high, material, skinTop);
  }
}

function openingFootprint(edge, depth, facade, jambs = []) {
  const polygon = [rectangle(edge.x, edge.z, edge.length, depth, edge.yaw)];
  // Opening centres/depths and wall outlines are rounded independently in
  // the CAD extract. Use the actual window jamb corner within the 2 mm
  // precision first, since the facade's simplified line can miss a diagonal
  // jamb tip and expose a sliver of its end face.
  const boundary = polygonEdges(facade);
  for (const point of polygon[0]) {
    let nearest = .002 ** 2, joined;
    for (const [x, z] of jambs) {
      const distance = (point[0] - x) ** 2 + (point[1] - z) ** 2;
      if (distance < nearest) { nearest = distance; joined = [x, z]; }
    }
    if (joined) { point.splice(0, 2, ...joined); continue; }
    for (const [a, b] of boundary) {
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const t = THREE.MathUtils.clamp(((point[0] - a[0]) * dx + (point[1] - a[1]) * dz)
        / (dx * dx + dz * dz || 1), 0, 1);
      const x = a[0] + dx * t, z = a[1] + dz * t;
      const distance = (point[0] - x) ** 2 + (point[1] - z) ** 2;
      if (distance < nearest) { nearest = distance; joined = [x, z]; }
    }
    if (joined) point.splice(0, 2, ...joined);
  }
  return polygon;
}

function cladOpening(group, material, polygon, low, high, facade) {
  if (high <= low) return;
  sides(group, polygon, low, high, material, facade, skinTop);
  // Shaft heads meet the next storey's slab/wall. A cap on that shared
  // plane would also cover its finished doorway floor and flicker in motion.
  if (high !== STOREY) surface(group, polygon, high, material);
  surface(group, polygon, low, material, 1, true);
}

function ceilingHeight(floor, x, z) {
  return floor.id === 1 && inPolygon([floor.atrium], x, z) ? 7.5 : floor.ceiling;
}

const skinTop = STOREY - .29;
const onExterior = (poly, facade) => polygonEdges(poly)
  .some(([a, b]) => facadeSegments(a, b, facade).some(face => face.outside));

function lobbySpandrel(group, floor) {
  if (floor.id !== 1) return;
  // The upper slab is cut out here. Its usual 290 mm thickness cannot close
  // the band above the lower soffit: continue the void edge to +4.500 m.
  for (let i = 0; i < floor.atrium.length; i++) {
    const edge = span(floor.atrium[i], floor.atrium[(i + 1) % floor.atrium.length]);
    const low = floor.ceiling - .012;
    if (i !== 0) { onSpan(group, i === 2 ? finish.cladding : MAT.wall, edge, low, STOREY, .215); continue; }
    let start = edge.x - edge.length / 2;
    for (const grille of lobbySupplyGrilles(floor)) {
      const left = grille.x - grille.width / 2, right = grille.x + grille.width / 2;
      onSpan(group, MAT.wall, { ...edge, x: (start + left) / 2, length: left - start }, low, STOREY, .215);
      const bay = { ...edge, x: grille.x, length: grille.width };
      onSpan(group, MAT.wall, bay, low, grille.low, .215);
      onSpan(group, MAT.wall, bay, grille.high, STOREY, .215);
      start = right;
    }
    const end = edge.x + edge.length / 2;
    onSpan(group, MAT.wall, { ...edge, x: (start + end) / 2, length: end - start }, low, STOREY, .215);
  }
  buildLobbySupplyGrilles(group, floor);
}

function buildLobbyColumnSleeve(parent, floor, polygon) {
  const spec = floor.id === 1 && LOBBY_COLUMN_SLEEVES.find(item => item.polygon === polygon);
  if (!spec) return false;
  const group = new THREE.Group();
  group.name = spec.name;
  parent.add(group);
  const faces = polygonEdges(polygon).map(([a, b]) => ({ a, b }));
  drawSides(group, faces, 0, .105, finish.skirting);
  drawSides(group, faces, .105, .955, finish.quartz);
  drawSides(group, faces, .955, .979, finish.greige);
  drawSides(group, faces, .979, STOREY, finish.cladding);
  surface(group, polygon, STOREY - .002, finish.cladding);
  for (const mesh of group.children) mesh.userData.keepSeparate = true;
  return true;
}

function* walls(group, floor, collision, recesses, incremental) {
  // The lightwell is an exterior facade too. Its walls and columns must meet
  // the next slab instead of stopping above the interior suspended ceiling.
  const facade = [floor.slab[0][0], floor.court];
  const materialEnvelope = floor.facade ?? facade;
  const structureTop = skinTop;
  // Openings are absent from floor.walls, but their measured sill/head planes
  // still continue the adjoining pier. Ignoring them leaves a metal stripe on
  // a flush window-side column. These footprints classify finishes only: no
  // glass or doorway is filled in and no collision/structural edge is moved.
  const openingPlanes = floor.windows.map(window => {
    const { body, depth } = windowProfile(floor, window);
    return [rectangle(body.x, body.z, body.length, depth, body.yaw)];
  });
  for (const opening of [...floor.doors, ...floor.passages || []]) {
    const edge = span(opening.a, opening.b);
    openingPlanes.push([rectangle(edge.x, edge.z, edge.length, opening.depth || .18, edge.yaw)]);
  }
  // 建筑16 COLUMN2246 projects 21.17 mm past WALL4368/2612 opposite the
  // duty rooms. Keep that real offset; shallow (<=25 mm) returns use the wall
  // finish rather than exaggerating it with a full-height contrasting wrap.
  const continuesWall = wallContinuity([...floor.walls, ...openingPlanes, ...floor.glassPartitions || []], { tolerance: .025 });
  let processed = 0;
  for (const poly of floor.walls) {
    if (incremental && ++processed % 8 === 0) yield;
    const exterior = onExterior(poly, materialEnvelope);
    const faces = enclosureFaces(poly, materialEnvelope, floor).flatMap(face => lobbyWallFaces(floor, face)).map(face =>
      ({ ...face, clinical: clinicalWallFace(floor, face.a, face.b) }));
    // There is no suspended ceiling inside a shaft. Continue to the next
    // floor, including the slab-height band at the edge of the stair opening.
    const top = faces.some(face => face.stair || face.lobby) ? STOREY : exterior ? structureTop : floor.ceiling + .09;
    wallFinish(group, faces, top, recesses);
    collision.add(poly);
  }
  for (const [index, poly] of floor.columns.entries()) {
    if (incremental && ++processed % 8 === 0) yield;
    if (floor.canopyColumnIndices?.includes(index)) continue;
    if (floor.openColonnade?.columnIndices.includes(index)) { collision.add(poly); continue; }
    if (buildLobbyColumnSleeve(group, floor, poly)) { collision.add(poly); continue; }
    const exterior = onExterior(poly, materialEnvelope);
    const top = bordersStair(poly) || bordersLobby(floor, poly) ? STOREY : exterior ? structureTop : floor.ceiling + .14;
    const flush = [], other = [];
    for (const [a, b] of polygonEdges(poly)) {
      const flat = continuesWall(a, b);
      for (const face of enclosureEdge(a, b, materialEnvelope, floor)) {
        face.clinical = clinicalWallFace(floor, face.a, face.b);
        const faces = flat && !face.outside ? flush : other;
        faces.push(face);
      }
    }
    wallFinish(group, [...flush.filter(face => !face.lobby), ...other.filter(face => face.clinical)], top, recesses);
    // A double-height pier has one continuous painted finish. Per-storey
    // skirtings/metal guards would otherwise float 4.5 m above the floor.
    drawSides(group, [...flush, ...other].filter(face => face.lobby && !face.clinical), 0, top, MAT.wall, skinTop);
    const ordinary = other.filter(face => !face.clinical && !face.lobby);
    drawSides(group, ordinary, 0, .12, finish.skirting, skinTop);
    drawSides(group, ordinary, .12, 1.02, finish.columnGuard, skinTop);
    drawSides(group, ordinary, 1.02, top, finish.cladding, skinTop);
    if (top !== STOREY) surface(group, poly, top, finish.cladding);
    collision.add(poly);
  }

  lobbySpandrel(group, floor);
  for (const poly of floor.partitions || []) {
    sides(group, poly, 0, 2.02, finish.panel);
    surface(group, poly, 2.02, finish.frame);
    collision.add(poly);
  }
  for (const [index, poly] of (floor.glassPartitions || []).entries()) {
    const sill = floor.id === 3 ? .90 : .065;
    const head = floor.ceiling + .025;
    if (sill > .065) {
      sides(group, poly, 0, sill - .028, finish.panel);
      sides(group, poly, sill - .028, sill, MAT.corian);
      surface(group, poly, sill, MAT.corian);
    } else {
      sides(group, poly, 0, sill, finish.frame);
      surface(group, poly, sill, finish.frame);
    }
    collision.add(poly);
    const long = poly[0].reduce((best, point, i, ring) => {
      const edge = span(point, ring[(i + 1) % ring.length]);
      return edge.length > best.length ? edge : best;
    }, { length: 0 });
    const xs = poly[0].map(p => p[0]), zs = poly[0].map(p => p[1]);
    const x = (Math.min(...xs) + Math.max(...xs)) / 2;
    const z = (Math.min(...zs) + Math.max(...zs)) / 2;
    const depth = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
    windowFrame(group, { ...long, x, z }, sill, head, Math.min(.08, depth), finish.glass,
      { kind: 'partition', index, name: '固定玻璃隔墙 · 一体总成' });
  }
}

function* glazing(group, floor, collision, incremental = false) {
  const pale = finish.manifest;
  const facade = floor.facade ?? [floor.slab[0][0], floor.court];
  const jambs = floor.walls.flat(2);
  for (const joint of floor.glazingJoints ?? []) {
    const edge = span(joint.a, joint.b);
    const ends = [joint.a, joint.b].map((point, index) => {
      const window = floor.windows.find(w => [w.a, w.b].some(p => Math.hypot(p[0] - point[0], p[1] - point[1]) < .002));
      if (!window) return null;
      const end = [window.a, window.b].find(p => Math.hypot(p[0] - point[0], p[1] - point[1]) < .002);
      const { low, high } = windowProfile(floor, window);
      return { low, high, inset: .0215 + (index ? -1 : 1)
        * ((end[0] - point[0]) * edge.dx + (end[1] - point[1]) * edge.dz) };
    });
    // Only the frame's height occupies the outer half of each jamb. Beyond
    // its sill/head the joint still needs its full width up to the ceiling.
    const levels = [...new Set([0, floor.ceiling, ...ends.filter(Boolean).flatMap(end => [end.low, end.high])])]
      .filter(y => y >= 0 && y <= floor.ceiling).sort((a, b) => a - b);
    for (let i = 1; i < levels.length; i++) {
      const low = levels[i - 1], high = levels[i], y = (low + high) / 2;
      const [left, right] = ends.map(end => end && y > end.low && y < end.high ? end.inset : 0);
      const mesh = onSpan(group, finish.frame, { ...edge, length: edge.length - left - right,
        x: edge.x + edge.dx * (left - right) / 2, z: edge.z + edge.dz * (left - right) / 2 }, low, high, joint.depth);
      if (mesh) mesh.name = joint.evidence[1];
    }
    collision.add([rectangle(edge.x, edge.z, edge.length, joint.depth, edge.yaw)]);
  }
  for (const [index, w] of floor.windows.entries()) {
    if (incremental && index % 8 === 0) yield;
    if (w.type === 'cashier') {
      buildCashierWindow(group, floor, w, collision);
      continue;
    }
    if (w.type === 'pharmacy') {
      buildPharmacyWindow(group, floor, w, collision);
      continue;
    }
    if (w.type === 'sampling') {
      buildSamplingWindow(group, floor, w, collision);
      continue;
    }
    const profile = windowProfile(floor, w);
    const { edge, body, low, high, depth: bodyDepth, frameDepth, clinical,
      feature, courtyard, singlePane, glassThickness } = profile;
    const ceil = ceilingHeight(floor, edge.x, edge.z);
    const inner = w.innerFireWindow;
    const sillTop = low > .3 ? low - .028 : low;
    const lining = openingFootprint(body, bodyDepth, facade, w.outside ? jambs : []);
    if (low > .3) {
      cladOpening(group, finish.skirting, lining, 0, .105, facade);
      cladOpening(group, finish.panel, lining, .105, sillTop, facade);
      cladOpening(group, MAT.corian, lining, sillTop, low, facade);
    } else {
      cladOpening(group, finish.panel, lining, 0, low, facade);
    }
    const windowBody = [rectangle(body.x, body.z, body.length, bodyDepth, body.yaw)];
    const windowTop = bordersStair(windowBody) || bordersLobby(floor, windowBody)
      ? STOREY : w.outside ? skinTop : Math.min(ceil, floor.ceiling);
    // Interior glass screens have one continuous outer frame up to the
    // ceiling. Door-leaf trim may differ, but the fixed top band must not.
    cladOpening(group, feature && !w.outside ? finish.frame : MAT.wall, lining, high, windowTop, facade);
    // Finish the original opening's jambs, including oblique window ends.
    // These narrow reveals stay inside the CAD wall thickness.
    if (!feature) for (const side of [-1, 1]) {
      const shift = side * (body.length / 2 + .003);
      block(group, MAT.wall, body.x + body.dx * shift, (low + high) / 2,
        body.z + body.dz * shift, .012, high - low, bodyDepth, body.yaw);
    }
    const glass = windowFrame(group, edge, low, high, frameDepth,
      w.privacy ? finish.privacyGlass : w.type === 'vision' && edge.x < 5 ? MAT.glassFrost : finish.glass,
      { kind: 'window', index, a: w.a, b: w.b, glassThickness,
        count: singlePane ? 1 : Math.max(1, Math.ceil(edge.length / (feature ? 1.38 : 1.30))),
        fireRating: inner?.evidence[1], name: singlePane ? `${w.evidence[1]} · 整块玻璃`
          : inner ? `${inner.evidence[1]} · 防火玻璃一体总成` : '窗玻璃 · 一体总成' });
    if (singlePane) glass.userData.protectiveWindow = w.evidence[1];
    if (!singlePane && (feature || w.type === 'vision')) {
      onSpan(group, pale, edge, Math.max(low + .06, 1.07), 1.17, .018);
      onSpan(group, pale, edge, Math.max(low + .08, 1.217), 1.245, .019);
    }
    collision.add(lining);
    if (inner) {
      glass.userData.addedFireWindow = { code: inner.evidence[1], low, high };
      if (courtyard) glass.userData.courtyardFireWindow = glass.userData.addedFireWindow;
    }
  }
}

function* doors(group, moving, floor, collision, signs, recesses, incremental) {
  const live = [], controls = [];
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
    const polygon = [rectangle(edge.x, edge.z, edge.length, opening.depth, edge.yaw)];
    cladOpening(group, MAT.wall, openingFootprint(edge, opening.depth, facade), opening.height,
      bordersStair(polygon) || bordersLobby(floor, polygon) ? STOREY : floor.ceiling + .09, facade);
  }
  let processed = 0;
  for (const item of floor.doors) {
    if (incremental && ++processed % 8 === 0) yield;
    const edge = span(item.a, item.b);
    const depth = item.depth || .18;
    edge.depth = depth;
    const clinical = clinicalOpening(floor, item);
    const liningOffset = clinical ? (clinical.near + clinical.far) / 2 : 0;
    const liningDepth = clinical ? clinical.far - clinical.near : depth;
    const lining = { ...edge, x: edge.x - edge.dz * liningOffset, z: edge.z + edge.dx * liningOffset };
    const lavageDoor = gastricLavageDoor(floor, edge);
    const lavageEntrance = lavageDoor && !lavageDoor.internal;
    const suiteEntrance = suiteRoomEntrance(floor, edge);
    const doorSign = surgicalDoorSign(floor, edge);
    const { room: nearest, outward: roomOutward, primaryEntrance, wardEntrance, wardSupportHeaders } = lavageDoor || doorRoom(floor, item, edge);
    const restroom = restroomAtDoor(floor.id, item);
    // Public toilet entries pass through washrooms, which are not always
    // matched by doorRoom. Face their own entrance away from the toilet anchor.
    const outward = doorSign ? Math.sign(-edge.dz * doorSign.normal[0] + edge.dx * doorSign.normal[1])
      : restroom ? ((restroom.anchor[0] - edge.x) * -edge.dz
      + (restroom.anchor[1] - edge.z) * edge.dx > 0 ? -1 : 1) : roomOutward;
    const design = doorDesign(floor, item, edge, nearest);
    const roomTitle = nearest?.wardBathroom ? '卫生间' : nearest?.name;
    const high = item.height ?? (item.type === 'auto' || item.type === 'entrance' ? 2.10 : edge.length > 1.56 ? 2.30 : 2.22);
    const node = new THREE.Group();
    node.rotation.y = edge.yaw;
    node.position.set(edge.x, 0, edge.z);
    moving.add(node);
    const sliding = item.type === 'auto' || item.type === 'slide';
    const glazed = design.glazed;
    const frame = finish.doorFrame;
    const width = edge.length;
    const warningTitle = width > 1.2 && ['or', 'dsa', 'shielded'].includes(design.kind)
      ? design.kind === 'or' ? '手术中' : '放射中' : null;
    node.name = `${nearest?.name || '通道'} · ${design.kind} 门`;
    const medicalSize = item.medicalSlide ? medicalDoorDimensions(width, high, item.medicalSlide) : null;
    if (item.medicalSlide) {
      node.userData.medicalSlide = { ...item.medicalSlide, ...medicalSize, width, depth, height: high };
      medicalDoorTrack(node, width, high, depth, item.medicalSlide, warningTitle);
      medicalDoorSeals(node, width, high, depth, item.medicalSlide);
    }
    const side = [-1, 1];
    const jambFace = .037;
    const glazedOpening = Boolean(item.glazed && item.type !== 'auto' && design.kind !== 'shaft');
    const glassHead = Math.min(floor.ceiling - .19, STOREY - .29);
    const top = item.type === 'auto' ? 2.68 : glazedOpening ? glassHead : high + jambFace;
    const sharesCap = point => floor.doors.some(other => other !== item
      && [other.a, other.b].some(end => String(end) === String(point))
      && other.type === item.type && Boolean(other.glazed) === Boolean(item.glazed)
      && (other.depth || .18) === depth
      && (other.height ?? (['auto', 'entrance'].includes(other.type) ? 2.10 : span(other.a, other.b).length > 1.56 ? 2.30 : 2.22)) === high
      && Math.abs(span(other.a, other.b).dx * edge.dx + span(other.a, other.b).dz * edge.dz) > .999);
    const capLeft = sharesCap(item.a) ? 0 : jambFace / 2, capRight = sharesCap(item.b) ? 0 : jambFace / 2;
    const capLining = { ...lining, length: width + capLeft + capRight,
      x: lining.x + edge.dx * (capRight - capLeft) / 2, z: lining.z + edge.dz * (capRight - capLeft) / 2 };
    const exterior = boundaryDistanceSq([floor.slab[0][0], floor.court], edge.x, edge.z) < .30 ** 2;
    const doorBody = [rectangle(edge.x, edge.z, edge.length, depth, edge.yaw)];
    const wallTop = bordersStair(doorBody) || bordersLobby(floor, doorBody)
      ? STOREY : exterior ? skinTop : floor.ceiling + .09;
    const screenFrame = glazedOpening && item.type !== 'entrance' ? finish.frame : frame;
    if (clinical?.polygons) {
      for (const polygon of clinical.polygons) {
        if (item.medicalSlide) {
          // Surface-mounted sliding doors already have a separate perimeter
          // seal. Keep the deep/curved masonry reveal in the wall finish;
          // extruding the whole opening as metal makes a bulky second frame.
          cladOpening(group, clinicalFinish, polygon, high, wallTop, facade);
          continue;
        }
        const faces = enclosureFaces(polygon, facade).map(face => ({ ...face,
          clinical: clinicalWallFace(floor, face.a, face.b) }));
        drawSides(group, faces, top, wallTop, MAT.wall, skinTop);
        // Extend the trim to the outside of both jambs, retaining the original
        // curved/thick clinical reveal rather than replacing it with a box.
        const trim = polygon.map(ring => ring.map(([x, z]) => {
          let along = (x - edge.x) * edge.dx + (z - edge.z) * edge.dz;
          let normal = -(x - edge.x) * edge.dz + (z - edge.z) * edge.dx;
          if (Math.abs(Math.abs(along) - width / 2) < .002) along = Math.sign(along) * width / 2;
          normal += Math.sign(normal - liningOffset) * .0055;
          return [edge.x + edge.dx * along - edge.dz * normal, edge.z + edge.dz * along + edge.dx * normal];
        }));
        prism(group, trim, high, high + jambFace, frame);
      }
    } else cladOpening(group, glazedOpening && item.type !== 'entrance' ? screenFrame : MAT.wall,
      openingFootprint(lining, liningDepth, facade), top, wallTop, facade);
    if (glazedOpening && glassHead > high + jambFace) {
      const glass = pane(group, item.privacy ? finish.privacyGlass : finish.glass, edge.x, (high + jambFace + glassHead - .035) / 2,
        edge.z, edge.length, glassHead - .035 - high - jambFace, edge.yaw);
      glass.name = '门上固定玻璃';
      glass.userData.doorGlass = 'transom';
      onSpan(group, frame, capLining, glassHead - .035, glassHead, liningDepth + .011);
    }
    if (item.type === 'auto') {
      const glass = pane(group, finish.glass, edge.x, (high + .051 + top - .032) / 2,
        edge.z, edge.length, top - .032 - high - .051, edge.yaw);
      glass.name = '自动门上固定玻璃';
      glass.userData.doorGlass = 'transom';
      onSpan(group, frame, capLining, top - .041, top + .009, liningDepth + .011);
      block(node, frame, 0, (high + jambFace + top - .041) / 2, 0, .042, top - .041 - high - jambFace, .16);
      const emergency = edge.x < 30;
      signs.header(edge, 2.92, 1, width - .13, .31, emergency ? '急 诊 急 救' : '内科住院部入口',
        emergency ? 'EMERGENCY DEPARTMENT' : 'INPATIENT ENTRANCE', { theme: emergency ? 'emergency' : 'inpatient' });
    }
    const jambTop = item.type === 'auto' ? top - .041 : glazedOpening ? glassHead - .035 : high;
    // The cap covers the full outside width; a transom crossbar fits between
    // the uprights. Their front/back faces meet without a stepped corner or overlap.
    if (!clinical?.polygons) onSpan(group, frame, jambTop > high ? { ...lining, length: width - jambFace } : capLining,
      high, high + jambFace, liningDepth + .011);
    side.forEach((s, index) => {
      const l = width / 2 * s;
      const jamb = clinical?.jambs[index];
      const offset = jamb ? (jamb.near + jamb.far) / 2 : liningOffset;
      const bodyDepth = jamb ? jamb.far - jamb.near : liningDepth;
      const x = edge.x - edge.dz * offset + edge.dx * l;
      const z = edge.z + edge.dx * offset + edge.dz * l;
      if (clinical?.polygons && !item.medicalSlide) block(group, frame, x + edge.dx * s * jambFace / 4,
        high + jambFace / 2, z + edge.dz * s * jambFace / 4,
        jambFace / 2, jambFace, bodyDepth + .011, edge.yaw);
      const key = String(index ? item.b : item.a);
      if (jambs.has(key)) return;
      jambs.add(key);
      if (!clinical?.polygons || !item.medicalSlide)
        block(group, frame, x, jambTop / 2, z, jambFace, jambTop, bodyDepth + .011, edge.yaw);
      collision.add([rectangle(x, z, jambFace, bodyDepth, edge.yaw)]);
    });

    const leaves = [];
    const paired = item.pair;
    const pivotSides = paired ? side : [item.medicalSlide?.direction ?? -1];
    const clearWidth = width - jambFace - .012;
    for (const s of pivotSides) {
      const share = item.split ?? .5;
      const doorWidth = medicalSize?.leafWidth ?? clearWidth * (paired ? (s < 0 ? share : 1 - share) : 1);
      const pivot = new THREE.Group();
      pivot.position.x = s * (medicalSize ? doorWidth : clearWidth) / 2;
      if (item.type === 'slide') pivot.position.z = item.medicalSlide
        ? item.medicalSlide.face * (depth / 2 + medicalSize.standoff) : depth / 2 + .032;
      node.add(pivot);
      const leafX = -s * doorWidth / 2;
      const leafWidth = medicalSize?.leafWidth ?? doorWidth - .013;
      const leafHeight = medicalSize?.leafHeight ?? high - .024;
      const text = design.lettering && paired ? (s * outward < 0 ? '抢救' : '大厅') : '';
      const leaf = doorLeaf(pivot, design, leafX, leafWidth, leafHeight, text);
      if (medicalSize) leaf.position.y = medicalSize.bottom;
      if (item.medicalSlide) {
        medicalPullHandles(leaf, leafWidth, item.medicalSlide.direction, item.medicalSlide.face);
      }
      const handleX = -s * (doorWidth - (glazed ? .038 : .105));
      if (item.type !== 'auto' && !item.medicalSlide) for (const normal of [-1, 1]) {
        if (glazed || sliding) {
          for (const y of [.90, 1.10]) block(pivot, MAT.steel, handleX, y, normal * .036, .022, .020, .041);
          block(pivot, MAT.steel, handleX, 1, normal * .056, .024, .24, .025);
        } else {
          block(pivot, frame, handleX, 1.002, normal * .026, .041, .092, .012);
          block(pivot, MAT.steel, handleX, 1.016, normal * .039, .022, .022, .031);
          block(pivot, MAT.steel, handleX + s * .045, 1.016, normal * .055, .112, .018, .021);
        }
      }
      leaves.push({ pivot, s, doorWidth, from: pivot.position.x, travel: medicalSize?.travel ?? doorWidth + .02 });
    }

    if (restroom) {
      const title = restroom.name;
      const plate = signs.header(edge, high + .20, outward, Math.min(width - .02, 1.16), .25,
        title, '', { kind: 'room', theme: 'clinical', icons: restroom.icons });
      if (plate) plate.name = `${restroom.id} · ${title}`;
    }
    if (doorSign) {
      // Sliding doors have status screens in their tracks. Mount the room
      // name above the housing, matching the blue headers on the swing doors.
      const plate = signs.header(edge, high + (item.medicalSlide ? .47 : .20), outward,
        Math.min(width - .075, 1.07), .205, doorSign.title, '', { kind: 'room', theme: 'clinical' });
      if (!plate) throw new Error(`手术区门牌无可用净空：${doorSign.title}`);
      plate.name = `${doorSign.title} · 入口门牌`;
      plate.userData.surgicalDoorSign = { at: [edge.x, edge.z], outward, title: doorSign.title };
    }
    for (const { room, outward } of wardSupportHeaders ?? []) {
      const plate = signs.header(edge, high + .20, outward, Math.min(width - .075, 1.07), .205, room.name, '',
        { kind: 'room', theme: 'clinical' });
      if (!plate) throw new Error('病区配套门牌无可用净空：' + room.name);
      plate.name = `${room.name} · 病区配套门牌`;
      plate.userData.wardSupportSign = { at: [edge.x, edge.z], outward, title: room.name };
      assigned.add(room);
    }
    if (!doorSign && !restroom && !lavageDoor?.internal && nearest && item.type !== 'auto' && item.type !== 'entrance' && !design.lettering
      && !['or', 'dsa', 'shielded'].includes(design.kind)
      && (primaryEntrance || wardEntrance || lavageEntrance || suiteEntrance || !assigned.has(nearest))) {
      const name = primaryEntrance ? '抢救室' : nearest.name === 'CT' || nearest.name === 'DR' ? `${nearest.name} 检查室` : roomTitle;
      const size = lavageEntrance ? .92 : suiteEntrance ? Math.min(width + .30, 1.40) : Math.min(width - .075, 1.07);
      const plate = signs.header(edge, high + .20, outward, size, .205, name, '',
        { kind: 'room', theme: nearest.kind === 'resus' ? 'emergency' : 'clinical' });
      if (plate) {
        if (wardEntrance) {
          plate.name = `${name} · 病房入口门牌`;
          plate.userData.wardRoomSign = { room: nearest.ward, at: [edge.x, edge.z], outward };
        }
        if (primaryEntrance) { plate.name = '抢救室 · 通道外门牌'; plate.userData.resuscitationEntrance = true; }
        assigned.add(nearest);
        if (lavageEntrance) {
          plate.name = '洗胃室 · 入口门牌';
          plate.userData.gastricLavageEntrance = { at: [edge.x, edge.z], outward };
        }
        if (suiteEntrance) {
          plate.name = `${name} · 入口门牌`;
          plate.userData.suiteRoomEntrance = { at: [edge.x, edge.z], outward, title: name };
        }
      }
      if (suiteEntrance && !plate) throw new Error('二层配套用房门牌无可用净空：' + name);
      if (wardEntrance && !plate) throw new Error('普通病房门牌无可用净空：' + name);
    }
    if (nearest && ['clinic', 'ecg', 'dental', 'ultrasound', 'ct', 'dr', 'lab'].includes(nearest.kind)
      && !departments.has(nearest) && !item.glazed && item.type !== 'entrance') {
      if (signs.department(edge, outward, nearest.name, item.medicalSlide)) departments.add(nearest);
    }
    if (!doorSign && nearest && ['or', 'dsa', 'shielded'].includes(design.kind)
      && !['ct', 'dr', 'or'].includes(nearest.kind)) {
      signs.roomSide(edge, outward, nearest.name, item.medicalSlide);
    }
    if (warningTitle && !item.medicalSlide) {
      signs.warning(edge, high, outward, warningTitle);
    }
    const clearance = sliding ? .55 : Math.min(1.9, Math.max(...leaves.map(leaf => leaf.doorWidth)) + .23);
    const door = {
      x: edge.x, z: edge.z, type: 'door', targetHeight: 1.29, range: 1.8, open: 0, target: 0, hold: 0,
      controls: [], collision,
      label: doorSign ? `${doorSign.title} · ${item.medicalSlide ? '拉手开门' : '开门'}`
        : restroom ? `${restroom.name} · 开门`
        : item.medicalSlide ? `${nearest.name} · 拉手开门`
        : nearest ? `${roomTitle} · 开门` : glazed ? '打开玻璃门' : '开门',
      activate() { this.hold = 3.5; },
      canReach(pos) {
        for (const t of [.25, .5, .75, .93]) {
          if (!collision.clear(THREE.MathUtils.lerp(pos.x, this.x, t),
            THREE.MathUtils.lerp(pos.z, this.z, t), .035, false)) return false;
        }
        return true;
      },
      update(dt, pos, mode) {
        for (const control of this.controls) control.update(dt, pos);
        const dx = pos ? pos.x - this.x : Infinity;
        const dz = pos ? pos.z - this.z : Infinity;
        const across = pos ? Math.abs(-dx * edge.dz + dz * edge.dx) : Infinity;
        const along = pos ? Math.abs(dx * edge.dx + dz * edge.dz) : Infinity;
        const leavingRoom = along < width / 2 + .33 && across < clearance;
        const approaches = mode === 'auto' && along < width / 2 + .31 && across < (sliding ? 1.95 : 1.50)
          && this.canReach(pos);
        this.hold = approaches ? Math.max(.65, this.hold) : Math.max(0, this.hold - dt);
        this.target = this.hold > 0 || (leavingRoom && this.open > 0) ? 1 : 0;
        if (this.open === this.target) return;
        const diff = this.target - this.open;
        const speed = this.target ? (sliding ? 2.9 : 2.6) : 1.75;
        this.open += Math.sign(diff) * Math.min(Math.abs(diff), dt * speed);
        const t = this.open * this.open * (3 - 2 * this.open);
        for (const { pivot, s, travel, from } of leaves) {
          if (sliding) pivot.position.x = from + s * travel * t;
          else pivot.rotation.y = s * item.swing * 1.49 * t;
        }
      },
    };
    for (const recess of recesses.filter(recess => recess.item === item)) {
      const control = footSwitch(group, recess, door);
      door.controls.push(control);
      controls.push(control);
    }
    if (medicalSize) {
      const { direction, face } = item.medicalSlide;
      const normal = face * (depth / 2 + medicalSize.standoff);
      const halfTravel = direction * medicalSize.travel / 2;
      // Reserve the swept area in the spatial index, then check the actual
      // moving panel. A limited opening must not make the remaining leaf walkable.
      collision.add([rectangle(edge.x + edge.dx * halfTravel - edge.dz * normal,
        edge.z + edge.dz * halfTravel + edge.dx * normal,
        medicalSize.leafWidth + medicalSize.travel, .078, edge.yaw)], (x, z, radius) => {
        const progress = door.open * door.open * (3 - 2 * door.open);
        const along = (x - edge.x) * edge.dx + (z - edge.z) * edge.dz - direction * medicalSize.travel * progress;
        const across = -(x - edge.x) * edge.dz + (z - edge.z) * edge.dx - normal;
        const dx = Math.max(0, Math.abs(along) - medicalSize.leafWidth / 2);
        const dz = Math.max(0, Math.abs(across) - .039);
        return dx * dx + dz * dz <= radius * radius;
      });
    } else collision.add([rectangle(edge.x, edge.z, width, .078, edge.yaw)], () => door.open < .78);
    live.push(door);
  }
  return { live, controls };
}

function walkDecks(group, floor) {
  const decks = [];
  const outdoors = outdoorSurfaces(floor);
  for (const deck of outdoors) {
    if (deck.ground) { decks.push(deck.polygon); continue; }
    const paving = deck.grade || deck.paving;
    const mesh = surface(group, deck.polygon, deck.y, paving ? MAT.paving : MAT.concrete, deck.paving ? 2.3 : 1.5);
    if (deck.grade) {
      const positions = mesh.geometry.getAttribute('position');
      for (let i = 0; i < positions.count; i++)
        positions.setY(i, surfaceHeight(deck, positions.getX(i), positions.getZ(i)));
      mesh.geometry.computeVertexNormals();
    }
    const bottom = paving
      ? Math.min(-.31, ...deck.polygon.flat().map(([x, z]) => surfaceHeight(deck, x, z) - .12)) : -.91;
    for (const { a, b, neighbour } of outdoorEdges(deck, outdoors)) {
      const ha = surfaceHeight(deck, ...a), hb = surfaceHeight(deck, ...b);
      const la = neighbour ? Math.max(bottom, surfaceHeight(neighbour, ...a)) : bottom;
      const lb = neighbour ? Math.max(bottom, surfaceHeight(neighbour, ...b)) : bottom;
      if (ha - la <= 1e-6 && hb - lb <= 1e-6) continue;
      verticalFace(group, paving ? finish.cladding : MAT.concrete, a, b, la, lb, ha, hb);
    }
    decks.push(deck.polygon);
  }
  for (const access of floor.exteriorAccess ?? []) for (const step of access.steps) {
    const ring = step.polygon[0], xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
    surface(group, [rectangle((Math.min(...xs) + Math.max(...xs)) / 2,
      Math.min(...zs) + .035, Math.max(...xs) - Math.min(...xs) - .08, .025)], step.y + .002, finish.frame);
  }
  return decks;
}

function addCourtyardObstacles(floor, collision) {
  if (floor.id !== 1) return;
  for (const [x, z, w, d] of COURT_PLANTERS) collision.add([rectangle(x, z, w, d)]);
  for (const z of COURT_BENCHES) collision.add([rectangle(11.1, z, .45, 1.31)]);
}

export function* buildFloorPhases(floor, { streaming = false } = {}) {
  const group = new THREE.Group();
  group.name = `${floor.id}F floor model`;
  const still = new THREE.Group();
  const moving = new THREE.Group();
  const overhead = new THREE.Group();
  group.add(still, moving, overhead);
  const decks = walkDecks(still, floor);
  const collision = new CollisionMap([...floor.slab, ...decks]);
  addCourtyardObstacles(floor, collision);
  yield group;
  for (const canopy of floor.exteriorCanopies ?? []) for (const column of canopy.columns) collision.add(column);
  for (const poly of floor.structureSlab ?? floor.slab) {
    surface(still, poly, 0, MAT.terrazzo, 2.65);
    sides(still, poly, -.29, 0, finish.cladding);
    surface(still, poly, -.29, finish.cladding, 2, true);
  }
  for (const poly of floor.terraceRoofs ?? []) {
    surface(overhead, poly, STOREY, MAT.concrete, 2);
    sides(overhead, poly, STOREY - .29, STOREY, finish.cladding);
    surface(overhead, poly, STOREY - .29, finish.cladding, 2, true);
  }
  for (const ring of publicHalls[floor.id]) surface(still, [ring], .004, MAT.stone, 2.38);
  const finishes = new Set();
  for (const room of floor.districts) {
    if (!room.poly || finishes.has(room.poly)) continue;
    const material = (room.wardBathroomAnte && !room.anteHasWashbasin) || ['ward', 'duty', 'office'].includes(room.kind) ? finish.warmVinyl
      : ['ct', 'dr', 'ecg', 'control', 'dsa'].includes(room.kind) ? finish.blueVinyl
      : ['or', 'resus', 'lab', 'sampling'].includes(room.kind) ? finish.greenVinyl
      : ['wc', 'wash', 'scrub'].includes(room.kind) ? MAT.tileFloor : null;
    if (!material) continue;
    surface(still, room.poly, .003, material, 2.3);
    finishes.add(room.poly);
  }
  const { lights, taskPanels } = yield* buildFloorCeilings(overhead, floor, streaming);
  yield group;
  const recesses = [...footSwitchRecesses(floor), ...clinicalRecesses(floor), ...lobbyWindowRecesses(floor)];
  yield* walls(still, floor, collision, recesses, streaming);
  buildColonnade(still, floor, collision);
  yield group;
  yield* glazing(still, floor, collision, streaming);
  buildClinicalShell(still, floor, collision);
  const signs = wayfinding(still, floor, decks);
  const { live: liveDoors, controls: doorControls } = yield* doors(still, moving, floor, collision, signs, recesses, streaming);
  yield group;
  const tasks = [];
  const exhibits = yield* furnish(still, floor, collision, signs, { taskPanels,
    defer: streaming ? (name, bounds, build) => tasks.push({ name, bounds, build, order: tasks.length }) : null });
  if (streaming) yield group;
  yield* floorWayfinding(still, floor, collision, streaming);
  yield group;
  yield* batchPhases(still, streaming);
  yield* batchPhases(overhead, streaming);
  group.position.y = floor.y;
  return { group, overhead, collision, doors: liveDoors, doorControls, lights, exhibits, floor, tasks, decks,
    ...(streaming ? { detailGroups: new Set() } : {}) };
}

export function buildFloor(floor, options) {
  const phases = buildFloorPhases(floor, options);
  let step;
  do { step = phases.next(); } while (!step.done);
  return step.value;
}

// Distant floors retain their measured exterior, window openings and slab,
// plus enclosures visible across stair shafts and the double-height lobby,
// not hundreds of interior doors, signs or equipment. The detailed original
// model replaces this envelope when walking, riding or jumping to the floor.
export function buildFloorEnvelope(floor) {
  const group = new THREE.Group(), envelope = new THREE.Group();
  group.name = `${floor.id}F floor model`; envelope.name = `${floor.id}F 远景建筑外壳`;
  group.position.y = floor.y; group.add(envelope);
  // Exterior paving and steps remain visible through windows on other floors.
  walkDecks(envelope, floor);
  const facade = floor.facade ?? [floor.slab[0][0], floor.court];
  const recesses = lobbyWindowRecesses(floor);
  for (const poly of floor.structureSlab ?? floor.slab) {
    surface(envelope, poly, 0, MAT.terrazzo, 2.65);
    sides(envelope, poly, -.29, 0, finish.cladding);
    surface(envelope, poly, -.29, finish.cladding, 2, true);
  }
  for (const [key, polygons] of [['walls', floor.walls], ['columns', floor.columns.filter((p, i) => !floor.canopyColumnIndices?.includes(i)
    && !floor.openColonnade?.columnIndices.includes(i))]]) for (const poly of polygons) {
    if (key === 'columns' && buildLobbyColumnSleeve(envelope, floor, poly)) continue;
    const faces = enclosureFaces(poly, facade, floor).flatMap(face => key === 'walls' ? lobbyWallFaces(floor, face) : [face])
      .filter(face => face.outside || face.stair || face.lobby);
    const top = faces.some(face => face.stair || face.lobby) ? STOREY : skinTop;
    // Use the same reveal cutouts as the active floor. The distant shell must
    // never put a solid backing into a window as its room is unloaded.
    if (recesses.length) wallFinish(envelope, faces, top, recesses);
    else drawSides(envelope, faces, 0, top, MAT.wall, skinTop);
  }
  const collision = new CollisionMap([...floor.slab, ...outdoorSurfaces(floor).map(deck => deck.polygon)]);
  addCourtyardObstacles(floor, collision);
  for (const poly of floor.terraceRoofs ?? []) {
    surface(envelope, poly, STOREY, MAT.concrete, 2);
    sides(envelope, poly, STOREY - .29, STOREY, finish.cladding);
    surface(envelope, poly, STOREY - .29, finish.cladding, 2, true);
  }
  buildColonnade(envelope, floor, collision);
  lobbySpandrel(envelope, floor);
  glazing(envelope, { ...floor, windows: floor.windows.filter(window => window.outside || window.lobbyWindow), glazingJoints: [] }, new CollisionMap(floor.slab)).next();
  for (const item of floor.doors) {
    const edge = span(item.a, item.b);
    const lobby = bordersLobby(floor, [rectangle(edge.x, edge.z, edge.length, item.depth || .18, edge.yaw)]);
    if (!lobby && boundaryDistanceSq(facade, edge.x, edge.z) > .3 ** 2) continue;
    const high = item.height ?? 2.3;
    cladOpening(envelope, MAT.wall, openingFootprint(edge, item.depth || .18, facade), high, lobby ? STOREY : skinTop, facade);
    block(envelope, item.glazed || ['auto', 'entrance'].includes(item.type) ? finish.glass : finish.fireDoorLeaf,
      edge.x, high / 2, edge.z, edge.length, high, .04, edge.yaw);
  }
  batch(envelope);
  return { floor, group, envelope, collision, doors: [], doorControls: [], lights: [], exhibits: [], tasks: [],
    detailGroups: new Set(), taskStates: new Map(), overhead: envelope };
}

// Walking walls are mostly vertical skins. In the orthographic view their
// CAD footprints give rooms a readable cut edge without changing the model.
const overviewWall = new THREE.MeshBasicMaterial({ color: 0x657e74, toneMapped: false });
const overviewColumn = new THREE.MeshBasicMaterial({ color: 0x415e53, toneMapped: false });
const overviewGlass = new THREE.MeshBasicMaterial({ color: 0x79aba2, toneMapped: false });
export function buildOverviewWalls(floor) {
  const group = new THREE.Group();
  group.name = `${floor.id}F 俯视墙柱轮廓`;
  const y = STOREY + .02;
  for (const poly of [...floor.walls, ...floor.partitions]) surface(group, poly, y, overviewWall);
  for (const poly of floor.columns) surface(group, poly, y + .002, overviewColumn);
  for (const poly of floor.glassPartitions) surface(group, poly, y, overviewGlass);
  for (const window of floor.windows) {
    const edge = span(window.a, window.b);
    surface(group, [rectangle(edge.x, edge.z, edge.length, window.depth, edge.yaw)], y + .001, overviewGlass);
  }
  batch(group);
  group.position.y = floor.y;
  return group;
}
