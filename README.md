# Fractube

[Launch Fractube](https://dnandorg.github.io/fractube/) · [Rendering notes](www/RENDERING.md) · [Run numerical checks](https://dnandorg.github.io/fractube/tests/check.html)

Explore a five-body fractal in WebGPU. Each screen location sets the initial positions of four vertices around a central body. Compare the original speed threshold with a continuous field that tracks how quickly nearby trajectories separate.

[![Astral Bloom](www/previews/0.webp)](https://dnandorg.github.io/fractube/)

Open `www/index.html` in a browser with WebGPU and hardware acceleration. No build is required. To serve locally, run `python3 -m http.server 8000 --bind 127.0.0.1 --directory www` from the repository root and visit [localhost](http://127.0.0.1:8000).

Start with **Original** in the preset menu. In **Rendering**, select **Compare · Raw / filtered** and drag the divider. Scroll to zoom, drag to pan, press F to focus, and press R to reset the camera.

## Deep zoom

[Blue Rift · 10⁸×](https://dnandorg.github.io/fractube/?scene=Blue+Rift) · [Ember Veil · 10¹⁸×](https://dnandorg.github.io/fractube/?scene=Ember+Veil)

[![Blue Rift](www/previews/6.webp)](https://dnandorg.github.io/fractube/?scene=Blue+Rift)
[![Ember Veil](www/previews/7.webp)](https://dnandorg.github.io/fractube/?scene=Ember+Veil)

Leave precision on Automatic for normal use. Click the zoom number or press G to enter coordinates and magnification. Shift-click a point to check its raw escape count at two higher precisions. The reference-orbit renderer keeps neighboring samples distinct, though late escape counts remain sensitive to rounding.

## Publishing

GitHub Pages serves the root of `gh-pages`. To publish a committed update from the source branch, run `git subtree push --prefix=www origin gh-pages`.
