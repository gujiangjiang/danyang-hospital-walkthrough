import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { signMaterial } from '../../render/screens/label-texture.js';
import { put, box, cyl } from '../../render/geometry/model-parts.js';

export function fireCabinet() {
  const g = new THREE.Group();
  g.name = '嵌墙式消火栓柜';
  // Cabinet body sits within the wall; the glazing and marker remain visible
  // just proud of the finished face.
  put(g, box(.84, 1.16, .17, MAT.red), 0, 1.38, -.045);
  put(g, box(.78, 1.08, .055, MAT.aluminium), 0, 1.38, .042);
  put(g, box(.69, .91, .018, MAT.glassFrost), 0, 1.35, .081);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(.63, .20), signMaterial('消火栓', 'FIRE HOSE', {
    w: 512, h: 144, bg: '#fff9ed', fg: '#ad2823', accent: '#b82922',
  }));
  label.position.set(0, 1.80, .094); g.add(label);
  const reel = new THREE.Mesh(new THREE.TorusGeometry(.15, .042, 8, 20), MAT.red);
  reel.position.set(-.12, .91, .096);
  g.add(reel);
  put(g, cyl(.023, .40, MAT.red, 12), .14, .95, .095);
  put(g, box(.18, .06, .035, MAT.red), .14, .76, .096);
  return g;
}
