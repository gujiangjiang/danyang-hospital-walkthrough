import assert from 'node:assert/strict';
import { browserSession } from '../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const results = [];
for (const mobile of process.argv.includes('--touch') ? [true] : process.argv.includes('--desktop') ? [false] : [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    await browser.command('Page.addScriptToEvaluateOnNewDocument', { source: `
      window.__indexPrints = new WeakMap();
      const fillText = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function(text, x, y, ...args) {
        const records = window.__indexPrints.get(this.canvas) || [];
        const scale = this.getTransform();
        records.push({ text, x: x * scale.a, y: y * scale.d,
          size: parseFloat(this.font.match(/([\\d.]+)px/)[1]) * scale.d });
        window.__indexPrints.set(this.canvas, records);
        return fillText.call(this, text, x, y, ...args);
      };
    ` });
    for (const streaming of [false, true]) {
      await browser.navigate(streaming ? origin : new URL('?scene=full', origin).href);
      const result = await browser.evaluate(`(async () => {
        const h = window.__hospital, THREE = await import('/node_modules/three/build/three.module.js');
        const { fireCabinetMounts } = await import('/src/building/finishes/wall-fixture-mounts.js');
        const stairs = await fetch('/src/data/config/stairs.json').then(r => r.json());
        const expectedRanges = { 'emergency-lifts': [0, 15], 'patient-lifts': [0, 16],
          'service-lift': [0, 16], 'service-stair': [0, 16],
          'stair-west': [1, 4], 'stair-east': [0, 16] };
        const result = { boards: 0, maps: 0, printedRows: 0, faceRays: 0, backingRays: 0,
          serviceLiftBoards: 0, serviceStairBoards: 0, liftCoverage: 0, stairCoverage: 0,
          mixedBasementBoards: 0, westLiftSightlines: 0, roofBoards: 0, fixedRowPitches: 0, boardHeights: {} };
        for (const world of h.built) {
          await h.go(world.floor.id, 8, 10.89, 10, 10.89);
          const boards = [], maps = [];
          world.group.traverse(o => {
            if (o.userData.floorIndex) boards.push(o);
            if (o.userData.currentLocation) maps.push(o);
          });
          if (boards.length !== 6) throw new Error(world.floor.id + 'F 索引缺失或重复');
          if (maps.length !== 3 || maps.some(map => map.userData.currentLocation.serves.some(id => !id.startsWith('LT'))))
            throw new Error('当前位置牌应仅设在三处楼梯，电梯口只设索引');
          // A count and wall check alone allowed an LT1 board on the lab wall.
          // Check actual service coverage and the arriving side of each bank.
          for (const lift of world.floor.lifts) {
            const assigned = boards.filter(b => b.userData.floorIndex.serves.includes(lift.id));
            if (assigned.length !== 1) throw new Error(lift.id + '电梯口索引缺失或重复');
            const board = assigned[0], data = board.userData.floorIndex;
            if (['DT1', 'DT2'].includes(lift.id)) {
              if (data.id !== 'patient-lifts') throw new Error(lift.id + '未使用东侧共用索引');
            } else if (lift.id !== 'DT5') {
              if (Math.hypot(data.at[0] - lift.front[0], data.at[1] - lift.front[1]) > 2)
                throw new Error(lift.id + '索引不在电梯口');
              const n = board.getWorldDirection(new THREE.Vector3());
              if (n.x * lift.normal[0] + n.z * lift.normal[1] < .99)
                throw new Error(lift.id + '索引不朝向电梯到达侧');
            }
            result.liftCoverage++;
          }
          for (const stair of stairs) {
            const assigned = boards.filter(b => b.userData.floorIndex.serves.includes(stair.id));
            if (assigned.length !== 1) throw new Error(stair.id + '楼梯索引缺失或重复');
            const assignedMaps = maps.filter(b => b.userData.currentLocation.serves.includes(stair.id));
            if (assignedMaps.length !== 1) throw new Error(stair.id + '独立当前位置牌缺失或重复');
            const map = assignedMaps[0], index = assigned[0];
            const offset = map.position.clone().sub(index.position).applyAxisAngle(new THREE.Vector3(0, 1, 0), -index.rotation.y);
            const gap = Math.abs(offset.x) - (map.userData.currentLocation.width + index.userData.floorIndex.width) / 2;
            if (gap < .08 || gap > .13 || Math.abs(offset.z) > .002 || Math.abs(offset.y) > .002)
              throw new Error(stair.id + '地图与索引应在同墙独立并排安装');
            if (stair.id === 'LT1') {
              const [x, z] = assigned[0].userData.floorIndex.at;
              if (Math.abs(x - 45.745) > .002 || z < 10.1 || z > 11.3)
                throw new Error('LT1索引应设在FMZ1423出口旁的西内墙');
            }
            result.stairCoverage++;
          }
          for (const board of [...boards, ...maps]) {
            const isMap = !!board.userData.currentLocation;
            const data = board.userData.floorIndex || board.userData.currentLocation;
            const normal = board.getWorldDirection(new THREE.Vector3());
            const centre = board.getWorldPosition(new THREE.Vector3());
            await h.go(world.floor.id, centre.x + normal.x * 1.3, centre.z + normal.z * 1.3, centre.x, centre.z);
            for (const door of world.doors.filter(door => Math.hypot(door.x - centre.x, door.z - centre.z) < 2)) {
              // LT2 is centred on its landing wall and LT3 on its exit axis.
              // Their CAD passage leaves may temporarily cover the wall board.
              if (['stair-west', 'service-stair'].includes(data.id)) door.hold = 0;
              else door.activate();
              door.update(1, null, 'manual');
            }
            h.scene.updateMatrixWorld(true);
            const face = board.children.find(o => o.geometry?.type === 'PlaneGeometry');
            const readableFrom = lift => {
              const eye = new THREE.Vector3(lift.front[0] + .85 * lift.normal[0], centre.y, lift.front[1] + .85 * lift.normal[1]);
              const print = centre.clone().addScaledVector(normal, .013);
              return new THREE.Raycaster(eye, print.clone().sub(eye).normalize(), 0, eye.distanceTo(print) + .01)
                .intersectObject(world.group, true)[0]?.object === face;
            };
            const printed = window.__indexPrints.get(face.material.map.image) || [];
            if (isMap) {
              if (!printed.some(p => p.text === data.current + ' · 当前位置') || !printed.some(p => p.text === '北 ↑'))
                throw new Error('独立当前位置牌缺少地图标题或方向');
              const image = face.material.map.image;
              const pixels = image.getContext('2d').getImageData(0, 0, image.width, image.height).data;
              let red = 0;
              for (let i = 0; i < pixels.length; i += 4)
                if (Math.abs(pixels[i] - 177) < 5 && Math.abs(pixels[i + 1] - 74) < 5 && Math.abs(pixels[i + 2] - 54) < 5) red++;
              if (red < 300 * (image.width / 1000) ** 2)
                throw new Error(board.name + ' 缺少实际红色定位点：' + JSON.stringify({ red, width: image.width }));
            } else {
              const active = data.rows.filter(row => row.active);
              if (active.length !== 1 || active[0].label !== data.current) throw new Error('当前楼层未唯一高亮');
              const [first, last] = expectedRanges[data.id];
              if (data.rows.length !== last - first + 1
                || data.rows.some((row, i) => row.floors[0] !== last - i || row.floors[1] !== last - i))
                throw new Error(board.name + ' 未按对应楼梯/电梯的实际停靠范围展示楼层');
              const wards = ['四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四', '十五', '十六'];
              for (const [i, name] of wards.entries()) {
                const row = data.rows.find(row => row.floors[0] === i + 4);
                if (!row) continue;
                const title = data.id === 'stair-west' ? '四层天台' : name + '病区';
                if (row.title !== title) throw new Error('病区或天台名称错误');
              }
              const unavailable = data.rows.filter(row => row.floors[0] === 0 || row.floors[0] >= 4);
              if (unavailable.some(row => row.detail !== '装修中，区域暂未开放')
                || printed.filter(p => p.text === '装修中，区域暂未开放').length !== unavailable.length)
                throw new Error(board.name + ' 未开放区域的索引文案错误');
              const labels = printed.filter(p => /^(B1|[1-9]F|1[0-6]F)$/.test(p.text)).slice(1);
              if (labels.length !== data.rows.length || labels.some((p, i) => p.text !== data.rows[i].label
                || p.y - p.size * .6 < 0 || p.y + p.size * .6 > face.material.map.image.height))
                throw new Error(board.name + ' 实际印刷缺少楼层或超出牌面：' + JSON.stringify({
                  labels: labels.length, last: labels.at(-1), height: face.material.map.image.height }));
              const titles = printed.filter(p => data.rows.some(row => row.title === p.text));
              if (titles.length !== data.rows.length || titles.some((p, i) => p.text !== data.rows[i].title))
                throw new Error(board.name + ' 实际印刷的楼层用途与停靠范围不符');
              if (data.id === 'patient-lifts') {
                if (!labels.some(p => p.text === 'B1')) throw new Error('病员电梯共用索引必须保留DT3可达的B1');
                for (const lift of world.floor.lifts.filter(lift => ['DT1', 'DT2'].includes(lift.id))) {
                  if (!readableFrom(lift)) throw new Error(lift.id + '从西侧电梯出门看不到东侧索引');
                  result.westLiftSightlines++;
                }
                result.mixedBasementBoards++;
              }
              if (data.id === 'stair-west') {
                if (!printed.some(p => p.text === '四层天台') || printed.some(p => /病区|B1/.test(p.text)))
                  throw new Error('LT3只能显示1–4F，4F应标注天台');
                result.roofBoards++;
              }
              if (printed.some(p => /您在此处|本层平面|当前位置|北 ↑/.test(p.text))) throw new Error('索引仍包含位置地图');
              const expectedHeight = { 4: .695, 16: 1.715, 17: 1.80 }[labels.length];
              // The back may already be merged into floor geometry. The
              // separate print face retains the size plus its 4 mm edge frame.
              const actualHeight = new THREE.Box3().setFromObject(face).getSize(new THREE.Vector3()).y + .008;
              if (Math.abs(actualHeight - expectedHeight) > .001 || Math.abs(data.height - actualHeight) > .001
                || Math.abs(board.position.y - 1.65) > .001)
                throw new Error(board.name + ' 牌体未随内容行数缩短或安装中心改变');
              const faceHeight = face.geometry.parameters.height, imageHeight = face.material.map.image.height;
              for (let i = 1; i < labels.length; i++) {
                const pitch = (labels[i].y - labels[i - 1].y) / imageHeight * faceHeight;
                if (Math.abs(pitch - .085) > .0002) throw new Error(board.name + ' 实际印刷行高未固定为85毫米');
                result.fixedRowPitches++;
              }
              if (labels.some(p => Math.abs(p.size / imageHeight * faceHeight - .041) > .0002))
                throw new Error(board.name + ' 楼层字号随行数缩放');
              result.boardHeights[labels.length] = Math.round(actualHeight * 1000) / 1000;
              result.printedRows += labels.length;
            }
            for (const x of [-.48, -.24, 0, .24, .48]) for (const y of [-.48, -.24, 0, .24, .48]) {
              const p = board.localToWorld(new THREE.Vector3(data.width * x, data.height * y, .013));
              for (const tilt of [0, .15]) {
                const eye = p.clone().addScaledVector(normal, .7); eye.y -= tilt;
                const hit = new THREE.Raycaster(eye, p.clone().sub(eye).normalize(), 0, .8)
                  .intersectObject(world.group, true)[0];
                if (hit?.object !== face) throw new Error(board.name + ' 被遮挡：' + [x, y]);
                result.faceRays++;
              }
              const backing = new THREE.Raycaster(p.clone().addScaledVector(normal, -.026), normal.clone().negate(), 0, .045)
                .intersectObject(world.group, true).find(hit => !hit.object.material.transparent);
              if (!backing) throw new Error(board.name + ' 未贴合实墙');
              result.backingRays++;
            }
            if (!isMap && data.serves.includes('DT5')) {
              if (data.serves.includes('LT2')) throw new Error('污物电梯仍与楼梯共用索引');
              const lift = world.floor.lifts.find(item => item.id === 'DT5');
              if (world.floor.id === 1) {
                const entry = world.doors.find(door => Math.hypot(door.x - 10.94, door.z - 2.701) < .02);
                if (!entry || Math.abs(centre.x - entry.x) > .02 || Math.abs(centre.z - 5.44) > .025 || normal.z > -.99)
                  throw new Error(board.name + ' 未对正LT2南门');
                const cabinet = fireCabinetMounts(1).find(item => item.x > 12 && item.x < 13
                  && Math.abs(item.z - centre.z) < .04);
                if (!cabinet || cabinet.x - cabinet.width / 2 - (centre.x + data.width / 2) < .10)
                  throw new Error(board.name + ' 距同墙消火栓不足100毫米');
              } else if (Math.abs(centre.z - lift.front[1]) > .02 || Math.abs(centre.x - 9.516) > .025 || normal.x < .99) {
                throw new Error(board.name + ' 未设在电梯门正对的西墙');
              }
              if (!readableFrom(lift)) throw new Error(board.name + ' 从污物电梯候梯位置不可见');
              result.serviceLiftBoards++;
            }
            if (data.serves.includes('LT2')) {
              if (data.serves.length !== 1 || Math.abs(data.at[1] - (isMap ? .975 : 1.865)) > .002 || Math.abs(normal.x - 1) > .001)
                throw new Error('LT2索引与位置牌未在平台西墙独立并排安装');
              if (!isMap) result.serviceStairBoards++;
              // Opening the adjacent leaf must not strike the mounted board.
              for (const door of world.doors.filter(door => Math.hypot(door.x - centre.x, door.z - centre.z) < 2)) {
                for (const progress of [.5, 1]) {
                  door.open = 0; door.activate(); door.update(progress / 2.6, null, 'manual');
                  h.scene.updateMatrixWorld(true);
                  for (const x of [-.48, 0, .48]) for (const y of [-.48, 0, .48]) {
                    const p = board.localToWorld(new THREE.Vector3(data.width * x, data.height * y, .013));
                    const contact = new THREE.Raycaster(p, normal, .001, .015)
                      .intersectObject(world.group, true).find(hit => !hit.object.material.transparent);
                    if (contact) throw new Error('LT2门扇距楼梯索引不足15毫米');
                  }
                }
                door.hold = 0; door.update(1, null, 'manual');
              }
            }
            if (isMap) result.maps++; else result.boards++;
          }
        }
        if (result.boards !== 18 || result.maps !== 9 || result.printedRows !== 264
          || result.fixedRowPitches !== 246 || result.westLiftSightlines !== 6
          || result.serviceLiftBoards !== 3 || result.serviceStairBoards !== 3
          || result.liftCoverage !== 21 || result.stairCoverage !== 9
          || result.mixedBasementBoards !== 3 || result.roofBoards !== 3)
          throw new Error('楼层索引覆盖不足');
        return result;
      })()`);
      results.push({ mobile, streaming, ...result });
    }
    assert.deepEqual(browser.errors, []);
  } finally { await browser.close(); }
}
console.log(JSON.stringify(results));
