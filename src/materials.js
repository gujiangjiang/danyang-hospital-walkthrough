import * as THREE from 'three';
import { drawIcon } from './icons.js';
import { WeakCache } from './resources.js';

/* ------------------------------------------------------------------ */
/* canvas texture helpers                                              */
/* ------------------------------------------------------------------ */

export function canvasTex(w, h, draw, { repeat = [1, 1], srgb = true, aniso = 8 } = {}) {
  const c = document.createElement('canvas');
  // Keep the drawing coordinate system unchanged, including animated displays.
  // Touch screens need fewer texels on small in-world signs, not missing signs.
  const scale = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? .5 : 1;
  c.width = Math.max(1, Math.round(w * scale));
  c.height = Math.max(1, Math.round(h * scale));
  const g = c.getContext('2d');
  g.scale(c.width / w, c.height / h);
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  const width = c.width, height = c.height;
  t.userData.releaseCanvas = () => { c.width = c.height = 1; };
  t.userData.restoreCanvas = () => {
    if (c.width === width && c.height === height) return;
    c.width = width; c.height = height;
    g.scale(width / w, height / h); draw(g, w, h); t.needsUpdate = true;
  };
  return t;
}

function noise(g, w, h, amount, alpha) {
  const img = g.getImageData(0, 0, g.canvas.width, g.canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * amount;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
    if (Math.random() < alpha) d[i] *= 0.97;
  }
  g.putImageData(img, 0, 0);
}

/* ------------------------------------------------------------------ */
/* textures                                                            */
/* ------------------------------------------------------------------ */

const T = {};

function makeTextures() {
  // polished terrazzo / vinyl sheet used through the public corridors
  T.terrazzo = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#dfe4e3';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const r = Math.random() * 2.6 + 0.4;
      const c = ['#c6ccc9', '#eef1ef', '#b9c3c1', '#d2d8d5', '#a9b4b2'][(Math.random() * 5) | 0];
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(x, y, r, r * (0.5 + Math.random()), Math.random() * 3, 0, 7);
      g.fill();
    }
    g.strokeStyle = 'rgba(150,160,158,0.45)';
    g.lineWidth = 1.4;
    for (let i = 0; i <= 4; i++) {
      g.beginPath();
      g.moveTo(0, (i * h) / 4);
      g.lineTo(w, (i * h) / 4);
      g.moveTo((i * w) / 4, 0);
      g.lineTo((i * w) / 4, h);
      g.stroke();
    }
    noise(g, w, h, 9, 0.02);
  }, { repeat: [1, 1] });

  // clinic / ward vinyl with a warm wood look
  T.woodFloor = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#c9a882';
    g.fillRect(0, 0, w, h);
    const plank = h / 6;
    for (let i = 0; i < 6; i++) {
      const y = i * plank;
      const tone = 0.92 + Math.random() * 0.16;
      g.fillStyle = `rgba(${190 * tone | 0},${152 * tone | 0},${110 * tone | 0},1)`;
      g.fillRect(0, y, w, plank - 1.5);
      g.strokeStyle = 'rgba(120,88,58,0.35)';
      g.lineWidth = 1;
      for (let k = 0; k < 26; k++) {
        g.beginPath();
        const yy = y + Math.random() * plank;
        g.moveTo(0, yy);
        g.bezierCurveTo(w * 0.3, yy + 3, w * 0.6, yy - 3, w, yy + 1);
        g.stroke();
      }
    }
    noise(g, w, h, 12, 0.02);
  });

  // large format stone for the public halls
  T.stone = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#e8e6e1';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = `rgba(${200 + Math.random() * 40 | 0},${198 + Math.random() * 40 | 0},${190 + Math.random() * 40 | 0},0.5)`;
      g.fillRect(Math.random() * w, Math.random() * h, Math.random() * 5, Math.random() * 5);
    }
    g.strokeStyle = 'rgba(160,158,150,0.55)';
    g.lineWidth = 2;
    g.strokeRect(1, 1, w / 2 - 2, h / 2 - 2);
    g.strokeRect(w / 2 + 1, 1, w / 2 - 2, h / 2 - 2);
    g.strokeRect(1, h / 2 + 1, w / 2 - 2, h / 2 - 2);
    g.strokeRect(w / 2 + 1, h / 2 + 1, w / 2 - 2, h / 2 - 2);
    noise(g, w, h, 8, 0.02);
  });

  // seamless epoxy for theatres / ICU
  T.epoxy = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#cfdcdc';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 300; i++) {
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.2})`;
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    noise(g, w, h, 6, 0.01);
  });

  // ceramic wall tile for WCs
  T.tile = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#f2f5f4';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(170,185,185,0.7)';
    g.lineWidth = 2;
    const n = 4;
    for (let i = 0; i <= n; i++) {
      g.beginPath();
      g.moveTo(0, (i * h) / n);
      g.lineTo(w, (i * h) / n);
      g.moveTo((i * w) / n, 0);
      g.lineTo((i * w) / n, h);
      g.stroke();
    }
    noise(g, w, h, 5, 0);
  });

  // acoustic ceiling tile grid
  T.ceiling = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#f4f6f5';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = `rgba(190,196,194,${Math.random() * 0.25})`;
      g.fillRect(Math.random() * w, Math.random() * h, 1.6, 1.6);
    }
    g.strokeStyle = '#c8cfce';
    g.lineWidth = 3;
    g.strokeRect(0, 0, w, h);
    noise(g, w, h, 5, 0);
  });

  T.paint = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#f7f8f6';
    g.fillRect(0, 0, w, h);
    noise(g, w, h, 5, 0.005);
  });

  T.wood = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#b98a5e';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      g.strokeStyle = `rgba(120,80,48,${0.1 + Math.random() * 0.2})`;
      g.lineWidth = 1 + Math.random() * 2;
      g.beginPath();
      const y = Math.random() * h;
      g.moveTo(0, y);
      g.bezierCurveTo(w * 0.4, y + 6, w * 0.7, y - 5, w, y + 2);
      g.stroke();
    }
    noise(g, w, h, 10, 0);
  });

  T.steel = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#c9cfd2';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) {
      g.strokeStyle = `rgba(255,255,255,${Math.random() * 0.25})`;
      g.beginPath();
      const y = Math.random() * h;
      g.moveTo(0, y);
      g.lineTo(w, y + (Math.random() - 0.5) * 2);
      g.stroke();
    }
  });

  T.brushed = T.steel;

  T.fabric = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#5c7a86';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3000; i++) {
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.12})`;
      g.fillRect(Math.random() * w, Math.random() * h, 1, 1);
    }
  });

  T.curtain = canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#dfe8ec';
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 6) {
      g.fillStyle = `rgba(170,190,200,${0.08 + Math.random() * 0.12})`;
      g.fillRect(x, 0, 3, h);
    }
  });

  // outdoor paving
  T.paving = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#b9b6ae';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(120,118,110,0.6)';
    g.lineWidth = 2;
    const n = 4;
    for (let i = 0; i <= n; i++) {
      g.beginPath();
      g.moveTo(0, (i * h) / n);
      g.lineTo(w, (i * h) / n);
      g.moveTo((i * w) / n, 0);
      g.lineTo((i * w) / n, h);
      g.stroke();
    }
    noise(g, w, h, 16, 0.03);
  }, { repeat: [1, 1] });
}

/* ------------------------------------------------------------------ */
/* material library                                                    */
/* ------------------------------------------------------------------ */

export const MAT = {};
export const TEX = T;

export function initMaterials() {
  if (MAT.ready) return MAT;
  makeTextures();

  const std = (o) => new THREE.MeshStandardMaterial(o);

  MAT.terrazzo = std({ map: T.terrazzo, roughness: 0.3, metalness: 0.02, color: 0xdfe4e1 });
  MAT.woodFloor = std({ map: T.woodFloor, roughness: 0.55, metalness: 0.0 });
  MAT.stone = std({ map: T.stone, roughness: 0.18, metalness: 0.04 });
  MAT.epoxy = std({ map: T.epoxy, roughness: 0.26, metalness: 0.02 });
  MAT.tileFloor = std({ map: T.tile, roughness: 0.3 });
  MAT.paving = std({ map: T.paving, roughness: 0.85 });
  MAT.grass = std({ color: 0x5f7a52, roughness: 0.95 });

  MAT.wall = std({ map: T.paint, color: 0xf3f1ea, roughness: 0.92 });
  MAT.wallTint = std({ color: 0xdfe6e4, roughness: 0.85 });
  MAT.wallAccent = std({ color: 0xbcd8dd, roughness: 0.85 });
  MAT.wallTile = std({ map: T.tile, roughness: 0.35 });
  MAT.wallDark = std({ color: 0x3b4b53, roughness: 0.8 });
  MAT.ceiling = std({ map: T.ceiling, roughness: 0.92, color: 0xfafbfa });
  MAT.concrete = std({ color: 0xb9bcba, roughness: 0.92 });
  MAT.exterior = std({ color: 0xd9dcda, roughness: 0.75 });

  MAT.steel = std({ map: T.steel, color: 0xdfe4e6, metalness: 0.85, roughness: 0.28 });
  MAT.chrome = std({ color: 0xf2f6f7, metalness: 1, roughness: 0.08 });
  MAT.aluminium = std({ color: 0xb9c0c4, metalness: 0.75, roughness: 0.35 });
  MAT.darkMetal = std({ color: 0x54606a, metalness: 0.7, roughness: 0.42 });
  MAT.black = std({ color: 0x1d2429, roughness: 0.6 });
  MAT.rubber = std({ color: 0x2d3438, roughness: 0.95 });

  MAT.wood = std({ map: T.wood, color: 0xd8b992, roughness: 0.5 });
  MAT.woodDark = std({ map: T.wood, color: 0x8d6544, roughness: 0.55 });
  MAT.laminate = std({ color: 0xf2f1ec, roughness: 0.35 });
  MAT.wardrobeShell = std({ color: 0xd5d2c9, roughness: 0.72 });
  MAT.wardrobeDoor = std({ color: 0xe9eae3, roughness: 0.68 });
  MAT.wardrobeUpper = std({ color: 0xb5c6b9, roughness: 0.68 });
  MAT.wardrobePlinth = std({ color: 0xa5ada6, roughness: 0.78 });
  MAT.corian = std({ color: 0xf6f7f5, roughness: 0.22, metalness: 0.03 });
  MAT.corianBlue = std({ color: 0xdcecef, roughness: 0.25 });

  MAT.plasticWhite = std({ color: 0xf3f5f4, roughness: 0.42 });
  MAT.plasticGrey = std({ color: 0xc3cbcd, roughness: 0.5 });
  MAT.plasticDark = std({ color: 0x3a454c, roughness: 0.45 });
  MAT.blueAccent = std({ color: 0x1c7ea3, roughness: 0.4 });
  MAT.greenAccent = std({ color: 0x2f9e7e, roughness: 0.45 });
  MAT.orange = std({ color: 0xe08a2e, roughness: 0.6 });
  MAT.yellow = std({ color: 0xe8b93a, roughness: 0.55 });
  MAT.red = std({ color: 0xb8443d, roughness: 0.5 });

  MAT.fabricBlue = std({ map: T.fabric, color: 0x7d97a3, roughness: 0.92 });
  MAT.fabricTeal = std({ map: T.fabric, color: 0x4f8d94, roughness: 0.92 });
  MAT.fabricGrey = std({ map: T.fabric, color: 0x9aa6ab, roughness: 0.95 });
  MAT.curtain = std({
    map: T.curtain, color: 0xe8f0f3, roughness: 0.95, transparent: true, opacity: 0.92,
    side: THREE.DoubleSide,
  });
  MAT.privacyCurtain = MAT.curtain.clone();
  MAT.privacyCurtain.name = '不透明隐私帘布';
  MAT.privacyCurtain.transparent = false;
  MAT.privacyCurtain.opacity = 1;
  MAT.bedSheet = std({ color: 0xf5f7f6, roughness: 0.95 });
  MAT.blanket = std({ color: 0x7fa9bb, roughness: 0.95 });

  // glass: cheap, reflective, believable from both sides
  MAT.glass = new THREE.MeshPhysicalMaterial({
    color: 0xe8f4f6, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.22,
    envMapIntensity: 2.4, side: THREE.DoubleSide, depthWrite: false,
    clearcoat: 1, clearcoatRoughness: 0.03,
  });
  MAT.glassFrost = new THREE.MeshPhysicalMaterial({
    color: 0xe6eff0, metalness: 0, roughness: 0.35, transparent: true, opacity: 0.55,
    envMapIntensity: 1.2, side: THREE.DoubleSide, depthWrite: false,
  });
  MAT.mirror = std({ color: 0xdfe8ea, metalness: 1, roughness: 0.06 });

  MAT.screen = std({ color: 0x0b1c24, emissive: 0x1e6d86, emissiveIntensity: 0.8, roughness: 0.25 });
  MAT.lightPanel = std({ color: 0xe9f2f4, emissive: 0xeaf7fb, emissiveIntensity: 0.72, roughness: 0.3 });
  MAT.lightWarm = std({ color: 0xfff8ee, emissive: 0xfff3e0, emissiveIntensity: 0.95, roughness: 0.4 });
  MAT.ledBlue = std({ color: 0x9fe4ff, emissive: 0x3fb8ea, emissiveIntensity: 2.4 });
  MAT.ledGreen = std({ color: 0xa8f0c8, emissive: 0x2fbd7a, emissiveIntensity: 2.2 });
  MAT.ledRed = std({ color: 0xffb1a1, emissive: 0xf33520, emissiveIntensity: 2.0 });

  MAT.signWhite = std({ color: 0xffffff, roughness: 0.5 });
  MAT.signDark = std({ color: 0x17323f, roughness: 0.6 });

  MAT.plant = std({ color: 0x3f6b3a, roughness: 0.9, side: THREE.DoubleSide });
  MAT.plantPot = std({ color: 0xcdd2cf, roughness: 0.7 });

  // soft contact shadow used to ground every piece of furniture
  const shadowTex = canvasTex(128, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(0,0,0,0.5)');
    grd.addColorStop(0.55, 'rgba(0,0,0,0.22)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
  }, { repeat: [1, 1] });
  MAT.contactShadow = new THREE.MeshBasicMaterial({
    map: shadowTex, transparent: true, depthWrite: false, opacity: 0.55, color: 0x1a2226,
  });
  MAT.contactShadow.mergeOK = true;
  MAT.contactShadow.userData = { order: 1 };
  MAT.glass.mergeOK = true;
  MAT.glass.userData = { order: 3 };
  MAT.glassFrost.mergeOK = true;
  MAT.glassFrost.userData = { order: 3 };
  MAT.curtain.mergeOK = true;
  MAT.curtain.userData = { order: 2 };

  MAT.ready = true;
  return MAT;
}

/* ------------------------------------------------------------------ */
/* flat surfaces with world scaled UVs                                 */
/* ------------------------------------------------------------------ */

export function scaledPlane(w, d, mat, tile = 2, y = 0) {
  const geo = new THREE.PlaneGeometry(w, d);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * (w / tile), uv.getY(i) * (d / tile));
  }
  uv.needsUpdate = true;
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.receiveShadow = true;
  return m;
}

/* ------------------------------------------------------------------ */
/* text / signage textures                                             */
/* ------------------------------------------------------------------ */

const signCache = new WeakCache();

export function signTexture(title, sub = '', {
  w = 1024, h = 256, bg = '#ffffff', fg = '#0d3b52', accent = '#0f7f9e',
  dir = 'row', arrow = '', kind = 'plate', small = '',
} = {}) {
  const key = [title, sub, w, h, bg, fg, accent, dir, arrow, kind, small].join('|');
  if (signCache.has(key)) return signCache.get(key);

  const tex = canvasTex(w, h, (g) => {
    if (kind === 'hanging') {
      g.fillStyle = '#2d6848';
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,0.06)';
      g.fillRect(0, 0, w, 10);
      g.fillStyle = '#ffffff';
      g.font = `600 ${Math.min(120, h * 0.46)}px "PingFang SC","Microsoft YaHei",sans-serif`;
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      g.fillText(title, arrow ? 210 : 44, sub ? h * 0.4 : h * 0.52);
      if (sub) {
        g.fillStyle = '#e3eee8';
        g.font = `400 ${Math.min(52, h * 0.19)}px "PingFang SC",sans-serif`;
        g.fillText(sub, arrow ? 210 : 44, h * 0.75);
      }
      if (arrow) {
        g.fillStyle = '#f7fdf9';
        drawIcon(g, arrow, 105, h * 0.54, h * .62, '#f7fdf9');
      }
    } else if (kind === 'directory') {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = accent;
      g.fillRect(0, 0, w, 76);
      g.fillStyle = '#fff';
      g.font = '600 42px "PingFang SC",sans-serif';
      g.fillText(title, 34, 52);
      g.fillStyle = fg;
      const lines = (sub || '').split('\n');
      g.font = '400 34px "PingFang SC",sans-serif';
      lines.forEach((ln, i) => g.fillText(ln, 34, 132 + i * 48));
    } else {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = accent;
      g.fillRect(0, 0, 12, h);
      g.fillStyle = fg;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      const fs = Math.min(96, h * (sub ? 0.42 : 0.5));
      g.font = `600 ${fs}px "PingFang SC","Microsoft YaHei",sans-serif`;
      // shrink to fit
      let size = fs;
      while (g.measureText(title).width > w - 90 && size > 20) {
        size -= 4;
        g.font = `600 ${size}px "PingFang SC",sans-serif`;
      }
      g.fillText(title, 46, sub ? h * 0.38 : h * 0.52);
      if (sub) {
        g.fillStyle = '#5b7d8d';
        g.font = `400 ${Math.min(40, h * 0.18)}px "PingFang SC",sans-serif`;
        g.fillText(sub, 46, h * 0.72);
      }
      if (small) {
        g.fillStyle = '#7d99a6';
        g.font = '400 26px "PingFang SC",sans-serif';
        g.fillText(small, 46, h * 0.9);
      }
    }
  }, { repeat: [1, 1] });
  signCache.set(key, tex);
  return tex;
}

export function signMaterial(...args) {
  return new THREE.MeshStandardMaterial({
    map: signTexture(...args), roughness: 0.5, metalness: 0.0, emissive: 0xffffff,
    emissiveIntensity: 0.06,
  });
}
