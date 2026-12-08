import * as THREE from 'three';
import { MAT } from '../../../render/materials/palette.js';
import { canvasTex } from '../../../render/materials/canvas-texture.js';
import { block } from '../../../render/geometry/mesh-primitives.js';
import { finishEquipment } from '../../../render/geometry/finish-model.js';
import { link, rounded, tube } from '../../../render/geometry/component-primitives.js';
import { reusableModel } from '../../../render/resources.js';

const upholstery = new THREE.MeshStandardMaterial({ color: 0x315f79, roughness: .72 });

const softBlue = new THREE.MeshStandardMaterial({ color: 0x6d9eaf, roughness: .74 });

export const softApricot = new THREE.MeshStandardMaterial({ color: 0xcaa57c, roughness: .74 });

export const brushed = new THREE.MeshStandardMaterial({ color: 0x96a9b1, metalness: .68, roughness: .33 });

export const rearShell = new THREE.MeshStandardMaterial({ color: 0xcdd7d9, roughness: .52 });

export const paleMint = new THREE.MeshStandardMaterial({ color: 0xc4ddd6, roughness: .65 });

let childPatch;

function badgeMaterial() {
  if (childPatch) return childPatch;
  const map = canvasTex(192, 192, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.fillStyle = '#f7e5b1';
    c.beginPath();
    for (let j = 0; j < 10; j++) {
      const a = -Math.PI / 2 + j * Math.PI / 5, r = j % 2 ? 36 : 68;
      const x = w / 2 + Math.cos(a) * r, y = h / 2 + Math.sin(a) * r;
      if (!j) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath(); c.fill(); c.fillStyle = '#6b8f97';
    for (const x of [78, 113]) { c.beginPath(); c.arc(x, 94, 4, 0, Math.PI * 2); c.fill(); }
    c.strokeStyle = '#6b8f97'; c.lineWidth = 4; c.beginPath(); c.arc(96, 101, 12, .2, Math.PI - .2); c.stroke();
  });
  childPatch = new THREE.MeshStandardMaterial({ map, transparent: true, roughness: .8, depthWrite: false });
  return childPatch;
}

export function infusionChair({ pediatric = false, warm = false } = {}) {
  return reusableModel(`infusion-chair:${pediatric}:${warm}`, () => buildInfusionChair({ pediatric, warm }));
}

function buildInfusionChair({ pediatric, warm }) {
  const g = new THREE.Group(), seat = pediatric ? .365 : .465;
  const fabric = pediatric ? warm ? softApricot : softBlue : upholstery;
  const width = pediatric ? .46 : .535, arm = pediatric ? .275 : .315;
  g.name = pediatric ? '儿童低位软包输液椅' : '成人医疗软包输液椅';
  g.userData.infusionChair = { pediatric, seatHeight: seat, armHeight: seat + .18 };
  const frame = new THREE.Group();
  for (const x of [-arm + .025, arm - .025]) {
    tube(frame, [[x,.04,-.32],[x,.045,-.27],[x,seat-.13,-.19],[x,seat-.10,.16],[x,.045,.31],[x,.04,.35]], .018, brushed);
    rounded(frame, MAT.rubber, x, .018, -.28, .058, .036, .12, .015);
    rounded(frame, MAT.rubber, x, .018, .29, .058, .036, .12, .015);
  }
  link(frame, [-arm+.025, seat - .11, -.19], [arm-.025, seat - .11, -.19], .028, .028, brushed);
  link(frame, [-arm+.025, seat - .11, .18], [arm-.025, seat - .11, .18], .028, .028, brushed);
  g.add(frame);
  rounded(g, rearShell, 0, seat - .069, .015, width + .035, .055, .53, .025);
  rounded(g, fabric, 0, seat, .025, width + .015, .13, .55, .055);
  const back = new THREE.Group(); back.position.set(0, seat + .025, -.255); back.rotation.x = -.16;
  rounded(back, rearShell, 0, .315, -.037, width + .035, .70, .075, .033);
  rounded(back, fabric, 0, .315, .017, width, .68, .12, .052);
  // A broad centre pad and softly rolled side bolsters follow real medical
  // upholstery, with a slim rear shell instead of a large white box.
  rounded(back, fabric, 0, .32, .082, width - .14, .51, .045, .02);
  rounded(back, fabric, 0, .54, .09, width - .11, .155, .055, .026);
  for (const x of [-width/2+.035,width/2-.035]) rounded(back,fabric,x,.30,.07,.07,.58,.07,.029);
  g.add(back);
  if (pediatric) {
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(.16, .16), badgeMaterial());
    patch.position.set(0, .39, .109); back.add(patch);
  }
  for (const x of [-arm, arm]) {
    const side = new THREE.Group();
    tube(side, [[x,seat-.085,-.20],[x,seat+.10,-.19],[x,seat+.15,-.12],[x,seat+.15,.22]], .016, brushed);
    rounded(side, fabric, x, seat + .18, .035, .105, .073, .48, .033);
    rounded(side, rearShell, x, seat + .135, .035, .085, .028, .45, .011);
    g.add(side);
  }
  // Compact supported leg pad retains the row aisle; the child version is
  // a lower textured foot step with rounded edges and enclosed side supports.
  const stepY = pediatric ? .155 : .255, stepZ = pediatric ? .465 : .31, depth = pediatric ? .29 : .17;
  rounded(g, pediatric ? paleMint : rearShell, 0, stepY, stepZ, width - .01, .055, depth, .025);
  rounded(g, pediatric ? rearShell : fabric, 0, stepY + .033, stepZ, width - .045, .025, depth - .035, .012);
  for (const x of [-.17, .17]) link(g, [x, seat - .10, .23], [x, stepY - .02, stepZ + .02], .035, .035, MAT.steel);
  for (const z of [-.05, 0, .05]) block(g, brushed, 0, stepY + .048, stepZ + z, width - .10, .003, .005);
  return finishEquipment(g);
}
