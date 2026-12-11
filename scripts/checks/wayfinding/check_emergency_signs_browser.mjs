import assert from 'node:assert/strict';
import { browserSession } from '../shared/browser-session.mjs';

const floorFilter = Number(process.env.EMERGENCY_FLOOR || 0);
const browser = await browserSession({ mobile: process.env.TEST_MOBILE === '1' });
try {
  await browser.navigate(new URL('?scene=full', process.env.TEST_URL || 'http://127.0.0.1:5196/').href);
  const result = await browser.evaluate(`(async () => {
    const h = window.__hospital;
    const THREE = await import('/node_modules/three/build/three.module.js');
    const data = (await import('/src/data/generated/fire-safety-data.json')).default;
    const { polygonEdges, rectangle, span } = await import('/src/scene/spatial/polygons.js');
    const { blocksOpening, openingClearances, footprintsOverlap } = await import('/src/scene/spatial/opening-clearance.js');
    const { emergencyExitSign } = await import('/src/models/signage/emergency-exit-sign.js');
    const { resuscitationExitHeaders } = await import('/src/spaces/wayfinding/emergency-exit-layouts.js');
    const { fireCabinet, FIRE_CABINET } = await import('/src/models/fixtures/fire-cabinet.js');
    const { checkFireCabinets } = await import('/scripts/checks/wayfinding/check_fire_cabinets.mjs');
    const check = (condition, message) => { if (!condition) throw new Error(message); };
    for (const arrow of [null, 'left', 'right']) {
      const board = emergencyExitSign({ arrow, doubleSided: !arrow });
      const size = new THREE.Box3().setFromObject(board).getSize(new THREE.Vector3());
      check(Math.abs(size.x - .33) < .000001 && Math.abs(size.y - .12) < .000001
        && size.z <= .011001, '消防牌实际外廓须为330 × 120毫米、总厚度不超过11毫米：' + arrow);
    }
    const cabinetWidths = new Set(data.floors.flatMap(floor => floor.hydrants.map(item => item.mount.width)));
    for (const width of cabinetWidths) {
      const cabinet = fireCabinet(width);
      const bounds = new THREE.Box3().setFromObject(cabinet);
      check(Math.abs(bounds.min.x + width / 2) < .001 && Math.abs(bounds.max.x - width / 2) < .001
        && Math.abs(bounds.min.y - (FIRE_CABINET.y - FIRE_CABINET.height / 2)) < .001
        && Math.abs(bounds.max.y - (FIRE_CABINET.y + FIRE_CABINET.height / 2)) < .001
        && bounds.min.z >= -FIRE_CABINET.depth - .004 && bounds.max.z <= .0045,
        '消防柜超出实墙安装及碰撞范围：' + width);
      cabinet.traverse(mesh => {
        if (!mesh.isMesh || mesh.material.transparent || (mesh.material.alphaTest && mesh.material.map)) return;
        check(new THREE.Box3().setFromObject(mesh).max.z < .0001, '柜框或柜身凸出墙面：' + width);
      });
    }
    const summaries = [];
    const placements = [];
    const cabinetViews = [];
    const printed = new Set();
    const columnRouteIds = new Set(['F1-R18', 'F1-R19', 'F1-R27', 'F2-R23', 'F2-R26']);
    h.scene.updateMatrixWorld(true);

    for (const world of h.built) {
      const floor = world.floor.id;
      if (${floorFilter} && floor !== ${floorFilter}) continue;
      const source = data.floors.find(item => item.id === floor);
      const expectedExits = [...source.exits, ...resuscitationExitHeaders(world.floor)];
      const signage = world.group.children.find(child => child.userData.emergencyWayfinding)
        ?.userData.emergencyWayfinding;
      check(source && signage, '缺少楼层消防疏散数据或安装记录：' + floor);
      const boards = [], cabinets = [];
      world.group.traverse(object => {
        if (object.userData.emergencyExitSign) boards.push(object);
        if (object.userData.fireSafety?.id) cabinets.push(object);
      });
      const exits = boards.filter(board => board.userData.emergencyExitSign.exitId);
      const routes = boards.filter(board => board.userData.emergencyExitSign.routeId);
      const exitIds = new Set(exits.map(board => board.userData.emergencyExitSign.exitId));
      const routeIds = new Set(routes.map(board => board.userData.emergencyExitSign.routeId));
      const skippedIds = new Set(signage.skippedRouteArrows.map(item => item.id));
      check(exits.length === expectedExits.length && exitIds.size === exits.length,
        '安全出口门头牌缺失或重复：' + floor);
      check(expectedExits.every(item => exitIds.has(item.id)), '未安装每个CAD及补充出口牌：' + floor);
      if (floor === 1) {
        const north = exits.find(board => board.userData.emergencyExitSign.exitId === 'F1-RESUS-N');
        check(north && Math.hypot(north.position.x - 22.0895, north.position.z - 9.9) < .3
          && north.getWorldDirection(new THREE.Vector3()).z > .99,
          '抢救大厅北门出口牌须位于建筑14 FMZ1823、朝向抢救大厅的CT／DR通道入口');
        check(!exits.some(board => Math.hypot(board.position.x - 27.241, board.position.z - 16.06) < .55),
          '医护工作区入口误挂抢救大厅北门出口牌');
      }
      check(routes.length === routeIds.size, '路线牌ID重复：' + floor);
      check(skippedIds.size === 0 && source.routeArrows.length === routeIds.size
        && source.routeArrows.every(item => routeIds.has(item.id)),
        'CAD路线箭头未全部安装：' + floor);
      check(signage.exits.length === exits.length && signage.routeSigns.length === routes.length,
        '楼层安装记录与实际牌体数量不一致：' + floor);
      check(cabinets.length === source.hydrants.length && new Set(cabinets.map(item => item.userData.fireSafety.id)).size === cabinets.length,
        '消防柜数量或CAD点位编号不一致：' + floor);

      for (const exit of expectedExits) {
        const board = exits.find(item => item.userData.emergencyExitSign.exitId === exit.id);
        const tag = board.userData.emergencyExitSign;
        check(tag.doubleSided && board.children.filter(child => child.isMesh
          && child.geometry.type === 'PlaneGeometry').length === 2, '出口牌须双面发光显示：' + exit.id);
        check(Math.hypot(board.position.x - exit.at[0], board.position.z - exit.at[1]) < .55,
          '出口牌须安装在对应门洞上方：' + exit.id);
        check(board.position.y - tag.height / 2 > exit.height,
          '出口牌侵入门洞净高：' + exit.id);
      }

      const openings = openingClearances(world.floor);
      const routeFootprints = [];
      const columnFaces = world.floor.columns.flatMap(polygon => polygonEdges(polygon).map(([a, b]) => span(a, b)));
      for (const board of routes) {
        const tag = board.userData.emergencyExitSign;
        check(tag.mount === 'route-low-wall' && Math.abs(board.position.y - .35) < .001
          && board.position.y - tag.height / 2 >= .20 && board.position.y + tag.height / 2 <= .50,
          '路线牌须安装在踢脚线上方低位墙面：' + tag.routeId);
        const footprint = rectangle(board.position.x, board.position.z, tag.width + .02, .04, board.rotation.y);
        check(!blocksOpening(footprint, openings), '低位路线牌侵入门洞或门扇净空：' + tag.routeId);
        check(!routeFootprints.some(other => footprintsOverlap(footprint, other)), '低位路线牌相互重叠：' + tag.routeId);
        const onIsolatedColumn = tag.surface === 'isolated-column';
        check(onIsolatedColumn === columnRouteIds.has(tag.routeId), '独立柱路线牌覆盖有误：' + tag.routeId);
        if (onIsolatedColumn) {
          const { x, z } = board.position;
          check(columnFaces.some(face => Math.cos(face.yaw - board.rotation.y) > .9999
            && Math.abs((x - face.x) * face.dx + (z - face.z) * face.dz) < .001
            && Math.abs((z - face.z) * face.dx - (x - face.x) * face.dz - .038) < .001),
          '低位路线牌未在柱面中心：' + tag.routeId);
        }
        routeFootprints.push(footprint);
        placements.push({ floor, id: tag.routeId, position: board.position.toArray(), yaw: board.rotation.y,
          width: tag.width, height: tag.height });
      }

      let routeFaces = 0, exitFaces = 0;
      for (const board of boards) {
        const tag = board.userData.emergencyExitSign;
        const faces = board.children.filter(child => child.isMesh && child.geometry.type === 'PlaneGeometry');
        const isRoute = Boolean(tag.routeId);
        const scale = board.getWorldScale(new THREE.Vector3());
        check(Math.abs(tag.width - .33) < .000001 && Math.abs(tag.height - .12) < .000001
          && Math.abs(tag.thickness - .01) < .000001
          && scale.distanceTo(new THREE.Vector3(1, 1, 1)) < .000001,
          '安装后的消防牌须为33 × 12厘米、牌体厚10毫米且不得缩放：' + (tag.exitId || tag.routeId));
        check(faces.length === (isRoute ? 1 : 2), '牌面数量错误：' + board.name);
        for (const face of faces) {
          const image = face.material.map?.image;
          const context = image?.getContext?.('2d');
          check(context, '缺少安全出口牌面纹理：' + board.name);
          const { width, height } = face.geometry.parameters;
          check(Math.abs(width - .326) < .000001 && Math.abs(height - .116) < .000001
            && Math.abs(image.width / image.height - width / height) < .000001,
            '消防牌面尺寸或纹理比例错误：' + (tag.exitId || tag.routeId));
          const green = [...context.getImageData(Math.floor(image.width / 2), 0, 1, 1).data];
          check(green[1] > 80 && green[1] > green[0] * 2 && green[1] > green[2],
            '安全出口牌底色不是绿色：' + board.name);
          const texture = face.material.map;
          if (!printed.has(texture.uuid)) {
            const pixels = context.getImageData(24, 24, image.width - 48, image.height - 48).data;
            let white = 0;
            for (let i = 0; i < pixels.length; i += 4)
              if (pixels[i] > 220 && pixels[i + 1] > 220 && pixels[i + 2] > 220) white++;
            check(white > 500, '牌面图标或文字没有绘制：' + board.name);
            printed.add(texture.uuid);
          }

          const center = face.getWorldPosition(new THREE.Vector3());
          const normal = face.getWorldDirection(new THREE.Vector3());
          const tangent = new THREE.Vector3(1, 0, 0).transformDirection(face.matrixWorld);
          // A flush door header conceals its rear face against the wall.
          for (const across of isRoute ? [-tag.width * .35, 0, tag.width * .35] : face.position.z > 0 ? [0] : []) {
            const sample = center.clone().addScaledVector(tangent, across);
            const hits = new THREE.Raycaster(sample.clone().addScaledVector(normal, .25),
              normal.clone().negate(), 0, .4).intersectObject(world.group, true);
            const visible = hits.find(hit => !hit.object.material?.transparent || hit.object.material.opacity >= .99);
            check(visible?.object === face, '安全出口牌面被不透明物遮挡：' + (tag.exitId || tag.routeId));
          }

          if (isRoute) {
            routeFaces++;
            const direction = tag.direction;
            const axis = [Math.cos(board.rotation.y), -Math.sin(board.rotation.y)];
            const dot = direction[0] * axis[0] + direction[1] * axis[1];
            check(Math.abs(dot) > .98, '路线牌没有沿墙朝向疏散方向：' + tag.routeId);
            check((dot >= 0) === (tag.arrow === 'right'), '路线牌左右箭头与CAD方向相反：' + tag.routeId);
            for (const across of [-tag.width * .35, 0, tag.width * .35]) {
              for (const up of [-tag.height * .30, 0, tag.height * .30]) {
                const sample = center.clone().addScaledVector(tangent, across);
                sample.y += up;
                const support = new THREE.Raycaster(sample.clone().addScaledVector(normal, -.002),
                  normal.clone().negate(), 0, .06).intersectObject(world.group, true)
                  .find(hit => !hit.object.material?.transparent || hit.object.material.opacity >= .99);
                check(support, '路线牌没有完整墙面承托：' + tag.routeId);
              }
            }
            const eye = center.clone().addScaledVector(normal, .8);
            eye.y += 1.2;
            const seen = new THREE.Raycaster(eye, center.clone().sub(eye).normalize(), 0, eye.distanceTo(center) + .01)
              .intersectObject(world.group, true)
              .find(hit => !hit.object.material?.transparent || hit.object.material.opacity >= .99);
            check(seen?.object === face, '低位路线牌被终端、洗手池或家具挡住：' + tag.routeId);
          } else exitFaces++;
        }
      }

      cabinetViews.push(...checkFireCabinets(world, THREE, source.hydrants));

      summaries.push({ floor, exits: exits.length, routeSigns: routes.length,
        skippedArrows: skippedIds.size, hydrants: cabinets.length, exitFaces, routeFaces,
        signSizeCm: [33, 12], routeCenterHeight: .35,
        centeredColumnSigns: routes.filter(board => board.userData.emergencyExitSign.surface === 'isolated-column').length,
        windowSillSigns: routes.filter(board => board.userData.emergencyExitSign.surface === 'window-sill').length });
    }
    return { summaries, placements, cabinetViews };
  })()`);
  await browser.navigate(process.env.TEST_URL || 'http://127.0.0.1:5196/');
  const streamed = await browser.evaluate(`(async () => {
    const h = window.__hospital, placements = [];
    const THREE = await import('/node_modules/three/build/three.module.js');
    const data = (await import('/src/data/generated/fire-safety-data.json')).default;
    const { checkFireCabinets } = await import('/scripts/checks/wayfinding/check_fire_cabinets.mjs');
    if (!h.stream) throw new Error('常规预览未启用按需加载');
    for (const world of h.built) {
      if (${floorFilter} && world.floor.id !== ${floorFilter}) continue;
      const view = world.floor.views[0];
      if (!await h.go(world.floor.id, view.x, view.z, view.lookX, view.lookZ))
        throw new Error('无法进入楼层检查低位路线牌：' + world.floor.id);
      world.group.traverse(board => {
        const tag = board.userData.emergencyExitSign;
        if (tag?.routeId) placements.push({ floor: world.floor.id, id: tag.routeId, position: board.position.toArray(),
          yaw: board.rotation.y, width: tag.width, height: tag.height });
      });
    }
    let cabinets = 0;
    for (const { id, floor, eye, at } of ${JSON.stringify(result.cabinetViews)}) {
      if (!await h.go(floor, ...eye, ...at)) throw new Error('无法进入消防柜观察点：' + id);
      const source = data.floors[floor - 1].hydrants.find(item => item.id === id);
      cabinets += checkFireCabinets(h.built[floor - 1], THREE, [source]).length;
    }
    return { placements, cabinets };
  })()`);
  const byId = (a, b) => a.id.localeCompare(b.id);
  assert.deepEqual(streamed.placements.sort(byId), result.placements.sort(byId), '按需场景与完整场景的路线牌位置不一致');
   assert.equal(streamed.cabinets, result.cabinetViews.length);
  assert.deepEqual(browser.errors, []);
  console.log(JSON.stringify({ floors: result.summaries, streamingRouteSigns: streamed.placements.length,
    streamingCabinets: streamed.cabinets }));
} finally {
  await browser.close();
}
