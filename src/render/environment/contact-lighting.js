import * as THREE from 'three';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

function stableDepthSampling(ao) {
  // r180 unprojects a nearest-filtered depth at the requested UV, which can
  // differ from that depth texel's centre. Subpixel GTAO samples can also hit
  // the centre texel itself. The resulting false horizon produces dotted
  // stripes even on a single, perfectly flat wall seen at a grazing angle.
  // Use identical texel indices for depth, reconstructed positions and normal
  // derivatives, including at exact pixel boundaries. A horizon needs more
  // than one depth texel of separation to be resolved without self-occlusion.
  for (const material of [ao.gtaoMaterial, ao.pdMaterial]) {
    material.fragmentShader = material.fragmentShader.replaceAll(
      'textureLod(tDepth, uv.xy, 0.0)',
      'texelFetch(tDepth, clamp(ivec2(uv * vec2(textureSize(tDepth, 0))), ivec2(0), textureSize(tDepth, 0) - 1), 0)')
      .replace('vec3 computeNormalFromDepth(const vec2 uv)', 'vec3 computeNormalFromDepth(const vec2 sampleUv)')
      .replace('ivec2 p = ivec2(uv * size);',
        'ivec2 p = ivec2(sampleUv * size); vec2 uv = (vec2(p) + 0.5) / size;')
      .replace(
      'vec4 clipSpacePosition = vec4(vec3(screenPosition, depth) * 2.0 - 1.0, 1.0);',
      `vec2 depthSize = vec2(textureSize(tDepth, 0));
      vec2 texelUv = (floor(screenPosition * depthSize) + 0.5) / depthSize;
      vec4 clipSpacePosition = vec4(vec3(texelUv, depth) * 2.0 - 1.0, 1.0);`);
    material.needsUpdate = true;
  }
  ao.gtaoMaterial.fragmentShader = ao.gtaoMaterial.fragmentShader
    .replace('void main() {', `
      bool validAoSample(vec2 uv, vec3 delta) {
        vec2 size = vec2(textureSize(tDepth, 0));
        vec2 offset = floor(uv * size) - floor(vUv * size);
        return dot(offset, offset) > 1.0 && dot(delta, delta) > 1e-8
          && all(greaterThanEqual(uv, vec2(0.0))) && all(lessThan(uv, vec2(1.0)));
      }
      void main() {`)
    .replaceAll('if (abs(viewDelta.z) < thickness)',
      'if (abs(viewDelta.z) < thickness && validAoSample(sampleSceneUvDepth.xy, viewDelta))');
}

export function contactLighting(renderer, scene, camera, { mobile = false } = {}) {
  // Touch devices render directly to keep the existing mobile GPU budget.
  if (mobile || !renderer.extensions.has('EXT_color_buffer_float')) {
    return { resize() {}, draw: () => renderer.render(scene, camera), dispose() {} };
  }
  const frame = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(1, 1), samples: 2,
  });
  const composed = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const ao = new GTAOPass(scene, camera, 1, 1);
  ao.setGBuffer(frame.depthTexture);
  stableDepthSampling(ao);
  // This is view-depth acceptance, not masonry thickness. A near, acute
  // interior corner needs the opposite wall's horizon beyond 290 mm;
  // truncating it leaves a bright strip along an otherwise sealed joint.
  ao.updateGtaoMaterial({ radius: .48, thickness: .80, distanceFallOff: .75, samples: 12, scale: 1.25 });
  ao.updatePdMaterial({ samples: 10, radius: 3.5, depthPhi: 2.3 });
  ao.blendIntensity = .93;
  const output = new OutputPass();
  output.renderToScreen = true;
  const dimensions = new THREE.Vector2();
  return {
    ao, frame, composed,
    resize() {
      renderer.getDrawingBufferSize(dimensions);
      frame.setSize(dimensions.x, dimensions.y);
      composed.setSize(dimensions.x, dimensions.y);
      ao.setSize(Math.max(1, Math.ceil(dimensions.x * .58)), Math.max(1, Math.ceil(dimensions.y * .58)));
    },
    draw() {
      renderer.setRenderTarget(frame);
      renderer.render(scene, camera);
      ao.render(renderer, composed, frame);
      output.render(renderer, null, composed);
    },
    dispose() {
      frame.dispose(); composed.dispose(); ao.dispose(); output.dispose();
    },
  };
}
