import assert from 'node:assert/strict';
import { browserSession } from '../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    await browser.navigate(new URL('?scene=full', origin).href);
    const result = await browser.evaluate(`(async()=>{
      const h=window.__hospital;
      const assert=(ok,message)=>{if(!ok)throw new Error(message)};
      const [THREE,{inPolygon},{currentRoom},{checkRoomLabels},{checkOffices},officeLayouts]=await Promise.all([
        import('/node_modules/three/build/three.module.js'),
        import('/src/scene/spatial/polygons.js'),
        import('/src/interaction/navigation/room-location.js'),
        import('/scripts/checks/wayfinding/check_room_labels.mjs'),
        import('/scripts/checks/spaces/staff/check_offices.mjs'),
        import('/src/spaces/staff/offices/layouts.json'),
      ]);
      const labels=checkRoomLabels(h,currentRoom);
      const offices=checkOffices(h,THREE,officeLayouts.default,inPolygon,currentRoom);
      const anchors=[
        [1,32.093,20.867,'抢救大厅 · 治疗室'],
        [1,7.777,2.228,'急诊走廊'],
        [1,49.255,6.804,'病员电梯厅 · 走廊'],
        [3,18.652,18.822,'急诊医生办公室'],
        [3,15.037,37.605,'EICU医生办公室'],
        [3,17.83,.80,'301病房卫生间'],
        [3,17.93,2.49,'301病房'],
      ];
      const locations=[];
      for(const [floor,x,z,name] of anchors){
        await h.go(floor,x,z,x+1,z);
        await new Promise(resolve=>{const end=performance.now()+260;function tick(){
          if(performance.now()>end)return resolve();requestAnimationFrame(tick)}tick()});
        const room=document.getElementById('roomText').textContent, stats=document.getElementById('floorText').textContent;
        assert(room===name,'当前位置错误：'+[floor,x,z,room,name]);
        assert(stats.includes('m²')&&stats.includes('m'),'空间面积与标高数值未显示：'+stats);
        assert(!/(面积|标高|一层|二层|三层|Floor|Area|Elev\.)/.test(stats),'状态卡不应重复显示标签或中文楼层：'+stats);
        locations.push({floor,name,stats});
      }
      const outdoorRoom=currentRoom(h.built[0].floor,17.157,45);
      h.ui.location(h.built[0].floor,'急诊部',outdoorRoom.name,{x:17.157,z:45},0,outdoorRoom.area);
      assert(document.getElementById('roomText').textContent==='急诊大门外平台','室外位置名称错误');
      const outdoor=document.getElementById('floorText').textContent;
      assert(!outdoor.includes('m²'),'未围合室外不应显示室内面积：'+outdoor);
      assert(outdoor.includes('m')&&!/(面积|标高|一层|二层|三层)/.test(outdoor),'室外状态应保留标高数值且不显示标签：'+outdoor);
      const headers=[];h.scene.traverse(o=>{if(o.userData.nurseHeaderTitle)headers.push({id:o.parent?.userData.nurseStation?.id,title:o.userData.nurseHeaderTitle})});
      assert(headers.filter(s=>s.id==='resuscitation'&&s.title==='医护工作站').length===1,'抢救大厅吊牌未改为医护工作站');
      assert(headers.filter(s=>s.id!=='resuscitation'&&s.title==='护士站').length===3,'其他护士站吊牌被改动');
      return {locations,outdoor,headers,labelAudit:{total:labels.total,floors:labels.floors},offices};
    })()`);
    assert.deepEqual(browser.errors, []);
    console.log(JSON.stringify({ mobile, result }));
  } finally { await browser.close(); }
}
