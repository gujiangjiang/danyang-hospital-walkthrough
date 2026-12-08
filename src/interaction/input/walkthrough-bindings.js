import { keyCode } from '../navigation/player.js';

// Native selection, image dragging and long-press interrupt pointer gestures.
export function suppressNativeGestures() {
  for (const type of ['contextmenu', 'selectstart', 'dragstart']) {
    document.addEventListener(type, event => event.preventDefault(), { capture: true });
  }
}

export function bindWalkthroughControls({ surface, player, closeOverview, toggleMap, activate, getTarget }) {
  document.addEventListener('keydown', event => {
    if (event.repeat || !player.playing) return;
    const code = keyCode(event);
    if (code === 'Escape') closeOverview();
    if (code === 'KeyM') toggleMap();
    if (code === 'KeyE') activate(getTarget());
  });
  surface.addEventListener('click', event => {
    if (event.button === 0 && !player.didDrag) activate(getTarget());
  });
  for (const button of document.querySelectorAll('[data-move]')) player.bindMoveButton(button);
}
