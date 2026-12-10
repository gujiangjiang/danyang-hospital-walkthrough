import * as THREE from 'three';
import { canvasTex } from '../../render/materials/canvas-texture.js';
import { pane } from '../../render/geometry/mesh-primitives.js';

const FONT_SIZE = 212;
const TEXTURE_HEIGHT = 256;
const CHARACTER_ADVANCE = 246;

export function exteriorLetters(group, title, height) {
  const characters = [...title];
  const width = FONT_SIZE + 24 + (characters.length - 1) * CHARACTER_ADVANCE;
  const print = canvasTex(width, TEXTURE_HEIGHT, (ctx, w, h) => {
    ctx.fillStyle = '#b9332c';
    ctx.font = `800 ${FONT_SIZE}px "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    characters.forEach((character, index) => {
      const x = w / 2 + (index - (characters.length - 1) / 2) * CHARACTER_ADVANCE;
      ctx.fillText(character, x, h / 2);
    });
  });
  const material = new THREE.MeshStandardMaterial({ map: print, alphaTest: .2, roughness: .64 });
  const letters = pane(group, material, 0, 0, 0, height * width / TEXTURE_HEIGHT, height);
  letters.name = title;
  return letters;
}
