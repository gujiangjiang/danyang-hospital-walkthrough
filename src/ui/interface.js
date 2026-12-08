import { FLOORS, FRAME_FLOORS, GRID_SPAN, MAP_VIEW, floorLabel } from '../data/plan.js';
import { displayName, floorTitle, initialLanguage, LANGUAGE_KEY, text } from './i18n.js';
import { createIcon } from './icons.js';
import { outdoorSurfaces } from '../scene/spatial/outdoor-surfaces.js';

const $ = id => document.getElementById(id);
const selectDialog = () => document.querySelector('dialog[open]');
const levels = ['一层', '二层', '三层'];

function placeMapPoints(anchors, width, height) {
  const radius = 12, spacing = 2 * radius;
  const slots = [], points = [];
  for (let y = radius; y <= height - radius; y += spacing) {
    for (let x = radius; x <= width - radius; x += spacing) slots.push([x, y]);
  }
  const available = ([x, y]) => points.every(p => Math.hypot(p.x - x, p.y - y) >= spacing);
  for (const [anchorX, anchorY] of anchors) {
    const anchor = [Math.max(radius, Math.min(width - radius, anchorX)), Math.max(radius, Math.min(height - radius, anchorY))];
    let position = anchor;
    if (!available(anchor)) {
      let best = Infinity;
      for (const slot of slots) {
        const distance = Math.hypot(slot[0] - anchorX, slot[1] - anchorY);
        if (distance >= best || !available(slot)) continue;
        best = distance;
        position = slot;
      }
    }
    points.push({ x: position[0], y: position[1], anchorX, anchorY });
  }
  return points;
}

function mapPainter(canvas, detailed = false) {
  let cached;
  const buffer = document.createElement('canvas');
  const draw = (floor, position, yaw, source = false) => {
    const cssWidth = canvas.clientWidth, cssHeight = canvas.clientHeight;
    const w = Math.round(cssWidth * Math.min(devicePixelRatio, 2));
    const h = Math.round(cssHeight * Math.min(devicePixelRatio, 2));
    if (!w || !h) return;
    const key = `${floor.id}/${w}/${h}/${source}`;
    const [x0, z0, width, baseHeight] = MAP_VIEW;
    const height = detailed ? Math.max(baseHeight, ...floor.views.map(view => view.z - z0 + 2.1)) : baseHeight;
    const pad = detailed ? 12 : 6;
    const scale = Math.min((w - 2 * pad) / width, (h - 2 * pad) / height);
    const x = a => (a - x0 - width / 2) * scale + w / 2;
    const z = b => (b - z0 - height / 2) * scale + h / 2 - (detailed ? 4 : 0);
    if (key !== cached) {
      cached = key;
      canvas.width = buffer.width = w;
      canvas.height = buffer.height = h;
      const g = buffer.getContext('2d');
      const path = (ring, close = true) => {
        ring.forEach(([a, b], i) => i ? g.lineTo(x(a), z(b)) : g.moveTo(x(a), z(b)));
        if (close) g.closePath();
      };
      const polygon = (poly, color, stroke) => {
        g.beginPath();
        poly.forEach(ring => path(ring));
        g.fillStyle = color;
        g.fill('evenodd');
        if (stroke) { g.strokeStyle = stroke; g.stroke(); }
      };
      const edges = (items, color, weight) => {
        g.beginPath();
        items.forEach(edge => path(edge, false));
        g.strokeStyle = color;
        g.lineWidth = weight;
        g.stroke();
      };
      g.fillStyle = detailed ? '#f3f5eb' : '#253e35';
      g.fillRect(0, 0, w, h);
      const grid = [];
      for (let xi = 0; xi <= 65; xi += 5) grid.push([[xi, -1.5], [xi, 45.6]]);
      for (let zi = 0; zi <= 45; zi += 5) grid.push([[-2, zi], [66.2, zi]]);
      edges(grid, detailed ? '#e2e9dd' : '#455e51', .7);
      g.lineWidth = .8;
      outdoorSurfaces(floor).forEach(({ polygon: p }) => polygon(p,
        detailed ? '#d4d4c2' : '#677c65', detailed ? '#9d9e8c' : '#9bac84'));
      floor.slab.forEach(p => polygon(p, detailed ? '#e4ebdd' : '#48695b', detailed ? '#a6bca8' : '#7caa92'));
      (floor.exteriorCanopies ?? []).forEach(canopy => polygon(canopy.deck,
        detailed ? '#dce4d4' : '#5b775e', detailed ? '#9caf98' : '#91ad83'));
      if (source) {
        edges((floor.exteriorAccess ?? []).flatMap(access => access.reference), '#a4714c8a', .85);
        edges((floor.exteriorCanopies ?? []).flatMap(canopy => canopy.reference), '#a4714c8a', .85);
        edges(floor.reference.walls, '#687a6a80', .8);
        edges(floor.reference.glass, '#3b8a997f', .9);
        edges(floor.reference.doors, '#a4714c8a', .85);
      }
      floor.walls.forEach(p => polygon(p, source ? '#4b81598c' : detailed ? '#516a5c' : '#c5d3b9'));
      floor.columns.forEach((p, i) => {
        if (source || !floor.canopyColumnIndices?.includes(i)) polygon(p, detailed ? '#3a5e51' : '#dde4d1');
      });
      (floor.exteriorCanopies ?? []).flatMap(canopy => canopy.columns)
        .forEach(p => polygon(p, detailed ? '#3a5e51' : '#dde4d1'));
      (floor.partitions || []).forEach(p => polygon(p, detailed ? '#6c8375' : '#bac9b2'));
      (floor.glassPartitions || []).forEach(p => polygon(p, detailed ? '#459e8b' : '#9fe8d4'));
      edges(floor.windows.map(p => [p.a, p.b]),
      detailed ? '#359585' : '#97daca', detailed ? 1.7 : 1.1);
      edges(floor.doors.map(p => [p.a, p.b]), detailed ? '#ad7f5e' : '#c2b191', detailed ? 1.3 : .75);
      for (const shaft of floor.districts.filter(r => r.kind === 'shaft' && r.poly)) {
        polygon(shaft.poly, detailed ? '#b4b9ae' : '#758679');
        if (detailed) {
          g.save();
          g.fillStyle = '#344d43'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.font = `${Math.max(8, Math.min(11, scale * .8))}px sans-serif`;
          g.fillText(shaft.sourceLabel === '设井' ? '设井' : shaft.name, x(shaft.x), z(shaft.z));
          g.restore();
        }
      }
      edges((floor.passages || []).map(p => [p.a, p.b]), detailed ? '#b7a389' : '#b5bb9c', 1);
      for (const lift of floor.lifts) {
        const [a, b, c, d] = lift.bounds;
        polygon([[[a, b], [c, b], [c, d], [a, d]]], detailed ? '#796889' : '#c4acc8');
      }
      if (floor.structure) {
        g.fillStyle = '#344d43';
        g.font = '11px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        for (const stair of floor.stairs) {
          const [a, b, c, d] = stair.bounds;
          g.strokeStyle = '#667d73';
          g.strokeRect(x(a), z(b), (c - a) * scale, (d - b) * scale);
          if (detailed) g.fillText(stair.id, x((a + c) / 2), z((b + d) / 2));
        }
        if (detailed) for (const [index, room] of floor.districts.entries())
          g.fillText(String(index + 1), x(room.x), z(room.z));
      }
      if (detailed) {
        const fontSize = Math.max(11, Math.min(17, w * .022));
        g.textBaseline = 'middle';
        g.textAlign = 'left';
        g.font = `${fontSize * .85}px ui-monospace, monospace`;
        g.fillStyle = '#416455';
        g.fillText('10 m', x(.3), z(46.35));
        edges([[[.3, 45.2], [10.3, 45.2]], [[.3, 44.9], [.3, 45.5]], [[10.3, 44.9], [10.3, 45.5]]], '#416455', 1.25);
      }
    }
    const screen = canvas.getContext('2d');
    screen.drawImage(buffer, 0, 0);
    if (position) {
      screen.save();
      screen.translate(x(position.x), z(position.z));
      screen.rotate(-yaw);
      const size = detailed ? 8.5 : 5.7;
      screen.beginPath();
      screen.moveTo(0, -size * 1.42);
      screen.lineTo(size * .8, size * .83);
      screen.lineTo(0, size * .47);
      screen.lineTo(-size * .8, size * .83);
      screen.closePath();
      screen.fillStyle = detailed ? '#216c4b' : '#d6fa98';
      screen.strokeStyle = detailed ? '#f3f6ee' : '#1b372a';
      screen.lineWidth = 1.6;
      screen.stroke();
      screen.fill();
      screen.restore();
    }
    if (detailed) {
      const scaleX = w / cssWidth, scaleY = h / cssHeight;
      const anchors = floor.views.map(p => [x(p.x) / scaleX, z(p.z) / scaleY]);
      const points = placeMapPoints(anchors, cssWidth, cssHeight);
      screen.save();
      screen.scale(scaleX, scaleY);
      screen.strokeStyle = '#a65e43';
      screen.lineWidth = .8;
      for (const point of points) {
        if (Math.hypot(point.x - point.anchorX, point.y - point.anchorY) <= 12) continue;
        screen.beginPath();
        screen.moveTo(point.anchorX, point.anchorY);
        screen.lineTo(point.x, point.y);
        screen.stroke();
      }
      screen.restore();
      return points;
    }
  };
  return draw;
}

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

  function renderLocation(floor, wing, room, pos, yaw) {
    const reserved = !floor.structure && (floor.id === 0 || floor.id === 4);
    const levelName = floor.structure ? text('structureFloors', language) : reserved ? `${floorLabel(floor.id)} 预留楼梯间`
      : language === 'en' ? `Floor ${floor.id}` : levels[floor.id - 1];
    const floorValue = floor.y === 0 ? '±0.000' : `${floor.y > 0 ? '+' : ''}${floor.y.toFixed(3)}`;
    $('levelBadge').textContent = floorLabel(floor.id);
    $('wingText').textContent = displayName(wing, language);
    $('roomText').textContent = displayName(room, language);
    $('miniLevel').textContent = floor.structure ? floorLabel(floor.id) : reserved ? '楼梯间 · 预留' : `0${floor.id} / 03`;
    $('floorText').textContent = `${floorValue} m · ${levelName}`;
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
    $('liftMessage').textContent = language === 'en' ? 'Exit after the elevator stops and the doors open.' : '轿厢停稳并开门后可走出。';
    $('liftButtons').replaceChildren(...Array.from({ length: 17 }, (_, floor) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const label = floorLabel(floor), serves = car.stops.includes(floor), enabled = car.canRide(floor);
      btn.textContent = label;
      btn.dataset.floor = floor;
      btn.setAttribute('aria-current', String(floor === car.floor));
      if (!enabled) {
        btn.setAttribute('aria-disabled', 'true');
        btn.setAttribute('aria-label', language === 'en' ? `${label} ${serves ? 'reserved and locked' : 'not served'}`
          : `${label} ${serves ? '预留锁定' : '不停靠'}`);
        const lock = document.createElement('small');
        lock.className = 'lift-lock';
        lock.append(createIcon('lock'));
        lock.setAttribute('aria-hidden', 'true');
        btn.append(lock);
      }
      btn.addEventListener('click', () => {
        if (!enabled) {
          $('liftMessage').textContent = language === 'en'
            ? serves ? `${label} is a structural preview.` : `This elevator does not serve ${label}.`
            : serves ? `${label} 目前为框架预览。` : `本电梯不停靠 ${label}。`;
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
    location(floor, wing, room, pos, yaw) {
      currentFloor = floor.structure ? floor.id : Math.min(3, Math.max(1, floor.id));
      location = pos;
      look = yaw;
      lastLocation = [floor, wing, room, pos, yaw];
      renderLocation(...lastLocation);
    },
    resize() { if ($('guide').open) drawGuide(); },
  };
}
