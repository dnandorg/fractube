# Fractube

Open `index.html` in a WebGPU browser with hardware acceleration, or run
`python3 -m http.server 8000 --bind 127.0.0.1` in this directory and visit
[localhost](http://127.0.0.1:8000). There is no build or network dependency.
Keep the JS, CSS, SVG and previews next to the HTML. A local file link only works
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

Drag to pan. Pinch, scroll or double-click to zoom. R resets the camera to
the origin at 1× and F toggles focus mode. Space starts or stops auto zoom.
The curved arrows in the sidebar restore a section of the selected preset.
Number boxes allow finer steps and wider limits than some sliders.

## The map

Let p be the point on the camera plane after zoom, rotation and translation.
Choose P(p) = p or (sin pₓ, sin pᵧ). The four initial positions are the even
sign flips of density × (Pₓ, Pᵧ, Z scale). The fifth starts at the origin.
Only the fifth has an initial velocity, (speed, speed, speed). The speed
input is a **component**, so the initial magnitude is √3 times its absolute
value. The other four bodies exert zero net force at the center on step one.
When this magnitude exceeds the raw escape speed every sample escapes at once.

For each body i, using only pre-step positions, compute

    F(r) = r / (1 + r·r)^(3/2)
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

    DF(r) h = (h − 3 r (r·h)/(1 + r·r)) / (1 + r·r)^(3/2)

Apply this derivative to each relative tangent, then kick and drift the
tangents in the same order as the bodies. The maximum over bodies of the
Frobenius norm of the 3×2 position derivative is the estimated spread σ.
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

- Each unordered pair supplies opposite impulses. The full kernel evaluates
  ten forces per step instead of twenty. At zero initial speed the even sign
  flips preserve the orbit and fix the center, so four forces suffice for a
  representative vertex. This reduction is exact in real arithmetic.
- For centered, zero-speed views at multiples of 45°, reflections and axis
  exchange allow a single quadrant to supply the image. Compare disables
  this optimization. A specialized raw pipeline drops tangent arithmetic.
- Motion uses reduced-size previews. Only one pass is submitted at a time.
  The renderer sleeps once refinement finishes. Storage costs 16 bytes per
  simulated pixel. The working image and PNG choices are capped at about
  eight megapixels. At high iteration counts with a moving center, lower
  resolution or samples to reduce latency.
- WGSL uses 32-bit floats. Deep zoom at nonzero coordinates can merge adjacent
  samples. The precision indicator is an estimate. Long chaotic orbits can
  differ across devices or force summation orders, even at ordinary zoom.

## Verification

Open [tests/check.html](tests/check.html) in a WebGPU browser. The independent
CPU reference computes all 20 directed forces in double precision and estimates
the tangent columns by centered finite differences. It compares 35 × 29 GPU
samples for both projections, raw and filtered escape, and two center speeds
over 14 steps. It also checks odd-sized reflection, deterministic restart and
a density perturbation of 10⁻⁷ on the original 64-step geometry.

On the tested Apple M1 Max in Chrome, all eight mean absolute errors were below
0.3 on an 8-bit scale. On the 400 × 400 perturbation check with a common
grayscale ramp and one sample per pixel, the mean brightness change was 1.459
levels for raw and 0.002 for filtered. This is a local sensitivity measurement,
not a universal error bound or a measurement of lost detail.
