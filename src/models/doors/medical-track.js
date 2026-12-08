import * as THREE from 'three';
import { MAT } from '../../render/materials/palette.js';
import { finish } from '../../render/materials/finishes.js';
import { sign } from '../signage/framed-sign.js';
import { block } from '../../render/geometry/mesh-primitives.js';
import { medicalDoorDimensions } from '../../building/openings/medical-door-fitouts.js';

export function medicalDoorSeals(node, width, height, depth, fitout) {
  const { bottom } = medicalDoorDimensions(width, height, fitout);
  const sealDepth = .012;
  const normal = fitout.face * (depth / 2 + sealDepth / 2);
  const top = height + .025;
  const frame = new THREE.Group();
  frame.name = '横拉门门边密封框';
  frame.userData.medicalSeal = { depth: sealDepth };
  for (const side of [-1, 1]) block(frame, finish.doorFrame, side * (width / 2 + .012),
    (top + bottom) / 2, normal, .026, top - bottom, sealDepth);
  block(frame, finish.doorFrame, 0, height + .0125, normal, width - .002, .025, sealDepth);
  node.add(frame);
}

// 0: solid housing, 1: one 360 mm status area, 2: two areas in a 720 mm screen.
export function medicalDoorDisplay({ displayMode = 2 } = {}, warningTitle = '放射中') {
  const mode = !warningTitle ? 0 : [0, 1, 2].includes(displayMode) ? displayMode : 2;
  const labels = mode === 0 ? [] : mode === 1 ? [warningTitle] : ['放射中', '手术中'];
  return { mode, width: mode * .36, height: .125, labels };
}

export function medicalDoorTrack(node, width, height, depth, fitout, warningTitle) {
  const { direction, face } = fitout;
  const { travel, trackLength: length } = medicalDoorDimensions(width, height, fitout);
  const housingDepth = .15, halfDepth = housingDepth / 2;
  const track = new THREE.Group();
  track.name = '横拉门上导轨';
  track.position.set(direction * travel / 2, height + .135,
    face * (depth / 2 + .004 + halfDepth));
  track.rotation.y = face < 0 ? Math.PI : 0;
  const display = medicalDoorDisplay(fitout, warningTitle);
  track.userData.medicalTrack = { length, height: .21, depth: housingDepth, displayMode: display.mode };
  const cap = .025, bodyLength = length - cap * 2;
  if (display.mode) {
    const screenX = -direction * travel / 2 * face;
    const { width: screenWidth, height: screenHeight, labels } = display;
    const openingWidth = screenWidth + .024, openingHeight = screenHeight + .024;
    const left = screenX - openingWidth / 2, right = screenX + openingWidth / 2;
    // A solid rear housing and four front sections form an actual opening.
    // The display face sits 11 mm behind the casing, over the doorway centre.
    // The casing terminates at the INNER cap faces. Previously the full-
    // length casing and caps rendered the same end/top/front surfaces twice.
    const frontDepth = .04, frontZ = halfDepth - frontDepth / 2;
    block(track, finish.doorFrame, 0, 0, -frontDepth / 2, bodyLength, .21, housingDepth - frontDepth);
    block(track, finish.doorFrame, (left - bodyLength / 2) / 2, 0, frontZ, left + bodyLength / 2, .21, frontDepth);
    block(track, finish.doorFrame, (right + bodyLength / 2) / 2, 0, frontZ, bodyLength / 2 - right, .21, frontDepth);
    for (const side of [-1, 1]) block(track, finish.doorFrame, screenX,
      side * (.21 + openingHeight) / 4, frontZ, openingWidth, (.21 - openingHeight) / 2, frontDepth);
    block(track, MAT.plasticDark, screenX, 0, halfDepth - .059, openingWidth, openingHeight, .008);
    const title = labels.join(' / ');
    const screen = sign(track, screenX, 0, halfDepth - .032, 0, screenWidth, screenHeight, title, '',
      { kind: 'warning', items: labels.map(label => ({ label, theme: label === '放射中' ? 'clinical' : 'emergency' })) });
    screen.userData.medicalDisplay = display;
    screen.name = `${title} · 轨道内嵌滚动屏`;
  } else block(track, finish.doorFrame, 0, 0, 0, bodyLength, .21, housingDepth);
  block(track, MAT.steel, 0, -.111, 0, bodyLength - .005, .012, .055);
  for (const end of [-1, 1]) {
    const panel = block(track, finish.frame, end * (length - cap) / 2, 0, 0, cap, .21, housingDepth);
    panel.userData.medicalTrackCap = true;
  }
  node.add(track);
  return track;
}

export function medicalPullHandles(leaf, width, direction, face) {
  for (const side of [-1, 1]) {
    const handle = new THREE.Group();
    handle.name = '横拉门手动拉手';
    handle.position.set(-direction * (width / 2 - .14), 1.02, 0);
    handle.userData.pullHandle = { side };
    block(handle, MAT.steel, 0, 0, side * .031, .085, .46, .01);
    if (side === face) {
      for (const y of [-.18, .18]) block(handle, MAT.steel, 0, y, side * .06, .028, .025, .058);
      block(handle, MAT.steel, 0, 0, side * .089, .026, .385, .026);
    } else {
      // A low-profile finger pull clears the wall when this face parks over
      // it. A second projecting bar would otherwise slide into the masonry.
      block(handle, MAT.plasticDark, 0, 0, side * .037, .052, .29, .002);
      for (const edge of [-1, 1]) {
        block(handle, MAT.steel, edge * .032, 0, side * .041, .012, .31, .01);
        block(handle, MAT.steel, 0, edge * .15, side * .041, .052, .012, .01);
      }
      block(handle, MAT.steel, .015, 0, side * .045, .015, .23, .012);
    }
    leaf.add(handle);
  }
}
