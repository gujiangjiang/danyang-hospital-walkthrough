const SVG_NS = 'http://www.w3.org/2000/svg';

// All project icon geometry lives here as SVG paths. The same definitions are
// mounted as SVG in the interface and painted from Path2D onto scene textures.
const ICONS = Object.freeze({
  male: {
    paths: [
      { d: 'M9.5 8.25a6.25 6.25 0 1 0 0 12.5a6.25 6.25 0 0 0 0-12.5M9.5 10.25a4.25 4.25 0 1 1 0 8.5a4.25 4.25 0 0 1 0-8.5', fillRule: 'evenodd' },
      { d: 'm14.2 8.45 5.1-5.1h-3.2v-2h6.6v6.6h-2v-3.2l-5.1 5.1z' },
    ],
  },
  female: {
    paths: [
      { d: 'M12 1.75a6.25 6.25 0 1 0 0 12.5a6.25 6.25 0 0 0 0-12.5M12 3.75a4.25 4.25 0 1 1 0 8.5a4.25 4.25 0 0 1 0-8.5', fillRule: 'evenodd' },
      { d: 'M11 13.5h2v4h4v2h-4v4h-2v-4H7v-2h4z' },
    ],
  },
  'restroom-man': {
    paths: [
      { d: 'M12 1a2.3 2.3 0 1 0 0 4.6A2.3 2.3 0 0 0 12 1z' },
      { d: 'M8.2 6.5h7.6c1.3 0 2.2 1 2.2 2.3v6.4h-2V9h-.8v14h-2.4v-8h-1.6v8H8.8V9H8v6.2H6V8.8c0-1.3.9-2.3 2.2-2.3z' },
    ],
  },
  'restroom-woman': {
    paths: [
      { d: 'M12 1a2.3 2.3 0 1 0 0 4.6A2.3 2.3 0 0 0 12 1z' },
      { d: 'M9 6.5h6c1 0 1.6.7 2 1.7l2.2 6.1-1.9.7-2.1-5.7h-.6L18 18h-3.6v5h-2v-5h-.8v5h-2v-5H6l3.4-8.7h-.6L6.7 15l-1.9-.7L7 8.2c.4-1 1-1.7 2-1.7z' },
    ],
  },
  accessible: {
    paths: [
      // A large rear wheel sits behind one seated person, with an open upper
      // right arc so the back, seat and forward leg remain clear at sign size.
      { d: 'M6.96 10.72a6 6 0 1 0 8.24 7.03', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2 },
      { d: 'M9.2 1a1.9 1.9 0 1 0 0 3.8a1.9 1.9 0 0 0 0-3.8' },
      { d: 'M9.25 5.45c-1.1 0-1.77.94-1.55 2.2l1.1 6.15c.14.8.68 1.2 1.5 1.2h5.3l3.2 6.9c.23.5.79.69 1.3.43l2.5-1.23-.9-1.7-1.3.6-2.8-6.4c-.25-.58-.76-.9-1.4-.9h-5.1l-.3-2.7h4.5a1 1 0 0 0 0-2h-4.85l-.2-1.4c-.1-.77-.43-1.15-1-1.15z' },
    ],
  },
  'arrow-right': { paths: [{ d: 'M2 10.1h10V6l10 6-10 6v-4.1H2z' }] },
  'arrow-down-right': { paths: [{ d: 'M2 10.1h10V6l10 6-10 6v-4.1H2z', rotate: 45 }] },
  'arrow-down': { paths: [{ d: 'M2 10.1h10V6l10 6-10 6v-4.1H2z', rotate: 90 }] },
  'arrow-down-left': { paths: [{ d: 'M2 10.1h10V6l10 6-10 6v-4.1H2z', rotate: 135 }] },
  'arrow-left': { paths: [{ d: 'M2 10.1h10V6l10 6-10 6v-4.1H2z', rotate: 180 }] },
  'arrow-up-left': { paths: [{ d: 'M2 10.1h10V6l10 6-10 6v-4.1H2z', rotate: 225 }] },
  'arrow-up': { paths: [{ d: 'M2 10.1h10V6l10 6-10 6v-4.1H2z', rotate: 270 }] },
  'arrow-up-right': { paths: [{ d: 'M2 10.1h10V6l10 6-10 6v-4.1H2z', rotate: 315 }] },
  'arrow-turn-up': { paths: [{ d: 'M2 15.6h9V11h4.9l-4.2-5.2L7.5 11h2.2v2.3H2z' }] },
  dot: { paths: [{ d: 'M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16z' }] },
  'volume-off': {
    paths: [{ d: 'M3 9h4l5-4v14l-5-4H3zM16 9l5 6m0-6-5 6', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7 }],
  },
  'volume-on': {
    paths: [{ d: 'M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7 }],
  },
  map: {
    paths: [{ d: 'm3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6 }],
  },
  settings: {
    paths: [
      { d: 'M4 7h6m4 0h6M4 12h11m4 0h1M4 17h2m4 0h10', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6 },
      { d: 'M12 4.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5m5 5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5m-9 5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5', fillRule: 'evenodd', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6 },
    ],
  },
  help: {
    paths: [
      { d: 'M8.8 8.4c.2-2.3 1.7-3.7 3.9-3.7 2.4 0 3.9 1.5 3.9 3.6 0 1.5-.8 2.5-2.3 3.5-1.6 1.1-2.2 1.8-2.2 3.6', fill: 'none', stroke: 'currentColor', strokeWidth: 2 },
      { d: 'M12.1 18.4a1.25 1.25 0 1 0 0 2.5a1.25 1.25 0 0 0 0-2.5' },
    ],
  },
  close: { paths: [{ d: 'm5 3.6 7 7 7-7 1.4 1.4-7 7 7 7-1.4 1.4-7-7-7 7L3.6 19l7-7-7-7z' }] },
  lock: {
    paths: [{ d: 'M7 10V7a5 5 0 0 1 10 0v3m-11 0h12v11H6zM12 14v3', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8 }],
  },
  hospital: {
    viewBox: '0 0 40 40',
    paths: [
      { d: 'M10 0h20a10 10 0 0 1 10 10v20a10 10 0 0 1-10 10H10A10 10 0 0 1 0 30V10A10 10 0 0 1 10 0z', fill: '#265f50' },
      { d: 'M17.5 8h5v9.5H32v5h-9.5V32h-5v-9.5H8v-5h9.5z', fill: '#e3f0e7' },
    ],
  },
});

function iconSvgMarkup(name) {
  const definition = ICONS[name];
  if (!definition) throw new RangeError(`Unknown vector icon: ${name}`);
  const viewBox = definition.viewBox || '0 0 24 24';
  const paths = definition.paths.map(shape => {
    const attrs = [
      `d="${shape.d}"`,
      `fill="${shape.fill ?? (shape.stroke ? 'none' : 'currentColor')}"`,
      shape.fillRule && `fill-rule="${shape.fillRule}"`,
      shape.stroke && `stroke="${shape.stroke}"`,
      shape.strokeWidth && `stroke-width="${shape.strokeWidth}"`,
      shape.rotate !== undefined && `transform="rotate(${shape.rotate} 12 12)"`,
    ].filter(Boolean).join(' ');
    return `<path ${attrs}/>`;
  }).join('');
  return `<svg xmlns="${SVG_NS}" viewBox="${viewBox}" fill="none">${paths}</svg>`;
}

export function createIcon(name, { className = '', label = '', decorative = !label } = {}) {
  const definition = ICONS[name];
  if (!definition) throw new RangeError(`Unknown vector icon: ${name}`);
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', definition.viewBox || '0 0 24 24');
  svg.setAttribute('width', definition.viewBox?.startsWith('0 0 40') ? '40' : '24');
  svg.setAttribute('height', definition.viewBox?.startsWith('0 0 40') ? '40' : '24');
  svg.setAttribute('data-vector-icon', name);
  svg.classList.add('vectorIcon');
  if (className) svg.classList.add(...className.split(/\s+/).filter(Boolean));
  if (decorative) svg.setAttribute('aria-hidden', 'true');
  else {
    svg.setAttribute('role', 'img');
    if (label) svg.setAttribute('aria-label', label);
  }
  for (const shape of definition.paths) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', shape.d);
    path.setAttribute('fill', shape.fill ?? (shape.stroke ? 'none' : 'currentColor'));
    if (shape.fillRule) path.setAttribute('fill-rule', shape.fillRule);
    if (shape.stroke) path.setAttribute('stroke', shape.stroke);
    if (shape.strokeWidth) path.setAttribute('stroke-width', String(shape.strokeWidth));
    if (shape.rotate !== undefined) path.setAttribute('transform', `rotate(${shape.rotate} 12 12)`);
    svg.append(path);
  }
  return svg;
}

export function initializeIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach(slot => {
    slot.replaceWith(createIcon(slot.dataset.icon, { className: slot.className }));
  });
  const favicon = root.querySelector('link[rel="icon"]');
  if (favicon) favicon.href = `data:image/svg+xml,${encodeURIComponent(iconSvgMarkup('hospital'))}`;
}

export function setIcon(container, name) {
  container.replaceChildren(createIcon(name));
}

export function drawIcon(ctx, name, x, y, size, color = '#ffffff') {
  const definition = ICONS[name];
  if (!definition) throw new RangeError(`Unknown vector icon: ${name}`);
  const viewBox = definition.viewBox || '0 0 24 24';
  if (viewBox !== '0 0 24 24') throw new RangeError(`Canvas icon needs a 24x24 viewBox: ${name}`);
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(size / 24, size / 24);
  for (const shape of definition.paths) {
    const path = new Path2D(shape.d);
    ctx.save();
    if (shape.rotate !== undefined) {
      ctx.translate(12, 12);
      ctx.rotate(shape.rotate * Math.PI / 180);
      ctx.translate(-12, -12);
    }
    if (shape.stroke) {
      ctx.strokeStyle = color;
      ctx.lineWidth = shape.strokeWidth || 1.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke(path);
    } else {
      ctx.fillStyle = color;
      ctx.fill(path, shape.fillRule || 'nonzero');
    }
    ctx.restore();
  }
  ctx.restore();
}

export const ICON_NAMES = Object.freeze(Object.keys(ICONS));
