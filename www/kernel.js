// The fragment stage only presents the running mean. Simulation and subpixel
// integration run once per new sample, irrespective of display refresh rate.
const kernel = /* wgsl */ `
struct Settings {
  size: vec2u, sampleIndex: u32, steps: u32,
  center: vec2f, pixel: f32, footprint: f32,
  density: f32, height: f32, kick: f32, threshold: f32,
  tilted:u32, padding:u32, projection: u32, field: u32,
  frequency: f32, phase: f32, contrast: f32, gain: f32,
  saturation: f32, legacy: u32, mirror: u32, gray: u32,
  split: f32, probeX:u32, probeY:u32, count:u32,
  palette: array<vec4f, 8>,
  extra:vec4f, vertices:array<vec4f,42>,
  right:vec4f, up:vec4f,
}
@group(0) @binding(0) var<uniform> u: Settings;
@group(0) @binding(1) var<storage, read_write> film: array<vec4f>;

@group(0) @binding(3) var<storage, read> atlas: array<vec4f>;
override deep: bool = false;
var<private> relative: bool;
var<private> row: u32;
fn position(i:u32) -> vec3f {
  if (deep && relative) { return atlas[row+2u*i].xyz; }
  return vec3f(0);
}
fn velocity(i:u32) -> vec3f {
  if (deep && relative) { return atlas[row+2u*i+1u].xyz; }
  return vec3f(0);
}

// Each column is respectively the orbit, its screen-x tangent and screen-y
// tangent. Differentiate r / (1 + |r|²)^(3/2) before the kick, then drift.
alias Jet = mat3x3f;
var<private> mode: u32;
// A specialized raw pipeline lets the shader compiler discard all tangent
// columns, rather than multiplying zero columns through the simulation.
override rawOnly: bool = false;
fn force(r: Jet, base: vec3f) -> Jet {
  let d = r[0];
  let a = base+d;
  let inv = inverseSqrt(1.0 + dot(a,a));
  let f = inv*inv*inv;
  var kick = d*f;
  if (deep && relative) {
    // Rationalize F(base+d)-F(base). The small difference d never has
    // to survive subtraction of two rounded accelerations.
    let u0 = inverseSqrt(1.0 + dot(base,base));
    let q = dot(d,2.*base+d);
    let uv = u0*inv;
    kick -= base*(q*uv*uv*(u0*u0+uv+inv*inv)/(u0+inv));
  }
  kick *= u.extra.z;
  if (rawOnly) { return Jet(kick,vec3f(0),vec3f(0)); }
  let k = a * (3.0*inv*inv);
  let g = f*u.extra.z;
  return Jet(kick, (r[1] - k*dot(a,r[1]))*g, (r[2] - k*dot(a,r[2]))*g);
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

// Only the single-invocation inspector pipeline records states. The renderer
// specializes these branches away and uses the same integration functions.
override recording: bool = false;
override expanded: bool = false;
@group(0) @binding(4) var<storage, read_write> history: array<vec4f>;
fn recordState(step:u32,t:Trace){
  history[0]=vec4f(f32(step),f32(mode),0,0);
  history[1u+step*64u]=vec4f(t.weight,t.age,t.light,t.peak);
}
fn save(step:u32,i:u32,p:vec4f,v:vec4f,q:f32,dq:f32,t:Trace){
  let j=2u+step*64u+3u*i;
  history[j]=p; history[j+1u]=v; history[j+2u]=vec4f(q,dq,0,0);
  if(i==0u){recordState(step,t);}
}
fn save3(step:u32,i:u32,p:Jet,v:Jet,t:Trace) {
  save(step,i,vec4f(p[0]+position(i),0),vec4f(v[0]+velocity(i),0),0.,0.,t);
}
fn saveMirror(step:u32,p:Jet,v:Jet,t:Trace){
  let a=vec4f(p[0]+position(0u),0); let b=vec4f(v[0]+velocity(0u),0);
  save(step,0u,a,b,0.,0.,t);
  let s=vec4f(1,-1,-1,0);
  save(step,1u,a*s,b*s,0.,0.,t);
  save(step,2u,a*s.yxyw,b*s.yxyw,0.,0.,t);
  save(step,3u,a*s.yyxw,b*s.yyxw,0.,0.,t);
  save(step,4u,vec4f(0),vec4f(0),0.,0.,t);
}

// With the fifth body stationary the even sign flips form an invariant
// group. All four moving bodies are reflected copies and the origin stays
// fixed. Only the representative (+,+,+) has to be advanced.
fn symmetric(seed: Jet) -> Trace {
  var p = seed;
  var v = Jet();
  var t = Trace(1,0,0,0);
  if(recording){saveMirror(0u,p,v,t);}
  for (var i = 0u; i < u.steps; i++) {
    let c = position(0u);
    let a = force(stretch(p,vec3f(0,2,2)), c*vec3f(0,2,2))
          + force(stretch(p,vec3f(2,0,2)), c*vec3f(2,0,2))
          + force(stretch(p,vec3f(2,2,0)), c*vec3f(2,2,0)) + force(p,c);
    v -= a;
    p += v;
    row += 2u;
    let absoluteP = p[0]+position(0u);
    let absoluteV = v[0]+velocity(0u);
    t = observe(t, norm2(absoluteV), norm2(absoluteP), spread(p));
    if(recording){saveMirror(i+1u,p,v,t);}
    // Once the orbit has separated appreciably, its displacement is no
    // longer small. Continue in ordinary coordinates to avoid cancellation.
    if (deep && relative && norm2(p[0]) > 0.25) {
      p[0]=absoluteP; v[0]=absoluteV; relative=false;
    }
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
  var ve = Jet(select(vec3f(u.kick),vec3f(0),deep),vec3f(0),vec3f(0));
  var t = Trace(1,0,0,0);
  if(recording){
    save3(0u,0u,a,va,t);
    save3(0u,1u,b,vb,t);
    save3(0u,2u,c,vc,t);
    save3(0u,3u,d,vd,t);
    save3(0u,4u,e,ve,t);
  }
  for (var i = 0u; i < u.steps; i++) {
    let pa = position(0u); let pb = position(1u); let pc = position(2u);
    let pd = position(3u); let pe = position(4u);
    let ab = force(b-a,pb-pa); let ac = force(c-a,pc-pa); let ad = force(d-a,pd-pa); let ae = force(e-a,pe-pa);
    let bc = force(c-b,pc-pb); let bd = force(d-b,pd-pb); let be = force(e-b,pe-pb);
    let cd = force(d-c,pd-pc); let ce = force(e-c,pe-pc); let de = force(e-d,pe-pd);
    va += ab+ac+ad+ae;
    vb += bc+bd+be-ab;
    vc += cd+ce-ac-bc;
    vd += de-ad-bd-cd;
    ve -= ae+be+ce+de;
    a += va; b += vb; c += vc; d += vd; e += ve;
    row += 10u;
    let v2 = max(max(norm2(va[0]+velocity(0u)),norm2(vb[0]+velocity(1u))),max(norm2(vc[0]+velocity(2u)),max(norm2(vd[0]+velocity(3u)),norm2(ve[0]+velocity(4u)))));
    let width2 = max(max(spread(a),spread(b)),max(spread(c),max(spread(d),spread(e))));
    t = observe(t, v2, norm2(a[0]+position(0u)), width2);
  if(recording){
    save3(i+1u,0u,a,va,t);
    save3(i+1u,1u,b,vb,t);
    save3(i+1u,2u,c,vc,t);
    save3(i+1u,3u,d,vd,t);
    save3(i+1u,4u,e,ve,t);
  }
    if (deep && relative && max(max(norm2(a[0]),norm2(b[0])),max(norm2(c[0]),max(norm2(d[0]),norm2(e[0])))) > 0.25) {
      a[0]+=position(0u); va[0]+=velocity(0u);
      b[0]+=position(1u); vb[0]+=velocity(1u);
      c[0]+=position(2u); vc[0]+=velocity(2u);
      d[0]+=position(3u); vd[0]+=velocity(3u);
      e[0]+=position(4u); ve[0]+=velocity(4u);
      relative=false;
    }
    if (t.weight < 0.0001) { break; }
  }
  return t;
}

// For 2–5D bodies, store XYZW and the fifth coordinate separately.
// Each contains the coordinate and both screen derivatives. Inactive axes
// are zero in all templates, velocities and reference states.
fn many(seed: Jet) -> Trace {
  var p: array<mat3x4f,21>;
  var v: array<mat3x4f,21>;
  var q: array<vec3f,21>;
  var dq: array<vec3f,21>;
  var base: array<vec4f,21>;
  var fifth: array<f32,21>;
  var t = Trace(1,0,0,0);
  for(var i=0u;i<u.count;i++){
    let a = u.vertices[2u*i];
    let b = u.vertices[2u*i+1u];
    let w = select(u.extra.x*u.density,0.,deep);
    p[i] = mat3x4f(a*vec4f(seed[0],w),a*vec4f(seed[1],0),a*vec4f(seed[2],0));
    q[i].x = select(b.x*u.extra.y*u.density,0.,deep);
    v[i][0] = select(vec4f(b.y,b.y,b.z,b.w),vec4f(0),deep);
    dq[i].x = select(u.extra.w*b.y,0.,deep);
    if(deep){
      base[i]=atlas[row+3u*i];
      fifth[i]=atlas[row+3u*i+2u].x;
    }
    if(recording){
      var bv=vec4f(0); var bq=0.;
      if(deep){bv=atlas[row+3u*i+1u]; bq=atlas[row+3u*i+2u].y;}
      save(0u,i,p[i][0]+base[i],v[i][0]+bv,q[i].x+fifth[i],dq[i].x+bq,t);
    }
  }
  for(var step=0u;step<u.steps;step++){
    for(var i=0u;i<u.count;i++){
      var vi=v[i]; var di=dq[i];
      for(var j=i+1u;j<u.count;j++){
        let r=p[j]-p[i]; let h=q[j]-q[i];
        let b=base[j]-base[i]; let c=fifth[j]-fifth[i];
        let a=b+r[0]; let z=c+h.x;
        let inv=inverseSqrt(1.+dot(a,a)+z*z);
        let f=inv*inv*inv*u.extra.z;
        var kick=r[0]*f;
        var dh=vec3f(h.x*f,0,0);
        if(deep && relative){
          let u0=inverseSqrt(1.+dot(b,b)+c*c);
          let delta=dot(r[0],2.*b+r[0])+h.x*(2.*c+h.x);
          let uv=u0*inv;
          let corr=delta*uv*uv*(u0*u0+uv+inv*inv)/(u0+inv)*u.extra.z;
          kick-=b*corr; dh.x-=c*corr;
        }
        var acc=mat3x4f(kick,vec4f(0),vec4f(0));
        if(!rawOnly){
          let dx=3.*inv*inv*(dot(a,r[1])+z*h.y);
          let dy=3.*inv*inv*(dot(a,r[2])+z*h.z);
          acc[1]=(r[1]-a*dx)*f; acc[2]=(r[2]-a*dy)*f;
          dh.y=(h.y-z*dx)*f; dh.z=(h.z-z*dy)*f;
        }
        vi+=acc; v[j]-=acc;
        di+=dh; dq[j]-=dh;
      }
      v[i]=vi; dq[i]=di;
    }
    row+=3u*u.count;
    var maxV=0.; var radius=0.; var width=0.; var delta2=0.;
    for(var i=0u;i<u.count;i++){
      p[i]+=v[i]; q[i]+=dq[i];
      var bv=vec4f(0); var bq=0.;
      if(deep && relative){
        base[i]=atlas[row+3u*i]; bv=atlas[row+3u*i+1u];
        let pair=atlas[row+3u*i+2u];
        fifth[i]=pair.x; bq=pair.y;
        delta2=max(delta2,dot(p[i][0],p[i][0])+q[i].x*q[i].x);
      }
      let pos=p[i][0]+base[i]; let vel=v[i][0]+bv;
      let h=q[i].x+fifth[i]; let speed=dq[i].x+bq;
      maxV=max(maxV,dot(vel,vel)+speed*speed);
      if(i==0u){radius=dot(pos,pos)+h*h;}
      if(!rawOnly){width=max(width,dot(p[i][1],p[i][1])+dot(p[i][2],p[i][2])+dot(q[i].yz,q[i].yz));}
      if(recording){save(step+1u,i,pos,vel,h,speed,t);}
    }
    t=observe(t,maxV,radius,width);
    if(recording){recordState(step+1u,t);}
    if(t.weight<0.0001){break;}
    if(deep && relative && delta2>0.25){
      for(var i=0u;i<u.count;i++){
        p[i][0]+=base[i]; q[i].x+=fifth[i];
        v[i][0]+=atlas[row+3u*i+1u]; dq[i].x+=atlas[row+3u*i+2u].y;
        base[i]=vec4f(0); fifth[i]=0.;
      }
      relative=false;
    }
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
fn integrate(@builtin(global_invocation_id) invocation: vec3u) {
  var id=invocation;
  if(recording){
    if(any(id.xy!=vec2u(0))){return;}
    id=vec3u(u.probeX,u.probeY,0);
  } else { id.y += u.probeY; }
  let extent = select(u.size, (u.size+1u)/2u, u.mirror == 1u);
  if (any(id.xy >= extent)) { return; }
  // The R2 low-discrepancy sequence always starts at the pixel center.
  let jitter = fract(0.5 + f32(u.sampleIndex)*vec2f(0.754877666,0.569840296))-0.5;
  let delta = (vec2f(id.xy)+0.5+jitter - 0.5*vec2f(u.size))*vec2f(1,-1);
  var local = delta;
  var projection = vec4f(0);
  relative = deep;
  if (deep) {
    let ij = (4u*id.xy+2u)/u.size;
    let tile = atlas[4u*ij.y+ij.x];
    local -= tile.xy;
    projection = atlas[u32(tile.z)];
    row = u32(tile.z)+1u;
  }
  let offset = u.pixel*(local.x*u.right.xyz+local.y*u.up.xyz);
  let pt = select(u.center+offset.xy,offset.xy,deep);
  var xy = pt;
  var slope = vec2f(1);
  if (u.projection == 1u) {
    if (deep) {
      // sin(c+d)-sin(c) without subtracting nearly equal sines.
      let sn = select(sin(pt),pt,abs(pt)<vec2f(0.0002));
      let halfAngle = sin(0.5*pt);
      xy = projection.zw*sn - projection.xy*(2.*halfAngle*halfAngle);
      slope = projection.zw*cos(pt) - projection.xy*sn;
    } else { xy = sin(pt); slope = cos(pt); }
  }
  // The footprint lives in the slice plane, before the sine mapping.
  mode = u.field;
  if (mode == 4u) { mode = select(0u,1u,f32(id.x)+0.5 < u.split*f32(u.size.x)); }
  let dp = select(slope*u.footprint,vec2f(0),mode==1u);
  let point=vec3f(xy,select(u.height+offset.z,offset.z,deep));
  // Keep the original axis-aligned tangent basis for horizontal slices.
  var seed = Jet(point,vec3f(dp.x,0,0),vec3f(0,dp.y,0))*u.density;
  if(u.tilted==1u){
    let d=vec3f(dp,select(u.footprint,0.,mode==1u));
    seed=Jet(point,d*u.right.xyz,d*u.up.xyz)*u.density;
  }
  var t: Trace;
  if (expanded) { t = many(seed); } else if (u.kick == 0.0) { t = symmetric(seed); } else { t = general(seed); }
  if(recording){return;}
  let color = shade(t);
  let index = id.y*extent.x + id.x;
  var mean = color*color;
  if (u.sampleIndex > 0u) {
    let last = film[index].rgb;
    mean = last + (mean-last)/f32(u.sampleIndex+1u);
  }
  film[index] = vec4f(mean,t.age); // Latest unshaded lifetime for numerical checks.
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
