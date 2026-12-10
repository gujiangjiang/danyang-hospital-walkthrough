import { floorLabel } from '../../data/floor-levels.js';

export function activateAction(item, { floor, doorMode, ui, sound }) {
  if (item.type === 'lift') {
    const car = item.car;
    if (car.request(floor)) {
      ui.toast(car.floor === floor ? `${car.id} 开门，走入轿厢后按 E 选层` : `${car.id} 正在前往 ${floorLabel(floor)}`);
      sound('bell');
    } else ui.toast(`${car.id} 正在运行`);
  } else if (item.type === 'panel') ui.elevator(item.car);
  else if (item.type === 'lockedDoor') ui.toast(item.message);
  else if (item.type === 'exhibit') ui.examine(item);
  else if (item.type === 'roomControl') {
    const message = item.activate(); if (message) ui.toast(message);
  } else if (item.type === 'footSwitch' || doorMode === 'manual') item.activate();
}
