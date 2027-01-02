# Fractube

[Launch Fractube](https://dnandorg.github.io/fractube/) · [Rendering notes](www/RENDERING.md) · [Run numerical checks](https://dnandorg.github.io/fractube/tests/check.html)

Explore an N-body fractal in WebGPU. A pixel sets the initial positions of a dynamical system. Watch the bodies move, inspect each kick and drift, and compare the raw speed threshold with a filtered field that tracks how quickly nearby trajectories separate.

[![Astral Bloom](www/previews/0.webp)](https://dnandorg.github.io/fractube/)

Open `www/index.html` in a browser with WebGPU and hardware acceleration. No build is required. To serve locally, run `python3 -m http.server 8000 --bind 127.0.0.1 --directory www` from the repository root and visit [localhost](http://127.0.0.1:8000).

Start with **Original** in the preset menu. In **Rendering**, select **Compare · Raw / filtered** and drag the divider. Scroll to zoom, drag to pan, press F to focus, and press R to reset the camera.

## Slice through the field

Try [Prism · triangle with core](https://dnandorg.github.io/fractube/?scene=Prism) or [Pentagonal Tide](https://dnandorg.github.io/fractube/?scene=Pentagonal+Tide). Open **Slice** and drag the diagram to tilt the plane. On the image, Alt-drag rotates, ordinary drag pans, and Alt-scroll moves through the field perpendicular to the plane. Press G to edit its XYZ center. Choose **Linear** for unwarped sections.

**Force multiplier** starts at 5. With **Divide by body count** checked, the four-body system uses 5 ÷ 4 = 1.25 per pair. Set the multiplier to 4 for unit strength or try 0 for free motion.

[![Prism](www/previews/8.webp)](https://dnandorg.github.io/fractube/?scene=Prism)

## Inspect a system

Open [a triangle in 2D](https://dnandorg.github.io/fractube/?v=2&shape=triangle&dimension=2&core=0), [the original five bodies in 3D](https://dnandorg.github.io/fractube/) or [an octahedron with a core in 5D](https://dnandorg.github.io/fractube/?v=2&shape=octahedron&dimension=5&core=1&zoom=1.5&vScale=0.045&samples=4). The **System** menu offers planar polygons from 3 to 20 sides and all five Platonic solids with or without a core. **Space** sets the number of coordinates in the physics.

Press **K** and tap the image. Step zero shows the starting geometry. Play or use the arrow keys to advance. Select a body, open **Forces** to compare its neighbors, or export the recorded states as CSV. See [the inspector and dimension conventions](www/RENDERING.md#inspect-a-pixel).

## Video

Choose **Export → Render video** or the camera icon beside Play. Preview a zoom, rotate the plane with **Yaw**, travel along its normal with **Slide**, or sweep Z, W or V where available. Set the endpoints, timing and frame size, then render a silent H.264 MP4 locally. Each output frame gets its own WebGPU render, even when the simulation runs slower than playback. Use a WebGPU browser with a WebCodecs H.264 encoder.

Try **Astral Bloom** with **Z slice**, 0.448 → 0.368, **Loop** and 10 seconds. See [video controls and rendering details](www/RENDERING.md#render-a-video).

## Deep zoom

[Blue Rift · 10⁸×](https://dnandorg.github.io/fractube/?scene=Blue+Rift) · [Ember Veil · 10¹⁸×](https://dnandorg.github.io/fractube/?scene=Ember+Veil)

[![Blue Rift](www/previews/6.webp)](https://dnandorg.github.io/fractube/?scene=Blue+Rift)
[![Ember Veil](www/previews/7.webp)](https://dnandorg.github.io/fractube/?scene=Ember+Veil)

Leave precision on Automatic for normal use. Click the zoom number or press G to enter coordinates and magnification. Shift-click a point to check its raw escape count at two higher precisions. The reference-orbit renderer keeps neighboring samples distinct, though late escape counts remain sensitive to rounding.

## Publishing

GitHub Pages serves the root of `gh-pages`. To publish a committed update from the source branch, run `git subtree push --prefix=www origin gh-pages`.
