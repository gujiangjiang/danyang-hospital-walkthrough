import * as THREE from 'three';
import { MAT } from './render/materials/palette.js';
import { canvasTex } from './render/materials/canvas-texture.js';
import { block } from './render/geometry/mesh-primitives.js';
import { component, finishEquipment } from './render/geometry/finish-model.js';
import { cylinder, link, rounded, tube } from './render/geometry/component-primitives.js';
import { reusableModel } from './render/resources.js';

const upholstery = new THREE.MeshStandardMaterial({ color: 0x315f79, roughness: .72 });
const softBlue = new THREE.MeshStandardMaterial({ color: 0x6d9eaf, roughness: .74 });
const softApricot = new THREE.MeshStandardMaterial({ color: 0xcaa57c, roughness: .74 });
const brushed = new THREE.MeshStandardMaterial({ color: 0x96a9b1, metalness: .68, roughness: .33 });
const rearShell = new THREE.MeshStandardMaterial({ color: 0xcdd7d9, roughness: .52 });
const paleMint = new THREE.MeshStandardMaterial({ color: 0xc4ddd6, roughness: .65 });
const fluid = new THREE.MeshStandardMaterial({ color: 0xcee7e8, transparent: true, opacity: .56, roughness: .22 });
const bagShell = new THREE.MeshStandardMaterial({ color: 0xe7f1ec, transparent: true, opacity: .48, roughness: .25, depthWrite: false });
const clearTube = new THREE.MeshStandardMaterial({ color: 0xb6ccca, roughness: .4 });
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

function hook(g, angle, height, reach) {
  const p = (r, y) => [Math.cos(angle) * r, y, Math.sin(angle) * r];
  const points = [p(.012, height), p(.11, height), p(reach - .018, height), p(reach + .016, height - .025),
    p(reach + .021, height - .060), p(reach, height - .090), p(reach - .032, height - .097),
    p(reach - .058, height - .077), p(reach - .059, height - .047)];
  const mesh = component(tube(g, points, .0095, brushed), '回弯防脱挂钩', 'ivHookPart');
  mesh.userData.ivHook = { angle, height, reach };
  cylinder(g, rearShell, Math.cos(angle) * (reach - .059), height - .046,
    Math.sin(angle) * (reach - .059), .012, .020);
}

function hangBag(g, x, hanger) {
  const loop = new THREE.Mesh(new THREE.TorusGeometry(.020, .004, 6, 16), MAT.plasticWhite);
  loop.position.set(x, hanger + .006, 0); loop.rotation.y = Math.PI / 2; g.add(loop);
  component(loop, '吊袋挂环', 'ivLoop');
  link(g, [x, hanger - .012, 0], [x, hanger - .043, 0], .026, .016, MAT.plasticWhite);
  rounded(g, bagShell, x, hanger - .18, 0, .14, .28, .055, .024);
  rounded(g, fluid, x, hanger - .205, 0, .119, .185, .038, .018);
  rounded(g, MAT.plasticWhite, x + .001, hanger - .16, .029, .087, .075, .0015, .001);
  for (let j = 0; j < 3; j++) block(g, MAT.plasticGrey, x, hanger - .14 - j * .018, .031, .055, .003, .001);
  cylinder(g, MAT.plasticWhite, x, hanger - .336, 0, .009, .034);
  cylinder(g, bagShell, x, hanger - .40, 0, .015, .085);
  cylinder(g, fluid, x, hanger - .423, 0, .012, .025);
  g.userData.ivBag = { hook: 0, loop: [x, hanger + .006, 0], bottom: hanger - .44 };
}

export function ceilingIvTrack(ceiling) {
  const g = new THREE.Group(), length = 1.18;
  g.userData.ceilingAttachment = 'medical';
  block(g, brushed, 0, ceiling - .013, 0, .072, .026, length);
  for (const x of [-.027, .027]) block(g, MAT.aluminium, x, ceiling - .036, 0, .018, .025, length);
  for (const z of [-length / 2, length / 2])
    rounded(g, MAT.plasticGrey, 0, ceiling - .027, z, .076, .053, .022, .008);

  const trolley = new THREE.Group();
  rounded(trolley, MAT.plasticGrey, 0, ceiling - .053, 0, .054, .048, .105, .012);
  for (const z of [-.036, .036]) cylinder(trolley, brushed, 0, ceiling - .035, z, .015, .043, 'x', 16);
  const hooks = 2.32, collar = 2.61, grip = 2.15, top = ceiling - .077;
  cylinder(trolley, brushed, 0, (top + collar) / 2, 0, .019, top - collar);
  cylinder(trolley, MAT.chrome, 0, (collar + grip) / 2, 0, .013, collar - grip);
  cylinder(trolley, MAT.plasticGrey, 0, collar, 0, .028, .070);
  cylinder(trolley, MAT.plasticDark, 0, grip, 0, .023, .075);
  const reach = .16;
  for (let i = 0; i < 4; i++) hook(trolley, i * Math.PI / 2, hooks, reach);
  hangBag(trolley, reach - .025, hooks - .095);
  g.add(component(trolley, '输液轨滑车与伸缩四钩架', 'ivTrackTrolley'));
  return finishEquipment(g);
}

export function ivPole({ pediatric = false, mounted = false, bag = true } = {}) {
  return reusableModel(`iv-pole:${pediatric}:${mounted}:${bag}`, () => buildIvPole({ pediatric, mounted, bag }));
}

function buildIvPole({ pediatric, mounted, bag }) {
  const g = new THREE.Group(), height = pediatric ? 1.64 : 1.93;
  g.name = pediatric ? '儿童输液架 · 四钩' : '可调输液架 · 四钩';
  g.userData.ivStand = { pediatric, mounted, hooks: 4, height };
  const foot = pediatric ? paleMint : MAT.plasticGrey;
  if (!mounted) {
    cylinder(g, foot, 0, .14, 0, .072, .17);
    for (let j = 0; j < 5; j++) {
      const a = j * Math.PI * 2 / 5, x = Math.cos(a) * .245, z = Math.sin(a) * .245;
      tube(g, [[0,.135,0],[x*.42,.105,z*.42],[x,.075,z]], .021, brushed);
      link(g, [x, .055, z], [x, .105, z], .02, .02, MAT.chrome);
      component(cylinder(g, MAT.rubber, x, .038, z, .038, .028, 'x', 12), '输液架脚轮', 'ivCaster');
      rounded(g, MAT.plasticGrey, x, .068, z, .065, .038, .05, .012);
      if (j === 0 || j === 2) rounded(g, foot, x + .022, .09, z, .06, .016, .036, .006);
    }
  } else {
    for (const y of [.25, .55]) {
      cylinder(g, MAT.aluminium, 0, y, 0, .026, .075);
      link(g, [0, y, 0], [0, y, .19], .025, .035, MAT.steel);
    }
  }
  cylinder(g, brushed, 0, .68, 0, .017, 1.12);
  cylinder(g, brushed, 0, (1.12 + height) / 2, 0, .012, height - 1.12);
  cylinder(g, foot, 0, 1.11, 0, .028, .075);
  rounded(g, foot, .034, 1.11, 0, .038, .028, .028, .009);
  // Four separate return hooks are modelled as bent metal tubes.
  const reach = .19;
  for (let j = 0; j < 4; j++) hook(g, j * Math.PI / 2, height, reach);
  cylinder(g, foot, 0, height + .008, 0, .023, .027);
  if (pediatric) {
    cylinder(g, paleMint, 0, .69, 0, .039, .30);
    rounded(g, softApricot, 0, .87, 0, .075, .045, .075, .018);
  }
  if (bag) {
    // The hanging loop crosses the hook's lower return, and the bag hangs
    // directly below it. The tube reaches a capped connector beside the arm.
    const x = reach - .025, hanger = height - .095;
    hangBag(g, x, hanger);
    tube(g, [[x, hanger - .44, 0], [x + .035, hanger - .58, .025],
      [x + .03, .73, .06], [x + .03, .62, .15]], .0035, clearTube);
    cylinder(g, MAT.plasticWhite, x + .03, .62, .15, .008, .026);
    rounded(g, foot, x + .028, .96, .045, .025, .065, .022, .007);
  }
  return finishEquipment(g);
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
