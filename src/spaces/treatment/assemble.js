import { medicationCounter } from '../../models/furniture/storage/medication-counter.js';
import { supplyTrolley } from '../../models/equipment/medical/carts/supply-trolley.js';
import { drawerTreatmentCart, DRAWER_TREATMENT_CART_SIZE } from '../../models/equipment/medical/carts/drawer-treatment-cart.js';
import { clinicalWashCabinet, CLINICAL_WASH_CABINET_SIZE } from '../../models/sanitary/clinical-wash-cabinet.js';
import { TREATMENT_ROOMS } from './layouts.js';

export function furnishTreatmentRooms(rig, floor) {
  for (const { unit, bounds, runs, cart, drawerCart, washCabinet } of TREATMENT_ROOMS[floor.id]) {
    const name = `${unit} · 治疗室`;
    rig.defer(name, bounds, rig => {
      for (const { bounds: [x, z, X, Z], yaw, ...options } of runs) {
        const [w, d] = Math.abs(Math.cos(yaw)) > .5 ? [X - x, Z - z] : [Z - z, X - x];
        const counter = medicationCounter({ ...options, w, d });
        counter.name = `${name} · 配药台及玻璃吊柜`;
        if (!rig.place(counter, (X + x) / 2, (Z + z) / 2, yaw, [w, d]))
          throw new Error(`${counter.name}占地受阻`);
      }
      const trolley = supplyTrolley({ stainless: true });
      trolley.name = `${name} · 不锈钢治疗车`;
      if (!rig.place(trolley, ...cart, [.70, .50])) throw new Error(`${trolley.name}占地受阻`);
      for (const [at, model, label, size] of [
        [drawerCart, drawerTreatmentCart, '四抽屉治疗车', DRAWER_TREATMENT_CART_SIZE],
        [washCabinet, clinicalWashCabinet, '贴墙感应洗手柜', CLINICAL_WASH_CABINET_SIZE],
      ]) {
        if (!at) continue;
        const item = model(); item.name = `${name} · ${label}`;
        if (!rig.place(item, ...at, size)) throw new Error(`${item.name}占地受阻`);
      }
    });
  }
}
