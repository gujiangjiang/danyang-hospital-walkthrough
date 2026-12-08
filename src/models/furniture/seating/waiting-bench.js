import * as THREE from 'three';
import { cylinder, rounded, tube } from '../../../render/geometry/component-primitives.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { MAT } from '../../../render/materials/palette.js';
import { reusableModel, WeakCache } from '../../../render/resources.js';

const champagne = new THREE.MeshPhysicalMaterial({ color: 0xc9aa94, roughness: .48,
  metalness: .015, clearcoat: .16, clearcoatRoughness: .46 });
const rear = new THREE.MeshStandardMaterial({ color: 0x9f806b, roughness: .56 });
const castAluminium = new THREE.MeshStandardMaterial({ color: 0xc3c8c5, metalness: .72, roughness: .25 });
const beamFinish = new THREE.MeshStandardMaterial({ color: 0x626c6c, metalness: .72, roughness: .32 });
const geometryCache = new WeakCache();
const SEATS = 3, PITCH = .52, WIDTH = SEATS * PITCH, DEPTH = .50, GAP = .10;

// A closed, rounded cross section swept from the waterfall seat edge to the
// inclined back. The shallow transverse bowl has a continuous moulded skin.
function seatGeometry() {
  const cached = geometryCache.get('seat');
  if (cached) return cached;
  const points = [
    [.222, .434, .205], [.229, .450, .220], [.207, .463, .227],
    [.115, .449, .228], [.015, .435, .224], [-.075, .438, .218],
    [-.137, .459, .214], [-.169, .504, .210], [-.170, .572, .213],
    [-.173, .650, .218], [-.188, .746, .224], [-.214, .855, .228],
    [-.230, .941, .226], [-.231, .956, .216],
  ];
  const curve = new THREE.CatmullRomCurve3(points.map(([z, y, w]) => new THREE.Vector3(z, y, w)), false, 'centripetal');
  const rows = 58, sides = 32, vertices = [], front = [], back = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, p = curve.getPoint(t), tangent = curve.getTangent(t);
    const length = Math.hypot(tangent.x, tangent.y), ny = -tangent.x / length, nz = tangent.y / length;
    for (let j = 0; j <= sides; j++) {
      const angle = j / sides * Math.PI * 2, c = Math.cos(angle), s = Math.sin(angle);
      const x = p.z * c;
      const roll = .015 * Math.sign(s) * Math.abs(s) ** .30;
      const bowl = .009 * c * c;
      vertices.push(x, p.y + ny * (roll + bowl), p.x + nz * (roll + bowl));
    }
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < sides; j++) {
    const a = i * (sides + 1) + j, b = a + sides + 1;
    const indices = j < sides / 2 ? front : back;
    indices.push(a, b, a + 1, b, b + 1, a + 1);
  }
  for (const end of [0, rows]) {
    const p = curve.getPoint(end / rows), centre = vertices.length / 3;
    vertices.push(0, p.y, p.x);
    for (let j = 0; j < sides; j++) {
      const a = end * (sides + 1) + j;
      back.push(...(end ? [centre, a + 1, a] : [centre, a, a + 1]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex([...front, ...back]);
  geometry.addGroup(0, front.length, 0);
  geometry.addGroup(front.length, back.length, 1);
  geometry.computeVertexNormals();
  geometryCache.set('seat', geometry);
  return geometry;
}

function legGeometry() {
  const cached = geometryCache.get('leg');
  if (cached) return cached;
  const outline = [[-.226, .025], [-.229, .066], [-.206, .105], [-.073, .290],
    [-.049, .370], [-.049, .405], [.049, .405], [.049, .370], [.073, .290],
    [.206, .105], [.229, .066], [.226, .025], [.181, .025], [.175, .069],
    [.045, .246], [0, .270], [-.045, .246], [-.175, .069], [-.181, .025]];
  const shape = new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(-z, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: .047, steps: 1,
    bevelEnabled: true, bevelThickness: .006, bevelSize: .006, bevelSegments: 3 });
  geometry.translate(0, 0, -.0235); geometry.rotateY(Math.PI / 2);
  geometryCache.set('leg', geometry);
  return geometry;
}

export function waitingBench() {
  return reusableModel('waiting-bench:three-seat', () => {
    const group = new THREE.Group();
    group.name = '香槟色三座候诊椅';
    group.userData.waitingBench = { seats: SEATS, pitch: PITCH, width: WIDTH, depth: DEPTH, seatHeight: .45 };
    for (let i = 0; i < SEATS; i++) {
      const seat = new THREE.Mesh(seatGeometry(), [champagne, rear]);
      seat.position.x = (i - (SEATS - 1) / 2) * PITCH;
      seat.name = '候诊椅 · 一体弧面座背';
      // Retain shared seat geometry through spatial batching and streaming.
      seat.userData.keepSeparate = true;
      seat.userData.waitingBenchPart = 'seat';
      seat.castShadow = seat.receiveShadow = true;
      group.add(seat);
      for (const z of [-.10, .13]) rounded(group, beamFinish, seat.position.x,
        .397, z, .28, .047, .044, .009);
      for (const x of [-.145, .145]) cylinder(group, MAT.steel, seat.position.x + x,
        .369, .015, .012, .014, 'y', 10);
    }
    const beam = rounded(group, beamFinish, 0, .344, .015, WIDTH - .045, .075, .075, .012);
    beam.name = '候诊椅 · 独立承重横梁';
    beam.userData.keepSeparate = true;
    beam.userData.waitingBenchPart = 'beam';
    for (const x of [-WIDTH / 2 + .075, WIDTH / 2 - .075]) {
      const leg = new THREE.Mesh(legGeometry(), castAluminium);
      leg.name = '候诊椅 · 金属支腿';
      leg.userData.keepSeparate = true;
      leg.userData.waitingBenchPart = 'leg';
      leg.position.x = x; group.add(leg);
      for (const z of [-.207, .207]) {
        cylinder(group, MAT.rubber, x, .004, z, .026, .008, 'y', 16);
        cylinder(group, castAluminium, x, .014, z, .024, .017, 'y', 16);
      }
    }
    for (const side of [-1, 1]) {
      const x = side * (WIDTH / 2 - .024);
      // Closed, open-centred cast armrests attach directly to the cross beam.
      const arm = tube(group, [[x, .433, .015], [x, .518, .083],
        [x, .609, .165], [x, .659, .168], [x, .683, .094], [x, .683, -.075],
        [x, .659, -.164], [x, .610, -.171], [x, .519, -.087],
        [x, .433, .015]], .019, castAluminium);
      arm.name = '候诊椅 · 开孔金属扶手';
      arm.userData.keepSeparate = true;
      arm.userData.waitingBenchPart = 'armrest';
      rounded(group, castAluminium, x, .387, .015, .044, .105, .10, .014);
    }
    return finishEquipment(group);
  });
}

// Configure complete benches, each with its own beam, legs and end armrests.
// Two units provide six seats without stretching or joining the fixed model.
export function benchRowSize(units = 1) {
  if (!Number.isInteger(units) || units < 1) throw new RangeError('候诊椅数量必须为正整数');
  return [units * WIDTH + (units - 1) * GAP, DEPTH];
}

export function benchRow(units = 1) {
  const [width, depth] = benchRowSize(units), group = new THREE.Group();
  group.name = `三座候诊椅组合 · ${units} 把`;
  group.userData.waitingBenchRow = { units, seats: units * SEATS, width, depth, gap: GAP };
  const model = waitingBench();
  for (let i = 0; i < units; i++) {
    const bench = i === 0 ? model : model.clone(true);
    bench.position.x = (i - (units - 1) / 2) * (WIDTH + GAP);
    group.add(bench);
  }
  return group;
}
