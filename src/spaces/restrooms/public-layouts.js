import { SEATED_TOILET_SIZE } from '../../models/sanitary/seated-toilet.js';

// 装修方案遵循建筑14–16的卫生间入口、隔间和洁具朝向；坐标为米。
// 保留原有墙窗与洗手设施，公共男厕为蹲位+小便器，女厕全蹲位，
// 独立无障碍间为坐便器+扶手。未标性别的独立卫生间保留通用入口。
const HALF = Math.PI / 2;
const squat = (x, z, yaw, cubicle = false) => ({ kind: 'squat', x, z, yaw, cubicle });
const urinal = (x, z, yaw) => ({ kind: 'urinal', x, z, yaw });
const accessible = (x, z, yaw) => ({ kind: 'accessible', x, z, yaw });
const seated = (x, z, yaw) => ({ kind: 'seated', x, z, yaw });
const west = floor => [
  { id: `${floor}-men`, type: 'men', anchor: [.3, 7.95], name: '男卫生间', icons: ['male'],
    entries: [[6.001, 8.509], [2.1, 7.392]],
    fixtures: [
      ...[-.75, .345, 1.45].map(x => squat(x, 9.86, Math.PI)),
      ...[-1.10, -.38, .38].map(x => urinal(x, 6.98, 0)),
    ] },
  { id: `${floor}-women`, type: 'women', anchor: [.3, 13], name: '女卫生间', icons: ['female'],
    entries: [[6.001, 12.49], [2.1, 13.617]],
    fixtures: [-.75, .345, 1.45].map(x => squat(x, 11.18, 0)) },
  { id: `${floor}-accessible`, type: 'accessible', anchor: [4.945, 10.428], name: '无障碍卫生间', icons: ['accessible'],
    entries: [[6.001, 10.533]], fixtures: [accessible(4.35, 10.96, HALF)] },
];

export const RESTROOMS = {
  1: [
    { id: '1-women', type: 'women', anchor: [39.438, 1.804], name: '女卫生间', icons: ['female'],
      entries: [[39.354, 5.7], [39.349, 3.101]],
      fixtures: [squat(41.13, 1.22, -HALF, true), squat(41.13, 2.40, -HALF, true),
        ...[3.64, 4.34].map(z => ({ kind: 'basin', x: 40.57, z, yaw: -HALF }))] },
    { id: '1-accessible', type: 'accessible', anchor: [42.071, 4.103], name: '无障碍卫生间', icons: ['accessible'],
      entries: [[42.016, 5.7]], fixtures: [accessible(41.63, 3.77, 0)] },
    { id: '1-men', type: 'men', anchor: [44.412, 1.804], name: '男卫生间', icons: ['male'],
      entries: [[43.807, 5.7], [44.234, 3.101]],
      fixtures: [squat(42.84, 1.22, HALF, true), squat(42.84, 2.40, HALF, true),
        urinal(45.18, 1.58, -HALF), urinal(45.18, 2.43, -HALF),
        ...[3.64, 4.34].map(z => ({ kind: 'basin', x: 45.15, z, yaw: -HALF }))] },
    { id: '1-common', type: 'common', anchor: [18.28, 13.26], name: '卫生间', icons: ['male', 'female'],
      entries: [[19.649, 13.164]], fixtures: [squat(19.10, 13.88, -HALF)] },
  ],
  2: west(2),
  3: [
    ...west(3),
    { id: '3-east', type: 'common', anchor: [54.026, .826], name: '卫生间', icons: ['male', 'female'],
      entries: [[54.221, 3.3]],
      fixtures: [-.55, .47, 1.49, 2.51].map(z => squat(55.58, z, -HALF, true)) },
    { id: '3-eicu', type: 'common', anchor: [13.179, 37.068], name: '卫生间', icons: ['male', 'female'],
      entries: [[11.999, 36.153]], fixtures: [seated(13.90, 38.72, -HALF),
        { kind: 'basin', x: 14.00, z: 36.20, yaw: -HALF }] },
  ],
};

export function restroomAtDoor(floor, item) {
  const x = (item.a[0] + item.b[0]) / 2, z = (item.a[1] + item.b[1]) / 2;
  return RESTROOMS[floor].find(room => room.entries.some(([a, b]) => Math.hypot(a - x, b - z) < .035));
}

export function fixtureSize(fixture) {
  return fixture.kind === 'basin' ? [.56, .45]
    : fixture.kind === 'accessible' ? [.86, .82]
    : fixture.kind === 'seated' ? SEATED_TOILET_SIZE
    : fixture.kind === 'urinal' ? [.46, .38]
    : fixture.cubicle ? [.96, 1.24] : [.58, .76];
}
