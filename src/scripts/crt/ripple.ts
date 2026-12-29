// ripple.ts
// The ripple simulation as a TV channel. It uses the same wave solver as the
// /ripple/ page, but paints into the TV picture, so it gets the curved glass,
// glow and scanlines like everything else on the screen.
import { WaveGrid, StepClock } from '../ripple/waveGrid.js';
import type { UI } from './ui';
import type { App } from './screens';

const START = { waveSpeed: 0.35, damping: 0.99, splashRadius: 2, splashStrength: 1 };
const DIALS = [
  { key: 'waveSpeed', name: 'SPEED', min: 0.05, max: 0.5, step: 0.05, digits: 2 },
  { key: 'damping', name: 'DAMPING', min: 0.9, max: 1, step: 0.005, digits: 3 },
  { key: 'splashRadius', name: 'RADIUS', min: 1, max: 20, step: 1, digits: 0 },
  { key: 'splashStrength', name: 'STRENGTH', min: 0.1, max: 3, step: 0.1, digits: 1 },
] as const;
const params: Record<(typeof DIALS)[number]['key'], number> = { ...START };

// Top view. The grid is square, and we show the part that fits the screen.
const N = 220;
const grid = new WaveGrid(N), clock = new StepClock();
const pool = document.createElement('canvas'), pc = pool.getContext('2d')!;
let dots: ImageData | null = null;
grid.splash(N / 2, N / 2, 5, 2.5);

// 3D view: three.js draws into a hidden box, and we copy its picture over.
type Sim3D = NonNullable<ReturnType<typeof import('../ripple/sim3d.js').createSim3D>>;
let sim3d: Sim3D | null = null, view: '2d' | '3d' | 'loading' = '2d', failed = false;

function toggleView(w: number, h: number) {
  if (view === '3d') { view = '2d'; clock.reset(); return; }
  if (view === 'loading') return;
  if (sim3d) { view = '3d'; return; }
  view = 'loading'; failed = false;
  import('../ripple/sim3d.js').then(({ createSim3D }) => {
    const box = document.createElement('div');
    box.style.cssText = `position:fixed;left:-5000px;top:0;width:${w}px;height:${h}px;visibility:hidden`;
    box.setAttribute('aria-hidden', 'true');
    document.body.append(box);
    sim3d = createSim3D(box, params);
    if (!sim3d) throw new Error('no WebGL for the 3D view');
    sim3d.splashAt(0.5, 0.5, 2.5);
    view = '3d';
  }).catch((e) => { console.error(e); failed = true; view = '2d'; });
}

function drawTop(ui: UI, now: number) {
  const k = N / Math.max(ui.W, ui.H), w = Math.round(ui.W * k), h = Math.round(ui.H * k);
  const x0 = (N - w) >> 1, y0 = (N - h) >> 1;
  if (!dots) { pool.width = w; pool.height = h; dots = pc.createImageData(w, h); }
  for (let s = clock.tick(now); s > 0; s--) grid.step(params.waveSpeed, params.damping);
  const c = grid.curr, d = dots.data;
  for (let y = 0, j = 0; y < h; y++) for (let x = 0; x < w; x++, j += 4) {
    const i = (y + y0) * N + x + x0;
    // light comes from the top left, so slopes facing it shine
    const v = Math.max(-1, Math.min(1, c[i] + (c[i] * 2 - c[i - 1 < 0 ? i : i - 1] - c[i < N ? i : i - N]) * 3));
    const up = Math.max(v, 0), dn = Math.min(v, 0);
    d[j] = 8 + 200 * up; d[j + 1] = 58 + 195 * up + 46 * dn; d[j + 2] = 128 + 127 * up + 88 * dn; d[j + 3] = 255;
  }
  pc.putImageData(dots, 0, 0);
  ui.c.drawImage(pool, 0, 0, ui.W, ui.H);
  return (px: number, py: number) => ({ x: Math.floor(px * k) + x0, y: Math.floor(py * k) + y0 });
}

let lastCell = '';
export function rippleScreen(ui: UI, app: App) {
  const { W, H } = ui, L = W > H, m = L ? 46 : 24;
  const top = L ? 78 : 92, foot = L ? 100 : 168, area = { y: top, h: H - top - foot };
  const { mouse } = app, press = mouse.tap ? 1 : mouse.down ? 0.35 : 0;

  if (view === '3d' && sim3d) {
    ui.rect(0, 0, W, H, '#02060d');
    sim3d.advance(app.now);
    // the wide screen leaves empty space around the water, so move in closer
    const z = L ? 1.28 : 1;
    ui.c.drawImage(sim3d.canvas, W / 2 * (1 - z), area.y + area.h / 2 * (1 - z), W * z, area.h * z);
    const cell = `${mouse.x | 0},${mouse.y | 0}`;
    if (press && cell !== lastCell) sim3d.splashView((mouse.x / W - 0.5) / z + 0.5, ((mouse.y - area.y) / area.h - 0.5) / z + 0.5, press);
    lastCell = press ? cell : '';
  } else {
    const at = drawTop(ui, app.now)(mouse.x, mouse.y), cell = `${at.x},${at.y}`;
    if (press && cell !== lastCell) grid.splash(at.x, at.y, params.splashRadius, params.splashStrength * press);
    lastCell = press ? cell : '';
  }
  mouse.tap = false;

  ui.spot({
    id: 'water', label: 'Water. Press to drop a ripple.', x: 0, y: area.y, w: W, h: area.h,
    act: () => {
      const u = 0.2 + Math.random() * 0.6, v = 0.3 + Math.random() * 0.4;
      if (view === '3d') sim3d?.splashAt(u, v);
      else grid.splash(Math.floor(u * N), Math.floor(v * N), params.splashRadius, params.splashStrength);
    },
  });

  // header
  const ink = '#f1f5ff', dark = '#101426', by = L ? 28 : 42;
  ui.rect(0, 0, W, top, '#101426d8');
  const x = m + ui.button({ id: 'back', label: '◄ BACK', x: m, y: by, act: () => app.go('project') }, 24, ink, dark) + 16;
  if (L) ui.text('RIPPLE SIMULATION', x, by + 1, 32, '#ffc42e');
  const label = view === 'loading' ? 'LOADING' : view === '3d' ? '2D VIEW' : '3D VIEW';
  ui.button({ id: 'view', label, x: W - m - 88, y: by, act: () => toggleView(W, area.h) }, 24, '#ffc42e', dark);
  if (failed) ui.text('3D NEEDS WEBGL', W / 2, top + 10, 24, ink, 'center');
  else if (app.since < 6000) ui.text(app.touch ? 'TAP OR DRAG ON THE WATER' : 'CLICK OR DRAG ON THE WATER', W / 2, top + 10, 24, ink, 'center');

  // controls: one row on a wide screen, two on a tall one
  ui.rect(0, H - foot, W, foot, '#101426d8');
  const per = L ? 4 : 2, reset = L ? 78 : 0, cw = (W - m * 2 - reset) / per;
  DIALS.forEach((d, i) => {
    const dx = m + (i % per) * cw, y = H - foot + 8 + Math.floor(i / per) * 58;
    const turn = (by: number) => { params[d.key] = +Math.max(d.min, Math.min(d.max, params[d.key] + by * d.step)).toFixed(3); };
    const value = params[d.key].toFixed(d.digits);
    ui.text(d.name, dx + cw / 2 - 4, y, 22, '#a9c4ee', 'center');
    for (const [side, by, ax] of [['less', -1, dx], ['more', 1, dx + cw - 38]] as const) {
      const hot = ui.spot({ id: `${d.key}-${side}`, label: `${d.name.toLowerCase()} ${side}, now ${value}`, x: ax, y: y + 16, w: 30, h: 36, act: () => turn(by) });
      ui.text(by < 0 ? '◄' : '►', ax + 15, y + 22, 28, hot ? '#ffc42e' : ink, 'center');
    }
    ui.text(value, dx + cw / 2 - 4, y + 21, 28, ink, 'center');
  });
  ui.button({
    id: 'reset', label: 'RESET', x: W - m - 68, y: L ? H - foot + 22 : H - 46,
    act: () => { Object.assign(params, START); grid.clear(); sim3d?.clear(); },
  }, 24, ink, dark);
}
