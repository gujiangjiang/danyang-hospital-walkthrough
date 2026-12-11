import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MAP_VIEW } from '../../data/floor-levels.js';
import { ceilingZoneAt } from '../../building/ceilings/layout.js';
import { contactLighting } from '../environment/contact-lighting.js';
import { createSky, SKY_HORIZON } from '../environment/sky.js';
import { initMaterials } from '../materials/palette.js';
import { finishMaterials } from '../materials/finishes.js';

export function createViewport(surface) {
  const renderer = new THREE.WebGLRenderer({ canvas: surface, antialias: true, powerPreference: 'high-performance', alpha: false });
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
  // The old 1.15 cap made a high-DPR iPhone render visibly soft. Mobile now
  // gets a sharper 1.5 cap; skipping GTAO above more than pays for the extra
  // pixels and avoids the frame-time spikes seen in iOS Safari.
  const pixelCap = coarsePointer ? 1.5 : window.innerWidth > 1700 ? 1.2 : 1.45;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, pixelCap));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY_HORIZON);
  scene.fog = new THREE.Fog(SKY_HORIZON, 95, 235);
  const camera = new THREE.PerspectiveCamera(63, 1, .035, 260);
  const overviewCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 80);
  overviewCamera.up.set(0, 0, -1);
  const sky = createSky(scene, camera);
  initMaterials();
  finishMaterials();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new RoomEnvironment();
  const lighting = pmrem.fromScene(env, .034);
  scene.environment = lighting.texture;
  scene.environmentIntensity = .58;
  env.dispose();
  pmrem.dispose();
  scene.add(new THREE.HemisphereLight(0xe5f1f3, 0xc5bcae, 1.14));
  const sun = new THREE.DirectionalLight(0xffedcf, 1.35);
  sun.position.set(-17, 23, 14);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xd9ecff, .42);
  fill.position.set(6, 11, -18);
  scene.add(fill);
  const lightingRenderer = contactLighting(renderer, scene, camera, { mobile: coarsePointer });
  const localLights = Array.from({ length: 5 }, () => {
    // Recessed fittings emit downward; an omnidirectional source just below
    // the surface blows out the tile seams and makes a second, false light.
    const light = new THREE.SpotLight(0xfff5e8, 0, 5.3, 1.04, .66);
    scene.add(light, light.target);
    return light;
  });
  let previousTriageLighting;

  function resize() {
    const width = Math.round(window.visualViewport?.width || window.innerWidth);
    const height = Math.round(window.visualViewport?.height || window.innerHeight);
    renderer.setSize(width, height, false);
    lightingRenderer.resize();
    camera.aspect = width / height;
    camera.fov = coarsePointer
      ? width < height ? 78 : camera.aspect > 1.75 ? 64 : 67
      : camera.aspect < .92 ? 73 : 63;
    camera.updateProjectionMatrix();
    const overviewHeight = Math.max(MAP_VIEW[3] + 4, (MAP_VIEW[2] + 4) / camera.aspect);
    const overviewWidth = overviewHeight * camera.aspect;
    overviewCamera.left = -overviewWidth / 2;
    overviewCamera.right = overviewWidth / 2;
    overviewCamera.top = overviewHeight / 2;
    overviewCamera.bottom = -overviewHeight / 2;
    overviewCamera.updateProjectionMatrix();
  }

  function trackLights(world, p, traveling, stairLights) {
    const { id, y: floorY } = world.floor;
    const triage = world.overhead.userData.triageLighting;
    if (previousTriageLighting && previousTriageLighting !== triage) previousTriageLighting.visible = false;
    if (triage) {
      const { x, z, radius } = triage.userData.activation;
      triage.visible = !traveling && !stairLights && Math.abs(p.y - floorY) < .5
        && (p.x - x) ** 2 + (p.z - z) ** 2 <= radius ** 2;
    }
    previousTriageLighting = triage;
    const zone = stairLights ? null : ceilingZoneAt(id, p.x, p.z);
    const fittings = stairLights
      ? stairLights.filter(({ targetY }) => Math.abs(p.y - targetY) <= 1.6)
      : world.lights.filter(light => !zone || light[3] === zone).map(([x, y, z]) => ({ x, y: y + floorY, z, targetY: floorY }));
    const close = fittings.map(spot => ({ ...spot, distanceSq: (p.x - spot.x) ** 2 + (p.z - spot.z) ** 2 }))
      .sort((a, b) => a.distanceSq - b.distanceSq);
    localLights.forEach((light, index) => {
      const spot = close[index];
      if (!spot || traveling || spot.distanceSq > 34) { light.intensity = 0; return; }
      const { x, y, z, targetY } = spot;
      const tall = y - targetY > 4;
      light.position.set(x, y, z);
      light.target.position.set(x, targetY, z);
      light.distance = tall ? 9.2 : stairLights ? 6.3 : 5.3;
      light.intensity = tall ? 18 : stairLights ? 11 : 7.5;
    });
  }

  function draw(overview, dt) {
    if (overview) {
      renderer.setRenderTarget(null);
      renderer.render(scene, overviewCamera);
    } else {
      sky.update(dt);
      lightingRenderer.draw();
    }
  }

  return { renderer, scene, camera, overviewCamera, sky, lightingRenderer, coarsePointer, resize, trackLights, draw };
}
