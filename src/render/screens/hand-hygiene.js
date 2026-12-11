import * as THREE from 'three';
import { canvasTex } from '../materials/canvas-texture.js';
import { WeakCache } from '../resources.js';

const artwork = new WeakCache();

export function handHygieneFace() {
  const cached = artwork.get('entry');
  if (cached) return cached;
  const map = canvasTex(600, 500, (c, w, h) => {
    c.fillStyle = '#f8fcfa'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#226f65'; c.fillRect(0, 0, w, 110);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#fff'; c.font = '600 62px "PingFang SC","Microsoft YaHei",sans-serif';
    c.fillText('请先消毒双手', w / 2, 57);
    c.strokeStyle = '#277c79'; c.fillStyle = '#277c79'; c.lineWidth = 10;
    c.lineJoin = 'round'; c.lineCap = 'round';
    // A downward droplet and an open palm communicate the dispensing action
    // even when the small instruction text is too far away to read.
    c.beginPath(); c.moveTo(300, 141); c.bezierCurveTo(285, 166, 267, 186, 267, 202);
    c.bezierCurveTo(267, 242, 333, 242, 333, 202); c.bezierCurveTo(333, 186, 315, 166, 300, 141); c.fill();
    c.beginPath(); c.moveTo(163, 291); c.lineTo(215, 256); c.lineTo(314, 256);
    c.bezierCurveTo(348, 257, 348, 281, 319, 287); c.lineTo(268, 287);
    c.moveTo(324, 285); c.lineTo(395, 256); c.bezierCurveTo(418, 247, 437, 267, 415, 286);
    c.lineTo(334, 332); c.lineTo(237, 332); c.lineTo(202, 355); c.stroke();
    c.beginPath(); c.moveTo(141, 282); c.lineTo(198, 365); c.lineTo(219, 350); c.lineTo(164, 270); c.closePath(); c.stroke();
    c.fillStyle = '#265c56'; c.font = '600 39px "PingFang SC","Microsoft YaHei",sans-serif';
    c.fillText('免接触 · 感应出液', w / 2, 408);
    c.fillStyle = '#527d76'; c.font = '400 29px "PingFang SC","Microsoft YaHei",sans-serif';
    c.fillText('伸手至出液口下方', w / 2, 464);
  });
  const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  artwork.set('entry', material);
  return material;
}
