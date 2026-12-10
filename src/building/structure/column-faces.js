import { inPolygon, polygonEdges, span } from '../../scene/spatial/polygons.js';
import { clinicalWallFace } from '../clinical/shell.js';
import { enclosureEdge } from './wall-faces.js';

const GUARD_LEG = .048;

function clearLeg(edge, face, corner, direction, width, continuesWall, wallPlanes) {
  if (face.outside || face.stair || face.overAtrium || face.clinical) return false;
  const end = [corner[0] + direction * edge.dx * width, corner[1] + direction * edge.dz * width];
  if (direction < 0 ? continuesWall(end, corner) : continuesWall(corner, end)) return false;
  const x = (corner[0] + end[0]) / 2 - edge.dz * .01;
  const z = (corner[1] + end[1]) / 2 + edge.dx * .01;
  return !wallPlanes.some(poly => inPolygon(poly, x, z));
}

function splitGuard(face) {
  if (!face.startGuard && !face.endGuard) return [face];
  const { dx, dz, length } = span(face.a, face.b);
  const at = distance => [face.a[0] + dx * distance, face.a[1] + dz * distance];
  const start = face.startGuard ? at(face.startGuard) : face.a;
  const end = face.endGuard ? at(length - face.endGuard) : face.b;
  const parts = [{ ...face, a: start, b: end }];
  if (face.startGuard) parts.push({ ...face, b: start, columnGuard: true });
  if (face.endGuard) parts.push({ ...face, a: end, columnGuard: true });
  return parts;
}

export function columnFaces(poly, floor, facade, continuesWall, wallPlanes) {
  const edges = polygonEdges(poly).map(([a, b]) => ({ a, b, ...span(a, b),
    parts: enclosureEdge(a, b, facade, floor).map(face => ({
      ...face, clinical: clinicalWallFace(floor, face.a, face.b),
    })) }));
  for (const [i, edge] of edges.entries()) {
    const prev = edges[(i + edges.length - 1) % edges.length];
    // A guard is one L at a convex, exposed corner. Assign both legs together
    // so a wall join or a finish boundary cannot leave a lone metal stripe.
    if (prev.b !== edge.a || prev.dx * edge.dz - prev.dz * edge.dx > -.08) continue;
    const end = prev.parts.at(-1), start = edge.parts[0];
    if (!end || !start) continue;
    const width = Math.min(GUARD_LEG, span(end.a, end.b).length / 3, span(start.a, start.b).length / 3);
    if (width < .008 || !clearLeg(prev, end, edge.a, -1, width, continuesWall, wallPlanes)
      || !clearLeg(edge, start, edge.a, 1, width, continuesWall, wallPlanes)) continue;
    end.endGuard = width;
    start.startGuard = width;
  }
  return edges.flatMap(edge => edge.parts.flatMap(splitGuard));
}
