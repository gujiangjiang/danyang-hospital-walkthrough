// Inspect floor placements before spatial batching removes the individual
// furniture meshes. Ceiling/wall fittings use their own mounting paths.
export async function checkFurnitureGrounding(THREE) {
  const { FLOORS } = await import('../src/plan.js');
  const { buildFloorPhases } = await import('../src/building.js');
  const props = await import('../src/props.js');
  const { dutyBed } = await import('../src/staff-furniture.js');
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
  for (const name of ['desk', 'officeChair', 'sideChair', 'roundStool', 'cabinet', 'instrumentWorkCabinet',
    'shelving', 'lockers', 'hospitalBed', 'stretcher', 'examBed', 'dentalChair', 'gynecologyBed',
    'clinicalExamChair', 'slitLamp', 'autorefractor', 'labBench', 'analyzer', 'biosafetyCabinet',
    'sinkUnit', 'waterDispenser', 'linenTrolley', 'medCart', 'privacyScreen', 'supplyTrolley', 'dutyBed',
    'seatedToilet', 'accessibleToilet', 'scrubSink']) {
    const object = name === 'dutyBed' ? dutyBed() : props[name]();
    const bounds = new THREE.Box3().setFromObject(object);
    if (bounds.min.y > .008) throw new Error(`家具缺少接地支撑：${name} / ${bounds.min.y}`);
    result.families.push({ name, bottom: bounds.min.y });
  }
  const bench = props.labBench({ w: 2.65, d: .77 }); bench.updateMatrixWorld(true);
  for (const x of [-.8, 0, .8]) for (const y of [.02, .09, .15, .4, .8]) {
    const hits = new THREE.Raycaster(new THREE.Vector3(x, y, .50), new THREE.Vector3(0, 0, -1), 0, .55)
      .intersectObject(bench, true).filter(hit => !hit.object.material.transparent);
    if (!hits.length) throw new Error('工作台底座/柜身之间仍有悬空断带');
    result.supportRays++;
  }
  return result;
}
