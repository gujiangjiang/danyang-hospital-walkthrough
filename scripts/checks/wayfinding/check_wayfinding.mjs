// Check the installed gateway boards, including batched printed faces, from
// walkable visitor positions with the actual doors closed and fully open.
export function checkAreaGateSigns(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const expected = new Map([
    ['1:hall-clinics', ['急诊诊室 · 医技 · 药房', '急救大厅 · 挂号收费']],
    ['1:hall-inpatient', ['内科住院部 · 病员电梯', '急救大厅 · 挂号收费']],
    ['1:hall-resuscitation', ['抢救大厅 · 抢救观察', '急救大厅 · 挂号收费']],
    ['1:inpatient-entry', ['急救平台 · 急诊大厅', '内科住院部 · 探视门厅']],
    ['1:north-inpatient', ['住院部 · 病员电梯', '急诊医技 · 急诊电梯']],
    ['1:imaging-east', ['急诊医技 · CT / DR', '病员电梯 · 住院部']],
    ['1:campus-northeast', ['门诊大楼方向指引', '急诊医技 · 病员电梯']],
    ['1:campus-northwest', ['西北门院区方向指引', '急诊药房 · 急诊电梯']],
    ['2:lift-infusion', ['输液区 · 急诊手术', '病员电梯厅']],
    ['2:west-infusion', ['输液区 · 护士站', '急诊电梯 · 急诊手术']],
    ['2:surgery', ['急诊手术室', '急诊电梯 · 输液区']],
    ['2:lab', ['急诊检验 · 检验大厅', '输液区 · 病员电梯']],
    ['2:dsa', ['DSA · 介入检查', '急诊电梯 · 输液区']],
    ['3:lift-ward', ['急诊病房 · 护士站', '病员电梯厅']],
    ['3:eicu', ['EICU · 急诊重症监护', '急诊电梯 · 病房']],
    ['3:eicu-preparation', ['EICU · 医护准备', '急诊电梯 · 病房']],
  ]);
  let signs = 0, raySamples = 0, doorStates = 0;
  const viewpoints = [], seen = new Set();
  const closeDoors = () => {
    for (const b of h.built) for (const door of b.doors) { door.hold = 0; door.update(10, null, 'manual'); }
    h.scene.updateMatrixWorld(true);
  };
  closeDoors();
  for (const b of h.built) {
    const boards = [];
    b.group.traverse(o => { if (o.userData.areaGate) boards.push(o); });
    for (const board of boards) {
      const tag = board.userData.areaGate, key = b.floor.id + ':' + tag.id;
      const titles = expected.get(key), index = tag.side > 0 ? 0 : 1;
      const lift = ['lift-infusion', 'lift-ward'].includes(tag.id);
      const turn = lift && index === 1;
      assert(titles && tag.title === titles[index] && tag.back.title === titles[turn ? index : 1 - index],
        'Wrong gateway destination or return: ' + key);
      assert(!seen.has(key + ':' + tag.side), 'Duplicate gateway sign: ' + key);
      seen.add(key + ':' + tag.side);
      assert(board.userData.hanging.category === 'direction' && tag.suspended, 'Gateway board must be a suspended direction sign');
      assert(board.userData.sign.width >= 1.35, 'Gateway title is too narrow: ' + key);
      const at = b.floor.doors.find(d => Math.hypot((d.a[0] + d.b[0]) / 2 - tag.at[0],
        (d.a[1] + d.b[1]) / 2 - tag.at[1]) < .02);
      assert(at, 'Gateway no longer matches an original CAD door: ' + key);
      const high = at.height ?? (at.type === 'entrance' ? 2.10 : Math.hypot(at.b[0] - at.a[0], at.b[1] - at.a[1]) > 1.56 ? 2.30 : 2.22);
      assert(board.position.y - board.userData.sign.height / 2 - high >= .10, 'Gateway board intrudes into a moving leaf: ' + key);
      const [nx, nz] = tag.normal;
      if (turn) {
        const { corridor } = board.userData.hanging;
        assert(corridor?.axis === 'z' && board.getWorldDirection(new THREE.Vector3()).x < -.999
          && Math.abs(board.position.z - corridor.middle) < .001 && Math.abs(board.position.x - tag.at[0]) <= .5
          && board.position.z > tag.at[1] && tag.arrow === 'arrow-left' && tag.back.arrow === 'arrow-right',
        'Lift turn sign must span the corridor and point both faces into the same doorway: ' + key);
      } else {
        assert(Math.abs((board.position.x - tag.at[0]) * nz - (board.position.z - tag.at[1]) * nx) < .001,
          'Gateway board is not centred on its threshold: ' + key);
      }
      const expectedArrow = lift && index === 0
        || ['lab','dsa'].includes(tag.id) && index === 1 ? 'arrow-right' : 'arrow-up';
      if (!turn) assert(tag.arrow === expectedArrow, 'Gateway turn points the wrong way: ' + key);
      const visible = (from, face) => {
        for (const x of [-.42, 0, .42]) for (const y of [-.12, .12]) {
          const target = board.localToWorld(new THREE.Vector3(board.userData.sign.width * x, y, face * .021));
          const hit = new THREE.Raycaster(from, target.clone().sub(from).normalize(), 0, from.distanceTo(target) + .02)
            .intersectObject(b.group, true)[0];
          if (!hit || hit.point.distanceTo(target) > .004) return false;
          raySamples++;
        }
        return true;
      };
      const findApproach = face => {
        const distances = turn ? [3.2, 2.4, 1.8] : [1.3, 1.8, 2.4, .9];
        const shifts = turn ? [0, -.2, .2] : [0, -.4, .4, -.8, .8, 1.2, -1.2];
        for (const distance of distances) for (const shift of shifts) {
          const from = new THREE.Vector3(board.position.x + nx * distance * face + nz * shift, b.floor.y + 1.67,
            board.position.z + nz * distance * face - nx * shift);
          if (b.collision.clear(from.x, from.z, .235, false) && visible(from, face)) return from;
        }
        throw new Error('No walkable approach can read the complete gateway face with the door closed: ' + key + '/' + face);
      };
      const approaches = (turn ? [1, -1] : [1]).map(face => ({ face, from: findApproach(face) }));
      viewpoints.push({ floor: b.floor.id, id: tag.id, side: tag.side, title: tag.title,
        position: approaches[0].from.toArray(), lookAt: board.getWorldPosition(new THREE.Vector3()).toArray() });
      // Real moving assemblies must remain clear at both half-open and open.
      const door = b.doors.find(d => Math.hypot(d.x - tag.at[0], d.z - tag.at[1]) < .02);
      assert(door, 'Missing interactive gateway door: ' + key);
      for (const dt of [.19, .40]) {
        door.activate(); door.update(dt, null, 'manual'); h.scene.updateMatrixWorld(true);
        assert(approaches.every(({ from, face }) => visible(from, face)), 'Moving door hides the gateway board: ' + key);
        doorStates++;
      }
      closeDoors();
      signs++;
    }
  }
  for (const key of expected.keys()) for (const side of /hall-clinics|north-inpatient|imaging-east|lift-infusion|lift-ward/.test(key) ? [1, -1] : [1])
    assert(seen.has(key + ':' + side), 'Missing gateway approach: ' + key + '/' + side);
  assert(signs === 21 && doorStates === 42, 'Wrong gateway or moving-door coverage');
  return { thresholds: expected.size, signs, doorStates, raySamples, viewpoints };
}

// Review purpose and approach, not just empty mounting space. Each green
// board needs a public location and at least one full readable approach.
export function checkDirectionPlacement(h, THREE, inPolygon) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  let signs = 0, transverse = 0, sightRays = 0;
  const viewpoints = [];
  for (const b of h.built) {
    const publicRooms = b.floor.districts.filter(r => r.poly
      && ['hall','inpatient','corridor','waiting','lift','infusion'].includes(r.kind));
    const clinicalRooms = b.floor.districts.filter(r => r.poly
      && ['or','dsa','scrub','ct','dr','control','resus','lab','ward','clinic','ecg','dental','ultrasound','treatment','pharmacy'].includes(r.kind));
    const publicAt = (x, z) => !clinicalRooms.some(r => inPolygon(r.poly, x, z))
      || publicRooms.some(r => inPolygon(r.poly, x, z));
    const boards = [];
    b.group.traverse(o => { if (o.userData.hanging?.category === 'direction') boards.push(o); });
    for (const board of boards) {
      const { corridor } = board.userData.hanging, { width } = board.userData.sign;
      assert(publicAt(board.position.x, board.position.z), '指路牌不得悬挂于诊疗室内：' + board.name);
      if (corridor) {
        const across = Math.abs(corridor.axis === 'x' ? Math.cos(board.rotation.y) : Math.sin(board.rotation.y));
        assert(across > .985, '走廊指路牌必须横跨走道并正对通行来向：' + board.name);
        transverse++;
      }
      const normal = board.getWorldDirection(new THREE.Vector3());
      let approach;
      for (const side of [1, -1]) {
        for (const distance of [2.4, 1.8, 3.2, 1.3, 4]) for (const offset of [0, -.3, .3, -.6, .6]) {
          if (approach) break;
          const from = board.getWorldPosition(new THREE.Vector3()).addScaledVector(normal, distance * side);
          from.x += normal.z * offset; from.z -= normal.x * offset; from.y = b.floor.y + 1.67;
          if (!publicAt(from.x, from.z) || !b.collision.clear(from.x, from.z, .235, false)) continue;
          let visible = true;
          for (const x of [-.42, 0, .42]) for (const y of [-.12, .12]) {
            const target = board.localToWorld(new THREE.Vector3(x * width, y, side * .021));
            const hit = new THREE.Raycaster(from, target.clone().sub(from).normalize(), 0, from.distanceTo(target) + .01)
              .intersectObject(b.group, true)[0];
            if (!hit || hit.point.distanceTo(target) > .004) { visible = false; break; }
          }
          if (visible) { approach = { side, position: from.toArray() }; sightRays += 6; }
        }
      }
      assert(approach, '指路牌缺少可站立且能看全牌面的公共来向：' + board.name);
      viewpoints.push({ floor: b.floor.id, title: board.name, ...approach,
        lookAt: board.getWorldPosition(new THREE.Vector3()).toArray() });
      signs++;
    }
  }
  assert(signs === 35 && transverse === 14, '指路牌及横跨走道牌数量不符');
  return { signs, transverse, sightRays, viewpoints };
}
