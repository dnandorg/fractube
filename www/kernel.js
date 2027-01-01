// The fragment stage only presents the running mean. Simulation and subpixel
// integration run once per new sample, irrespective of display refresh rate.
const kernel = /* wgsl */ `
struct Settings {
  size: vec2u, sampleIndex: u32, steps: u32,
  center: vec2f, pixel: f32, footprint: f32,
  density: f32, height: f32, kick: f32, threshold: f32,
  rotation: vec2f, projection: u32, field: u32,
  frequency: f32, phase: f32, contrast: f32, gain: f32,
  saturation: f32, legacy: u32, mirror: u32, gray: u32,
  split: f32,
  palette: array<vec4f, 8>,
}
@group(0) @binding(0) var<uniform> u: Settings;
@group(0) @binding(1) var<storage, read_write> film: array<vec4f>;

// Each column is respectively the orbit, its screen-x tangent and screen-y
// tangent. Differentiate r / (1 + |r|²)^(3/2) before the kick, then drift.
alias Jet = mat3x3f;
var<private> mode: u32;
// A specialized raw pipeline lets the shader compiler discard all tangent
// columns, rather than multiplying zero columns through the simulation.
override rawOnly: bool = false;
fn force(r: Jet) -> Jet {
  let a = r[0];
  let inv = inverseSqrt(1.0 + dot(a,a));
  let f = inv*inv*inv;
  if (rawOnly) { return Jet(a*f,vec3f(0),vec3f(0)); }
  let k = a * (3.0*inv*inv);
  return Jet(a, r[1] - k*dot(a,r[1]), r[2] - k*dot(a,r[2])) * f;
}
fn stretch(p: Jet, s: vec3f) -> Jet {
  return Jet(p[0]*s, p[1]*s, p[2]*s);
}
fn norm2(v: vec3f) -> f32 { return dot(v,v); }
fn spread(p: Jet) -> f32 { return norm2(p[1]) + norm2(p[2]); }

struct Trace { weight: f32, age: f32, light: f32, peak: f32 }
fn observe(t: Trace, v2: f32, radius2: f32, width2: f32) -> Trace {
  if (rawOnly || mode == 1u) {
    if (v2 > u.threshold*u.threshold) { return Trace(0, t.age, 0, 0); }
    return Trace(1, t.age+1, 0, 0);
  }
  let speed = sqrt(v2) / u.threshold;
  let escaped = smoothstep(0.90, 1.10, speed);
  let unresolved = smoothstep(0.012, 0.42, sqrt(width2));
  let w = t.weight * (1.0 - escaped) * (1.0 - unresolved);
  return Trace(w, t.age+w, t.light+w/(0.004+radius2), max(t.peak,w*speed));
}

// With the fifth body stationary the even sign flips form an invariant
// group. All four moving bodies are reflected copies and the origin stays
// fixed. Only the representative (+,+,+) has to be advanced.
fn symmetric(seed: Jet) -> Trace {
  var p = seed;
  var v = Jet();
  var t = Trace(1,0,0,0);
  for (var i = 0u; i < u.steps; i++) {
    let a = force(stretch(p,vec3f(0,2,2))) + force(stretch(p,vec3f(2,0,2)))
          + force(stretch(p,vec3f(2,2,0))) + force(p);
    v -= a;
    p += v;
    t = observe(t, norm2(v[0]), norm2(p[0]), spread(p));
    if (t.weight < 0.0001) { break; }
  }
  return t;
}

// Nonzero kick breaks the symmetry. Evaluate each unordered pair once and
// apply equal and opposite impulses. All ten forces use pre-drift positions.
fn general(seed: Jet) -> Trace {
  var a = seed;
  var b = stretch(seed,vec3f(1,-1,-1));
  var c = stretch(seed,vec3f(-1,1,-1));
  var d = stretch(seed,vec3f(-1,-1,1));
  var e = Jet();
  var va = Jet(); var vb = Jet(); var vc = Jet(); var vd = Jet();
  var ve = Jet(vec3f(u.kick),vec3f(0),vec3f(0));
  var t = Trace(1,0,0,0);
  for (var i = 0u; i < u.steps; i++) {
    let ab = force(b-a); let ac = force(c-a); let ad = force(d-a); let ae = force(e-a);
    let bc = force(c-b); let bd = force(d-b); let be = force(e-b);
    let cd = force(d-c); let ce = force(e-c); let de = force(e-d);
    va += ab+ac+ad+ae;
    vb += bc+bd+be-ab;
    vc += cd+ce-ac-bc;
    vd += de-ad-bd-cd;
    ve -= ae+be+ce+de;
    a += va; b += vb; c += vc; d += vd; e += ve;
    let v2 = max(max(norm2(va[0]),norm2(vb[0])),max(norm2(vc[0]),max(norm2(vd[0]),norm2(ve[0]))));
    let width2 = max(max(spread(a),spread(b)),max(spread(c),max(spread(d),spread(e))));
    t = observe(t, v2, norm2(a[0]), width2);
    if (t.weight < 0.0001) { break; }
  }
  return t;
}

fn shade(t: Trace) -> vec3f {
  var value = log2(1.0+t.age);
  if (mode == 2u) { value = log2(1.0+t.light*0.04); }
  if (mode == 3u) { value = 5.0*t.peak; }
  var rgb: vec3f;
  if (u.legacy == 1u) {
    // Keep the original normalization for raw counts. The continuous
    // observables need a shorter tonal range because they fade much earlier.
    let scalar = select(clamp((value-3.)*0.68,0.,1.),t.age/f32(u.steps),mode==1u);
    let h = 0.5 + 0.5*sin(scalar*u.frequency+u.phase);
    rgb = clamp(abs(fract(h+vec3f(0,2./3.,1./3.))*6.-3.)-1.,vec3f(0),vec3f(1));
    rgb = pow(mix(vec3f(1),rgb,u.saturation)*u.gain,vec3f(u.contrast));
  } else {
    let x = 7.0 * (1.0-abs(2.0*fract(value*u.frequency+u.phase/6.2831853)-1.0));
    let k = min(6u,u32(x));
    rgb = mix(u.palette[k].rgb,u.palette[k+1].rgb,x-f32(k));
    rgb = mix(vec3f(dot(rgb,vec3f(.2126,.7152,.0722))),rgb,u.saturation);
    rgb = pow(max(rgb,vec3f(0)),vec3f(u.contrast))*u.gain;
  }
  if (u.gray == 1u) { rgb = vec3f(dot(rgb,vec3f(.2126,.7152,.0722))); }
  return clamp(rgb,vec3f(0),vec3f(1));
}

@compute @workgroup_size(8,8)
fn integrate(@builtin(global_invocation_id) id: vec3u) {
  let extent = select(u.size, (u.size+1u)/2u, u.mirror == 1u);
  if (any(id.xy >= extent)) { return; }
  // The R2 low-discrepancy sequence always starts at the pixel center.
  let jitter = fract(0.5 + f32(u.sampleIndex)*vec2f(0.754877666,0.569840296))-0.5;
  let delta = (vec2f(id.xy)+0.5+jitter - 0.5*vec2f(u.size))*vec2f(1,-1);
  let r = u.rotation;
  let pt = u.center + u.pixel*vec2f(dot(delta,vec2f(r.x,-r.y)),dot(delta,r.yx));
  var xy = pt;
  var slope = vec2f(1);
  if (u.projection == 1u) { xy = sin(pt); slope = cos(pt); }
  // Frobenius norm is invariant to a rotation of the two screen axes.
  mode = u.field;
  if (mode == 4u) { mode = select(0u,1u,f32(id.x)+0.5 < u.split*f32(u.size.x)); }
  let dp = select(slope*u.footprint,vec2f(0),mode==1u);
  let seed = Jet(vec3f(xy,u.height),vec3f(dp.x,0,0),vec3f(0,dp.y,0))*u.density;
  var t: Trace;
  if (u.kick == 0.0) { t = symmetric(seed); } else { t = general(seed); }
  let color = shade(t);
  let index = id.y*extent.x + id.x;
  var mean = color*color;
  if (u.sampleIndex > 0u) {
    let last = film[index].rgb;
    mean = last + (mean-last)/f32(u.sampleIndex+1u);
  }
  film[index] = vec4f(mean,1);
}

@vertex fn vertex(@builtin(vertex_index) n: u32) -> @builtin(position) vec4f {
  return vec4f(f32((n<<1u)&2u)*2.-1.,f32(n&2u)*2.-1.,0,1);
}
@group(0) @binding(2) var<storage, read> image: array<vec4f>;
@fragment fn present(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  var p = vec2u(pos.xy);
  var width = u.size.x;
  if (u.mirror == 1u) {
    p = min(p,u.size-1u-p);
    width = (width+1u)/2u;
  }
  return vec4f(sqrt(image[p.y*width+p.x].rgb),1);
}
`;
