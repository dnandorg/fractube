'use strict';

// Unit templates have mean squared coordinate 1, just like (±1,±1,±1).
// The screen and slice controls stretch the axes independently.
const polygons = {
  triangle: 3,
  square: 4,
  pentagon: 5,
  hexagon: 6,
  heptagon: 7,
  octagon: 8,
  nonagon: 9,
  decagon: 10,
};
for (let n = 11; n <= 20; n++) polygons[n + '-gon'] = n;

const solids = (() => {
  const phi = (1 + Math.sqrt(5)) / 2;
  const signs = [1, -1];
  const cube = [],
    octa = [],
    ico = [],
    dodeca = [];
  for (const x of signs) {
    for (const y of signs) {
      for (const z of signs) cube.push([x, y, z]);
      for (let k = 0; k < 3; k++) {
        const rotate = (v) => [...v.slice(k), ...v.slice(0, k)];
        ico.push(rotate([0, x, y * phi]));
        dodeca.push(rotate([0, x / phi, y * phi]));
        if (y === 1) octa.push(rotate([x, 0, 0]));
      }
    }
  }
  const flat = {};
  for (const [name, n] of Object.entries(polygons)) {
    // Start halfway between two vertices, putting a horizontal edge at the bottom.
    flat[name] = Array.from({ length: n }, (_, i) => {
      const theta = ((2 * i + 1) * Math.PI) / n;
      return [Math.SQRT2 * Math.sin(theta), -Math.SQRT2 * Math.cos(theta), 0];
    });
  }
  // Retain the original triangle's ordering, including the launched vertex.
  return {
    ...flat,
    triangle: signs.map((x) => [x * Math.sqrt(3 / 2), -Math.SQRT1_2, 0]).concat([[0, Math.SQRT2, 0]]),
    tetrahedron: [
      [1, 1, 1],
      [1, -1, -1],
      [-1, 1, -1],
      [-1, -1, 1],
    ],
    cube,
    octahedron: octa,
    dodecahedron: [...cube, ...dodeca],
    icosahedron: ico,
  };
})();
function classicSystem(s) {
  return (s.shape ?? 'tetrahedron') === 'tetrahedron' && (s.core ?? true) && (s.dimension ?? 3) === 3;
}
function systemSpec(s) {
  const shape = s.shape ?? 'tetrahedron',
    core = s.core ?? true,
    dim = s.dimension ?? 3;
  const vertices = solids[shape],
    n = vertices.length;
  const planar = Object.hasOwn(polygons, shape);
  const rows = vertices.map(([x, y, z]) => {
    if (dim === 2 && !planar) {
      // An oblique orthographic projection avoids overlapping front/back vertices.
      const a = (2 * x - y) / Math.sqrt(5);
      const b = (3 * x + 6 * y - 5 * z) / Math.sqrt(70);
      const f = Math.sqrt(3) / Math.hypot(x, y, z);
      return [a * f, b * f];
    }
    if (planar && dim > 2) {
      // Two perpendicular columns of equal length span the diagonal plane.
      return [(x * Math.sqrt(3)) / 2 + y / 2, (-x * Math.sqrt(3)) / 2 + y / 2, -y];
    }
    const f = Math.sqrt(dim === 2 ? 2 : 3) / Math.hypot(x, y, z);
    return [x * f, y * f, z * f].slice(0, dim);
  });
  // Add independent, centered coordinates where rank permits. In a
  // low-rank simplex, mix its existing axes to lift the plane instead.
  for (let axis = 3; axis < dim; axis++) {
    if (planar && n > 3) {
      // Extra coordinates are linear functions of the same two templates.
      // An arbitrary diagonal stretch therefore preserves coplanarity.
      rows.forEach((v, i) => {
        const [x, y] = vertices[i];
        v.push((x + (axis === 3 ? y : -y)) * Math.SQRT1_2);
      });
      continue;
    }
    let col = rows.map((_, i) => Math.sin((i + 1) * (axis + 0.73)));
    const mean = col.reduce((a, b) => a + b) / n;
    col = col.map((x) => x - mean);
    if (n > axis + 1) {
      for (let k = 0; k < axis; k++) {
        const dot = rows.reduce((a, r, i) => a + r[k] * col[i], 0) / n;
        col = col.map((x, i) => x - dot * rows[i][k]);
      }
    }
    const rms = Math.hypot(...col) / Math.sqrt(n);
    rows.forEach((v, i) => v.push(col[i] / rms));
  }
  if (core) rows.push(Array(dim).fill(0));
  const count = rows.length;
  return {
    shape,
    core,
    dim,
    rows,
    count,
    launch: core ? n : 0,
    strength: s.normalizeForce === false ? (s.force ?? 1) : (s.force ?? 5) / count,
  };
}

// A quadratic pair count makes full-resolution interaction expensive.
// Limit the interactive canvas only. PNG and video use their chosen size.
function systemBudget(s, preview) {
  const n = systemSpec(s).count;
  const cost = Math.max(1, (n * (n - 1)) / 20) * Math.max(1, s.iter / 96);
  return preview ? Math.max(12000, 120000 / cost) : Math.max(150000, 1600000 / Math.sqrt(cost));
}

// Orthogonal slice frame R_y(yaw) R_x(pitch) R_z(roll). Use exact quarter
// turns: a residual cos(90°) can overwhelm a tiny displacement at deep zoom.
function sliceFrame(s) {
  const trig = (deg) => {
    const a = (deg * Math.PI) / 180;
    return [Math.sin(a), Math.cos(a)].map((x) => (Math.abs(x) < 1e-15 ? 0 : x));
  };
  const enabled = s.dimension !== 2;
  const [sy, cy] = trig(enabled ? s.yaw || 0 : 0),
    [sp, cp] = trig(enabled ? s.pitch || 0 : 0),
    [sr, cr] = trig(s.angle || 0);
  const x = [cy, 0, -sy],
    y = [sy * sp, cp, cy * sp];
  const right = x.map((v, k) => cr * v + sr * y[k]);
  const up = x.map((v, k) => -sr * v + cr * y[k]);
  const normal = [sy * cp, -sp, cy * cp];
  return { right, up, normal, tilted: enabled && !!(s.yaw || s.pitch) };
}
function sliceOffset(frame, dx, dy, unit = 1) {
  return frame.right.map((v, i) => (dx * v + dy * frame.up[i]) * unit);
}
function translateCenter(s, delta) {
  return {
    panX: coordinate(s.panX, delta[0]),
    panY: coordinate(s.panY, delta[1]),
    scale: delta[2] ? coordinate(s.scale, delta[2]) : s.scale,
  };
}
function alongNormal(s, distance) {
  return translateCenter(
    s,
    sliceFrame(s).normal.map((x) => x * distance),
  );
}
