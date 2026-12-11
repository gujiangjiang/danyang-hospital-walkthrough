import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { browserSession } from '../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const floorFilter = Number(process.env.PLAQUE_FLOOR || 0);
const check = `(async () => {
  const h = window.__hospital, T = await import('/node_modules/three/build/three.module.js');
  const { checkRestroomSigns } = await import('/scripts/checks/wayfinding/check_restroom_signs.mjs');
  const { RESTROOMS, restroomAtDoor } = await import('/src/spaces/restrooms/public-layouts.js');
  const { WARD_ROOMS } = await import('/src/spaces/ward/layout.js');
  const { AREA_GATES } = await import('/src/spaces/wayfinding/area-gates.js');
  const { distanceToSegmentSq, inPolygon, span } = await import('/src/scene/spatial/polygons.js');
  const result = { plaques: 0, headers: 0, wardHeaders: 0, serviceWindows: 0, fixedGlass: 0, compact: 0, supported: 0,
    readable: 0, solidLayers: 0, doorStates: 0, requests: [], triangles: [], exceptions: [], omissions: [], coverage: [], curtainApproaches: [], doorwayViews: [], internalPairs: 0, doorwayApproaches: 0, issues: [] };
  for (const world of h.built.slice(0, 3)) {
    if (${floorFilter} && world.floor.id !== ${floorFilter}) continue;
    const { floor } = world, view = floor.views[0];
    await h.go(floor.id, view.x, view.z, view.lookX, view.lookZ);
    if (h.stream) await h.stream.prepare(floor.id, { x: view.x, z: view.z }, { overview: true });
    const { group, doors, collision } = world;
    for (const d of doors) { d.hold = 0; d.update(2, null, 'manual'); }
    h.scene.updateMatrixWorld(true);
    const meshes = [], plaques = [];
    group.traverse(o => {
      if (o.userData.roomWallPlaque || o.userData.roomHeaderPlaque) plaques.push(o);
      if (o.userData.departmentBlade) result.triangles.push({ floor: floor.id, title: o.userData.departmentBlade, ...o.userData.departmentEntrance });
      if (o.userData.roomPlaqueAudit) {
        result.requests.push(...o.userData.roomPlaqueAudit.map(a => ({ floor: floor.id, ...a })));
        result.exceptions.push(...o.userData.roomPlaqueAudit.filter(a => a.status === 'header' && !/^3[0-9]{2}房$/.test(a.title) || a.existingGuide).map(a => ({ floor: floor.id, ...a })));
      }
      if (o.userData.roomPlaqueOmissions) result.omissions.push(...o.userData.roomPlaqueOmissions.map(a => ({ floor: floor.id, ...a })));
      if (o.isMesh) meshes.push(o);
    });
    const bounds = new Map(meshes.map(o => [o, new T.Box3().setFromObject(o)]));
    const moving = (world.detailRoot ?? group).children[1];
    for (const plate of plaques) {
      const info = plate.userData.sign, shape = plate.userData.roomWallPlaque || plate.userData.roomHeaderPlaque;
      const horizontal = !!plate.userData.roomHeaderPlaque, scale = shape.scale || 1;
      const point = (x, y, z) => plate.localToWorld(new T.Vector3(x, y, z));
      const normal = plate.getWorldDirection(new T.Vector3()), center = point(0, 0, 0);
      const box = new T.Box3().setFromCenterAndSize(center, new T.Vector3(3.2, .8, 3.2));
      const near = meshes.filter(o => bounds.get(o).intersectsBox(box));
      const ray = (from, to, items = near) => {
        const direction = to.clone().sub(from), distance = direction.length();
        return new T.Raycaster(from, direction.normalize(), 0, distance + .0002).intersectObjects(items, false)[0];
      };
      const label = floor.id + 'F / ' + info.title + ' / ' + (shape.at || [plate.userData.serviceWindowPlaque]).join(',');
      const issue = (kind, detail) => result.issues.push({ label, kind, detail });
      if (shape.at) {
        const door = floor.doors.find(d => Math.hypot((d.a[0]+d.b[0])/2-shape.at[0],(d.a[1]+d.b[1])/2-shape.at[1])<.015);
        const edge = span(door.a,door.b), own = Math.sqrt(distanceToSegmentSq(center.x,center.z,door.a,door.b));
        if (Math.abs(Math.cos(plate.rotation.y)*edge.dx-Math.sin(plate.rotation.y)*edge.dz) < .995) issue('wrong-wall-orientation',plate.rotation.y);
        if (!horizontal && floor.doors.some(d => {
          const other=span(d.a,d.b);
          return d!==door && Math.abs(other.dx*edge.dx+other.dz*edge.dz)>.995
            && Math.abs((other.x-edge.x)*-edge.dz+(other.z-edge.z)*edge.dx)<.30
            && Math.sqrt(distanceToSegmentSq(center.x,center.z,d.a,d.b))+.015<own;
        })) issue('closer-to-other-door',own);
        if (!horizontal) {
          const nx = -edge.dz * shape.outward, nz = edge.dx * shape.outward;
          const approachCell = floor.rooms.find(poly => inPolygon(poly,
            edge.x + nx * ((door.depth || .18) / 2 + .30), edge.z + nz * ((door.depth || .18) / 2 + .30)));
          for (const across of [-.4, 0, .4]) {
            const front = point(info.width * across, 0, .20);
            if (approachCell && !inPolygon(approachCell, front.x, front.z)) issue('different-approach-room',front.toArray());
          }
        }
      }
      for (const [layer, x, bottom, z] of [['back', 0, -info.height / 2, .006], ['front', -info.width * .34, -info.height * (horizontal ? .36 : .4125), .018]]) {
        const hit = ray(point(x, bottom - .012, z), point(x, bottom + .003, z));
        if (hit?.object.material.userData.roomPlaqueLayer !== layer) issue('solid-layer', layer);
        else result.solidLayers++;
      }
      // Sample the rounded blue backing and the printed ivory polygon, away
      // from the deliberately exposed diagonal corner.
      const samples = [-.34, 0, .34].flatMap(x => [-.27, 0, .27].map(y => [x * info.width, y * info.height]));
      let supported = true;
      const supports = shape.mount === 'fixed-transom' ? [-.34, .34].map(x => [x * info.width, shape.frameHeight + .0185 - plate.position.y]) : samples;
      for (const [x, y] of supports) {
        const hit = ray(point(x, y, .04), point(x, y, -.025), near.filter(o => !o.material.userData.roomPlaquePart));
        if (!hit || Math.abs(hit.distance - .04) > (horizontal ? .014 : .009)) { supported = false; issue('support', [x, y, hit?.distance, hit?.object.name]); break; }
      }
      if (supported) result.supported++;
      let readable = true;
      for (const [x, y] of samples.filter(([x, y]) => !(x > 0 && y < -.01))) {
        const target = point(x, y, .0218), hit = ray(target.clone().addScaledVector(normal, .12), target);
        if (hit?.object.name !== '门牌印刷') { readable = false; issue('front', [x, y, hit?.object.name, hit?.distance]); break; }
      }
      const hasApproach = () => {
        const sides = floor.id === 1 && info.title === '妇产科值班室' ? [0, -.35, .35, -.65, -.95, -1.15] : [0, -.35, .35];
        for (const distance of [1.2, .9, .65, .45, .35]) for (const side of sides) {
          const eye = point(side, 1.67 - plate.position.y, distance);
          if (!collision.clear(eye.x, eye.z, .16)) continue;
          if (samples.filter(([x, y]) => !(x > 0 && y < -.01)).every(([x, y]) => {
            const target = point(x, y, .0218); return ray(eye, target)?.object.name === '门牌印刷';
          })) return true;
        }
        // A plaque beside an internal door can be read diagonally from the
        // usable doorway even when a bed prevents standing squarely before it.
        if (shape.at) {
          const door = floor.doors.find(d => Math.hypot((d.a[0]+d.b[0])/2-shape.at[0],(d.a[1]+d.b[1])/2-shape.at[1])<.015);
          const edge = span(door.a, door.b), nx = -edge.dz * shape.outward, nz = edge.dx * shape.outward;
          for (const distance of [.45, .65, .9, 1.2]) for (const side of [0, -.35, .35]) {
            const eye = new T.Vector3(edge.x + nx * distance + edge.dx * side, floor.y + 1.67,
              edge.z + nz * distance + edge.dz * side);
            if (!collision.clear(eye.x, eye.z, .16)) continue;
            if (samples.filter(([x, y]) => !(x > 0 && y < -.01)).every(([x, y]) =>
              ray(eye, point(x, y, .0218), meshes)?.object.name === '门牌印刷')) {
              result.doorwayViews.push({floor:floor.id,title:info.title,at:shape.at,eye:eye.toArray()});
              return true;
            }
          }
        }
        return false;
      };
      let approach = hasApproach();
      // Use the real doorway approach, including the ordinary plaque on the
      // left pier, rather than a viewpoint beside the plaque.
      if (floor.id === 2 && shape.at && Math.hypot(shape.at[0] - 4.9405, shape.at[1] - 35.399) < .02) {
        const eye = new T.Vector3(4.9405, floor.y + 1.67, 33.9);
        const visible = samples.filter(([x, y]) => !(x > 0 && y < -.01))
          .every(([x, y]) => ray(eye, point(x, y, .0218))?.object.name === '门牌印刷');
        if (!visible) issue('public-doorway-approach', eye.toArray());
        else result.doorwayApproaches++;
      }
      if (floor.id === 1 && shape.at) {
        const view = [[31.2,25.51,30,25.51], [28.503,17.299,28.5,15.8], [27.599,33.9595,26.2,33.9595]]
          .find(([x,z]) => Math.hypot(shape.at[0]-x,shape.at[1]-z)<.02);
        if (view) {
          const eye = new T.Vector3(view[2], floor.y + 1.67, view[3]);
          if (!collision.clear(eye.x,eye.z,.16) || !samples.filter(([x,y]) => !(x>0&&y<-.01))
            .every(([x,y]) => ray(eye,point(x,y,.0218),meshes)?.object.name === '门牌印刷'))
            issue('rescue-doorway-approach', eye.toArray());
        }
      }
      // The requested gynecology glass mounting may sit behind the closed
      // privacy curtain. Verify a real sightline after opening, then restore it.
      if (floor.id === 1 && info.title === '妇产科值班室') {
        const curtains = world.exhibits.filter(e => e.curtain?.name.startsWith('急诊妇科 ·'));
        const initial = curtains.map(e => e.curtain.userData.control.state.closed);
        const closedReadable = approach;
        try {
          for (const e of curtains) { e.curtain.userData.control.state.closed = false; e.curtain.userData.control.restore(); }
          h.scene.updateMatrixWorld(true);
          approach = hasApproach();
          result.curtainApproaches.push({title:info.title,closedReadable,openReadable:approach});
        } finally {
          curtains.forEach((e,i) => { e.curtain.userData.control.state.closed = initial[i]; e.curtain.userData.control.restore(); });
        }
      }
      if (!approach) issue('approach', plate.position.toArray());
      if (readable && approach) result.readable++;
      const nearby = doors.filter(d => Math.hypot(d.x - center.x, d.z - center.z) < 2.8);
      for (const advance of [0, .20, .60]) {
        if (advance) for (const d of nearby) { d.activate(); d.update(advance, null, 'manual'); }
        h.scene.updateMatrixWorld(true);
        let collisionHit;
        for (const [x, y] of samples) {
          const hit = new T.Raycaster(point(x, y, .022), normal.clone().negate(), 0, .022).intersectObject(moving, true)[0];
          if (hit) { collisionHit = [advance, hit.object.name, hit.distance]; break; }
        }
        if (collisionHit) issue('door-contact', collisionHit);
        result.doorStates++;
      }
      for (const d of nearby) { d.hold = 0; d.update(2, null, 'manual'); }
      if (horizontal) result.headers++; else result.plaques++;
      if (shape.mount === 'fixed-glass') result.fixedGlass++;
      if (scale < 1) result.compact++;
    }
    for (const request of result.requests.filter(a => a.floor === floor.id)) {
      if (request.existingGuide) {
        let guide = false;
        group.traverse(o => { if (o.userData.areaGate?.id === request.existingGuide) guide = true; });
        if (!guide) result.issues.push({ request, kind: 'missing-area-guide' });
        continue;
      }
      const installed = [];
      group.traverse(o => {
        const info = o.userData.roomWallPlaque || o.userData.roomHeaderPlaque;
        if (info?.at && info.at.every((value, i) => Math.abs(value - request.at[i]) < .001)
          && o.userData.sign?.title === request.title && info.outward === request.outward) installed.push(o);
      });
      if (installed.length !== 1) result.issues.push({ request, kind: 'missing-or-duplicate', count: installed.length });
      if (request.status === 'header' && !request.reason) result.issues.push({request,kind:'missing-mount-reason'});
    }
    const sanitary = floor.districts.filter(r => r.poly && (r.kind === 'wc' || r.wardBathroom || r.wardBathroomAnte || r.restroomAnte || r.kind === 'wash' && /卫生|淋浴|盥洗/.test(r.name)));
    for (const plate of plaques) {
      const p = plate.localToWorld(new T.Vector3(0, 0, .08));
      if (sanitary.some(r => inPolygon(r.poly, p.x, p.z))) result.issues.push({ floor: floor.id, kind: 'inside-bathroom', title: plate.userData.sign.title, at: [p.x, p.z] });
      if (floor.clinicalRooms?.some(r => inPolygon(r.inner, p.x, p.z))) result.issues.push({ floor: floor.id, kind: 'inside-operating-room', title: plate.userData.sign.title, at: [p.x, p.z] });
      if (plate.userData.wardRoomSign) {
        result.wardHeaders++;
        if (!plate.userData.roomHeaderPlaque) result.issues.push({ kind: 'ward-portrait', title: plate.userData.sign.title });
      }
      if (plate.userData.serviceWindowPlaque) result.serviceWindows++;
    }
    for (const omission of result.omissions.filter(a => a.floor === floor.id)) {
      if (plaques.some(plate => {
        const at = (plate.userData.roomWallPlaque || plate.userData.roomHeaderPlaque).at;
        return at?.every((v, i) => Math.abs(v - omission.at[i]) < .015);
      })) result.issues.push({ kind: 'internal-door-sign', omission });
    }
    if (floor.id === 3 && plaques.filter(o => o.userData.wardRoomSign).length !== WARD_ROOMS.length) result.issues.push({ kind: 'missing-ward-header' });
    // Account for every original doorway. These are the deliberately unsigned
    // connections checked against the large plans, rather than a missing-room
    // counter derived from the installation algorithm.
    const unsigned = {
      1: [[33.9195,26.101,'洗胃同功能区域内部联通门'],[52.796,13.034,'同一电梯厅的通道门'],
        [59.5525,8.1,'原图未命名的小检修门']],
      2: [[9.91,6.9005,'等候区至公共走廊'],[52.798,6.9005,'检验区公共走廊通道'],
        [22.3435,29.881,'原图未命名前室通道'],[23.999,4.6105,'原图未命名检验辅助小间'],
        [59.4,8.1,'原图未命名检修门']],
      3: [[55.507,11.946,'同一病房走廊的通道门']],
    };
    for (const door of floor.doors) {
      const edge=span(door.a,door.b),at=[edge.x,edge.z],near=p=>p?.every((v,i)=>Math.abs(v-at[i])<.02);
      const installed=plaques.filter(o=>near((o.userData.roomWallPlaque||o.userData.roomHeaderPlaque).at));
      const triangle=result.triangles.find(p=>p.floor===floor.id&&near(p.at));
      const omitted=result.omissions.find(p=>p.floor===floor.id&&near(p.at));
      const gate=AREA_GATES[floor.id].find(p=>near(p.at));
      const reviewed=unsigned[floor.id].find(p=>near(p.slice(0,2)));
      const lettering=floor.id===1&&[[27.599,33.9595],[22.4725,35.399]].some(near);
      const classification=installed.length?'门口双层牌':triangle?'科室三角牌':omitted?'内部卫浴不挂牌'
        :door.wardAntePartition||door.wardBathroomAnte?'病房内部玻璃隔断':gate?'公共区域方向牌'
          :lettering?'抢救室门扇功能文字':door.type==='entrance'?'外入口整体导视':reviewed?.[2];
      result.coverage.push({floor:floor.id,at,evidence:door.evidence,classification,titles:installed.map(o=>o.userData.sign.title)});
      if(!classification)result.issues.push({kind:'unaccounted-door',floor:floor.id,at,evidence:door.evidence});
    }
    const required={
      1:[[12.9415,29.669,'天井'],[14.4,31.1995,'楼梯间 LT3'],[10.9405,2.701,'楼梯间 LT2'],
        [45.599,8.9505,'楼梯间 LT1'],[48.264,8.13,'楼梯间 LT1'],[14.4,34.0485,'挂号收费处'],
        [21.3,34.0485,'挂号收费处'],[15.801,13.0705,'卫生间'],[19.649,13.1635,'卫生间'],
        [28.503,17.299,'库房'],[20.4,11.6905,'设备存放间'],[22.0895,9.9,'抢救大厅'],
        [27.599,33.9595,'急救平台']],
      2:[[4.9405,35.399,'恢复区'],[5.891,38.574,'恢复区'],[24.9995,5.499,'急诊检验'],
        [6.001,15.911,'新风机房/排烟机房'],[56.398,5.7,'水处理间'],[58.9805,5.7,'清洗间'],
        [6.784,40.801,'UPS'],[9.709,40.299,'设备间']],
      3:[[7.0505,5.7,'污洗间/晾晒间'],[4.2315,16.3,'倒便间'],[21.3,27.0765,'UPS'],
        [18.995,35.399,'汇流排'],[22.5935,35.399,'风机房']],
    };
    for(const [x,z,title] of required[floor.id])if(!plaques.some(o=>{
      const info=o.userData.roomWallPlaque||o.userData.roomHeaderPlaque;
      return info.at&&Math.hypot(info.at[0]-x,info.at[1]-z)<.02&&o.userData.sign.title===title;
     }))result.issues.push({kind:'required-entrance-missing',floor:floor.id,at:[x,z],title});
    const ordinaryPlaques = {
      1: [[4.2585,32.7,-1,'清创室'],[4.2585,32.7,1,'急诊创伤科'],
        [4.3565,35.509,-1,'急诊创伤科'],[4.3565,35.509,1,'急诊综合科'],
        [31.2,25.51,-1,'洗胃室'],[28.503,17.299,1,'库房'],
        [27.241,16.06,-1,'抢救大厅'],[27.241,16.06,1,'医护工作区'],
        [10.791,15.439,-1,'抢救大厅'],[22.0895,9.9,1,'抢救大厅'],[27.599,33.9595,1,'急救平台']],
      2: [[4.9405,35.399,-1,'恢复区'],[3.901,33.8115,-1,'谈话间'],
        [5.891,38.574,-1,'护士站'],[5.891,38.574,1,'恢复区'],[61.798,6.899,1,'检验科办公室']],
      3: [[27.599,12.7885,1,'治疗室',.8],[57.0695,3.302,1,'开水间',.8]],
    };
    for (const [x,z,outward,title,scale = 1] of ordinaryPlaques[floor.id] || []) {
      const plate = plaques.find(o => {
        const p=o.userData.roomWallPlaque;
        return p?.at && Math.hypot(p.at[0]-x,p.at[1]-z)<.02 && p.outward===outward && o.userData.sign.title===title;
      });
      if (!plate || plate.userData.roomWallPlaque.scale !== scale) result.issues.push({kind:'required-ordinary-plaque',floor:floor.id,at:[x,z],outward,title});
      if (plate && floor.id === 2 && title === '恢复区' && Math.hypot(x - 4.9405, z - 35.399) < .02
        && !(plate.position.x > 5.69 && plate.position.x < 6.6 && Math.abs(plate.position.z - 35.31) < .01))
        result.issues.push({kind:'recovery-not-on-left-wall',position:plate.position.toArray()});
      if (plate && floor.id === 2 && title === '谈话间'
        && Math.hypot(plate.position.x - 3.99, plate.position.z - 34.541) > .001)
        result.issues.push({kind:'consultation-plaque-displaced',position:plate.position.toArray()});
      if (plate && floor.id === 3 && title === '开水间') {
        const width = plate.userData.sign.width;
        const eye = new T.Vector3(56.93,floor.y+1.67,4.52);
        if (plate.position.x-width/2 <= 55.958+.648/2+.005
          || plate.position.x+width/2 >= 56.570-.037/2-.005
          || Math.abs(plate.position.z-3.391)>.001)
          result.issues.push({kind:'hot-water-plaque-not-between-hydrant-and-door',position:plate.position.toArray()});
        if (!collision.clear(eye.x,eye.z,.16) || ![-.34,0,.34].every(x=>[-.27,0,.27].filter(y=>!(x>0&&y<-.01)).every(y=>{
          const target=plate.localToWorld(new T.Vector3(width*x,plate.userData.sign.height*y,.0218));
          const vector=target.clone().sub(eye);
          return new T.Raycaster(eye,vector.clone().normalize(),0,vector.length()+.001).intersectObjects(meshes,false)[0]?.object.name==='门牌印刷';
        }))) result.issues.push({kind:'hot-water-doorway-approach',eye:eye.toArray()});
      }
    }
    // Independently reviewed CAD thresholds: [-normal approach title,
    // +normal approach title]. Each face names the destination across it.
    const internalPairs = {
      1: [[4.2585,32.7,'清创室','急诊创伤科'],[4.3565,35.509,'急诊创伤科','急诊综合科'],
        [28.099,1.6805,'CT','控制室'],[31.301,4.999,'DR','控制室'],
        [1.405,23.5285,'眼科值班室','急诊眼科'],[1.405,28.8715,'急诊耳鼻喉科','耳鼻喉科值班室'],
        [1.405,33.6885,'创伤科值班室','急诊创伤科'],[1.405,21.7845,'胸痛卒中','胸痛卒中科值班室'],
        [1.405,17.8605,'急诊口腔科','口腔科值班室'],[1.405,13.7925,'心电科值班室','心电图室'],
        [1.405,11.2095,'急诊妇科','妇产科值班室'],
        [27.241,16.06,'抢救大厅','医护工作区'],[10.791,15.439,'抢救大厅','急诊交通核'],
        [22.0895,9.9,null,'抢救大厅'],[27.599,33.9595,null,'急救平台']],
      2: [[2.4425,24.691,'急诊手术室',null],[1.1475,31.001,null,'急诊手术室'],
        [3.7885,3.3,'处置间','污物暂存'],[-.03,26.3315,null,'急诊手术室'],
        [-.8595,31.001,'洗消间','病员准备间'],[9.709,40.299,'设备间','控制室'],
        [6.784,40.801,'UPS','护士站'],[22.1525,40.5,'材料库','库房'],
        [.08,19.9495,'儿科值班室','急诊儿科'],[62.3905,11.1,'检验科办公室','检验科值班室'],
        [5.891,38.574,'护士站','恢复区'],[14.402,38.8205,'DSA手术室',null],
        [15.949,35.399,'DSA手术室',null]],
      3: [[5.971,4.1615,'污物暂存','污洗间/晾晒间'],[8.699,36.2095,'EICU准备间','EICU值班室'],
        [57.1155,.959,'开水间','晾衣间'],[38.398,2.7285,'器械室','配餐间'],[4.2315,16.3,'处置间','倒便间']],
    };
    for (const [x,z,negative,positive] of internalPairs[floor.id]) {
      for (const [outward,title] of [[-1,negative],[1,positive]]) {
        const matching = plaques.filter(o => {
          const p=o.userData.roomWallPlaque||o.userData.roomHeaderPlaque;
          return p.at && Math.hypot(p.at[0]-x,p.at[1]-z)<.02 && p.outward===outward && (title === null || o.userData.sign.title===title);
        });
        if (matching.length!==(title === null ? 0 : 1)) result.issues.push({kind:'internal-functional-entrance',floor:floor.id,at:[x,z],outward,title,count:matching.length});
      }
      result.internalPairs++;
    }
    const incompleteTitles = /^(开水|晾衣|处置|倒便|被服|暂存|水处理|清洗|采样|洗消|病员准备|缓冲|抢救|隔离|成人隔离|儿童隔离|设备存放|污洗[/]晾晒|EICU 准备|挂号收费|急诊值班|急诊示教会议|检验科值班|检验科办公|存放)$/;
    for (const plate of plaques) if (incompleteTitles.test(plate.userData.sign.title))
      result.issues.push({kind:'incomplete-room-title',floor:floor.id,title:plate.userData.sign.title});
    if (floor.id===1 && plaques.some(o => {
      const p=o.userData.roomWallPlaque||o.userData.roomHeaderPlaque;
      return p.at && Math.hypot(p.at[0]-33.9195,p.at[1]-26.101)<.02;
    })) result.issues.push({kind:'same-function-internal-door-has-plaque'});
    if (floor.id===2) for (const [x,z,id] of [[14.29,34.0045,'dsa'],[4.801,23.749,'surgery']]) {
      if (plaques.some(o => { const p=o.userData.roomWallPlaque||o.userData.roomHeaderPlaque;
        return p.at && Math.hypot(p.at[0]-x,p.at[1]-z)<.02;
      })) result.issues.push({kind:'duplicate-scrub-gateway',id});
    }
    if(floor.id===1){
      for (const title of ['创伤科值班室', '妇产科值班室']) {
        const plaque = plaques.find(o => o.userData.sign.title === title);
        if (plaque?.userData.roomWallPlaque?.mount !== 'fixed-glass') result.issues.push({kind:'duty-not-on-glass',title});
      }
    }
    if (!h.stream) continue;
    // Signs belong to the structural shell and must survive a later visit.
    const count = plaques.length;
    h.stream.releaseShell(world);
    await h.go(floor.id, view.x, view.z, view.lookX, view.lookZ);
    let rebuilt = 0; world.group.traverse(o => { if (o.userData.roomWallPlaque || o.userData.roomHeaderPlaque) rebuilt++; });
    if (rebuilt !== count) result.issues.push({ floor: floor.id, kind: 'rebuild', expected: count, actual: rebuilt });
  }
  if (!h.stream) result.restrooms = checkRestroomSigns(h, T, RESTROOMS, restroomAtDoor);
  return result;
})()`;

const results = [];
const scenarios = process.env.PLAQUE_QUICK ? [{mobile:false,streaming:false}]
  : process.env.PLAQUE_PAIR ? [{mobile:false,streaming:false},{mobile:true,streaming:true}]
    : [false,true].flatMap(mobile=>[false,true].map(streaming=>({mobile,streaming})));
for (const {mobile,streaming} of scenarios) {
  const browser = await browserSession({ mobile });
  try {
      await browser.navigate(streaming ? origin : new URL('?scene=full', origin).href);
      const result = await browser.evaluate(check);
      results.push({ mobile, streaming, ...result });
    assert.deepEqual(browser.errors, []);
  } finally { await browser.close(); }
}
const output = process.env.TEST_ARTIFACTS || path.join(os.tmpdir(), 'opencode');
fs.writeFileSync(path.join(output, 'room-wall-plaques.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results.map(({ requests, exceptions, triangles, omissions, coverage, ...result }) =>
  ({ ...result, requests: requests.length, exceptions: exceptions.length, triangles: triangles.length, omissions: omissions.length,doors:coverage.length }))));
if (!process.env.PLAQUE_DIAGNOSTIC) for (const result of results) {
  assert.deepEqual(result.issues, [], '双层门牌存在承托、视线或门扇净空问题');
  if (floorFilter) continue;
  assert.equal(result.triangles.length, 14, '诊室及医技三角牌覆盖变化');
  assert.equal(result.requests.length, 251, '房间门牌清单覆盖变化');
  assert.equal(result.plaques, 213, '双层墙牌数量变化');
  assert.equal(result.headers, 37, '双层窄横牌数量变化');
  assert.equal(result.fixedGlass, 18, '固定玻璃牌数量变化');
  assert.equal(result.coverage.length, 310, '逐门检查未覆盖全部CAD门洞');
  assert.equal(result.wardHeaders, 18, '病房窄横牌数量变化');
  assert.equal(result.serviceWindows, 2, '收费或取药窗口新横牌缺失');
  assert.equal(result.exceptions.length, 20, '窄墙改横牌及公共导视清单变化');
  assert.equal(result.internalPairs, 33, '逐面核对功能门、北门单向名称及急救平台出口');
  assert.equal(result.doorwayApproaches, 1, '恢复区公共入口须从门前可读');
}
