import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { link, rounded, tube } from '../../../../render/geometry/component-primitives.js';
import { component, finishEquipment } from '../../../../render/geometry/finish-model.js';
import { signMaterial } from '../../../../render/screens/label-texture.js';
import { computer } from '../../office/computer.js';
import { cartCaster } from './cart-caster.js';

export const MOBILE_WORKSTATION_SIZE = [.74, .88];

export function mobileWorkstation() {
  const g = new THREE.Group();
  g.name = '移动查房车';
  g.userData.wardCart = { type: 'workstation', casters: 4, brakes: 2 };
  const base = new THREE.Group();
  rounded(base, MAT.plasticWhite, 0, .206, -.025, .260, .102, .265, .035);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    link(base, [sx * .055, .225, -.025], [sx * .270, .186, sz * .245], .075, .082, MAT.plasticWhite);
    rounded(base, MAT.blueAccent, sx * .270, .185, sz * .245, .096, .024, .089, .012);
    cartCaster(g, sx * .270, sz * .245, { yaw: sx * sz * .25, brake: sz > 0 });
  }
  rounded(base, MAT.plasticGrey, 0, .288, -.035, .236, .115, .216, .020);
  rounded(base, MAT.plasticWhite, 0, .350, -.035, .248, .014, .226, .005);
  for (let i = 0; i < 4; i++) rounded(base, i < 3 ? MAT.greenAccent : MAT.plasticDark,
    -.036 + i * .024, .294, .075, .017, .009, .002, .002);
  rounded(base, MAT.black, .085, .266, .075, .021, .024, .003, .003);
  rounded(base, MAT.aluminium, 0, .577, -.115, .102, .620, .106, .015);
  rounded(base, MAT.plasticGrey, 0, .698, -.170, .058, .375, .014, .005);
  rounded(base, MAT.chrome, 0, .912, -.115, .067, .247, .072, .010);
  rounded(base, MAT.blueAccent, 0, .807, -.115, .123, .058, .123, .010);
  rounded(base, MAT.black, .071, .814, -.115, .025, .021, .036, .005);
  link(base, [-.08, .175, .050], [-.08, .148, .135], .035, .030, MAT.darkMetal);
  rounded(base, MAT.rubber, -.08, .146, .148, .100, .018, .075, .006);
  g.add(component(base, '四脚底盘、升降立柱与供电电池', 'cartPart'));

  const top = new THREE.Group();
  rounded(top, MAT.plasticWhite, 0, 1.018, -.035, .656, .048, .472, .028);
  rounded(top, MAT.corian, 0, 1.044, -.035, .602, .006, .417, .020);
  rounded(top, MAT.blueAccent, 0, .995, -.035, .609, .018, .424, .008);
  for (const x of [-.278, .278]) {
    link(top, [x, 1.019, .125], [x, 1.019, .267], .028, .027, MAT.plasticWhite);
  }
  for (const side of [-1, 1]) link(top, [side * .278, 1.019, .267], [side * .155, 1.019, .267], .030, .030, MAT.blueAccent);
  for (const x of [-.242, .242]) rounded(top, MAT.aluminium, x, .974, .170, .018, .018, .454, .004);
  rounded(top, MAT.plasticGrey, 0, .981, .304, .655, .020, .234, .015);
  rounded(top, MAT.rubber, 0, .993, .410, .587, .014, .020, .007);
  // The original desktop stand sits on this raised mount, with its keyboard,
  // mouse and host moved independently onto the cart's actual supports.
  rounded(top, MAT.plasticWhite, -.015, 1.071, -.120, .250, .048, .170, .012);
  g.add(component(top, '圆角操作台、推手与抽拉键鼠托盘', 'cartPart'));

  const pc = computer({ scale: .88 });
  pc.name = '查房电脑 · 显示器、主机、键盘和鼠标';
  pc.position.set(-.015, 1.095, -.120);
  const peripheral = role => pc.children.find(o => o.userData.computerPeripheral === role);
  peripheral('keyboard').position.set(-.025, (.992 - 1.095) / .88, .481);
  peripheral('mousepad').position.set(.292, (.992 - 1.095) / .88, .481);
  peripheral('mouse').position.set(.292, (.996 - 1.095) / .88, .481);
  const host = peripheral('host');
  host.rotation.z = Math.PI / 2;
  host.position.set((.156 + .015) / .88, (.562 - 1.095) / .88, .005 / .88);
  g.add(pc);
  // An open L bracket exposes the separate PC's case, vents, ports and LED.
  // Keep the upright behind its inner face and support its actual bottom.
  link(g, [.045, .530, -.115], [.109, .530, -.115], .026, .032, MAT.aluminium);
  rounded(g, MAT.aluminium, .109, .551, -.115, .014, .205, .178, .004);
  rounded(g, MAT.plasticGrey, .141, .478, -.115, .072, .018, .182, .005);
  rounded(g, MAT.rubber, .141, .645, -.115, .072, .014, .179, .004);
  tube(g, [[-.015, 1.24, -.148], [-.015, 1.14, -.196], [0, 1.05, -.194], [0, .86, -.184]], .004, MAT.rubber);
  tube(g, [[.154, .573, -.189], [.085, .564, -.205], [0, .59, -.190], [0, .83, -.183]], .004, MAT.rubber);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(.185, .047), signMaterial('移动查房', '', {
    w: 512, h: 128, align: 'center', fg: '#18546b', accent: '#1c7ea3',
  }));
  label.position.set(0, .888, -.060); g.add(label);
  return finishEquipment(g);
}
