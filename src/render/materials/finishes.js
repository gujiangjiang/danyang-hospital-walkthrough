import * as THREE from 'three';
import { MAT } from './palette.js';
import { podiumStoneMaterial } from './exterior/podium-stone.js';
import { canvasTex } from './canvas-texture.js';
import { createStairTreadTexture } from './textures/stair-tread.js';
import { windowSillMarble } from './textures/window-sill-marble.js';

const paint = (color, roughness = .68) => new THREE.MeshStandardMaterial({ color, roughness });

export const finish = {};

export function finishMaterials() {
  finish.greige = paint(0xd8d2c5);
  finish.quartz = paint(0xf5efe7, .37);
  finish.clay = paint(0x9c4638, .43);
  finish.teal = paint(0x30796f, .38);
  finish.ocean = paint(0x466b83, .44);
  finish.skirting = paint(0x7a827d, .55);
  finish.cladding = paint(0xe4dfd2);
  finish.stairTread = new THREE.MeshStandardMaterial({ map: createStairTreadTexture(), roughness: .55 });
  finish.stairTread.name = '楼梯整板瓷砖踏面';
  finish.colonnadeCap = paint(0x9c9f98, .74);
  finish.facadeStone = podiumStoneMaterial();
  finish.windowSill = windowSillMarble();
  finish.panel = paint(0xe0e8de, .54);
  finish.greenVinyl = MAT.epoxy.clone();
  finish.greenVinyl.color.set(0x9ebdaf);
  finish.warmVinyl = MAT.epoxy.clone();
  finish.warmVinyl.color.set(0xdcd2bd);
  finish.blueVinyl = MAT.epoxy.clone();
  finish.blueVinyl.color.set(0xafc6d5);
  finish.frame = new THREE.MeshStandardMaterial({ color: 0x657978, metalness: .58, roughness: .37 });
  finish.brass = new THREE.MeshStandardMaterial({ color: 0x987943, metalness: .62, roughness: .34 });
  finish.columnGuard = new THREE.MeshStandardMaterial({ color: 0xaeb8b8, metalness: .78, roughness: .29 });
  finish.profileFrame = new THREE.MeshStandardMaterial({ color: 0x536b60, metalness: .18, roughness: .48 });
  finish.doorFrame = new THREE.MeshStandardMaterial({ color: 0xa0aba1, metalness: .34, roughness: .53 });
  finish.doorLeaf = paint(0xd8dfd5, .56);
  finish.fireDoorLeaf = paint(0xd9d3c8, .59);
  finish.doorGuard = paint(0xb7c2b7, .57);
  finish.clinicDoor = paint(0xd8ccba, .56);
  finish.surgicalDoor = paint(0x629c94, .40);
  finish.imagingDoor = paint(0x728eab, .43);
  finish.resusDoor = paint(0xcedbd5, .48);
  finish.fixture = paint(0xe5e5df, .52);
  finish.exit = new THREE.MeshBasicMaterial({ color: 0x42c78d });
  finish.glazingSeal = paint(0x465a55, .68);
  finish.glass = new THREE.MeshPhysicalMaterial({ color: 0xb5dcd2, transparent: true, opacity: .12,
    roughness: .08, metalness: 0, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: 1.15, depthWrite: false,
    side: THREE.DoubleSide, forceSinglePass: true });
  finish.curtainGlass = finish.glass.clone();
  finish.curtainGlass.name = '分诊幕墙 · 统一外层玻璃';
  finish.curtainGlass.opacity = .32;
  finish.curtainGlass.metalness = .18;
  // A separate opaque backing hides the stone joints at solid spandrels;
  // every bay still has the same single glass surface on the outside.
  finish.curtainBacking = paint(finish.glass.color, .38);
  finish.curtainBacking.name = '幕墙层间不透光背板';
  finish.sealedFacadeGlass = finish.glass.clone();
  finish.sealedFacadeGlass.name = '防护墙外侧 · 封闭窗玻璃';
  finish.sealedFacadeGlass.color.set(0x4c6870);
  finish.sealedFacadeGlass.opacity = .90;
  finish.sealedFacadeGlass.metalness = .18;
  finish.sealedFacadeGlass.roughness = .19;
  // Keep privacy door panes separate too, so their two faces sort correctly
  // while opening and retain the same finish as the fixed side/transom glass.
  finish.privacyGlass = new THREE.MeshPhysicalMaterial({ color: 0xe6eff0, metalness: 0, roughness: .35,
    transparent: true, opacity: .55, envMapIntensity: 1.2, side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true });
  finish.manifest = new THREE.MeshBasicMaterial({ color: 0xc0e0d7, transparent: true, opacity: .49, depthWrite: false });

  const shadow = canvasTex(64, 64, (g, w, h) => {
    const fade = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    fade.addColorStop(0, 'rgba(59,53,43,.42)');
    fade.addColorStop(.55, 'rgba(59,53,43,.22)');
    fade.addColorStop(1, 'rgba(59,53,43,0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, w, h);
  });
  finish.shadow = new THREE.MeshBasicMaterial({ map: shadow, depthWrite: false, transparent: true });
  finish.shadow.mergeOK = true;
  finish.shadow.userData.order = 1;
}
