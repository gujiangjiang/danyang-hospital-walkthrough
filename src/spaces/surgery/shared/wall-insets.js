import * as THREE from 'three';
import { clinicalLayout } from '../../../building/clinical/layout.js';
import { clinicalInset, warmingCabinet } from '../../../building/clinical/wall-profile.js';
import { clinicalCollision } from '../../../scene/spatial/mesh-collision.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';

export function installClinicalInsets(rig, floor, id) {
  const group = new THREE.Group(), specs = clinicalLayout(floor, id), dsa = id === 'dsa';
  group.name = dsa ? 'DSA · 三面墙内嵌导管护理中控' : '手术室 · 三面墙内嵌储物护理中控';
  group.userData[dsa ? 'dsaEquipment' : 'operatingEquipment'] = dsa ? '三面墙内嵌导管护理中控' : '三面墙内嵌储物护理中控';
  rig.group.add(group);
  let control;
  for (const spec of specs) {
    const object = spec.kind === 'warming' ? warmingCabinet({ depth: spec.depth, inset: true })
      : clinicalInset(spec, dsa ? { title: 'DSA手术室 · 综合控制', roomLabel: 'DSA介入间', lightLabel: '术野照明' } : {});
    object.userData.clinicalInset = spec;
    object.position.set(spec.x, 0, spec.z); object.rotation.y = spec.yaw;
    if (['warming', 'supplies', 'anesthesia'].includes(spec.kind)) {
      const kind = spec.kind === 'warming' ? '双区保温柜' : spec.kind === 'anesthesia' ? '麻醉工作台' : '靠墙耗材低柜';
      object.name = (dsa ? 'DSA' : '手术室') + ' · ' + kind;
      object.userData[dsa ? 'dsaEquipment' : 'operatingEquipment'] = kind;
      rig.group.add(object);
    } else group.add(object);
    finishEquipment(object);
    // Register each insert separately. A convex hull across several walls
    // would incorrectly block the whole room between their cabinets.
    clinicalCollision(rig.collision, object);
    if (object.userData.control) control = object.userData.control;
  }
  group.userData.control = control;
  const panel = specs.find(spec => spec.kind === 'control');
  const target = offset => ({ x: panel.x + Math.cos(panel.yaw) * offset,
    z: panel.z - Math.sin(panel.yaw) * offset, range: 1.75, targetHeight: 1.67,
    canReach(p) { return (p.x - panel.x) * panel.normal[0] + (p.z - panel.z) * panel.normal[1] > .02; } });
  return { group, control, specs, targets: [target(-.34), target(.34)] };
}
