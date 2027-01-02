# Fractube

Open `index.html` in a WebGPU browser with hardware acceleration, or run
`python3 -m http.server 8000 --bind 127.0.0.1` in this directory and visit
[localhost](http://127.0.0.1:8000). There is no build or network dependency.
Keep the JS, CSS, SVG, vendor and previews alongside the HTML. A local file link only works
where the same file path exists. To share across devices, serve this directory
over HTTPS. Saved presets use browser-local storage.

## A first experiment

1. Open the preset menu beside the logo and choose **Original**. This starts
   from the previous page's actual slider values, including the browser's
   step-aligned density, instead of its inconsistent URL defaults.
2. In **Rendering**, choose **Compare · Raw / filtered**. Drag the divider.
   At one sample per pixel, observe how the two sides change as you pan.
   Then try 16 or 64 samples. This isolates two different controls, the choice
   of observable and the number of spatial samples.
3. Choose **Filtered escape**. Increase **Footprint** to suppress more late
   detail. Decrease it to reveal fine structure. Zero disables the spread term
   and leaves the soft speed threshold active.
4. Type **0.01** in **Initial speed** to break reflection symmetry. Try
   **Orbit glow** with the Lagoon palette to see close approaches. Use
   **Peak speed** for a different picture of the same initial conditions.
5. The bookmark saves the current parameters and camera. **Share** copies a
   full-precision snapshot. **Export** rerenders the scene and omits the UI.
   In Compare mode the PNG includes both fields without a divider overlay.

Drag to pan. Pinch, scroll or double-click to zoom. R resets X and Y to
zero at 1×, retaining Z and orientation, and F toggles focus mode. Space starts or stops auto zoom.
The curved arrows in the sidebar restore a section of the selected preset.
Number boxes allow finer steps and wider limits than some sliders.

## Inspect a pixel

Choose **Inspect pixel** or press **K**, then click or tap the canvas. The
inspector reruns sample zero at that pixel’s center in the full-quality
WebGPU kernel with recording enabled. The displayed pixel may average many
subpixel trajectories. A mirrored pixel uses its source in the computed
quadrant. **Inputs and integration** reports the source when it differs.

1. Step zero shows the initial positions, velocities and template edges.
   Numbered buttons select individual vertices. **C** selects the core.
2. Play the trajectory, step with ← or →, or click the speed plot. The
   dashed line is the escape threshold. Raw counts exclude the crossing
   step. Filtered traces may stop before a speed crossing because their
   spread grows too large. The weight column tracks that loss of influence.
3. Choose any pair or triple of active axes. Drag a three-axis projection
   to rotate it and scroll to magnify it. **Fit step** follows the current
   radius in the selected axes. **Fixed scale** uses the largest radius in the recording so
   expansions and contractions are directly comparable. Trails show recent
   motion. Solo shows the selected trajectory and dims the other bodies.
4. The table shows the change in velocity from the previous step. Expand
   **Forces** to estimate each neighbor’s contribution to the *next* kick
   from the recorded positions. The white arrow shows their vector sum.
   Arrows share a scale within a step. Bars show full-dimensional magnitudes.
   The final step has no further integration in this sample.
5. **CSV** saves every body at every recorded step, including step zero,
   with all active position and velocity components, speed, weight,
   accumulated lifetime, glow and weighted peak speed. The recorded states
   are float32, including absolute states reconstructed from a reference.
   A late chaotic orbit can differ from a higher-precision point check.

## Slice through XYZ space

Open **Prism** and select **Slice**. The bright edge in the diagram marks
the top of the view. The amber arrow shows the positive normal. Drag the
diagram or Alt-drag the image to tilt around its center. Set yaw, pitch and
roll in degrees or snap to XY, XZ or YZ. The center stays fixed as you turn.

- Drag the image to move within the plane. Zoom stays anchored at the cursor
  unless center zoom is selected. Press G to enter X, Y, Z and zoom.
- Alt-scroll, use Page Up / Page Down, or drag **Slide along normal** to
  move perpendicular to the plane. The slider covers ±1 / zoom in world
  units per gesture and recenters on release. The ± buttons step by 0.05 / zoom.
- **Center Z** moves along world Z, which can run parallel to a tilted plane.
  In 2D only roll is available. In 4D and 5D the plane cuts XYZ with W and V fixed.

The sampling plane and the polygon of starting positions play different roles.
For image-plane coordinates u and v, one pixel samples the field at

    p = center + u right + v up
    [right up normal] = Ry(yaw) Rx(pitch) Rz(roll)

**Linear** uses p directly. **Sine** uses (sin pₓ, sin pᵧ, p_z).
The same point gives the same initial conditions from any orientation.
Filtered color can change because neighboring samples on the two planes
differ. The filter seeds its two derivatives along right and up, with the
sine slopes applied to the first two components.

## Geometry and dimensions

**System** chooses a centered template with one equal-mass body at each
vertex. Adding a core puts one more equal-mass body at the origin.

| Template | Vertices | With core |
| --- | ---: | ---: |
| Triangle | 3 | 4 |
| Square | 4 | 5 |
| Pentagon | 5 | 6 |
| Hexagon through 20-gon | 6–20 | 7–21 |
| Tetrahedron | 4 | 5 |
| Cube | 8 | 9 |
| Octahedron | 6 | 7 |
| Dodecahedron | 20 | 21 |
| Icosahedron | 12 | 13 |

**Space** selects 2, 3, 4 or 5 active coordinates. The same softened force
law uses every active component for separation, speed and tangent spread.
The force exponent stays fixed.

- A planar template starts as a regular polygon of radius √2 in 2D. In 3D
  its two coordinates (a,b) map to ((√3a+b)/2, (−√3a+b)/2, −b).
  All vertices lie in x+y+z=0 before stretching, at radius √3.
  For four or more vertices W and V use (a+b)/√2 and (a−b)/√2.
  Three vertices always span at most a plane and retain their earlier
  centered W and V coefficients for compatibility.
- The solids use their usual vertex directions, scaled to radius √3.
  In 2D they use an oblique orthographic projection. Extra columns in
  4D and 5D start at sin((i+1)(k+0.73)), with zero-based k = 3 for W and
  k = 4 for V. Subtract the mean, remove components along earlier columns
  when rank permits, then normalize to unit RMS.

Multiply each template row componentwise by (Pₓ, Pᵧ, Z, W, V) truncated to
the selected dimension, then multiply by density. This stretch generally
changes edge lengths. Initial speed is the starting velocity **per axis**
of the core, or body 1 without a core. All other bodies start at rest.
Stretching keeps the starting polygon and its core coplanar. A nonzero
launch can carry a body out of that plane.

**Force multiplier** sets M. With **Divide by body count** on, the
coefficient g for each pair is M / N, including the core in N. The default
g for a triangle with core is 5 / 4 = 1.25. With the box off, g = M.
**Unit force** chooses M so g = 1. The slider spans 0 to 12 and the number
box accepts −100 to 100. Zero turns off attraction, negative values repel.

## Render a video

Select the camera icon beside Play or choose **Export → Render video**.
The dialog uses a copy of the current view, including the full-precision
center, projection, palette, initial speed, iteration budget and precision
mode. Closing it restores the still view. Pan to the pocket you want first.

- **Zoom** changes magnification geometrically. For a deep dive, load
  **Ember Veil**, enter `1e18` and `1e20`, and choose 10 seconds at 30 fps.
  **Constant speed** covers the same number of doublings each second.
- **Yaw** rotates around the current center with pitch and roll fixed.
  Try **Prism** from −25° to 55° in six seconds.
- **Slide** translates the plane along its normal. Endpoints are signed
  distances from the current center in world units. Use small relative
  distances for deep views so the center retains its precision.
- **Z slice** sweeps the absolute center Z at fixed X and Y. Try
  **Astral Bloom** from 0.448 to 0.368 with **Loop**.
- **W** is available in 4D and 5D. **V** is available in 5D. The 2D
  kernel has no slice axis, so it only offers zoom.
- Drag the timeline to inspect a frame or press Play for a one-sample
  preview. The preview can skip frames to keep time. Pick the **View**
  size when available to match your viewport aspect, or use landscape,
  portrait or square. If the scene flickers, shorten the path, increase
  the duration or try filtered escape with more spatial samples.

**Render MP4** computes all samples for every frame, then downloads a silent
H.264 file. **Cancel** discards unfinished work. For N frames the one-way
paths use i/(N−1) to include both endpoints. Loop uses (1−cos(2πi/N))/2
to ease through the turn and wrap without duplicating frame zero. Timestamps
come from the frame index and requested frame rate, independent of GPU time.

Encoding runs locally with WebCodecs and the bundled MIT-licensed
`mp4-muxer` 5.2.2. Try desktop Chrome with hardware acceleration if H.264
encoding is unavailable. Clips are limited to 60 seconds and assembled
in memory. Long, high-rate renders can use several hundred MB. Start at
640 × 360 and one sample to check expensive views before rendering at 1080p.
Keep the tab open until the download starts.

## Deep zoom

[Blue Rift at 10⁸×](https://dnandorg.github.io/fractube/?scene=Blue+Rift) and
[Ember Veil at 10¹⁸×](https://dnandorg.github.io/fractube/?scene=Ember+Veil)
start near (π, π) in the sine projection. There, an entire view can be
narrower than the gap between two representable absolute coordinates.
Try **Rendering → Precision → Normal** to see the collapse, then restore
**Automatic**. Zoom in a few steps, pan, and save the view with the bookmark.

Click the zoom number or press **G** to edit the center and magnification.
The camera, bookmarks and shared links retain up to 48 decimal places in
each coordinate. Zoom accepts scientific notation up to 1e26. Shift-click
a location to check the raw escape count there. The CPU repeats the orbit
with 56 and 72 decimal places and reports any disagreement. Agreement is
evidence of stability at those precisions, not a proof. This check is for
the selected point, independent of the filtered color or subpixel sampling.

A solid field can be genuine. If all trajectories have already escaped at
the same step, zooming into that patch cannot create new boundaries. For a
region that survives to the current step limit, try increasing Iterations.

### How automatic precision works

The decision uses zoom × max(1, |center X|, |center Y|, |center Z|) in 3D. These are crossover
heuristics. The dropdown can force any mode for comparison.

- Below 512, **Normal** uses the direct 32-bit GPU map.
- From 512, **Deep** computes reference positions and velocities on the CPU
  in binary64, then uploads their float32 approximations for each step.
- From 10⁹, **Extreme** generates references with BigInt fixed-point
  arithmetic. It uses at least 36 decimal places, growing with zoom to 54.
  Even sine range reduction runs at this precision.

Each GPU sample starts as a displacement from its tile center. For sine
projection use sin(c+d) − sin(c) = cos(c) sin(d) − 2 sin(c) sin²(d/2).
For each pair let R be the reference separation, d its displacement, and

    u = 1 / sqrt(1 + R·R)
    v = 1 / sqrt(1 + (R+d)·(R+d))
    q = d·(2R+d)
    ΔF = d v³ − R q (uv)² (u² + uv + v²) / (u + v)

Multiply this unit-strength difference by g. Kick and drift the
offsets directly. Use the actual displaced separation for the screen
derivatives. This works with all ten interactions as well as the symmetric
reduction. When a position offset exceeds 0.5 in length, the sample
continues in absolute coordinates to avoid following a distant reference.

During motion a single orbit covers the frame. On refinement the CPU
propagates tangent columns scaled by a tile radius. A component above 0.25
before reference escape triggers a four-way subdivision. The limit is
16 leaves in symmetric Deep mode or four with a moving center or Extreme
precision. Reference paths are cached across subpixel passes. High step
counts and moving-center views can take longer to refine.

## The original five-body map

Let p be the point on the camera plane after zoom, rotation and translation.
Choose P(p) = p or (sin pₓ, sin pᵧ, p_z). The four initial positions are the even
sign flips of density × P(p). The fifth starts at the origin.
Only the fifth has an initial velocity, (speed, speed, speed). The speed
input is a **component**, so the initial magnitude is √3 times its absolute
value. The other four bodies exert zero net force at the center on step one.
When this magnitude exceeds the raw escape speed every sample escapes at once.

For each body i, using only pre-step positions, compute

    F(r) = g r / (1 + r·r)^(3/2)
    vᵢ ← vᵢ + Σⱼ≠ᵢ F(xⱼ − xᵢ)
    xᵢ ← xᵢ + vᵢ

This retains the original unit-step kick then drift. The escape criterion
is a speed crossing, not a proof of permanent gravitational escape. Changing
the integrator or step size would change the fractal. The original switched
between sine and linear projection based on zoom and pan. Here the projection
is explicit. Old query strings select their initial projection once. Old links
cannot recover values their encoder omitted or rounded.

## Why the image sparkles

Raw escape counts the number of completed steps before any speed exceeds
the threshold. A first-step escape returns zero. An orbit that reaches the
iteration limit returns that limit. Close initial conditions can cross at
very different steps. Mapping this discontinuous count through a high-contrast
palette exposes both subpixel structure and floating-point sensitivity. The
old 2× canvas depended on display resampling and could simply match the device
pixel ratio. It never guaranteed four integrated samples per device pixel.

The two mechanisms below can be used separately.

### 1. Filtered observables

Track two tangent vectors for each position and velocity, seeded from the
derivatives of the chosen projection. For displacement r and tangent h the
directional derivative is

    DF(r) h = g (h − 3 r (r·h)/(1 + r·r)) / (1 + r·r)^(3/2)

Apply this derivative to each relative tangent, then kick and drift the
tangents in the same order as the bodies. The maximum over bodies of the
Frobenius norm of the D×2 position derivative is the estimated spread σ.
It measures how quickly nearby trajectories separate, using the local
linear approximation. Rotation of the two screen axes preserves this norm.

A unit footprint spans 2 / (zoom × short edge) in camera coordinates.
The default lock uses a 720-pixel reference edge even on a Retina screen or
a large export. Unlock to use actual output pixels. Multiply the footprint by
the slider value. With q the maximum speed divided by the escape threshold,
accumulate a survival weight, starting at w₀ = 1.

    wₙ = wₙ₋₁ (1 − smoothstep(0.9, 1.1, qₙ)) (1 − smoothstep(0.012, 0.42, σₙ))
    filtered lifetime = Σ wₙ
    orbit glow = Σ wₙ / (0.004 + |x₀,ₙ|²)
    peak speed = maxₙ (wₙ qₙ)

The bands are visual tuning choices in units of threshold ratio and softened
position respectively. They are heuristics. The sum stops at the iteration
limit or below weight 0.0001. The filter deliberately changes the observable
and can suppress real fine structure. It does not reconstruct the exact
average raw escape count. Use **Raw escape** for the original discrete rule.

New palettes use a reflected gradient, with logarithmic lifetime or glow.
Classic retains the old sine-to-HSV mapping on raw counts. It rescales filtered
values separately because their useful range is much shorter. Use a modern
palette in Compare mode for identical color mapping on both sides.

### 2. Spatial integration

Every mode supports a deterministic R2 sequence inside each output pixel.
Start at the center. For subsequent samples take the fractional part of
(½, ½) + n (0.754877666, 0.569840296). Average squared display RGB in a
32-bit float buffer and take the square root for presentation, a gamma-2
approximation. Edits discard the mean. Increased samples reduce aliasing at
the cost of more passes. Extremely fine boundaries may still show grain.

## Work and limits

- Each unordered pair supplies opposite impulses. The original full kernel evaluates
  ten forces per step instead of twenty. At zero initial speed the even sign
  flips preserve the orbit and fix the center, so four forces suffice for a
  representative vertex. This reduction is exact in real arithmetic.
- For horizontal, centered, zero-speed views at multiples of 45°, reflections and axis
  exchange allow a single quadrant to supply the image. Compare disables
  this optimization. A specialized raw pipeline drops tangent arithmetic.
- General systems evaluate N(N−1)/2 pairs per step. The interactive canvas
  uses a smaller pixel budget for larger systems and expensive iteration
  settings. Full-size exports split heavy dispatches into horizontal bands
  and check for cancellation between them.
- Motion uses reduced-size previews. Only one pass is submitted at a time.
  The renderer sleeps once refinement finishes. Storage costs 16 bytes per
  simulated pixel. The working image and PNG choices are capped at about
  eight megapixels. At high iteration counts with a moving center, lower
  resolution or samples to reduce latency.
- GPU offsets still use float32. Reference orbits keep pixels distinct, but
  long chaotic orbits can disagree on the exact step of escape after they
  diverge from their reference. Higher precision for the reference alone
  cannot eliminate this. Prefer filtered escape for visual exploration and
  the CPU point check for individual raw counts.

## Verification

Open [tests/check.html](tests/check.html) in a WebGPU browser. The system
checks compare every body’s position and velocity against double-precision
directed forces for four steps across all 184 combinations. They also check
planarity, the same XYZ point on two slices, tilted filter derivatives,
5D reference displacements, recorded versus rendered lifetimes, mirrored
source selection and multiprecision counting.

The independent
CPU reference computes all 20 directed forces in double precision and estimates
the tangent columns by centered finite differences. It compares 35 × 29 GPU
samples for both projections, raw and filtered escape, and two center speeds
over 14 steps. It also checks zoom interpolation, signed Z paths, seamless loop timing,
odd-sized reflection, deterministic restart and
a density perturbation of 10⁻⁷ on the original 64-step geometry.

On the tested Apple M1 Max in Chrome, all eight mean absolute errors were below
0.3 on an 8-bit scale. On the 400 × 400 perturbation check with a common
grayscale ramp and one sample per pixel, the mean brightness change was 1.459
levels for raw and 0.002 for filtered. This is a local sensitivity measurement,
not a universal error bound or a measurement of lost detail.


The deep checks also exercise a moving center, tile consistency, coordinate
round trips and a view that collapses to a single value in Normal mode. For
the two extreme zooms the CPU uses sin(π+d) = −sin(d) as an independent
reference. On the tested GPU, the 43 × 37 filtered lifetime checks at 10¹⁸×
and 10²⁶× had mean absolute errors of 0.00023 and 0.00033 steps respectively.
The late raw count comparisons were less stable. At 96 and 120 steps,
86.55% and 77.00% of counts agreed exactly in those two patches. The tests
report those percentages separately from the filtered lifetime errors.
Results depend on the scene, iteration budget and device.
