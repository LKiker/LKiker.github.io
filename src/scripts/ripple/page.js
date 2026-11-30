// page.js
// Wires the /ripple/ page: view toggle, sliders, reset, and pausing the
// simulation when it's scrolled out of view or the tab is hidden. The 3D
// view (and three.js with it) is only downloaded the first time someone
// switches to it, so the page opens as fast as the 2D view allows.

import { createSim2D } from './sim2d.js';

export const DEFAULTS = Object.freeze({
  waveSpeed: 0.35,
  damping: 0.99,
  splashRadius: 2,
  splashStrength: 1.0,
});

const SLIDERS = [
  { key: 'waveSpeed', id: 'ripple-wavespeed', digits: 2 },
  { key: 'damping', id: 'ripple-damping', digits: 3 },
  { key: 'splashRadius', id: 'ripple-splashradius', digits: 0 },
  { key: 'splashStrength', id: 'ripple-splashstrength', digits: 1 },
];

export function initRipplePage(root = document) {
  const $ = (id) => root.getElementById(id);
  const stage = $('ripple-stage');
  const canvas2d = $('ripple-canvas-2d');
  const host3d = $('ripple-host-3d');
  const btn2d = $('ripple-view-2d');
  const btn3d = $('ripple-view-3d');
  const status = $('ripple-status');
  if (!stage || !canvas2d || !host3d || !btn2d || !btn3d) return;

  const params = { ...DEFAULTS };

  // ---- sliders ----
  const syncSlider = ({ key, id, digits }) => {
    const input = $(id);
    const out = $(`${id}-val`);
    if (input) input.value = String(params[key]);
    if (out) out.textContent = params[key].toFixed(digits);
  };
  for (const s of SLIDERS) {
    const input = $(s.id);
    if (!input) continue;
    input.addEventListener('input', () => {
      params[s.key] = parseFloat(input.value);
      syncSlider(s);
    });
    syncSlider(s);
  }

  // ---- simulations ----
  const sims = { '2d': createSim2D(canvas2d, params), '3d': null };
  let view = '2d';
  let loading3d = null;

  const showError = (msg) => {
    if (status) {
      status.textContent = msg;
      status.hidden = false;
    }
  };

  if (!sims['2d']) {
    showError('WebGL isn\'t available in this browser, so the simulation can\'t run here.');
  } else {
    // drop one ripple so the page doesn't open on a flat, blank surface
    sims['2d'].splashAt(0.5, 0.5, 1.5);
  }

  let visible = true;
  const active = () => sims[view];
  const syncRunning = () => {
    const sim = active();
    if (!sim) return;
    if (visible && !document.hidden) sim.start();
    else sim.stop();
  };

  async function ensure3d() {
    if (sims['3d']) return sims['3d'];
    if (!loading3d) {
      stage.dataset.loading = 'true';
      loading3d = import('./sim3d.js')
        .then(({ createSim3D }) => {
          const sim = createSim3D(host3d, params);
          if (!sim) showError('The 3D view needs WebGL, which isn\'t available here.');
          else sim.splashAt(0.5, 0.5, 1.5);
          sims['3d'] = sim;
          return sim;
        })
        .catch((err) => {
          console.error(err);
          showError('The 3D view failed to load. Check your connection and try again.');
          loading3d = null;
          return null;
        })
        .finally(() => {
          delete stage.dataset.loading;
        });
    }
    return loading3d;
  }

  async function setView(next) {
    if (next === view) return;
    active()?.stop();
    view = next;

    btn2d.classList.toggle('active', next === '2d');
    btn3d.classList.toggle('active', next === '3d');
    btn2d.setAttribute('aria-pressed', String(next === '2d'));
    btn3d.setAttribute('aria-pressed', String(next === '3d'));
    canvas2d.hidden = next !== '2d';
    host3d.hidden = next !== '3d';
    stage.dataset.view = next;

    if (next === '3d') await ensure3d();
    if (view === next) syncRunning(); // user may have switched back while loading
  }

  btn2d.addEventListener('click', () => setView('2d'));
  btn3d.addEventListener('click', () => setView('3d'));

  $('ripple-reset')?.addEventListener('click', () => {
    Object.assign(params, DEFAULTS);
    SLIDERS.forEach(syncSlider);
    sims['2d']?.clear();
    sims['3d']?.clear();
  });

  // ---- pause when off-screen or tab hidden ----
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncRunning();
  }).observe(stage);
  document.addEventListener('visibilitychange', syncRunning);

  syncRunning();
}
