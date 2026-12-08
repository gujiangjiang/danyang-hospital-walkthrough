import * as THREE from 'three';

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
