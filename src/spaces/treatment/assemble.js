import { medicationCounter } from '../../models/furniture/storage/medication-counter.js';
import { supplyTrolley } from '../../models/equipment/medical/carts/supply-trolley.js';
import { TREATMENT_ROOMS } from './layouts.js';

export function furnishTreatmentRooms(rig, floor) {
  for (const { unit, bounds, runs, cart } of TREATMENT_ROOMS[floor.id]) {
    const name = `${unit} · 治疗室`;
    rig.defer(name, bounds, rig => {
      for (const { bounds: [x, z, X, Z], yaw, ...options } of runs) {
        const [w, d] = Math.abs(Math.cos(yaw)) > .5 ? [X - x, Z - z] : [Z - z, X - x];
        const counter = medicationCounter({ ...options, w, d });
        counter.name = `${name} · 配药台及玻璃吊柜`;
        rig.place(counter, (X + x) / 2, (Z + z) / 2, yaw, [w, d]);
      }
      const trolley = supplyTrolley({ stainless: true });
      trolley.name = `${name} · 不锈钢治疗车`;
      rig.place(trolley, ...cart, [.70, .50]);
    });
  }
}
