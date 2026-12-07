import * as THREE from 'three';
import { MAT } from './materials.js';
import { block, cylinder, finishEquipment, rounded, tube } from './clinical-models.js';
import { reusableModel } from './resources.js';

const ceramic = new THREE.MeshStandardMaterial({ color: 0xf7f8f5, roughness: .24 });
const seatPlastic = new THREE.MeshStandardMaterial({ color: 0xf9faf7, roughness: .40 });
const trapway = new THREE.MeshStandardMaterial({ color: 0x6f8689, roughness: .37 });
const water = new THREE.MeshStandardMaterial({ color: 0xa4c0c1, roughness: .17, transparent: true,
  opacity: .45, depthWrite: false });

// Each ring is [height, half width, half length, fore-aft centre]. The bowl
// profile folds over the rim and descends into the trapway as one surface.
function ovalProfile(rings, material, closed = false) {
  const positions = [], uv = [], indices = [], sides = 40;
  for (const [row, [y, rx, rz, centre]] of rings.entries()) {
    for (let i = 0; i < sides; i++) {
      const angle = i * 2 * Math.PI / sides;
      positions.push(rx * Math.cos(angle), y, centre - rz * Math.sin(angle));
      uv.push(i / sides, row / (rings.length - 1));
    }
  }
  for (let row = 0; row < rings.length - (closed ? 0 : 1); row++) {
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides, nextRow = (row + 1) % rings.length;
      const a = row * sides + i, b = row * sides + next, c = nextRow * sides + i, d = nextRow * sides + next;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

export const SEATED_TOILET_SIZE = [.43, .70];

export function seatedToilet() {
  return reusableModel('seated-toilet', () => {
    const root = new THREE.Group(); root.name = '坐式便器';
    root.userData.seatedToilet = true;
    root.add(ovalProfile([
      // Floor seal, tapered pedestal and the front overhang of the bowl.
      [0, .112, .178, -.075], [.008, .123, .187, -.075], [.027, .125, .188, -.075],
      [.062, .116, .174, -.083], [.132, .106, .153, -.088], [.177, .115, .159, -.074],
      [.216, .135, .181, -.037], [.270, .162, .226, .018], [.327, .183, .252, .051],
      [.385, .194, .266, .067], [.409, .196, .268, .068], [.424, .192, .266, .068],
      // Rounded ceramic lip, inner wash surface, and a deeper rear outlet.
      [.431, .182, .256, .068], [.431, .151, .224, .071], [.423, .143, .215, .071],
      [.406, .139, .209, .068], [.372, .128, .190, .060], [.333, .112, .163, .042],
      [.285, .091, .123, .021], [.247, .070, .088, -.004], [.221, .047, .055, -.025],
      [.202, .033, .037, -.032], [.176, .029, .032, -.034],
    ], ceramic));
    root.add(ovalProfile([
      [.434, .177, .250, .071], [.439, .189, .260, .071], [.449, .194, .263, .071],
      [.461, .189, .260, .071], [.468, .180, .252, .071], [.468, .146, .221, .078],
      [.462, .139, .211, .078], [.452, .136, .207, .078], [.438, .141, .213, .078],
    ], seatPlastic, true));
    cylinder(root, trapway, 0, .177, -.034, .031, .003);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 40), water);
    pool.rotation.x = -Math.PI / 2;
    pool.scale.set(.077, .098, 1);
    pool.position.set(0, .261, .005);
    pool.name = '便池内水面'; root.add(pool);
    for (const x of [-.089, .089]) {
      rounded(root, ceramic, x, .425, -.188, .066, .029, .064, .009);
      cylinder(root, seatPlastic, x, .446, -.169, .015, .054, 'x', 20);
    }
    // Rounded cistern with a separate cover and a two-part flush button.
    rounded(root, ceramic, 0, .609, -.266, .353, .365, .160, .042);
    rounded(root, ceramic, 0, .798, -.266, .370, .026, .166, .010);
    cylinder(root, MAT.chrome, 0, .812, -.266, .027, .006, 'y', 28);
    block(root, MAT.plasticGrey, 0, .816, -.266, .002, .003, .047);
    return finishEquipment(root);
  });
}

// Independent from the toilet: patient rooms use wall-mounted rails, while
// accessible rooms also have floor supports and an emergency pull cord.
export function toiletGrabRails({ offset = .31, back = -.34, accessible = false } = {}) {
  const root = new THREE.Group(); root.name = '坐便器双侧扶手';
  root.userData.toiletGrabRails = true;
  const reach = accessible ? .33 : .20;
  for (const side of [-1, 1]) {
    const x = side * offset;
    tube(root, [[x, .72, back], [x, .72, back + .09], [x, .72, reach - .08],
      [x, .70, reach - .01], [x, .64, reach]], .015, MAT.chrome);
    cylinder(root, MAT.chrome, x, .72, back, .034, .017, 'z');
    if (accessible) {
      cylinder(root, MAT.chrome, x, .345, reach - .025, .017, .67);
      cylinder(root, MAT.chrome, x, .010, reach - .025, .034, .02);
    }
  }
  if (accessible) {
    block(root, MAT.red, -offset, 1.05, back + .02, .07, .10, .04);
    cylinder(root, MAT.red, -offset, .65, back + .05, .005, .72, 'y', 8);
  }
  return root;
}
