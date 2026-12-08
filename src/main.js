import { runWalkthrough } from './app/walkthrough.js';
import { suppressNativeGestures } from './interaction/input/walkthrough-bindings.js';
import { initializeIcons } from './ui/icons.js';
import './ui/styles.css';

initializeIcons();
suppressNativeGestures();
const surface = document.getElementById('scene');
const fade = document.getElementById('entryFade');

requestAnimationFrame(() => window.setTimeout(() => {
  runWalkthrough(surface, fade).catch(error => {
    console.error(error);
    document.getElementById('coverHint').textContent = '场景未能初始化；请使用带硬件加速的 Chrome、Edge 或 Safari 打开。';
    document.getElementById('enter').textContent = '三维场景暂不可用';
  });
}, 35));
