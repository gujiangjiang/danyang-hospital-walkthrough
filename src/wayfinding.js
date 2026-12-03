import { MAT } from './materials.js';
import { sign } from './finishes.js';
import { block, CollisionMap, inPolygon, rectangle, span } from './geometry.js';
import { queueDisplay } from './props.js';
import { fireCabinetMounts } from './wall-fixtures.js';

// Signs have their own clearance check: a door appears as a header at sign
// height, but a sign should never add an obstacle to the walking collision map.
export function wayfinding(group, floor, decks) {
  const clearance = new CollisionMap([...floor.slab, ...decks]);
  const solid = [...floor.walls, ...floor.columns, ...(floor.glassPartitions || [])];
  for (const polygon of solid) clearance.add(polygon);
  for (const opening of [...floor.windows, ...floor.doors]) {
    const edge = span(opening.a, opening.b);
    const depth = Math.max(.055, opening.depth || .18);
    clearance.add([rectangle(edge.x, edge.z, edge.length, depth, edge.yaw)]);
  }
  for (const cabinet of fireCabinetMounts(floor.id)) {
    clearance.add([rectangle(cabinet.x, cabinet.z, cabinet.width + .24, .32, cabinet.yaw)]);
  }

  const faces = [];
  for (const polygon of [...floor.walls, ...floor.columns]) {
    for (const ring of polygon) {
      for (let i = 0; i < ring.length; i++) {
        const start = ring[i];
        const edge = span(start, ring[(i + 1) % ring.length]);
        if (edge.length >= .48) faces.push({ start, ...edge });
      }
    }
  }

  function fits(x, z, yaw, width, suspended = false) {
    const pieces = Math.ceil(width / .072);
    for (let i = 0; i <= pieces; i++) {
      const offset = (i / pieces - .5) * width;
      const a = x + Math.cos(yaw) * offset;
      const b = z - Math.sin(yaw) * offset;
      if (!clearance.clear(a, b, .025)) return false;
      if (suspended && !floor.soffit.some(p => inPolygon(p, a, b))) return false;
    }
    return true;
  }

  function reserve(x, z, yaw, width) {
    clearance.add([rectangle(x, z, width, .048, yaw)]);
  }

  // Select the nearest usable face parallel to the intended sign. The rear
  // edge of the board sits just in front of it, with a small mounting gap.
  function wallPose(x, z, yaw, width, fixedWidth = false) {
    const tx = Math.cos(yaw);
    const tz = -Math.sin(yaw);
    let best;
    for (const edge of faces) {
      const align = edge.dx * tx + edge.dz * tz;
      if (Math.abs(align) < .985 || Math.hypot(edge.x - x, edge.z - z) > edge.length / 2 + 1.9) continue;
      const size = Math.min(width, edge.length - .06);
      if (size < width * (fixedWidth ? .999 : .68)) continue;
      const [sx, sz] = edge.start;
      const projected = (x - sx) * edge.dx + (z - sz) * edge.dz;
      for (const shift of [0, -.40, .40, -.80, .80, -1.20, 1.20]) {
        const t = Math.max(size / 2 + .03, Math.min(edge.length - size / 2 - .03, projected + shift));
        const px = sx + t * edge.dx - Math.sign(align) * edge.dz * .038;
        const pz = sz + t * edge.dz + Math.sign(align) * edge.dx * .038;
        const heading = edge.yaw + (align < 0 ? Math.PI : 0);
        const distance = Math.hypot(x - px, z - pz);
        const score = distance + (width - size) * .34;
        if (distance > 1.65 || (best && score >= best.score) || !fits(px, pz, heading, size)) continue;
        best = { x: px, z: pz, yaw: heading, width: size, score };
      }
    }
    return best;
  }

  return {
    mounted(item, x, y, z, yaw, width) {
      width = Math.max(width, item.userData.wallMounted?.width || 0);
      const p = wallPose(x, z, yaw, width, true);
      if (!p) return;
      reserve(p.x, p.z, p.yaw, p.width);
      item.position.set(p.x, y, p.z);
      item.rotation.y = p.yaw;
      group.add(item);
      return item;
    },
    wall(x, y, z, yaw, width, height, title, sub, options) {
      const p = wallPose(x, z, yaw, width);
      if (!p) return null;
      reserve(p.x, p.z, p.yaw, p.width);
      return sign(group, p.x, y, p.z, p.yaw, p.width, height, title, sub, options);
    },
    plaqueRow(x, z, yaw, width, plaques) {
      const p = wallPose(x, z, yaw, width);
      if (!p) return [];
      reserve(p.x, p.z, p.yaw, p.width);
      const gap = .14;
      const size = (p.width - gap * (plaques.length - 1)) / plaques.length;
      const height = size * 3 / 4;
      return plaques.map(({ title, sub = '' }, i) => {
        const shift = (i - (plaques.length - 1) / 2) * (size + gap);
        return sign(group, p.x + Math.cos(p.yaw) * shift, 2.08, p.z - Math.sin(p.yaw) * shift,
          p.yaw, size, height, title, sub, { theme: 'brass', kind: 'plaque' });
      });
    },
    header(edge, y, outward, width, height, title, sub, options) {
      const yaw = edge.yaw + (outward < 0 ? Math.PI : 0);
      const face = (edge.depth || .23) / 2;
      for (const factor of [1, .86, .72]) {
        const size = width * factor;
        for (const gap of [.035, .065, .105, .145, .205, .265]) {
          const offset = face + gap;
          const x = edge.x - edge.dz * offset * outward;
          const z = edge.z + edge.dx * offset * outward;
          if (!fits(x, z, yaw, size)) continue;
          reserve(x, z, yaw, size);
          const plate = sign(group, x, y, z, yaw, size, height, title, sub, options);
          for (const side of [-1, 1]) block(plate, MAT.steel, side * size * .34, 0,
            -gap / 2, .031, .031, gap);
          return plate;
        }
      }
      return null;
    },
    department(edge, outward, name) {
      const yaw = edge.yaw + (outward < 0 ? Math.PI : 0);
      const nx = -edge.dz * outward, nz = edge.dx * outward;
      for (const side of [1, -1]) {
        for (const extra of [.40, .72, 1.04]) {
          const along = side * (edge.length / 2 + extra);
          const x = edge.x + edge.dx * along + nx * .15;
          const z = edge.z + edge.dz * along + nz * .15;
          const p = wallPose(x, z, yaw, .64, true);
          if (!p || Math.hypot(p.x - x, p.z - z) > .82) continue;
          const tangent = (p.x - edge.x) * edge.dx + (p.z - edge.z) * edge.dz;
          if (Math.abs(tangent) < edge.length / 2 + .34) continue;
          reserve(p.x, p.z, p.yaw, .64);
          const screen = queueDisplay(name);
          screen.position.set(p.x, 1.62, p.z);
          screen.rotation.y = p.yaw;
          group.add(screen);
          const normalX = Math.sin(p.yaw), normalZ = Math.cos(p.yaw);
          const height = Math.min(2.64, floor.ceiling - .47);
          const blade = sign(group, p.x + normalX * .22, height, p.z + normalZ * .22,
            p.yaw + Math.PI / 2, .38, .86, name, '',
            { kind: 'vertical', theme: 'clinical', back: { title: name, sub: '' } });
          blade.name = `${name} · 双面侧向科室牌`;
          for (const y of [-.30, .30]) block(blade, MAT.steel, 0, y, 0, .43, .024, .023);
          return { screen, blade };
        }
      }
      return null;
    },
    roomSide(edge, outward, name) {
      const yaw = edge.yaw + (outward < 0 ? Math.PI : 0);
      const nx = -edge.dz * outward, nz = edge.dx * outward;
      for (const side of [-1, 1]) {
        for (const gap of [.20, .34, .48, .62]) {
          const x = edge.x + edge.dx * side * (edge.length / 2 + gap) + nx * ((edge.depth || .18) / 2 + .045);
          const z = edge.z + edge.dz * side * (edge.length / 2 + gap) + nz * ((edge.depth || .18) / 2 + .045);
          if (!fits(x, z, yaw, .40)) continue;
          reserve(x, z, yaw, .40);
          const plate = sign(group, x, Math.min(2.02, floor.ceiling - .70), z, yaw,
            .40, .88, name, '', { kind: 'vertical', theme: 'clinical', back: { title: name, sub: '' } });
          plate.name = `${name} · 侧边竖牌`;
          for (const y of [-.32, .32]) block(plate, MAT.steel, 0, y, -.034, .44, .025, .09);
          return plate;
        }
      }
      return null;
    },
    warning(edge, doorHeight, outward, title) {
      const light = this.header(edge, Math.min(doorHeight + .51, floor.ceiling - .16), outward,
        1.12, .23, title, '', { theme: title === '放射中' ? 'clinical' : 'emergency', kind: 'warning' });
      if (!light) return null;
      light.name = `${title} · 滚动电子屏`;
      block(light, MAT.plasticDark, 0, 0, -.023, 1.16, .27, .075);
      return light;
    },
    hanging(x, z, yaw, width, title, sub, options) {
      const y = floor.ceiling - .53;
      const height = options.kind === 'room' ? .225 : .405;
      if (options.kind !== 'multiway') {
        const estimate = text => [...(text || '')].reduce((sum, char) =>
          sum + (char.charCodeAt(0) > 255 ? .19 : /[A-Z]/.test(char) ? .105 : .075), 0) + .86;
        width = Math.min(width, Math.max(2.05, estimate(title), estimate(sub)));
      }
      const rod = .54 - height / 2;
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      for (const factor of [1, .87, .73, .61]) {
        const size = width * factor;
        for (const normal of [0, .38, -.38, .76, -.76, 1.12, -1.12]) {
          for (const sideways of [0, .28, -.28, .57, -.57, .91, -.91]) {
            const a = x + cos * sideways + sin * normal;
            const b = z - sin * sideways + cos * normal;
            if (!fits(a, b, yaw, size, true)) continue;
            reserve(a, b, yaw, size);
            const board = sign(group, a, y, b, yaw, size, height, title, sub, options);
            for (const side of [-1, 1]) block(board, MAT.steel, side * size * .37, height / 2 + rod / 2, 0, .018, rod, .018);
            return board;
          }
        }
      }
      return this.wall(x, y, z, yaw, width, height, title, sub, { ...options, back: undefined });
    },
  };
}
