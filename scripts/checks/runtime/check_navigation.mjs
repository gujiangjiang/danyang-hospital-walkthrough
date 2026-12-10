import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const { stairSurface, stairAt } = await server.ssrLoadModule('/src/building/vertical/stairs.js');
  const stairs = JSON.parse(fs.readFileSync(new URL('../../../src/data/config/stairs.json', import.meta.url)));
  let samples = 0;
  for (const s of stairs) {
    const lowLane = s.ascending;
    const highLane = lowLane === 'north' ? 'south' : 'north';
    const centre = lane => (s[lane][0] + s[lane][1]) / 2;
    const west = s.start - .5;
    const east = s.end + .32;
    const top = s.id === 'LT3' ? 4 : 16;
    for (const base of Array.from({ length: top - (s.firstFloor ?? 0) }, (_, i) => ((s.firstFloor ?? 0) + i - 1) * 4.5)) {
      const route = [[west, centre(lowLane)], [east, centre(lowLane)], [east, centre(highLane)], [west, centre(highLane)]];
      for (const descending of [false, true]) {
        const points = descending ? [...route].reverse() : route;
        let y = base + (descending ? 4.5 : 0);
        for (let i = 1; i < points.length; i++) {
          const [a, b] = points[i - 1], [c, d] = points[i];
          const count = Math.ceil(Math.hypot(c - a, d - b) / .035);
          for (let n = 0; n <= count; n++) {
            const x = a + (c - a) * n / count, z = b + (d - b) * n / count;
            const hit = stairSurface(x, z, y);
            assert.ok(hit, `${s.id} ${base} ${descending ? 'down' : 'up'}: unreachable ${x},${z},${y}`);
            assert.ok(Math.abs(hit.y - y) <= 4.5 / 28 + .001, 'Height skips a tread');
            y = hit.y; samples++;
          }
        }
        assert.ok(Math.abs(y - base - (descending ? 0 : 4.5)) < .001, 'Wrong landing elevation');
      }
    }
    for (const y of [-4.5, 13.5]) {
      assert.equal(stairSurface(s.bounds[0] + .02, (s.bounds[1] + s.bounds[3]) / 2, y), null, 'Reserved outer door must stay locked');
    }
    const middle = (s.north[1] + s.south[0]) / 2;
    assert.equal(stairSurface((s.start + s.end) / 2, middle, 0), null, 'Cannot walk through centre rail');
    if (s.firstFloor === 1) {
      assert.equal(stairSurface(s.start + .45, centre(highLane), 0)?.y, 0, 'LT3 平地须可步行');
      assert.equal(stairSurface(west, centre(lowLane), -4.5), null, 'LT3 不得返回地下层踏面');
    }
    assert.equal(stairAt(s.bounds[0] - .5, s.bounds[1] - .5), undefined);
  }
  console.log(`LT1–LT3: ${samples} 个移动采样通过。LT1、LT2 连通 B1–16F；LT3 连通 1–4F。`);
} finally {
  await server.close();
}
