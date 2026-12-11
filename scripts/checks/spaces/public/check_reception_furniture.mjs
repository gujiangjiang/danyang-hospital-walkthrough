import { wheelchair } from '../../../../src/models/equipment/medical/mobility/wheelchair.js';
import { finish } from '../../../../src/render/materials/finishes.js';
import { MAT } from '../../../../src/render/materials/palette.js';
import { ceilingFittings, ceilingZoneAt } from '../../../../src/building/ceilings/layout.js';
import { rectangle } from '../../../../src/scene/spatial/polygons.js';
import { footprintsOverlap } from '../../../../src/scene/spatial/opening-clearance.js';
import { isTriageCurtainWindow } from '../../../../src/data/triage-curtain-wall.js';

export function checkReceptionFurniture(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const vec = (x, y, z) => new THREE.Vector3(x, y, z);
  const cast = (object, from, direction, length) => new THREE.Raycaster(from, direction, 0, length)
    .intersectObject(object, true);
  const opaque = hit => !hit.object.material.transparent;
  const heightAt = (counter, x, z) => cast(counter, counter.localToWorld(vec(x, 1.5, z)), vec(0, -1, 0), 1)
    .find(opaque)?.point.y - counter.getWorldPosition(vec()).y;
  const frontHit = (counter, x, y, z, direction) => cast(counter, counter.localToWorld(vec(x, y, z)),
    counter.getWorldDirection(vec()).multiplyScalar(direction), .42).find(opaque);
  const counterRay = (root, counter, origin, axis, length = .23) => cast(root, counter.localToWorld(vec(...origin)),
    vec(...axis).applyQuaternion(counter.getWorldQuaternion(new THREE.Quaternion())), length);
  const near = (actual, expected) => Math.abs(actual - expected) < .008;
  const result = { nurseStations: 0, finishedEnds: 0, highReturns: 0, wallJoints: 0, kneePaths: 0, shelfPaths: 0,
    triageCorners: 0, patientDevices: 0, triageWindowPaths: 0, kiosks: 0, inpatientKiosks: 0,
    inpatientSeats: 0, wheelchairs: 0 };

  h.scene.updateMatrixWorld(true);
  const stations = [[1, '抢救大厅', 2, 5.31, 2.10, 1.60], [3, 'EICU', 2, 4.686, 1.96, 1.316],
    [3, '急诊病房', 4, 6.482, 2.68, .72, [1, 2.701]]];
  for (const [floor, unit, expectedSeats, length, bendStart, returnEnd, wallJoin] of stations) {
    const scene = h.built[floor - 1].group;
    const counter = scene.getObjectByName(`${unit} · 护士站工作台`);
    assert(counter, `${unit}缺少护士站工作台`);
    const tops = Array.from({ length: 19 }, (_, i) => heightAt(counter, .21 + i * (length - .42) / 18, -.13));
    assert(near(tops[0], .99) && near(tops.at(-1), .76) && tops.slice(1).every((y, i) => y <= tops[i] + .008),
      `${unit}须从高端一次过渡到低端`);
    const crest = heightAt(counter, bendStart + .03, -.13);
    const foot = heightAt(counter, bendStart + .45, -.13);
    assert(crest > .986 && crest < .9898 && foot > .7602 && foot < .764, `${unit}过渡弧线两端须平顺接入平台`);
    for (const x of [.21, length / 2, length - .21])
      for (const [y, material] of [[.025, MAT.wardrobePlinth], [.104, MAT.wardrobePlinth], [.106, finish.panel]])
        assert(frontHit(counter, x, y, .075, -1)?.object.material === material, `${unit}的落地踢脚须与墙面105毫米高度一致`);
    for (const [x, side, height] of [[0, -1, .99], [length, 1, .76]]) {
      const sideHit = (depth, y) => counterRay(counter, counter, [x + side * .06, y, -depth], [-side, 0, 0]).find(opaque);
      for (const depth of [.145, .28, .57])
        assert(Math.abs(sideHit(depth, .36)?.distance - .06) < .002, `${unit}侧面包边须从转角连续延伸`);
      assert(Math.abs(sideHit(.46, .026)?.distance - .069) < .002, `${unit}侧面踢脚须连续落地`);
      assert([.23, .52].every(depth => sideHit(depth, height - .053)?.object.material === finish.teal),
        `${unit}侧面须延续青绿收边`);
      result.finishedEnds++;
    }
    const upperReturn = [[.039, -.049], [.15, -.23], [.15, -.46], [.15, -returnEnd + .025]];
    assert(upperReturn.every(([x, z]) => near(heightAt(counter, x, z), .99)), `${unit}高台须连续转入短边`);
    for (const y of [.83, .91]) {
      const hit = counterRay(counter, counter, [.39, y, -.54], [-1, 0, 0], .42).find(opaque);
      assert(hit?.distance > .34 && hit.distance < .37, `${unit}高台回折下方须保留收纳净空`);
      result.shelfPaths++;
    }
    result.highReturns++;
    if (wallJoin) {
      const [side, depth] = wallJoin;
      const x = (side < 0 ? 0 : length) - side * .021;
      const height = side < 0 ? .99 : .76;
      for (const y of [.025, .46, height - .056]) {
        const casing = counterRay(counter, counter, [x, y, -depth - .08], [0, 0, 1]).find(opaque);
        const wall = counterRay(scene, counter, [x, y, -depth + .08], [0, 0, -1]).find(hit => {
          if (!opaque(hit)) return false;
          for (let node = hit.object; node; node = node.parent) if (node === counter) return false;
          return true;
        });
        assert(casing && wall && casing.point.distanceTo(wall.point) < .003, `${unit}外包边须接到墙面`);
      }
      assert(near(heightAt(counter, x, -depth + .003), height), `${unit}靠墙端的外缘须有台面收口`);
      result.wallJoints++;
    }
    if (unit === 'EICU') {
      // 建筑16: stop at the solid furniture line, clear of the dashed opening and the glazed sill.
      const bounds = new THREE.Box3().setFromObject(counter, true);
      const opening = 5.690 - bounds.max.x;
      assert(near(opening, .800) && bounds.max.z <= 27.210 && bounds.max.z > 27.20,
        'EICU 台柜须留出北端 800 mm 出入口，并在治疗室窗台前收口');
      for (let i = 0; i <= 30; i++) {
        assert(h.built[2].collision.clear(5.285, 21.84 + i * .05, .235, false), 'EICU 护士站北端柜口须可步行进入');
      }
      result.eicuOpening = +opening.toFixed(3);
    }
    for (const x of [.35, .52]) for (const y of [.84, .91]) {
      const hit = frontHit(counter, x, y, -.37, 1);
      assert(hit?.distance > .29 && hit.distance < .34, `${unit}高台下必须能从内侧伸入收纳格`);
      result.shelfPaths++;
    }
    const seats = [];
    scene.traverse(o => { if (o.name === `${unit} · 护士站工位椅`) seats.push(o); });
    assert(seats.length === expectedSeats, `${unit}缺少原有工位椅`);
    for (const seat of seats) {
      for (const x of [-.28, 0, .28]) for (const y of [.15, .45, .68]) {
        const from = seat.localToWorld(vec(x, y, .27));
        assert(!cast(counter, from, seat.getWorldDirection(vec()), .54).some(opaque),
          `${unit}护士站工位腿部空间被柜体占用`);
        result.kneePaths++;
      }
    }
    result.nurseStations++;
  }

  const first = h.built[0].group;
  result.triage = checkTriageCounter(h, THREE);
  result.triageBackdrop = checkTriageBackdrop(h, THREE);
  result.triageCorners = result.triage.corners;
  result.patientDevices = result.triage.patientDevices;

  const diagonal = Math.SQRT1_2, normal = vec(diagonal, 0, diagonal);
  // Start behind the new decorative screen and its mounted identity. Their
  // appearance and clearance are checked separately by checkTriageBackdrop.
  const throughWindow = (offset, y, length) => cast(first,
    vec(26.263 + offset * diagonal, y, 42.434 - offset * diagonal).addScaledVector(normal, -.5), normal, length);
  for (const offset of [-.42, .42]) for (const y of [1.65, 1.93, 2.28, 2.82, 3.10]) {
    const hits = throughWindow(offset, y, .80);
    assert(hits.filter(hit => hit.object.userData.architecturalGlass).length === 1
      && hits.some(hit => hit.object.userData.architecturalGlass?.kind === 'curtain-wall') && !hits.some(opaque),
      '磨砂装饰背景后方须保留唯一外层幕墙玻璃，原窗洞不能被新增实墙或背板堵住');
    result.triageWindowPaths++;
  }
  for (const y of [1.20, 1.45, 2.82, 3.10]) {
    const aboveSill = vec(26.263, y, 42.434).addScaledVector(normal, -.60);
    assert(!cast(first, aboveSill, normal, .32).some(opaque),
      '磨砂装饰面后方的大理石窗台上方至吊顶须保留原窗洞');
  }
  const backdropPlane = vec(26.263, 0, 42.434).addScaledVector(normal, -.85);
  assert(!h.built[0].collision.clear(backdropPlane.x, backdropPlane.z, .02, false),
    '整面磨砂玻璃须有独立薄层碰撞，不能穿过新背景面');

  first.traverse(o => {
    if (o.name.startsWith('探视门厅 · ') && o.userData.waitingBenchRow) {
      assert(o.children.filter(bench => bench.userData.waitingBench?.seats === 3).length === 2,
        '探视门厅每处候诊须有两把独立三座椅');
      result.inpatientSeats += o.userData.waitingBenchRow.seats;
    }
    if (o.name !== '自助服务终端') return;
    const screen = o.getObjectByName('自助终端 · 竖屏');
    const logo = o.getObjectByName('丹阳市人民医院院徽');
    const name = o.getObjectByName('自助终端 · 丹阳市人民医院');
    assert(screen?.geometry.parameters.height > screen?.geometry.parameters.width && logo && name
      && logo.position.y < .8 && name.position.y < logo.position.y, '自助终端须有竖屏及下部院徽与院名');
    const model = o.clone();
    model.rotation.y = 0;
    const bounds = new THREE.Box3().setFromObject(model, true);
    assert(near(bounds.min.y, 0) && bounds.max.x - bounds.min.x < .61 && bounds.max.z - bounds.min.z < .53,
      '自助终端须落地且不超出原停放范围');
    result.kiosks++;
    if (o.userData.selfKiosk?.area === '住院部门厅') {
      assert(h.built[0].collision.clear(o.position.x + .68 * Math.sin(o.rotation.y),
        o.position.z + .68 * Math.cos(o.rotation.y), .235, false), '自助终端前方须有可站立空间');
      result.inpatientKiosks++;
    }
  });
  assert(result.kiosks === 9 && result.inpatientKiosks === 5, '急诊4台、探视门厅5台自助终端须全部落位');
  assert(result.inpatientSeats === 24, '探视门厅西北两排及南侧两处合计应有24席');

  const model = wheelchair();
  const bounds = new THREE.Box3().setFromObject(model);
  const axle = new THREE.Box3().setFromObject(model.getObjectByName('轮椅 · 后轮轴'));
  assert(bounds.max.x - bounds.min.x < .64 && near(bounds.min.y, 0)
    && axle.min.x > bounds.min.x + .02 && axle.max.x < bounds.max.x - .02, '轮椅后轴须收在后轮内，轮胎须落地');
  for (const b of h.built) b.group.traverse(o => { if (o.name === '轮椅') result.wheelchairs++; });
  assert(result.wheelchairs === 3, '原轮椅停放点须使用修正后的模型');
  result.guideCounter = checkGuideCounter(h, THREE);
  result.guideHeader = checkGuideHeader(h, THREE);
  result.triageHeader = checkTriageHeader(h, THREE);
  return result;
}

export function checkTriageBackdrop(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const world = h.built[0], scene = world.group;
  scene.updateWorldMatrix(true, true);
  const backdrop = scene.getObjectByName('预检分诊 · 磨砂玻璃背景墙');
  const display = scene.getObjectByName('分诊叫号屏 · 消防柜上方下倾壁挂');
  assert(backdrop && display, '分诊磨砂背景墙和左侧壁挂叫号屏须同时加载');
  const glass = backdrop.getObjectByName('预检分诊 · 整面磨砂玻璃');
  const subtitle = backdrop.getObjectByName('急诊部 · 立体副标题');
  const vec = (x, y, z) => new THREE.Vector3(x, y, z);
  assert(glass?.material.transmission > .4 && glass.material.roughness > .5
    && Math.abs(glass.scale.x - 3.192) < .001 && Math.abs(glass.scale.y - 3.021) < .001,
  '背景磨砂玻璃须位于金属收边围成的净开口内，保留连续透光面');
  const boundsInBackdrop = object => {
    object.geometry.computeBoundingBox();
    return object.geometry.boundingBox.clone().applyMatrix4(object.matrix);
  };
  const glassBounds = boundsInBackdrop(glass);
  const trimNames = ['左侧竖向', '右侧竖向', '底部横向', '顶部横向'];
  const trimClearances = trimNames.map(name => {
    const trim = backdrop.getObjectByName(`分诊磨砂玻璃 · ${name}金属收边`);
    assert(trim?.userData.triageBackdropTrim && trim.userData.keepSeparate,
      `${name}金属收边须独立收口，避免合批掩盖构造接缝`);
    const trimBounds = boundsInBackdrop(trim);
    assert(!glassBounds.intersectsBox(trimBounds), `${name}金属收边不得与磨砂玻璃实体相交或共面`);
    return name.includes('竖向')
      ? Math.max(trimBounds.min.x - glassBounds.max.x, glassBounds.min.x - trimBounds.max.x)
      : Math.max(trimBounds.min.y - glassBounds.max.y, glassBounds.min.y - trimBounds.max.y);
  });
  assert(trimClearances.every(gap => gap > .0008 && gap < .0012),
    '玻璃与四周金属收边须保留约1毫米互不相交的净隙');
  for (let i = 0; i < trimNames.length; i++) for (let j = i + 1; j < trimNames.length; j++) {
    const first = backdrop.getObjectByName(`分诊磨砂玻璃 · ${trimNames[i]}金属收边`);
    const second = backdrop.getObjectByName(`分诊磨砂玻璃 · ${trimNames[j]}金属收边`);
    assert(!boundsInBackdrop(first).intersectsBox(boundsInBackdrop(second)),
      '四件金属收边在角部不得互相交叠或共面');
  }
  let edgeRays = 0;
  for (const [side, trimName] of [['左', '左侧竖向'], ['右', '右侧竖向']]) {
    const trim = backdrop.getObjectByName(`分诊磨砂玻璃 · ${trimName}金属收边`);
    const x = side === '左' ? -2 : 2;
    const y = (glassBounds.min.y + glassBounds.max.y) / 2;
    const from = backdrop.localToWorld(vec(x, y, .012));
    const direction = vec(side === '左' ? 1 : -1, 0, 0).transformDirection(backdrop.matrixWorld);
    const hits = new THREE.Raycaster(from, direction, 0, .5).intersectObjects([trim, glass], false);
    const trimHit = hits.find(hit => hit.object === trim), glassHit = hits.find(hit => hit.object === glass);
    assert(trimHit && glassHit && glassHit.distance > trimHit.distance + .018
      && glassHit.distance - trimHit.distance < .021,
    `${side}侧掠射须依次遇到独立金属收边和玻璃侧面，不能出现重叠面`);
    edgeRays++;
  }
  assert(subtitle?.geometry.type === 'ExtrudeGeometry' && !subtitle.material.transparent,
    '急诊部须使用不透明实体字模，不能再使用平面画布');
  subtitle.geometry.computeBoundingBox();
  const glyphHeight = subtitle.geometry.boundingBox.max.y - subtitle.geometry.boundingBox.min.y;
  const subtitleDepth = subtitle.geometry.boundingBox.max.z - subtitle.geometry.boundingBox.min.z;
  const hospitalName = backdrop.getObjectByName('丹阳市人民医院');
  const nameBounds = new THREE.Box3().setFromObject(hospitalName);
  assert(glyphHeight > .12 && glyphHeight < .145 && glyphHeight < nameBounds.max.y - nameBounds.min.y
    && subtitleDepth >= .019 && subtitleDepth <= .023,
    '急诊部三字须保持约13厘米字高并有至少19毫米的连续实体厚度，且小于院名');
  assert(subtitle.material.color.equals(hospitalName.material.color)
    && subtitle.material.roughness === hospitalName.material.roughness
    && subtitle.material.metalness === hospitalName.material.metalness,
    '立体副标题须沿用院名的深绿色及表面材质');
  assert(subtitle.userData.textLayout.text === '急诊部' && Math.abs(subtitle.position.x) < .001
    && Math.abs(subtitle.position.y - 1.80) < .001,
    '背景副标题仅显示居中的实体字急诊部，避免与预检分诊吊牌重复');
  const meshes = [];
  scene.traverseVisible(o => { if (o.isMesh) meshes.push(o); });
  const cast = (root, x, y, z = .5) => new THREE.Raycaster(root.localToWorld(vec(x, y, z)),
    vec(0, 0, -1).transformDirection(root.matrixWorld), 0, .7).intersectObjects(meshes, false);
  let glassRays = 0, collisionSamples = 0, screenRays = 0, wallRays = 0, signRays = 0;
  for (const x of [-1.45, -.85, .85, 1.45]) for (const y of [1.2, 1.6, 2.2, 2.65]) {
    assert(cast(backdrop, x, y)[0]?.object === glass, '磨砂背景须连续完整，不能留出原有窗形孔洞或小屏幕');
    glassRays++;
  }
  for (const x of [-.7, 0, .7]) {
    const blocked = backdrop.localToWorld(vec(x, 0, .02)), clear = backdrop.localToWorld(vec(x, 0, .35));
    assert(!world.collision.clear(blocked.x, blocked.z, .02, false)
      && world.collision.clear(clear.x, clear.z, .02, false), '碰撞须贴合薄玻璃，并保留工位后方净空');
    collisionSamples++;
  }
  for (const object of [subtitle, backdrop.getObjectByName('丹阳市人民医院')]) {
    assert(object, '院名与副标题须分别保留');
    const local = object.position;
    assert([-.04, 0, .04].some(dx => cast(backdrop, local.x + dx, local.y, .5).some(hit => hit.object === object)),
      '院名与副标题不能被背景玻璃遮住');
    signRays++;
  }
  const rear = backdrop.getObjectByName('预检分诊 · 磨砂背景窗外标识');
  const window = world.floor.windows.find(window => isTriageCurtainWindow(world.floor, window));
  assert(rear && window, '磨砂背景须保留朝窗外的同款标识及原有窗洞');
  const openingCentre = backdrop.worldToLocal(vec((window.a[0] + window.b[0]) / 2, 0,
    (window.a[1] + window.b[1]) / 2));
  const windowWidth = Math.hypot(window.b[0] - window.a[0], window.b[1] - window.a[1]);
  const rearName = rear.getObjectByName('丹阳市人民医院');
  const rearSubtitle = rear.getObjectByName('急诊部 · 立体副标题');
  for (const front of [hospitalName, subtitle, backdrop.getObjectByName('丹阳市人民医院院徽')]) {
    const back = rear.getObjectByName(front.name);
    assert(back && back.position.distanceTo(front.position) < .001 && back.scale.distanceTo(front.scale) < .001,
      '两面标识须保留相同的尺寸与相对间距');
  }
  assert(Math.abs(rear.position.x - openingCentre.x) < .001 && Math.abs(rear.position.y - .04) < .001,
    '窗外标识须按原窗洞居中，整体上移4厘米避开横框');
  assert(rearName.getWorldDirection(vec()).dot(hospitalName.getWorldDirection(vec())) < -.999,
    '背面文字须朝窗外正向显示');
  const rearBounds = new THREE.Box3().setFromObject(rearName);
  const rearHeight = rearBounds.max.y - rearBounds.min.y;
  rearName.geometry.computeBoundingBox();
  const nameWidth = rearName.geometry.boundingBox.max.x - rearName.geometry.boundingBox.min.x;
  const sideGap = (windowWidth - nameWidth) / 2;
  assert(sideGap > .05 && Math.abs(rearHeight - (nameBounds.max.y - nameBounds.min.y)) < .001
    && rearName.material.color.equals(hospitalName.material.color)
    && rearSubtitle.userData.textLayout.text === '急诊部'
    && rearSubtitle.geometry.type === 'ExtrudeGeometry' && !rearSubtitle.material.transparent
    && rearSubtitle.material.color.equals(subtitle.material.color)
    && Math.abs(rearSubtitle.userData.textLayout.height - subtitle.userData.textLayout.height) < .001
    && Math.abs(rearSubtitle.userData.textLayout.depth - subtitle.userData.textLayout.depth) < .001,
  '窗外院名须沿用正面字高和颜色，完整落在原窗洞内，两侧各留至少5厘米；立体副标题尺寸须一致');
  let rearSignRays = 0;
  for (const object of [rearName, rearSubtitle]) {
    const local = object.position;
    assert([-.04, 0, .04].some(dx => {
      const hits = cast(rear, local.x + dx, local.y, .28);
      const index = hits.findIndex(hit => hit.object === object);
      return index >= 0 && !hits.slice(0, index).some(hit => !hit.object.material.transparent
        || hit.object.userData.triageBackdropGlass);
    }), '窗外标识须位于磨砂玻璃外侧，不能被玻璃或自身构件挡住');
    rearSignRays++;
  }
  let cabinet;
  scene.traverse(o => { if (o.userData.fireSafety?.id === 'F1-H10') cabinet = o; });
  assert(cabinet, '叫号屏下方原消防柜须保留');
  const cabinetTop = cabinet.getWorldPosition(vec()).y + 1.96;
  const casing = display.getObjectByName('壁挂显示器 · 机身外壳');
  const plate = display.getObjectByName('壁挂显示器 · 墙面安装底板');
  const face = display.getObjectByName('壁挂叫号屏 · 16比9显示面');
  assert(casing && plate && face, '壁挂屏须保留实际机身、安装底板和显示面');
  const bounds = new THREE.Box3().setFromObject(casing);
  const leftGap = bounds.min.z - 39.722, rightGap = 41.051 - bounds.max.z;
  const cabinetGap = bounds.min.y - cabinetTop, ceilingGap = world.floor.ceiling - bounds.max.y;
  assert(leftGap >= .05 && leftGap <= .10 && rightGap >= .05 && rightGap <= .10,
    '屏幕须落在左柱与斜墙交界之间，两侧各留5至10厘米');
  assert(Math.abs(cabinetGap - .27039) < .003 && Math.abs(ceilingGap - .27039) < .003,
    '壁挂屏须在柜顶与吊顶之间居中，倾斜后上下各留约27厘米');
  assert(Math.abs(face.scale.x - 1.144) < .001 && Math.abs(face.scale.x / face.scale.y - 16 / 9) < .001,
    '放大后的壁挂屏须保持16:9，不能拉伸画面');
  const normal = face.getWorldDirection(vec());
  assert(Math.abs(normal.y + Math.sin(Math.PI / 18)) < .001, '屏幕须朝下倾斜10度');
  casing.geometry.computeBoundingBox();
  const localBounds = casing.geometry.boundingBox, corners = [];
  for (const x of [localBounds.min.x, localBounds.max.x])
    for (const y of [localBounds.min.y, localBounds.max.y])
      for (const z of [localBounds.min.z, localBounds.max.z])
        corners.push(display.worldToLocal(casing.localToWorld(vec(x, y, z))));
  const rearClearance = Math.min(...corners.map(point => point.z));
  const frontProjection = Math.max(...corners.map(point => point.z));
  assert(rearClearance > .025 && frontProjection < .21,
    '倾斜机身须完整留在墙外，后缘不入墙，前缘出挑不超过21厘米');
  assert(Math.abs(plate.position.z - .007) < .001, '壁挂底板须贴合实际墙面');
  for (const x of [-.5, -.25, 0, .25, .5]) for (const y of [-.24, 0, .24]) {
    const first = cast(face.parent, x, y)[0];
    assert(first?.object === face && Math.abs(first.distance - (.5 - face.position.z)) < .002,
      '下倾屏幕整个显示面须可见，不能被边框或墙柱挡住');
    screenRays++;
  }
  // Start behind the tilted casing and filter its wall plate to inspect the
  // finished wall itself, including the former inset display opening.
  for (const x of [-.4, 0, .4]) for (const y of [-.2, 0, .2]) {
    const first = cast(display, x, y, .025).find(hit => hit.object !== plate);
    assert(first?.object.material === MAT.wall && Math.abs(first.distance - .025) < .002,
      '壁挂屏后方须恢复连续墙饰面，不能残留旧嵌屏槽口');
    wallRays++;
  }
  return { glassRays, collisionSamples, signRays, glyphHeight, subtitleDepth, screenRays, wallRays,
    glassSize: glass.scale.toArray(), trimClearances, edgeRays,
    rear: { nameWidth, windowWidth, sideGap, shiftY: rear.position.y, signRays: rearSignRays },
    leftGap, rightGap, cabinetGap, ceilingGap, rearClearance, frontProjection,
    tiltDegrees: THREE.MathUtils.radToDeg(Math.asin(-normal.y)) };
}

export function checkGuideHeader(h, THREE) {
  return checkReceptionHeader(h, THREE, '导医');
}

export function checkTriageHeader(h, THREE) {
  return checkReceptionHeader(h, THREE, '预检分诊');
}

function checkReceptionHeader(h, THREE, title) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const scene = h.built[0].group, board = scene.getObjectByName(`${title} · 双面吊牌`);
  assert(board?.userData.sign?.kind === 'station' && board.userData.sign.title === title, `${title}吊牌须采用护士站同款版式`);
  h.scene.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(board);
  assert(bounds.min.y > 2.71 && Math.abs(bounds.max.y - h.built[0].floor.ceiling) < .008,
    `${title}吊牌须保留通行净高并连接实际吊顶`);
  const faces = board.children.filter(o => o.isMesh && o.material.map);
  assert(faces.length === 2, `${title}吊牌须有两个独立可读牌面`);
  let sightRays = 0, ceilingRays = 0, fittingChecks = 0, ceilingTileRays = 0;
  for (const face of faces) {
    const p = face.getWorldPosition(new THREE.Vector3()), n = face.getWorldDirection(new THREE.Vector3());
    const first = new THREE.Raycaster(p.clone().addScaledVector(n, 1.25), n.clone().negate(), 0, 1.3)
      .intersectObject(scene, true).find(hit => !hit.object.material.transparent);
    assert(first?.object === face, `${title}吊牌两面均须可读且不被墙柱遮挡`); sightRays++;
  }
  for (const side of [-1, 1]) {
    const p = board.localToWorld(new THREE.Vector3(side * board.userData.sign.width * .36, .12, 0));
    const hits = new THREE.Raycaster(p, new THREE.Vector3(0, 1, 0), 0, .30).intersectObject(scene, true);
    assert(hits.some(hit => Math.abs(hit.point.y - h.built[0].floor.ceiling) < .001)
      && hits.some(hit => hit.point.y > bounds.min.y + .37 && hit.point.y < h.built[0].floor.ceiling),
      `${title}吊杆上端须有实际吊顶承托`); ceilingRays++;
    // Check the entire 70×50 mm top plate, with a 20 mm fitting margin.
    // A centre ray alone used to accept a mounting point on a light panel.
    const points = [[-.035, -.025], [.035, -.025], [.035, .025], [-.035, .025], [0, 0]]
      .map(([x, z]) => board.localToWorld(new THREE.Vector3(side * board.userData.sign.width * .36 + x, .27, z)));
    const centre = points.at(-1), zone = ceilingZoneAt(1, centre.x, centre.z);
    assert(zone && zone.kind !== 'atrium', `${title}吊牌须固定在实际低位吊顶`);
    const plate = points.slice(0, 4).map(p => [p.x, p.z]);
    for (const fitting of ceilingFittings(zone)) {
      assert(!footprintsOverlap(plate, rectangle(fitting.x, fitting.z, fitting.w + .04, fitting.d + .04, fitting.yaw)),
        `${title}吊牌顶座与${fitting.kind}灯具／风口重叠或间距不足`); fittingChecks++;
    }
    for (const point of points) {
      const hit = new THREE.Raycaster(new THREE.Vector3(point.x, h.built[0].floor.ceiling - .10, point.z),
        new THREE.Vector3(0, 1, 0), 0, .12).intersectObject(h.built[0].overhead, true)[0];
      assert(hit && Math.abs(hit.point.y - h.built[0].floor.ceiling) < .001
        && (zone.grid ? hit.object.material === MAT.ceiling
          : hit.object.material !== MAT.lightPanel && hit.object.material !== finish.fixture),
      `${title}吊牌整个顶座须落在吊顶板上`); ceilingTileRays++;
    }
  }
  return { sightRays, ceilingRays, fittingChecks, ceilingTileRays, clearance: bounds.min.y };
}

function counterBody(hit, counter) {
  for (let o = hit.object; o && o !== counter; o = o.parent) {
    if (o.userData.desktopComputer || o.userData.countertopItem || o.userData.deskPhone
      || o.userData.desktopPrinter || o.userData.sign || ['扫码拍卡一体机', '电子血压计', '分诊登记纸笔'].includes(o.name)) return false;
  }
  return !hit.object.material.transparent;
}

function checkCompleteCounterFront(THREE, counter, { start, end, front }) {
  const assert = (ok, message) => { if (!ok) throw new Error(counter.name + '：' + message); };
  const vec = (x, y, z) => new THREE.Vector3(x, y, z);
  const direction = vec(0, 0, -1).transformDirection(counter.matrixWorld);
  let fasciaRays = 0;
  const steps = Math.ceil((end - start) / .10);
  for (let i = 0; i <= steps; i++) {
    const x = start + (end - start) * i / steps;
    for (const [y, material] of [[.025, finish.skirting], [.104, finish.skirting], [.106, finish.cladding],
      [.15, finish.cladding], [.46, finish.cladding], [.68, finish.cladding]]) {
      const origin = counter.localToWorld(vec(x, y, front + .12));
      const hit = new THREE.Raycaster(origin, direction, 0, .24).intersectObject(counter, true)
        .find(hit => counterBody(hit, counter));
      assert(hit?.object.material === material && hit.distance < .17, '患者侧前板及踢脚须连续封闭，不留膝部开口'); fasciaRays++;
    }
  }
  return { fasciaRays };
}

export function checkTriageCounter(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const vec = (x, y, z) => new THREE.Vector3(x, y, z);
  const counter = h.built[0].group.getObjectByName('预检分诊 · 双层工作台');
  assert(counter, '预检分诊缺少工作台'); h.scene.updateMatrixWorld(true);
  const ray = (point, direction, length) => new THREE.Raycaster(counter.localToWorld(vec(...point)),
    vec(...direction).transformDirection(counter.matrixWorld), 0, length).intersectObject(counter, true)
    .filter(hit => counterBody(hit, counter));
  const heightAt = (x, z) => ray([x, 1.4, z], [0, -1, 0], 1.5)[0]?.point.y;
  const near = (a, b) => Math.abs(a - b) < .002;
  for (const x of [-1.50, -.75, -.10]) assert(near(heightAt(x, .34), .96) && near(heightAt(x, -.24), .75),
    '分诊站立服务区与员工低工作台须各自水平');
  for (const x of [.66, 1.16, 1.65]) for (const z of [.34, .10, -.24])
    assert(near(heightAt(x, z), .75), '分诊患者侧低台须与内侧台面连成实际水平服务面');
  const transition = Array.from({ length: 29 }, (_, i) => heightAt(-.02 + .56 * i / 28, .34));
  assert(near(transition[0], .96) && near(transition.at(-1), .75)
    && transition.slice(1).every((y, i) => y <= transition[i] + .0001 && transition[i] - y < .014),
  '分诊高低服务面须平顺下降，无台阶或中间凸起');
  assert(transition[1] > .959 && transition.at(-2) < .751, '分诊过渡弧线须平顺接入两端平台');
  let corners = 0, patientDevices = 0, supports = 0, staffKneeRays = 0;
  for (const side of [-1, 1]) {
    const top = side < 0 ? .96 : .75;
    assert([.25, -.13, -.34].every(z => near(heightAt(side * 1.87, z), top)), '分诊两端高低台须连续转过圆角');
    assert(heightAt(side * 1.99, .382) === undefined, '分诊台外角须保留真实弧形轮廓');
    for (const [y, material] of [[.03, finish.skirting], [.46, finish.cladding], [top - .028, finish.clay]]) {
      const hit = ray([side * 2.09, y, -.22], [-side, 0, 0], .20)[0];
      assert(hit?.object.material === material, '分诊侧面饰面、踢脚及高低饰条须连续回包');
    }
    corners++;
  }
  for (const [name, top] of [['扫码拍卡一体机', .75], ['电子血压计', .96], ['分诊登记纸笔', .75]]) {
    const device = counter.getObjectByName(name);
    assert(device?.parent === counter && near(device.position.y, top), '分诊患者设备须落在对应的高低台上：' + name);
    assert(near(heightAt(device.position.x, device.position.z), top), '分诊患者设备缺少台面承托：' + name);
    patientDevices++;
  }
  const computers = counter.children.filter(o => o.userData.desktopComputer);
  assert(computers.length === 2, '分诊须保留两套电脑');
  for (const pc of computers) {
    assert(near(pc.position.y, .75), '分诊电脑须落在员工低台');
    for (const item of pc.children.filter(o => o.userData.computerPeripheral && o.userData.computerPeripheral !== 'mouse')) {
      const box = new THREE.Box3().setFromObject(item), p = counter.worldToLocal(box.getCenter(vec()));
      assert(near(heightAt(p.x, p.z), .75), '分诊电脑外设缺少低台承托'); supports++;
    }
  }
  for (const x of [-.75, .75]) for (const dx of [-.20, 0, .20]) for (const y of [.18, .45, .68]) {
    assert(!ray([x + dx, y, -.48], [0, 0, 1], .36).length, '分诊员工工位腿部空间受阻'); staffKneeRays++;
  }
  return { transitionRays: transition.length, corners, patientDevices, supports, staffKneeRays,
    front: checkCompleteCounterFront(THREE, counter, { start: -1.70, end: 1.70, front: .40 }) };
}

export function checkGuideCounter(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const vec = (x, y, z) => new THREE.Vector3(x, y, z);
  const scene = h.built[0].group, counter = scene.getObjectByName('导医 · 圆角高低工作台');
  assert(counter, '导医台未加载'); h.scene.updateMatrixWorld(true);
  const result = { cornerRays: 0, itemSupports: 0, kneePaths: 0, travelSamples: 0 };
  const ray = (point, direction, distance, root = counter) => new THREE.Raycaster(
    counter.localToWorld(vec(...point)), vec(...direction).transformDirection(counter.matrixWorld), 0, distance)
    .intersectObject(root, true).filter(hit => root === counter ? counterBody(hit, counter) : !hit.object.material.transparent);
  const heightAt = (x, z) => ray([x, 1.3, z], [0, -1, 0], 1.4)[0]?.point.y;
  for (const x of [2.95, 3.75, 4.15]) {
    assert(Math.abs(heightAt(x, -.12) - .96) < .002 && Math.abs(heightAt(x, -.60) - .75) < .002,
      '导医台高低两层台面须有实际可使用的水平面');
  }
  for (const x of [.55, 1.15, 1.80]) for (const z of [-.12, -.40, -.60])
    assert(Math.abs(heightAt(x, z) - .75) < .002, '导医患者侧低台须连至外缘，与员工台面同高');
  const transition = Array.from({ length: 31 }, (_, i) => heightAt(2 + .60 * i / 30, -.12));
  assert(Math.abs(transition[0] - .75) < .002 && Math.abs(transition.at(-1) - .96) < .002
    && transition.slice(1).every((y, i) => y >= transition[i] - .0001 && y - transition[i] < .012),
  '导医高低台须平顺上升，无台阶或中间凸起');
  assert(transition[1] < .751 && transition.at(-2) > .959, '导医过渡弧线须平顺接入两端平台');
  result.transitionRays = transition.length;
  // Sample actual surfaces through the CAD bend, including trim and plinth.
  for (let i = 0; i <= 16; i++) {
    const angle = i * Math.PI / 32, cx = 4.5487, cz = -.5016;
    const s = Math.sin(angle), c = Math.cos(angle);
    assert(Math.abs(heightAt(cx + s * .38, cz + c * .38) - .96) < .002, '导医高台转角须连续等高');
    for (const [y, material] of [[.03, finish.skirting], [.46, finish.cladding], [.932, finish.teal]]) {
      const hit = ray([cx + s * .62, y, cz + c * .62], [-s, 0, -c], .20)[0];
      assert(hit?.object.material === material, '导医台圆角饰面、饰条及踢脚不得断开'); result.cornerRays++;
    }
  }
  for (const z of [-1.05, -1.6, -2.60])
    assert(Math.abs(heightAt(4.88, z) - .96) < .002, '导医高台短边须连续延伸至东墙');
  for (const [y, x] of [[.03, 4.9853], [.46, 5.0063], [.932, 5.0473]]) {
    const casing = ray([x, y, -2.78], [0, 0, 1], .16)[0];
    const wall = ray([x, y, -2.64], [0, 0, -1], .10, scene)
      .find(hit => { for (let o = hit.object; o; o = o.parent) if (o === counter) return false; return true; });
    assert(casing && wall && casing.point.distanceTo(wall.point) < .002, '导医台短边必须收至原东墙');
  }
  const supported = counter.children.filter(o => o.userData.countertopItem || o.userData.desktopComputer
    || o.userData.deskPhone || o.userData.desktopPrinter);
  assert(counter.children.filter(o => o.userData.countertopItem).length === 4, '导医高台缺少日常用品');
  for (const item of supported) {
    const parts = new Set(); item.traverse(o => parts.add(o));
    const box = new THREE.Box3().setFromObject(item), centre = box.getCenter(vec());
    const support = new THREE.Raycaster(vec(centre.x, box.min.y + .002, centre.z), vec(0, -1, 0), 0, .012)
      .intersectObject(counter, true).find(hit => !parts.has(hit.object) && !hit.object.material.transparent);
    assert(support && box.min.y - support.point.y < .005, '导医台物品须落在台面内：' + item.name);
    result.itemSupports++;
  }
  const chairs = []; scene.traverse(o => { if (o.name === '导医 · 工位椅') chairs.push(o); });
  assert(chairs.length === 2, '导医台须保留两个原图工位');
  for (const chair of chairs) for (const x of [-.20, 0, .20]) for (const y of [.3, .6]) {
    const from = chair.localToWorld(vec(x, y, .16));
    assert(!new THREE.Raycaster(from, chair.getWorldDirection(vec()), 0, .58).intersectObject(counter, true).length,
      '导医台工位须保留腿部净空'); result.kneePaths++;
  }
  for (const [a, b] of [[[45.7, 16.9], [45.7, 21.4]], [[48.6, 16.6], [48.6, 20.4]]]) {
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .05);
    for (let i = 0; i <= steps; i++) {
      assert(h.built[0].collision.clear(a[0] + (b[0] - a[0]) * i / steps,
        a[1] + (b[1] - a[1]) * i / steps, .235, false), '导医台内外通路受阻'); result.travelSamples++;
    }
  }
  result.front = checkCompleteCounterFront(THREE, counter, { start: .42, end: 4.50, front: 0 });
  return result;
}
