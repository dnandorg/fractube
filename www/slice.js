'use strict';

const axisViews = {
  xy: { yaw: 0, pitch: 0, angle: 0 },
  xz: { yaw: 0, pitch: 90, angle: 0 },
  yz: { yaw: 90, pitch: 0, angle: 90 },
};

// Orthographic orientation diagram centered on the rotation pivot. The
// outlined edge marks the top of the image, the arrow its positive normal.
function drawSlice() {
  if (state.dimension === 2) return;
  for (const [id, view] of Object.entries(axisViews))
    $(id).setAttribute(
      'aria-pressed',
      Object.keys(view).every((k) => state[k] === view[k]),
    );
  const frame = sliceFrame(state);
  const project = ([x, y, z]) => [
    135 + 54 * (0.866 * x - 0.5 * z),
    86 - 54 * (0.83 * y - 0.28 * x - 0.485 * z),
  ];
  const point = (x, y) => project(sliceOffset(frame, x, y));
  const line = (a, b, color, width = 1, dash = '') =>
    `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash}"/>`;
  let html = '';
  const axes = ['#ff98af', '#71e6c1', '#83bdff'];
  for (let i = 0; i < 3; i++) {
    const v = [0, 0, 0];
    v[i] = 1.25;
    const [x, y] = project(v.map((c) => c * 1.17));
    html +=
      line(project(v.map((c) => -c)), [135, 86], axes[i] + '70', 1, '3 4') +
      line([135, 86], project(v), axes[i] + 'be', 1.25);
    html += `<text x="${x}" y="${y + 4}" fill="${axes[i]}">${'XYZ'[i]}</text>`;
  }
  const corners = [point(-1, 0.74), point(1, 0.74), point(1, -0.74), point(-1, -0.74)];
  html += `<polygon points="${corners.join(' ')}" fill="#9e82ff52" stroke="#b09afe" stroke-width="1.5"/>`;
  for (let i = -2; i <= 2; i++) {
    const t = i / 3;
    html += line(point(-1, 0.74 * t), point(1, 0.74 * t), '#dbcfff60');
    html += line(point(t, -0.74), point(t, 0.74), '#dbcfff60');
  }
  const tip = project(frame.normal.map((c) => c * 1.08));
  const a = Math.atan2(tip[1] - 86, tip[0] - 135);
  html += line(corners[0], corners[1], '#efeaff', 2.4);
  html += line([135, 86], tip, '#ffd397', 2.5);
  for (const da of [-0.5, 0.5])
    html += line(tip, [tip[0] - 8 * Math.cos(a + da), tip[1] - 8 * Math.sin(a + da)], '#ffd397', 2.5);
  $('planeMap').innerHTML = html + '<circle cx="135" cy="86" r="3" fill="#fff"/>';
}

function beginTilt(event) {
  if (event.button !== 0 || state.dimension === 2) return;
  event.preventDefault();
  stop();
  const el = event.currentTarget,
    startX = event.clientX,
    startY = event.clientY;
  const { pitch, yaw } = state;
  const wrap = (x) => Math.round((x - 360 * Math.floor((x + 180) / 360)) * 10) / 10;
  const rate = el === canvas ? 0.32 : 0.8;
  let changed = false;
  el.setPointerCapture(event.pointerId);
  function rotate(e) {
    if (e.pointerId !== event.pointerId) return;
    if (!changed) remember();
    changed = true;
    state.yaw = wrap(yaw + rate * (e.clientX - startX));
    state.pitch = wrap(pitch + rate * (e.clientY - startY));
    displayNumber('yaw');
    displayNumber('pitch');
    cameraInfo();
    invalidate(true);
  }
  function finish(e) {
    if (e.pointerId !== event.pointerId) return;
    el.removeEventListener('pointermove', rotate);
    el.removeEventListener('lostpointercapture', finish);
    if (changed) invalidate();
  }
  el.addEventListener('pointermove', rotate);
  el.addEventListener('lostpointercapture', finish);
}

function slideBy(distance, key = '') {
  stop();
  edit(alongNormal(state, distance), key, true);
}
function initSlice() {
  $('planeMap').onpointerdown = beginTilt;
  for (const [id, view] of Object.entries(axisViews)) $(id).onclick = () => edit(view);
  $('flat').onclick = () => edit(axisViews.xy);
  $('backward').onclick = () => slideBy(-0.05 / state.zoom);
  $('forwardPlane').onclick = () => slideBy(0.05 / state.zoom);
  const travel = $('travel');
  let base = null;
  travel.oninput = () => {
    if (!base) {
      stop();
      remember();
      base = { ...state };
    }
    const distance = +travel.value / base.zoom;
    Object.assign(state, alongNormal(base, distance));
    travel.style.setProperty('--at', 50 + 50 * Number(travel.value) + '%');
    $('travelValue').textContent = Number(distance.toPrecision(5));
    cameraInfo();
    invalidate(true);
  };
  travel.onchange = () => {
    base = null;
    travel.value = 0;
    travel.style.setProperty('--at', '50%');
    $('travelValue').textContent = '0';
    invalidate();
  };
}
