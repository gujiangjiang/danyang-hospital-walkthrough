import { deskPhone } from '../../models/equipment/office/desk-phone.js';
import { multifunctionPrinter } from '../../models/equipment/office/multifunction-printer.js';

export function placePhone(parent, id, x, y, z, yaw = 0) {
  const item = deskPhone({ id }); item.name = `固定电话机 · ${id}`;
  item.position.set(x, y, z); item.rotation.y = yaw; parent.add(item);
  return item;
}

export function placePrinter(parent, id, x, y, z, yaw = 0, scale = 1, placement = 'return') {
  const item = multifunctionPrinter({ id, placement });
  item.name = `打印复印一体机 · ${id}`;
  item.position.set(x, y, z); item.rotation.y = yaw; item.scale.setScalar(scale);
  parent.add(item);
  return item;
}
