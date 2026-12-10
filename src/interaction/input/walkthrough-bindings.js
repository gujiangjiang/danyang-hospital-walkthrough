import { keyCode } from '../navigation/player.js';

// Native selection, image dragging and long-press interrupt pointer gestures.
export function suppressNativeGestures() {
  for (const type of ['contextmenu', 'selectstart', 'dragstart']) {
    document.addEventListener(type, event => event.preventDefault(), { capture: true });
  }
}

export function bindWalkthroughControls({ player, closeOverview, toggleMap, activate, getTarget }) {
  document.addEventListener('keydown', event => {
    if (event.repeat || !player.playing) return;
    const code = keyCode(event);
    if (code === 'Escape') closeOverview();
    if (code === 'KeyM') toggleMap();
    if (code === 'KeyE') activate(getTarget());
  });
  // Pointer actions are bound to the visible interaction button in the UI.
  // The scene surface is reserved for looking around, including simple clicks.
  for (const button of document.querySelectorAll('[data-move]')) player.bindMoveButton(button);
}
