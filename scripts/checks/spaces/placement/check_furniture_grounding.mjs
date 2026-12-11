import { desk } from '../../../../src/models/furniture/desks/office-desk.js';
import { officeChair } from '../../../../src/models/furniture/seating/office-chair.js';
import { sideChair } from '../../../../src/models/furniture/seating/side-chair.js';
import { roundStool } from '../../../../src/models/furniture/seating/round-stool.js';
import { cabinet } from '../../../../src/models/furniture/storage/cabinet.js';
import { instrumentWorkCabinet } from '../../../../src/models/furniture/storage/instrument-work-cabinet.js';
import { shelving } from '../../../../src/models/furniture/storage/shelving.js';
import { lockers } from '../../../../src/models/furniture/storage/lockers.js';
import { hospitalBed } from '../../../../src/models/equipment/medical/beds/hospital-bed.js';
import { stretcher } from '../../../../src/models/equipment/medical/beds/stretcher.js';
import { examBed } from '../../../../src/models/equipment/medical/beds/exam-bed.js';
import { dentalChair } from '../../../../src/models/equipment/medical/exam/dental-chair.js';
import { gynecologyBed } from '../../../../src/models/equipment/medical/beds/gynecology-bed.js';
import { clinicalExamChair } from '../../../../src/models/equipment/medical/exam/clinical-exam-chair.js';
import { slitLamp } from '../../../../src/models/equipment/medical/exam/slit-lamp.js';
import { autorefractor } from '../../../../src/models/equipment/medical/exam/autorefractor.js';
import { labBench } from '../../../../src/models/equipment/medical/lab/lab-bench.js';
import { analyzer } from '../../../../src/models/equipment/medical/lab/analyzer.js';
import { biosafetyCabinet } from '../../../../src/models/equipment/medical/lab/biosafety-cabinet.js';
import { sinkUnit } from '../../../../src/models/sanitary/sink-unit.js';
import { waterDispenser } from '../../../../src/models/fixtures/water-dispenser.js';
import { linenTrolley } from '../../../../src/models/furniture/trolleys/linen-trolley.js';
import { treatmentCart } from '../../../../src/models/equipment/medical/carts/treatment-cart.js';
import { privacyScreen } from '../../../../src/models/fixtures/privacy-screen.js';
import { supplyTrolley } from '../../../../src/models/equipment/medical/carts/supply-trolley.js';
import { seatedToilet } from '../../../../src/models/sanitary/seated-toilet.js';
import { scrubStation as scrubSink } from '../../../../src/models/sanitary/scrub-station.js';
import { dutyBed } from '../../../../src/models/furniture/beds/staff-duty-bed.js';
import { toiletGrabRails } from '../../../../src/models/sanitary/toilet-grab-rails.js';
import { MAT } from '../../../../src/render/materials/palette.js';

// Inspect floor placements before spatial batching removes the individual
// furniture meshes. Ceiling/wall fittings use their own mounting paths.
export async function checkFurnitureGrounding(THREE) {
  const { FLOORS } = await import('../../../../src/data/plan.js');
  const { buildFloorPhases } = await import('../../../../src/scene/floors/assemble.js');
  const result = { floors: [], families: [], supportRays: 0 };
  for (const floor of FLOORS) {
    const build = buildFloorPhases(floor); let step;
    // The fifth phase contains all furnishings and their placement audit,
    // before the final material/spatial batch.
    for (let phase = 0; phase < 5; phase++) step = build.next();
    const items = [];
    step.value.traverse(object => {
      if (object.userData.furnitureClearance) items.push(...object.userData.furnitureClearance.floorItems);
    });
    const grounded = items.filter(item => item.mount === 'floor');
    const gaps = grounded.filter(item => item.low > .008);
    if (gaps.length) throw new Error(`${floor.id}F落地家具悬浮：` + JSON.stringify(gaps));
    if (items.length < 100) throw new Error('全层家具落地检查覆盖不足');
    result.floors.push({ floor: floor.id, items: items.length, grounded: grounded.length,
      mounted: items.length - grounded.length, gaps: gaps.length });
    build.return();
  }
  const accessibleToilet = () => {
    const fixture = seatedToilet();
    fixture.add(toiletGrabRails({ accessible: true }));
    return fixture;
  };
  const factories = {
    desk, officeChair, sideChair, roundStool, cabinet,
    instrumentWorkCabinet, shelving, lockers, hospitalBed, stretcher,
    examBed, dentalChair, gynecologyBed, clinicalExamChair, slitLamp,
    autorefractor, labBench, analyzer, biosafetyCabinet, sinkUnit,
    waterDispenser, linenTrolley, treatmentCart, privacyScreen, supplyTrolley,
    dutyBed, seatedToilet, accessibleToilet, scrubSink,
  };
  for (const [name, create] of Object.entries(factories)) {
    const object = create();
    const bounds = new THREE.Box3().setFromObject(object);
    if (bounds.min.y > .008) throw new Error(`家具缺少接地支撑：${name} / ${bounds.min.y}`);
    result.families.push({ name, bottom: bounds.min.y });
  }
  result.examBeds = checkExamBedSupport(THREE);
  const patientBed = hospitalBed(); patientBed.updateMatrixWorld(true);
  const head = patientBed.getObjectByName('床头板'), foot = patientBed.getObjectByName('床尾板');
  const tops = [head, foot].map(board => new THREE.Box3().setFromObject(board, true).max.y);
  const heightDifference = tops[0] - tops[1];
  if (heightDifference < .05 || heightDifference > .09) throw new Error('普通病床床头板应略高于床尾板');
  for (const [i, board] of [head, foot].entries()) {
    const ray = new THREE.Raycaster(new THREE.Vector3(0, tops[i] - .067, board.position.z - .15), new THREE.Vector3(0, 0, 1), 0, .30);
    if (ray.intersectObject(board, true).length) throw new Error('普通病床的头尾把手须贯通');
  }
  const wheels = patientBed.children.filter(o => o.userData.hospitalCaster);
  if (wheels.length !== 4 || wheels.some(o => Math.abs(new THREE.Box3().setFromObject(o, true).min.y) > .002))
    throw new Error('普通病床四个转向脚轮须实际接地');
  const bench = labBench({ w: 2.65, d: .77 }); bench.updateMatrixWorld(true);
  for (const x of [-.8, 0, .8]) for (const y of [.02, .09, .15, .4, .8]) {
    const hits = new THREE.Raycaster(new THREE.Vector3(x, y, .50), new THREE.Vector3(0, 0, -1), 0, .55)
      .intersectObject(bench, true).filter(hit => !hit.object.material.transparent);
    if (!hits.length) throw new Error('工作台底座/柜身之间仍有悬空断带');
    result.supportRays++;
  }
  return result;
}

// Sample the actual tubes after batching: a grounded bounding box alone did
// not catch the old crossbar floating between the four legs.
export function checkExamBedSupport(THREE) {
  const variants = [{}, { upholstery: MAT.fabricTeal }, { width: .597, length: 1.80 }, { width: .72, length: 1.96 }];
  return variants.map(options => {
    const bed = examBed(options), { width, length } = bed.userData.examBed;
    bed.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(bed, true);
    if (Math.abs(bounds.min.y) > .002 || Math.abs(bounds.max.x - bounds.min.x - width) > .003
      || bounds.max.z - bounds.min.z > length + .003 || bounds.max.z - bounds.min.z < length - .03)
      throw new Error('诊疗床须接地且保持原摆位尺寸：' + JSON.stringify(options));
    const lowFrame = bed.children.filter(object => object.userData.examBedCrossbar || object.userData.examBedSpine);
    let rays = 0;
    const probe = (point, axis, objects = [bed]) => {
      const a = new THREE.Vector3(...point), b = a.clone();
      a[axis] += .035; b[axis] -= .035;
      bed.localToWorld(a); bed.localToWorld(b);
      const direction = b.clone().sub(a), distance = direction.length();
      if (!new THREE.Raycaster(a, direction.normalize(), 0, distance).intersectObjects(objects, true).length)
        throw new Error(`诊疗床支撑存在断点：${width}×${length} / ${point}`);
      rays++;
    };
    for (const x of [-.283, .283]) for (const z of [-.71, .71]) {
      for (let y = .01; y < .69; y += .006) probe([x, y, z], 'x');
    }
    for (const z of [-.71, .71]) {
      for (let x = -.282; x <= .282; x += .006) probe([x, .202, z], 'y', lowFrame);
    }
    for (let z = -.709; z <= .709; z += .006) probe([0, .202, z], 'y', lowFrame);
    return { width, length, upholstered: Boolean(options.upholstery), rays };
  });
}
