import * as THREE from 'three';
import { floorLabel } from '../../data/floor-levels.js';
import { drawIcon } from '../../ui/icons.js';
import { canvasTex } from '../materials/canvas-texture.js';

export function createElevatorDisplay({ vertical = false } = {}) {
  let pen;
  const width = 256, height = vertical ? 368 : 112;
  const tex = canvasTex(width, height, ctx => { pen = ctx; });
  const material = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  return {
    material,
    show(value, arrow) {
      pen.fillStyle = vertical ? '#0d1519' : '#142328';
      pen.fillRect(0, 0, width, height);
      pen.font = vertical ? '500 116px monospace' : 'bold 65px monospace';
      pen.fillStyle = vertical ? '#68bdff' : '#a1f0cf';
      pen.textBaseline = 'middle';
      pen.textAlign = 'center';
      pen.fillText(vertical ? value === 0 ? 'B1' : String(value) : floorLabel(value), vertical ? 128 : 103, vertical ? 245 : 56);
      drawIcon(pen, arrow || 'dot', vertical ? 128 : 203, vertical ? 91 : 56,
        arrow ? vertical ? 81 : 42 : vertical ? 12 : 14, vertical ? '#68bdff' : '#a1f0cf');
      tex.needsUpdate = true;
    },
  };
}
