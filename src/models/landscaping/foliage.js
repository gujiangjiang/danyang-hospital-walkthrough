import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { LEAF_SWATCHES } from '../../render/materials/textures/plant-textures.js';

export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export function plantVariation(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function growthDirection(angle, slope) {
  return new THREE.Vector3(Math.cos(angle), slope, Math.sin(angle)).normalize();
}

export function stem(group, points, baseRadius, tipRadius, { steps = 6, sides = 6, material = MAT.plantStem } = {}) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geometry = new THREE.TubeGeometry(curve, steps, 1, sides, false);
  const position = geometry.attributes.position;
  const point = new THREE.Vector3(), centres = [];
  for (let row = 0; row <= steps; row++) {
    const t = row / steps;
    const centre = curve.getPointAt(t);
    centres.push(centre);
    const radius = THREE.MathUtils.lerp(baseRadius, tipRadius, t ** .88);
    for (let side = 0; side <= sides; side++) {
      const index = row * (sides + 1) + side;
      const ridge = 1 + .075 * Math.cos(Math.PI * 6 * side / sides + t * 2);
      point.fromBufferAttribute(position, index).sub(centre).multiplyScalar(radius * ridge).add(centre);
      position.setXYZ(index, point.x, point.y, point.z);
    }
  }
  group.add(new THREE.Mesh(geometry, material));
  // Attach to the tube between its tessellated rings. Sampling the smooth
  // path here instead can leave small gaps at the thinnest twig tips.
  return fraction => {
    const row = fraction * steps;
    const lower = Math.min(steps - 1, Math.floor(row));
    return centres[lower].clone().lerp(centres[lower + 1], row - lower);
  };
}

// Leaf bases are their actual stem attachment points. A narrow crease and a
// curled tip catch light differently from each edge of the same thin blade.
export function foliage(blades, { steps = 6, columns = 4, material = MAT.plant } = {}) {
  const positions = [], uvs = [], indices = [];
  const up = new THREE.Vector3(0, 1, 0);
  const point = new THREE.Vector3(), side = new THREE.Vector3(), normal = new THREE.Vector3();
  for (const { base, direction, length, width, roll, droop, tint } of blades) {
    const start = positions.length / 3;
    side.crossVectors(up, direction).normalize().applyAxisAngle(direction, roll);
    normal.crossVectors(direction, side);
    for (let row = 0; row <= steps; row++) {
      const t = row / steps;
      const spread = Math.sin(Math.PI * t ** .85) ** .87;
      const curve = length * (.13 * Math.sin(Math.PI * t) - droop * t * t);
      for (let col = 0; col <= columns; col++) {
        const u = col / columns, edge = 2 * u - 1;
        const fold = width * spread * (edge * edge * -.21 + .025 * edge * Math.sin(t * 17 + roll));
        point.copy(base).addScaledVector(direction, length * t)
          .addScaledVector(side, width * spread * edge / 2).addScaledVector(normal, curve + fold);
        positions.push(point.x, point.y, point.z);
        uvs.push((tint + .035 + .93 * u) / LEAF_SWATCHES, .025 + .95 * t);
      }
    }
    for (let row = 0; row < steps; row++) for (let col = 0; col < columns; col++) {
      const a = start + row * (columns + 1) + col, b = a + columns + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}
