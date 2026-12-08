import * as THREE from 'three';
import { createPaletteTextures } from './textures/palette-textures.js';
import { canvasTex } from './canvas-texture.js';

export const MAT = {};

export function initMaterials() {
  if (MAT.ready) return MAT;
  const textures = createPaletteTextures();

  const std = (o) => new THREE.MeshStandardMaterial(o);

  MAT.terrazzo = std({ map: textures.terrazzo, roughness: 0.3, metalness: 0.02, color: 0xdfe4e1 });
  MAT.woodFloor = std({ map: textures.woodFloor, roughness: 0.55, metalness: 0.0 });
  MAT.stone = std({ map: textures.stone, roughness: 0.18, metalness: 0.04 });
  MAT.epoxy = std({ map: textures.epoxy, roughness: 0.26, metalness: 0.02 });
  MAT.tileFloor = std({ map: textures.tile, roughness: 0.3 });
  MAT.paving = std({ map: textures.paving, roughness: 0.85 });

  MAT.wall = std({ map: textures.paint, color: 0xf3f1ea, roughness: 0.92 });
  MAT.wallTint = std({ color: 0xdfe6e4, roughness: 0.85 });
  MAT.wallAccent = std({ color: 0xbcd8dd, roughness: 0.85 });
  MAT.wallTile = std({ map: textures.tile, roughness: 0.35 });
  MAT.wallDark = std({ color: 0x3b4b53, roughness: 0.8 });
  MAT.ceiling = std({ map: textures.ceiling, roughness: 0.92, color: 0xfafbfa });
  MAT.concrete = std({ color: 0xb9bcba, roughness: 0.92 });
  MAT.exterior = std({ color: 0xd9dcda, roughness: 0.75 });

  MAT.steel = std({ map: textures.steel, color: 0xdfe4e6, metalness: 0.85, roughness: 0.28 });
  MAT.chrome = std({ color: 0xf2f6f7, metalness: 1, roughness: 0.08 });
  MAT.aluminium = std({ color: 0xb9c0c4, metalness: 0.75, roughness: 0.35 });
  MAT.darkMetal = std({ color: 0x54606a, metalness: 0.7, roughness: 0.42 });
  MAT.black = std({ color: 0x1d2429, roughness: 0.6 });
  MAT.rubber = std({ color: 0x2d3438, roughness: 0.95 });

  MAT.wood = std({ map: textures.wood, color: 0xd8b992, roughness: 0.5 });
  MAT.woodDark = std({ map: textures.wood, color: 0x8d6544, roughness: 0.55 });
  MAT.laminate = std({ color: 0xf2f1ec, roughness: 0.35 });
  MAT.wardrobeShell = std({ color: 0xd5d2c9, roughness: 0.72 });
  MAT.wardrobeDoor = std({ color: 0xe9eae3, roughness: 0.68 });
  MAT.wardrobeUpper = std({ color: 0xb5c6b9, roughness: 0.68 });
  MAT.wardrobePlinth = std({ color: 0xa5ada6, roughness: 0.78 });
  MAT.corian = std({ color: 0xf6f7f5, roughness: 0.22, metalness: 0.03 });
  MAT.corianBlue = std({ color: 0xdcecef, roughness: 0.25 });

  MAT.plasticWhite = std({ color: 0xf3f5f4, roughness: 0.42 });
  MAT.plasticGrey = std({ color: 0xc3cbcd, roughness: 0.5 });
  MAT.plasticDark = std({ color: 0x3a454c, roughness: 0.45 });
  MAT.blueAccent = std({ color: 0x1c7ea3, roughness: 0.4 });
  MAT.greenAccent = std({ color: 0x2f9e7e, roughness: 0.45 });
  MAT.orange = std({ color: 0xe08a2e, roughness: 0.6 });
  MAT.yellow = std({ color: 0xe8b93a, roughness: 0.55 });
  MAT.red = std({ color: 0xb8443d, roughness: 0.5 });

  MAT.fabricBlue = std({ map: textures.fabric, color: 0x7d97a3, roughness: 0.92 });
  MAT.fabricTeal = std({ map: textures.fabric, color: 0x4f8d94, roughness: 0.92 });
  MAT.fabricGrey = std({ map: textures.fabric, color: 0x9aa6ab, roughness: 0.95 });
  MAT.curtain = std({
    map: textures.curtain, color: 0xe8f0f3, roughness: 0.95, transparent: true, opacity: 0.92,
    side: THREE.DoubleSide,
  });
  MAT.privacyCurtain = MAT.curtain.clone();
  MAT.privacyCurtain.name = '不透明隐私帘布';
  MAT.privacyCurtain.transparent = false;
  MAT.privacyCurtain.opacity = 1;
  MAT.bedSheet = std({ color: 0xf5f7f6, roughness: 0.95 });
  MAT.blanket = std({ color: 0x7fa9bb, roughness: 0.95 });

  // glass: cheap, reflective, believable from both sides
  MAT.glass = new THREE.MeshPhysicalMaterial({
    color: 0xe8f4f6, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.22,
    envMapIntensity: 2.4, side: THREE.DoubleSide, depthWrite: false,
    clearcoat: 1, clearcoatRoughness: 0.03,
  });
  MAT.glassFrost = new THREE.MeshPhysicalMaterial({
    color: 0xe6eff0, metalness: 0, roughness: 0.35, transparent: true, opacity: 0.55,
    envMapIntensity: 1.2, side: THREE.DoubleSide, depthWrite: false,
  });
  MAT.mirror = std({ color: 0xdfe8ea, metalness: 1, roughness: 0.06 });

  MAT.screen = std({ color: 0x0b1c24, emissive: 0x1e6d86, emissiveIntensity: 0.8, roughness: 0.25 });
  MAT.lightPanel = std({ color: 0xe9f2f4, emissive: 0xeaf7fb, emissiveIntensity: 0.72, roughness: 0.3 });
  MAT.lightWarm = std({ color: 0xfff8ee, emissive: 0xfff3e0, emissiveIntensity: 0.95, roughness: 0.4 });
  MAT.ledBlue = std({ color: 0x9fe4ff, emissive: 0x3fb8ea, emissiveIntensity: 2.4 });
  MAT.ledGreen = std({ color: 0xa8f0c8, emissive: 0x2fbd7a, emissiveIntensity: 2.2 });
  MAT.ledRed = std({ color: 0xffb1a1, emissive: 0xf33520, emissiveIntensity: 2.0 });

  MAT.signWhite = std({ color: 0xffffff, roughness: 0.5 });
  MAT.signDark = std({ color: 0x17323f, roughness: 0.6 });

  MAT.plant = std({ map: textures.leaves, roughness: .57, side: THREE.DoubleSide });
  MAT.plantStem = std({ color: 0x5b6141, roughness: .84 });
  MAT.plantSoil = std({ map: textures.plantSoil, roughness: .98 });
  MAT.treeBark = std({ map: textures.bark, roughness: .95 });
  MAT.plantPot = std({ color: 0xcdcec5, roughness: .55 });

  // soft contact shadow used to ground every piece of furniture
  const shadowTex = canvasTex(128, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(0,0,0,0.5)');
    grd.addColorStop(0.55, 'rgba(0,0,0,0.22)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
  }, { repeat: [1, 1] });
  MAT.contactShadow = new THREE.MeshBasicMaterial({
    map: shadowTex, transparent: true, depthWrite: false, opacity: 0.55, color: 0x1a2226,
  });
  MAT.contactShadow.mergeOK = true;
  MAT.contactShadow.userData = { order: 1 };
  MAT.glass.mergeOK = true;
  MAT.glass.userData = { order: 3 };
  MAT.glassFrost.mergeOK = true;
  MAT.glassFrost.userData = { order: 3 };
  MAT.curtain.mergeOK = true;
  MAT.curtain.userData = { order: 2 };

  MAT.ready = true;
  return MAT;
}
