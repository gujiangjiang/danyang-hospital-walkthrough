import * as THREE from 'three';
import { glyphs, unitsPerEm } from '../../assets/exterior-lettering-glyphs.json';

export function exteriorLetters(group, title, height) {
  const characters = [...title];
  const em = height * .83, scale = em / unitsPerEm;
  const advance = em * 1.16;
  const shapes = characters.flatMap((character, index) => {
    const offset = index * advance;
    return glyphs[character].map(([outline, ...holes]) => {
      const points = ring => ring.map(([x, y]) => new THREE.Vector2(x * scale + offset, y * scale));
      const shape = new THREE.Shape(points(outline));
      shape.holes = holes.map(hole => new THREE.Path(points(hole)));
      return shape;
    });
  });
  const depth = height * .13;
  const geometry = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: false });
  geometry.computeBoundingBox();
  const width = geometry.boundingBox.max.x - geometry.boundingBox.min.x;
  const centre = geometry.boundingBox.getCenter(new THREE.Vector3());
  // Keep the front at z=0 so the rear faces extend back toward their supports.
  geometry.translate(-centre.x, -centre.y, -depth);
  const material = new THREE.MeshStandardMaterial({ color: 0xb9332c, roughness: .64 });
  const letters = new THREE.Mesh(geometry, material);
  letters.name = title;
  group.add(letters);
  return { letters, width, depth };
}
