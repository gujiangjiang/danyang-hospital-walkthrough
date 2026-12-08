import { span } from '../../scene/spatial/polygons.js';

// Main-plan thresholds (建筑14–16), facing the visitor before crossing to a
// different public area. Normal points towards the forward face's approach.
// The two exterior approaches lack a soffit: suspend only on the indoor side.
export const AREA_GATES = {
  1: [
    { id: 'hall-clinics', at: [8.699, 37.5605], normal: [1, 0], width: 3.10,
      front: '急诊诊室 · 医技 · 药房', rear: '急救大厅 · 挂号收费', sub: '诊室 / CT / DR / 取药', backSub: '挂号收费 / 预检分诊 / 出口' },
    { id: 'hall-inpatient', at: [27.599, 37.5135], normal: [-1, 0], width: 3.10, sides: [1],
      front: '内科住院部 · 病员电梯', rear: '急救大厅 · 挂号收费', sub: '经急救平台前往住院部', backSub: '预检分诊 / 急诊出口' },
    { id: 'hall-resuscitation', at: [22.4725, 35.399], normal: [0, 1], width: 2.90, sides: [1],
      front: '抢救大厅 · 抢救观察', rear: '急救大厅 · 挂号收费', sub: '危重症救治 / 抢救床位', backSub: '预检分诊 / 急诊出口' },
    { id: 'inpatient-entry', at: [41.9985, 29.936], normal: [0, -1], width: 3.10, sides: [1],
      front: '急救平台 · 急诊大厅', rear: '内科住院部 · 探视门厅', sub: '出门后右转前往急诊', backSub: '导医 / 病员电梯' },
    { id: 'north-inpatient', at: [34.798, 15.4395], normal: [-1, 0], width: 2.10,
      front: '住院部 · 病员电梯', rear: '急诊医技 · 急诊电梯', sub: '探视门厅 / 导医', backSub: 'CT / DR / 急诊诊室' },
    { id: 'imaging-east', at: [38.068, 6.9005], normal: [1, 0], width: 2.10,
      front: '急诊医技 · CT / DR', rear: '病员电梯 · 住院部', sub: '影像检查 / 急诊药房', backSub: '经电梯厅前往探视门厅' },
    // 建筑14 M1523 east door and the paired north door. Read the campus
    // directions while approaching from indoors; do not mirror them on return.
    { id: 'campus-northeast', at: [59.999, 4.138], normal: [-1, 0], width: 1.35, height: .60, sides: [1],
      front: '门诊大楼方向指引', rear: '急诊医技 · 病员电梯', sub: '', backSub: '返回本楼',
      items: [
        { arrow: 'arrow-left', label: 'PET-CT  高压氧  中心试验室' },
        { arrow: 'arrow-up', label: '门诊大楼  行政办公楼' },
        { arrow: 'arrow-right', label: '发热门诊  感染科' },
      ] },
    { id: 'campus-northwest', at: [7.5375, 0], normal: [0, 1], width: 2.00, height: .60, sides: [1],
      front: '西北门院区方向指引', rear: '急诊药房 · 急诊电梯', sub: '', backSub: '返回本楼',
      items: [
        { arrow: 'arrow-left', label: '院内停车场  西大门' },
        { arrow: 'arrow-up', label: '外科大楼  消供中心' },
        { arrow: 'arrow-right', label: 'PET-CT  高压氧' },
      ] },
  ],
  2: [
    { id: 'lift-infusion', at: [40.044, 14.37], normal: [0, -1], width: 2.60, corridorTurn: true,
      front: '输液区 · 急诊手术', rear: '病员电梯厅', sub: '出门右转 / DSA', backSub: '病员电梯 / 楼层导览', arrow: 'arrow-right' },
    // The door at 28.8245, 14.4 belongs to the isolation room, not a public
    // infusion entrance. Use the reviewed west entrance for public guidance.
    { id: 'west-infusion', at: [11.043, 15.583], normal: [-1, 0], width: 2.10, sides: [1],
      front: '输液区 · 护士站', rear: '急诊电梯 · 急诊手术', sub: '儿童输液 / 成人输液', backSub: 'JZ1 / JZ2 / 手术及DSA' },
    { id: 'surgery', at: [4.801, 23.749], normal: [1, 0], width: 1.75, sides: [1],
      front: '急诊手术室', rear: '急诊电梯 · 输液区', sub: '手术区入口', backSub: 'JZ1 / JZ2 / 输液护理' },
    { id: 'lab', at: [46.9985, 5.499], normal: [0, 1], width: 2.80, sides: [1],
      front: '急诊检验 · 检验大厅', rear: '输液区 · 病员电梯', sub: '检验大厅入口', backSub: '出门后右转前往输液区', backArrow: 'arrow-right' },
    { id: 'dsa', at: [14.290, 34.0045], normal: [-1, 0], width: 1.75, sides: [1],
      front: 'DSA · 介入检查', rear: '急诊电梯 · 输液区', sub: 'DSA通道入口', backSub: '出门后右转前往急诊电梯', backArrow: 'arrow-right' },
  ],
  3: [
    { id: 'lift-ward', at: [40.014, 14.37], normal: [0, -1], width: 2.60, corridorTurn: true,
      front: '急诊病房 · 护士站', rear: '病员电梯厅', sub: '出门右转 / EICU', backSub: '病员电梯 / 楼层导览', arrow: 'arrow-right' },
    { id: 'eicu', at: [5.781, 21.5495], normal: [1, 0], width: 2.35, sides: [1],
      front: 'EICU · 急诊重症监护', rear: '急诊电梯 · 病房', sub: '重症监护 / 护士站', backSub: 'JZ1 / JZ2 / 急诊病房' },
    { id: 'eicu-preparation', at: [7.404, 35.399], normal: [0, -1], width: 2.50, sides: [1],
      front: 'EICU · 医护准备', rear: '急诊电梯 · 病房', sub: '医护准备区入口', backSub: 'JZ1 / JZ2 / 急诊病房' },
  ],
};

export function* areaGateSigns(signs, floor, incremental) {
  for (const gate of AREA_GATES[floor.id]) {
    const door = floor.doors.find(d => Math.hypot((d.a[0] + d.b[0]) / 2 - gate.at[0],
      (d.a[1] + d.b[1]) / 2 - gate.at[1]) < .02);
    if (!door) throw new Error(`区域导向缺少原图门洞：${floor.id}F / ${gate.id}`);
    for (const side of gate.sides || [1, -1]) signs.gateway(gate, span(door.a, door.b), side);
    if (incremental) yield;
  }
}
