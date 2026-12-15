import * as THREE from 'three';
import { EARTH_RADIUS_KM, DEG, loadCatalog, makeDemoCatalog, propagateObject, vectorMagnitude, formatKm } from './orbital-core.js';
import { createOrbitalScene } from './orbital-scene.js';

const $ = (id) => document.getElementById(id);
const canvas = $('visualiserCanvas');
const orbitalScene = createOrbitalScene(canvas);
orbitalScene.addLayer('LEO', 2000, 0x54bfd7);
orbitalScene.addLayer('MEO', 20200, 0x6a8cb3);
orbitalScene.addLayer('GEO', 35786, 0xe7a35f);

let objects = [];
let selectedObject = null;
let baseTime = new Date();
let timeOffsetMinutes = 0;
let playing = true;
const markers = new Map();
const debrisMarkers = [];
const orbitParent = new THREE.Group();
orbitalScene.root.add(orbitParent);
let catalogFetchedAt = null;

$('menuBtn').addEventListener('click', () => {
  const nav = document.querySelector('.module-topbar nav');
  const open = nav.classList.toggle('open');
  $('menuBtn').setAttribute('aria-expanded', String(open));
});
document.querySelectorAll('.module-topbar nav a').forEach((link) => {
  link.addEventListener('click', () => {
    document.querySelector('.module-topbar nav').classList.remove('open');
    $('menuBtn').setAttribute('aria-expanded', 'false');
  });
});

function pseudoRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (1664525 * value + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function makeDemonstrationObjects(demoObjects = makeDemoCatalog(baseTime).objects) {
  const generated = demoObjects;
  generated.forEach((object, index) => {
    object.category = index < 2 ? 'inactive' : 'demonstration';
  });
  const random = pseudoRandom(27721);
  for (let index = 0; index < 18; index += 1) {
    generated.push({
      id: `DEMO-FRAG-${String(index + 1).padStart(3, '0')}`,
      name: `DEMO FRAGMENT ${String(index + 1).padStart(2, '0')}`,
      kind: 'kepler',
      category: 'debris',
      source: 'Synthetic demonstration fragment; not cataloged or tracked.',
      epoch: baseTime,
      elements: {
        a: EARTH_RADIUS_KM + 300 + random() * 1400,
        e: 0.001 + random() * 0.025,
        i: (12 + random() * 145) * DEG,
        raan: random() * Math.PI * 2,
        argp: random() * Math.PI * 2,
        meanAnomaly: random() * Math.PI * 2
      }
    });
  }
  return generated;
}

function categoryColor(category) {
  if (category === 'inactive') return 0xe9a45f;
  if (category === 'debris') return 0xb9c6d1;
  if (category === 'demonstration') return 0x8eabbd;
  return 0x69d7e8;
}

function makeOrbitPoints(object, count = 88) {
  const periodMinutes = object.kind === 'tle' ? (Math.PI * 2) / object.satrec.no : 0;
  const periodSeconds = object.kind === 'tle'
    ? periodMinutes * 60
    : 2 * Math.PI * Math.sqrt((object.elements.a ** 3) / 398600.4418);
  const epoch = object.kind === 'tle' ? baseTime : object.epoch;
  const points = [];
  for (let index = 0; index <= count; index += 1) {
    const date = new Date(epoch.getTime() + periodSeconds * (index / count) * 1000);
    const state = propagateObject(object, date);
    if (state) points.push(state.position);
  }
  return points;
}

function selectObject(object) {
  selectedObject = object;
  $('selectedName').textContent = object.name;
  $('selectedClass').textContent = object.category === 'active' ? 'Operational · CelesTrak' :
    object.category === 'inactive' ? 'Inactive · demonstration' :
      object.category === 'debris' ? 'Debris · synthetic demonstration' : 'Satellite · demonstration';
  $('selectedSource').textContent = object.source === 'CelesTrak'
    ? `CelesTrak stations TLE · fetched ${catalogFetchedAt?.toLocaleString() || 'timestamp unavailable'} · NORAD ${object.id}`
    : object.source;
  document.querySelectorAll('.object-option').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.objectId === object.id));
  });
  updateClock();
}

function updateClock() {
  const date = new Date(baseTime.getTime() + timeOffsetMinutes * 60000);
  $('timeOffsetValue').textContent = `${timeOffsetMinutes > 0 ? '+' : ''}${timeOffsetMinutes} min`;
  $('timeReadout').textContent = date.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  $('sceneClock').textContent = date.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';

  objects.forEach((object) => {
    const state = propagateObject(object, date);
    const marker = markers.get(object.id);
    if (marker && state) {
      marker.position.copy(orbitalScene.toSceneVector(state.position));
      marker.visible = object.category !== 'debris' || $('showDebris').checked;
    }
  });

  if (selectedObject) {
    const state = propagateObject(selectedObject, date);
    if (state) {
      const altitude = vectorMagnitude(state.position) - EARTH_RADIUS_KM;
      $('selectedAltitude').textContent = formatKm(altitude);
      $('selectedSpeed').textContent = `${vectorMagnitude(state.velocity).toFixed(3)} km/s`;
      $('selectedPosition').textContent = `${state.position.x.toFixed(1)}, ${state.position.y.toFixed(1)}, ${state.position.z.toFixed(1)} km`;
    } else {
      $('selectedAltitude').textContent = 'Propagation unavailable';
      $('selectedSpeed').textContent = '—';
      $('selectedPosition').textContent = '—';
    }
  }
}

function renderObjectList() {
  const list = $('objectList');
  list.replaceChildren();
  objects.forEach((object) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'object-option';
    button.dataset.objectId = object.id;
    button.dataset.kind = object.category === 'active' ? 'tle' : object.category === 'debris' ? 'debris' : 'kepler';
    button.textContent = object.name;
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => selectObject(object));
    list.append(button);
  });
  $('objectCount').textContent = `${objects.length} OBJECTS`;
  if (objects[0]) selectObject(objects[0]);
}

async function initialise() {
  const catalog = await loadCatalog();
  baseTime = catalog.fetchedAt || new Date();
  catalogFetchedAt = catalog.fetchedAt;
  if (catalog.source === 'live') {
    objects = catalog.objects.map((object) => ({ ...object, category: 'active' }));
    objects.push(...makeDemonstrationObjects());
    $('dataStatus').textContent = `LIVE CELESTRAK · ${catalog.objects.length} STATION TLES · FETCHED ${catalog.fetchedAt.toISOString().slice(0, 16)}Z`;
  } else {
    objects = makeDemonstrationObjects(catalog.objects);
    $('dataBadge').classList.add('demo');
    $('dataStatus').textContent = 'DEMONSTRATION DATA · LIVE FEED UNAVAILABLE';
    $('selectedSource').textContent = catalog.warning;
  }

  for (const object of objects) {
    const marker = orbitalScene.addMarker(object, categoryColor(object.category), object.category === 'debris' ? 0.72 : 1);
    markers.set(object.id, marker);
    if (object.category !== 'debris') {
      const points = makeOrbitPoints(object);
      orbitalScene.addOrbitLine(points, categoryColor(object.category), object.category === 'active' ? 0.32 : 0.22, orbitParent, true);
    } else {
      debrisMarkers.push(marker);
    }
  }

  if (catalog.warning) $('dataStatus').title = catalog.warning;
  renderObjectList();
  $('timeOffset').addEventListener('input', (event) => {
    timeOffsetMinutes = Number(event.target.value);
    updateClock();
  });
  $('timePlay').addEventListener('click', () => {
    playing = !playing;
    $('timePlay').textContent = playing ? 'Ⅱ PAUSE' : '▶ PLAY';
  });
  document.querySelectorAll('[data-layer]').forEach((input) => {
    input.addEventListener('change', () => {
      const layer = orbitalScene.layers.get(input.dataset.layer);
      if (layer) layer.visible = input.checked;
    });
  });
  $('showDebris').addEventListener('change', () => {
    debrisMarkers.forEach((marker) => { marker.visible = $('showDebris').checked; });
  });
  orbitalScene.onSelect((object) => selectObject(object));

  let previousTick = performance.now();
  let animationHandle = 0;
  const animate = (now) => {
    if (playing && now - previousTick >= 500) {
      previousTick = now;
      timeOffsetMinutes += Number($('timeRate').value) * 0.5;
      if (timeOffsetMinutes > 180) timeOffsetMinutes = -180;
      $('timeOffset').value = timeOffsetMinutes;
      updateClock();
    }
    orbitalScene.render();
    animationHandle = requestAnimationFrame(animate);
  };
  animate(performance.now());
  window.addEventListener('pagehide', () => {
    cancelAnimationFrame(animationHandle);
    orbitalScene.dispose();
  }, { once: true });
}

initialise();
