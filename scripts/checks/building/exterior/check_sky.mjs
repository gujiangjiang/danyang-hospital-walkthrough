export async function checkDynamicSky(h, THREE) {
  const assert = (ok, message) => { if (!ok) throw new Error(message); };
  const { renderer, scene, camera, sky } = h;
  const uniform = sky.mesh.material.uniforms.time, savedTime = uniform.value;
  const target = new THREE.WebGLRenderTarget(128, 96);
  target.texture.colorSpace = THREE.SRGBColorSpace;
  const previousTarget = renderer.getRenderTarget();
  const draw = time => {
    uniform.value = time;
    sky.update(0); camera.updateMatrixWorld(true);
    renderer.setRenderTarget(target); renderer.render(scene, camera);
    const pixels = new Uint8Array(128 * 96 * 4);
    renderer.readRenderTargetPixels(target, 0, 0, 128, 96, pixels);
    return pixels;
  };
  try {
    h.go(1, 2.5, -.9, 2.5, -6, -.75, .8);
    const first = draw(0), second = draw(20);
    let blue = 0, white = 0, changing = 0;
    for (let i = 0; i < first.length; i += 4) {
      const [r, g, b] = first.slice(i, i + 3);
      if (b > r + 30 && b > g + 10) blue++;
      if (r > 175 && g > 175 && b > 175 && Math.max(r, g, b) - Math.min(r, g, b) < 45) white++;
      if (Math.max(...first.slice(i, i + 3).map((v, j) => Math.abs(v - second[i + j]))) > 8) changing++;
    }
    assert(blue > 12288 * .20 && white > 12288 * .03, `须有实际蓝天和白云像素：${blue}/${white}`);
    assert(changing > 12288 * .05, '云层须在实际渲染中移动和变化');
    h.go(1, 42, 25.5, 42, 20, 0, 1.3);
    const interior = draw(0), laterInterior = draw(20);
    let occludedChanges = 0;
    for (let i = 0; i < interior.length; i += 4)
      if (Math.max(...interior.slice(i, i + 3).map((v, j) => Math.abs(v - laterInterior[i + j]))) > 1) occludedChanges++;
    assert(occludedChanges === 0, '动态天空不能穿透实际室内顶面');
    h.go(1, 2.5, -.9, 2.5, -6, -.75, .8);
    uniform.value = savedTime;
    renderer.setRenderTarget(previousTarget);
    const start = uniform.value, frames = [];
    await new Promise(resolve => {
      let last;
      function tick(now) {
        if (last !== undefined) frames.push(now - last);
        last = now;
        if (frames.length === 24) resolve(); else requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
    assert(uniform.value > start + .05, '正常动画帧须持续推进云层时间');
    assert(sky.mesh.position.distanceTo(camera.position) < .001, '天空须随观察者居中');
    const medianFrameMs = frames.sort((a, b) => a - b)[Math.floor(frames.length / 2)];
    return { pixels: 12288, blue, white, changing, occludedChanges, continuous: true,
      medianFrameMs: Math.round(medianFrameMs * 10) / 10, drawCalls: 1 };
  } finally {
    renderer.setRenderTarget(previousTarget);
    target.dispose();
  }
}
