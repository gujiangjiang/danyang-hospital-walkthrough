export function onObject(root, item, x, y, z, yaw = 0) {
  item.position.set(x, y, z);
  item.rotation.y = yaw;
  root.add(item);
  return item;
}
