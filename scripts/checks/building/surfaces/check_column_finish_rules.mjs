import assert from 'node:assert/strict';
import { rectangle, wallContinuity } from '../../../../src/scene/spatial/polygons.js';

const wall = [rectangle(0, 0, 3, .18)];
const original = wallContinuity([wall]);
const finish = wallContinuity([wall], { tolerance: .025 });
// Clockwise north face, continuing beyond either column end.
assert.equal(original([.3, -.09], [-.3, -.09]), true);
assert.equal(original([.3, -.11116], [-.3, -.11116]), false);
assert.equal(finish([.3, -.11116], [-.3, -.11116]), true);
assert.equal(finish([.3, -.1149999], [-.3, -.1149999]), true);
assert.equal(finish([.3, -.116], [-.3, -.116]), false);
assert.equal(finish([.3, -.31], [-.3, -.31]), false);
assert.equal(finish([-.3, -.09], [.3, -.09]), false, 'An opposite-facing wall cannot define the finish');
assert.equal(finish([4, -.09], [3.4, -.09]), false, 'Unrelated distant walls cannot define the finish');
console.log('柱面齐平、21.16mm浅错台、25mm饰面界限、真实凸出、背向及远处墙面检查通过。');
