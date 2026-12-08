// Fixed inspection poses belong to the audit, not the visitor's room directory.
export const REVIEW_VIEWS = {
  '急诊四联玻璃入口': [1,14.70,46.30,17.15,43.799,0,.018],
  '药房北门平台': [1,2.5,2.35,2.5,-.9,.02,-.38],
  '住院部入口门廊': [1,42,35.05,42,29.94,0,.53],
  '急诊至住院入口平台': [1,30.4,37.51,42,32.6,-.04,.12],
  '住院楼15层外观': [1,42,51.7,39,13,-.35,.66],
  '天井侧外立面': [1,12.6,24,16.45,23.5,-.023,1.04],
  '急诊候诊区窗户': [1,13.95,41.35,11.17,43.6,0,.018],
  '诊室走廊导视': [1,7.40,36.85,6,34.36,0,.018],
  '抢救大厅入口': [1,22.47,37.32,22.47,35.399,0,.018],
  '急诊科宣传栏': [1,25.44,38.10,25.44,35.50,0,.018],
  '医院资质牌': [1,22.97,41,22.97,43.65,0,.018],
  '急诊大厅综合吊牌': [1,17.157,43,17.157,37.70,0,.018],
  '急诊妇科检查床': [1,4.24,11.53,2.86,9.95,0,-.24],
  '急诊通道消火栓': [1,34.45,15.05,33.95,16.58,0,.018],
  '影像科入口导视': [1,23.60,6.90,22.05,5.689,0,.018],
  '综合科洗手池': [1,2,37.40,.906,39.137,0,-.32],
  '急诊检验入口': [2,47,6.76,47,4.30,4.5,.018],
  '五人间入口': [3,27.60,15.45,27.60,19.20,9,.018],
  '手术室灯床细节': [2,1.45,28.50,2.90,27.70,4.5,.22],
  '手术室内嵌设备': [2,4.50,27.45,5.68958,27.36,4.5,.04],
  '手术室计时控制': [2,4.15,28.25,5.68958,28.04,4.5,.04],
  '手术室北墙储物': [2,3.65,26.15,4.25,24.98082,4.5,.16],
  '手术室南墙护理与保温': [2,3.78,28.70,3.55,30.70851,4.5,-.03],
  '手术室圆弧墙角': [2,1.15,26.25,.43,25.13,4.5,.30],
  'DSA C臂与吊臂': [2,15.45,40.65,17.30,39,4.5,.12],
  'DSA护理与导管储物': [2,20.35,38.35,20.89143,38.35,4.5,.04],
  'DSA北墙护理与储物': [2,18.90,37.85,18.55,35.80966,4.5,.06],
  'DSA南墙储物与保温': [2,18.90,40.35,17.90,43.42117,4.5,.03],
  'DSA圆弧墙角': [2,19.60,36.65,20.72,35.95,4.5,.30],
  'DSA灯光控制': [2,19.10,42.35,18.96,43.42117,4.5,.04],
  'DSA计时控制': [2,18.18,42.35,18.28,43.42117,4.5,.04],
  'DSA麻醉与辅助设备': [2,18.90,37.10,17,37.70,4.5,-.08],
  '示教会议室讲台': [2,41.10,21.78,43.21,21.35,4.5,-.04],
  '成人输液座椅细节': [2,25.38,22.10,26.20,20.92,4.5,-.24],
  '儿童输液座椅细节': [2,26.85,13.10,25.64,12.11,4.5,-.20],
  '手术室入口': [2,4.45,23.05,2.70,24.691,4.5,-.12],
  'DSA 入口': [2,17.50,34,15.95,35.399,4.5,-.16],
  '急诊大厅左侧门导向': [1,15.10,37.56,8.699,37.56,0,.15],
  '急诊大厅右侧门导向': [1,22,37.51,27.599,37.51,0,.18],
  '输液区入口导向': [2,40.044,9.50,40.044,14.37,4.5,.24],
  '病区入口导向': [3,40.014,9.50,40.014,14.37,9,.24],
  '抢救病床近景': [1,19.70,25.50,18.55,24.45,0,-.25],
  '抢救大厅总览': [1,22.10,26.45,18.55,24.45,0,-.10],
  'EICU病床近景': [3,1.40,28.95,-.53,27.55,9,-.18],
  'EICU吊梁': [3,2.55,27.55,-.53,27.55,9,.32],
};

const REVIEW_ROOMS = {
  '手术室灯床细节': '急诊手术室', '手术室内嵌设备': '急诊手术室', '手术室计时控制': '急诊手术室',
  '手术室北墙储物': '急诊手术室', '手术室南墙护理与保温': '急诊手术室', '手术室圆弧墙角': '急诊手术室',
  'DSA护理与导管储物': 'DSA', 'DSA北墙护理与储物': 'DSA', 'DSA南墙储物与保温': 'DSA',
  'DSA圆弧墙角': 'DSA', 'DSA灯光控制': 'DSA', 'DSA计时控制': 'DSA', 'DSA麻醉与辅助设备': 'DSA',
  '示教会议室讲台': '急诊示教会议室', '成人输液座椅细节': '成人输液区', '儿童输液座椅细节': '儿童输液区',
};

// Compute collision-checked routes on the development scene, then replay them
// through ordinary input in the unmodified offline build.
export function planReviewRoutes(h, poses, inPolygon) {
  const routes = {};
  for (const [name, roomName] of Object.entries(REVIEW_ROOMS)) {
    const pose = poses[name], b = h.built[pose[0] - 1];
    const view = b.floor.views.find(v => v.name === roomName);
    const start = [view.x, view.z], end = pose.slice(1, 3);
    const room = b.floor.rooms.find(r => inPolygon(r, ...start));
    const clear = (x, z) => inPolygon(room, x, z) && b.collision.clear(x, z, .27, false);
    const line = (a, z) => {
      const steps = Math.ceil(Math.hypot(z[0] - a[0], z[1] - a[1]) / .03);
      for (let i = 0; i <= steps; i++) if (!clear(a[0] + (z[0] - a[0]) * i / (steps || 1),
        a[1] + (z[1] - a[1]) * i / (steps || 1))) return false;
      return true;
    };
    if (!room || !clear(...start) || !clear(...end)) throw new Error('Review stance is blocked: ' + name);
    let points;
    if (line(start, end)) points = [start, end];
    else {
      const queue = [[0, 0, -1]], seen = new Set(['0,0']);
      let found = -1;
      for (let i = 0; i < queue.length; i++) {
        const [x, z] = queue[i], p = [start[0] + x * .1, start[1] + z * .1];
        if (Math.hypot(p[0] - end[0], p[1] - end[1]) < .2 && line(p, end)) { found = i; break; }
        for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
          const key = (x + dx) + ',' + (z + dz);
          if (seen.has(key) || !clear(p[0] + dx * .1, p[1] + dz * .1)) continue;
          seen.add(key); queue.push([x + dx, z + dz, i]);
        }
      }
      if (found < 0) throw new Error('No walking route to inspection pose: ' + name);
      points = [end];
      for (let i = found; i >= 0; i = queue[i][2]) points.push([start[0] + queue[i][0] * .1, start[1] + queue[i][1] * .1]);
      points.reverse();
      const simplified = [points[0]];
      for (let i = 0; i < points.length - 1;) {
        let next = points.length - 1;
        while (next > i + 1 && !line(points[i], points[next])) next--;
        simplified.push(points[next]); i = next;
      }
      points = simplified;
    }
    routes[name] = { floor: b.floor.id, roomName, anchor: view, points: points.slice(1), pose };
  }
  return routes;
}

// Observe the position marker that the real minimap paints. This test-only
// adapter is injected by CDP; it never enters the production artifact.
export function installReviewMapProbe(mapView) {
  const canvas = document.getElementById('miniCanvas'), context = canvas.getContext('2d');
  const translate = context.translate, rotate = context.rotate;
  window.__auditMapPose = {};
  context.translate = function (x, z) {
    const [x0, z0, width, height] = mapView;
    const scale = Math.min((canvas.width - 12) / width, (canvas.height - 12) / height);
    Object.assign(window.__auditMapPose, {
      x: (x - canvas.width / 2) / scale + x0 + width / 2,
      z: (z - canvas.height / 2) / scale + z0 + height / 2,
    });
    return translate.call(this, x, z);
  };
  context.rotate = function (yaw) {
    window.__auditMapPose.yaw = -yaw;
    return rotate.call(this, yaw);
  };
}
