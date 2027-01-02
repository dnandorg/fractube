'use strict';

// Preserve the camera center through drags, bookmarks and URLs. Small offsets
// are converted to decimals before adding them to a much larger coordinate.
const MAX_ZOOM = 1e26;
const CAMERA_DIGITS = 48;
const precisionNames = ['Auto', 'Normal', 'Deep', 'Extreme'];

function units(value, digits) {
  const match = /^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(String(value).trim());
  if (!match || !(match[2] || match[3]) || match[0].length > 128) return 0n;
  const fraction = match[3] || '';
  const exponent = digits + Math.max(-256, Math.min(256, Number(match[4] || 0))) - fraction.length;
  const m = BigInt(match[2] + fraction) * (match[1] === '-' ? -1n : 1n);
  return exponent >= 0 ? m * 10n ** BigInt(exponent) : m / 10n ** BigInt(-exponent);
}
function coordinate(center, offset = 0) {
  const v = units(center, CAMERA_DIGITS) + units(offset, CAMERA_DIGITS);
  const a = (v < 0n ? -v : v).toString().padStart(CAMERA_DIGITS + 1, '0');
  const str = (v < 0n ? '-' : '') + a.slice(0, -CAMERA_DIGITS) + '.' + a.slice(-CAMERA_DIGITS);
  if (v >= 10n ** BigInt(CAMERA_DIGITS + 4)) return 10000;
  if (v <= -(10n ** BigInt(CAMERA_DIGITS + 4))) return -10000;
  return units(+str, CAMERA_DIGITS) === v ? +str : str.replace(/0+$/, '').replace(/\.$/, '');
}
function precisionFor(s) {
  if (s.precision) return s.precision;
  const risk =
    (s.cameraZoom ?? s.zoom) *
    Math.max(1, Math.abs(s.panX), Math.abs(s.panY), s.dimension === 2 ? 0 : Math.abs(s.scale ?? 0));
  return risk >= 1e9 ? 3 : risk >= 512 ? 2 : 1;
}

// Same operations for float64 and for a variable precision decimal fixed-point
// reference. Only tile centers go through this code, never individual pixels.
const binary64 = {
  num: Number,
  real: Number,
  mul: (x, y) => x * y,
  inverseRoot: (x) => 1 / Math.sqrt(x),
  sine: Math.sin,
  cosine: Math.cos,
};
function decimalMath(digits) {
  const base = 10n ** BigInt(digits);
  const num = (x) => units(x, digits);
  const real = (x) => Number(x) / Number(base);
  const mul = (x, y) => (x * y) / base;
  const pi = num('3.14159265358979323846264338327950288419716939937510582097494459230781640628620899');
  function inverseRoot(x) {
    let v = num(1 / Math.sqrt(real(x)));
    // Newton iteration, seeded with ~15 correct decimal places.
    for (let n = 13; n < digits; n *= 2) v = mul(v, 3n * base - mul(x, mul(v, v))) / 2n;
    return v;
  }
  function sine(x) {
    x %= 2n * pi;
    if (x > pi) x -= 2n * pi;
    if (x < -pi) x += 2n * pi;
    if (x > pi / 2n) x = pi - x;
    if (x < -pi / 2n) x = -pi - x;
    const square = -mul(x, x);
    let sum = x,
      term = x;
    for (let i = 2n; term !== 0n; i += 2n) {
      term = mul(term, square) / (i * (i + 1n));
      sum += term;
    }
    return sum;
  }
  return { num, real, mul, inverseRoot, sine, cosine: (x) => sine(pi / 2n - x) };
}

// Each row describes a force from j on i. With zero kick, reflect a
// representative vertex instead of integrating five independent bodies.
const reflectedPairs = [
  [0, 0, 0, -2, -2],
  [0, 0, -2, 0, -2],
  [0, 0, -2, -2, 0],
  [0, 0, -1, -1, -1],
];
const bodyPairs = [];
for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) bodyPairs.push([3 * i, 3 * j]);

function track(s, math, x, y, radius, pointOnly = false, z = math.num(s.scale)) {
  const { num, real, mul, inverseRoot, sine, cosine } = math;
  const d = num(s.dens),
    zero = num(0),
    one = num(1);
  const px = s.projection ? sine(x) : x,
    py = s.projection ? sine(y) : y;
  const sx = s.projection ? real(cosine(x)) : 1,
    sy = s.projection ? real(cosine(y)) : 1;
  const classic = classicSystem(s);
  const spec = systemSpec(s);
  const dim = spec.dim;
  const reduced = classic && !s.speed;
  const rows = reduced ? spec.rows.slice(0, 1) : spec.rows;
  const scales = [px, py, z, num(s.wScale ?? 0), num(s.vScale ?? 0)];
  const p = rows.flatMap((row) => row.map((q, k) => mul(mul(d, scales[k]), num(q))));
  const v = p.map((_, k) => (!reduced && Math.floor(k / dim) === spec.launch ? num(s.speed) : zero));
  const pairs = reduced ? reflectedPairs : classic ? bodyPairs : [];
  if (!classic)
    for (let i = 0; i < rows.length; i++)
      for (let j = i + 1; j < rows.length; j++) pairs.push([dim * i, dim * j]);
  const strength = num(spec.strength);
  const block = classic ? 8 : 12;
  const stride = rows.length * block;
  const threshold = num(s.escape);
  const path = new Float32Array(pointOnly ? 4 : 4 + (s.iter + 1) * stride);
  path.set([real(px), real(py), sx, sy]);
  const dp = new Float64Array(2 * p.length),
    dv = dp.slice();
  const frame = sliceFrame(s);
  const slopes = [sx, sy, 1];
  rows.forEach((r, i) => {
    for (let k = 0; k < Math.min(dim, 3); k++) {
      const delta = radius * s.dens * slopes[k] * r[k];
      dp[i * dim + k] = delta * frame.right[k];
      dp[p.length + i * dim + k] = delta * frame.up[k];
    }
  });
  let probe = radius > 0;
  for (let step = 0; step <= s.iter; step++) {
    if (!pointOnly)
      for (let i = 0; i < p.length; i += dim) {
        const o = 4 + step * stride + (i / dim) * block;
        for (let k = 0; k < dim; k++) {
          path[o + (k === 4 ? 8 : k)] = real(p[i + k]);
          path[o + (k === 4 ? 9 : 4 + k)] = real(v[i + k]);
        }
      }
    if (step === s.iter) break;
    for (const pair of pairs) {
      const [i, j] = pair;
      const r = [];
      for (let k = 0; k < dim; k++) {
        const q = p[i + k];
        r[k] = i !== j ? p[j + k] - q : pair[k + 2] === 0 ? zero : pair[k + 2] === -1 ? -q : -q - q;
      }
      let den = one;
      for (const q of r) den += mul(q, q);
      const inv = inverseRoot(den);
      let f = mul(inv, mul(inv, inv));
      if (spec.strength !== 1) f = mul(f, strength);
      for (let k = 0; k < dim; k++) {
        const impulse = mul(r[k], f);
        v[i + k] += impulse;
        if (i !== j) v[j + k] -= impulse;
      }
      if (probe) {
        const u = r.map(real),
          factor = real(f),
          coeff = 3 * real(inv) ** 2;
        for (let l = 0; l < dp.length; l += p.length) {
          const t = u.map((_, k) => (i === j ? dp[l + i + k] * pair[k + 2] : dp[l + j + k] - dp[l + i + k]));
          const radial = coeff * u.reduce((a, x, k) => a + x * t[k], 0);
          for (let k = 0; k < dim; k++) {
            const delta = factor * (t[k] - u[k] * radial);
            dv[l + i + k] += delta;
            if (i !== j) dv[l + j + k] -= delta;
          }
        }
      }
    }
    if (pointOnly) {
      // Retain full fixed-point precision for the threshold, too.
      for (let i = 0; i < v.length; i += dim) {
        let v2 = zero;
        for (let k = 0; k < dim; k++) v2 += v[i + k] * v[i + k];
        if (v2 > threshold * threshold) return step;
      }
    }
    for (let i = 0; i < p.length; i++) p[i] += v[i];
    if (probe) {
      for (let i = 0; i < dp.length; i++) dp[i] += dv[i];
      for (let i = 0; i < p.length; i += dim) {
        if (Math.hypot(...v.slice(i, i + dim).map(real)) > s.escape) probe = false;
      }
      if (probe && dp.some((t) => Math.abs(t) > 0.25)) return { split: true };
    }
  }
  return pointOnly ? s.iter : { path, split: false };
}
function pointCount(s, x, y, digits) {
  const math = decimalMath(digits);
  return track(s, math, math.num(x), math.num(y), 0, true);
}

function orbitAtlas(s, w, h, level) {
  const digits = level === 3 ? Math.max(36, Math.ceil(Math.log10(s.zoom)) + 28) : 0;
  const math = digits ? decimalMath(digits) : binary64;
  const { num } = math;
  const frame = sliceFrame(s);
  const pixel = 2 / (h * s.zoom);
  // A 4×4 lookup table maps each invocation to a quadtree leaf. Keep
  // interactive previews cheap, then subdivide for the final pass.
  const maxDepth = s.preview ? 0 : level === 3 || s.speed || !classicSystem(s) ? 1 : 2;
  const table = new Float32Array(16 * 4);
  const leaves = [];
  let length = table.length;
  function visit(x, y, span, depth) {
    const cx = ((x + span / 2) / 4 - 0.5) * w,
      cy = (0.5 - (y + span / 2) / 4) * h;
    const offset = sliceOffset(frame, cx, cy, pixel);
    const px = num(s.panX) + num(offset[0]),
      py = num(s.panY) + num(offset[1]),
      pz = num(s.scale) + num(offset[2]);
    const radius = depth < maxDepth ? (Math.hypot(w, h) * pixel * span) / 8 : 0;
    const { path, split } = track(s, math, px, py, radius, false, pz);
    if (split) {
      for (let i = 0; i < 4; i++)
        visit(x + ((i % 2) * span) / 2, y + ((i >> 1) * span) / 2, span / 2, depth + 1);
      return;
    }
    for (let j = y; j < y + span; j++)
      for (let i = x; i < x + span; i++) table.set([cx, cy, length / 4, 0], 4 * (4 * j + i));
    leaves.push(path);
    length += path.length;
  }
  visit(0, 0, 4, 0);
  const data = new Float32Array(length);
  data.set(table);
  let offset = table.length;
  for (const path of leaves) {
    data.set(path, offset);
    offset += path.length;
  }
  return { data, count: leaves.length, digits };
}
