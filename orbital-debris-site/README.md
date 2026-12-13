# ORBITAL — Orbital Debris Experience

A responsive single-page website with a scroll-scrubbed 64-frame cinematic sequence and an interactive Three.js orbital environment.

## Run locally

Because the project uses JavaScript modules, run it through a local web server rather than opening `index.html` directly.

- Python: `python -m http.server 8000`
- Then open `http://localhost:8000`

The Three.js and GSAP libraries and Google Fonts are loaded from CDNs, so an internet connection is required for the 3D scene and typography. The 64 optimised WebP sequence frames are included locally.

## Included

- 64 original sequence frames converted from PNG to high-quality WebP.
- Scroll-controlled cinematic sequence using GSAP ScrollTrigger.
- Responsive story sections and navigation.
- Interactive Three.js Earth/orbit scene with selectable satellites.
- Visibility toggles, debris density slider, pause/resume, reset and hypothetical collision scenario.

## Scientific note

The 3D scene uses illustrative objects and modelled trajectories. It is not connected to live tracking data and does not calculate real collision probabilities. The procedural globe is a visual representation, not a geographic or orbital data product.
