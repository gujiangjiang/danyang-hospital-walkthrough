import { FLOORS, GRID_SPAN, MAP_VIEW } from './plan.js';

const $ = id => document.getElementById(id);
const selectDialog = () => document.querySelector('dialog[open]');
const levels = ['一层', '二层', '三层'];

function mapPainter(canvas, detailed = false) {
  let cached;
  const buffer = document.createElement('canvas');
  const draw = (floor, position, yaw, source = false) => {
    const w = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2));
    const h = Math.round(canvas.clientHeight * Math.min(devicePixelRatio, 2));
    if (!w || !h) return;
    const key = `${floor.id}/${w}/${h}/${source}`;
    const [x0, z0, width, height] = MAP_VIEW;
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
      floor.slab.forEach(p => polygon(p, detailed ? '#e4ebdd' : '#48695b', detailed ? '#a6bca8' : '#7caa92'));
      if (source) {
        edges(floor.reference.walls, '#687a6a80', .8);
        edges(floor.reference.glass, '#3b8a997f', .9);
        edges(floor.reference.doors, '#a4714c8a', .85);
      }
      floor.walls.forEach(p => polygon(p, source ? '#4b81598c' : detailed ? '#516a5c' : '#c5d3b9'));
      floor.columns.forEach(p => polygon(p, detailed ? '#3a5e51' : '#dde4d1'));
      (floor.partitions || []).forEach(p => polygon(p, detailed ? '#6c8375' : '#bac9b2'));
      (floor.glassPartitions || []).forEach(p => polygon(p, detailed ? '#459e8b' : '#9fe8d4'));
      edges(floor.windows.map(p => [p.a, p.b]), detailed ? '#359585' : '#97daca', detailed ? 1.7 : 1.1);
      edges(floor.doors.map(p => [p.a, p.b]), detailed ? '#ad7f5e' : '#c2b191', detailed ? 1.3 : .75);
      edges((floor.passages || []).map(p => [p.a, p.b]), detailed ? '#b7a389' : '#b5bb9c', 1);
      for (const lift of floor.lifts) {
        const [a, b, c, d] = lift.bounds;
        polygon([[[a, b], [c, b], [c, d], [a, d]]], detailed ? '#796889' : '#c4acc8');
      }
      if (detailed) {
        const fontSize = Math.max(11, Math.min(17, w * .022));
        g.font = `700 ${fontSize}px system-ui, sans-serif`;
        g.textBaseline = 'middle';
        g.textAlign = 'center';
        floor.views.forEach((p, i) => {
          g.beginPath();
          g.arc(x(p.x), z(p.z), fontSize * .66, 0, Math.PI * 2);
          g.fillStyle = '#a65e43';
          g.fill();
          g.fillStyle = '#fff8ee';
          g.fillText(String(i + 1), x(p.x), z(p.z));
        });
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
  };
  return draw;
}

export function addUI(actions) {
  const mini = mapPainter($('miniCanvas'));
  const map = mapPainter($('planCanvas'), true);
  const enter = $('enter');
  let displayed = 1, cad = false, car = null, selected = null;
  let currentFloor = 1, location, look = 0, toastTimer;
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

  function guide(floor = currentFloor) {
    displayed = floor;
    modal('guide');
    drawGuide();
  }

  function drawGuide() {
    const f = FLOORS[displayed - 1];
    $('guideLevel').textContent = `${displayed}F  ${f.title}`;
    $('guideSource').textContent = `${f.source}  /  1:100 原图`;
    $('cadMode').setAttribute('aria-pressed', String(cad));
    $('guideTabs').replaceChildren(...FLOORS.map(v => {
      const button = document.createElement('button');
      const number = document.createElement('span');
      number.textContent = `${v.id}F`;
      button.type = 'button';
      button.classList.toggle('active', v.id === displayed);
      button.setAttribute('aria-pressed', String(v.id === displayed));
      button.append(number, levels[v.id - 1]);
      button.addEventListener('click', () => { displayed = v.id; drawGuide(); });
      return button;
    }));
    $('viewList').replaceChildren(...f.views.map((view, i) => {
      const item = document.createElement('button');
      const index = document.createElement('span');
      const label = document.createElement('span');
      const name = document.createElement('strong');
      const description = document.createElement('small');
      const arrow = document.createElement('b');
      index.className = 'view-number';
      index.textContent = String(i + 1).padStart(2, '0');
      name.textContent = view.name;
      description.textContent = view.detail;
      arrow.textContent = '↗';
      arrow.setAttribute('aria-hidden', 'true');
      label.append(name, description);
      item.append(index, label, arrow);
      item.addEventListener('click', () => {
        if (!actions.jump(f.id, view)) return;
        $('guide').close();
        toast(`${f.id}F · ${view.name}`);
      });
      return item;
    }));
    map(f, displayed === currentFloor ? location : null, look, cad);
  }

  function elevator(activeCar) {
    car = activeCar;
    $('liftSubtitle').textContent = `${car.id} · ${car.name} ｜ 当前停靠 ${car.floor}F`;
    $('liftMessage').textContent = '轿厢停稳并开门后可走出。';
    $('liftButtons').replaceChildren(...Array.from({ length: 15 }, (_, i) => {
      const floor = i + 1;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = `${floor}F`;
      btn.setAttribute('aria-current', String(floor === car.floor));
      if (floor > 3) {
        btn.setAttribute('aria-disabled', 'true');
        btn.setAttribute('aria-label', `${floor}F 预留锁定`);
        const lock = document.createElement('small');
        lock.textContent = '▣';
        lock.setAttribute('aria-hidden', 'true');
        btn.append(lock);
      }
      btn.addEventListener('click', () => {
        if (floor > 3) {
          $('liftMessage').textContent = `${floor}F 为内科标准病房预留层，电梯门保持锁定。`;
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
  $('showHelp').addEventListener('click', () => modal('help'));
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
  enter.addEventListener('click', () => actions.enter());
  $('interact').addEventListener('click', () => selected && actions.activate(selected));

  return {
    modalOpen: () => Boolean(selectDialog()),
    ready() {
      enter.replaceChildren('进入三维漫游 ', Object.assign(document.createElement('span'), { textContent: '↗' }));
      enter.disabled = $('coverGuide').disabled = false;
      $('coverHint').textContent = `${GRID_SPAN.toFixed(3)} m 轴网校准 · 1–3F 可步行与乘梯`;
    },
    start() { $('cover').hidden = true; $('hud').hidden = false; },
    guide,
    closeGuide() { $('guide').close(); },
    elevator,
    examine,
    toast,
    prompt(target) {
      selected = target;
      $('interact').hidden = !target;
      if (target) $('interactText').textContent = target.label;
    },
    location(floor, wing, room, pos, yaw) {
      currentFloor = floor.id;
      location = pos;
      look = yaw;
      const number = `${floor.id}F`;
      $('levelBadge').textContent = number;
      $('wingText').textContent = wing;
      $('roomText').textContent = room;
      $('miniLevel').textContent = `0${floor.id} / 03`;
      $('floorText').textContent = `${floor.y === 0 ? '±0.000' : `+${floor.y.toFixed(3)}`} m · ${levels[floor.id - 1]}`;
      mini(floor, pos, yaw);
    },
    resize() { if ($('guide').open) drawGuide(); },
  };
}
