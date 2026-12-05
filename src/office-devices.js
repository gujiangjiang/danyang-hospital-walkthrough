import { multifunctionPrinter } from './props.js';

export function placePrinter(parent, id, x, y, z, yaw = 0, scale = 1, placement = 'return') {
  const item = multifunctionPrinter({ id, placement });
  item.name = `打印复印一体机 · ${id}`;
  item.position.set(x, y, z); item.rotation.y = yaw; item.scale.setScalar(scale);
  parent.add(item);
  return item;
}
