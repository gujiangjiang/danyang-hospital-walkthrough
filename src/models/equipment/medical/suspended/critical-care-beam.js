import * as THREE from 'three';
import { MAT } from '../../../../render/materials/palette.js';
import { signMaterial } from '../../../../render/screens/label-texture.js';
import { rounded } from '../../../../render/geometry/component-primitives.js';
import { component } from '../../../../render/geometry/finish-model.js';
import { BRANCH_JOINT_RADIUS, addCriticalCareBranches } from './critical-care-branches.js';

const PROFILES = {
  resuscitation: {
    width: 1.62, depth: .233, faceWidth: 1.44, faceHeight: .102, stations: [-.62, .63],
    lens: 'ledBlue', lensZ: .028,
    colors: { bg: '#963f34', fg: '#fff7e9', accent: '#c67e6b' },
  },
  eicu: {
    width: 1.88, depth: .27, faceWidth: 1.72, faceHeight: .09, stations: [-.66, .66],
    rail: true, lens: 'lightPanel', lensZ: .045,
    colors: { bg: '#2d6848', fg: '#ffffff', accent: '#82ae92' },
  },
};

export function addCriticalCareBeam(root, profile, y, z, text) {
  const { width, depth, faceWidth, faceHeight, stations, rail, lens, lensZ, colors } = PROFILES[profile];
  const beam = new THREE.Group();
  const faceZ = depth / 2 + .0025;
  const bottom = rail ? -.1175 : -.10;
  component(rounded(beam, MAT.plasticWhite, 0, 0, 0, width, .20, depth, .055), '横梁外壳', 'pendantBeamShell');
  if (rail) rounded(beam, MAT.aluminium, 0, -.10, 0, width - .18, .035, .19, .014);
  rounded(beam, MAT.plasticGrey, 0, 0, faceZ, faceWidth, faceHeight, .012, .005);

  const badge = new THREE.Mesh(new THREE.PlaneGeometry(.40, .071), signMaterial(text, '', {
    w: 720, h: 128, align: 'center', ...colors,
  }));
  badge.position.set(0, 0, faceZ + .009);
  beam.add(component(badge, '横梁床号', 'pendantBeamLabel'));

  // Center the strip inside the two collars, leaving a visible joint gap.
  const limit = Math.min(-stations[0], stations[1]) - BRANCH_JOINT_RADIUS - .020;
  component(rounded(beam, MAT[lens], 0, bottom - .0035, lensZ, limit * 2, .009, .033, .003),
    '横梁底部灯带', 'pendantBeamLight');
  beam.position.set(0, y, z);
  root.add(component(beam, '床旁横梁', 'pendantBeam'));
  addCriticalCareBranches(root, y + bottom, z, ...stations);
}
