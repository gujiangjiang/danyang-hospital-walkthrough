import * as THREE from 'three';
import { MAT, canvasTex } from './materials.js';
import { block } from './geometry.js';
import { finish, sign } from './finishes.js';
import { finishEquipment, rounded } from './clinical-models.js';

const stations = {
  resuscitation: {
    unit: '抢救大厅', summary: ['抢救床位', '转运协作', '物资联络'],
    face: [24.547, 22.16, -Math.PI / 2], wall: [27.510, 19.46, 2.10],
  },
  infusion: {
    unit: '输液区', summary: ['成人输液', '儿童输液', '隔离用房'],
    face: [20.811, 19.69, Math.PI / 2], wall: [18.642, 20.84, 1.50],
  },
  ward: {
    unit: '急诊病房', summary: ['病房床位', '护理交接', '探视信息'],
    face: [30.404, 11.42, Math.PI / 2], wall: [27.690, 11.00, 2.12],
  },
  eicu: {
    unit: 'EICU', summary: ['监护床位', '护理交接', '床旁设备'],
    face: [3.478, 24.86, -Math.PI / 2], wall: [5.910, 25.05, 2.14],
  },
};

const clocks = new Set();
export function updateNursingClocks(now = new Date()) {
  const second = Math.floor(now.getTime() / 1000);
  for (const clock of clocks) {
    if (clock.second === second) continue;
    clock.second = second;
    const c = clock.map.image.getContext('2d');
    c.fillStyle = '#1d4d56'; c.fillRect(700, 17, 300, 46);
    c.fillStyle = '#b8e8dc'; c.textAlign = 'right';
    c.font = '500 29px ui-monospace, monospace';
    clock.currentTime = [now.getHours(), now.getMinutes(), now.getSeconds()]
      .map(value => String(value).padStart(2, '0')).join(':');
    c.fillText(clock.currentTime, 974, 52);
    clock.map.needsUpdate = true;
  }
}

function screenMaterial(unit, summary) {
  const map = canvasTex(1024, 576, (c, w, h) => {
    const background = c.createLinearGradient(0, 0, w, h);
    background.addColorStop(0, '#102d38');
    background.addColorStop(1, '#1c4e54');
    c.fillStyle = background;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#1d4d56';
    c.fillRect(0, 0, w, 142);
    c.fillStyle = '#71b8ae';
    c.fillRect(42, 44, 6, 67);
    const font = '"PingFang SC", "Microsoft YaHei", sans-serif';
    c.fillStyle = '#d1e9e5';
    c.font = `500 24px ${font}`;
    c.fillText('丹阳市人民医院', 67, 59);
    c.fillStyle = '#f1faf8';
    c.font = `700 42px ${font}`;
    c.fillText('护理信息总览', 67, 112);
    c.font = `600 35px ${font}`;
    c.textAlign = 'right';
    c.fillText(unit, 974, 101);
    c.textAlign = 'left';
    summary.forEach((label, i) => {
      const x = 42 + i * 317;
      c.fillStyle = '#255360';
      c.fillRect(x, 204, 304, 250);
      c.fillStyle = '#83d1c5';
      c.font = '600 34px ui-monospace, monospace';
      c.fillText(`0${i + 1}`, x + 26, 263);
      c.fillStyle = '#effaf8';
      c.font = `650 38px ${font}`;
      c.fillText(label, x + 26, 350);
      c.fillStyle = '#57938f';
      c.fillRect(x + 26, 393, 62, 4);
    });
    c.fillStyle = '#a2d4ce';
    c.font = `500 24px ${font}`;
    c.fillText('护士站 · NURSE STATION', 42, 527);
    c.textAlign = 'right';
    c.fillText('场景示意', 974, 527);
  });
  const clock = { map, second: null, currentTime: '' };
  clocks.add(clock);
  map.addEventListener('dispose', () => clocks.delete(clock));
  updateNursingClocks();
  const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  material.userData.nursingClock = clock;
  return material;
}

export function dressNurseStation(group, floor, id) {
  const { unit, summary, face: [x, z, yaw], wall: [wallX, wallZ, width] } = stations[id];
  const root = new THREE.Group();
  root.name = '护士站';
  root.userData.nurseStation = { id, unit };
  group.add(root);

  const titleWidth = 1.98, titleHeight = .38;
  const title = sign(root, x - Math.sin(yaw) * .21, floor.ceiling - .27, z, yaw, titleWidth, titleHeight, '护士站', 'NURSE STATION', {
    theme: 'light', kind: 'station', back: { title: '护士站', sub: 'NURSE STATION' },
  });
  title.userData.nurseHeader = true;
  for (const side of [-1, 1]) block(title, MAT.aluminium, side * titleWidth * .36, .233, 0, .018, .091, .018);

  const display = new THREE.Group();
  display.name = '护理信息大屏';
  display.userData.nurseDisplay = { width, wallX, wallZ };
  display.position.set(wallX + Math.sin(yaw) * .026, 2.06, wallZ);
  display.rotation.y = yaw;
  root.add(display);
  const height = width * 9 / 16;
  rounded(display, finish.teal, 0, 0, -.017, width + .12, height + .10, .055, .025);
  rounded(display, MAT.darkMetal, 0, 0, .011, width + .04, height + .04, .041, .016);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(width, height), screenMaterial(unit, summary));
  screen.position.z = .033;
  screen.userData.nurseScreen = true;
  display.add(screen);
  finishEquipment(root);
}
