import assert from 'node:assert/strict';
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
        const {finish}=await import('/src/render/materials/finishes.js');
        const {MAT}=await import('/src/render/materials/palette.js');
        const {inPolygon}=await import('/src/scene/spatial/polygons.js');
        const stairs=(await import('/src/data/config/stairs.json')).default;
        const result={landings:0,skirting:0,shaftPaint:0};
        for(const world of [...h.built,...h.frames]) for(const stair of world.floor.stairs){
          const s=stairs.find(s=>s.id===stair.id),floor=world.floor.id;
          await h.go(floor,s.start-.5,(s.north[0]+s.north[1])/2,s.start,s.north[0]);
          h.scene.updateMatrixWorld(true);
          const meshes=[];world.group.traverseVisible(o=>{if(o.isMesh&&!o.material.transparent)meshes.push(o)});
          const ring=s.enclosures[Math.max(0,Math.min(floor-1,2))],north=ring[0][1],south=ring.at(-1)[1];
          const probe=(x,z,nx,nz,mat,label)=>{
            if(![...world.floor.walls,...world.floor.columns].some(p=>inPolygon(p,x-nx*.004,z-nz*.004)))return;
            if(world.floor.doors.some(d=>{
              const dx=d.b[0]-d.a[0],dz=d.b[1]-d.a[1],length=Math.hypot(dx,dz);
              const along=((x-d.a[0])*dx+(z-d.a[1])*dz)/length;
              return along>-.06&&along<length+.06&&Math.abs((x-d.a[0])*dz-(z-d.a[1])*dx)/length<(d.depth||.18)/2+.02;
            }))return;
            const from=new T.Vector3(x+nx*.015,world.floor.y+.055,z+nz*.015);
            const hit=new T.Raycaster(from,new T.Vector3(-nx,0,-nz),0,.025).intersectObjects(meshes,false)[0];
            if(!hit||hit.object.material!==mat)throw Error(floor+'F '+s.id+' '+label+' '+JSON.stringify({x,z,color:hit?.object.material.color?.getHexString()}));
            result[mat===finish.skirting?'skirting':'shaftPaint']++;
          };
          for(const t of [.25,.6,.95]){
            const x=ring[0][0]+(s.start-ring[0][0])*t;
            for(const [z,nz] of [[north,1],[south,-1]])probe(x,z,0,nz,finish.skirting,'平台踢脚线中断');
            for(const [z,nz] of [[north,1],[south,-1]])probe(s.start+(s.end-s.start)*t,z,0,nz,MAT.wall,'挑空处出现悬空踢脚线');
          }
          if(s.id==='LT1'&&floor===1)for(const z of [8.4,8.8,9.3,9.7]){
            probe(47.472,z,1,0,finish.skirting,'入口墙垛踢脚线中断');
          }
          result.landings++;
        }
        return result;
      })()`);
      const screenshots = [];
      for (const [name, pose] of Object.entries({
        lt1Pier: [1,48.2538,11.1104,47.7485,10.2474,0,-.6284],
        lt2Start: [1,11.1,.7,11.7,.12,0,-.72],
      })) {
        await browser.evaluate(`__hospital.go(...${JSON.stringify(pose)})`);
        screenshots.push(await browser.capture(`skirting-${mobile?'touch':'desktop'}-${streaming?'stream':'full'}-${name}`));
      }
      results.push({ mobile, streaming, checks, screenshots });
    }
    assert.deepEqual(browser.errors, []);
  } finally { await browser.close(); }
}
console.log(JSON.stringify(results));
