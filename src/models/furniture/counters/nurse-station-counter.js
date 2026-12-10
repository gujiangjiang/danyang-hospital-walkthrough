import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { block, prism } from '../../../render/geometry/mesh-primitives.js';
import { finish } from '../../../render/materials/finishes.js';
import { counterCorner } from './rounded-outline.js';
import { rounded } from '../../../render/geometry/component-primitives.js';
import { SKIRTING_HEIGHT } from '../../../data/finish-dimensions.js';

export const NURSE_STATION_WORKTOP = .76;
const HIGH_TOP = .99;
const TOP_THICKNESS = .045;
const UNDERSIDE = NURSE_STATION_WORKTOP - TOP_THICKNESS;
const FRONT = -.016;
const FRONT_RADIUS = .095;
const WORKTOP_RADIUS = .08;
const WORKTOP_CURVE_SEGMENTS = 6;
const FACE_DEPTH = .038;
const TRIM_HEIGHT = .016;
const TRIM_DEPTH = .007;
const PLINTH_INSET = .009;
const PLINTH = SKIRTING_HEIGHT;
const SHELF_DEPTH = .30;
const RETURN_WIDTH = SHELF_DEPTH + FRONT;

function worktop(group, outline) {
  const points = outline.map(([x, z]) => new THREE.Vector2(x, -z));
  const shape = new THREE.Shape();
  for (const [i, corner] of points.entries()) {
    const before = points.at(i - 1).clone().sub(corner);
    const after = points[(i + 1) % points.length].clone().sub(corner);
    before.setLength(Math.min(WORKTOP_RADIUS, before.length() / 2)).add(corner);
    after.setLength(Math.min(WORKTOP_RADIUS, after.length() / 2)).add(corner);
    if (i === 0) shape.moveTo(before.x, before.y);
    else shape.lineTo(before.x, before.y);
    shape.quadraticCurveTo(corner.x, corner.y, after.x, after.y);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: TOP_THICKNESS, bevelEnabled: false,
    curveSegments: WORKTOP_CURVE_SEGMENTS });
  const slab = new THREE.Mesh(geometry, MAT.corian);
  slab.position.y = UNDERSIDE;
  slab.rotation.x = -Math.PI / 2;
  group.add(slab);
}

function profilePanel(group, material, profile, z, depth) {
  const shape = new THREE.Shape(profile.map(([x, y]) => new THREE.Vector2(x, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  const panel = new THREE.Mesh(geometry, material);
  panel.position.z = z;
  group.add(panel);
  return panel;
}

function frontCorner(x, side, radius = FRONT_RADIUS) {
  return counterCorner(x, FRONT - FRONT_RADIUS, side, radius);
}

function cornerBand(group, material, x, side, radius, depth, low, high) {
  const outer = frontCorner(x, side, radius);
  const inner = frontCorner(x, side, radius - depth).reverse();
  prism(group, [[...outer, ...inner]], low, high, material);
}

function publicCounterFace(group, length, highEnd, lowStart, returnEnd) {
  const left = FRONT_RADIUS, right = length - FRONT_RADIUS;
  const { lerp, smoothstep, clamp } = THREE.MathUtils;
  const heightAt = x => lerp(HIGH_TOP, NURSE_STATION_WORKTOP, smoothstep(x, highEnd, lowStart));
  const bend = Array.from({ length: 25 }, (_, i) => {
    const x = lerp(highEnd, lowStart, i / 24);
    return [x, heightAt(x)];
  });
  const profile = [[left, HIGH_TOP], ...bend, [right, NURSE_STATION_WORKTOP]];
  const underside = profile.map(([x, y]) => [x, y - TOP_THICKNESS]);
  const trim = underside.map(([x, y]) => [x, y - TRIM_HEIGHT]);
  profilePanel(group, finish.panel, [[left, PLINTH], ...underside, [right, PLINTH]], FRONT - FACE_DEPTH, FACE_DEPTH);
  profilePanel(group, finish.teal, [...underside, ...trim.reverse()], FRONT + .001 - TRIM_DEPTH, TRIM_DEPTH);
  block(group, MAT.wardrobePlinth, length / 2, PLINTH / 2, FRONT - PLINTH_INSET - FACE_DEPTH / 2,
    right - left, PLINTH, FACE_DEPTH);
  const panels = Math.round((right - left) / 1.24);
  const jointBottom = PLINTH + .012;
  for (let i = 1; i < panels; i++) {
    const x = left + (right - left) * i / panels;
    const top = heightAt(x) - TOP_THICKNESS - .020;
    block(group, MAT.wardrobeUpper, x, (jointBottom + top) / 2, FRONT, .004, top - jointBottom, .002);
  }

  // Ease both ends of the bend into the flat tops. Give the curved cap the
  // corresponding surface normals so it still looks smooth at a shallow angle.
  const capProfile = [...bend, ...underside.slice(1, -1).reverse()];
  const capPanel = profilePanel(group, MAT.corian, capProfile, -SHELF_DEPTH, SHELF_DEPTH + FRONT);
  const { position, normal } = capPanel.geometry.attributes;
  const span = lowStart - highEnd;
  for (let i = 0; i < normal.count; i++) {
    if (Math.abs(normal.getY(i)) < .5) continue;
    const t = clamp((position.getX(i) - highEnd) / span, 0, 1);
    const slope = (NURSE_STATION_WORKTOP - HIGH_TOP) * 6 * t * (1 - t) / span;
    const y = Math.sign(normal.getY(i)) / Math.hypot(1, slope);
    normal.setXYZ(i, -slope * y, y, 0);
  }
  // The level part is one L-shaped slab. Its inner corner curves around the
  // working area and its outer edge follows the cabinet face to the return end.
  const innerRadius = .075;
  const inner = counterCorner(RETURN_WIDTH + innerRadius, -SHELF_DEPTH - innerRadius, -1, innerRadius).reverse();
  const cap = [[highEnd, FRONT], ...frontCorner(left, -1), [0, -returnEnd], [RETURN_WIDTH, -returnEnd],
    ...inner, [highEnd, -SHELF_DEPTH]];
  prism(group, [cap], HIGH_TOP - TOP_THICKNESS, HIGH_TOP, MAT.corian);
}

function wallEndCap(group, x, side, depth, wallDepth) {
  // Follow the exact rounded worktop edge; fill only the bit above the narrow
  // outer panel so the trim meets the wall without overlapping the worktop.
  const inside = x - side * FACE_DEPTH;
  const curve = new THREE.QuadraticBezierCurve(new THREE.Vector2(x, -depth + WORKTOP_RADIUS),
    new THREE.Vector2(x, -depth), new THREE.Vector2(x - side * WORKTOP_RADIUS, -depth));
  const points = curve.getPoints(WORKTOP_CURVE_SEGMENTS);
  const line = [];
  for (const [i, point] of points.entries()) {
    if ((x - point.x) * side > FACE_DEPTH) {
      const previous = points[i - 1];
      const fraction = (inside - previous.x) / (point.x - previous.x);
      line.push([inside, THREE.MathUtils.lerp(previous.y, point.y, fraction)]);
      break;
    }
    line.push([point.x, point.y]);
  }
  prism(group, [[...line, [inside, -wallDepth], [x, -wallDepth]]], UNDERSIDE, NURSE_STATION_WORKTOP, MAT.corian);
}

function wrapCounterEnds(group, ends) {
  const cornerDepth = FRONT_RADIUS - FRONT;
  for (const { x, side, depth, height, end } of ends) {
    const cornerX = x - side * FRONT_RADIUS;
    const soffit = height - TOP_THICKNESS;
    const sideX = x - side * FACE_DEPTH / 2;
    const trimX = x + side * (.001 - TRIM_DEPTH / 2);
    cornerBand(group, MAT.wardrobePlinth, cornerX, side, FRONT_RADIUS - PLINTH_INSET, FACE_DEPTH, 0, PLINTH);
    cornerBand(group, finish.panel, cornerX, side, FRONT_RADIUS, FACE_DEPTH, PLINTH, soffit);
    cornerBand(group, finish.teal, cornerX, side, FRONT_RADIUS + .001, TRIM_DEPTH, soffit - TRIM_HEIGHT, soffit);
    const z = -(end + cornerDepth) / 2, span = end - cornerDepth;
    block(group, MAT.wardrobePlinth, sideX - side * PLINTH_INSET, PLINTH / 2, z, FACE_DEPTH, PLINTH, span);
    block(group, finish.panel, sideX, (PLINTH + soffit) / 2, z, FACE_DEPTH, soffit - PLINTH, span);
    block(group, finish.teal, trimX, soffit - TRIM_HEIGHT / 2, z, TRIM_DEPTH, TRIM_HEIGHT, span);
    if (height === NURSE_STATION_WORKTOP && end > depth - WORKTOP_RADIUS) wallEndCap(group, x, side, depth, end);
  }
}

function staffStorage(group, highEnd, returnEnd, againstWall) {
  const clearance = HIGH_TOP - TOP_THICKNESS - NURSE_STATION_WORKTOP;
  const shelfZ = (FRONT - FACE_DEPTH - SHELF_DEPTH) / 2;
  const depth = SHELF_DEPTH + FRONT - FACE_DEPTH;
  const y = NURSE_STATION_WORKTOP + clearance / 2;
  block(group, finish.cladding, highEnd * .52, y, shelfZ, .022, clearance, depth);
  if (!againstWall) block(group, finish.cladding, (FACE_DEPTH + RETURN_WIDTH) / 2, y, -returnEnd + .011,
    RETURN_WIDTH - FACE_DEPTH, clearance, .022);

  // A few short stacks make the usable depth of the open shelf visible.
  for (const [portion, colour] of [[.30, MAT.wardrobeUpper], [.74, finish.greige]]) {
    const x = highEnd * portion;
    block(group, colour, x, NURSE_STATION_WORKTOP + .008, -.190, .31, .016, .200);
    block(group, MAT.bedSheet, x, NURSE_STATION_WORKTOP + .024, -.185, .275, .016, .171);
  }
}

function drawerPedestal(group, x) {
  const z = -.47, plinth = SKIRTING_HEIGHT;
  block(group, finish.greige, x, (UNDERSIDE + plinth) / 2, z, .43, UNDERSIDE - plinth, .45);
  block(group, finish.skirting, x, plinth / 2, z + .025, .37, plinth, .36);
  for (const y of [.17, .365, .56]) {
    const low = Math.max(y - .092, plinth + .008), high = y + .092;
    rounded(group, finish.quartz, x, (low + high) / 2, z - .229, .408, high - low, .024, .009);
    block(group, MAT.aluminium, x, y + .050, z - .245, .115, .015, .016);
  }
}

export function flatNurseStationCounter(width, depth) {
  const group = new THREE.Group();
  const x = width / 2, z = depth / 2;
  worktop(group, [[-x, -z], [x, -z], [x, z], [-x, z]]);
  for (const side of [-1, 1]) {
    rounded(group, finish.panel, side * (x - .065), UNDERSIDE / 2, .01,
      .045, UNDERSIDE, depth - .08, .012);
  }
  const panelZ = -z + .05;
  block(group, finish.panel, 0, (UNDERSIDE + .12) / 2, panelZ, width - .13, UNDERSIDE - .12, .035);
  block(group, finish.teal, 0, UNDERSIDE - .025, panelZ, width - .13, .05, .039);
  return group;
}

export function nurseStationCounter({ runs, wallEnd, highEnd, drawers }) {
  const outline = [];
  let length = 0;
  for (const [width, depth] of runs) {
    outline.push([length, -depth], [length + width, -depth]);
    length += width;
  }

  const group = new THREE.Group();
  const lowStart = highEnd + .48, shelfBack = FRONT - FACE_DEPTH + .002;
  const ends = [[0, -1, runs[0][1], HIGH_TOP], [length, 1, runs.at(-1)[1], NURSE_STATION_WORKTOP]].map(([x, side, depth, height]) => ({
    x, side, depth, height, end: side === wallEnd?.side ? wallEnd.depth : depth - WORKTOP_RADIUS,
  }));
  // Turn the lower top in behind the high return's fascia, leaving a shelf
  // floor while keeping the low slab out of the finished outer face.
  const inside = FACE_DEPTH - .002;
  outline[0][0] = inside;
  worktop(group, [[inside, shelfBack], [lowStart - .12, shelfBack], [lowStart, FRONT],
    ...frontCorner(length - FRONT_RADIUS, 1), ...outline.reverse()]);
  publicCounterFace(group, length, highEnd, lowStart, ends[0].end);
  wrapCounterEnds(group, ends);
  staffStorage(group, highEnd, ends[0].end, wallEnd?.side === -1);

  // The face reaches the floor on the public side; the knee bays remain open inside.
  for (const [at, depth] of [[.055, runs[0][1]], [length - .055, runs.at(-1)[1]]]) {
    rounded(group, finish.panel, at, UNDERSIDE / 2, -(depth + .058) / 2, .042, UNDERSIDE, depth - .132, .012);
  }
  for (const at of drawers) drawerPedestal(group, at);
  return group;
}
