import * as THREE from 'three';
import { finish } from '../../render/materials/finishes.js';
import { block, onSpan, pane, prism } from '../../render/geometry/mesh-primitives.js';
import { span } from '../../scene/spatial/polygons.js';
import { clinicalOpening } from '../clinical/layout.js';
import { lobbyWindowReveal } from '../structure/lobby-enclosure.js';

// The masonry envelope comes from the CAD opening and its finished jambs.
// Fire ratings and the source retrofit-frame strokes never enlarge that wall.
export function windowProfile(floor, window) {
  const edge = span(window.a, window.b), feature = window.type === 'glass';
  const courtyard = edge.x > 8 && edge.x < 16.8 && edge.z > 16 && edge.z < 30.1;
  let low = feature ? .09 : .86, high = feature ? floor.ceiling - .19 : 2.52;
  if (courtyard) low = feature ? .9 : .70;
  if (window.type === 'vision') {
    low = edge.z < 6 && floor.id === 1 ? 1.05 : .92;
    high = 2.31;
  }
  if (window.type === 'sampling') { low = .80; high = 2.36; }
  low = window.low ?? low; high = window.curtainOpening ? floor.ceiling : window.high ?? high;
  const clinical = clinicalOpening(floor, window);
  const reveal = lobbyWindowReveal(window);
  const near = Math.min(-window.depth / 2, clinical?.near ?? Infinity, reveal?.near ?? Infinity);
  const far = Math.max(window.depth / 2, clinical?.far ?? -Infinity, reveal?.far ?? -Infinity);
  const body = { ...edge, x: edge.x - edge.dz * (near + far) / 2,
    z: edge.z + edge.dx * (near + far) / 2 };
  return { edge, body, low, high, depth: far - near, clinical, feature, courtyard,
    frameDepth: Math.min(window.depth, .10, Math.max(.028, window.frameDepth ?? window.depth * .67)),
    glassThickness: window.innerFireWindow ? .024 : .012,
    singlePane: window.type === 'vision'
      && window.evidence?.some(note => /^(CT|DR|DSA) 防护观察窗$/.test(note)) };
}

function frameCrossSection(edge, along, depth) {
  return [-1, 1].map(side => [edge.x + edge.dx * along - edge.dz * side * depth / 2,
    edge.z + edge.dz * along + edge.dx * side * depth / 2]);
}

function frameSegment(group, start, end, low, high) {
  prism(group, [[start[0], end[0], end[1], start[1]]], low, high, finish.frame);
}

// One optical surface avoids double blending and widely separated reflections.
// The compact profile and glazing seals show the composite unit's edge depth.
export function windowFrame(parent, edge, low, high, frameDepth, material, options = {}) {
  const group = new THREE.Group(); parent.add(group);
  const count = options.count ?? Math.max(1, Math.ceil(edge.length / 1.30));
  const thickness = options.glassThickness ?? .012;
  group.userData.glazingAssembly = { ...options, a: options.a, b: options.b,
    low, high, frameDepth, glassThickness: thickness, divisions: count };
  const bottom = low + .046, top = high - .045, clearHeight = top - bottom;
  const cap = { ...edge, length: edge.length + .043 };
  const section = along => frameCrossSection(edge, along, frameDepth);
  // Fit the rails and the end post to the common stop, without extending
  // through the adjoining door trim. Mitred window corners use the same cut.
  const { miter, sharedJamb } = options;
  const start = miter?.start ?? (sharedJamb === 'a' ? section(-edge.length / 2) : null);
  const end = miter?.end ?? (sharedJamb === 'b' ? section(edge.length / 2) : null);
  if (start || end) {
    const capStart = start ?? section(-cap.length / 2), capEnd = end ?? section(cap.length / 2);
    frameSegment(group, capStart, capEnd, low, bottom);
    frameSegment(group, capStart, capEnd, top, high);
  } else {
    onSpan(group, finish.frame, cap, low, bottom, frameDepth);
    onSpan(group, finish.frame, cap, top, high, frameDepth);
  }
  const bay = edge.length / count;
  for (let i = 0; i < count; i++) {
    const shift = (i + .5) * bay - edge.length / 2;
    const strip = { ...edge, x: edge.x + edge.dx * shift, z: edge.z + edge.dz * shift, length: bay - .043 };
    // Fit a gasket between posts rather than laying it across their ends.
    for (const y of [bottom + .003, top - .003])
      onSpan(group, finish.glazingSeal, strip, y - .003, y + .003, thickness + .004);
  }
  // A mitre may already extend more than half a post past the centreline.
  // Shift its actual cut inwards; a square inner edge can cross the cut and
  // turn the post into a self-intersecting polygon at a right-angle corner.
  const postInset = (joint, delta) => joint.map(([x, z]) => [x + edge.dx * delta, z + edge.dz * delta]);
  for (let i = 0; i <= count; i++) {
    const shift = (i / count - .5) * edge.length;
    if (i === 0 && start) {
      frameSegment(group, start, miter?.start ? postInset(start, .043) : section(shift + .0215), bottom, top);
    } else if (i === count && end) {
      frameSegment(group, miter?.end ? postInset(end, -.043) : section(shift - .0215), end, bottom, top);
    } else {
      block(group, finish.frame, edge.x + edge.dx * shift, (bottom + top) / 2,
        edge.z + edge.dz * shift, .043, clearHeight, frameDepth, edge.yaw);
    }
    for (const side of i === 0 ? [1] : i === count ? [-1] : [-1, 1]) {
      const along = shift + side * .023;
      block(group, finish.glazingSeal, edge.x + edge.dx * along, (bottom + top) / 2,
        edge.z + edge.dz * along, .004, clearHeight - .012, thickness + .004, edge.yaw);
    }
  }
  const glass = pane(group, material, edge.x, (low + high) / 2, edge.z,
    edge.length - .04, high - low - .08, edge.yaw);
  glass.name = options.name ?? '窗玻璃 · 一体总成';
  glass.userData.keepSeparate = true;
  glass.userData.architecturalGlass = { kind: options.kind ?? 'window', index: options.index,
    glassThickness: thickness, fireRating: options.fireRating };
  return glass;
}
