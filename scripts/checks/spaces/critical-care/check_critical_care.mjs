export function checkCriticalCare(h, THREE, inPolygon) {
  const assert = (ok, text) => { if (!ok) throw new Error(text); };
  const result = { beds: 0, rails: 0, railOpenings: 0, controls: 0, mattressSegments: 0,
    casterSets: 0, lowVertices: 0, eicuBridges: 0, suspensionPoints: 0, terminals: 0,
    aisleSamples: 0, playerSteps: 0, resuscitationBeamsRetained: 0 };
  h.scene.updateMatrixWorld(true);
  for (const b of h.built) {
    const beds = [], bridges = [];
    b.group.traverse(o => {
      if (o.userData.criticalCareBed) beds.push(o);
      if (o.userData.eicuPendant) bridges.push(o);
    });
    assert(beds.length === [16, 1, 9][b.floor.id - 1], '抢救与重症病床须完整安装在原床位');
    for (const bed of beds) {
      const parts = { criticalRail: [], criticalBedControl: [], criticalCaster: [], criticalMattress: [] };
      bed.traverse(o => { for (const key of Object.keys(parts)) if (o.userData[key]) parts[key].push(o); });
      assert(Object.values(parts).every(p => p.length === 4), '重症床须有四片护栏、四段床垫、四套脚轮与四面控制');
      for (const rail of parts.criticalRail) {
        const z = rail.position.z, tall = z < 0 ? .38 : .30, side = Math.sign(rail.position.x);
        const point = bed.localToWorld(new THREE.Vector3(side * .70, .815 + tall / 2 - .0875, z));
        const direction = new THREE.Vector3(-side, 0, 0).transformDirection(bed.matrixWorld);
        const hit = new THREE.Raycaster(point, direction, 0, .36).intersectObject(rail, true);
        assert(hit.length === 0, '护栏把手须为真正贯通开孔'); result.railOpenings++;
      }
      for (const caster of parts.criticalCaster) {
        const box = new THREE.Box3().setFromObject(caster);
        assert(Math.abs(box.min.y - b.floor.y) < .002, '重症病床大脚轮须实际落地');
      }
      result.beds++; result.rails += 4; result.controls += 4; result.mattressSegments += 4; result.casterSets += 4;
    }
    for (const item of [...beds, ...bridges]) {
      const at = item.getWorldPosition(new THREE.Vector3());
      const room = b.floor.rooms.find(r => inPolygon(r, at.x, at.z));
      assert(room && item.userData.clinicalFootprint, '病床和床旁终端须具有实际碰撞');
      item.traverse(mesh => {
        if (!mesh.isMesh) return;
        const position = mesh.geometry.attributes.position;
        for (let i = 0; i < position.count; i++) {
          const p = mesh.localToWorld(new THREE.Vector3().fromBufferAttribute(position, i));
          if (p.y < b.floor.y + .005 || p.y > b.floor.y + 1.8) continue;
          assert(inPolygon(room, p.x, p.z) && !b.collision.clear(p.x, p.z, .008, false),
            '床头尾板、护栏、脚轮和吊梁终端须在原净空间内并参与碰撞'); result.lowVertices++;
        }
      });
    }
    for (const bridge of bridges) {
      const mounts = [], terminals = [], monitors = [];
      bridge.traverse(o => {
        if (o.userData.eicuSuspension) mounts.push(o);
        if (o.userData.eicuTerminal) terminals.push(o);
        if (o.userData.eicuMonitor) monitors.push(o);
      });
      assert(mounts.length === 2 && terminals.length === 2 && monitors.length === 1,
        'EICU须为双端悬吊桥式梁和分置床旁终端');
      for (const mount of mounts) {
        const box = new THREE.Box3().setFromObject(mount);
        assert(Math.abs(box.max.y - b.floor.y - b.floor.ceiling) < .002, '吊梁两端须接至实际吊顶');
      }
      result.eicuBridges++; result.suspensionPoints += 2; result.terminals += 2;
    }
    if (b.floor.id === 1) for (let i = 1; i <= 16; i++) {
      const beam = b.group.getObjectByName(`抢救床 ${String(i).padStart(2, '0')} · 吊塔与心电监护`);
      assert(beam, '抢救大厅原横梁吊臂须保留'); result.resuscitationBeamsRetained++;
    }
  }
  assert(result.eicuBridges === 7, 'EICU七床均须配桥式吊梁');
  const b = h.built[2], paths = [[[2.55,16.62],[2.55,37.20]],
    ...[16.62,20.22,24.74,27.55,31.10,33.91,37.20].map(z => [[2.55,z],[1.05,z]])];
  try {
    for (const path of paths) {
      const a = path[0], z = path[1], count = Math.ceil(Math.hypot(z[0]-a[0],z[1]-a[1])/.04);
      for (let i=0;i<=count;i++) {
        assert(b.collision.clear(a[0]+(z[0]-a[0])*i/count,a[1]+(z[1]-a[1])*i/count,.4,false),
          'EICU主通路和各床床尾须保留0.80米净宽'); result.aisleSamples++;
      }
      h.go(3,...a,...z); const player=h.player,p=player.position;
      for (const target of [z,a]) {
        player.keys.add('KeyW'); player.keyDeadline=Infinity;
        const steps=Math.ceil(Math.hypot(p.x-target[0],p.z-target[1])/.025);
        for(let i=0;i<steps+100;i++) {
          const remaining=Math.hypot(p.x-target[0],p.z-target[1]); if(remaining<.0001)break;
          player.yaw=Math.atan2(p.x-target[0],p.z-target[1]); player.speed=1.72;
          const dt=Math.min(.025,remaining)/1.72;
          for(const door of b.doors)door.update(dt,p,'auto');
          player.update(dt,b.collision,false); result.playerSteps++;
        }
        assert(Math.hypot(p.x-target[0],p.z-target[1])<.001,'EICU床尾实际往返受阻：'+target+' / '+p.x+','+p.z);
      }
      player.resetInput();
    }
  } finally { h.player.resetInput(); for(const door of b.doors){door.hold=0;door.update(10,null,'manual');} }
  return result;
}

export function checkRoomDirectory(h) {
  const assert = (ok, text) => { if (!ok) throw new Error(text); };
  const result = { groups: 0, rooms: 0, jumps: 0, mapNumberChecks: 0, perFloor: [] };
  const expectedGroups = {
    1: ['接诊与候诊', '急诊诊室', '抢救与治疗', '医技检查', '影像阅片与值班', '急诊药房', '医护值班', '住院入口与交通'],
    2: ['输液护理', '儿科诊疗与值班', '检验采样', '手术与介入', '医护生活与教学'],
    3: ['急诊病房与留观', '病房卫生间', 'EICU重症监护', '病区办公'],
  };
  const removed = ['急诊四联玻璃入口', '药房北门平台', '住院部入口门廊', '急诊至住院入口平台', '住院楼15层外观', '天井侧外立面'];
  for (const b of h.built) {
    const views = b.floor.views, groups = b.floor.viewGroups;
    assert(groups.flatMap(g => g.views).every((v,i) => v === views[i]), '房间列表须按功能区稳定排列');
    assert(new Set(views.map(v=>v.name)).size===views.length, '房间观察点不可重复');
    assert(JSON.stringify(groups.map(group => group.name)) === JSON.stringify(expectedGroups[b.floor.id]), '功能区分类及顺序错误');
    assert(groups.every(group => group.views.length > 0), '不得显示空分区');
    assert(!views.some(view => removed.includes(view.name)), '建筑调试观察点不得出现在公开目录');
    assert(views.every(v=>!/(细节|圆弧|北墙|南墙|导向|吊牌|消火栓|资质牌|计时控制|灯光控制)/.test(v.name)),
      '用户目录不得显示调试及表面检查机位');
    h.ui.guide(b.floor.id);
    const headings=[...document.querySelectorAll('#viewList .view-group h4')];
    assert(headings.length===groups.length,'地图须显示功能区分组标题');
    assert(document.querySelectorAll('#viewList details > summary').length === groups.length, '功能区须支持原生展开与收起');
    for(const [i,view]of views.entries()) {
      assert(b.collision.clear(view.x,view.z,.235,false),'房间观察点必须可站立：'+view.name);
      h.ui.guide(b.floor.id);
      const button = document.querySelectorAll('#viewList button')[i];
      const marker = document.querySelectorAll('#mapPoints button')[i];
      assert(button.querySelector('strong').textContent === view.name && button.querySelector('.view-number').textContent === String(i + 1).padStart(2, '0'), '房间列表编号或名称错误');
      assert(marker.textContent === String(i + 1) && marker.getAttribute('aria-label') === `${i + 1} · ${view.name}`, '地图编号须与房间列表一一对应');
      result.mapNumberChecks++;
      button.closest('details').open = true;
      button.click();
      assert(!document.getElementById('guide').open && Math.hypot(h.player.position.x-view.x,h.player.position.z-view.z)<.01,
        '地图房间观察点须准确跳转：'+view.name); result.jumps++;
    }
    result.groups+=groups.length; result.rooms+=views.length;
    result.perFloor.push({ floor: b.floor.id, groups: groups.length, rooms: views.length });
  }
  assert(result.groups === 17 && result.rooms === 73, '房间目录须保留17个功能区、73处有效房间观察点');
  return result;
}

// Inspect the real pre-batch fit-out: every critical bed has a fixed ceiling
// supply; no loose legacy gas panel is generated behind freestanding heads.
export function checkCriticalHeadPanels(h, THREE) {
  const assert = (ok, text) => { if (!ok) throw new Error(text); };
  const result = { beds: 0, legacyPanels: 0, eicuBridges: 0, resuscitationPendants: 0,
    suspensionRays: 0, monitorSupports: 0, eicuVentilators: 0, resuscitationVentilators: 0, ventilatorScreenRays: 0 };
  h.scene.updateMatrixWorld(true);
  const vec = (x, y, z) => new THREE.Vector3(x, y, z);
  const checkVentilator = (device, pendant, world) => {
    const mount = device.parent.getObjectByName('呼吸机托架');
    const contact = device.localToWorld(vec(0, 1.0, .024));
    assert(mount && new THREE.Raycaster(contact, vec(0, -1, 0), 0, .055).intersectObject(mount, true).length,
      '呼吸机托盘须实际接到承托臂：' + pendant.name);
    const display = device.getObjectByName('呼吸机 · 控制屏');
    assert(display?.material.map, '呼吸机须有控制屏：' + pendant.name);
    const front = display.getWorldDirection(vec());
    assert(front.dot(pendant.getWorldDirection(vec())) > .99, '呼吸机屏须朝向床尾：' + pendant.name);
    for (const dx of [-.11, 0, .11]) {
      const target = display.localToWorld(vec(dx, 0, 0));
      const hit = new THREE.Raycaster(target.clone().addScaledVector(front, .65), front.clone().negate(), 0, .655)
        .intersectObject(world.group, true).find(hit => !hit.object.material.transparent);
      assert(hit?.object === display, '呼吸机屏被其他设备遮挡：' + pendant.name);
      result.ventilatorScreenRays++;
    }
  };
  for (const world of h.built) {
    const beds = [], panels = [], pendants = [];
    world.group.traverse(o => {
      if (o.userData.criticalCareBed) beds.push(o);
      if (o.userData.oxygenPanel) panels.push(o);
      if (o.userData.eicuPendant || /抢救床 \d+ · 吊塔与心电监护/.test(o.name)) pendants.push(o);
    });
    assert(beds.length === [16, 1, 9][world.floor.id - 1], '实际重症床位数量不完整');
    for (const bed of beds) {
      const p = bed.getWorldPosition(vec()), yaw = bed.userData.patientBed.yaw;
      const head = p.clone().add(vec(-Math.sin(yaw) * 1.17, 1.27, -Math.cos(yaw) * 1.17));
      for (const panel of panels) {
        const centre = panel.localToWorld(vec(0, 1.27, 0));
        assert(centre.distanceTo(head) > .40, '重症床头仍有无承托的旧三色面板');
      }
      assert(pendants.some(o => o.getWorldPosition(vec()).distanceTo(p) < .01), '重症床须有对应供气吊塔');
      result.beds++;
    }
    for (const pendant of pendants) {
      const mounts = [];
      const devices = pendant.getObjectsByProperty('name', '呼吸机');
      pendant.traverse(o => { if (o.userData.eicuSuspension) mounts.push(o); });
      for (const mount of mounts) {
        const box = new THREE.Box3().setFromObject(mount);
        const p = vec((box.min.x + box.max.x) / 2, box.max.y - .12, (box.min.z + box.max.z) / 2);
        const hits = new THREE.Raycaster(p, vec(0, 1, 0), 0, .13).intersectObject(world.group, true);
        assert(hits.some(hit => Math.abs(hit.point.y - world.floor.y - world.floor.ceiling) < .002),
          'EICU吊梁悬挂座上方须有实际吊顶'); result.suspensionRays++;
      }
      if (pendant.userData.eicuPendant) {
        result.eicuBridges++;
        const monitor = pendant.getObjectByName('监护终端与屏幕后承托臂');
        assert(monitor && !new THREE.Box3().setFromObject(monitor).isEmpty(), 'EICU监护屏须保留承托臂');
        result.monitorSupports++;
        assert(devices.length === 1 && devices[0].parent.userData.eicuTerminal
          && devices[0].parent.getObjectByName('负压吸引瓶与连接管'), 'EICU吊梁供气侧须配置一台呼吸机并保留吸引瓶');
        checkVentilator(devices[0], pendant, world);
        result.eicuVentilators++;
      } else {
        const p = pendant.localToWorld(vec(-.37, world.floor.ceiling - .15, -.57));
        const hits = new THREE.Raycaster(p, vec(0, 1, 0), 0, .16).intersectObject(world.group, true);
        assert(hits.some(hit => Math.abs(hit.point.y - world.floor.y - world.floor.ceiling) < .001)
          && hits.some(hit => hit.point.y < world.floor.y + world.floor.ceiling - .01),
          '抢救供气吊塔须保留悬挂座与实际吊顶承托');
        result.suspensionRays++; result.resuscitationPendants++;
        if (world.floor.id === 1) {
          assert(devices.length === 1 && devices[0].parent === pendant, '一楼抢救床须在吊塔上安装一台呼吸机');
          checkVentilator(devices[0], pendant, world);
          result.resuscitationVentilators++;
        } else assert(devices.length === 0, '其他楼层的抢救吊塔应沿用原配置');
      }
    }
    result.legacyPanels += panels.length;
  }
  assert(result.legacyPanels === 5 && result.eicuBridges === 7 && result.resuscitationPendants === 19,
    '墙挂面板或供气吊塔配置异常：' + JSON.stringify(result));
  assert(result.eicuVentilators === 7 && result.resuscitationVentilators === 16, 'EICU及一楼抢救区呼吸机须逐床配齐');
  return result;
}
