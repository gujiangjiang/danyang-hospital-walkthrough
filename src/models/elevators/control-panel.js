import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { elevatorFinishes } from '../../render/materials/elevator-finishes.js';
import { block, pane } from '../../render/geometry/mesh-primitives.js';
import { cylinder } from '../../render/geometry/component-primitives.js';
import { elevatorButtonFace, elevatorPanelPrint, elevatorSafetyPrint } from '../../render/screens/elevator-cabin.js';

const faceGeometry = new THREE.CircleGeometry(.024, 32);
const braille = { '#': [3, 4, 5, 6], B: [1, 2], 1: [1], 2: [1, 2], 3: [1, 4], 4: [1, 4, 5],
  5: [1, 5], 6: [1, 2, 4], 7: [1, 2, 4, 5], 8: [1, 2, 5], 9: [2, 4], 0: [2, 4, 5] };

function button(group, x, y, label, enabled, kind = 'floor') {
  const metal = elevatorFinishes(), node = new THREE.Group();
  node.name = kind === 'floor' ? `楼层按钮 · ${label}` : `${label}按钮`;
  node.position.set(x, y, .012); group.add(node);
  cylinder(node, MAT.black, 0, 0, .004, .032, .008, 'z', 32);
  const ring = cylinder(node, enabled ? metal.activeRing : metal.ring, 0, 0, .009, .029, .006, 'z', 32);
  ring.userData.keepSeparate = enabled;
  const face = new THREE.Mesh(faceGeometry, elevatorButtonFace(label, enabled, kind));
  face.userData.keepSeparate = true;
  face.position.z = .013; node.add(face);
  if (kind === 'floor') {
    const cells = [...(label === 'B1' ? 'B#1' : `#${label}`)];
    for (const [i, character] of cells.entries()) for (const dot of braille[character]) {
      const dx = (i - (cells.length - 1) / 2) * .007 + (dot > 3 ? .0015 : -.0015);
      const dy = -.016 + (1 - (dot - 1) % 3) * .0026;
      cylinder(node, MAT.aluminium, dx, dy, .014, .0009, .001, 'z', 8);
    }
  }
  return { node, ring, enabled };
}

export function elevatorControlPanel(parent, { side, cabinWidth, id, name, stops, displayMaterial, canRide }) {
  const metal = elevatorFinishes(), group = new THREE.Group();
  group.name = `轿厢操纵面板 · ${side < 0 ? '左' : '右'}`;
  group.position.set(side * (cabinWidth / 2 - .047), 0, -.52);
  group.rotation.y = -side * Math.PI / 2; parent.add(group);
  group.userData.elevatorControlPanel = { id, side, stops: [...stops] };
  block(group, MAT.darkMetal, 0, 1.255, -.005, .418, 2.25, .018);
  block(group, metal.steel, 0, 1.25, .004, .402, 2.23, .012);
  block(group, metal.glass, 0, 1.96, .012, .394, .79, .012);
  const display = pane(group, displayMaterial, 0, 2.085, .019, .25, .36);
  display.name = '轿厢楼层显示';
  display.userData.keepSeparate = true;
  pane(group, elevatorPanelPrint(id, name), 0, 1.68, .020, .37, .154);
  pane(group, elevatorSafetyPrint(), 0, 1.485, .012, .235, .059);
  button(group, 0, 1.383, '紧急呼叫', false, 'alarm');
  const buttons = stops.map((floor, i) => {
    const item = button(group, (i % 4 - 1.5) * .088, .89 + Math.floor(i / 4) * .078,
      floor === 0 ? 'B1' : String(floor), canRide(floor));
    item.floor = floor;
    item.node.userData.elevatorFloorButton = { id, floor, enabled: item.enabled, side };
    return item;
  });
  button(group, -.088, .73, '开门', false, 'open');
  button(group, .088, .73, '关门', false, 'close');
  // Recessed speaker slots and key switch complete the lower metal fascia.
  for (let i = 0; i < 5; i++) block(group, MAT.darkMetal, (i - 2) * .017, .605, .012, .007, .027, .002);
  cylinder(group, MAT.chrome, 0, .45, .015, .018, .006, 'z');
  block(group, MAT.black, 0, .45, .019, .002, .016, .002);
  for (const y of [.18, 2.33]) for (const x of [-.18, .18])
    cylinder(group, MAT.chrome, x, y, .012, .003, .002, 'z', 12);
  return (floor, target) => {
    for (const item of buttons) {
      const selected = item.enabled && item.floor === (target ?? floor);
      item.ring.material = selected ? metal.selectedRing : item.enabled ? metal.activeRing : metal.ring;
      item.node.userData.elevatorFloorButton.selected = selected;
    }
  };
}
