const ledCache = new WeakMap();

export function updateEquipmentRooms(world, seconds) {
  if (world.detailGroups) {
    for (const group of world.detailGroups) if (group.visible) updateEquipmentRooms({ group }, seconds);
    return;
  }
  let lamps = ledCache.get(world.group);
  if (!lamps) {
    lamps = [];
    world.group.traverse(o => { if (o.userData.networkLED) lamps.push(o); });
    ledCache.set(world.group, lamps);
  }
  for (const mesh of lamps) {
    const { phase, green } = mesh.userData.networkLED;
    const on = Math.sin(seconds * 6.7 + phase) > -.25 && Math.sin(seconds * 2.3 + phase * 1.7) > -.80;
    mesh.material.color.setHex(on ? green ? 0x74e594 : 0xe2ad49 : 0x18392b);
  }
}
