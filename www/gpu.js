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
    const makeCompute = (rawOnly, deep) =>
      device.createComputePipelineAsync({
        layout: 'auto',
        compute: { module, entryPoint: 'integrate', constants: { rawOnly, deep } },
      });
    [this.normal, this.raw, this.deep, this.deepRaw, this.present] = await Promise.all([
      makeCompute(false, false),
      makeCompute(true, false),
      makeCompute(false, true),
      makeCompute(true, true),
      device.createRenderPipelineAsync({
        layout: 'auto',
        vertex: { module, entryPoint: 'vertex' },
        fragment: { module, entryPoint: 'present', targets: [{ format }] },
      }),
    ]);
    this.uniform = device.createBuffer({
      size: 240,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    // At most 16 symmetric paths or 4 full five-body paths of 513 states.
    this.atlas = device.createBuffer({
      size: 384 * 1024,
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
    const bind = (pipeline, binding) =>
      device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: this.uniform } },
          { binding, resource: { buffer: this.film } },
          ...(binding === 1 ? [{ binding: 3, resource: { buffer: this.atlas } }] : []),
        ],
      });
    this.writes = new Map([this.normal, this.raw, this.deep, this.deepRaw].map((p) => [p, bind(p, 1)]));
    this.read = bind(this.present, 2);
  }

  async draw(s, w, h, sample, referenceHeight, target = this.context) {
    this.level = precisionFor(s);
    const deep = this.level > 1;
    const pipeline = deep
      ? s.field === 1
        ? this.deepRaw
        : this.deep
      : s.field === 1
        ? this.raw
        : this.normal;
    if (deep && sample === 0) {
      const key = JSON.stringify([
        this.level,
        s.panX,
        s.panY,
        s.zoom,
        s.dens,
        s.scale,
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
    const mirror = !deep && s.field !== 4 && !s.speed && !s.panX && !s.panY && s.angle % 45 === 0;
    this.resize(w, h, mirror, target.canvas);
    const angle = (s.angle * Math.PI) / 180;
    const data = new Float32Array(60);
    const ints = new Uint32Array(data.buffer);
    ints.set([w, h, sample, s.iter]);
    data.set([s.panX, s.panY, 2 / (h * s.zoom), (2 * s.filter) / (referenceHeight * s.zoom)], 4);
    data.set([s.dens, s.scale, s.speed, s.escape, Math.cos(angle), Math.sin(angle)], 8);
    ints.set([s.projection, s.field], 14);
    data.set([s.cf, s.ph, s.contract, s.brightness, s.sat], 16);
    ints.set([s.palette === 'Classic', mirror, s.grayscale], 21);
    data[24] = s.split;
    palettes[s.palette].forEach((hex, i) => {
      const c = parseInt(hex, 16);
      data.set([(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255], 28 + 4 * i);
    });
    const device = this.device;
    device.queue.writeBuffer(this.uniform, 0, data);
    const commands = device.createCommandEncoder();
    const compute = commands.beginComputePass();
    compute.setPipeline(pipeline);
    compute.setBindGroup(0, this.writes.get(pipeline));
    const span = mirror ? 16 : 8;
    compute.dispatchWorkgroups(Math.ceil(w / span), Math.ceil(h / span));
    compute.end();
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
    await device.queue.onSubmittedWorkDone();
  }
}
