'use strict';

const $ = (id) => document.getElementById(id);
const all = (selector) => document.querySelectorAll(selector);
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const icons = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  bookmark: 'M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1z',
  undo: 'M3 11l5-5M3 11l5 5M3 11h11a6 6 0 0 1 6 6v1',
  redo: 'M21 11l-5-5m5 5-5 5m5-5H10a6 6 0 0 0-6 6v1',
  help: 'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0 M9 9a3 3 0 1 1 4.5 2.6Q12 12.4 12 14m0 3v.2',
  link: 'M10 13.5a4.8 4.8 0 0 0 7.3.2l3-3a5 5 0 0 0-7-7l-1.6 1.6M14 10.5a4.8 4.8 0 0 0-7.3-.2l-3 3a5 5 0 0 0 7 7l1.6-1.6',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
  down: 'M6 9l6 6 6-6',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  target:
    'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0M12 2v4m0 12v4M2 12h4m12 0h4m-12 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  movie: 'M3 5h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM16 10l6-4v12l-6-4z',
  swap: 'M3 8h18l-4-4M21 16H3l4 4',
  play: 'M6 4q0-1.5 1.5-.7l13 8q1 .7 0 1.4l-13 8Q6 21.5 6 20z',
  pause: 'M7 4h3v16H7zm7 0h3v16h-3z',
  expand: 'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
  shrink: 'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5',
  sliders:
    'M3 6h4m4 0h10M3 12h11m4 0h3M3 18h6m4 0h8M7 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m7 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m-5 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  layers: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  reset: 'M3 4v6h6M3 10a9 9 0 1 1 .6 6',
  orbit: 'M12 2a10 10 0 1 0 .01 0M3 5q0-4 7 0t11 12q2 6-6 2T3 5M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  palette:
    'M12 2a10 10 0 1 0 0 20c4 0-1-5 3-6h2a5 5 0 0 0 5-5c0-5-5-9-10-9zM6 12v.5M9 7v.5M14 6.5V7M18 10v.5',
  x: 'M6 6l12 12M6 18 18 6',
};
const svg = (key) =>
  `<svg aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="${icons[key]}"/></svg>`;
all('[data-icon]').forEach((el) => (el.innerHTML = svg(el.dataset.icon)));

const palettes = {
  Nebula: '090a14 11122a 211e5b 3f46ab 8d7aff 8cceff ff9564 fff3d8',
  Lagoon: '03070e 07152a 132753 21448a 257eb5 48dcd6 f5bc88 fff9de',
  Ember: '0b0611 260e26 631734 a33542 f7643e ffad48 ffe681 fffbea',
  Aurora: '020811 042832 0a515b 0b908f 66e0a1 b7ffd3 8b9bff fdebff',
  Blossom: '0d0618 25122e 652363 b14391 fc7196 fba79c ffe0ad fffdf7',
  Silver: '040509 161920 343943 575e69 878d97 b1b8c2 e2e4e6 ffffff',
  Classic: 'ff0000 ffff00 00ff00 00ffff 0000ff ff00ff ff0000 ff7f00',
};
for (const name in palettes) palettes[name] = palettes[name].split(' ');
const gradient = (name) => 'linear-gradient(90deg,#' + palettes[name].join(',#') + ')';
const defaults = {
  name: 'Astral Bloom',
  shape: 'tetrahedron',
  core: true,
  dimension: 3,
  wScale: 0.19,
  vScale: 0.105,
  normalizeForce: true,
  force: 5,
  pitch: 0,
  yaw: 0,
  iter: 64,
  scale: 0.448,
  dens: 0.075,
  speed: 0,
  escape: 1,
  palette: 'Nebula',
  cf: 0.54,
  ph: 1.55,
  contract: 1.55,
  brightness: 1,
  sat: 1,
  grayscale: false,
  field: 0,
  split: 0.5,
  locked: true,
  filter: 0.62,
  samples: 16,
  res: 1,
  projection: 1,
  angle: 45,
  precision: 0,
  zoom: 1,
  panX: 0,
  panY: 0,
  zoomSpeed: 0.15,
  zoomDirection: false,
  centerZoom: false,
};
const classic = {
  name: 'Original',
  angle: 0,
  scale: 0,
  dens: 0.06940734641,
  cf: 0.395,
  ph: 2.748,
  palette: 'Classic',
  grayscale: true,
  contract: 2,
  brightness: 1.1,
  field: 1,
  samples: 4,
};
// A nonzero root of both sines keeps the origin's fine structure visible
// even when all absolute pixel coordinates round to exactly the same double.
const piCenter = '3.141592653589793238462643383279502884197169399375';
const presets = [
  defaults,
  {
    name: 'Blue Lace',
    palette: 'Lagoon',
    scale: 0.08,
    angle: 0,
    dens: 0.079,
    cf: 0.375,
    ph: 4.15,
    filter: 1.05,
    contract: 1.25,
    projection: 0,
    zoom: 1.28,
  },
  {
    name: 'Solar Flare',
    palette: 'Ember',
    scale: 0.54,
    dens: 0.069,
    angle: 0,
    ph: 4.42,
    cf: 0.375,
    filter: 1.4,
    contract: 1.2,
  },
  {
    name: 'Tidal Glass',
    palette: 'Aurora',
    scale: 0.175,
    dens: 0.084,
    ph: 4.56,
    cf: 0.375,
    filter: 1.55,
    contract: 1.12,
  },
  {
    name: 'Wild Orchid',
    palette: 'Blossom',
    angle: 0,
    dens: 0.0694,
    scale: 0,
    speed: 0.024,
    cf: 0.45,
    ph: 4.2,
    contract: 1.3,
  },
  classic,
  {
    name: 'Blue Rift',
    palette: 'Lagoon',
    scale: 0.08,
    angle: 45,
    dens: 0.079,
    projection: 1,
    zoom: 1e8,
    panX: piCenter,
    panY: piCenter,
    iter: 128,
    cf: 1.36,
    ph: 5.92,
    contract: 1.12,
    filter: 1.15,
    samples: 8,
  },
  {
    name: 'Ember Veil',
    palette: 'Ember',
    scale: 0,
    angle: 0,
    dens: 0.079,
    projection: 1,
    zoom: 1e18,
    panX: piCenter,
    panY: piCenter,
    iter: 192,
    cf: 1.85,
    ph: 1,
    contract: 1.12,
    filter: 1,
    samples: 8,
  },
  {
    name: 'Prism',
    shape: 'triangle',
    core: true,
    palette: 'Ember',
    scale: 0.54,
    dens: 0.069,
    angle: 0,
    pitch: 33,
    yaw: 55,
    speed: 0.01,
    ph: 4.42,
    cf: 0.375,
    filter: 1.4,
    contract: 1.2,
    zoom: 1.45,
    samples: 4,
  },
  {
    name: 'Pentagonal Tide',
    shape: 'pentagon',
    core: true,
    palette: 'Lagoon',
    scale: 0.08,
    angle: 0,
    dens: 0.079,
    cf: 0.375,
    ph: 4.15,
    filter: 1.05,
    contract: 1.25,
    zoom: 1.55,
    pitch: 24,
    yaw: 31,
    samples: 4,
  },
].map((s) => ({ ...defaults, ...s }));

// [caption, slider min, slider max, step, displayed decimals, optional typed limits]
const controls = {
  iter: ['Iterations', 4, 256, 1, 0, 1, 512],
  scale: ['Center Z', -1, 1, 0.00001, 5, -10000, 10000],
  force: ['Force multiplier', 0, 12, 0.001, 4, -100, 100],
  pitch: ['Pitch (°)', -180, 180, 0.1, 2],
  yaw: ['Yaw (°)', -180, 180, 0.1, 2],
  wScale: ['W scale', -1, 1, 0.00001, 5, -2, 2],
  vScale: ['V scale', -1, 1, 0.00001, 5, -2, 2],
  dens: ['Density', 0, 0.2, 0.00001, 5, -Math.PI, Math.PI],
  speed: ['Initial speed', 0, 0.35, 0.00001, 5, -2, 2],
  cf: ['Frequency', 0, 2, 0.001, 3, 0, 10],
  ph: ['Phase', 0, 6.284, 0.001, 3],
  contract: ['Contrast', 0.1, 3, 0.01, 2, 0.001, 4],
  brightness: ['Brightness', 0, 2, 0.01, 2, 0, 4],
  sat: ['Saturation', 0, 1, 0.01, 2],
  escape: ['Escape speed', 0.2, 2, 0.001, 3, 0.01, 10],
  filter: ['Footprint', 0, 3, 0.01, 2, 0, 10],
  angle: ['Roll (°)', -180, 180, 0.1, 2],
  zoomSpeed: ['Zoom rate', 0.01, 1, 0.01, 2],
};
const groups = {
  physics: [
    'shape',
    'core',
    'dimension',
    'normalizeForce',
    'force',
    'iter',
    'scale',
    'wScale',
    'vScale',
    'dens',
    'speed',
  ],
  color: ['palette', 'cf', 'ph', 'contract', 'brightness', 'sat', 'grayscale'],
  camera: [
    'pitch',
    'yaw',
    'angle',
    'zoomSpeed',
    'zoomDirection',
    'centerZoom',
    'projection',
    'panX',
    'panY',
    'zoom',
  ],
  quality: ['precision', 'split', 'locked', 'filter', 'escape', 'field', 'samples', 'res'],
};
const fields = [
  'Fade trajectories as their spread grows beyond the pixel footprint. Higher values smooth more detail.',
  'Count whole steps before a body exceeds the speed limit. Late counts can diverge. Shift-click to check one point at higher precision.',
  'Emphasize close passes of the first vertex to the origin, weighted by the filtered lifetime.',
  'Show the highest speed reached by any body, weighted by the filtered lifetime.',
  'Drag the divider to compare raw counts on the left with filtered lifetimes on the right. Shift-click to check a point. PNGs include both fields.',
];
const extraLimits = {
  dimension: [2, 5],
  precision: [0, 3],
  zoom: [0.01, MAX_ZOOM],
  scale: [-10000, 10000],
  panX: [-10000, 10000],
  panY: [-10000, 10000],
  projection: [0, 1],
  field: [0, 4],
  split: [0.05, 0.95],
  samples: [1, 128],
  res: [0.01, 1],
};
function normalized(input) {
  const clean = { ...defaults };
  for (const [k, v] of Object.entries(defaults)) {
    if (!Object.hasOwn(input, k)) continue;
    const raw = input[k];
    if (k === 'panX' || k === 'panY' || k === 'scale') {
      if (Number.isFinite(+raw)) clean[k] = coordinate(raw);
    } else if (k === 'shape') {
      if (Object.hasOwn(solids, raw)) clean.shape = raw;
    } else if (k === 'palette') {
      if (Object.hasOwn(palettes, raw)) clean[k] = raw;
    } else if (k === 'name') clean.name = String(raw).slice(0, 40) || 'Custom';
    else if (typeof v === 'boolean') clean[k] = raw === true || raw === '1';
    else if (raw !== '' && Number.isFinite(+raw)) {
      const [, min, max, , digits, lo = min, hi = max] = controls[k] || [];
      const [l, h] = extraLimits[k] || [lo, hi];
      const x = clamp(+raw, l, h);
      clean[k] =
        digits === 0 || ['field', 'samples', 'projection', 'precision', 'dimension'].includes(k)
          ? Math.round(x)
          : x;
    }
  }
  if (!clean.normalizeForce && !Object.hasOwn(input, 'force')) clean.force = 1;
  return clean;
}
function readURL() {
  const q = Object.fromEntries(new URLSearchParams(location.search));
  const scene = presets.find((p) => p.name === q.scene);
  if (scene)
    return normalized({ ...scene, ...q, force: q.force ?? (q.normalizeForce === '0' ? 1 : scene.force) });
  if (
    q.v === '2' ||
    q.shape ||
    q.dimension ||
    q.force ||
    q.pitch ||
    q.yaw ||
    !Object.keys(q).some((k) => Object.hasOwn(defaults, k) || k === 'antialiasing')
  )
    return normalized(q);
  const old = normalized({ ...classic, ...q });
  old.projection = old.zoom > 1 && old.panX ** 2 + old.panY ** 2 < 3.14 ? 0 : 1;
  old.samples = q.antialiasing === '0' ? 1 : 4;
  return old;
}
function viewURL() {
  const url = new URL(location.href);
  url.hash = '';
  url.search = '?v=2';
  for (const [k, v] of Object.entries(state)) url.searchParams.set(k, typeof v === 'boolean' ? +v : v);
  return url.href;
}

let state = readURL();
const back = [],
  forward = [];
let lastAction = '',
  lastWhen = 0;
function remember(key = '') {
  const now = performance.now();
  if (!key || key !== lastAction || now - lastWhen > 550) {
    back.push({ ...state });
    if (back.length > 100) back.shift();
  }
  forward.length = 0;
  lastAction = key;
  lastWhen = now;
}
function restore(from, to) {
  if (!from.length) return;
  stop();
  lastAction = '';
  to.push(state);
  state = from.pop();
  refresh();
}
function edit(patch, key = '', preview = false) {
  remember(key);
  Object.assign(state, patch);
  refresh(preview);
}
function setScene(scene) {
  stop();
  remember();
  state = normalized(scene);
  refresh();
  $('dialog').close();
}
function displayNumber(k) {
  const precision = controls[k][4];
  const row = $(k);
  row.value = state[k];
  const pct = (+row.value - row.min) / (row.max - row.min);
  row.style.setProperty('--at', 100 * pct + '%');
  const box = $(k + 'Value');
  if (document.activeElement !== box) box.value = Number(state[k]).toFixed(precision);
}
for (const group of all('[data-controls]')) {
  for (const k of group.dataset.controls.split(' ')) {
    const [title, min, max, step, , lo = min, hi = max] = controls[k];
    const div = document.createElement('div');
    div.className = 'control';
    div.innerHTML = `<div class="row"><label for="${k}">${title}</label>
      <input id="${k}Value" aria-label="${title} value" title="Enter a value between ${lo} and ${hi}" type="number" step="${step}" min="${lo}" max="${hi}"></div>
      <input id="${k}" type="range" min="${min}" max="${max}" step="${step}">`;
    group.append(div);
    const slider = $(k),
      number = $(k + 'Value');
    slider.oninput = () => edit({ [k]: +slider.value }, k, true);
    slider.onchange = () => {
      lastAction = '';
      invalidate();
    };
    number.onfocus = () => {
      number.value = state[k];
      number.select();
    };
    number.onkeydown = (e) => {
      if (e.key === 'Escape') number.value = state[k];
      if (['Enter', 'Escape'].includes(e.key)) number.blur();
    };
    number.onchange = () => {
      if (number.value !== '' && +number.value !== state[k])
        edit({ [k]: normalized({ [k]: number.value })[k] });
    };
    number.onblur = () => requestAnimationFrame(() => displayNumber(k));
  }
}
function options(k, values) {
  for (const [v, label] of values) $(k).add(new Option(label, v));
}
for (const planar of [true, false]) {
  const group = document.createElement('optgroup');
  group.label = planar ? 'Planar polygons' : 'Platonic solids';
  for (const [shape, vertices] of Object.entries(solids)) {
    if (Object.hasOwn(polygons, shape) !== planar) continue;
    for (const core of [false, true]) {
      const label = shape[0].toUpperCase() + shape.slice(1) + (core ? ' + core' : '');
      group.append(new Option(label + ' · ' + (vertices.length + Number(core)), shape + (core ? '+' : '')));
    }
  }
  $('system').append(group);
}
$('unitForce').onclick = () => edit({ force: state.normalizeForce ? systemSpec(state).count : 1 });
$('system').onchange = () => {
  const value = $('system').value;
  edit({ shape: value.replace('+', ''), core: value.endsWith('+') }, '', true);
};
options(
  'dimension',
  [2, 3, 4, 5].map((d) => [d, d + 'D']),
);
options(
  'samples',
  [1, 4, 8, 16, 32, 64, 128].map((v) => [v, v + '×' + (v === 1 ? ' · Single sample' : '')]),
);
options('res', [
  [1, '100% · Device resolution'],
  [0.75, '75%'],
  [0.5, '50%'],
  [0.25, '25%'],
]);
for (const k of [
  'dimension',
  'normalizeForce',
  'field',
  'precision',
  'projection',
  'samples',
  'res',
  'locked',
  'grayscale',
  'centerZoom',
  'zoomDirection',
]) {
  const el = $(k);
  el.onchange = () =>
    edit({
      [k]:
        el.type === 'checkbox'
          ? el.checked
          : ['field', 'projection', 'precision'].includes(k)
            ? el.selectedIndex
            : +el.value,
    });
}
for (const button of all('[data-reset]'))
  button.onclick = () => {
    const keys = groups[button.dataset.reset];
    const preset = [...presets, ...saved()].find((p) => p.name === state.name) ?? defaults;
    if (keys.includes('zoom')) stop();
    edit(Object.fromEntries(keys.map((k) => [k, preset[k]])));
  };
for (const [tab, id] of [
  ['design', 'parameters'],
  ['slice', 'planePanel'],
  ['render', 'settings'],
]) {
  $(tab).onclick = () => {
    for (const button of all('nav button')) button.setAttribute('aria-pressed', button.id === tab);
    for (const section of all('aside .scroll')) section.hidden = section.id !== id;
    if (tab === 'slice') drawSlice();
  };
}
$('mobile').onclick = () => document.body.classList.toggle('closed');
$('undo').onclick = () => restore(back, forward);
$('redo').onclick = () => restore(forward, back);
function splitInfo() {
  $('comparison').style.left = state.split * 100 + '%';
  $('grip').setAttribute('aria-valuenow', Math.round(state.split * 100));
}
$('grip').onpointerdown = (e) => {
  remember();
  $('grip').setPointerCapture(e.pointerId);
};
$('grip').onpointermove = (e) => {
  if (!$('grip').hasPointerCapture(e.pointerId)) return;
  const box = canvas.getBoundingClientRect();
  state.split = clamp((e.clientX - box.x) / box.width, 0.05, 0.95);
  splitInfo();
  cameraInfo();
  invalidate(true);
};
$('grip').onlostpointercapture = () => invalidate();
$('grip').onkeydown = (e) => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    edit({ split: clamp(state.split + (e.key === 'ArrowRight' ? 0.01 : -0.01), 0.05, 0.95) }, 'split');
  }
};
function cameraInfo() {
  const z = state.zoom;
  $('zoom').textContent =
    (z >= 1e6 ? z.toExponential(2).replace('e+', 'e') : z.toFixed(z >= 100 ? 0 : 2)) + '×';
  const display = (x) => (z > 1e6 ? String(x) : Number(x).toFixed(8));
  const coords =
    'X   ' +
    display(state.panX) +
    '\nY   ' +
    display(state.panY) +
    (state.dimension > 2 ? '\nZ   ' + display(state.scale) : '');
  $('coords').textContent = $('planeCenter').textContent = coords;
  displayNumber('scale');
  if (!$('planePanel').hidden) drawSlice();
  $('undo').disabled = !back.length;
  $('redo').disabled = !forward.length;
}
function refresh(preview = false) {
  $('name').textContent = state.name;
  $('system').value = state.shape + (state.core ? '+' : '');
  $('dimension').value = state.dimension;
  $('normalizeForce').checked = state.normalizeForce;
  const spec = systemSpec(state);
  $('forceReadout').textContent =
    (state.normalizeForce ? state.force + ' ÷ ' + spec.count + ' = ' : '') +
    Number(spec.strength.toPrecision(6)) +
    '× per pair';
  $('spaceControls').hidden = $('slideControls').hidden = state.dimension === 2;
  $('flatHint').hidden = state.dimension !== 2;
  for (const [k, d] of [
    ['scale', 3],
    ['wScale', 4],
    ['vScale', 5],
  ])
    $(k).closest('.control').hidden = state.dimension < d;
  const launch = state.core ? 'core' : 'body 1';
  document.querySelector('label[for="speed"]').textContent = 'Initial speed · ' + launch;
  $('speed').title = 'Velocity per axis of the ' + launch;
  $('paletteName').textContent = state.palette;
  $('palette').firstElementChild.style.background = gradient(state.palette);
  for (const k in controls) displayNumber(k);
  for (const k of ['field', 'projection', 'precision']) $(k).selectedIndex = state[k];
  for (const k of ['samples', 'res']) {
    $(k).value = state[k];
    if ($(k).selectedIndex < 0) {
      options(k, [[state[k], k === 'samples' ? state[k] + '×' : Math.round(state[k] * 100) + '%']]);
      $(k).value = state[k];
    }
  }
  for (const k of ['locked', 'grayscale', 'centerZoom', 'zoomDirection']) $(k).checked = state[k];
  $('comparison').hidden = state.field !== 4;
  splitInfo();
  $('explain').textContent = fields[state.field];
  $('basis').hidden = $('filter').parentElement.hidden = state.field === 1;
  $('warning').hidden =
    !classicSystem(state) ||
    Math.abs(state.speed) * Math.sqrt(3) < state.escape * (state.field === 1 ? 1 : 1.1);
  $('warning').textContent =
    'The center body escapes on the first step. Lower its initial speed or increase escape speed.';
  cameraInfo();
  invalidate(preview);
}

// Do not build up a queue of obsolete passes. There is at most one submitted
// pass in flight. Any edit invalidates its history before the next dispatch.
const canvas = document.querySelector('canvas'),
  gpu = new FractubeGPU();
let ready = false,
  busy = false,
  frameId = 0,
  refineTimer = 0,
  revision = 0,
  sample = 0;
let previewing = false,
  playing = false,
  previousTime = 0,
  probing = false,
  videoOpen = false,
  exporting = false;
function fail(error) {
  ready = false;
  stop();
  $('led').classList.remove('ready');
  $('status').textContent = 'Unavailable';
  $('inspect').disabled = $('movie').disabled = $('export').disabled = true;
  $('error').hidden = false;
  $('error').textContent = error.message;
  console.error(error);
}
function invalidate(preview = false) {
  revision++;
  sample = 0;
  previewing = preview;
  clearTimeout(refineTimer);
  if (preview) refineTimer = setTimeout(() => invalidate(), 145);
  schedule();
}
function schedule() {
  if (ready && !busy && !frameId && !exporting && !videoOpen && !probing)
    frameId = requestAnimationFrame(frame);
}
function dimensions(preview = false) {
  const x = canvas.clientWidth || 1,
    y = canvas.clientHeight || 1;
  const maxPixels = Math.min(8e6, gpu.device.limits.maxStorageBufferBindingSize / 16);
  const deep = precisionFor(state) > 1;
  const target = !classicSystem(state)
    ? systemBudget(state, preview)
    : preview
      ? deep
        ? (state.speed ? 90000 : 240000) * Math.min(1, 96 / state.iter)
        : state.speed
          ? 260000
          : 540000
      : maxPixels;
  const scale = Math.min(devicePixelRatio * state.res, Math.sqrt(target / (x * y)), 8192 / Math.max(x, y));
  return [Math.max(1, Math.floor(x * scale)), Math.max(1, Math.floor(y * scale))];
}
function submit(w, h, i, preview = false, scene = state, target = gpu.context, job) {
  // Fit the short axis. A locked footprint keeps the same colors on a
  // high-DPI screen or PNG. Unlocked, use the actual target pixel width.
  const fit = Math.min(w / h, 1);
  const reference = scene.locked ? 720 / fit : h;
  return gpu.draw(
    { ...scene, cameraZoom: scene.zoom, zoom: scene.zoom * fit, preview },
    w,
    h,
    i,
    reference,
    target,
    job,
  );
}
async function frame(now) {
  frameId = 0;
  if (!ready || exporting || videoOpen || probing) return;
  if (playing) {
    const dt = Math.min(0.08, (now - previousTime) / 1000);
    previousTime = now;
    const direction = state.zoomDirection ? -1 : 1;
    state.zoom = clamp(state.zoom * Math.exp(direction * state.zoomSpeed * 1.2 * dt), 0.01, MAX_ZOOM);
    if (state.zoom === 0.01 || state.zoom === MAX_ZOOM) stop();
    cameraInfo();
    sample = 0;
  }
  const quick = previewing || playing;
  const [w, h] = dimensions(quick);
  const ticket = revision;
  busy = true;
  try {
    await submit(w, h, sample, quick, state, gpu.context, { cancelled: () => ticket !== revision });
    if (ticket === revision) {
      sample++;
      $('dims').textContent = w + ' × ' + h;
      const done = !quick && sample === state.samples;
      $('led').classList.toggle('ready', done);
      $('status').textContent = quick ? 'Preview' : (done ? sample : sample + '/' + state.samples) + ' spp';
      const level = gpu.level,
        label = precisionNames[level],
        limit = level < precisionFor({ ...state, precision: 0 });
      $('activeMode').hidden = level === 1 && !limit;
      $('activeMode').textContent = label + (limit ? ' · Precision risk' : '');
      $('precisionInfo').textContent = limit
        ? 'Precision may be insufficient at this zoom. Choose Automatic to restore detail.'
        : level === 1
          ? 'Direct GPU calculation. Automatic mode increases precision as you zoom.'
          : label +
            ' · ' +
            (gpu.digits ? gpu.digits + ' decimal places' : '64-bit') +
            ' · ' +
            gpu.tiles +
            (gpu.tiles === 1 ? ' reference orbit' : ' reference orbits') +
            '.';
    }
  } catch (e) {
    fail(e);
  } finally {
    busy = false;
    if (ticket !== revision || playing || (!previewing && sample < state.samples)) schedule();
  }
}
new ResizeObserver(() => invalidate(true)).observe($('view'));
window.addEventListener('resize', () => invalidate(true));
function stop() {
  if (!playing) return;
  playing = false;
  $('play').innerHTML = svg('play');
  $('play').setAttribute('aria-pressed', false);
  invalidate();
}
function togglePlay() {
  if (playing) return stop();
  remember();
  playing = true;
  previousTime = performance.now();
  $('play').innerHTML = svg('pause');
  $('play').setAttribute('aria-pressed', true);
  invalidate();
}
function focusMode() {
  const on = document.body.classList.toggle('focus');
  $('focus').innerHTML = svg(on ? 'shrink' : 'expand');
  $('focus').setAttribute('aria-pressed', on);
}
function resetCamera() {
  stop();
  edit({ zoom: 1, panX: 0, panY: 0 });
}
function screenPoint(x, y, zoom) {
  const b = canvas.getBoundingClientRect();
  const dx = x - b.x - b.width / 2,
    dy = b.y + b.height / 2 - y;
  return sliceOffset(sliceFrame(state), dx, dy, 2 / (Math.min(b.width, b.height) * zoom));
}
function move(factor, from, to = from) {
  stop();
  const zoom = clamp(state.zoom * factor, 0.01, MAX_ZOOM);
  if (from && !(state.centerZoom && factor !== 1)) {
    const old = screenPoint(...from, state.zoom),
      next = screenPoint(...to, zoom);
    Object.assign(
      state,
      translateCenter(
        state,
        old.map((v, k) => v - next[k]),
      ),
    );
  }
  state.zoom = zoom;
  cameraInfo();
  invalidate(true);
}
function zoomBy(factor, anchor) {
  remember('wheel');
  move(factor, anchor);
}
$('out').onclick = () => zoomBy(0.8);
$('in').onclick = () => zoomBy(1.25);
$('editCenter').onclick = $('jump').onclick = $('zoom').onclick = () => cameraDialog();
function cameraDialog(x = state.panX, y = state.panY, inspect = false, z = state.scale) {
  openDialog(
    'Go to coordinates',
    `<form id="cameraForm">
    <label>Center X<input type="text" name="panX" required maxlength="80"></label>
    <label>Center Y<input type="text" name="panY" required maxlength="80"></label>
    <label ${state.dimension === 2 ? 'hidden' : ''}>Center Z<input type="text" name="scale" required maxlength="80"></label>
    <label>Zoom<input type="text" name="zoom" required maxlength="32"></label>
    <p>Zoom accepts 0.01 to 1e26. Center coordinates retain up to 48 decimal places.</p>
    <button type="button" class="choice" id="probe">Check raw escape at this point</button>
    <p id="probeResult" aria-live="polite"></p>
    <div class="actions"><button type="button" id="one">1×</button><button class="primary">Go to view</button></div>
  </form>`,
  );
  const form = $('cameraForm');
  form.elements.panX.value = x;
  form.elements.panY.value = y;
  form.elements.scale.value = z;
  form.elements.zoom.value = state.zoom >= 1e6 ? state.zoom.toExponential() : state.zoom;
  form.oninput = () => {
    $('probeResult').textContent = '';
  };
  $('probe').onclick = () => {
    if (!form.reportValidity()) return;
    const patch = readCamera();
    if (!patch) return;
    const a = pointCount({ ...state, scale: patch.scale }, patch.panX, patch.panY, 56),
      b = pointCount({ ...state, scale: patch.scale }, patch.panX, patch.panY, 72);
    const fmt = (n) => (n === state.iter ? 'no escape in ' + n + ' steps' : 'escape count ' + n);
    $('probeResult').textContent =
      a === b
        ? '56 and 72 decimal places agree · ' + fmt(a) + '.'
        : 'Sensitive orbit. At 56 places, ' + fmt(a) + '. At 72 places, ' + fmt(b) + '.';
  };
  $('one').onclick = () => {
    dialog.close();
    zoomBy(1 / state.zoom);
  };
  function readCamera() {
    const patch = {};
    for (const k of ['panX', 'panY', 'scale', 'zoom']) {
      const box = form.elements[k],
        str = box.value.trim(),
        [lo, hi] = extraLimits[k];
      if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(str) || +str < lo || +str > hi) {
        box.setCustomValidity('Enter a number between ' + lo + ' and ' + hi);
        box.reportValidity();
        box.oninput = () => box.setCustomValidity('');
        return;
      }
      patch[k] = k === 'zoom' ? +str : coordinate(str);
    }
    return patch;
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    const patch = readCamera();
    if (!patch) return;
    dialog.close();
    edit(patch);
  };
  if (inspect) $('probe').click();
  form.elements.zoom.focus();
  form.elements.zoom.select();
}
$('home').onclick = resetCamera;
$('play').onclick = togglePlay;
$('focus').onclick = focusMode;
canvas.onwheel = (e) => {
  e.preventDefault();
  const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 500 : 1);
  if (e.altKey && state.dimension > 2) return slideBy((-delta * 0.00045) / state.zoom, 'depthWheel');
  zoomBy(Math.exp(clamp(-delta * (e.ctrlKey ? 0.009 : 0.002), -0.6, 0.6)), [e.clientX, e.clientY]);
};
canvas.ondblclick = (e) => zoomBy(2, [e.clientX, e.clientY]);
const pointers = new Map();
let moved = false;
function gesture() {
  const [a, b = a] = pointers.values();
  return {
    point: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
    dist: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])),
  };
}
canvas.onpointerdown = (e) => {
  if (e.button !== 0 || pointers.size >= 2) return;
  if (picking && !pointers.size) {
    const rect = canvas.getBoundingClientRect();
    const [w, h] = dimensions();
    const x = clamp(Math.floor(((e.clientX - rect.x) * w) / rect.width), 0, w - 1);
    const y = clamp(Math.floor(((e.clientY - rect.y) * h) / rect.height), 0, h - 1);
    setPicking(false);
    inspectPixel(x, y, w, h);
    return;
  }
  if (e.shiftKey && !pointers.size) {
    const point = translateCenter(state, screenPoint(e.clientX, e.clientY, state.zoom));
    cameraDialog(point.panX, point.panY, true, point.scale);
    return;
  }
  if (e.altKey && state.dimension > 2 && !pointers.size) return beginTilt(e);
  if (!pointers.size) moved = false;
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
};
canvas.onpointermove = (e) => {
  if (!pointers.has(e.pointerId)) return;
  if (!moved) {
    remember();
    moved = true;
  }
  const before = gesture();
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  const after = gesture();
  move(after.dist / before.dist, before.point, after.point);
};
canvas.onlostpointercapture = (e) => {
  pointers.delete(e.pointerId);
  if (moved && !pointers.size) invalidate();
};
document.onkeydown = (e) => {
  if ($('dialog').open || e.target.matches('input,select')) return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    $(e.shiftKey ? 'redo' : 'undo').click();
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  switch (e.key.toLowerCase()) {
    case ' ':
      if (!e.target.matches('button')) {
        e.preventDefault();
        togglePlay();
      }
      break;
    case 'f':
      focusMode();
      break;
    case 'pageup':
    case 'pagedown':
      if (state.dimension > 2) {
        e.preventDefault();
        slideBy(((e.key === 'PageUp' ? 1 : -1) * 0.025) / state.zoom, 'depthKey');
      }
      break;
    case 'k':
      $('inspect').click();
      break;
    case 'escape':
      if (picking) {
        setPicking(false);
        break;
      }
      if (document.body.classList.contains('focus')) focusMode();
      break;
    case 'g':
      $('zoom').click();
      break;
    case 'r':
      resetCamera();
      break;
    case '=':
    case '+':
      zoomBy(1.25);
      break;
    case '-':
      zoomBy(0.8);
      break;
    case '?':
      $('help').click();
      break;
  }
};

// Presets and snapshots
const dialog = $('dialog'),
  content = $('content');
let toastTimer;
function notify(msg) {
  clearTimeout(toastTimer);
  $('toast').textContent = msg;
  $('toast').hidden = false;
  toastTimer = setTimeout(() => ($('toast').hidden = true), 2600);
}
let picking = false;
function setPicking(on) {
  if (on) stop();
  picking = on;
  $('inspect').setAttribute('aria-pressed', on);
  $('pickHint').hidden = !on;
  canvas.classList.toggle('picking', on);
}
$('inspect').onclick = () => setPicking(!picking);
$('pickHint').onclick = () => setPicking(false);
function openDialog(title, html = '') {
  setPicking(false);
  stop();
  $('title').textContent = title;
  content.innerHTML = html;
  if (!dialog.open) dialog.showModal();
}
$('close').onclick = () => dialog.close();
dialog.oncancel = (e) => {
  if (exporting) e.preventDefault();
};
dialog.onclick = (e) => {
  if (e.target !== dialog || exporting) return;
  const r = dialog.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
};
$('palette').onclick = () => {
  openDialog('Color palette');
  for (const name in palettes) {
    const button = document.createElement('button');
    button.className = 'choice';
    button.setAttribute('aria-pressed', state.palette === name);
    button.innerHTML = `${name}<span class="swatch" style="background:${gradient(name)}"></span>`;
    button.onclick = () => {
      edit({ palette: name, grayscale: false });
      dialog.close();
    };
    content.append(button);
  }
};
const storageKey = 'fractube.scenes.2';
function saved() {
  try {
    return JSON.parse(localStorage.getItem(storageKey) || '[]').map(normalized);
  } catch {
    return [];
  }
}
function persist(list) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(list));
    return true;
  } catch {
    notify('Storage unavailable. Use Share to keep a link.');
    return false;
  }
}
$('presets').onclick = () => {
  openDialog('Presets', '<div class="presets"></div>');
  presets.forEach((s, i) => {
    const button = document.createElement('button');
    button.innerHTML = `<img alt="" src="previews/${i}.webp">${s.name}`;
    button.setAttribute('aria-pressed', s.name === state.name);
    button.onclick = () => setScene(s);
    content.firstChild.append(button);
  });
  const list = saved();
  if (list.length) content.insertAdjacentHTML('beforeend', '<br><strong>On this device</strong>');
  list.forEach((s, i) => {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = '<button></button><button aria-label="Remove preset">' + svg('x') + '</button>';
    row.firstChild.textContent = s.name;
    row.firstChild.onclick = () => setScene(s);
    row.lastChild.onclick = () => {
      if (row.lastChild.textContent !== 'Remove') {
        row.lastChild.textContent = 'Remove';
        return;
      }
      if (persist(list.filter((_, index) => index !== i))) $('presets').click();
    };
    content.append(row);
  });
};
$('save').onclick = () => {
  openDialog(
    'Save preset',
    '<form><label>Name<input type="text" maxlength="40" required placeholder="My exploration" autofocus></label><div class="actions"><button class="primary">Save on this device</button></div></form>',
  );
  const input = content.querySelector('input');
  input.focus();
  content.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    if (!input.value.trim()) return;
    const s = { ...state, name: input.value.trim() };
    if (persist([s, ...saved()])) {
      setScene(s);
      notify('Preset saved');
    } else dialog.close();
  };
};
$('share').onclick = async () => {
  stop();
  const url = viewURL();
  try {
    await navigator.clipboard.writeText(url);
    notify(location.protocol === 'file:' ? 'Local file link copied' : 'View link copied');
  } catch {
    openDialog('Copy view link', '<input type="text" readonly aria-label="View link">');
    content.firstChild.value = url;
    content.firstChild.select();
  }
};
$('help').onclick = () =>
  openDialog(
    'Exploring Fractube',
    `
  <p><strong>Each sample starts an N-body simulation.</strong> Choose a planar polygon or a solid. The XYZ sample stretches the template axes. W and V set extra coordinates. Initial speed launches the core or body 1. The default force multiplier of 5 divided by the body count gives 1.25 per pair for a triangle with a core.</p>
  <p><strong>Slice.</strong> Drag the orientation diagram or Alt-drag the fractal to tilt the plane. Pan in the plane and Alt-scroll to move perpendicular to it. Press G to edit its center. Use Linear projection to see the unwarped field.</p>
  <p><strong>Inspect a pixel.</strong> Press K and pick a point to see its center sample. Drag the trajectory to rotate it, switch projections, select a body or step through the kick and drift. The inspector stops where the chosen field stops accumulating.</p>
  <p><strong>Inspect the noise.</strong> In Rendering, choose Compare and drag the divider. The raw field counts steps until any speed exceeds the threshold. The filter fades later steps as neighboring trajectories diverge. More samples average additional points inside each pixel. Unlock the footprint to reveal finer detail in large exports.</p>
  <p><strong>Deep zoom.</strong> Try Blue Rift at 1e8× or Ember Veil at 1e18×. Click the zoom number or press G to enter coordinates. Shift-click a point to check its raw escape count at 56 and 72 decimal places. Automatic precision follows the scale. Increase iterations if the image goes flat. An area with a uniform escape time can contain no more visible boundaries.</p>
  <p><strong>Video.</strong> Use the camera beside Play to render a zoom, slide a plane through the field or animate its yaw. Scrub or preview the path before rendering. Loop travels out and back.</p>
  <p><strong>Navigate.</strong> Drag to pan. Scroll, pinch or double-click to zoom. Type into a number box for fine control beyond a slider’s range. The bookmark saves a preset in this browser.</p>
  <p><strong>R</strong> reset camera &nbsp; · &nbsp; <strong>F</strong> focus &nbsp; · &nbsp; <strong>Space</strong> play zoom<br><strong>+ / −</strong> zoom &nbsp; · &nbsp; <strong>⌘ / Ctrl Z</strong> undo &nbsp; · &nbsp; <strong>Shift</strong> to redo</p>
  <p>Fractube © 2025 · WebGPU</p>`,
  );
$('movie').onclick = openMovie;
$('export').onclick = () => {
  stop();
  const [w, h] = dimensions();
  openDialog(
    'Export',
    `<p>Canvas only · ${state.samples} samples per pixel</p><label>Image size<select id="output"></select></label><div class="actions"><button id="exportMovie">${svg('movie')}Render video</button><button id="download" class="primary">${svg('download')}Download PNG</button></div>`,
  );
  const sizes = [[w, h]];
  for (const edge of [1920, 2560, 3840]) {
    const ratio = Math.min(edge / Math.max(w, h), Math.sqrt(8e6 / (w * h)));
    const x = Math.max(1, Math.round(w * ratio)),
      y = Math.max(1, Math.round(h * ratio));
    if (!sizes.some(([a, b]) => x === a && y === b)) sizes.push([x, y]);
  }
  options(
    'output',
    sizes.map(([x, y], i) => [i, x + ' × ' + y + (i === 0 ? ' · Current' : '')]),
  );
  $('exportMovie').onclick = openMovie;
  $('download').onclick = () => exportPNG(...sizes[+$('output').value]);
};
async function exportPNG(w, h) {
  exporting = true;
  $('close').disabled = true;
  content.innerHTML = '<p></p><div class="actions"><button>Cancel</button></div>';
  let cancelled = false;
  content.querySelector('button').onclick = () => (cancelled = true);
  try {
    while (busy) await new Promise((resolve) => requestAnimationFrame(resolve));
    for (let i = 0; i < state.samples; i++) {
      if (cancelled || !ready) return;
      content.firstChild.textContent = 'Rendering ' + w + ' × ' + h + ' · ' + (i + 1) + ' / ' + state.samples;
      let image;
      await submit(w, h, i, false, state, gpu.context, {
        cancelled: () => cancelled || !ready,
        onPresent: () => {
          if (i + 1 === state.samples) image = new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
        },
      });
      if (image) {
        const blob = await image;
        if (!blob) throw new Error('PNG encoding failed');
        if (!cancelled) {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'Fractube-' + Date.now() + '.png';
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        }
      }
    }
  } catch (e) {
    notify(e.message);
  } finally {
    exporting = false;
    $('close').disabled = false;
    dialog.close();
    invalidate();
  }
}
initSlice();
refresh();
gpu
  .init(canvas, fail)
  .then(() => {
    ready = true;
    $('inspect').disabled = $('movie').disabled = $('export').disabled = false;
    invalidate();
  })
  .catch(fail);
