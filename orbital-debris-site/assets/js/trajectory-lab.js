import * as THREE from 'three';
import { EARTH_MU_KM3_S2, EARTH_RADIUS_KM, DEG, propagateKepler, stateToElements } from './orbital-core.js';
import { createOrbitalScene } from './orbital-scene.js';

const $ = (id) => document.getElementById(id);
const scene = createOrbitalScene($('labCanvas'));
scene.addLayer('LEO', 2000, 0x54bfd7);
const originalGroup = new THREE.Group();
const modifiedGroup = new THREE.Group();
const scenarioGroup = new THREE.Group();
scene.root.add(originalGroup, modifiedGroup, scenarioGroup);
const epoch = new Date();
const originalElements = {
  a: EARTH_RADIUS_KM + 550,
  e: 0.02,
  i: 51.6 * DEG,
  raan: 42 * DEG,
  argp: 15 * DEG,
  meanAnomaly: 0.3
};
let animationHandle = 0;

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

function getElements() {
  return {
    a: EARTH_RADIUS_KM + Number($('altitude').value),
    e: Number($('eccentricity').value),
    i: Number($('inclination').value) * DEG,
    raan: Number($('raan').value) * DEG,
    argp: 15 * DEG,
    meanAnomaly: Number($('meanAnomaly').value) * DEG
  };
}

function clearGroup(group) {
  for (const child of [...group.children]) {
    group.remove(child);
    child.geometry?.dispose();
    child.material?.dispose();
  }
}

function orbitPoints(elements, count = 220) {
  const points = [];
  for (let index = 0; index <= count; index += 1) {
    const phasedElements = {
      ...elements,
      meanAnomaly: elements.meanAnomaly + (Math.PI * 2 * index) / count
    };
    const state = propagateKepler(phasedElements, epoch, epoch);
    if (state) points.push(state.position);
  }
  return points;
}

function makeReferenceOrbit() {
  scene.addOrbitLine(orbitPoints(originalElements), 0x61d7e8, 0.82, originalGroup, true);
}

function updateDerived(elements) {
  const periapsisKm = elements.a * (1 - elements.e);
  const apoapsisKm = elements.a * (1 + elements.e);
  const periodMinutes = (2 * Math.PI * Math.sqrt((elements.a ** 3) / EARTH_MU_KM3_S2)) / 60;
  $('altitudeValue').textContent = `${Number($('altitude').value).toLocaleString()} km`;
  $('inclinationValue').textContent = `${Number($('inclination').value).toFixed(1)}°`;
  $('raanValue').textContent = `${Number($('raan').value).toFixed(0)}°`;
  $('meanAnomalyValue').textContent = `${Number($('meanAnomaly').value).toFixed(0)}°`;
  $('eccentricityValue').textContent = elements.e.toFixed(3);
  $('periodValue').textContent = `${(periodMinutes / 60).toFixed(2)} h`;
  $('periapsisValue').textContent = `${Math.round(periapsisKm - EARTH_RADIUS_KM).toLocaleString()} km`;
  $('apoapsisValue').textContent = `${Math.round(apoapsisKm - EARTH_RADIUS_KM).toLocaleString()} km`;
  $('fragmentCountValue').textContent = $('fragmentCount').value;
  $('fragmentImpulseValue').textContent = `${Number($('fragmentImpulse').value).toFixed(2)} km/s`;
}

function refreshModifiedOrbit() {
  const elements = getElements();
  const highestEccentricity = Math.max(0, Math.min(0.65, 1 - ((EARTH_RADIUS_KM + 80) / elements.a)));
  $('eccentricity').max = highestEccentricity.toFixed(3);
  if (elements.e > highestEccentricity) {
    $('eccentricity').value = highestEccentricity.toFixed(3);
    elements.e = highestEccentricity;
  }
  updateDerived(elements);
  clearGroup(modifiedGroup);
  scene.addOrbitLine(orbitPoints(elements), 0xe9a15f, 0.9, modifiedGroup, true);
  return elements;
}

function pseudoRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (1664525 * value + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function runFragmentation() {
  clearGroup(scenarioGroup);
  const elements = getElements();
  const initialState = propagateKepler(elements, epoch, epoch);
  if (!initialState) {
    $('fragmentStatus').textContent = 'This parameter set cannot be propagated. Adjust the orbit before running a scenario.';
    return;
  }
  const count = Number($('fragmentCount').value);
  const impulse = Number($('fragmentImpulse').value);
  const random = pseudoRandom(81031);
  const timeOffsets = Array.from({ length: 25 }, (_, index) => index * 50);
  let created = 0;

  for (let index = 0; index < count; index += 1) {
    let dx = random() * 2 - 1;
    let dy = random() * 2 - 1;
    let dz = random() * 2 - 1;
    const length = Math.hypot(dx, dy, dz) || 1;
    dx /= length;
    dy /= length;
    dz /= length;
    const perturbedState = {
      position: initialState.position,
      velocity: {
        x: initialState.velocity.x + dx * impulse,
        y: initialState.velocity.y + dy * impulse,
        z: initialState.velocity.z + dz * impulse
      }
    };
    const fragmentElements = stateToElements(perturbedState);
    if (!Number.isFinite(fragmentElements.a) || fragmentElements.e >= 1 ||
        fragmentElements.a * (1 - fragmentElements.e) <= EARTH_RADIUS_KM) continue;

    const trail = timeOffsets.map((seconds) => {
      const state = propagateKepler(fragmentElements, new Date(epoch.getTime() + seconds * 1000), epoch);
      return state?.position;
    }).filter(Boolean);
    scene.addOrbitLine(trail, index % 4 === 0 ? 0xf2a361 : 0x9caab5, 0.36, scenarioGroup);
    const marker = new THREE.Mesh(
      new THREE.SphereGeometry(0.024, 8, 8),
      new THREE.MeshBasicMaterial({ color: index % 4 === 0 ? 0xf2a361 : 0xc3ced8 })
    );
    marker.position.copy(scene.toSceneVector(trail[trail.length - 1]));
    scenarioGroup.add(marker);
    created += 1;
  }

  $('fragmentStatus').textContent =
    `${created} of ${count} synthetic fragments propagated for 20 min after idealised Δv impulses of ${impulse.toFixed(2)} km/s. No impact physics or collision probability is modelled.`;
}

function resetLab() {
  $('altitude').value = '550';
  $('inclination').value = '51.6';
  $('raan').value = '42';
  $('meanAnomaly').value = '17';
  $('eccentricity').value = '0.02';
  $('fragmentCount').value = '24';
  $('fragmentImpulse').value = '0.08';
  clearGroup(scenarioGroup);
  $('fragmentStatus').textContent = 'No scenario running. Each particle uses an idealised velocity impulse followed by two-body propagation.';
  refreshModifiedOrbit();
}

function handleOrbitChange() {
  clearGroup(scenarioGroup);
  $('fragmentStatus').textContent = 'Orbit parameters changed; the previous fragmentation experiment was cleared.';
  refreshModifiedOrbit();
}

$('altitude').addEventListener('input', handleOrbitChange);
$('inclination').addEventListener('input', handleOrbitChange);
$('raan').addEventListener('input', handleOrbitChange);
$('meanAnomaly').addEventListener('input', handleOrbitChange);
$('eccentricity').addEventListener('input', handleOrbitChange);
$('fragmentCount').addEventListener('input', () => { $('fragmentCountValue').textContent = $('fragmentCount').value; });
$('fragmentImpulse').addEventListener('input', () => { $('fragmentImpulseValue').textContent = `${Number($('fragmentImpulse').value).toFixed(2)} km/s`; });
$('runFragmentation').addEventListener('click', runFragmentation);
$('resetLab').addEventListener('click', resetLab);

makeReferenceOrbit();
refreshModifiedOrbit();
const animate = () => {
  scene.render();
  animationHandle = requestAnimationFrame(animate);
};
animate();
window.addEventListener('pagehide', () => {
  cancelAnimationFrame(animationHandle);
  scene.dispose();
}, { once: true });
