import assert from 'node:assert/strict';
import * as THREE from 'three';
import { batch, block } from '../src/geometry.js';
import { reusableModel, SceneResources, WeakCache } from '../src/resources.js';

const material = new THREE.MeshBasicMaterial();
const first = reusableModel('test-isolated-template', () => {
  const group = new THREE.Group(); block(group, material, 0, 0, 0, 1, 1, 1); return group;
});
first.position.x = 8; first.add(new THREE.Group());
const second = reusableModel('test-isolated-template', () => { throw new Error('Unnecessary rebuild'); });
assert.equal(second.position.x, 0);
assert.equal(second.children.length, 1);
assert.equal(first.children[0].geometry, second.children[0].geometry);
const resources = new SceneResources();
let disposed = 0;
first.children[0].geometry.addEventListener('dispose', () => disposed++);
resources.retain(first); resources.retain(second);
resources.release(first); assert.equal(disposed, 0);
assert.ok(resources.stats().geometryBytes > 0);
resources.release(second); assert.equal(disposed, 1);
assert.equal(resources.stats().resources, 0);
const cache = new WeakCache(), geometry = new THREE.BoxGeometry();
cache.set('box', geometry); assert.equal(cache.get('box'), geometry);
geometry.dispose(); assert.equal(cache.has('box'), false);

const group = new THREE.Group();
block(group, material, 0, 0, 0, 1, 1, 1); block(group, material, 2, 0, 0, 1, 1, 1);
batch(group);
assert.equal(group.children.length, 1);
assert.equal(group.children[0].geometry.index.count / 3, 24);
assert.equal(group.children[0].geometry.attributes.position.count, 48);
console.log('共享几何、实例隔离、引用计数释放、缓存失效及索引合并检查通过。');
