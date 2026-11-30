// sim2d.js
// Top-down 2D view: the heightmap drawn as a grid of WebGL points, coloured
// from deep blue (troughs) to near-white (crests). Same look as the
// original repo, but the canvas now sizes itself to its container, point
// size scales with it so the grid always tiles, and the position buffer is
// uploaded once instead of rebuilt every frame.

import { WaveGrid, StepClock } from './waveGrid.js';
import { attachPointer } from './pointer.js';

const GRID_SIZE = 250;
const MAX_DPR = 2;

const VERT = `
attribute vec2 vpos;
attribute vec3 vcol;
uniform float pointSize;
varying vec3 fcol;
void main() {
  gl_Position = vec4(vpos, 0.0, 1.0);
  gl_PointSize = pointSize;
  fcol = vcol;
}`;

const FRAG = `
precision lowp float;
varying vec3 fcol;
void main() {
  gl_FragColor = vec4(fcol, 1.0);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.error(gl.getShaderInfoLog(s));
    return null;
  }
  return s;
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{waveSpeed: number, damping: number, splashRadius: number, splashStrength: number}} params
 *   read live every frame, so the page's sliders just mutate this object
 */
export function createSim2D(canvas, params) {
  const gl = canvas.getContext('webgl', { antialias: false });
  if (!gl) return null;

  const vs = compile(gl, gl.VERTEX_SHADER, VERT);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error(gl.getProgramInfoLog(prog));
    return null;
  }
  gl.useProgram(prog);

  const n = GRID_SIZE;
  const grid = new WaveGrid(n);
  const clock = new StepClock();

  // Static positions: cell centres in clip space, row 0 at the bottom.
  const positions = new Float32Array(n * n * 2);
  const step = 2 / n;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 2;
      positions[i] = -1 + (x + 0.5) * step;
      positions[i + 1] = -1 + (y + 0.5) * step;
    }
  }
  const colors = new Float32Array(n * n * 3);

  const posBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'vpos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const colBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
  gl.bufferData(gl.ARRAY_BUFFER, colors, gl.DYNAMIC_DRAW);
  const aCol = gl.getAttribLocation(prog, 'vcol');
  gl.enableVertexAttribArray(aCol);
  gl.vertexAttribPointer(aCol, 3, gl.FLOAT, false, 0, 0);

  const uPointSize = gl.getUniformLocation(prog, 'pointSize');
  gl.clearColor(0, 0, 0, 1);

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    // +1 so neighbouring points overlap slightly instead of leaving gaps
    gl.uniform1f(uPointSize, Math.ceil(Math.max(w, h) / n) + 1);
  }

  function writeColors() {
    const h = grid.curr;
    for (let i = 0, j = 0; i < h.length; i++, j += 3) {
      const v = h[i];
      const t = ((v > 1 ? 1 : v < -1 ? -1 : v) + 1) / 2;
      colors[j] = 0.1 + 0.9 * t;
      colors[j + 1] = 0.3 + 0.7 * t;
      colors[j + 2] = 0.6 + 0.4 * t;
    }
  }

  let rafId = 0;
  let running = false;

  function frame(now) {
    if (!running) return;
    const steps = clock.tick(now);
    for (let s = 0; s < steps; s++) grid.step(params.waveSpeed, params.damping);

    writeColors();
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, colors);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, n * n);

    rafId = requestAnimationFrame(frame);
  }

  const detach = attachPointer(
    canvas,
    (e) => {
      const rect = canvas.getBoundingClientRect();
      const u = (e.clientX - rect.left) / rect.width;
      const v = (e.clientY - rect.top) / rect.height;
      if (u < 0 || u > 1 || v < 0 || v > 1) return null;
      // canvas y grows downward, grid row 0 is at the bottom
      return { x: Math.floor(u * n), y: n - 1 - Math.floor(v * n) };
    },
    (gx, gy, scale) => grid.splash(gx, gy, params.splashRadius, params.splashStrength * scale)
  );

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  return {
    start() {
      if (running) return;
      running = true;
      clock.reset();
      rafId = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(rafId);
    },
    clear() {
      grid.clear();
    },
    splashAt(u, v, scale = 1) {
      grid.splash(Math.floor(u * n), Math.floor(v * n), params.splashRadius, params.splashStrength * scale);
    },
    destroy() {
      this.stop();
      detach();
      ro.disconnect();
    },
  };
}
