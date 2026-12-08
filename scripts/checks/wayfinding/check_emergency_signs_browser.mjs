import assert from 'node:assert/strict';
import { browserSession } from '../shared/browser-session.mjs';

const browser = await browserSession();
try {
  await browser.navigate(new URL('?scene=full', process.env.TEST_URL || 'http://127.0.0.1:5196/').href);
  const result = await browser.evaluate(`(async () => {
    const h = window.__hospital;
    const THREE = await import('/node_modules/three/build/three.module.js');
    const data = (await import('/src/data/generated/fire-safety-data.json')).default;
    const check = (condition, message) => { if (!condition) throw new Error(message); };
    const summaries = [];
    const printed = new Set();
    h.scene.updateMatrixWorld(true);

    for (const world of h.built) {
      const floor = world.floor.id;
      const source = data.floors.find(item => item.id === floor);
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
      check(exits.length === source.exits.length && exitIds.size === exits.length,
        '安全出口门头牌缺失或重复：' + floor);
      check(source.exits.every(item => exitIds.has(item.id)), '未安装每个CAD出口牌：' + floor);
      check(routes.length === routeIds.size, '路线牌ID重复：' + floor);
      check(source.routeArrows.length === routeIds.size + skippedIds.size
        && source.routeArrows.every(item => routeIds.has(item.id) !== skippedIds.has(item.id)),
        '路线箭头没有且仅有一个安装/净空结论：' + floor);
      check(signage.exits.length === exits.length && signage.routeSigns.length === routes.length,
        '楼层安装记录与实际牌体数量不一致：' + floor);
      check(cabinets.length === source.hydrants.length && new Set(cabinets.map(item => item.userData.fireSafety.id)).size === cabinets.length,
        '消防柜数量或CAD点位编号不一致：' + floor);

      for (const exit of source.exits) {
        const board = exits.find(item => item.userData.emergencyExitSign.exitId === exit.id);
        const tag = board.userData.emergencyExitSign;
        check(tag.doubleSided && board.children.filter(child => child.isMesh
          && child.geometry.type === 'PlaneGeometry').length === 2, '出口牌须双面发光显示：' + exit.id);
        check(Math.hypot(board.position.x - exit.at[0], board.position.z - exit.at[1]) < .55,
          '出口牌须安装在对应门洞上方：' + exit.id);
        check(board.position.y - tag.height / 2 > exit.height,
          '出口牌侵入门洞净高：' + exit.id);
      }

      let routeFaces = 0, exitFaces = 0;
      for (const board of boards) {
        const tag = board.userData.emergencyExitSign;
        const faces = board.children.filter(child => child.isMesh && child.geometry.type === 'PlaneGeometry');
        const isRoute = Boolean(tag.routeId);
        check(faces.length === (isRoute ? 1 : 2), '牌面数量错误：' + board.name);
        for (const face of faces) {
          const image = face.material.map?.image;
          const context = image?.getContext?.('2d');
          check(context, '缺少安全出口牌面纹理：' + board.name);
          const green = [...context.getImageData(50, 50, 1, 1).data];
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
          for (const across of isRoute ? [-.25, 0, .25] : [0]) {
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
            const support = new THREE.Raycaster(center.clone().addScaledVector(normal, -.05),
              normal.clone().negate(), 0, .25).intersectObject(world.group, true)
              .find(hit => !hit.object.material?.transparent || hit.object.material.opacity >= .99);
            check(support, '路线牌没有墙面承托：' + tag.routeId);
          } else exitFaces++;
        }
      }

      for (const hydrant of source.hydrants) {
        const cabinet = cabinets.find(item => item.userData.fireSafety.id === hydrant.id);
        check(cabinet && Math.hypot(cabinet.position.x - hydrant.at[0], cabinet.position.z - hydrant.at[1]) < .001,
          '消防柜偏离CAD符号位置：' + hydrant.id);
        check(Math.abs(cabinet.rotation.y - hydrant.yaw) < .001,
          '消防柜朝向与CAD符号不一致：' + hydrant.id);
        check(cabinet.userData.fireSafety.evidence.sheet === '建筑' + (floor + 13)
          && cabinet.userData.fireSafety.evidence.layer === 'EQUIP_消火栓', '消防柜缺少原图依据：' + hydrant.id);
      }

      summaries.push({ floor, exits: exits.length, routeSigns: routes.length,
        skippedArrows: skippedIds.size, hydrants: cabinets.length, exitFaces, routeFaces });
    }
    return summaries;
  })()`);
  assert.deepEqual(browser.errors, []);
  console.log(JSON.stringify(result));
} finally {
  await browser.close();
}
