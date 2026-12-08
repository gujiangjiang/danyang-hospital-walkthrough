import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { canvasTex } from '../../render/materials/canvas-texture.js';

const clocks = new Set();
const turn = Math.PI * 2;

function setTime(hands, hours, minutes, seconds) {
  hands.hour.rotation.z = -turn * hours / 12;
  hands.minute.rotation.z = -turn * minutes / 60;
  hands.second.rotation.z = -turn * seconds / 60;
}

export function updateWallClocks(now = new Date()) {
  const seconds = now.getSeconds() + now.getMilliseconds() / 1000;
  const minutes = now.getMinutes() + seconds / 60;
  const hours = now.getHours() % 12 + minutes / 60;
  for (const hands of clocks) setTime(hands, hours, minutes, seconds);
}

export function wallClock() {
  const group = new THREE.Group();
  group.name = '本地实时时钟';
  group.userData.wallClock = true;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .04, 48), MAT.signWhite);
  body.rotation.x = Math.PI / 2;
  group.add(body);
  group.add(new THREE.Mesh(new THREE.TorusGeometry(.17, .014, 8, 48), MAT.aluminium));

  const map = canvasTex(512, 512, (pen, w, h) => {
    const cx = w / 2, cy = h / 2;
    pen.fillStyle = '#fafbf8';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#384644';
    for (let i = 0; i < 60; i++) {
      const angle = i * turn / 60, major = i % 5 === 0;
      const inner = major ? 215 : 230;
      pen.lineWidth = major ? 5 : 2;
      pen.beginPath();
      pen.moveTo(cx + Math.sin(angle) * inner, cy - Math.cos(angle) * inner);
      pen.lineTo(cx + Math.sin(angle) * 244, cy - Math.cos(angle) * 244);
      pen.stroke();
    }
    pen.fillStyle = '#263b36';
    pen.font = '500 49px sans-serif';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    for (const number of [12, 3, 6, 9]) {
      const angle = number * turn / 12;
      pen.fillText(String(number), cx + Math.sin(angle) * 173, cy - Math.cos(angle) * 173);
    }
  });
  const dial = new THREE.Mesh(new THREE.CircleGeometry(.158, 48),
    new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  dial.position.z = .021;
  group.add(dial);

  const hand = (name, width, length, tail, z, material) => {
    const pivot = new THREE.Group();
    pivot.name = name;
    pivot.position.z = z;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, length, .003), material);
    mesh.position.y = length / 2 - tail;
    // Moving hands must survive the static room batching pass.
    mesh.userData.keepSeparate = true;
    pivot.add(mesh);
    group.add(pivot);
    return pivot;
  };
  const hands = {
    hour: hand('时针', .012, .10, .01, .027, MAT.black),
    minute: hand('分针', .008, .135, .01, .033, MAT.black),
    second: hand('秒针', .003, .164, .025, .039, MAT.red),
  };
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(.010, .010, .008, 16), MAT.red);
  hub.rotation.x = Math.PI / 2;
  hub.position.z = .045;
  group.add(hub);
  clocks.add(hands);
  // Streaming disposes this unique geometry when its floor is released.
  // Remove the registration too, so old clock groups cannot keep rooms alive.
  hands.hour.children[0].geometry.addEventListener('dispose', () => clocks.delete(hands));
  updateWallClocks();
  return group;
}
