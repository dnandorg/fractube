# Fractube

[Launch Fractube](https://dnandorg.github.io/fractube/) · [Rendering notes](www/RENDERING.md) · [Run numerical checks](https://dnandorg.github.io/fractube/tests/check.html)

Explore a five-body fractal in WebGPU. Each screen location sets the initial positions of four vertices around a central body. Compare the original speed threshold with a continuous field that tracks how quickly nearby trajectories separate.

[![Astral Bloom](www/previews/0.webp)](https://dnandorg.github.io/fractube/)

Open `www/index.html` in a browser with WebGPU and hardware acceleration. No build is required. To serve locally, run `python3 -m http.server 8000 --bind 127.0.0.1 --directory www` from the repository root and visit [localhost](http://127.0.0.1:8000).

Start with **Original** in the preset menu. In **Rendering**, select **Compare · Raw / filtered** and drag the divider. Scroll to zoom, drag to pan, press F to focus, and press R to reset the camera.

GitHub Pages serves the root of `gh-pages`. To publish a committed update from the source branch, run `git subtree push --prefix=www origin gh-pages`.
