import * as THREE from 'three';
import { inPolygon, span, surface } from './geometry.js';

export const clinicalFinish = new THREE.MeshStandardMaterial({ color: 0xe8f0ed, roughness: .37, metalness: .015 });
const boundaries = new WeakMap();

function boundary(room) {
  if (boundaries.has(room)) return boundaries.get(room);
  const ring = room.inner[0];
  const normals = ring.map((point, i) => {
    const a = ring[(i + ring.length - 1) % ring.length], b = ring[(i + 1) % ring.length];
    const first = span(a, point), second = span(point, b);
    const x = -first.dz - second.dz, z = first.dx + second.dx, length = Math.hypot(x, z);
    return [x / length, z / length];
  });
  const samples = new Map();
  const normalAt = point => {
    const key = point.map(n => n.toFixed(6)).join(',');
    if (samples.has(key)) return samples.get(key);
    let closest = Infinity, normal;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], dx = b[0] - a[0], dz = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dz) / (dx * dx + dz * dz)));
      const d = (a[0] + dx * t - point[0]) ** 2 + (a[1] + dz * t - point[1]) ** 2;
      if (d >= closest) continue;
      closest = d;
      const p = normals[i], q = normals[(i + 1) % ring.length];
      const x = p[0] * (1 - t) + q[0] * t, z = p[1] * (1 - t) + q[1] * t, length = Math.hypot(x, z);
      normal = [x / length, z / length];
    }
    const value = { distance: Math.sqrt(closest), normal }; samples.set(key, value); return value;
  };
  const value = { ring, normalAt }; boundaries.set(room, value); return value;
}

export function clinicalWallFace(floor, a, b) {
  if (!floor.clinicalRooms) return null;
  const edge = span(a, b), point = [edge.x, edge.z];
  for (const room of floor.clinicalRooms) {
    const [x, z, X, Z] = room.bounds;
    if (edge.x < x - .01 || edge.x > X + .01 || edge.z < z - .01 || edge.z > Z + .01) continue;
    const { normalAt } = boundary(room), sample = normalAt(point);
    if (sample.distance > .006 || !inPolygon(room.inner, edge.x - edge.dz * .018, edge.z + edge.dx * .018)) continue;
    return { room: room.id, a: normalAt(a).normal, b: normalAt(b).normal };
  }
  return null;
}

function basePieces(room, a, b) {
  const cuts = [0, 1], dx = b[0] - a[0], dz = b[1] - a[1];
  const portals = room.openings.filter(opening => opening.kind === 'door');
  for (const opening of portals) {
    const edge = span(opening.a, opening.b);
    const vertical = Math.abs(opening.a[0] - opening.b[0]) < .002, axis = vertical ? 1 : 0;
    const delta = axis ? dz : dx;
    if (Math.abs(delta) < .000001) continue;
    const endpoints = [opening.a.map((v, i) => v - (i ? edge.dz : edge.dx) * .019),
      opening.b.map((v, i) => v + (i ? edge.dz : edge.dx) * .019)];
    for (const endpoint of endpoints) {
      const t = (endpoint[axis] - a[axis]) / delta;
      if (t > 0 && t < 1) cuts.push(t);
    }
  }
  cuts.sort((a, b) => a - b);
  return cuts.slice(0, -1).flatMap((t, i) => {
    const end = cuts[i + 1], middle = (t + end) / 2;
    const x = a[0] + dx * middle, z = a[1] + dz * middle;
    if (portals.some(opening => {
      const edge = span(opening.a, opening.b), px = x - edge.x, pz = z - edge.z;
      return Math.abs(px * edge.dx + pz * edge.dz) < edge.length / 2 + .019
        && Math.abs(-px * edge.dz + pz * edge.dx) < .66;
    })) return [];
    return [[[a[0] + dx * t, a[1] + dz * t], [a[0] + dx * end, a[1] + dz * end]]];
  });
}

export function buildClinicalShell(group, floor, collision) {
  for (const room of floor.clinicalRooms ?? []) {
    const shell = new THREE.Group(); shell.name = room.name + ' · 原图圆弧洁净围护';
    shell.userData.clinicalShell = room.id; group.add(shell);
    const ceiling = surface(shell, room.inner, floor.ceiling, clinicalFinish, 1, true);
    ceiling.userData.keepSeparate = true; ceiling.userData.clinicalCeiling = room.id;
    const { ring, normalAt } = boundary(room);
    for (const kind of ['ceiling', 'floor']) {
      const radius = kind === 'ceiling' ? room.ceilingCove : room.floorCove;
      const positions = [], normals = [], uv = [];
      let distance = 0;
      const point = (p, angle) => {
        const n = normalAt(p).normal, offset = radius * (1 - Math.cos(angle));
        return { p: [p[0] + n[0] * offset,
          kind === 'ceiling' ? floor.ceiling - radius + radius * Math.sin(angle) : .003 + radius - radius * Math.sin(angle),
          p[1] + n[1] * offset], n: [n[0] * Math.cos(angle), (kind === 'ceiling' ? -1 : 1) * Math.sin(angle), n[1] * Math.cos(angle)] };
      };
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        const pieces = kind === 'floor' ? basePieces(room, a, b) : [[a, b]];
        if (kind === 'floor') for (const [p, q] of pieces) {
          const pn = normalAt(p).normal, qn = normalAt(q).normal;
          collision.add([[p, q, [q[0] + qn[0] * radius, q[1] + qn[1] * radius],
            [p[0] + pn[0] * radius, p[1] + pn[1] * radius]]], null, .003 + radius);
        }
        for (const [p, q] of pieces) for (let j = 0; j < 16; j++) {
          const low = j * Math.PI / 32, high = (j + 1) * Math.PI / 32;
          const vertices = [point(p, low), point(q, low), point(q, high), point(p, high)];
          const indices = kind === 'ceiling' ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
          for (const index of indices) {
            positions.push(...vertices[index].p); normals.push(...vertices[index].n);
            uv.push(distance + (index === 1 || index === 2 ? Math.hypot(q[0] - p[0], q[1] - p[1]) : 0), index < 2 ? low : high);
          }
        }
        distance += Math.hypot(b[0] - a[0], b[1] - a[1]);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      const mesh = new THREE.Mesh(geometry, clinicalFinish);
      mesh.name = room.name + (kind === 'ceiling' ? ' · 墙顶连续圆弧' : ' · 墙地连续圆弧');
      mesh.userData.keepSeparate = true; mesh.userData.clinicalCove = { room: room.id, kind, radius };
      shell.add(mesh);
    }
  }
}
