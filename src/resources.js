// Weak caches never keep an unloaded room alive. A disposed GPU resource must
// also leave its cache, so a later visit constructs a valid replacement.
export class WeakCache {
  constructor() { this.entries = new Map(); }
  get(key) {
    const value = this.entries.get(key)?.deref();
    if (!value) this.entries.delete(key);
    return value;
  }
  has(key) { return this.get(key) !== undefined; }
  set(key, value) {
    const reference = new WeakRef(value);
    this.entries.set(key, reference);
    const forget = () => {
      if (this.entries.get(key) === reference) this.entries.delete(key);
    };
    if (value.isObject3D) {
      const geometries = new Set();
      value.traverse(o => { if (o.geometry) geometries.add(o.geometry); });
      for (const geometry of geometries) geometry.addEventListener('dispose', forget);
    } else value.addEventListener?.('dispose', forget);
    // Drop dead keys as well as dead values during long walkthroughs.
    if (this.entries.size > 256) for (const [k, ref] of this.entries) if (!ref.deref()) this.entries.delete(k);
    return this;
  }
}

const models = new WeakCache();
export function reusableModel(key, build) {
  const cached = models.get(key);
  if (cached) return cached.clone(true);
  const model = build();
  models.set(key, model);
  // Callers attach IV bags/pendants and change transforms on their instance;
  // never let those mutations change the reusable template.
  return model.clone(true);
}

function resources(root) {
  const result = new Set();
  root.traverse(object => {
    if (object.geometry) result.add(object.geometry);
    for (const material of object.material ? [].concat(object.material) : []) {
      result.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) result.add(value);
    }
  });
  return result;
}

// Every resident shell/detail group owns one reference. Releasing a room must
// not dispose geometry or textures still used by a neighbouring instance.
export class SceneResources {
  constructor() { this.references = new Map(); this.groups = new WeakMap(); }
  retain(root) {
    if (this.groups.has(root)) throw new Error('Scene group already retained');
    const owned = resources(root);
    this.groups.set(root, owned);
    for (const resource of owned) {
      resource.userData?.restoreCanvas?.();
      this.references.set(resource, (this.references.get(resource) || 0) + 1);
    }
  }
  release(root) {
    const owned = this.groups.get(root);
    if (!owned) return;
    this.groups.delete(root);
    root.removeFromParent();
    for (const resource of owned) {
      const count = this.references.get(resource) - 1;
      if (count > 0) this.references.set(resource, count);
      else {
        this.references.delete(resource); resource.dispose();
        resource.userData?.releaseCanvas?.();
      }
    }
    root.clear();
    root.userData = {};
  }
  stats() {
    let geometryBytes = 0, canvasBytes = 0, geometries = 0, textures = 0;
    const buffers = new Set(), images = new Set();
    for (const resource of this.references.keys()) {
      if (resource.isBufferGeometry) {
        geometries++;
        for (const attribute of [...Object.values(resource.attributes), resource.index].filter(Boolean)) {
          const buffer = attribute.array.buffer;
          if (!buffers.has(buffer)) { buffers.add(buffer); geometryBytes += buffer.byteLength; }
        }
      } else if (resource.isTexture) {
        textures++;
        const image = resource.image;
        if (image?.getContext && !images.has(image)) { images.add(image); canvasBytes += image.width * image.height * 4; }
      }
    }
    return { geometries, textures, geometryBytes, canvasBytes, resources: this.references.size };
  }
}
