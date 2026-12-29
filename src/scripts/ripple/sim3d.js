// sim3d.js
// 3D view: the same heightmap driving the vertices of a lit three.js plane.
// Changes from the original repo: renders into its container instead of
// the whole window, frames the plane for portrait screens, takes touch via
// Pointer Events (raycast against the canvas, not the window), and runs
// the solver on flat typed arrays.

import * as THREE from 'three';
import { WaveGrid, StepClock } from './waveGrid.js';
import { attachPointer } from './pointer.js';

const GRID_SIZE = 150;
const PLANE_SIZE = 15;
const HEIGHT_SCALE = 2;
const MAX_DPR = 2;

/**
 * @param {HTMLElement} container element the canvas is appended to
 * @param {{waveSpeed: number, damping: number, splashRadius: number, splashStrength: number}} params
 */
export function createSim3D(container, params) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true });
  } catch (err) {
    console.error(err);
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));
  const canvas = renderer.domElement;
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.touchAction = 'none';
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);

  const light = new THREE.DirectionalLight(0x7dd3fc, 2);
  light.position.set(0, 10, 0);
  scene.add(light);
  scene.add(new THREE.AmbientLight(0x406080, 1));

  const n = GRID_SIZE;
  const geometry = new THREE.PlaneGeometry(PLANE_SIZE, PLANE_SIZE, n - 1, n - 1);
  geometry.rotateX(-Math.PI / 2); // row 0 ends up at z = -PLANE_SIZE/2
  const material = new THREE.MeshStandardMaterial({
    color: 0x0c4a6e,
    metalness: 0,
    roughness: 0.5,
    emissive: 0x00111a,
    emissiveIntensity: 0.2,
  });
  const mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);

  const grid = new WaveGrid(n);
  const clock = new StepClock();
  const positions = geometry.attributes.position.array;

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  function resize() {
    const rect = container.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;

    // Original camera sat at (0, 12, 12) for a wide window. On square or
    // portrait stages the plane's sides got cut off, so pull back in
    // proportion to how narrow the view is.
    const pullBack = Math.min(2.2, Math.max(0.9, 1.05 / camera.aspect));
    camera.position.set(0, 12 * pullBack, 12 * pullBack);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }

  function updateGeometry() {
    const h = grid.curr;
    for (let i = 0; i < h.length; i++) {
      positions[i * 3 + 1] = h[i] * HEIGHT_SCALE;
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();
  }

  let rafId = 0;
  let running = false;

  // one frame: move the water on and draw it
  function advance(now) {
    const steps = clock.tick(now);
    for (let s = 0; s < steps; s++) grid.step(params.waveSpeed, params.damping);
    if (steps > 0) updateGeometry();
    renderer.render(scene, camera);
  }

  function frame(now) {
    if (!running) return;
    advance(now);
    rafId = requestAnimationFrame(frame);
  }

  // which grid cell is under a point of the view (-1..1, y up)
  function cellAt(x, y) {
    raycaster.setFromCamera(ndc.set(x, y), camera);
    const hit = raycaster.intersectObject(mesh)[0];
    if (!hit) return null;
    const half = PLANE_SIZE / 2;
    return {
      x: Math.floor(((hit.point.x + half) / PLANE_SIZE) * n),
      y: Math.floor(((hit.point.z + half) / PLANE_SIZE) * n),
    };
  }

  const detach = attachPointer(
    canvas,
    (e) => {
      const rect = canvas.getBoundingClientRect();
      return cellAt(((e.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((e.clientY - rect.top) / rect.height) * 2);
    },
    (gx, gy, scale) => grid.splash(gx, gy, params.splashRadius, params.splashStrength * scale)
  );

  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();
  renderer.render(scene, camera);

  return {
    // canvas, advance and splashView let the TV draw this view itself
    canvas,
    advance,
    /** Splash at a point of the view: 0..1 from its top left corner. */
    splashView(u, v, scale = 1) {
      const cell = cellAt(u * 2 - 1, 1 - v * 2);
      if (cell) grid.splash(cell.x, cell.y, params.splashRadius, params.splashStrength * scale);
    },
    start() {
      if (running) return;
      running = true;
      clock.reset();
      resize(); // container may have been display:none while hidden
      rafId = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(rafId);
    },
    clear() {
      grid.clear();
      updateGeometry();
    },
    splashAt(u, v, scale = 1) {
      grid.splash(Math.floor(u * n), Math.floor(v * n), params.splashRadius, params.splashStrength * scale);
    },
    destroy() {
      this.stop();
      detach();
      ro.disconnect();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
