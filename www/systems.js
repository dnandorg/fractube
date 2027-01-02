'use strict';

// Unit templates have mean squared coordinate 1, just like (±1,±1,±1).
// The screen and slice controls stretch the axes independently.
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
  return {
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
  const rows = vertices.map(([x, y, z]) => {
    if (dim === 2 && shape !== 'triangle') {
      // An oblique orthographic projection avoids overlapping front/back vertices.
      const a = (2 * x - y) / Math.sqrt(5);
      const b = (3 * x + 6 * y - 5 * z) / Math.sqrt(70);
      const f = Math.sqrt(3) / Math.hypot(x, y, z);
      return [a * f, b * f];
    }
    if (shape === 'triangle' && dim > 2) {
      // An orthonormal plane perpendicular to the diagonal.
      return [(x * Math.sqrt(3)) / 2 + y / 2, (-x * Math.sqrt(3)) / 2 + y / 2, -y];
    }
    const f = Math.sqrt(dim === 2 ? 2 : 3) / Math.hypot(x, y, z);
    return [x * f, y * f, z * f].slice(0, dim);
  });
  // Add independent, centered coordinates where rank permits. In a
  // low-rank simplex, mix its existing axes to lift the plane instead.
  for (let axis = 3; axis < dim; axis++) {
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
    strength: s.normalizeForce === false ? 1 : 5 / count,
  };
}

// A quadratic pair count makes full-resolution interaction expensive.
// Limit the interactive canvas only. PNG and video use their chosen size.
function systemBudget(s, preview) {
  const n = systemSpec(s).count;
  const cost = Math.max(1, (n * (n - 1)) / 20) * Math.max(1, s.iter / 96);
  return preview ? Math.max(12000, 120000 / cost) : Math.max(150000, 1600000 / Math.sqrt(cost));
}
