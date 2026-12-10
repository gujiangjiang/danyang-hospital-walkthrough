import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { browserSession } from '../../shared/browser-session.mjs';

const origin = process.env.TEST_URL || 'http://127.0.0.1:5196/';
const results = [];
for (const mobile of [false, true]) {
  const browser = await browserSession({ mobile });
  try {
    for (const streaming of [false, true]) {
      await browser.navigate(new URL(streaming ? '' : '?scene=full', origin).href);
      const checks = await browser.evaluate(`(async()=>{
        const h=__hospital,T=await import('/node_modules/three/build/three.module.js');
        const stairs=(await import('/src/data/config/stairs.json')).default;
        const {MAT}=await import('/src/render/materials/palette.js');
        const result={landings:0,returns:0,approaches:0,ceilingEdges:0,walkingSamples:0};
        if(!${streaming}){
          const {checkStairCeilings}=await import('/scripts/checks/building/stairs/check_stair_details.mjs');
          const {checkStairEnclosures}=await import('/scripts/checks/building/stairs/check_stair_enclosures.mjs');
          const geometry=await import('/scripts/checks/shared/scene-geometry.mjs');
          result.ceilings=checkStairCeilings(h,T,stairs);
          result.enclosures=checkStairEnclosures(h,T,stairs,geometry);
        }
        for(const world of [...h.built,...h.frames].sort((a,b)=>a.floor.id-b.floor.id)){
          const floor=world.floor;
          await h.go(floor.id,48.2,10.9,47,10.9);
          h.player.resetInput();h.scene.updateMatrixWorld(true);
          const meshes=[];world.group.traverseVisible(o=>{if(o.isMesh&&!o.material.transparent)meshes.push(o)});
          const first=(x,y,z,dx,dy,dz,far)=>new T.Raycaster(new T.Vector3(x,floor.y+y,z),
            new T.Vector3(dx,dy,dz),0,far).intersectObjects(meshes,false)[0];
          // These are the previously exposed LT1 edges, away from CAD walls,
          // lights and grilles. Probe actual rendered surfaces on both sides.
          for(const z of [10.2,10.9,11.55]){
            for(const t of [.02,.25,.5,.75,.98]){
              const y=floor.ceiling+(4.07-floor.ceiling)*t;
              const hit=first(47.85,y,z,-1,0,0,.32);
              if(!hit||Math.abs(hit.point.x-47.55)>.002||hit.object.material!==MAT.wall||hit.face.normal.x<.99)
                throw Error(floor.id+'F LT1吊顶交界缺少连续竖向收口：'+JSON.stringify({z,y,hit:hit?.point.toArray()}));
              result.returns++;
            }
            if(first(47.85,floor.ceiling-.04,z,-1,0,0,.32))throw Error(floor.id+'F LT1收口侵入入口净空');
            result.approaches++;
            const low=first(47.3,floor.ceiling-.08,z,0,1,0,.12);
            if(!low||Math.abs(low.point.y-floor.y-floor.ceiling)>.002)
              throw Error(floor.id+'F LT1入口吊顶边缘被删改');
            const high=new T.Raycaster(new T.Vector3(47.9,floor.y+3.9,z),new T.Vector3(0,1,0),0,.3)
              .intersectObject(h.staircases.group,true)[0];
            if(!high||Math.abs(high.point.y-floor.y-4.07)>.002)
              throw Error(floor.id+'F LT1平台吊顶高度被改变');
            result.ceilingEdges+=2;
          }
          const player=h.player,p=player.position;
          player.moveTo(47.3,10.9,floor.y,48.5,10.9);
          try{
            for(const targetX of [48.5,47.3]){
              player.yaw=Math.atan2(p.x-targetX,0);player.keys.add('KeyW');player.keyDeadline=Infinity;player.speed=1.72;
              for(let i=0;i<48;i++){
                player.update(.025/1.72,h.staircases.navigation(world,p),false);result.walkingSamples++;
              }
              if(Math.hypot(p.x-targetX,p.z-10.9)>.001||Math.abs(p.y-floor.y)>.001)
                throw Error(floor.id+'F LT1吊顶下的平台入口通行受阻');
            }
          }finally{player.resetInput();}
          result.landings++;
        }
        if(result.landings!==17||result.returns!==255)throw Error('LT1吊顶接缝覆盖不足');
        return result;
      })()`);
      const screenshots = [];
      for (const [name, pose] of Object.entries({
        lt1Edge: [1,48.3,10.9,47.2,10.9,0,.75],
        lt1Flight: [1,50.1,11.1,47.1,10.7,1.285714,.35],
        lt1Upper: [4,48.3,10.9,47.2,10.9,13.5,.75],
      })) {
        await browser.evaluate(`(async()=>{
          const h=__hospital,p=${JSON.stringify(pose)};await h.go(...p);
          h.player.moveTo(p[1],p[2],p[5],p[3],p[4],p[6]);h.player.resetInput();
          await new Promise(requestAnimationFrame);
        })()`);
        screenshots.push(await browser.capture(`ceiling-junction-${mobile?'touch':'desktop'}-${streaming?'stream':'full'}-${name}`));
      }
      results.push({ mobile, streaming, checks, screenshots });
    }
    assert.deepEqual(browser.errors, []);
  } finally { await browser.close(); }
}
const output = process.env.TEST_ARTIFACTS || path.dirname(results[0].screenshots[0]);
fs.writeFileSync(path.join(output, 'stair-ceiling-junctions-validation.json'), JSON.stringify(results, null, 2)+'\n');
console.log(JSON.stringify(results));
