class FractubeGPU {
  async init(canvas, fail) {
    const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter)
      throw new Error(
        'WebGPU is unavailable. Open in a WebGPU browser with hardware acceleration, using localhost, HTTPS or the local file.',
      );
    const device = (this.device = await adapter.requestDevice());
    device.addEventListener('uncapturederror', (e) => fail(e.error));
    device.lost.then((info) => fail(new Error('GPU disconnected. Reload to reconnect. ' + info.message)));
    const module = device.createShaderModule({ code: kernel });
    const errors = (await module.getCompilationInfo()).messages.filter((m) => m.type === 'error');
    if (errors.length) throw new Error(errors.map((e) => e.lineNum + ' ' + e.message).join('\n'));
    const format = navigator.gpu.getPreferredCanvasFormat();
    const makeCompute = (this.makeCompute = (rawOnly, deep, expanded = false, recording = false) =>
      device.createComputePipelineAsync({
        layout: 'auto',
        compute: { module, entryPoint: 'integrate', constants: { rawOnly, deep, expanded, recording } },
      }));
    [
      this.normal,
      this.raw,
      this.deep,
      this.deepRaw,
      this.wide,
      this.wideRaw,
      this.wideDeep,
      this.wideDeepRaw,
      this.present,
    ] = await Promise.all([
      makeCompute(false, false),
      makeCompute(true, false),
      makeCompute(false, true),
      makeCompute(true, true),
      makeCompute(false, false, true),
      makeCompute(true, false, true),
      makeCompute(false, true, true),
      makeCompute(true, true, true),
      device.createRenderPipelineAsync({
        layout: 'auto',
        vertex: { module, entryPoint: 'vertex' },
        fragment: { module, entryPoint: 'present', targets: [{ format }] },
      }),
    ]);
    this.uniform = device.createBuffer({
      size: 960,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    // Up to four 21-body paths with 12 floats per body at 513 steps.
    this.records = device.createBuffer({
      size: (1 + 513 * 64) * 16,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
    });
    this.probes = new Map();
    this.atlas = device.createBuffer({
      size: 3 * 1024 * 1024,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    this.format = format;
    this.context = this.surface(canvas);
  }

  surface(canvas) {
    const context = canvas.getContext('webgpu');
    context.configure({ device: this.device, format: this.format, alphaMode: 'opaque' });
    return context;
  }

  resize(w, h, mirror, canvas) {
    const device = this.device;
    const stride = mirror ? 2 : 1;
    const bytes = Math.ceil(w / stride) * Math.ceil(h / stride) * 16;
    if (w !== canvas.width || h !== canvas.height) {
      canvas.width = w;
      canvas.height = h;
    }
    if (this.film?.size === bytes) return;
    this.film?.destroy();
    this.film = device.createBuffer({ size: bytes, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
    this.bind = (pipeline, binding) =>
      device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: this.uniform } },
          { binding, resource: { buffer: this.film } },
          ...(binding === 1
            ? [
                { binding: 3, resource: { buffer: this.atlas } },
                { binding: 4, resource: { buffer: this.records } },
              ]
            : []),
        ],
      });
    this.writes = new Map();
    this.read = this.bind(this.present, 2);
  }

  async draw(s, w, h, sample, referenceHeight, target = this.context, { probe, onPresent, cancelled } = {}) {
    this.level = precisionFor(s);
    const deep = this.level > 1,
      raw = s.field === 1,
      expanded = !classicSystem(s);
    const spec = systemSpec(s);
    let pipeline = (
      expanded
        ? [this.wide, this.wideRaw, this.wideDeep, this.wideDeepRaw]
        : [this.normal, this.raw, this.deep, this.deepRaw]
    )[2 * Number(deep) + Number(raw)];
    if (probe) {
      if (!this.probes.has(pipeline)) this.probes.set(pipeline, this.makeCompute(raw, deep, expanded, true));
      pipeline = await this.probes.get(pipeline);
    }
    if (deep && sample === 0) {
      const key = JSON.stringify([
        this.level,
        s.panX,
        s.panY,
        s.zoom,
        s.dens,
        s.scale,
        s.wScale,
        s.vScale,
        s.dimension,
        s.core,
        s.shape,
        s.normalizeForce,
        s.force,
        s.pitch,
        s.yaw,
        s.speed,
        s.iter,
        s.angle,
        s.projection,
        s.escape,
        w,
        h,
        s.preview,
      ]);
      if (this.lastOrbit !== key) {
        const { data, count, digits } = orbitAtlas(s, w, h, this.level);
        this.device.queue.writeBuffer(this.atlas, 0, data);
        this.lastOrbit = key;
        this.tiles = count;
        this.digits = digits;
      }
    }
    const frame = sliceFrame(s);
    const mirror =
      !frame.tilted &&
      !expanded &&
      !deep &&
      s.field !== 4 &&
      !s.speed &&
      !s.panX &&
      !s.panY &&
      s.angle % 45 === 0;
    this.resize(w, h, mirror, target.canvas);
    const data = new Float32Array(240);
    const ints = new Uint32Array(data.buffer);
    ints.set([w, h, sample, s.iter]);
    data.set([s.panX, s.panY, 2 / (h * s.zoom), (2 * s.filter) / (referenceHeight * s.zoom)], 4);
    data.set([s.dens, s.scale, s.speed, s.escape], 8);
    ints.set([Number(frame.tilted), 0, s.projection, s.field], 12);
    data.set([s.cf, s.ph, s.contract, s.brightness, s.sat], 16);
    ints.set([s.palette === 'Classic', mirror, s.grayscale], 21);
    data[24] = s.split;
    ints[27] = spec.count;
    if (probe) {
      for (let k = 0; k < 2; k++)
        ints[25 + k] = mirror ? Math.min(probe[k], [w, h][k] - 1 - probe[k]) : probe[k];
    }
    data.set([s.wScale ?? 0, s.vScale ?? 0, spec.strength, Number(spec.dim === 5)], 60);
    data.set(frame.right, 232);
    data.set(frame.up, 236);
    if (expanded) {
      spec.rows.forEach((v, i) => {
        const kick = spec.launch === i ? s.speed : 0;
        data.set(v, 64 + i * 8);
        data.set([kick, spec.dim >= 3 ? kick : 0, spec.dim >= 4 ? kick : 0], 69 + i * 8);
      });
    }
    palettes[s.palette].forEach((hex, i) => {
      const c = parseInt(hex, 16);
      data.set([(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255], 28 + 4 * i);
    });
    const device = this.device;
    // Bound a dispatch by the worst-case pair work. A long render yields
    // between bands so a new edit or Cancel can retire it before presentation.
    const span = mirror ? 16 : 8;
    const groups = Math.ceil(h / span);
    const pairs = (spec.count * (spec.count - 1)) / 2;
    const batch = expanded ? Math.max(1, Math.floor(4e8 / (pairs * s.iter * w * span))) : groups;
    if (!this.writes.has(pipeline)) this.writes.set(pipeline, this.bind(pipeline, 1));
    let commands;
    for (let start = 0; start < groups; start += batch) {
      if (cancelled?.()) return;
      if (!probe) ints[26] = start * span;
      device.queue.writeBuffer(this.uniform, 0, data);
      commands = device.createCommandEncoder();
      const compute = commands.beginComputePass();
      compute.setPipeline(pipeline);
      compute.setBindGroup(0, this.writes.get(pipeline));
      if (probe) compute.dispatchWorkgroups(1);
      else compute.dispatchWorkgroups(Math.ceil(w / span), Math.min(groups - start, batch));
      compute.end();
      if (probe || start + batch >= groups) break;
      device.queue.submit([commands.finish()]);
      await device.queue.onSubmittedWorkDone();
    }
    if (probe) {
      const size = (1 + 64 * (s.iter + 1)) * 16;
      const out = device.createBuffer({ size, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
      commands.copyBufferToBuffer(this.records, 0, out, 0, size);
      device.queue.submit([commands.finish()]);
      try {
        await out.mapAsync(GPUMapMode.READ);
        return {
          data: new Float32Array(out.getMappedRange()).slice(),
          pixel: [ints[25], ints[26]],
          level: this.level,
        };
      } finally {
        out.destroy();
      }
    }
    const display = commands.beginRenderPass({
      colorAttachments: [
        {
          view: target.getCurrentTexture().createView(),
          loadOp: 'clear',
          storeOp: 'store',
        },
      ],
    });
    display.setPipeline(this.present);
    display.setBindGroup(0, this.read);
    display.draw(3);
    display.end();
    device.queue.submit([commands.finish()]);
    // WebGPU swap textures must be captured in this submission task.
    onPresent?.();
    await device.queue.onSubmittedWorkDone();
  }
}
