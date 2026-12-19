# ORBITAL — Orbital Debris Experience

A responsive cinematic orbital story with three interactive tools: an orbital visualiser, traffic analysis, and a trajectory and collision lab.

## Run locally

The static pages can be served by any local web server. To also run the CelesTrak feed endpoint, use the Vercel CLI from this directory:

```powershell
npx vercel dev
```

Then open the local URL printed by Vercel. When served without the `/api/tle` function, the tools clearly switch to synthetic demonstration data.

Three.js, satellite.js, GSAP, and Google Fonts load from CDNs, so an internet connection is required for those libraries and fonts. The homepage sequence uses 172 optimized JPEG frames extracted from the supplied 1280×720 scroll-animation video, ending on the final supplied frame.

## Features

- Scroll-scrubbed cinematic sequence using the supplied video frames, with progressive links to each feature.
- Interactive 3D orbital visualiser with a NASA Blue Marble Earth surface, rotating cloud layer, approximate solar illumination, selectable objects, and simulation-time controls.
- Orbital traffic analysis with propagated positions, relative velocity, separation, and closest-approach visualization.
- Trajectory lab with adjustable semi-major axis, inclination, RAAN, initial mean anomaly, and eccentricity, plus a clearly hypothetical fragmentation experiment.
- Closest-approach analysis with an optional, explicitly hypothetical equal-mass collision scenario.
- Responsive layouts and navigation for desktop and mobile.

## Data and scientific assumptions

The visualiser and traffic analysis request the public CelesTrak station TLE feed through the same-origin `/api/tle` endpoint to avoid browser CORS restrictions. The Vercel function caches successful responses for 15 minutes; the UI shows the source and feed timestamp. If the feed or endpoint is unavailable, the pages use explicitly labelled synthetic demonstration objects instead.

The Earth surface uses NASA's Blue Marble Next Generation topography/bathymetry image ([NASA source](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/august/world.topo.bathy.200408.3x5400x2700.jpg)). Separate cloud, normal, specular, and city-light maps are static visual textures from the [Three.js planetary examples](https://github.com/mrdoob/three.js/tree/dev/examples/textures/planets); clouds and weather are not live observations. Earth orientation uses Greenwich mean sidereal time, and the Sun direction is a low-order approximate ephemeris for lighting, not a precision space-weather or observation product.

TLE objects are propagated with SGP4 via satellite.js in TEME. Synthetic experiments use simplified Newtonian two-body propagation in an inertial frame. The visualiser keeps live and synthetic objects separately labelled; its mixed-frame comparisons are approximate. TLEs can become stale, so epochs and retrieval time are shown where available. Marker models and orbital layers are schematic and enlarged for visibility; numerical readouts retain physical units.

Closest approach is a sampled-and-refined separation minimum, not a collision probability calculation. Intersecting orbital paths alone do not imply a collision. The optional collision scenario explicitly displaces and co-moves Object B to Object A's propagated state at the calculated minimum; its arbitrary impulses and two-body fragment trajectories are illustrative, not a validated breakup model. Impact physics, atmospheric drag, third-body perturbations, maneuver intent, object dimensions, mass, covariance, and collision probability are not modelled.
