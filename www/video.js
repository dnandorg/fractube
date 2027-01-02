'use strict';

// Use integer frame indices for both preview and output. A loop reaches the
// turn at N/2 and wraps at N, so the first frame isn't encoded twice.
function movieScene(base, path, frame) {
  const { mode, from, to, motion, count } = path;
  const t = frame / (motion === 'loop' ? count : count - 1);
  const u =
    motion === 'loop' ? (1 - Math.cos(2 * Math.PI * t)) / 2 : motion === 'smooth' ? t * t * (3 - 2 * t) : t;
  const value =
    u === 0 ? from : u === 1 ? to : mode === 'zoom' ? from * (to / from) ** u : from + (to - from) * u;
  if (mode === 'slide') return { ...base, ...alongNormal(base, value), slide: value };
  return { ...base, [mode]: value };
}

async function movieConfig({ width, height, fps }) {
  if (!window.VideoEncoder || !window.VideoFrame || !window.Mp4Muxer)
    throw new Error('MP4 export needs WebCodecs. Try desktop Chrome with hardware acceleration.');
  // Constrained baseline avoids reordered frames in the MP4 track.
  const blocks = Math.ceil(width / 16) * Math.ceil(height / 16);
  const codec =
    blocks <= 3600 && blocks * fps <= 108000
      ? 'avc1.42001f'
      : blocks <= 8192 && blocks * fps <= 245760
        ? 'avc1.420028'
        : 'avc1.42002a';
  const config = {
    codec,
    width,
    height,
    framerate: fps,
    bitrate: Math.min(codec === 'avc1.420028' ? 20000000 : 40000000, Math.round(width * height * fps * 0.38)),
    avc: { format: 'avc' },
    latencyMode: 'quality',
  };
  if (!(await VideoEncoder.isConfigSupported(config)).supported)
    throw new Error(
      'H.264 encoding is unavailable at this size and frame rate. Try 720p at 24 fps in Chrome.',
    );
  return config;
}

async function encodeMovie(base, path, target, signal, progress) {
  const { width, height, fps, count, samples } = path;
  const config = await movieConfig(path);
  signal.throwIfAborted();
  const muxer = new Mp4Muxer.Muxer({
    target: new Mp4Muxer.ArrayBufferTarget(),
    video: { codec: 'avc', width, height, frameRate: fps },
    fastStart: 'in-memory',
  });
  let failure,
    written = 0;
  const encoder = new VideoEncoder({
    output(chunk, metadata) {
      try {
        muxer.addVideoChunk(chunk, metadata);
        written++;
      } catch (error) {
        failure = error;
      }
    },
    error(error) {
      failure = error;
    },
  });
  function check() {
    signal.throwIfAborted();
    if (failure) throw failure;
    if (!ready) throw new Error('WebGPU disconnected. Reload to reconnect.');
  }
  const timestamp = (i) => Math.round((i * 1e6) / fps);
  try {
    encoder.configure(config);
    for (let i = 0; i < count; i++) {
      const scene = movieScene(base, path, i);
      for (let j = 0; j < samples; j++) {
        check();
        await submit(width, height, j, false, scene, target, {
          cancelled: () => signal.aborted || !ready,
          onPresent: () => {
            if (j !== samples - 1) return;
            const frame = new VideoFrame(target.canvas, {
              timestamp: timestamp(i),
              duration: timestamp(i + 1) - timestamp(i),
            });
            try {
              encoder.encode(frame, { keyFrame: i % (2 * fps) === 0 });
            } finally {
              frame.close();
            }
          },
        });
      }
      // Bound the queue without ever skipping a frame, even on a slow GPU.
      if (encoder.encodeQueueSize > 5) await encoder.flush();
      check();
      progress(i, scene);
    }
    await encoder.flush();
    check();
    if (written !== count) throw new Error('Incomplete video. Try a smaller size or lower frame rate.');
    muxer.finalize();
    return new Blob([muxer.target.buffer], { type: 'video/mp4' });
  } finally {
    if (encoder.state !== 'closed') encoder.close();
  }
}

function openMovie() {
  const base = { ...state };
  openDialog(
    'Render video',
    `
  <form id="movieForm">
    <div class="movieMonitor">
      <div class="movieScreen"><canvas id="movieCanvas" aria-label="Video preview"></canvas></div>
      <div class="movieTimeline">
        <button id="previewPlay" type="button" aria-label="Play preview">${svg('play')}</button>
        <input id="seek" type="range" min="0" step="1" value="0" aria-label="Preview frame">
        <output id="movieTime"></output>
      </div>
      <div class="movieInfo"><span id="movieValue"></span><span id="movieCount"></span></div>
    </div>
    <fieldset id="movieFields">
      <div class="motionTabs">
        <button type="button" id="pathZoom">Zoom</button>
        <button type="button" id="pathZ">Z slice</button>
        <button type="button" id="pathW">W</button>
        <button type="button" id="pathV">V</button>
        <button type="button" id="pathSlide">Slide</button>
        <button type="button" id="pathYaw">Yaw</button>
      </div>
      <div class="movieEndpoints">
        <label>From<input type="number" step="any" required id="movieFrom"></label>
        <button type="button" id="reverse" aria-label="Reverse path" title="Reverse path">${svg('swap')}</button>
        <label>To<input type="number" step="any" required id="movieTo"></label>
      </div>
      <label>Motion<select id="motion">
        <option value="smooth">Ease in and out</option>
        <option value="linear">Constant speed</option>
        <option value="loop">Loop · out and back</option>
      </select></label>
      <div class="moviePair">
        <label>Seconds<input id="seconds" type="number" min="1" max="60" step="1" required value="8"></label>
        <label>Frame rate<select id="fps"><option value="24">24 fps</option><option value="30" selected>30 fps</option><option value="60">60 fps</option></select></label>
      </div>
      <div class="moviePair">
        <label>Frame size<select id="movieSize">
          <option value="640x360">640 × 360</option>
          <option value="1280x720" selected>1280 × 720</option>
          <option value="1920x1080">1920 × 1080</option>
          <option value="1080x1080">1080 × 1080</option>
          <option value="1080x1920">1080 × 1920</option>
        </select></label>
        <label>Samples / pixel<select id="movieSamples"></select></label>
      </div>
    </fieldset>
    <div class="movieFooter">
      <div><span id="movieNote" role="status"></span> <a id="saveMovie" hidden>Save again</a></div>
      <button id="cancelMovie" type="button" hidden>Cancel</button>
      <button id="renderMovie" class="primary">${svg('download')}Render MP4</button>
    </div>
  </form>`,
  );
  videoOpen = true;
  const form = $('movieForm'),
    target = gpu.surface($('movieCanvas'));
  const from = $('movieFrom'),
    to = $('movieTo'),
    seek = $('seek'),
    play = $('previewPlay'),
    note = $('movieNote'),
    link = $('saveMovie');
  // Keep the framing of unusual viewport shapes, with even dimensions for H.264.
  const aspect = canvas.clientWidth / canvas.clientHeight;
  const edge = Math.min(1920, Math.sqrt(1920 * 1080 * Math.max(aspect, 1 / aspect)));
  const even = (x) => 2 * Math.floor(x / 2);
  const w = even(edge * Math.min(aspect, 1)),
    h = even(edge / Math.max(aspect, 1));
  if (Math.min(w, h) >= 64 && !Array.from($('movieSize').options).some((o) => o.value === w + 'x' + h))
    options('movieSize', [[w + 'x' + h, w + ' × ' + h + ' · View']]);
  function releaseDownload() {
    if (link.hidden) return;
    const url = link.href;
    link.hidden = true;
    link.removeAttribute('href');
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  options(
    'movieSamples',
    [1, 4, 8, 16, 32, 64, 128].map((n) => [n, n + '×']),
  );
  $('movieSamples').value = base.samples >= 4 ? '4' : '1';
  const modes = ['zoom', 'scale', 'wScale', 'vScale', 'slide', 'yaw'];
  const tabs = ['pathZoom', 'pathZ', 'pathW', 'pathV', 'pathSlide', 'pathYaw'];
  const labels = ['Zoom', 'Z', 'W', 'V', 'Slide', 'Yaw'];
  const paths = {
    slide: [0, Number((0.25 / base.zoom).toPrecision(6))],
    yaw: [base.yaw, base.yaw + 80],
    zoom: [base.zoom, base.zoom * (base.zoomDirection || base.zoom > MAX_ZOOM / 4 ? 0.25 : 4)],
  };
  tabs.forEach((id, i) => {
    const button = $(id),
      key = modes[i];
    button.hidden = base.dimension < [2, 3, 4, 5, 3, 3][i];
    button.onclick = () => setMode(key);
    if (paths[key]) return;
    const start = Number(base[key]);
    const delta = (Math.sign(start) || 1) * (Math.abs(start) >= 0.08 ? -0.08 : 0.08);
    paths[key] = [start, +(start + delta).toPrecision(12)];
    button.title = labels[i] + ' slice';
  });
  paths.zoom[1] = Math.max(0.01, paths.zoom[1]);
  if (paths.zoom[0] === paths.zoom[1]) paths.zoom[1] = base.zoom * 4;
  paths.zoom = paths.zoom.map((z) => (z >= 1e9 ? z.toExponential() : String(z)));
  let mode,
    request = 0,
    running = false,
    started,
    currentWork;
  const settings = () => {
    const [width, height] = $('movieSize').value.split('x').map(Number);
    const fps = +$('fps').value;
    return {
      mode,
      from: +from.value,
      to: +to.value,
      motion: $('motion').value,
      fps,
      width,
      height,
      samples: +$('movieSamples').value,
      count: fps * +$('seconds').value,
    };
  };
  function pause() {
    running = false;
    play.innerHTML = svg('play');
    play.setAttribute('aria-label', 'Play preview');
  }
  function display(path, i, scene) {
    seek.max = path.count - 1;
    seek.value = i;
    seek.style.setProperty('--at', (100 * i) / (path.count - 1) + '%');
    $('movieTime').textContent = (i / path.fps).toFixed(2) + ' s';
    $('movieCount').textContent = 'Frame ' + (i + 1) + ' / ' + path.count;
    $('movieValue').textContent =
      mode === 'zoom'
        ? Number(scene.zoom.toPrecision(6)) + '×'
        : labels[modes.indexOf(mode)] + '  ' + Number(Number(scene[mode]).toPrecision(7));
  }
  function schedulePreview() {
    if (!request && !exporting && dialog.open && form.isConnected) request = requestAnimationFrame(preview);
  }
  async function preview(now) {
    request = 0;
    if (busy || currentWork) return schedulePreview();
    if (!ready || !form.checkValidity()) return pause();
    const path = settings();
    let i = Math.min(+seek.value, path.count - 1);
    if (running) {
      i = Math.max(0, Math.floor(((now - started) * path.fps) / 1000));
      if (path.motion === 'loop') i %= path.count;
      else if (i >= path.count - 1) {
        i = path.count - 1;
        pause();
      }
    }
    const scene = movieScene(base, path, i);
    display(path, i, scene);
    const scale = Math.min(
      640 / path.width,
      360 / path.height,
      classicSystem(scene) ? 1 : Math.sqrt(systemBudget(scene, true) / (path.width * path.height)),
    );
    try {
      currentWork = submit(
        Math.round(path.width * scale),
        Math.round(path.height * scale),
        0,
        true,
        scene,
        target,
      );
      await currentWork;
      if (running) schedulePreview();
    } catch (error) {
      pause();
      note.textContent = error.message;
    } finally {
      currentWork = null;
    }
  }
  function changed() {
    pause();
    releaseDownload();
    to.setCustomValidity(
      from.value !== '' && to.value !== '' && +from.value === +to.value ? 'Choose different endpoints.' : '',
    );
    const valid = form.checkValidity();
    note.textContent = !valid
      ? 'Check the path endpoints and duration.'
      : mode === 'zoom'
        ? 'Zoom follows the current center. Preview uses one sample.'
        : mode === 'slide'
          ? 'Signed distance along the plane normal, in world units.'
          : mode === 'yaw'
            ? 'Rotate the slice around its center. Enter yaw angles in degrees.'
            : mode === 'scale'
              ? 'Move the center along world Z, keeping the plane orientation fixed.'
              : 'Each frame changes the initial ' +
                labels[modes.indexOf(mode)] +
                ' scale and reruns the simulation.';
    if (valid) schedulePreview();
  }
  function setMode(next) {
    if (mode === next) return;
    if (mode) paths[mode] = [from.value, to.value];
    mode = next;
    tabs.forEach((id, i) => $(id).setAttribute('aria-pressed', mode === modes[i]));
    const limit = mode === 'yaw' ? 360 : mode === 'slide' || mode === 'scale' ? 10000 : 2;
    for (const input of [from, to]) {
      input.min = mode === 'zoom' ? 0.01 : -limit;
      input.max = mode === 'zoom' ? MAX_ZOOM : limit;
    }
    [from.value, to.value] = paths[mode];
    seek.value = 0;
    changed();
  }
  $('reverse').onclick = () => {
    [from.value, to.value] = [to.value, from.value];
    seek.value = 0;
    changed();
  };
  $('movieFields').oninput = changed;
  seek.oninput = () => {
    pause();
    schedulePreview();
  };
  play.onclick = () => {
    if (running) return pause();
    if (!form.reportValidity()) return;
    if (seek.value === seek.max) seek.value = 0;
    running = true;
    started = performance.now() - (1000 * Number(seek.value)) / settings().fps;
    play.innerHTML = svg('pause');
    play.setAttribute('aria-label', 'Pause preview');
    schedulePreview();
  };
  dialog.addEventListener(
    'close',
    () => {
      running = false;
      cancelAnimationFrame(request);
      releaseDownload();
      target.unconfigure();
      videoOpen = false;
      invalidate();
    },
    { once: true },
  );
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (exporting) return;
    releaseDownload();
    pause();
    cancelAnimationFrame(request);
    request = 0;
    const path = settings(),
      abort = new AbortController();
    exporting = true;
    $('close').disabled = $('movieFields').disabled = play.disabled = seek.disabled = true;
    $('renderMovie').hidden = true;
    $('cancelMovie').hidden = false;
    $('cancelMovie').onclick = () => {
      abort.abort();
      note.textContent = 'Cancelling…';
    };
    note.textContent = 'Preparing encoder…';
    try {
      while (busy) await new Promise((resolve) => requestAnimationFrame(resolve));
      await currentWork;
      const start = performance.now();
      const blob = await encodeMovie(base, path, target, abort.signal, (i, scene) => {
        display(path, i, scene);
        const left = Math.ceil((((performance.now() - start) / 1000) * (path.count - i - 1)) / (i + 1));
        note.textContent = left ? 'Rendering · about ' + left + ' s left' : 'Finishing MP4…';
      });
      link.hidden = false;
      link.href = URL.createObjectURL(blob);
      link.download =
        'Fractube-' +
        (mode === 'zoom' ? 'zoom' : labels[modes.indexOf(mode)] + '-slice') +
        '-' +
        Date.now() +
        '.mp4';
      link.click();

      note.textContent = 'MP4 rendered · ' + path.count + ' frames · ' + (blob.size / 1e6).toFixed(1) + ' MB';
    } catch (error) {
      note.textContent = abort.signal.aborted ? 'Render cancelled.' : error.message;
    } finally {
      exporting = false;
      $('close').disabled = $('movieFields').disabled = play.disabled = seek.disabled = false;
      $('renderMovie').hidden = false;
      $('cancelMovie').hidden = true;
      schedulePreview();
    }
  };
  setMode('zoom');
}
