# ORBITAL — Orbital Debris Experience

A responsive cinematic orbital story with three interactive tools: an orbital visualiser, traffic analysis, and a trajectory and collision lab.

## Run locally

The static pages can be served by any local web server. To also run the CelesTrak feed endpoint, use the Vercel CLI from this directory:

```powershell
npx vercel dev
```

Then open the local URL printed by Vercel. When served without the `/api/tle` function, the tools clearly switch to synthetic demonstration data.

Three.js, satellite.js, GSAP, and Google Fonts load from CDNs, so an internet connection is required for those libraries and fonts. The homepage animation uses 196 high-quality 1280×720 JPEG frames optimized from the supplied 4K sequence. It preloads and decodes the full sequence before enabling scroll playback to avoid first-use frame stutter.

## Features

- Scroll-scrubbed cinematic sequence using the supplied video frames, with progressive links to each feature.
- Interactive 3D orbital visualiser with selectable objects, altitude layers, and simulation-time controls.
- Orbital traffic analysis with propagated positions, relative velocity, separation, and closest-approach visualization.
- Trajectory lab with adjustable two-body orbital elements and a clearly hypothetical fragmentation experiment.
- Responsive layouts and navigation for desktop and mobile.

## Data and scientific assumptions

The visualiser and traffic analysis request the public CelesTrak station TLE feed through the same-origin `/api/tle` endpoint to avoid browser CORS restrictions. The Vercel function caches successful responses for 15 minutes; the UI shows the source and feed timestamp. If the feed or endpoint is unavailable, the pages use explicitly labelled synthetic demonstration objects instead.

TLE objects are propagated with SGP4 via satellite.js. Experimental orbits use simplified Newtonian two-body propagation. The displayed altitude bands and debris are illustrative; synthetic objects are not tracked objects. The tools do not calculate collision probability, and intersecting orbit paths alone do not imply a collision. The fragmentation experiment is hypothetical and does not model impact physics.
