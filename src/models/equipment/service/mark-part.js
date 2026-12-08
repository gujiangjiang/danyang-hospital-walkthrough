import * as THREE from 'three';

export function part(parent, name, type) {
  const group = new THREE.Group(); group.name = name;
  group.userData.supportPart = type; parent.add(group); return group;
}
