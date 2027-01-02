'use strict';

function decodeTrace(data, spec) {
  // One vec4 header, followed by 64 vec4s per step (one trace and 21 triples).
  return Array.from({ length: data[0] + 1 }, (_, step) => {
    const k = 4 + step * 256;
    const bodies = Array.from({ length: spec.count }, (_, i) => {
      const b = k + 4 + 12 * i;
      const p = [...data.slice(b, b + 4), data[b + 8]].slice(0, spec.dim);
      const v = [...data.slice(b + 4, b + 8), data[b + 9]].slice(0, spec.dim);
      return { p, v, speed: Math.hypot(...v) };
    });
    return {
      bodies,
      weight: data[k],
      age: data[k + 1],
      light: data[k + 2],
      peak: data[k + 3],
      speed: Math.max(...bodies.map((b) => b.speed)),
    };
  });
}

async function inspectPixel(x, y, w, h) {
  const scene = { ...state };
  openDialog('Pixel inspector', '<p id="reading">Tracing the center sample on the GPU…</p>');
  const loading = $('reading');
  probing = true;
  try {
    while (busy) await new Promise((resolve) => requestAnimationFrame(resolve));
    const result = await submit(w, h, 0, false, scene, gpu.context, { probe: [x, y] });
    if (dialog.open && loading.isConnected) showTrace(scene, result, x, y, w, h);
  } catch (error) {
    if (loading.isConnected) loading.textContent = error.message;
    console.error(error);
  } finally {
    probing = false;
    invalidate();
  }
}

function showTrace(s, result, x, y, w, h) {
  const spec = systemSpec(s),
    { dim, count, core, shape } = spec;
  const frames = decodeTrace(result.data, spec);
  const last = frames.length - 1,
    end = frames[last],
    field = result.data[1];
  const axes = 'XYZWV'.slice(0, dim);
  const crossing = frames.findIndex((f, i) => i > 0 && f.speed > s.escape);
  const names = spec.rows.map((_, i) => (core && i === count - 1 ? 'Core' : 'Body ' + (i + 1)));
  const colors = names.map((name, i) =>
    name === 'Core'
      ? '#ffcb71'
      : ['#7bdefd', '#c197ff', '#69e5ae', '#ff839d'][i] || 'hsl(' + ((i * 137.5) % 360) + ' 85% 72%)',
  );
  const fmt = (v) =>
    v === 0
      ? '0'
      : Math.abs(v) < 1e-4 || Math.abs(v) >= 1e5
        ? v.toExponential(4)
        : Number(v.toPrecision(6)).toString();
  const [ix, iy] = result.pixel;
  const frame = sliceFrame(s),
    unit = 2 / (Math.min(w, h) * s.zoom);
  function world(i, j) {
    const dx = i + 0.5 - w / 2,
      dy = h / 2 - j - 0.5;
    const { panX, panY, scale } = translateCenter(s, sliceOffset(frame, dx, dy, unit));
    return [panX, panY, scale];
  }
  const [wx, wy, wz] = world(ix, iy),
    picked = world(x, y).slice(0, dim === 2 ? 2 : 3);
  const fieldName = ['Filtered escape', 'Raw escape', 'Orbit glow', 'Peak speed'][field];
  const reason =
    field === 1
      ? end.weight === 0
        ? 'Speed limit crossed'
        : 'Iteration limit'
      : end.weight < 0.0001
        ? 'Filter cutoff'
        : 'Iteration limit';
  const first = crossing > 0 ? frames[crossing].bodies.findIndex((b) => b.speed > s.escape) : -1;
  content.innerHTML = `
    <div id="trace">
      <div class="traceHeading"><strong>${shape[0].toUpperCase() + shape.slice(1)}${core ? ' + core' : ''} · ${count} bodies · ${dim}D</strong>
        <span>Pixel ${x}, ${y} · ${w} × ${h} · Center sample</span></div>
      <div class="traceGrid">
        <div class="traceLeft">
          <div class="traceScene">
            <canvas id="orbitPlot" aria-label="Body trajectories. Drag to rotate a three-axis projection, scroll to zoom."></canvas>
            <div class="traceViews">
              <select id="orbitAxes" aria-label="Projection axes"></select>
              <select id="orbitFit" aria-label="Trajectory scale"><option value="all">Fixed scale</option><option value="step">Fit step</option></select>
              <select id="orbitLines" aria-label="Paths"><option value="trail">Trails</option><option value="solo">Solo</option><option value="all">All paths</option></select>
              <button id="orbitHome" title="Reset orbit view" aria-label="Reset orbit view">${svg('reset')}</button>
            </div>
            <div class="traceScale" id="orbitScale"></div>
          </div>
          <div class="traceTransport">
            <button id="orbitPlay" aria-label="Play trajectory">${svg('play')}</button>
            <button id="orbitBack" aria-label="Previous step">‹</button>
            <input id="orbitStep" type="range" min="0" max="${last}" step="1" value="0" aria-label="Simulation step">
            <button id="orbitNext" aria-label="Next step">›</button>
            <output id="orbitTime"></output>
            <select id="orbitRate" aria-label="Steps per second"><option value="1">1 / s</option><option value="4" selected>4 / s</option><option value="12">12 / s</option><option value="30">30 / s</option></select>
          </div>
          <div class="traceHeading"><strong>Fastest body</strong><span>Speed limit ${fmt(s.escape)}</span></div>
          <canvas id="speedPlot" aria-label="Maximum speed over time. Click to jump to a step."></canvas>
        </div>
        <div class="traceRight">
          <div class="traceStats"><div>Step <b id="stepLabel"></b></div><div>Max speed<b id="stepSpeed"></b></div><div>Weight<b id="stepWeight"></b></div></div>
          <div id="bodyButtons" aria-label="Select body"></div>
          <table class="traceTable"><thead><tr><th id="bodyName"></th><th>Position</th><th>Velocity</th><th title="Change in velocity on this step">Δv</th></tr></thead><tbody id="vectors"></tbody></table>
          <div class="traceHeading"><span id="bodySpeed"></span><button id="initial">Initial state</button></div>
          <div class="traceSummary">
            <strong>${fieldName} · ${fmt([end.age, end.age, end.light, end.peak][field])}</strong>
            <div>${reason} at step ${last} of ${s.iter}.</div>
            <div>${first < 0 ? 'No speed crossing in these steps.' : names[first] + ' exceeded the limit at step ' + crossing + '.'}</div>
          </div>
          <details id="forces"><summary id="forceLabel"></summary>
            <div class="traceInputs">Estimated from the recorded positions. Arrows share a scale and use the selected projection. The bars use all ${dim} dimensions.</div>
            <div id="pulls"></div>
          </details>
          <details><summary>Inputs and integration</summary>
            <div class="traceInputs">
              ${x !== ix || y !== iy ? 'Selected (' + picked.join(', ') + '). The renderer mirrors pixel ' + ix + ', ' + iy + '. Source coordinates follow.' : ''}
              <div>X ${wx}</div><div>Y ${wy}</div>
              <div>${s.projection ? 'Sine' : 'Linear'} · Density ${s.dens} · ${precisionNames[result.level]}</div>
              <div>${[wz, s.wScale, s.vScale]
                .slice(0, dim - 2)
                .map((v, i) => axes[i + 2] + ' ' + v)
                .join(' · ')}</div>
              ${dim >= 3 ? '<div>Slice normal (' + frame.normal.map(fmt).join(', ') + ')</div>' : ''}
              <div>${names[spec.launch]} starts at ${s.speed} per axis.</div>
              <div>Each pair adds opposite velocity changes using r = other position − own position.</div>
              <div>Δv = ${fmt(spec.strength)} × Σ r / (1 + |r|²)³ᐟ²</div>
              <div>v ← v + Δv &nbsp; then &nbsp; p ← p + v</div>
              <div>Raw counts exclude the crossing step. Filtered weights fade with speed and spatial spread. Other subpixel samples may follow different paths.</div>
            </div>
          </details>
        </div>
      </div>
      <div class="traceFooter"><span>Drag to rotate · Scroll to zoom · ← → to step</span>
      <button id="traceCSV">${svg('download')}CSV</button><button id="pickAgain" class="primary">${svg('target')}Pick another</button></div>
    </div>`;
  const plot = $('orbitPlot'),
    chart = $('speedPlot'),
    seek = $('orbitStep'),
    play = $('orbitPlay');
  let step = 0,
    selected = 0,
    yaw = 0.57,
    pitch = -0.38,
    zoom = 1,
    timer = 0,
    drag;
  const planes = [];
  for (const size of [3, 2]) {
    function combine(prefix, start) {
      if (prefix.length === size) {
        planes.push([prefix, prefix]);
        return;
      }
      for (let i = start; i < dim; i++) combine(prefix + axes[i], i + 1);
    }
    combine('', 0);
  }
  options('orbitAxes', planes);
  const buttons = names.map((name, i) => {
    const button = document.createElement('button');
    button.style.setProperty('--body', colors[i]);
    button.textContent = name === 'Core' ? 'C' : i + 1;
    button.title = name;
    button.setAttribute('aria-label', name);
    button.onclick = () => {
      selected = i;
      update();
    };
    $('bodyButtons').append(button);
    return button;
  });
  // Measure only the axes on display. A large hidden coordinate can
  // otherwise collapse a tiny projected orbit to a single screen point.
  const scales = new Map();
  const maxSpeed = Math.max(s.escape, ...frames.map((f) => f.speed));
  // Template edges identify the original solid, even after axis stretching.
  const template = solids[shape],
    edges = [];
  for (let i = 0; i < template.length; i++)
    for (let j = 0; j < i; j++)
      edges.push([i, j, Math.hypot(...template[i].map((x, k) => x - template[j][k]))]);
  const edgeLength = Math.min(...edges.map((e) => e[2]));
  function context(c) {
    const ratio = Math.min(2, devicePixelRatio),
      w = c.clientWidth,
      h = c.clientHeight;
    if (c.width !== Math.round(w * ratio) || c.height !== Math.round(h * ratio)) {
      c.width = Math.round(w * ratio);
      c.height = Math.round(h * ratio);
    }
    const ctx = c.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.font = '11px ui-monospace, monospace';
    return [ctx, w, h];
  }
  function line(ctx, a, b, color, width = 1) {
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  let hit = [],
    pulls = [];
  function forces() {
    $('forceLabel').textContent = 'Forces on ' + names[selected].toLowerCase();
    const bodies = frames[step].bodies,
      origin = bodies[selected].p;
    const net = Array(dim).fill(0);
    pulls = [];
    for (const [i, body] of bodies.entries()) {
      if (i === selected) continue;
      const r = body.p.map((x, k) => x - origin[k]);
      const f = spec.strength / (1 + Math.hypot(...r) ** 2) ** 1.5;
      const vector = r.map((x) => x * f);
      vector.forEach((v, k) => (net[k] += v));
      pulls.push({ name: names[i], color: colors[i], vector });
    }
    pulls.push({ name: 'Net', color: '#f9f7ff', vector: net });
    const max = Math.max(...pulls.map((p) => Math.hypot(...p.vector))) || 1;
    for (const pull of pulls) pull.ratio = Math.hypot(...pull.vector) / max;
    $('pulls').innerHTML = pulls
      .map(
        (p) => `<div class="pull"><span style="color:${p.color}">${p.name}</span>
        <i style="background:${p.color};width:${100 * p.ratio}%"></i><span>${fmt(Math.hypot(...p.vector))}</span></div>`,
      )
      .join('');
  }
  function draw() {
    const [ctx, w, h] = context(plot),
      plane = $('orbitAxes').value;
    if (!w || !h) return;
    const indices = Array.from(plane, (k) => axes.indexOf(k));
    if (!scales.has(plane)) {
      const radii = frames.map((f) =>
        Math.max(...f.bodies.map((body) => Math.hypot(...indices.map((k) => body.p[k])))),
      );
      scales.set(plane, { radii, maxRadius: Math.max(...radii) || 1 });
    }
    const { radii, maxRadius } = scales.get(plane);
    const radius = ($('orbitFit').value === 'step' ? radii[step] : maxRadius) || maxRadius;
    const scale = (zoom * Math.min(w, h) * 0.395) / radius;
    const cx = w / 2,
      cy = h * 0.54;
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      a = Math.cos(pitch),
      b = Math.sin(pitch);
    function rotate(x, y, z) {
      const u = x * c - z * s,
        v = x * s + z * c;
      return [u, y * a - v * b, y * b + v * a];
    }
    function project(p) {
      const [x, y, z] = indices.map((i) => p[i]);
      const [u, v, d] = z === undefined ? [x, y, 0] : rotate(x, y, z);
      return [cx + u * scale, cy - v * scale, d];
    }
    const pos = (k, i) => project(frames[k].bodies[i].p);
    const grid = 10 ** Math.floor(Math.log10(85 / scale));
    const tick = grid * (grid * scale < 20 ? 5 : grid * scale < 40 ? 2 : 1);
    const gap = tick * scale;
    for (let i = -Math.ceil(w / gap); i <= w / gap; i++) {
      const col = i ? '#b4b1f211' : '#b4b1f22b';
      line(ctx, [cx + i * gap, 0], [cx + i * gap, h], col);
    }
    for (let i = -Math.ceil(h / gap); i <= h / gap; i++)
      line(ctx, [0, cy + i * gap], [w, cy + i * gap], i ? '#b4b1f211' : '#b4b1f22b');
    $('orbitScale').textContent = 'Grid ' + fmt(tick);
    for (const [i, j, length] of edges)
      if (length <= edgeLength * 1.001) line(ctx, pos(0, i), pos(0, j), step ? '#c3cbff23' : '#c3cbff69');
    // Paths are straight kick–drift segments, with no interpolating spline.
    const lines = $('orbitLines').value;
    for (let i = 0; i < count; i++) {
      if (lines === 'solo' && i !== selected) continue;
      for (let k = 1; k <= (lines === 'trail' ? step : last); k++) {
        const fade = lines === 'trail' ? Math.max(0.055, Math.exp((k - step) / 6)) : 1;
        ctx.globalAlpha = (k <= step ? 0.93 : 0.4) * fade * (i === selected ? 1 : 0.68);
        line(ctx, pos(k - 1, i), pos(k, i), colors[i], i === selected ? 2.2 : 1.3);
      }
    }
    ctx.globalAlpha = 1;
    if ($('forces').open) {
      const start = pos(step, selected);
      for (const pull of pulls) {
        const mag = Math.hypot(...pull.vector);
        if (!mag) continue;
        const tip = project(
          pull.vector.map((x) => (((x / mag) * pull.ratio) / scale) * Math.min(w, h) * 0.26),
        );
        const dx = tip[0] - cx,
          dy = tip[1] - cy;
        const to = [start[0] + dx, start[1] + dy],
          angle = Math.atan2(dy, dx);
        if (Math.hypot(dx, dy) < 6) continue;
        const width = pull.name === 'Net' ? 2.5 : 1.35;
        line(ctx, start, to, pull.color, width);
        for (const a of [angle + 0.48, angle - 0.48])
          line(ctx, to, [to[0] - 7 * Math.cos(a), to[1] - 7 * Math.sin(a)], pull.color, width);
      }
    }
    hit = names.map((_, i) => [...pos(step, i), i]).sort((a, b) => a[2] - b[2]);
    for (const [x, y, , i] of hit) {
      ctx.globalAlpha = lines === 'solo' && i !== selected ? 0.22 : 1;
      if (x < 0 || x > w || y < 0 || y > h) continue;
      const size = i === selected ? 6 : 4.5;
      ctx.fillStyle = colors[i];
      ctx.shadowColor = colors[i];
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffffffb0';
      ctx.lineWidth = 1;
      ctx.stroke();
      if (i === selected) {
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (count <= 9 || i === selected) ctx.fillText(buttons[i].textContent, x + 10, y - 8);
    }
    ctx.globalAlpha = 1;
    const origin = [45, h - 41];
    [...plane].forEach((label, i) => {
      const v = [0, 0, 0];
      v[i] = 1;
      const [u, r] = plane.length === 3 ? rotate(...v) : v;
      const color = ['#ff92ab', '#78e0c3', '#80baff'][i];
      line(ctx, origin, [45 + u * 24, h - 41 - r * 24], color, 1.5);
      ctx.fillStyle = color;
      ctx.fillText(label, 42 + u * 33, h - 37 - r * 33);
    });
  }
  function graph() {
    const [ctx, w, h] = context(chart);
    const px = (i) => 6 + ((w - 12) * i) / last,
      py = (v) => h - 7 - ((h - 16) * v) / maxSpeed;
    ctx.setLineDash([4, 4]);
    line(ctx, [0, py(s.escape)], [w, py(s.escape)], '#f5bc76bb');
    ctx.setLineDash([]);
    for (let i = 1; i <= last; i++)
      line(
        ctx,
        [px(i - 1), py(frames[i - 1].speed)],
        [px(i), py(frames[i].speed)],
        frames[i].speed > s.escape ? '#ffa36e' : '#ac95ff',
        1.8,
      );
    line(ctx, [px(step), 0], [px(step), h], '#eeeaff66');
    ctx.beginPath();
    ctx.arc(px(step), py(frames[step].speed), 4, 0, Math.PI * 2);
    ctx.fillStyle = '#efeaff';
    ctx.fill();
  }
  function update() {
    const frame = frames[step],
      body = frame.bodies[selected],
      prev = frames[Math.max(step - 1, 0)].bodies[selected];
    seek.value = step;
    seek.style.setProperty('--at', (100 * step) / last + '%');
    $('stepLabel').textContent = step;
    $('stepSpeed').textContent = fmt(frame.speed);
    $('stepWeight').textContent = fmt(frame.weight);
    $('orbitTime').textContent = step + ' / ' + last;
    $('orbitBack').disabled = step === 0;
    $('orbitNext').disabled = step === last;
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', i === selected));
    $('bodyName').textContent = names[selected];
    $('bodyName').style.color = colors[selected];
    $('bodySpeed').textContent = 'Speed ' + fmt(body.speed);
    $('vectors').innerHTML = body.p
      .map(
        (p, k) =>
          `<tr><th>${axes[k]}</th><td>${fmt(p)}</td><td>${fmt(body.v[k])}</td><td>${step ? fmt(body.v[k] - prev.v[k]) : '—'}</td></tr>`,
      )
      .join('');
    forces();
    draw();
    graph();
  }
  $('forces').ontoggle = draw;
  function pause() {
    clearTimeout(timer);
    timer = 0;
    play.innerHTML = svg('play');
    play.setAttribute('aria-label', 'Play trajectory');
  }
  function go(i) {
    pause();
    step = clamp(i, 0, last);
    update();
  }
  function advance() {
    if (step === last) return pause();
    timer = setTimeout(
      () => {
        step++;
        update();
        advance();
      },
      1000 / +$('orbitRate').value,
    );
  }
  play.onclick = () => {
    if (timer) return pause();
    if (step === last) go(0);
    play.innerHTML = svg('pause');
    play.setAttribute('aria-label', 'Pause trajectory');
    advance();
  };
  $('orbitBack').onclick = () => go(step - 1);
  $('orbitNext').onclick = () => go(step + 1);
  $('initial').onclick = () => go(0);
  seek.oninput = () => go(+seek.value);
  chart.onclick = (e) => go(Math.round(((e.offsetX - 6) * last) / (chart.clientWidth - 12)));
  const keys = (e) => {
    if (e.target.matches('select,input')) return;
    if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      go(step + (e.key === 'ArrowRight' ? 1 : -1));
    }
  };
  dialog.addEventListener('keydown', keys);
  $('orbitLines').onchange = draw;
  $('orbitAxes').onchange = $('orbitFit').onchange = () => {
    zoom = 1;
    draw();
  };
  $('orbitHome').onclick = () => {
    yaw = 0.57;
    pitch = -0.38;
    zoom = 1;
    draw();
  };
  plot.onwheel = (e) => {
    e.preventDefault();
    zoom = clamp(zoom * Math.exp(-e.deltaY * 0.002), 0.1, 100);
    draw();
  };
  plot.onpointerdown = (e) => {
    plot.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, yaw, pitch };
  };
  plot.onpointermove = (e) => {
    if (!drag || $('orbitAxes').value.length === 2) return;
    yaw = drag.yaw + (e.clientX - drag.x) * 0.012;
    pitch = drag.pitch + (e.clientY - drag.y) * 0.012;
    draw();
  };
  plot.onpointerup = (e) => {
    if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) {
      const nearest = hit.findLast(([x, y]) => Math.hypot(e.offsetX - x, e.offsetY - y) < 12);
      if (nearest) {
        selected = nearest[3];
        update();
      }
    }
    drag = null;
  };
  plot.onlostpointercapture = () => (drag = null);
  $('pickAgain').onclick = () => {
    dialog.close();
    setPicking(true);
  };
  $('traceCSV').onclick = () => {
    const axis = Array.from(axes);
    const rows = [
      [
        'step',
        'body',
        ...axis.map((k) => 'position_' + k),
        ...axis.map((k) => 'velocity_' + k),
        'speed',
        'weight',
        'age',
        'glow',
        'peak',
      ],
    ];
    frames.forEach((f, k) =>
      f.bodies.forEach((b, i) =>
        rows.push([k, names[i], ...b.p, ...b.v, b.speed, f.weight, f.age, f.light, f.peak]),
      ),
    );
    const link = document.createElement('a');
    link.href = URL.createObjectURL(
      new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' }),
    );
    link.download = 'Fractube-' + shape + '-' + dim + 'D-' + x + '-' + y + '.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  };
  const observer = new ResizeObserver(() => {
    draw();
    graph();
  });
  observer.observe(plot);
  observer.observe(chart);
  dialog.addEventListener(
    'close',
    () => {
      pause();
      observer.disconnect();
      dialog.removeEventListener('keydown', keys);
    },
    { once: true },
  );
  $('orbitFit').value = 'step';
  update();
}
