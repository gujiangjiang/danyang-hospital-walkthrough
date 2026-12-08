import * as THREE from 'three';
import { floorLabel } from '../../data/floor-levels.js';
import { drawIcon } from '../../ui/icons.js';
import { canvasTex } from '../materials/canvas-texture.js';

export function createElevatorDisplay() {
  let pen;
  const tex = canvasTex(256, 112, ctx => { pen = ctx; });
  const material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  return {
    material,
    show(value, arrow) {
      pen.fillStyle = '#142328';
      pen.fillRect(0, 0, 256, 112);
      pen.font = 'bold 65px monospace';
      pen.fillStyle = '#a1f0cf';
      pen.textBaseline = 'middle';
      pen.textAlign = 'center';
      pen.fillText(floorLabel(value), 103, 56);
      drawIcon(pen, arrow || 'dot', 203, 56, arrow ? 42 : 14, '#a1f0cf');
      tex.needsUpdate = true;
    },
  };
}
