import * as THREE from 'three';
import {
  closestApproach,
  formatEci,
  formatKm,
  formatKmS,
  loadCatalog,
  propagateObject,
  stateDistanceKm
} from './orbital-core.js';
import { createOrbitalScene } from './orbital-scene.js';

const $ = (id) => document.getElementById(id);
const scene = createOrbitalScene($('analysisCanvas'));
const trajectoryGroup = new THREE.Group();
scene.root.add(trajectoryGroup);
const chartCanvas = $('separationChart');
const chartContext = chartCanvas.getContext('2d');
let objects = [];
let analysis = null;
let analysisDurationSeconds = 0;
let chartObserver;
let animationHandle = 0;

function setMenu() {
  const nav = document.querySelector('.module-topbar nav');
  const button = $('menuBtn');
  const open = nav.classList.toggle('open');
  button.setAttribute('aria-expanded', String(open));
}

$('menuBtn').addEventListener('click', setMenu);
document.querySelectorAll('.module-topbar nav a').forEach((link) => {
  link.addEventListener('click', () => {
    document.querySelector('.module-topbar nav').classList.remove('open');
    $('menuBtn').setAttribute('aria-expanded', 'false');
  });
});

function setDataState(catalog) {
  if (catalog.source === 'live') {
    $('dataStatus').textContent = `LIVE CELESTRAK · ${catalog.objects.length} STATION TLES · ${catalog.fetchedAt.toISOString().slice(0, 16)}Z`;
  } else {
    $('dataBadge').classList.add('demo');
    $('dataStatus').textContent = 'DEMONSTRATION DATA · LIVE FEED UNAVAILABLE';
    $('analysisMessage').textContent = catalog.warning;
    $('analysisMessage').classList.add('error');
  }
}

function fillObjectSelect(select, selectedId) {
  select.replaceChildren();
  objects.forEach((object) => {
    const option = document.createElement('option');
    option.value = object.id;
    option.textContent = object.name;
    select.append(option);
  });
  if (selectedId && objects.some((object) => object.id === selectedId)) select.value = selectedId;
  select.disabled = objects.length < 2;
}

function selectedObjects() {
  return [
    objects.find((object) => object.id === $('objectA').value),
    objects.find((object) => object.id === $('objectB').value)
  ];
}

function tracksAreIndistinguishable(objectA, objectB, start) {
  if (objectA.kind !== 'tle' || objectB.kind !== 'tle') return false;

  return [start, new Date(start.getTime() + 3600 * 1000)].every((date) => {
    const stateA = propagateObject(objectA, date);
    const stateB = propagateObject(objectB, date);
    if (!stateA || !stateB) return false;

    const relativeSpeed = Math.hypot(
      stateA.velocity.x - stateB.velocity.x,
      stateA.velocity.y - stateB.velocity.y,
      stateA.velocity.z - stateB.velocity.z
    );
    return stateDistanceKm(stateA.position, stateB.position) < 1e-6 && relativeSpeed < 1e-9;
  });
}

function clearSceneGroup() {
  for (const child of [...trajectoryGroup.children]) {
    trajectoryGroup.remove(child);
    child.geometry?.dispose();
    child.material?.dispose();
  }
}

function clearAnalysisReadouts() {
  analysis = null;
  clearSceneGroup();
  chartContext.clearRect(0, 0, chartCanvas.width, chartCanvas.height);
  $('minimumSeparation').textContent = '—';
  $('closestTime').textContent = 'No valid result for this pair';
  $('relativeSpeed').textContent = '—';
  $('propagationModel').textContent = '—';
  $('sampleSummary').textContent = 'No samples';
  $('sampleIndex').disabled = true;
  $('sampleSeparation').textContent = '—';
  $('positionA').textContent = '—';
  $('positionB').textContent = '—';
  $('sampleRelativeSpeed').textContent = '—';
}

function renderTrajectory() {
  if (!analysis) return;
  clearSceneGroup();
  const positionsA = analysis.series.map((sample) => sample.stateA.position);
  const positionsB = analysis.series.map((sample) => sample.stateB.position);
  scene.addOrbitLine(positionsA, 0x65d6e8, 0.88, trajectoryGroup);
  scene.addOrbitLine(positionsB, 0xe7a15f, 0.88, trajectoryGroup);

  const closestA = scene.toSceneVector(analysis.closest.stateA.position);
  const closestB = scene.toSceneVector(analysis.closest.stateB.position);
  const markerA = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 14, 12),
    new THREE.MeshBasicMaterial({ color: 0x69d8e9 })
  );
  const markerB = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 14, 12),
    new THREE.MeshBasicMaterial({ color: 0xe9a15d })
  );
  markerA.position.copy(closestA);
  markerB.position.copy(closestB);
  trajectoryGroup.add(markerA, markerB);
  const connector = new THREE.BufferGeometry().setFromPoints([closestA, closestB]);
  trajectoryGroup.add(new THREE.Line(connector, new THREE.LineDashedMaterial({
    color: 0xf2eee1,
    dashSize: 0.07,
    gapSize: 0.05,
    transparent: true,
    opacity: 0.8
  })));
  trajectoryGroup.children.at(-1)?.computeLineDistances();
}

function drawChart() {
  if (!analysis) return;
  const bounds = chartCanvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  chartCanvas.width = Math.round(bounds.width * pixelRatio);
  chartCanvas.height = Math.round(bounds.height * pixelRatio);
  chartContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  chartContext.clearRect(0, 0, bounds.width, bounds.height);

  const pad = { left: 47, right: 14, top: 16, bottom: 30 };
  const plotWidth = bounds.width - pad.left - pad.right;
  const plotHeight = bounds.height - pad.top - pad.bottom;
  const maxDistance = Math.max(...analysis.series.map((item) => item.separationKm), 1);
  const yMax = Math.ceil(maxDistance / 100) * 100 || 1;
  const pointX = (index) => pad.left + (index / Math.max(analysis.series.length - 1, 1)) * plotWidth;
  const pointY = (distance) => pad.top + (1 - distance / yMax) * plotHeight;

  chartContext.font = '8px "DM Mono", monospace';
  chartContext.fillStyle = '#8193a5';
  chartContext.strokeStyle = 'rgba(170,195,216,.15)';
  chartContext.lineWidth = 1;
  for (let tick = 0; tick <= 4; tick += 1) {
    const y = pad.top + plotHeight * tick / 4;
    chartContext.beginPath();
    chartContext.moveTo(pad.left, y);
    chartContext.lineTo(bounds.width - pad.right, y);
    chartContext.stroke();
    chartContext.fillText(`${Math.round(yMax * (1 - tick / 4))}`, 4, y + 3);
  }
  chartContext.fillText('0 h', pad.left, bounds.height - 8);
  chartContext.fillText(`${(analysisDurationSeconds / 3600).toFixed(0)} h`, bounds.width - 35, bounds.height - 8);
  chartContext.beginPath();
  analysis.series.forEach((sample, index) => {
    const x = pointX(index);
    const y = pointY(sample.separationKm);
    if (index === 0) chartContext.moveTo(x, y);
    else chartContext.lineTo(x, y);
  });
  chartContext.strokeStyle = '#71d5e5';
  chartContext.lineWidth = 2;
  chartContext.stroke();

  let minimumIndex = 0;
  analysis.series.forEach((sample, index) => {
    if (sample.separationKm < analysis.series[minimumIndex].separationKm) minimumIndex = index;
  });
  const sliderIndex = Math.max(0, Math.min(Number($('sampleIndex').value), analysis.series.length - 1));
  const selected = analysis.series[sliderIndex];
  chartContext.beginPath();
  chartContext.moveTo(pointX(sliderIndex), pad.top);
  chartContext.lineTo(pointX(sliderIndex), pad.top + plotHeight);
  chartContext.strokeStyle = 'rgba(239,169,100,.8)';
  chartContext.stroke();
  chartContext.beginPath();
  chartContext.arc(pointX(minimumIndex), pointY(analysis.series[minimumIndex].separationKm), 4, 0, Math.PI * 2);
  chartContext.fillStyle = '#f1a662';
  chartContext.fill();
  $('sampleSeparation').textContent = formatKm(selected.separationKm);
}

function updateSample() {
  if (!analysis) return;
  const index = Math.max(0, Math.min(Number($('sampleIndex').value), analysis.series.length - 1));
  const sample = analysis.series[index];
  $('positionA').textContent = formatEci(sample.stateA.position);
  $('positionB').textContent = formatEci(sample.stateB.position);
  $('sampleRelativeSpeed').textContent = formatKmS(sample.relativeVelocityKmS);
  $('sampleSeparation').textContent = formatKm(sample.separationKm);
  drawChart();
}

function calculate() {
  const [objectA, objectB] = selectedObjects();
  if (!objectA || !objectB || objectA.id === objectB.id) {
    $('analysisMessage').textContent = 'Choose two different orbital objects to compare.';
    $('analysisMessage').classList.add('error');
    return;
  }
  const start = new Date(`${$('analysisStart').value}:00Z`);
  if (!Number.isFinite(start.getTime())) {
    $('analysisMessage').textContent = 'Enter a valid analysis start time in UTC.';
    $('analysisMessage').classList.add('error');
    return;
  }
  if (tracksAreIndistinguishable(objectA, objectB, start)) {
    clearAnalysisReadouts();
    $('analysisMessage').textContent = 'These TLE records produce indistinguishable propagated tracks. Choose two objects with distinct orbital elements; this pair cannot provide a meaningful separation analysis.';
    $('analysisMessage').classList.add('error');
    return;
  }

  $('analyseButton').disabled = true;
  $('analysisMessage').textContent = 'Propagating both objects across the selected interval…';
  $('analysisMessage').classList.remove('error');
  requestAnimationFrame(() => {
    try {
      analysisDurationSeconds = Number($('analysisHours').value) * 3600;
      analysis = closestApproach(objectA, objectB, start, analysisDurationSeconds, 240);
      const closest = analysis.closest;
      $('minimumSeparation').textContent = formatKm(closest.separationKm);
      $('closestTime').textContent = `${closest.date.toISOString().replace('T', ' ').slice(0, 19)} UTC · within selected window`;
      $('relativeSpeed').textContent = formatKmS(closest.relativeVelocityKmS);
      $('propagationModel').textContent = objectA.kind === 'tle' && objectB.kind === 'tle' ? 'SGP4 / TLE' : 'TWO-BODY DEMO';
      $('sampleSummary').textContent = `${analysis.series.length} propagated samples · refined local minimum`;
      $('sampleIndex').max = String(analysis.series.length - 1);
      $('sampleIndex').value = '0';
      $('sampleIndex').disabled = analysis.series.length < 2;
      $('analysisMessage').textContent = `Analysis complete for ${objectA.name} and ${objectB.name}. These are propagated positions, not a collision forecast.`;
      renderTrajectory();
      updateSample();
    } catch (error) {
      $('analysisMessage').textContent = error instanceof Error ? error.message : 'The selected interval could not be propagated.';
      $('analysisMessage').classList.add('error');
    } finally {
      $('analyseButton').disabled = false;
    }
  });
}

async function initialise() {
  $('analysisStart').value = new Date().toISOString().slice(0, 16);
  const catalog = await loadCatalog();
  objects = catalog.objects;
  setDataState(catalog);
  fillObjectSelect($('objectA'));
  const firstObject = objects[0];
  const distinctSecondObject = firstObject && objects.find((object) =>
    object.id !== firstObject.id && !tracksAreIndistinguishable(firstObject, object, new Date())
  );
  fillObjectSelect($('objectB'), distinctSecondObject?.id || objects[1]?.id);
  $('objectA').disabled = objects.length < 2;
  $('objectB').disabled = objects.length < 2;
  $('analyseButton').disabled = objects.length < 2;
  $('analysisStart').classList.add('date-control');
  $('objectA').addEventListener('change', () => {
    if ($('objectA').value === $('objectB').value) {
      const alternative = objects.find((object) => object.id !== $('objectA').value);
      if (alternative) $('objectB').value = alternative.id;
    }
  });
  $('objectB').addEventListener('change', () => {
    if ($('objectA').value === $('objectB').value) {
      const alternative = objects.find((object) => object.id !== $('objectB').value);
      if (alternative) $('objectA').value = alternative.id;
    }
  });
  $('analyseButton').addEventListener('click', calculate);
  $('sampleIndex').addEventListener('input', updateSample);
  chartObserver = new ResizeObserver(drawChart);
  chartObserver.observe(chartCanvas);
  if (catalog.source === 'live') calculate();
  else $('analysisMessage').textContent = catalog.warning;

  const animate = () => {
    scene.render();
    animationHandle = requestAnimationFrame(animate);
  };
  animate();
  window.addEventListener('pagehide', () => {
    cancelAnimationFrame(animationHandle);
    chartObserver?.disconnect();
    scene.dispose();
  }, { once: true });
}

initialise();
