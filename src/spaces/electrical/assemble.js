import * as THREE from 'three';
import layouts from './layouts.json';
import { finishEquipment } from '../../render/geometry/finish-model.js';
import { lightSwitch } from '../../models/fixtures/electrical/light-switch.js';
import { wallPowerOutlet } from '../../models/fixtures/electrical/power-outlet.js';
import { workstationOutlets } from '../../models/fixtures/electrical/workstation-outlets.js';

const ZONE_SIZE = 11;

export function furnishRoomElectrical(rig, floor) {
  const layout = layouts[floor.id];
  if (!layout) return;
  const zones = new Map();
  function add(pose, name, build, info) {
    const [x, , z] = pose;
    const left = Math.floor(x / ZONE_SIZE) * ZONE_SIZE, north = Math.floor(z / ZONE_SIZE) * ZONE_SIZE;
    const key = `${left},${north}`;
    if (!zones.has(key)) zones.set(key, { bounds: [left, north, left + ZONE_SIZE, north + ZONE_SIZE], items: [] });
    zones.get(key).items.push({ pose, name, build, info });
  }
  for (const room of layout.rooms) {
    add(room.switch, room.name, lightSwitch, { room: room.anchor });
    add(room.power, room.name, () => wallPowerOutlet({ covered: room.covered }), { room: room.anchor });
  }
  for (const { desk, wall, floorBox } of layout.workstations) {
    add(wall || floorBox, '', () => workstationOutlets({ floor: Boolean(floorBox) }), { desk, floorBox: Boolean(floorBox) });
  }
  for (const { bounds, items } of zones.values()) rig.defer('开关与插座', bounds, ({ group }) => {
    const electrical = new THREE.Group();
    electrical.name = '房间电气面板';
    electrical.userData.roomElectrical = true;
    for (const { pose: [x, y, z, yaw], name, build, info } of items) {
      const item = build();
      if (name) item.name = `${name} · ${item.name}`;
      item.userData.electricalMount = info;
      item.position.set(x, y, z);
      item.rotation.set(info.floorBox ? -Math.PI / 2 : 0, THREE.MathUtils.degToRad(yaw), 0, 'YXZ');
      electrical.add(item);
    }
    group.add(finishEquipment(electrical));
  });
}
