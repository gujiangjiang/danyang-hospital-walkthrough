import * as THREE from 'three';
import { MAT, canvasTex } from './materials.js';
import { batch, block, CollisionMap, onSpan, pane, prism, span } from './geometry.js';
import { BASEMENT, FLOORS, STOREY, floorElevation, floorLabel } from './plan.js';
import ward from './ward-structure.json';

const SLAB = .29;
// Proportions of the solid span in the south facade photo.
const SLOT_BEAM = { height: 1.00, depth: .55 };

export function buildWardStructure(scene) {
  const group = new THREE.Group();
  group.name = '住院楼 · B1、4–16F 框架';
  group.userData.ward = ward;
  const upper = new THREE.Group(), basementRoof = new THREE.Group();
  group.add(upper);
  const tiles = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#eeeee7'; g.fillRect(0, 0, w, h);
    for (let row = 0; row < 12; row++) for (let col = 0; col < 12; col++) {
      const shade = 232 + (row * 7 + col * 11) % 9;
      g.fillStyle = `rgb(${shade},${shade},${shade - 5})`;
      g.fillRect(col * w / 12 + .6, row * h / 12 + .6, w / 12 - 1.2, h / 12 - 1.2);
    }
    g.strokeStyle = '#d0d2ca'; g.lineWidth = .7;
    for (let at = 0; at <= 12; at++) {
      g.beginPath(); g.moveTo(at * w / 12, 0); g.lineTo(at * w / 12, h); g.stroke();
      g.beginPath(); g.moveTo(0, at * h / 12); g.lineTo(w, at * h / 12); g.stroke();
    }
  });
  const white = new THREE.MeshStandardMaterial({ map: tiles, roughness: .82 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xd9dedc, roughness: .62 });
  const frame = new THREE.MeshStandardMaterial({ color: 0xa6ada7, metalness: .48, roughness: .4 });
  const glass = ['#789295', '#69868d', '#91a29d'].map((color, i) => {
    const map = canvasTex(256, 256, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, w * .3, h);
      sky.addColorStop(0, '#b0bdb6'); sky.addColorStop(.36, color); sky.addColorStop(1, '#4b6063');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      // Muted curtains/reflections are baked into the opaque preview pane.
      g.fillStyle = 'rgba(222,223,202,.18)';
      g.fillRect(i ? w * .66 : 0, 0, w * .22, h);
      g.fillStyle = 'rgba(220,235,230,.12)';
      g.beginPath(); g.moveTo(0, h * .05); g.lineTo(w, h * .35);
      g.lineTo(w, h * .47); g.lineTo(0, h * .17); g.fill();
    }, { repeat: [1, 1] });
    return new THREE.MeshStandardMaterial({ map, metalness: .18, roughness: .34, envMapIntensity: .85 });
  });
  const reveal = new THREE.MeshStandardMaterial({ color: 0x596662, roughness: .87 });
  white.name = '塔楼白色外墙'; frame.name = '塔楼窗框'; trim.name = '塔楼与裙房收边';
  glass.forEach(m => { m.name = '塔楼外观反射窗'; });
  const slot = ward.southRecess;
  const beam = span(slot.a, slot.b);
  let basement;
  for (const profile of ward.profiles) for (const floor of profile.floors) {
    const shell = new THREE.Group();
    shell.name = `${floorLabel(floor)} 框架`;
    shell.position.y = floorElevation(floor);
    (floor === 0 ? group : upper).add(shell);
    const wall = floor === 0 ? MAT.concrete : white;
    for (const p of profile.slab) prism(shell, p, -SLAB, 0, wall);
    for (const p of ward.roofs[floor]) prism(floor === 0 ? basementRoof : shell, p, STOREY - SLAB, STOREY, MAT.concrete);
    for (const { low, high, polygons } of profile.bands)
      for (const p of polygons) prism(shell, p, low, high ?? STOREY - SLAB, wall);
    for (const { low, high, polygons } of profile.cores)
      for (const p of polygons) prism(shell, p, low, high ?? STOREY - SLAB, MAT.concrete);
    for (const p of profile.columns) prism(shell, p, 0, STOREY - SLAB, MAT.concrete);
    if (floor !== 0) for (const lift of FLOORS[0].lifts.filter(l => profile.lifts.includes(l.id))) {
      const [x, z] = lift.front, [nx, nz] = lift.normal;
      block(shell, MAT.steel, x + nx * .04, 1.21, z + nz * .04,
        lift.width + .08, 2.42, .08, Math.atan2(nx, nz));
    }
    if (floor >= 5) for (const door of ward.stairDoors)
      onSpan(shell, MAT.steel, span(...door), 0, 2.42, .08);
    for (const [index, w] of profile.windows.entries()) {
      const edge = span(w.a, w.b), { sill: low, head: high } = w;
      onSpan(shell, glass[(index + floor) % glass.length], edge, low, high, .025, -.16);
      for (const level of [low, high]) onSpan(shell, frame, { ...edge, length: edge.length + .05 }, level - .025, level + .025, .09, -.10);
      onSpan(shell, frame, { ...edge, length: edge.length - .05 }, low + .255, low + .305, .09, -.10);
      for (let sash = 0; sash <= w.panes; sash++) {
        const offset = sash / w.panes - .5;
        const runs = sash === 0 || sash === w.panes ? [[low + .025, high - .025]]
          : [[low + .025, low + .255], [low + .305, high - .025]];
        for (const [bottom, top] of runs) block(shell, frame, edge.x + edge.dx * edge.length * offset + edge.dz * .10,
          (bottom + top) / 2, edge.z + edge.dz * edge.length * offset - edge.dx * .10,
          .05, top - bottom, .09, edge.yaw);
      }
      onSpan(shell, reveal, edge, low - .09, low - .03, .17, -.11);
      onSpan(shell, trim, edge, low - .04, low + .015, .30, -.09);
    }
    if (floor >= slot.floors[0] && floor <= slot.floors[1])
      onSpan(shell, white, beam, STOREY - SLOT_BEAM.height, STOREY, SLOT_BEAM.depth, -SLOT_BEAM.depth / 2);
    if (floor === slot.floors[0] - 1)
      for (const p of ward.slotHead) prism(shell, p, STOREY - SLAB, STOREY, white);
    if (floor === 0) {
      batch(shell);
      batch(basementRoof);
      shell.add(basementRoof);
      const collision = new CollisionMap(BASEMENT.slab);
      for (const p of [...BASEMENT.walls, ...BASEMENT.columns]) collision.add(p);
      basement = { floor: BASEMENT, group: shell, overhead: basementRoof, collision,
        doors: [], doorControls: [], exhibits: [], lights: [] };
    }
  }
  const roof = floorElevation(17);
  for (const [x, z] of [[12, 1], [35, 2], [48, 2], [61.5, 2], [65, 8]]) {
    block(group, frame, x, roof + .95, z, .055, 1.9, .055);
    block(group, trim, x, roof + 1.65, z, .22, .72, .14);
  }
  const letters = canvasTex(2048, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#b9332c';
    g.font = '800 212px "PingFang SC", "Microsoft YaHei", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('丹阳市人民医院', w / 2, h / 2, w - 32);
  }, { repeat: [1, 1] });
  const lettering = new THREE.MeshStandardMaterial({ map: letters, alphaTest: .2, side: THREE.DoubleSide, roughness: .64 });
  const southRoof = floorElevation(16);
  pane(group, lettering, 45.8, southRoof + 1.15, 24.68, 12.6, 1.8);
  for (const x of [40, 45.8, 51.6]) block(group, frame, x, southRoof + .72, 24.57, .065, 1.44, .065);
  batch(upper);
  scene.add(group);
  return { group, basement };
}
