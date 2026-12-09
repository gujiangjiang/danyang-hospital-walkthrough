import { FLOORS, FRAME_FLOORS, GRID_SPAN } from '../data/plan.js';
import { floorLabel } from '../data/floor-levels.js';
import { displayName, floorTitle, initialLanguage, LANGUAGE_KEY, text } from './i18n.js';
import { createIcon } from './icons.js';
import { mapPainter } from './map/painter.js';

const $ = id => document.getElementById(id);

const selectDialog = () => document.querySelector('dialog[open]');

const levels = ['一层', '二层', '三层'];

export function addUI(actions) {
  const mini = mapPainter($('miniCanvas'));
  const map = mapPainter($('planCanvas'), true);
  const enter = $('enter');
  let displayed = 1, cad = false, car = null, selected = null;
  let currentFloor = 1, location, look = 0, toastTimer, lastLocation, isReady = false;
  let overviewFloor = null;
  let language = 'zh-CN';
  try { language = initialLanguage(localStorage.getItem(LANGUAGE_KEY)); }
  catch { language = initialLanguage(); }

  function renderLocation(floor, wing, room, pos, yaw, area) {
    const reserved = !floor.structure && (floor.id === 0 || floor.id === 4);
    const levelName = floor.structure ? text('structureFloors', language) : reserved ? `${floorLabel(floor.id)} 预留楼梯间`
      : language === 'en' ? `Floor ${floor.id}` : levels[floor.id - 1];
    const floorValue = floor.y === 0 ? '±0.000' : `${floor.y > 0 ? '+' : ''}${floor.y.toFixed(3)}`;
    $('levelBadge').textContent = floorLabel(floor.id);
    $('wingText').textContent = displayName(wing, language);
    $('roomText').textContent = displayName(room, language);
    $('miniLevel').textContent = floor.structure ? floorLabel(floor.id) : reserved ? '楼梯间 · 预留' : `0${floor.id} / 03`;
    const areaText = Number.isFinite(area) && area > 0
      ? language === 'en' ? `Area ${area.toFixed(2)}m² · ` : `面积 ${area.toFixed(2)}m² · ` : '';
    const elevationText = language === 'en' ? `Elev. ${floorValue}m · ${levelName}` : `标高 ${floorValue}m · ${levelName}`;
    $('floorText').textContent = areaText + elevationText;
    mini(floor, pos, yaw);
  }

  function applyLanguage() {
    document.documentElement.lang = language;
    document.querySelectorAll('[data-i18n]').forEach(node => {
      node.textContent = text(node.dataset.i18n, language);
    });
    document.querySelectorAll('[data-i18n-attr]').forEach(node => {
      for (const entry of node.dataset.i18nAttr.split(',')) {
        const [attribute, key] = entry.split(':');
        if (attribute && key) node.setAttribute(attribute, text(key, language));
      }
    });
    if (isReady) {
      $('coverHint').textContent = language === 'en'
        ? `${GRID_SPAN.toFixed(3)} m grid calibration · B1 and 1–3F in use`
        : `${GRID_SPAN.toFixed(3)} m 轴网校准 · B1、1–3F 可漫游`;
    }
    if (lastLocation) renderLocation(...lastLocation);
    renderOverview();
    if ($('guide').open) drawGuide();
  }
  function renderOverview() {
    const active = overviewFloor !== null;
    document.body.classList.toggle('floor-overview', active);
    $('overviewToggle').setAttribute('aria-pressed', String(active));
    $('overviewAction').textContent = text(active ? 'returnToWalk' : 'currentFloorOverview', language);
    $('overviewLevel').hidden = !active;
    if (active) $('overviewLevel').textContent = `${floorLabel(overviewFloor)} · ${text('currentFloorOverview', language)}`;
    $('scene').setAttribute('aria-label', active ? $('overviewLevel').textContent
      : language === 'en' ? 'Danyang People’s Hospital walkthrough' : '丹阳市人民医院第一人称三维场景');
  }
  function modal(id) {
    selectDialog()?.close();
    actions.modal();
    $(id).showModal();
  }

  function toast(message) {
    const box = $('toast');
    window.clearTimeout(toastTimer);
    box.textContent = message;
    box.hidden = false;
    toastTimer = window.setTimeout(() => { box.hidden = true; }, 3200);
  }

  const streamStatus = $('streamStatus'), loadMessage = $('loadMessage'), retryLoad = $('retryLoad');
  let streamShown = null, pendingSince = null, shownAt = 0;
  retryLoad.addEventListener('click', actions.retryStream);
  function streaming(state) {
    const now = performance.now();
    pendingSince = state === 'loading' ? pendingSince ?? now : null;
    if (state === streamShown || (state === 'loading' && !streamShown && now - pendingSince < 150)
      || (!state && streamShown === 'loading' && now - shownAt < 300)) return;
    streamShown = state;
    streamStatus.hidden = !state;
    if (!state) { delete streamStatus.dataset.state; return; }
    streamStatus.dataset.state = state;
    loadMessage.dataset.i18n = state === 'failed' ? 'streamFailed' : 'streamingScene';
    loadMessage.textContent = text(loadMessage.dataset.i18n, language);
    retryLoad.hidden = state !== 'failed';
    shownAt = now;
  }

  function guide(floor = currentFloor) {
    displayed = floor;
    modal('guide');
    drawGuide();
  }

  const expandedViewGroups = new Map();

  function drawGuide() {
    const f = FLOORS[displayed - 1] ?? FRAME_FLOORS.find(floor => floor.id === displayed);
    if (!expandedViewGroups.has(f.id)) expandedViewGroups.set(f.id, new Set(f.viewGroups.slice(0, 1).map(group => group.name)));
    const expanded = expandedViewGroups.get(f.id);
    const jumpToView = view => {
      const complete = accepted => {
        if (!accepted) return;
        expanded.add(view.group);
        $('guide').close();
        toast(`${f.id}F · ${displayName(view.name, language)}`);
      };
      const result = actions.jump(f.id, view);
      if (result?.then) {
        // Return to the walkthrough while the destination is prepared.
        $('guide').close();
        result.then(complete);
      }
      else complete(result);
    };
    $('guideLevel').textContent = `${floorLabel(displayed)}  ${f.structure ? text('structureFloors', language) : floorTitle(displayed, language)}`;
    $('guideSource').textContent = f.structure ? `${f.source}  /  ${f.y.toFixed(3)} m` : language === 'en'
      ? `Building ${13 + displayed} · ${['First', 'Second', 'Third'][displayed - 1]}-floor plan / 1:100`
      : `${f.source}  /  1:100 原图`;
    $('cadMode').hidden = !!f.structure;
    $('cadMode').setAttribute('aria-pressed', String(cad && !f.structure));
    $('pointLegend').hidden = !!f.structure;
    $('viewListTitle').textContent = text(f.structure ? 'structureFloors' : 'viewpoints', language);
    $('viewListHint').textContent = text(f.structure ? 'structureMapNote' : 'viewpointsHint', language);
    $('structureLevel').replaceChildren(new Option(text('structureSelect', language), ''),
      ...FRAME_FLOORS.map(floor => new Option(floorLabel(floor.id), String(floor.id))));
    $('structureLevel').value = f.structure ? String(f.id) : '';
    $('guideTabs').replaceChildren(...FLOORS.map(v => {
      const button = document.createElement('button');
      const number = document.createElement('span');
      number.textContent = `${v.id}F`;
      button.type = 'button';
      button.classList.toggle('active', v.id === displayed);
      button.setAttribute('aria-pressed', String(v.id === displayed));
      button.append(number, language === 'en' ? ['First floor', 'Second floor', 'Third floor'][v.id - 1] : levels[v.id - 1]);
      button.addEventListener('click', () => { displayed = v.id; drawGuide(); });
      return button;
    }));
    $('viewList').replaceChildren(...f.viewGroups.map(group => {
      const section = document.createElement('details'); section.className = 'view-group';
      section.open = expanded.has(group.name);
      const summary = document.createElement('summary');
      const heading = document.createElement('h4');
      heading.textContent = displayName(group.name, language);
      const count = document.createElement('span'); count.className = 'view-group-count';
      count.textContent = language === 'en' ? `${group.views.length} locations` : `${group.views.length}处`;
      summary.append(heading, count);
      const items = document.createElement('div'); items.className = 'view-group-items';
      section.append(summary, items);
      section.addEventListener('toggle', () => {
        if (!section.isConnected) return;
        if (section.open) expanded.add(group.name);
        else expanded.delete(group.name);
      });
      for (const view of group.views) {
        const i = f.views.indexOf(view);
        const item = document.createElement('button');
        item.type = 'button';
        const index = document.createElement('span');
        const label = document.createElement('span');
        const name = document.createElement('strong');
        const description = document.createElement('small');
        const arrow = document.createElement('b');
        index.className = 'view-number';
        index.textContent = String(i + 1).padStart(2, '0');
        name.textContent = displayName(view.name, language);
        description.textContent = displayName(view.detail, language);
        arrow.append(createIcon('arrow-up-right'));
        arrow.setAttribute('aria-hidden', 'true');
        label.append(name, description);
        item.append(index, label, arrow);
        item.addEventListener('click', () => jumpToView(view));
        items.append(item);
      }
      return section;
    }));
    if (f.structure && f.districts.length) {
      const rooms = document.createElement('ol');
      rooms.className = 'frame-rooms';
      for (const room of f.districts) {
        const item = document.createElement('li');
        item.textContent = displayName(room.name, language);
        rooms.append(item);
      }
      $('viewList').append(rooms);
    }
    const points = map(f, displayed === currentFloor ? location : null, look, cad && !f.structure) ?? [];
    $('mapPoints').replaceChildren(...points.map(({ x, y }, i) => {
      const view = f.views[i], button = document.createElement('button');
      const label = `${i + 1} · ${displayName(view.name, language)}`;
      button.type = 'button';
      button.textContent = i + 1;
      button.title = `${displayName(view.group, language)} · ${label}`;
      button.setAttribute('aria-label', label);
      button.style.left = `${x}px`;
      button.style.top = `${y}px`;
      button.addEventListener('click', () => jumpToView(view));
      return button;
    }));
  }

  function elevator(activeCar) {
    car = activeCar;
    $('liftSubtitle').textContent = language === 'en'
      ? `${car.id} · ${displayName(car.name, language)} | Currently at ${floorLabel(car.floor)}`
      : `${car.id} · ${car.name} ｜ 当前停靠 ${floorLabel(car.floor)}`;
    const service = car.canRide(0) ? 'B1 · 1–3F' : '1–3F';
    $('liftService').textContent = language === 'en' ? `${service} available` : `${service} 可乘梯`;
    const reserved = `4–${car.stops.at(-1)}F`;
    $('liftReserved').textContent = language === 'en' ? `${reserved} · structural preview` : `${reserved} · 框架预留`;
    $('liftMessage').textContent = language === 'en' ? 'Exit after the elevator stops and the doors open.' : '轿厢停稳并开门后可走出。';
    $('liftButtons').replaceChildren(...car.stops.map(floor => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const label = floorLabel(floor), enabled = car.canRide(floor);
      btn.textContent = label;
      btn.dataset.floor = floor;
      btn.setAttribute('aria-current', String(floor === car.floor));
      if (!enabled) {
        btn.setAttribute('aria-disabled', 'true');
        btn.setAttribute('aria-label', language === 'en' ? `${label} reserved and locked` : `${label} 预留锁定`);
        const lock = document.createElement('small');
        lock.className = 'lift-lock';
        lock.append(createIcon('lock'));
        lock.setAttribute('aria-hidden', 'true');
        btn.append(lock);
      }
      btn.addEventListener('click', () => {
        if (!enabled) {
          $('liftMessage').textContent = language === 'en'
            ? `${label} is a structural preview.` : `${label} 目前为框架预览。`;
        } else if (actions.ride(car, floor)) {
          $('lift').close();
        }
      });
      return btn;
    }));
    modal('lift');
  }

  function examine(target) {
    $('exhibitSection').textContent = target.section;
    $('exhibitTitle').textContent = target.label;
    $('exhibitDetail').textContent = target.detail;
    modal('exhibit');
  }

  const buttons = [$('openGuide'), $('miniMap'), $('coverGuide')];
  buttons.forEach(btn => btn.addEventListener('click', () => guide()));
  $('overviewToggle').addEventListener('click', actions.toggleOverview);
  $('showHelp').addEventListener('click', () => modal('help'));
  $('openAbout').addEventListener('click', () => modal('about'));
  const languageSelect = $('languageSelect');
  languageSelect.value = language;
  languageSelect.addEventListener('change', () => {
    language = languageSelect.value === 'en' ? 'en' : 'zh-CN';
    try { localStorage.setItem(LANGUAGE_KEY, language); } catch { /* Keep this choice for the current visit. */ }
    applyLanguage();
  });
  const doorOptions = $('settings').querySelectorAll('input[name="doorMode"]');
  for (const option of doorOptions) {
    option.checked = option.value === actions.doorMode;
    option.addEventListener('change', () => {
      if (option.checked) actions.setDoorMode(option.value);
    });
  }
  $('openSettings').addEventListener('click', () => modal('settings'));
  $('resetView').addEventListener('click', () => {
    if (actions.jump(1, FLOORS[0].views[0])) $('guide').close();
  });
  document.querySelectorAll('[data-close]').forEach(btn => btn.addEventListener('click', () => btn.closest('dialog').close()));
  $('cadMode').addEventListener('click', () => { cad = !cad; drawGuide(); });
  $('structureLevel').addEventListener('change', event => {
    displayed = event.target.value === '' ? currentFloor || 1 : Number(event.target.value);
    drawGuide();
  });
  enter.addEventListener('click', () => actions.enter());
  $('interact').addEventListener('click', () => selected && actions.activate(selected));
  applyLanguage();

  return {
    modalOpen: () => Boolean(selectDialog()),
    ready() {
      isReady = true;
      const label = document.createElement('span');
      label.dataset.i18n = 'enterScene';
      label.textContent = text('enterScene', language);
      enter.replaceChildren(label, createIcon('arrow-up-right'));
      enter.disabled = $('coverGuide').disabled = false;
      $('coverHint').textContent = language === 'en'
        ? `${GRID_SPAN.toFixed(3)} m grid calibration · B1 and 1–3F in use`
        : `${GRID_SPAN.toFixed(3)} m 轴网校准 · B1、1–3F 可漫游`;
    },
    start() { $('cover').hidden = true; $('hud').hidden = false; $('overviewControl').hidden = false; },
    guide,
    overview(floor) { overviewFloor = floor; renderOverview(); },
    closeGuide() { $('guide').close(); },
    elevator,
    examine,
    toast,
    streaming,
    prompt(target) {
      selected = target;
      $('interact').hidden = !target;
      if (target) $('interactText').textContent = displayName(target.label, language);
    },
    location(floor, wing, room, pos, yaw, area) {
      currentFloor = floor.structure ? floor.id : Math.min(3, Math.max(1, floor.id));
      location = pos;
      look = yaw;
      lastLocation = [floor, wing, room, pos, yaw, area];
      renderLocation(...lastLocation);
    },
    resize() { if ($('guide').open) drawGuide(); },
  };
}
