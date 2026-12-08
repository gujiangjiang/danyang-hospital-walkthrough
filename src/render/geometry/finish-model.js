import { batch } from './batch.js';

export function component(object, name, type = 'clinicalComponent') {
  object.name = name;
  object.userData[type] = name;
  if (object.isGroup) batch(object);
  object.traverse(mesh => { if (mesh.isMesh) mesh.userData.keepSeparate = true; });
  return object;
}

export function finishEquipment(object) {
  batch(object);
  object.traverse(mesh => { if (mesh.isMesh) mesh.userData.keepSeparate = true; });
  return object;
}
