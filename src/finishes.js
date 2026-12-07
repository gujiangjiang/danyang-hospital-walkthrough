import * as THREE from 'three';
import { MAT, canvasTex } from './materials.js';
import { block } from './geometry.js';
import { drawIcon } from './icons.js';
import { WeakCache } from './resources.js';

const paint = (color, roughness = .68) => new THREE.MeshStandardMaterial({ color, roughness });
const font = '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
export const finish = {};

export function finishMaterials() {
  finish.greige = paint(0xd8d2c5);
  finish.quartz = paint(0xf5efe7, .37);
  finish.clay = paint(0x9c4638, .43);
  finish.teal = paint(0x30796f, .38);
  finish.ocean = paint(0x466b83, .44);
  finish.skirting = paint(0x7a827d, .55);
  finish.cladding = paint(0xe4dfd2);
  finish.colonnadeCap = paint(0x9c9f98, .74);
  const marble = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#b6b9b3'; g.fillRect(0, 0, w, h);
    for (let i = -2; i < 7; i++) {
      g.beginPath();
      for (let y = 0; y <= h; y += 4) {
        const x = i * 137 + y * .48 + Math.sin(y / 83 + i * 1.7) * 22
          + Math.sin(y / 27 + i) * 4;
        if (y === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.strokeStyle = 'rgba(139,135,123,.10)'; g.lineWidth = 7; g.stroke();
      g.strokeStyle = 'rgba(139,135,123,.16)'; g.lineWidth = 1.2; g.stroke();
    }
    g.strokeStyle = '#92988f'; g.lineWidth = 2.2;
    g.strokeRect(0, 0, w, h);
  }, { repeat: [1 / 1.2, 1 / .6] });
  finish.facadeStone = new THREE.MeshStandardMaterial({ color: 0xc0c3bc, map: marble, roughness: .64, metalness: 0 });
  finish.facadeStone.name = '外立面大理石';
  finish.panel = paint(0xe0e8de, .54);
  finish.greenVinyl = MAT.epoxy.clone();
  finish.greenVinyl.color.set(0x9ebdaf);
  finish.warmVinyl = MAT.epoxy.clone();
  finish.warmVinyl.color.set(0xdcd2bd);
  finish.blueVinyl = MAT.epoxy.clone();
  finish.blueVinyl.color.set(0xafc6d5);
  finish.frame = new THREE.MeshStandardMaterial({ color: 0x657978, metalness: .58, roughness: .37 });
  finish.brass = new THREE.MeshStandardMaterial({ color: 0x987943, metalness: .62, roughness: .34 });
  finish.columnGuard = new THREE.MeshStandardMaterial({ color: 0xaeb8b8, metalness: .78, roughness: .29 });
  finish.profileFrame = new THREE.MeshStandardMaterial({ color: 0x536b60, metalness: .18, roughness: .48 });
  finish.doorFrame = new THREE.MeshStandardMaterial({ color: 0xa0aba1, metalness: .34, roughness: .53 });
  finish.doorLeaf = paint(0xd8dfd5, .56);
  finish.fireDoorLeaf = paint(0xd9d3c8, .59);
  finish.doorGuard = paint(0xb7c2b7, .57);
  finish.clinicDoor = paint(0xd8ccba, .56);
  finish.surgicalDoor = paint(0x629c94, .40);
  finish.imagingDoor = paint(0x728eab, .43);
  finish.resusDoor = paint(0xcedbd5, .48);
  finish.fixture = paint(0xe5e5df, .52);
  finish.exit = new THREE.MeshBasicMaterial({ color: 0x42c78d });
  finish.glazingSeal = paint(0x465a55, .68);
  finish.glass = new THREE.MeshPhysicalMaterial({ color: 0xb5dcd2, transparent: true, opacity: .12,
    roughness: .08, metalness: 0, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: 1.15, depthWrite: false,
    side: THREE.DoubleSide, forceSinglePass: true });
  // Keep privacy door panes separate too, so their two faces sort correctly
  // while opening and retain the same finish as the fixed side/transom glass.
  finish.privacyGlass = new THREE.MeshPhysicalMaterial({ color: 0xe6eff0, metalness: 0, roughness: .35,
    transparent: true, opacity: .55, envMapIntensity: 1.2, side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true });
  finish.manifest = new THREE.MeshBasicMaterial({ color: 0xc0e0d7, transparent: true, opacity: .49, depthWrite: false });

  const shadow = canvasTex(64, 64, (g, w, h) => {
    const fade = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    fade.addColorStop(0, 'rgba(59,53,43,.42)');
    fade.addColorStop(.55, 'rgba(59,53,43,.22)');
    fade.addColorStop(1, 'rgba(59,53,43,0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, w, h);
  });
  finish.shadow = new THREE.MeshBasicMaterial({ map: shadow, depthWrite: false, transparent: true });
  finish.shadow.mergeOK = true;
  finish.shadow.userData.order = 1;
}

const signMaterials = new WeakCache();
const scrollingSigns = new Set();
const colors = { wayfinding: '#2d6848', emergency: '#8d382c', inpatient: '#186860', clinical: '#215770', staff: '#4e5c62', exit: '#126945', light: '#e7e4d8', brass: '#94733d' };

export function signFace(title, sub, options = {}) {
  const { theme = 'clinical', arrow = '', code = '', kind = 'standard', aspect,
    items = [], body = '', centres = [], footer = '', icons = [] } = options;
  const h = ['vertical', 'profile', 'plaque', 'guide'].includes(kind) ? 768 : kind === 'routes' ? 384 : kind === 'directory' ? 560
    : ['multiway', 'station'].includes(kind) ? 256 : kind === 'room' ? 176 : kind === 'tall' ? 470 : 172;
  const maxWidth = kind === 'multiway' ? 3072 : 1536;
  const w = kind === 'warning' ? 576 : aspect
    ? Math.max(176, Math.min(maxWidth, Math.round(aspect * h / 16) * 16)) : kind === 'room' ? 512 : 1024;
  // A warning texture holds one repeat of the marquee. Match texel scale on
  // both screen axes by varying how many repeats fit the actual face width.
  const repeatX = kind === 'warning' && aspect ? aspect * h / w : 1;
  const key = JSON.stringify([title, sub, theme, arrow, code, kind, w, repeatX, items, body, centres, footer, icons]);
  if (signMaterials.has(key)) return signMaterials.get(key);
  const textured = canvasTex(w, h, ctx => {
    const background = colors[theme];
    const darkInk = theme === 'light';
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);
    if (kind === 'station') {
      ctx.fillStyle = '#f7f4eb';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#36786c';
      ctx.fillRect(0, h - 12, w, 12);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#174b42';
      ctx.font = `700 ${h * .44}px ${font}`;
      ctx.fillText(title, w / 2, h * .40);
      ctx.font = `650 ${h * .14}px ${font}`;
      ctx.fillText(sub, w / 2, h * .76);
      return;
    }
    if (kind === 'directory') {
      ctx.strokeStyle = '#e9d39b';
      ctx.lineWidth = 12;
      ctx.strokeRect(18, 18, w - 36, h - 36);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f5e8c4';
      ctx.font = `600 ${Math.min(39, h * .075)}px ${font}`;
      ctx.fillText(title || '丹阳市人民医院', w / 2, 82);
      ctx.strokeStyle = 'rgba(245,232,196,.62)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w * .12, 135);
      ctx.lineTo(w * .88, 135);
      ctx.stroke();
      ctx.fillStyle = '#fff8e5';
      ctx.font = `700 ${Math.min(49, h * .105)}px ${font}`;
      items.forEach((item, i) => ctx.fillText(item, w / 2, 213 + i * 105, w * .86));
      return;
    }
    if (kind === 'plaque') {
      const gold = ctx.createLinearGradient(0, 0, w, h);
      [[0, '#a47a32'], [.19, '#d5b76e'], [.44, '#e7d49c'], [.65, '#c2a158'], [1, '#ad873d']].forEach(([at, color]) => gold.addColorStop(at, color));
      ctx.fillStyle = gold;
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) {
        ctx.strokeStyle = `rgba(91,65,24,${.016 + .024 * (Math.sin(y * 1.83) + 1) / 2})`;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
      ctx.strokeStyle = '#9c7c3f';
      ctx.lineWidth = 4;
      ctx.strokeRect(12, 12, w - 24, h - 24);
      ctx.strokeStyle = '#f2e0a8'; ctx.lineWidth = 2;
      ctx.strokeRect(18, 18, w - 36, h - 36);
      ctx.fillStyle = '#201b13';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lines = title.split('\n');
      ctx.font = `700 ${Math.min(108, w * .135)}px "Songti SC", "STSong", "SimSun", serif`;
      lines.forEach((line, i) => ctx.fillText(line, w / 2, h * .43 + (i - (lines.length - 1) / 2) * 140, w * .88));
      if (sub) {
        ctx.font = `600 ${Math.min(40, w * .048)}px "Songti SC", "SimSun", serif`;
        ctx.fillText(sub, w / 2, h * .81, w * .86);
      }
      return;
    }
    if (kind === 'guide') {
      ctx.fillStyle = '#f4f1e5'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#286557'; ctx.fillRect(0, 0, w, 148);
      ctx.fillStyle = '#e4c480'; ctx.fillRect(0, 148, w, 7);
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fffaf0'; ctx.font = `700 60px ${font}`;
      ctx.fillText(title, 40, 62, w - 80);
      ctx.fillStyle = '#dceadd'; ctx.font = `500 28px ${font}`;
      ctx.fillText(sub, 42, 116, w - 84);
      items.forEach((label, i) => {
        const y = 232 + i * 124;
        ctx.fillStyle = '#dfe9db'; ctx.fillRect(34, y - 40, w - 68, 86);
        ctx.fillStyle = '#2e6b58'; ctx.beginPath(); ctx.arc(86, y + 3, 25, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = '700 31px sans-serif'; ctx.fillText(String(i + 1), 86, y + 4);
        ctx.fillStyle = '#2c4b40'; ctx.textAlign = 'left'; ctx.font = `650 42px ${font}`;
        ctx.fillText(label, 137, y + 4, w - 175);
        if (i < items.length - 1) {
          drawIcon(ctx, 'arrow-down', 86, y + 78, 32, '#aa8b4c');
        }
      });
      ctx.fillStyle = '#586c5e'; ctx.font = `500 24px ${font}`;
      ctx.fillText('丹阳市人民医院 · 急诊部', 42, h - 31, w - 84);
      return;
    }
    if (kind === 'routes') {
      ctx.fillStyle = '#b98d4a'; ctx.fillRect(0, 0, w, 9);
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      const padding = w * .045, top = 18, rowHeight = (h - top - 12) / items.length;
      const arrowSize = rowHeight * .60, start = padding + arrowSize * 1.45;
      const textWidth = w - start - padding;
      let size = rowHeight * .64;
      ctx.font = `650 ${size}px ${font}`;
      const widest = Math.max(1, ...items.map(item => ctx.measureText(item.label).width));
      size *= Math.min(1, textWidth / widest);
      ctx.font = `650 ${size}px ${font}`;
      items.forEach((item, i) => {
        const y = top + rowHeight * (i + .5);
        drawIcon(ctx, item.arrow, padding + arrowSize / 2, y, arrowSize, '#fff9ef');
        ctx.fillStyle = '#fff9ef';
        ctx.fillText(item.label, start, y);
        if (i < items.length - 1) {
          ctx.fillStyle = 'rgba(255,244,220,.30)';
          ctx.fillRect(padding, top + rowHeight * (i + 1), w - padding * 2, 1);
        }
      });
      return;
    }
    if (kind === 'multiway') {
      ctx.fillStyle = background; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#b98d4a'; ctx.fillRect(0, 0, w, 9);
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      const labels = items.map(item => item.label.replace(/\s*\n\s*/g, '/'));
      const padding = w * .035, gap = w * .029;
      let size = h * .52;
      ctx.font = `650 ${size}px ${font}`;
      const labelWidth = (label, i) => ctx.measureText(label).width + (items[i].arrow ? size * 1.05 : 0);
      const measured = labels.reduce((total, label, i) => total + labelWidth(label, i), 0);
      size *= Math.min(1, (w - padding * 2 - gap * Math.max(0, labels.length - 1)) / Math.max(1, measured));
      ctx.font = `650 ${size}px ${font}`;
      const total = labels.reduce((sum, label, i) => sum + labelWidth(label, i), 0)
        + gap * Math.max(0, labels.length - 1);
      let left = (w - total) / 2;
      labels.forEach((label, i) => {
        const item = items[i], arrowSize = size * .88, arrowGap = size * .17;
        const textWidth = ctx.measureText(label).width;
        const before = item.arrow && item.arrowFirst ? arrowSize + arrowGap : 0;
        ctx.fillStyle = '#fff9ef';
        ctx.fillText(label, left + before, h * .53);
        if (item.arrow) {
          const arrowLeft = item.arrowFirst ? left : left + textWidth + arrowGap;
          drawIcon(ctx, item.arrow, arrowLeft + arrowSize / 2, h * .53, arrowSize, '#fff9ef');
        }
        left += labelWidth(label, i);
        if (i < labels.length - 1) {
          ctx.fillStyle = 'rgba(255,244,220,.38)';
          ctx.fillRect(left + gap / 2 - 1, h * .26, 2, h * .48);
          left += gap;
        }
      });
      return;
    }
    if (kind === 'warning') {
      const green = ctx.createLinearGradient(0, 0, 0, h);
      green.addColorStop(0, '#174432');
      green.addColorStop(.52, '#216345');
      green.addColorStop(1, '#143729');
      ctx.fillStyle = green;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(213,255,228,.17)';
      ctx.fillRect(0, 2, w, 2);

      const fontSize = h * .68, markerSpace = h * .30;
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.font = `650 ${fontSize}px ${font}`;
      const available = w - markerSpace - h * .72;
      const fit = Math.min(1, available / Math.max(1, ctx.measureText(title).width));
      ctx.font = `650 ${fontSize * fit}px ${font}`;
      const text = ctx.measureText(title);
      const left = (w - markerSpace - text.width) / 2;
      const baseline = (h + text.actualBoundingBoxAscent - text.actualBoundingBoxDescent) / 2;

      ctx.fillStyle = theme === 'clinical' ? '#ffd36e' : '#ff8e80';
      ctx.beginPath(); ctx.arc(left + h * .055, h / 2, h * .043, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f0ffec';
      ctx.fillText(title, left + markerSpace, baseline);
      return;
    }
    if (kind === 'radiation') {
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
      ctx.beginPath(); ctx.moveTo(w / 2, 13); ctx.lineTo(w - 17, h * .78); ctx.lineTo(17, h * .78); ctx.closePath();
      ctx.fillStyle = '#ffd92f'; ctx.fill(); ctx.strokeStyle = '#111'; ctx.lineWidth = 12; ctx.stroke();
      const cx = w / 2, cy = h * .48;
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + i * Math.PI * 2 / 3;
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 21, cy + Math.sin(a) * 21);
        ctx.arc(cx, cy, 62, a - .37, a + .37); ctx.closePath(); ctx.fill();
      }
      ctx.beginPath(); ctx.arc(cx, cy, 68, 0, Math.PI * 2); ctx.lineWidth = 9; ctx.strokeStyle = '#111'; ctx.stroke();
      return;
    }
    if (kind === 'profile') {
      ctx.fillStyle = '#f2f3e9';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#276255';
      ctx.fillRect(0, 0, w, 130);
      ctx.fillStyle = '#d6b66e';
      ctx.fillRect(0, 130, w, 8);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fffaf0';
      ctx.font = `700 ${Math.min(52, h * .074)}px ${font}`;
      ctx.fillText(title, 48, 57, w - 96);
      ctx.fillStyle = '#d6ebd9';
      ctx.font = `500 ${Math.min(29, h * .041)}px ${font}`;
      ctx.fillText(sub, 50, 103, w - 100);
      ctx.fillStyle = '#294b40';
      ctx.font = `500 ${Math.min(25, h * .035)}px ${font}`;
      ctx.fillText(body, 50, 197, w - 100);
      const gap = 12;
      const chipWidth = (w - 100 - gap * (centres.length - 1)) / Math.max(centres.length, 1);
      centres.forEach((label, i) => {
        const left = 50 + i * (chipWidth + gap);
        ctx.fillStyle = i < 3 ? '#e3eee4' : '#f1e8d5';
        ctx.fillRect(left, 254, chipWidth, 178);
        ctx.fillStyle = i < 3 ? '#347262' : '#9c7540';
        ctx.fillRect(left, 254, chipWidth, 7);
        ctx.fillStyle = '#24483d';
        ctx.font = `700 ${Math.min(23, chipWidth * .105)}px ${font}`;
        ctx.textAlign = 'center';
        label.split('\n').forEach((line, row) => ctx.fillText(line, left + chipWidth / 2, 326 + row * 38, chipWidth - 14));
      });
      ctx.textAlign = 'left';
      ctx.fillStyle = '#536b60';
      ctx.font = `500 ${Math.min(23, h * .032)}px ${font}`;
      ctx.fillText(footer, 50, 483, w - 100);
      ctx.fillStyle = '#a34a3c';
      ctx.fillRect(50, 527, 78, 8);
      ctx.fillStyle = '#e2eae0';
      ctx.fillRect(50, 565, w - 100, 132);
      ctx.fillStyle = '#347262';
      ctx.font = `700 ${Math.min(26, h * .036)}px ${font}`;
      ctx.fillText('急危重症特色救治', 72, 607);
      ctx.fillStyle = '#49675c';
      ctx.font = `500 ${Math.min(23, h * .032)}px ${font}`;
      ctx.fillText('心肺脑复苏 · 急性中毒 · 严重创伤 · 急危重症救治', 72, 654, w - 144);
      return;
    }
    if (kind === 'vertical') {
      ctx.fillStyle = '#f5fbf7';
      ctx.fillRect(0, 0, w, 12);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const chars = [...title.replace(/\s/g, '')];
      const step = Math.min(256, (h - 80) / chars.length);
      ctx.font = `700 ${Math.min(w * .69, step * .82)}px ${font}`;
      chars.forEach((char, i) => ctx.fillText(char, w / 2, h / 2 + (i - (chars.length - 1) / 2) * step));
      return;
    }
    ctx.fillStyle = darkInk ? '#38776c' : '#f9fcf7';
    ctx.fillRect(0, 0, 9, h);
    if (code) {
      ctx.fillStyle = darkInk ? '#38776c' : 'rgba(255,255,255,.16)';
      ctx.fillRect(26, 25, 102, h - 50);
      ctx.fillStyle = '#fff';
      ctx.font = '700 46px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(code, 77, h / 2);
      ctx.textAlign = 'left';
    }
    const start = code ? 151 : 40;
    ctx.fillStyle = darkInk ? '#183f39' : '#fff';
    ctx.textBaseline = 'middle';
    const titleSize = kind === 'tall' ? 100 : kind === 'room' ? 55 : 62;
    const iconSize = icons.length ? Math.min(kind === 'room' ? 68 : 56, h * .42, (w - start - 56) / icons.length) : 0;
    const iconGap = iconSize * .12;
    const titleStart = start + (icons.length ? icons.length * (iconSize + iconGap) + 8 : 0);
    const titleWidth = w - titleStart - (arrow ? 125 : 28);
    let fittedTitleSize = titleSize;
    ctx.font = `700 ${fittedTitleSize}px ${font}`;
    while (ctx.measureText(title).width > titleWidth && fittedTitleSize > 18) {
      fittedTitleSize -= 2;
      ctx.font = `700 ${fittedTitleSize}px ${font}`;
    }
    const titleY = sub ? h * .39 : h * .51;
    ctx.fillText(title, titleStart, titleY, titleWidth);
    icons.forEach((name, index) => drawIcon(ctx, name,
      start + iconSize / 2 + index * (iconSize + iconGap), titleY, iconSize, darkInk ? '#183f39' : '#fff'));
    if (sub) {
      ctx.fillStyle = darkInk ? '#47645b' : '#e3eee8';
      ctx.font = `500 ${kind === 'tall' ? 41 : kind === 'room' ? 26 : 31}px ${font}`;
      ctx.fillText(sub, start, h * .74, w - start - (arrow ? 125 : 28));
    }
    if (arrow) {
      ctx.fillStyle = '#f7fdf9';
      drawIcon(ctx, arrow, w - 67, h * .48, 90, '#f7fdf9');
    }
  }, { repeat: [repeatX, 1] });
  const face = new THREE.MeshBasicMaterial({ map: textured, toneMapped: false });
  signMaterials.set(key, face);
  face.addEventListener('dispose', () => scrollingSigns.delete(face));
  return face;
}

export function updateSignAnimations(dt) {
  for (const material of scrollingSigns) {
    const scroll = material.userData.warningScroll;
    if (scroll) {
      scroll.elapsed += dt;
      material.map.offset.x = scroll.centre + Math.sin(scroll.elapsed * .7) * .035;
    } else material.map.offset.x = (material.map.offset.x + dt * .16) % 1;
  }
}

export function sign(group, x, y, z, yaw, width, height, title, sub, options = {}) {
  const frame = new THREE.Group();
  frame.name = title;
  frame.position.set(x, y, z);
  frame.rotation.y = yaw;
  frame.userData.sign = { width, height, kind: options.kind || 'standard', title, icons: options.icons || [] };
  const print = { ...options, aspect: (width - .016) / (height - .016) };
  const base = options.theme === 'light' ? MAT.corian : options.theme === 'brass' ? finish.brass
    : options.kind === 'profile' ? finish.profileFrame : MAT.wallDark;
  block(frame, base, 0, 0, 0, width, height, .039);
  const warningItems = options.kind === 'warning' && options.items?.length ? options.items : null;
  const cells = warningItems || [{ label: title, sub }];
  const gap = cells.length > 1 ? .004 : 0;
  const cellWidth = (width - .016 - gap * (cells.length - 1)) / cells.length;
  const geo = new THREE.PlaneGeometry(cellWidth, height - .016);
  for (const [index, item] of cells.entries()) {
    const cellPrint = warningItems ? { ...print, theme: item.theme, items: [], aspect: cellWidth / (height - .016) } : print;
    const face = new THREE.Mesh(geo, signFace(item.label, item.sub || '', cellPrint));
    if (options.kind === 'warning') {
      scrollingSigns.add(face.material);
      face.userData.warningSegment = item.label;
      if (warningItems && !face.material.userData.warningScroll) {
        const centre = (1 - face.material.map.repeat.x) / 2;
        face.material.userData.warningScroll = { centre, elapsed: 0 };
        face.material.map.offset.x = centre;
      }
    }
    face.position.set((index - (cells.length - 1) / 2) * (cellWidth + gap), 0, .021);
    frame.add(face);
  }
  if (options.back) {
    const rearGeo = cells.length === 1 ? geo : new THREE.PlaneGeometry(width - .016, height - .016);
    const rear = new THREE.Mesh(rearGeo, signFace(options.back.title, options.back.sub, { ...print, ...options.back }));
    if (options.kind === 'warning') scrollingSigns.add(rear.material);
    rear.position.z = -.021;
    rear.rotation.y = Math.PI;
    frame.add(rear);
  }
  group.add(frame);
  return frame;
}
