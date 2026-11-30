// waveGrid.js
// Heightmap wave solver shared by the 2D and 3D ripple views.
//
// Discrete 2D wave equation on a square grid:
//   h[t+1] = (2*h[t] - h[t-1] + c2 * laplacian(h[t])) * damping
// where laplacian is the 4-neighbour sum minus 4x the centre. Each cell
// oscillates based on how curved the surface is around it compared with
// where it was last step, and damping bleeds off a little energy per step.
//
// Ported from github.com/LKiker/ripple-simulation. The original allocated
// fresh nested arrays every frame; this keeps three flat Float32Arrays and
// rotates them, so a step does no allocation at all (matters a lot on
// phones, where per-frame garbage shows up as stutter).

export class WaveGrid {
  /** @param {number} size cells per side */
  constructor(size) {
    this.size = size;
    const n = size * size;
    this.prev = new Float32Array(n);
    this.curr = new Float32Array(n);
    this.next = new Float32Array(n);
  }

  /**
   * Advance one step. Border cells are never written, so they stay at 0
   * and act as a fixed (reflecting) edge, same as the original.
   * @param {number} c2 wave speed term, stable up to 0.5
   * @param {number} damping 0..1 energy kept per step
   */
  step(c2, damping) {
    const n = this.size;
    const p = this.prev;
    const c = this.curr;
    const out = this.next;

    for (let y = 1; y < n - 1; y++) {
      const row = y * n;
      for (let x = 1; x < n - 1; x++) {
        const i = row + x;
        const centre = c[i];
        const lap = c[i - n] + c[i + n] + c[i - 1] + c[i + 1] - 4 * centre;
        out[i] = (2 * centre - p[i] + c2 * lap) * damping;
      }
    }

    // rotate buffers: prev <- curr <- next <- (old prev, overwritten next step)
    this.prev = c;
    this.curr = out;
    this.next = p;
  }

  /**
   * Push the surface up in a circle with a linear falloff toward the edge.
   * @param {number} gx grid x
   * @param {number} gy grid y
   * @param {number} radius in cells
   * @param {number} strength height added at the centre
   */
  splash(gx, gy, radius, strength) {
    const n = this.size;
    const c = this.curr;
    const r = Math.max(1, Math.round(radius));

    for (let dy = -r; dy <= r; dy++) {
      const y = gy + dy;
      if (y < 1 || y > n - 2) continue; // keep borders at 0
      for (let dx = -r; dx <= r; dx++) {
        const x = gx + dx;
        if (x < 1 || x > n - 2) continue;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist <= r) {
          c[y * n + x] += strength * (1 - dist / r);
        }
      }
    }
  }

  clear() {
    this.prev.fill(0);
    this.curr.fill(0);
    this.next.fill(0);
  }
}

/**
 * Fixed-timestep driver: runs the solver at a steady 60 steps per second
 * whatever the display refresh rate is, so ripples move at the same speed
 * on a 60Hz laptop and a 120Hz phone. Caps catch-up steps so a slow frame
 * (or a backgrounded tab) can't spiral.
 */
export class StepClock {
  constructor(stepsPerSecond = 60, maxStepsPerFrame = 4) {
    this.dt = 1000 / stepsPerSecond;
    this.maxSteps = maxStepsPerFrame;
    this.last = 0;
    this.acc = 0;
  }

  reset() {
    this.last = 0;
    this.acc = 0;
  }

  /** @returns {number} how many solver steps to run this frame */
  tick(now) {
    if (!this.last) {
      this.last = now;
      return 1;
    }
    this.acc += now - this.last;
    this.last = now;
    let steps = Math.floor(this.acc / this.dt);
    if (steps > this.maxSteps) {
      steps = this.maxSteps;
      this.acc = 0;
    } else {
      this.acc -= steps * this.dt;
    }
    return steps;
  }
}
