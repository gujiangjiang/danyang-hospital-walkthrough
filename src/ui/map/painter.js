import { MAP_VIEW } from '../../data/floor-levels.js';
import { outdoorSurfaces } from '../../scene/spatial/outdoor-surfaces.js';

function placeMapPoints(anchors, width, height) {
  const radius = 12, spacing = 2 * radius;
  const slots = [], points = [];
  for (let y = radius; y <= height - radius; y += spacing) {
    for (let x = radius; x <= width - radius; x += spacing) slots.push([x, y]);
  }
  const available = ([x, y]) => points.every(p => Math.hypot(p.x - x, p.y - y) >= spacing);
  for (const [anchorX, anchorY] of anchors) {
    const anchor = [Math.max(radius, Math.min(width - radius, anchorX)), Math.max(radius, Math.min(height - radius, anchorY))];
    let position = anchor;
    if (!available(anchor)) {
      let best = Infinity;
      for (const slot of slots) {
        const distance = Math.hypot(slot[0] - anchorX, slot[1] - anchorY);
        if (distance >= best || !available(slot)) continue;
        best = distance;
        position = slot;
      }
    }
    points.push({ x: position[0], y: position[1], anchorX, anchorY });
  }
  return points;
}

export function mapPainter(canvas, detailed = false) {
  let cached;
  const buffer = document.createElement('canvas');
  const draw = (floor, position, yaw, source = false) => {
    const cssWidth = canvas.clientWidth, cssHeight = canvas.clientHeight;
    const w = Math.round(cssWidth * Math.min(devicePixelRatio, 2));
    const h = Math.round(cssHeight * Math.min(devicePixelRatio, 2));
    if (!w || !h) return;
    const key = `${floor.id}/${w}/${h}/${source}`;
    const [x0, z0, width, baseHeight] = MAP_VIEW;
    const height = detailed ? Math.max(baseHeight, ...floor.views.map(view => view.z - z0 + 2.1)) : baseHeight;
    const pad = detailed ? 12 : 6;
    const scale = Math.min((w - 2 * pad) / width, (h - 2 * pad) / height);
    const x = a => (a - x0 - width / 2) * scale + w / 2;
    const z = b => (b - z0 - height / 2) * scale + h / 2 - (detailed ? 4 : 0);
    if (key !== cached) {
      cached = key;
      canvas.width = buffer.width = w;
      canvas.height = buffer.height = h;
      const g = buffer.getContext('2d');
      const path = (ring, close = true) => {
        ring.forEach(([a, b], i) => i ? g.lineTo(x(a), z(b)) : g.moveTo(x(a), z(b)));
        if (close) g.closePath();
      };
      const polygon = (poly, color, stroke) => {
        g.beginPath();
        poly.forEach(ring => path(ring));
        g.fillStyle = color;
        g.fill('evenodd');
        if (stroke) { g.strokeStyle = stroke; g.stroke(); }
      };
      const edges = (items, color, weight) => {
        g.beginPath();
        items.forEach(edge => path(edge, false));
        g.strokeStyle = color;
        g.lineWidth = weight;
        g.stroke();
      };
      g.fillStyle = detailed ? '#f3f5eb' : '#253e35';
      g.fillRect(0, 0, w, h);
      const grid = [];
      for (let xi = 0; xi <= 65; xi += 5) grid.push([[xi, -1.5], [xi, 45.6]]);
      for (let zi = 0; zi <= 45; zi += 5) grid.push([[-2, zi], [66.2, zi]]);
      edges(grid, detailed ? '#e2e9dd' : '#455e51', .7);
      g.lineWidth = .8;
      outdoorSurfaces(floor).forEach(({ polygon: p }) => polygon(p,
        detailed ? '#d4d4c2' : '#677c65', detailed ? '#9d9e8c' : '#9bac84'));
      floor.slab.forEach(p => polygon(p, detailed ? '#e4ebdd' : '#48695b', detailed ? '#a6bca8' : '#7caa92'));
      (floor.exteriorCanopies ?? []).forEach(canopy => polygon(canopy.deck,
        detailed ? '#dce4d4' : '#5b775e', detailed ? '#9caf98' : '#91ad83'));
      if (source) {
        edges((floor.exteriorAccess ?? []).flatMap(access => access.reference), '#a4714c8a', .85);
        edges((floor.exteriorCanopies ?? []).flatMap(canopy => canopy.reference), '#a4714c8a', .85);
        edges(floor.reference.walls, '#687a6a80', .8);
        edges(floor.reference.glass, '#3b8a997f', .9);
        edges(floor.reference.doors, '#a4714c8a', .85);
      }
      floor.walls.forEach(p => polygon(p, source ? '#4b81598c' : detailed ? '#516a5c' : '#c5d3b9'));
      floor.columns.forEach((p, i) => {
        if (source || !floor.canopyColumnIndices?.includes(i)) polygon(p, detailed ? '#3a5e51' : '#dde4d1');
      });
      (floor.exteriorCanopies ?? []).flatMap(canopy => canopy.columns)
        .forEach(p => polygon(p, detailed ? '#3a5e51' : '#dde4d1'));
      (floor.partitions || []).forEach(p => polygon(p, detailed ? '#6c8375' : '#bac9b2'));
      (floor.glassPartitions || []).forEach(p => polygon(p, detailed ? '#459e8b' : '#9fe8d4'));
      edges(floor.windows.map(p => [p.a, p.b]),
      detailed ? '#359585' : '#97daca', detailed ? 1.7 : 1.1);
      edges(floor.doors.map(p => [p.a, p.b]), detailed ? '#ad7f5e' : '#c2b191', detailed ? 1.3 : .75);
      for (const shaft of floor.districts.filter(r => r.kind === 'shaft' && r.poly)) {
        polygon(shaft.poly, detailed ? '#b4b9ae' : '#758679');
        if (detailed) {
          g.save();
          g.fillStyle = '#344d43'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.font = `${Math.max(8, Math.min(11, scale * .8))}px sans-serif`;
          g.fillText(shaft.sourceLabel === '设井' ? '设井' : shaft.name, x(shaft.x), z(shaft.z));
          g.restore();
        }
      }
      edges((floor.passages || []).map(p => [p.a, p.b]), detailed ? '#b7a389' : '#b5bb9c', 1);
      for (const lift of floor.lifts) {
        const [a, b, c, d] = lift.bounds;
        polygon([[[a, b], [c, b], [c, d], [a, d]]], detailed ? '#796889' : '#c4acc8');
      }
      if (floor.structure) {
        g.fillStyle = '#344d43';
        g.font = '11px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        for (const stair of floor.stairs) {
          const [a, b, c, d] = stair.bounds;
          g.strokeStyle = '#667d73';
          g.strokeRect(x(a), z(b), (c - a) * scale, (d - b) * scale);
          if (detailed) g.fillText(stair.id, x((a + c) / 2), z((b + d) / 2));
        }
        if (detailed) for (const [index, room] of floor.districts.entries())
          g.fillText(String(index + 1), x(room.x), z(room.z));
      }
      if (detailed) {
        const fontSize = Math.max(11, Math.min(17, w * .022));
        g.textBaseline = 'middle';
        g.textAlign = 'left';
        g.font = `${fontSize * .85}px ui-monospace, monospace`;
        g.fillStyle = '#416455';
        g.fillText('10 m', x(.3), z(46.35));
        edges([[[.3, 45.2], [10.3, 45.2]], [[.3, 44.9], [.3, 45.5]], [[10.3, 44.9], [10.3, 45.5]]], '#416455', 1.25);
      }
    }
    const screen = canvas.getContext('2d');
    screen.drawImage(buffer, 0, 0);
    if (position) {
      screen.save();
      screen.translate(x(position.x), z(position.z));
      screen.rotate(-yaw);
      const size = detailed ? 8.5 : 5.7;
      screen.beginPath();
      screen.moveTo(0, -size * 1.42);
      screen.lineTo(size * .8, size * .83);
      screen.lineTo(0, size * .47);
      screen.lineTo(-size * .8, size * .83);
      screen.closePath();
      screen.fillStyle = detailed ? '#216c4b' : '#d6fa98';
      screen.strokeStyle = detailed ? '#f3f6ee' : '#1b372a';
      screen.lineWidth = 1.6;
      screen.stroke();
      screen.fill();
      screen.restore();
    }
    if (detailed) {
      const scaleX = w / cssWidth, scaleY = h / cssHeight;
      const anchors = floor.views.map(p => [x(p.x) / scaleX, z(p.z) / scaleY]);
      const points = placeMapPoints(anchors, cssWidth, cssHeight);
      screen.save();
      screen.scale(scaleX, scaleY);
      screen.strokeStyle = '#a65e43';
      screen.lineWidth = .8;
      for (const point of points) {
        if (Math.hypot(point.x - point.anchorX, point.y - point.anchorY) <= 12) continue;
        screen.beginPath();
        screen.moveTo(point.anchorX, point.anchorY);
        screen.lineTo(point.x, point.y);
        screen.stroke();
      }
      screen.restore();
      return points;
    }
  };
  return draw;
}
