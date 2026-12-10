import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { facadeSegments, polygonEdges, span } from '../../scene/spatial/polygons.js';
import { stairFaces } from '../vertical/stair-enclosure.js';
import { clinicalFinish } from '../clinical/shell.js';
import { lobbyFaces } from './lobby-enclosure.js';
import { skinTop } from './level-height.js';

export function drawSides(group, faces, low, high, material, exteriorTop = Infinity) {
  const bins = new Map();
  for (const { a: [a, b], b: [c, d], outside, stair, stairLanding, clinical } of faces) {
    const len = Math.hypot(c - a, d - b);
    if (len < 1e-6) continue;
    // A shaft/lobby needs full-height inner walls, while its exterior skin
    // meets the slab soffit. Extending both faces to the next floor duplicates
    // the slab fascia and makes the two finishes fight for the same depth.
    const top = outside ? Math.min(high, exteriorTop) : high;
    if (top <= low) continue;
    // Keep skirting on the supported main landing. Open flights and shaft
    // walls stay painted so horizontal trim never floats across the void.
    const stairMaterial = stairLanding && material === finish.skirting ? material : MAT.wall;
    const mat = clinical ? clinicalFinish : stair ? stairMaterial : outside ? finish.facadeStone : material;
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

export function enclosureEdge(a, b, facade, floor) {
  return stairFaces(a, b)
    .flatMap(face => face.stair ? [{ ...face, outside: false }] : facadeSegments(face.a, face.b, facade))
    .flatMap(face => lobbyFaces(floor, face.a, face.b).map(part => ({ ...face, ...part })));
}

export function enclosureFaces(polygon, facade, floor) {
  return polygonEdges(polygon).flatMap(([a, b]) => enclosureEdge(a, b, facade, floor));
}

export function sides(group, polygon, low, high, material, facade = null, exteriorTop = Infinity) {
  const faces = facade ? enclosureFaces(polygon, facade) : polygonEdges(polygon).flatMap(([a, b]) => stairFaces(a, b));
  drawSides(group, faces, low, high, material, exteriorTop);
}

export function wallFinish(group, faces, top, recesses = []) {
  for (const [low, high, material] of [[0, .105, finish.skirting], [.105, .96, finish.panel], [.96, top, MAT.wall]]) {
    const bands = new Map();
    for (const face of faces) {
      if (face.clinical && low !== 0) continue;
      const edge = span(face.a, face.b);
      let pieces = [{ start: 0, end: edge.length, low, high: face.clinical ? top : high }];
      for (const recess of recesses) {
        const dx = recess.x - face.a[0], dz = recess.z - face.a[1];
        if (Math.abs(-dx * edge.dz + dz * edge.dx) > .006) continue;
        if (recess.faceYaw != null && Math.cos(edge.yaw - recess.faceYaw) < .99999) continue;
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
