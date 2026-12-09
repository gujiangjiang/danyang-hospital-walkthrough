import { supplyTrolley } from '../../models/equipment/medical/carts/supply-trolley.js';
import { plant } from '../../models/fixtures/potted-plant.js';
import { waterDispenser } from '../../models/fixtures/water-dispenser.js';
import { binPair } from '../../models/fixtures/waste-bin-pair.js';
import { furnishInfusion } from './seating-layout.js';
import { furnishInfusionIsolation } from './isolation.js';
import { furnishNebulization } from './nebulization.js';
import { furnishInfusionStore } from './supply-store.js';
import { furnishInjectionRoom } from './injection-room.js';
import { TURN } from '../../scene/spatial/headings.js';
import { posterBank } from '../wayfinding/poster-bank.js';

export function furnishInfusionFloor(rig, floor, { banner, place }) {
  const { signs } = rig;
   banner(40.76, 6.90, -TURN, 2.05, '急诊检验 · 检验大厅', 'EMERGENCY LABORATORY', 'arrow-up', 'z',
     { title: '采样 · 急诊电梯', sub: 'SAMPLING / LIFTS', arrow: 'arrow-up' });
   banner(20.73, 6.90, TURN, 2.05, '儿童输液区 · 雾化', 'INFUSION / NEBULIZATION', 'arrow-left', 'z',
     { title: '急诊检验 · 病员电梯', sub: 'LABORATORY / LIFTS', arrow: 'arrow-up' });
   // After the public west entrance, the two isolation rooms branch separately.
   signs.hanging(15.45, 15.52, -TURN, 2.14, '输液分区指引', '', {
     category: 'direction', kind: 'multiway',
     items: [
       { label: '儿童隔离', arrow: 'arrow-left', arrowFirst: true },
       { label: '儿童输液 · 雾化', arrow: 'arrow-up-left' },
       { label: '成人隔离', arrow: 'arrow-up' },
       { label: '成人输液', arrow: 'arrow-up-right' },
     ],
     back: { title: '急诊电梯 · 出口', sub: 'EMERGENCY LIFTS / EXIT', kind: 'standard', arrow: 'arrow-up' },
   });
   banner(7.11, 29.34, 0, 3.31, '急诊手术室', 'OPERATING SUITE', 'arrow-up', 'x',
     { title: 'DSA · 介入检查', sub: 'INTERVENTIONAL RADIOLOGY', arrow: 'arrow-up' });
   furnishInfusion(rig, floor);
   furnishNebulization(rig);
   furnishInfusionStore(rig);
   furnishInjectionRoom(rig, floor);
  signs.wall(25.70, 2.42, 27.13, Math.PI, 3.54, .57, '成人输液区', 'ADULT INFUSION', { theme: 'inpatient', kind: 'tall' });
  posterBank(signs, 26.95, 8.22, 0, ['儿童输液', '轻声等候']);
  place(waterDispenser, 28.12, 23.03, -TURN, [.42, .46]);
  place(supplyTrolley, 21.15, 20.76, 0, [.69, .50]);
  place(binPair, 21.0, 25.66, 0, [.72, .42]);
  place(() => plant({ seed: 3035 }), 30.35, 24.95, 0, [.53, .55]);
  furnishInfusionIsolation(rig, floor);
}
