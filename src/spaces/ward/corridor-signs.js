import { TURN } from '../../scene/spatial/headings.js';

export function furnishWardSigns({ banner }) {
  banner(35.60, 15.60, TURN, 2.05, '急诊病房 · 护士站', 'EMERGENCY WARD', 'arrow-up', 'z',
    { title: '病员电梯', sub: 'INPATIENT LIFTS', arrow: 'arrow-up' });
  banner(39.39, 6.90, TURN, 2.05, '急诊留观 · 护理单元', 'OBSERVATION WARD', 'arrow-up', 'z',
    { title: '病员电梯', sub: 'INPATIENT LIFTS', arrow: 'arrow-right' });
  // Stay north of the widening at the EICU approach so the centred board
  // has a clear view along the actual corridor after glazing extraction.
  banner(8.12, 15.20, Math.PI, 3.22, 'EICU · 急诊重症监护', 'EMERGENCY INTENSIVE CARE', 'arrow-up', 'x',
    { title: '急诊电梯 · 病房', sub: 'LIFTS / WARDS', arrow: 'arrow-up' });
  banner(7.35, 26.31, 0, 2.05, 'EICU · 医护通道', 'INTENSIVE CARE UNIT', 'arrow-up', 'x',
    { title: 'EICU · 医护准备', sub: 'STAFF PREPARATION', arrow: 'arrow-up' });
}
