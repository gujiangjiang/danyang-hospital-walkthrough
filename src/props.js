import * as THREE from 'three';
import { MAT, canvasTex, signTexture, signMaterial } from './materials.js';
import hospitalLogoUrl from './assets/hospital-logo.jpg?inline';
import { seatedToilet } from './models/sanitary/seated-toilet.js';
import { scrubStation } from './scrub-stations.js';
import { finishEquipment } from './clinical-models.js';
import { finish } from './finishes.js';
import { WeakCache } from './resources.js';
import { put, box, cushion, cyl } from './render/geometry/model-parts.js';
import { computer } from './models/equipment/office/computer.js';
import { officeChair } from './models/furniture/seating/office-chair.js';
import { scrMat } from './render/screens/screen-material.js';

export function receptionCounter(w = 4, { h = 1.1, sign = '挂号收费' } = {}) {
  const g = new THREE.Group();
  put(g, box(w, h, 0.62, MAT.corian), 0, h / 2, 0);
  put(g, box(w, 0.05, 0.68, MAT.woodDark), 0, h + 0.02, 0);
  put(g, box(w, 0.3, 0.05, MAT.wood), 0, h - 0.28, 0.31);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.3), signMaterial(sign, '', {
    w: 512, h: 96, bg: '#0f5f86', fg: '#ffffff', accent: '#0f5f86',
  }));
  plate.position.set(0, h + 0.28, -0.2);
  plate.rotation.y = Math.PI;
  g.add(plate);
  for (let i = 0; i < Math.floor(w / 1.6); i++) {
    const pc = computer({ scale: 0.95 });
    pc.position.set(-w / 2 + 0.9 + i * 1.6, h + 0.04, 0.05);
    pc.rotation.y = Math.PI;
    g.add(pc);
  }
  return g;
}

export function nurseStation(w = 4.2, name = '护士站') {
  const g = new THREE.Group();
  put(g, box(w, 1.08, 0.75, MAT.corianBlue), 0, 0.54, 0);
  put(g, box(w + 0.25, 0.06, 0.9, MAT.corian), 0, 1.11, 0);
  put(g, box(w, 0.12, 0.06, MAT.blueAccent), 0, 0.9, 0.38);
  // low return counter
  put(g, box(1.4, 0.72, 0.6, MAT.corianBlue), -w / 2 - 0.7, 0.36, 0.2);
  put(g, box(1.6, 0.05, 0.8, MAT.corian), -w / 2 - 0.7, 0.75, 0.2);
  for (let i = 0; i < Math.max(1, Math.round(w / 1.7)); i++) {
    const pc = computer();
    pc.position.set(-w / 2 + 0.85 + i * 1.7, 1.17, -0.1);
    pc.rotation.y = Math.PI;
    g.add(pc);
    const ch = officeChair();
    ch.position.set(-w / 2 + 0.85 + i * 1.7, 0, 0.75);
    ch.rotation.y = Math.PI;
    g.add(ch);
  }
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.26), signMaterial(name, '', {
    w: 512, h: 96, bg: '#0f5f86', fg: '#ffffff',
  }));
  plate.position.set(0, 0.8, 0.395);
  g.add(plate);
  // printer + files
  put(g, box(0.4, 0.24, 0.35, MAT.plasticGrey), w / 2 - 0.3, 1.23, -0.05);
  const files = box(0.3, 0.08, 0.22, MAT.laminate);
  put(g, files, -w / 2 + 1.2, 1.19, -0.28);
  return g;
}

export function washBowl(group, x, y, z, radius = .25) {
  const profile = [[.09, -.18], [.18, -.13], [.235, -.04], [.25, .015], [.244, .036],
    [.225, .038], [.212, .015], [.185, -.063], [.12, -.115], [.028, -.13]];
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), 48), MAT.plasticWhite);
  bowl.scale.set(radius / .25, 1, radius / .25 * .82);
  put(group, bowl, x, y, z);
  put(group, cyl(.026, .007, MAT.steel, 24), x, y - .129, z);
  put(group, cyl(.012, .008, MAT.plasticDark, 16), x, y - .124, z);
}

export function handWashBasin() {
  const g = new THREE.Group();
  g.name = '图纸圆形洗手池';
  washBowl(g, 0, .83, .017, .265);
  put(g, box(.54, .105, .09, MAT.plasticWhite), 0, .79, -.16);
  put(g, box(.56, .43, .018, MAT.corian), 0, 1.045, -.218);
  const tap = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, .85, -.15), new THREE.Vector3(0, 1.08, -.15),
    new THREE.Vector3(0, 1.12, -.025), new THREE.Vector3(0, 1.055, .027),
  ]), 20, .013, 8), MAT.chrome);
  g.add(tap);
  put(g, cyl(.026, .024, MAT.steel, 20), 0, .857, -.15);
  put(g, box(.024, .018, .009, MAT.plasticDark), 0, .90, -.133);
  // The CAD symbol is wall-mounted, but the visible drain/support must still
  // meet the finished floor. The old short stem stopped in mid-air below the
  // bowl and made some sinks look detached when viewed from the side.
  put(g, cyl(.026, .68, MAT.chrome, 12), 0, .36, -.04);
  put(g, box(.08, .03, .18, MAT.chrome), 0, .015, -.095);
  put(g, box(.078, .16, .07, MAT.plasticWhite), .208, 1.15, -.173);
  put(g, box(.043, .03, .02, MAT.plasticDark), .208, 1.086, -.132);
  put(g, box(.12, .14, .06, MAT.plasticWhite), -.195, 1.15, -.177);
  put(g, box(.08, .045, .012, MAT.bedSheet), -.195, 1.07, -.14);
  return g;
}

export function sinkUnit({ mirror = true, width = 1.2 } = {}) {
  const g = new THREE.Group();
  put(g, box(width, 0.75, 0.5, MAT.laminate), 0, 0.38, 0);
  put(g, box(width - 0.05, 0.08, 0.52, MAT.corian), 0, 0.78, 0);
  washBowl(g, 0, .84, .02, .20);
  const tap = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.015, 8, 16, Math.PI / 2), MAT.chrome);
  tap.position.set(0, 0.95, -0.12);
  tap.rotation.x = Math.PI / 2;
  g.add(tap);
  if (mirror) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.2, 1.0), MAT.mirror);
    m.position.set(0, 1.62, -0.24);
    g.add(m);
    put(g, box(width - 0.12, 1.06, 0.03, MAT.aluminium), 0, 1.62, -0.27);
  }
  put(g, box(0.07, 0.16, 0.07, MAT.plasticWhite), 0.36, 0.88, -0.1);
  return g;
}

export function toiletStall() {
  const g = new THREE.Group();
  put(g, box(0.06, 2.0, 1.5, MAT.laminate), -0.6, 1.0, 0);
  const door = box(0.05, 1.9, 0.68, MAT.laminate);
  put(g, door, 0.6, 0.95, -0.75);
  put(g, box(0.03, 1.9, 0.03, MAT.aluminium), 0.6, 0.95, -1.1);
  put(g, seatedToilet(), 0, 0, .1);
  return g;
}

export function squatToilet({ cubicle = false } = {}) {
  const g = new THREE.Group();
  g.name = '蹲式厕位';
  put(g, box(.54, .045, .72, MAT.plasticWhite), 0, .025, 0);
  put(g, cushion(.24, .015, .48, .10, MAT.plasticDark), 0, .050, .015);
  for (const side of [-1, 1]) {
    put(g, box(.11, .018, .52, MAT.plasticWhite), side * .205, .056, .02);
    for (let i = 0; i < 8; i++) put(g, box(.09, .006, .012, MAT.plasticGrey), side * .205, .067, -.19 + i * .059);
  }
  put(g, cyl(.018, .79, MAT.chrome, 10), 0, .43, -.33);
  put(g, box(.12, .08, .06, MAT.chrome), 0, .85, -.33);
  if (cubicle) {
    for (const side of [-1, 1]) {
      put(g, box(.025, 1.83, 1.21, MAT.laminate), side * .465, 1.04, 0);
      put(g, cyl(.018, .14, MAT.aluminium, 8), side * .465, .08, .49);
    }
    const hinge = new THREE.Group();
    hinge.position.set(-.45, 0, .59); hinge.rotation.y = .72; g.add(hinge);
    put(hinge, box(.85, 1.78, .025, MAT.laminate), .425, 1.04, 0);
    put(hinge, box(.035, .10, .04, MAT.chrome), .77, 1.02, .035);
  }
  return g;
}

export function urinal() {
  const g = new THREE.Group();
  g.name = '壁挂小便器';
  g.userData.fixtureMount = 'wall';
  put(g, cushion(.32, .64, .18, .065, MAT.plasticWhite), 0, .78, -.07);
  put(g, cushion(.29, .10, .30, .04, MAT.plasticWhite), 0, .47, .015);
  put(g, box(.20, .40, .035, MAT.plasticDark), 0, .75, .025);
  put(g, box(.035, .035, .025, MAT.chrome), 0, 1.16, -.12);
  put(g, cyl(.018, .22, MAT.chrome, 8), 0, .29, -.07);
  put(g, box(.018, .72, .34, MAT.laminate), -.22, .85, -.015);
  return g;
}

export function showerRoom() {
  const g = new THREE.Group();
  put(g, box(0.9, 0.06, 1.2, MAT.tileFloor), 0, 0.03, 0);
  put(g, new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.9), MAT.glass), 0, 1.0, 0.6).rotation.y = 0;
  put(g, cyl(0.02, 1.0, MAT.chrome, 8), 0.4, 1.8, -0.5);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.02, 0.08, 14), MAT.chrome);
  head.position.set(0.4, 2.28, -0.45);
  g.add(head);
  return g;
}

export function waterDispenser() {
  const g = new THREE.Group();
  put(g, box(0.32, 1.0, 0.34, MAT.plasticWhite), 0, 0.5, 0);
  put(g, box(0.14, 0.16, 0.06, MAT.plasticGrey), 0, 0.72, 0.19);
  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.38, 16),
    new THREE.MeshPhysicalMaterial({ color: 0xcde9f5, transparent: true, opacity: 0.6, roughness: 0.15 }));
  bottle.position.set(0, 1.2, 0);
  g.add(bottle);
  return g;
}

export function sanitizerStand() {
  const g = new THREE.Group();
  put(g, cyl(0.02, 1.1, MAT.steel, 8), 0, 0.55, 0);
  put(g, cyl(0.22, 0.03, MAT.steel, 16), 0, 0.02, 0);
  put(g, box(0.11, 0.2, 0.11, MAT.plasticWhite), 0, 1.16, 0);
  put(g, box(0.03, 0.05, 0.04, MAT.chrome), 0, 1.04, 0.06);
  return g;
}

export function fireCabinet() {
  const g = new THREE.Group();
  g.name = '嵌墙式消火栓柜';
  // Cabinet body sits within the wall; the glazing and marker remain visible
  // just proud of the finished face.
  put(g, box(.84, 1.16, .17, MAT.red), 0, 1.38, -.045);
  put(g, box(.78, 1.08, .055, MAT.aluminium), 0, 1.38, .042);
  put(g, box(.69, .91, .018, MAT.glassFrost), 0, 1.35, .081);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(.63, .20), signMaterial('消火栓', 'FIRE HOSE', {
    w: 512, h: 144, bg: '#fff9ed', fg: '#ad2823', accent: '#b82922',
  }));
  label.position.set(0, 1.80, .094); g.add(label);
  const reel = new THREE.Mesh(new THREE.TorusGeometry(.15, .042, 8, 20), MAT.red);
  reel.position.set(-.12, .91, .096);
  g.add(reel);
  put(g, cyl(.023, .40, MAT.red, 12), .14, .95, .095);
  put(g, box(.18, .06, .035, MAT.red), .14, .76, .096);
  return g;
}

export function binPair() {
  const g = new THREE.Group();
  put(g, box(0.3, 0.5, 0.3, MAT.yellow), -0.2, 0.25, 0);
  put(g, box(0.3, 0.5, 0.3, MAT.darkMetal), 0.2, 0.25, 0);
  put(g, box(0.32, 0.04, 0.32, MAT.yellow), -0.2, 0.52, 0);
  put(g, box(0.32, 0.04, 0.32, MAT.darkMetal), 0.2, 0.52, 0);
  return g;
}

export function linenTrolley() {
  const g = new THREE.Group();
  put(g, box(0.7, 0.08, 0.5, MAT.aluminium), 0, 0.7, 0);
  put(g, box(0.66, 0.22, 0.46, MAT.bedSheet), 0, 0.85, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    put(g, cyl(0.02, 0.7, MAT.chrome, 8), sx * 0.32, 0.35, sz * 0.22);
    const w = cyl(0.05, 0.03, MAT.rubber, 8);
    w.rotation.z = Math.PI / 2;
    put(g, w, sx * 0.32, 0.05, sz * 0.22);
  }
  put(g, cyl(0.02, 0.9, MAT.chrome, 8), -0.36, 1.0, 0);
  put(g, box(0.5, 0.02, 0.02, MAT.chrome), -0.12, 1.45, 0);
  return g;
}

export function curtainTrack(len = 3.2, { y = 2.6, retracted = .63, bottom = .12, opaque = false } = {}) {
  const g = new THREE.Group();
  g.name = '床旁帘轨'; g.userData.ceilingAttachment = 'curtain';
  put(g, box(len, .035, .045, MAT.aluminium), 0, y, 0);
  for (const s of [-1, 1]) put(g, box(.026, .20, .024, MAT.aluminium), s * (len / 2 - .13), y + .104, 0);
  const width = (1 - retracted) * (len - .10);
  const start = -len / 2 + .055;
  const height = Math.max(.5, y - bottom);
  const cloth = new THREE.PlaneGeometry(width, height, 24, 3);
  const vertices = cloth.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const wave = (vertices.getX(i) / width + .5) * Math.PI * 11;
    vertices.setZ(i, Math.sin(wave) * .025);
    if (vertices.getY(i) < -height * .42) vertices.setY(i, vertices.getY(i) + .012 * Math.cos(wave));
  }
  cloth.computeVertexNormals();
  const c = new THREE.Mesh(cloth, opaque ? MAT.privacyCurtain : MAT.curtain);
  c.position.set(start + width / 2, y - height / 2, 0);
  g.add(c);
  for (let i = 0; i < 7; i++) {
    put(g, box(.017, .048, .026, MAT.plasticWhite), start + width * i / 6, y - .029, 0);
  }
  return g;
}

export function privacyScreen() {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const p = box(0.02, 1.7, 0.55, MAT.fabricGrey);
    p.position.set(0, 0.9, -0.55 + i * 0.55);
    p.rotation.y = (i % 2 ? 1 : -1) * 0.5;
    g.add(p);
    for (const side of [-1, 1]) {
      const x = Math.sin(p.rotation.y) * side * .23, z = p.position.z + Math.cos(p.rotation.y) * side * .23;
      put(g, box(.11, .06, .10, MAT.plasticGrey), x, .03, z);
    }
  }
  return g;
}

export function handrail(len = 3, { y = 0.95, z = 0 } = {}) {
  const g = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, len, 10), MAT.wood);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, y, z);
  bar.castShadow = true;
  g.add(bar);
  for (let i = 0; i <= Math.floor(len / 1.5); i++) {
    const b = box(0.12, 0.03, 0.03, MAT.aluminium);
    b.position.set(-len / 2 + i * 1.5, y - 0.02, z - 0.06);
    g.add(b);
  }
  put(g, box(len, 0.12, 0.02, MAT.wallAccent), 0, y - 0.28, z - 0.09);
  return g;
}

export function plant({ s = 1 } = {}) {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.42, 16), MAT.plantPot);
  pot.position.y = 0.21;
  pot.castShadow = true;
  g.add(pot);
  put(g, cyl(0.03, 0.5, MAT.plant, 6), 0, 0.62, 0);
  for (let i = 0; i < 14; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 5), MAT.plant);
    leaf.scale.set(0.35, 0.1, 1);
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 0.3;
    leaf.position.set(Math.cos(a) * r, 0.75 + Math.random() * 0.7, Math.sin(a) * r);
    leaf.rotation.set(Math.random() * 0.7 - 0.35, a, Math.random() * 0.7 - 0.35);
    g.add(leaf);
  }
  g.scale.setScalar(s);
  return g;
}

export function tvDisplay({ w = 1.4, title = '丹阳市人民医院', sub = '急诊就诊流程' } = {}) {
  const g = new THREE.Group();
  const tex = canvasTex(512, 288, (c, cw, ch) => {
    const grd = c.createLinearGradient(0, 0, cw, ch);
    grd.addColorStop(0, '#0b3a52');
    grd.addColorStop(1, '#0f7f9e');
    c.fillStyle = grd;
    c.fillRect(0, 0, cw, ch);
    c.fillStyle = 'rgba(255,255,255,0.08)';
    c.beginPath(); c.arc(cw * 0.85, ch * 0.2, 120, 0, 7); c.fill();
    c.fillStyle = '#fff';
    c.font = '600 40px "PingFang SC",sans-serif';
    c.fillText(title, 40, 90);
    c.fillStyle = '#bfe9f5';
    c.font = '400 28px "PingFang SC",sans-serif';
    c.fillText(sub, 40, 150);
    c.fillStyle = '#7fd8ec';
    c.fillRect(40, 180, 180, 6);
    c.fillStyle = 'rgba(255,255,255,0.8)';
    c.font = '400 22px "PingFang SC",sans-serif';
    c.fillText('挂号 · 分诊 · 就诊 · 检查 · 取药', 40, 225);
  });
  const frame = box(w + 0.06, w * 0.57, 0.06, MAT.black);
  g.add(frame);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.56),
    new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.55, roughness: 0.3 }));
  scr.position.z = 0.035;
  g.add(scr);
  return g;
}

const reservedQueueCodes = new Set();

const queueCodesByName = new Map();

function reserveQueueCodes() {
  for (let attempt = 0; attempt < 1200; attempt++) {
    const first = 100 + Math.floor(Math.random() * 900);
    const codes = Array.from({ length: 4 }, (_, i) => 100 + ((first - 100 + i) % 900));
    if (codes.every(code => !reservedQueueCodes.has(code))) {
      codes.forEach(code => reservedQueueCodes.add(code));
      return codes.map(code => `A${String(code).padStart(3, '0')}`);
    }
  }
  const first = 100 + reservedQueueCodes.size;
  const codes = Array.from({ length: 4 }, (_, i) => 100 + ((first - 100 + i) % 900));
  codes.forEach(code => reservedQueueCodes.add(code));
  return codes.map(code => `A${String(code).padStart(3, '0')}`);
}

export function queueDisplay(name) {
  const g = new THREE.Group();
  g.name = `${name} · 竖屏叫号`;
  // A floor may be released and rebuilt many times. Keep its tiny identifier
  // state, not the old screen texture, and never reserve a new queue each visit.
  if (!queueCodesByName.has(name)) queueCodesByName.set(name, reserveQueueCodes());
  const numbers = queueCodesByName.get(name);
  const tex = canvasTex(432, 768, (ctx, w, h) => {
    ctx.fillStyle = '#edf3f0';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#205d64';
    ctx.fillRect(0, 0, w, 144);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '700 39px "PingFang SC",sans-serif';
    ctx.fillText(name, w / 2, 65, w - 34);
    ctx.font = '500 23px "PingFang SC",sans-serif';
    ctx.fillText('丹阳市人民医院', w / 2, 112);
    ctx.fillStyle = '#37635e';
    ctx.font = '600 30px "PingFang SC",sans-serif';
    ctx.fillText('当前叫号', w / 2, 208);
    ctx.fillStyle = '#b35238';
    ctx.font = '700 94px sans-serif';
    ctx.fillText(numbers[0], w / 2, 314);
    ctx.fillStyle = '#205d64';
    ctx.font = '600 30px "PingFang SC",sans-serif';
    ctx.fillText('请到本诊室就诊', w / 2, 373);
    ctx.fillStyle = '#d7e3df';
    ctx.fillRect(25, 408, w - 50, 2);
    ctx.font = '600 26px "PingFang SC",sans-serif';
    ctx.fillText('等候队列', w / 2, 460);
    ctx.font = '500 37px sans-serif';
    numbers.slice(1).forEach((number, i) => ctx.fillText(number, w / 2, 516 + i * 59));
    ctx.fillStyle = '#205d64';
    ctx.fillRect(0, h - 70, w, 70);
    ctx.fillStyle = '#f3faf5';
    ctx.font = '500 22px "PingFang SC",sans-serif';
    ctx.fillText('请按叫号顺序就诊', w / 2, h - 28);
  });
  put(g, box(.62, 1.09, .055, MAT.plasticDark), 0, 0, 0);
  put(g, new THREE.Mesh(new THREE.PlaneGeometry(.584, 1.038), scrMat(tex, .55)), 0, 0, .030);
  put(g, box(.025, .008, .008, MAT.ledGreen), .245, -.532, .031);
  return g;
}

let hospitalLogoTex;

export function hospitalLogo() {
  if (!hospitalLogoTex) {
    hospitalLogoTex = new THREE.TextureLoader().load(hospitalLogoUrl);
    hospitalLogoTex.colorSpace = THREE.SRGBColorSpace;
  }
  const g = new THREE.Group();
  g.name = '丹阳市人民医院院徽';
  const plate = cyl(.286, .035, MAT.aluminium, 64);
  plate.rotation.x = Math.PI / 2;
  put(g, plate, 0, 0, 0);
  const face = new THREE.Mesh(new THREE.CircleGeometry(.263, 64), new THREE.MeshStandardMaterial({
    map: hospitalLogoTex, transparent: true, roughness: .7, metalness: .02, side: THREE.DoubleSide,
  }));
  face.position.z = .021;
  g.add(face);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.269, .009, 8, 64), MAT.chrome);
  ring.position.z = .024;
  g.add(ring);
  return g;
}

export function eyeChart() {
  const w = .56, h = .94;
  const tex = canvasTex(672, 1128, (ctx, cw, ch) => {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = '#17252c'; ctx.textAlign = 'center';
    ctx.font = '600 36px "PingFang SC",sans-serif'; ctx.fillText('视 力 表', cw / 2, 58);
    ctx.fillStyle = '#54616a'; ctx.font = '20px "PingFang SC",sans-serif';
    ctx.fillText('急诊眼科', cw / 2, 94);
    ctx.fillStyle = '#18212a'; ctx.font = '18px sans-serif';
    ctx.fillText('对数', 40, 127); ctx.fillText('小数', cw - 40, 127);
    const counts = [1, 2, 3, 4, 5, 6, 7, 8, 8, 8, 8, 8, 8];
    const acuities = ['0.1', '0.12', '0.15', '0.2', '0.25', '0.3', '0.4', '0.5', '0.6', '0.8', '1.0', '1.2', '1.5'];
    let top = 145;
    for (let row = 0; row < counts.length; row++) {
      const count = counts[row], size = 87 * 10 ** (-row / 10), gap = Math.max(20, size * .6);
      const y = top + size / 2, left = (cw - count * size - (count - 1) * gap) / 2;
      ctx.fillStyle = '#172026'; ctx.font = '18px sans-serif';
      ctx.fillText((4 + row / 10).toFixed(1), 40, y + 6);
      ctx.fillText(acuities[row], cw - 40, y + 6);
      for (let i = 0; i < count; i++) {
        ctx.save(); ctx.translate(left + i * (size + gap) + size / 2, y);
        ctx.rotate(((row * 3 + i * 3 + Math.floor(i / 3)) % 4) * Math.PI / 2);
        // Five equal units form each E, keeping all four directions identical.
        const unit = size / 5;
        ctx.fillRect(-size / 2, -size / 2, unit, size);
        for (const offset of [0, 2, 4]) ctx.fillRect(-size / 2, -size / 2 + offset * unit, size, unit);
        ctx.restore();
      }
      top += Math.max(64, size + 20);
      if (row === 10) {
        ctx.fillStyle = '#b74242'; ctx.fillRect(78, top - 17, cw - 156, 2);
      }
    }
    ctx.fillStyle = '#647078'; ctx.font = '18px "PingFang SC",sans-serif';
    ctx.fillText('丹阳市人民医院', cw / 2, ch - 26);
  });
  const g = new THREE.Group();
  g.userData.wallMounted = { width: w + .04, height: h + .04, title: 'E字视力表' };
  g.add(box(w + .04, h + .04, .025, MAT.aluminium));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  put(g, face, 0, 0, .018);
  return g;
}

export function poster({ w = 0.8, h = 1.1, title = '健康宣教', tint = '#e8f2f5' } = {}) {
  const tex = canvasTex(320, 440, (c, cw, ch) => {
    c.fillStyle = tint;
    c.fillRect(0, 0, cw, ch);
    c.fillStyle = '#0f7f9e';
    c.fillRect(0, 0, cw, 12);
    c.fillStyle = '#123b4d';
    c.font = '600 34px "PingFang SC",sans-serif';
    c.fillText(title, 26, 72);
    c.fillStyle = '#5d7f8e';
    c.font = '400 20px "PingFang SC",sans-serif';
    const lines = ['勤洗手 · 戴口罩', '保持一米社交距离', '如有发热请先至分诊台', '就诊全程请保管好随身物品'];
    lines.forEach((l, i) => c.fillText(l, 26, 122 + i * 34));
    c.strokeStyle = 'rgba(15,127,158,0.25)';
    c.lineWidth = 2;
    c.strokeRect(26, 270, cw - 52, 120);
    c.fillStyle = '#7fa6b5';
    c.font = '400 16px "PingFang SC",sans-serif';
    c.fillText('丹阳市人民医院 · 院感科', 30, 420);
  });
  const g = new THREE.Group();
  g.name = `${title} · 宣传板`;
  g.userData.wallMounted = { width: w + .05, height: h + .05, title };
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
  p.position.z = 0.021;
  g.add(p);
  g.add(box(w + 0.05, h + 0.05, 0.03, MAT.aluminium));
  return g;
}

export function doorSign(name, sub = '') {
  const w = Math.min(1.1, 0.28 + name.length * 0.2);
  const g = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.24),
    signMaterial(name, sub, { w: 640, h: 140, bg: '#ffffff', fg: '#123b4d', accent: '#0f7f9e' }));
  plate.position.z = 0.013;
  g.add(plate);
  const back = box(w + 0.02, 0.26, 0.02, MAT.signWhite);
  back.position.z = -0.012;
  g.add(back);
  return g;
}

export function hangingSign(title, sub = '', arrow = 'arrow-right') {
  const g = new THREE.Group();
  const tex = signTexture(title, sub, { w: 1024, h: 256, kind: 'hanging', arrow });
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.25, roughness: 0.5, side: THREE.DoubleSide });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), mat);
  panel.position.z = 0.035;
  g.add(panel);
  const back = panel.clone();
  back.rotation.y = Math.PI;
  back.position.z = -0.035;
  g.add(back);
  const frame = box(2.68, 0.72, 0.06, MAT.aluminium);
  frame.position.z = 0;
  g.add(frame);
  for (const s of [-1, 1]) {
    const rod = cyl(0.014, 0.75, MAT.chrome, 6);
    rod.position.set(s * 0.8, 0.72, 0);
    g.add(rod);
  }
  return g;
}

export function directoryBoard(title, lines) {
  const g = new THREE.Group();
  const tex = signTexture(title, lines.join('\n'), {
    w: 1024, h: 620, kind: 'directory', bg: '#ffffff', fg: '#28495c', accent: '#0f6f9c',
  });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.34),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.1 }));
  panel.position.z = 0.04;
  g.add(panel);
  const back = box(2.3, 1.44, 0.08, MAT.aluminium);
  back.position.z = -0.012;
  g.add(back);
  return g;
}

export function scrubSink(options = {}) { return scrubStation(options); }

export function vanityBank(width, depth, count) {
  const g = new THREE.Group();
  g.name = '图纸盥洗台';
  put(g, box(width - .02, .64, depth - .04, MAT.laminate), 0, .32, 0);
  const top = new THREE.Shape();
  top.moveTo(-width / 2, -depth / 2);
  top.lineTo(width / 2, -depth / 2); top.lineTo(width / 2, depth / 2);
  top.lineTo(-width / 2, depth / 2); top.closePath();
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * width / count;
    const radius = Math.min(.225, width / count * .32);
    const hole = new THREE.Path();
    hole.absellipse(x, 0, radius * .90, radius * .90 * .82, 0, Math.PI * 2, true);
    top.holes.push(hole);
    washBowl(g, x, .82, 0, radius);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, .82, -.19), new THREE.Vector3(x, 1.04, -.19),
      new THREE.Vector3(x, 1.08, -.02), new THREE.Vector3(x, 1.01, .01),
    ]), 16, .012, 8), MAT.chrome));
  }
  const counter = new THREE.Mesh(new THREE.ExtrudeGeometry(top, { depth: .035, bevelEnabled: false }), MAT.corian);
  counter.rotation.x = -Math.PI / 2;
  counter.position.y = .77;
  g.add(counter);
  put(g, box(width, .80, .025, MAT.aluminium), 0, 1.36, -depth / 2 + .025);
  put(g, new THREE.Mesh(new THREE.PlaneGeometry(width - .04, .76), MAT.mirror), 0, 1.36, -depth / 2 + .04);
  return g;
}

export function queueBarrier({ len = 2.4, color = MAT.fabricGrey } = {}) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 10), MAT.chrome);
    post.position.set(s * len / 2, 0.48, 0);
    g.add(post);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.04, 18), MAT.darkMetal);
    base.position.set(s * len / 2, 0.02, 0);
    g.add(base);
  }
  const belt = box(len, 0.06, 0.012, color, 0, 0.9, 0);
  g.add(belt);
  return g;
}

const kioskArtwork = new WeakCache();

const kioskFont = '"PingFang SC", "Microsoft YaHei", sans-serif';

function kioskPrint(key, width, height, draw, transparent = false) {
  const existing = kioskArtwork.get(key);
  if (existing) return existing;
  const material = new THREE.MeshBasicMaterial({ map: canvasTex(width, height, draw), toneMapped: false,
    transparent, depthWrite: !transparent });
  kioskArtwork.set(key, material);
  return material;
}

function kioskMenu(c, w, h, area, services) {
  c.fillStyle = '#edf4ef'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#245951'; c.fillRect(0, 0, w, 150);
  c.fillStyle = '#bfe2d6'; c.font = `500 24px ${kioskFont}`;
  c.fillText('丹阳市人民医院', 31, 46);
  c.fillStyle = '#fff'; c.font = `700 48px ${kioskFont}`;
  c.fillText('便民自助服务', 29, 113);
  c.fillStyle = '#2a5651'; c.font = `600 25px ${kioskFont}`;
  c.fillText('请选择办理事项', 29, 203);
  services.forEach(([label, detail], i) => {
    const x = 28 + i % 2 * 218, y = 227 + Math.floor(i / 2) * 129;
    c.fillStyle = i === 0 ? '#2a6c61' : '#fbfdfb'; c.fillRect(x, y, 206, 112);
    c.fillStyle = i === 0 ? '#a8d9c9' : '#8db9ac'; c.fillRect(x + 15, y + 19, 4, 72);
    c.fillStyle = i === 0 ? '#fff' : '#21534e'; c.font = `700 34px ${kioskFont}`;
    c.fillText(label, x + 31, y + 51);
    c.fillStyle = i === 0 ? '#def0e8' : '#52726d'; c.font = `500 22px ${kioskFont}`;
    c.fillText(detail, x + 31, y + 83);
  });
  c.fillStyle = '#52726d'; c.font = `500 21px ${kioskFont}`;
  c.fillText(`${area} · 自助服务区`, 29, 670);
}

const generalKioskServices = [['挂号', '就诊登记'], ['缴费', '门诊费用'], ['打印', '检验报告'],
  ['查询', '费用明细'], ['医保', '凭证服务'], ['指引', '院内导览']];

export function selfKiosk({ area = '急诊大厅', services = generalKioskServices } = {}) {
  const g = new THREE.Group();
  g.name = '自助服务终端';
  g.userData.selfKiosk = { area };
  for (const x of [-.197, .197]) for (const z of [-.15, .15])
    put(g, cyl(.029, .030, MAT.rubber, 14), x, .015, z);
  put(g, cushion(.556, .082, .492, .024, MAT.plasticGrey), 0, .069, -.009);
  put(g, cushion(.518, .895, .422, .030, MAT.plasticWhite), 0, .536, -.026);
  for (const side of [-1, 1]) {
    put(g, cushion(.030, .770, .249, .010, MAT.corianBlue), side * .250, .490, -.055);
    put(g, cushion(.013, .653, .022, .005, finish.teal), side * .267, .530, .054);
  }
  put(g, cushion(.474, .025, .025, .008, finish.teal), 0, .137, .185);

  const housing = new THREE.Group();
  housing.position.set(0, 1.321, .016);
  housing.rotation.x = -.104;
  g.add(housing);
  put(housing, cushion(.536, .748, .146, .037, MAT.plasticWhite), 0, 0, 0);
  put(housing, cushion(.487, .667, .030, .009, MAT.black), 0, -.005, .076);
  const menu = kioskPrint(JSON.stringify([area, services]), 480, 720, (c, w, h) => kioskMenu(c, w, h, area, services));
  const display = new THREE.Mesh(new THREE.PlaneGeometry(.426, .639), menu);
  display.name = '自助终端 · 竖屏';
  put(housing, display, 0, -.005, .092);
  put(housing, cushion(.058, .010, .009, .003, MAT.black), 0, .349, .067);

  put(g, cushion(.534, .065, .257, .021, MAT.plasticWhite), 0, .962, .120);
  for (const [x, material] of [[-.162, MAT.screen], [0, MAT.plasticDark], [.162, finish.panel]])
    put(g, cushion(.106, .010, .087, .005, material), x, .995, .165);
  put(g, box(.070, .004, .003, MAT.plasticGrey), 0, 1.001, .178);
  put(g, box(.050, .005, .010, finish.teal), .162, 1.001, .178);
  put(g, cushion(.207, .038, .029, .007, MAT.plasticDark), 0, .875, .189);
  put(g, box(.166, .013, .004, MAT.black), 0, .878, .205);
  put(g, box(.154, .007, .010, MAT.aluminium), 0, .859, .206);

  put(g, cushion(.455, .520, .020, .006, finish.panel), 0, .512, .186);
  put(g, cushion(.424, .488, .009, .003, MAT.plasticWhite), 0, .512, .198);
  const logo = hospitalLogo();
  logo.scale.setScalar(.36);
  put(g, logo, 0, .612, .209);
  const nameplate = kioskPrint('hospital-name', 640, 208, (c, w) => {
    c.textAlign = 'center';
    c.fillStyle = '#234e46'; c.font = `700 66px ${kioskFont}`;
    c.fillText('丹阳市人民医院', w / 2, 86);
    c.fillStyle = '#526f66'; c.font = '600 22px sans-serif';
    c.fillText('DANYANG PEOPLE’S HOSPITAL', w / 2, 135);
  }, true);
  const name = new THREE.Mesh(new THREE.PlaneGeometry(.396, .1287), nameplate);
  name.name = '自助终端 · 丹阳市人民医院';
  put(g, name, 0, .439, .204);
  return finishEquipment(g);
}

export function noticeBoard({ w = 1.6, h = 1.0, title = '院内公告' } = {}) {
  const tex = canvasTex(640, 400, (c, cw, ch) => {
    c.fillStyle = '#fbfcfb';
    c.fillRect(0, 0, cw, ch);
    c.fillStyle = '#0f6f9c';
    c.fillRect(0, 0, cw, 54);
    c.fillStyle = '#fff';
    c.font = '600 26px "PingFang SC",sans-serif';
    c.fillText(title, 22, 36);
    const items = ['门诊时间：07:45 — 17:00', '急诊 24 小时开放', '住院探视：14:00 — 20:00', '检验报告自助打印 · 一层大厅', '投诉与建议：0511-8******'];
    c.fillStyle = '#375a6b';
    c.font = '400 22px "PingFang SC",sans-serif';
    items.forEach((t, i) => c.fillText(t, 22, 105 + i * 42));
    c.strokeStyle = 'rgba(15,111,156,0.2)';
    c.lineWidth = 1;
    for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(20, 120 + i * 42); c.lineTo(cw - 20, 120 + i * 42); c.stroke(); }
  });
  const g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
  p.position.z = 0.022;
  g.add(p);
  g.add(box(w + 0.06, h + 0.06, 0.03, MAT.aluminium));
  return g;
}

export { infusionChair, ivPole } from './infusion-furniture.js';

export { benchRow, benchRowSize } from './waiting-benches.js';

export { wallClock } from './wall-clocks.js';

export { seatedToilet } from './models/sanitary/seated-toilet.js';

export { computer } from './models/equipment/office/computer.js';

export { deskPhone } from './models/equipment/office/desk-phone.js';

export { multifunctionPrinter } from './models/equipment/office/multifunction-printer.js';

export { desk } from './models/furniture/desks/office-desk.js';

export { officeChair } from './models/furniture/seating/office-chair.js';

export { sideChair } from './models/furniture/seating/side-chair.js';

export { roundStool } from './models/furniture/seating/round-stool.js';

export { cabinet } from './models/furniture/storage/cabinet.js';

export { staffWardrobe } from './models/furniture/storage/staff-wardrobe.js';

export { instrumentWorkCabinet } from './models/furniture/storage/instrument-work-cabinet.js';

export { shelving } from './models/furniture/storage/shelving.js';

export { lockers } from './models/furniture/storage/lockers.js';

export { updateBedsideDisplay } from './render/screens/vitals.js';

export { hospitalBed } from './models/equipment/medical/beds/hospital-bed.js';

export { stretcher } from './models/equipment/medical/beds/stretcher.js';

export { examBed } from './models/equipment/medical/beds/exam-bed.js';

export { dentalChair } from './models/equipment/medical/exam/dental-chair.js';

export { gynecologyBed } from './models/equipment/medical/beds/gynecology-bed.js';

export { clinicalExamChair } from './models/equipment/medical/exam/clinical-exam-chair.js';

export { slitLamp } from './models/equipment/medical/exam/slit-lamp.js';

export { autorefractor } from './models/equipment/medical/exam/autorefractor.js';

export { lensmeter } from './models/equipment/medical/exam/lensmeter.js';

export { entScope } from './models/equipment/medical/exam/ent-scope.js';

export { patientMonitor } from './models/equipment/medical/monitoring/patient-monitor.js';

export { resuscitationPendant } from './models/equipment/medical/suspended/resuscitation-pendant.js';

export { ecgMachine } from './models/equipment/medical/monitoring/ecg-machine.js';

export { ultrasound } from './models/equipment/medical/imaging/ultrasound.js';

export { labBench } from './models/equipment/medical/lab/lab-bench.js';

export { sampleTubeRack } from './models/equipment/medical/lab/sample-tube-rack.js';

export { analyzer } from './models/equipment/medical/lab/analyzer.js';

export { biosafetyCabinet } from './models/equipment/medical/lab/biosafety-cabinet.js';

export { medCart } from './models/equipment/medical/carts/medical-cart.js';

export { oxygenPanel } from './models/equipment/medical/suspended/oxygen-panel.js';

export { wheelchair } from './models/equipment/medical/mobility/wheelchair.js';

export { crib } from './models/equipment/medical/beds/crib.js';

export { supplyTrolley } from './models/equipment/medical/carts/supply-trolley.js';
