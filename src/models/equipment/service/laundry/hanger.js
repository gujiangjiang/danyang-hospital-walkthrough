import { MAT } from '../../../../render/materials/palette.js';
import { link, tube } from '../../../../render/geometry/component-primitives.js';
import { part } from '../mark-part.js';

export function hanger(parent, x, y, z) {
  const g = part(parent, '带开口弯钩衣架', 'hanger');
  // The hook curls over the rail with an actual side opening. Its triangle
  // hangs in a plane perpendicular to the rail, as a real coat hanger does.
  tube(g, [[0, -.092, 0], [.026, -.042, 0], [.027, -.004, 0], [.016, .020, 0],
    [-.006, .024, 0], [-.025, .012, 0], [-.025, -.008, 0]], .004, MAT.chrome);
  for (const [a, b] of [[[0, -.10, 0], [-.21, -.23, 0]], [[0, -.10, 0], [.21, -.23, 0]],
    [[-.21, -.23, 0], [.21, -.23, 0]]]) link(g, a, b, .008, .008, MAT.aluminium);
  g.position.set(x, y, z); g.rotation.y = Math.PI / 2;
  return g;
}
