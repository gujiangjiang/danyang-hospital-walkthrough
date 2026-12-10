import * as THREE from 'three';

// Each ring is [height, half width, half length, fore-aft centre, power].
// Power 1 is oval; smaller values round the corners of a rectangular apron.
export function ovalProfile(rings, material, closed = false) {
  const positions = [], uv = [], indices = [], sides = 40;
  const shape = (value, power) => power === 1 ? value : Math.sign(value) * Math.abs(value) ** power;
  for (const [row, [y, rx, rz, centre, power = 1]] of rings.entries()) {
    for (let i = 0; i < sides; i++) {
      const angle = i * 2 * Math.PI / sides;
      positions.push(rx * shape(Math.cos(angle), power), y, centre - rz * shape(Math.sin(angle), power));
      uv.push(i / sides, row / (rings.length - 1));
    }
  }
  for (let row = 0; row < rings.length - (closed ? 0 : 1); row++) {
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides, nextRow = (row + 1) % rings.length;
      const a = row * sides + i, b = row * sides + next, c = nextRow * sides + i, d = nextRow * sides + next;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}
