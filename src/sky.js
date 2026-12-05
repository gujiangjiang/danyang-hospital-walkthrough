import * as THREE from 'three';

export const SKY_HORIZON = 0xbdd9eb;

export function createSky(scene, camera) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      time: { value: 0 },
      horizon: { value: new THREE.Color(SKY_HORIZON) },
      blue: { value: new THREE.Color(0x358ed5) },
      zenith: { value: new THREE.Color(0x1256b3) },
    },
    vertexShader: `
      varying vec3 skyDirection;
      void main() {
        skyDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float time;
      uniform vec3 horizon, blue, zenith;
      varying vec3 skyDirection;
      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float noise(vec2 p) {
        vec2 cell = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(cell), hash(cell + vec2(1.0, 0.0)), f.x),
          mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0)), f.x), f.y);
      }
      float clouds(vec2 p) {
        float total = 0.0, weight = 0.54;
        for (int i = 0; i < 4; i++) {
          total += noise(p) * weight;
          p = mat2(1.62, -1.18, 1.18, 1.62) * p + 3.7;
          weight *= 0.5;
        }
        return total;
      }
      void main() {
        vec3 direction = normalize(skyDirection);
        float height = max(direction.y, 0.0);
        vec3 color = mix(horizon, blue, smoothstep(0.0, 0.28, height));
        color = mix(color, zenith, smoothstep(0.15, 1.0, height));
        // One cloud sheet, with wind and slow deformation. No ray marching,
        // texture downloads or per-frame texture allocations on touch devices.
        vec2 uv = direction.xz / (height + 0.24) * 2.7;
        uv += vec2(time * 0.022, time * 0.008) + vec2(7.3, 13.1);
        uv += vec2(sin(uv.y * 0.6 + time * 0.018), cos(uv.x * 0.5 - time * 0.012)) * 0.24;
        float field = clouds(uv);
        float cover = smoothstep(0.48, 0.68, field) * smoothstep(0.035, 0.18, direction.y);
        vec3 white = mix(vec3(0.72, 0.80, 0.88), vec3(1.0, 0.99, 0.97), smoothstep(0.51, 0.74, field));
        color = mix(color, white, cover);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(130, 32, 20), material);
  mesh.name = '动态蓝天白云';
  // Opaque surfaces fill depth first so the sky shader can skip covered pixels.
  // Transparent windows are drawn afterwards and keep the sky visible through them.
  mesh.renderOrder = 1000;
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  mesh.position.copy(camera.position);
  scene.add(mesh);
  return {
    mesh,
    update(dt) {
      material.uniforms.time.value += dt;
      mesh.position.copy(camera.position);
    },
  };
}
