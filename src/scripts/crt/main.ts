// main.ts
// Runs the TV: keeps track of the channel, draws it, passes the picture to the
// tube, and connects the mouse, keyboard and the buttons on the cabinet.
import { UI, type Media, type Spot } from './ui';
import { Tube, warp, unwarp, type TubeSettings } from './tube';
import { screens, items, appBox, liveScreen, CHANNELS, type App, type Name } from './screens';
import { createFrame } from './frame';
import { CLIPS, PORTRAIT, slug } from './clips';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const tv = $('tv'), glass = $<HTMLCanvasElement>('glass'), layer = $('layer'), speak = $('speak');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// The picture has a fixed size, like a real TV signal, and is drawn at double
// resolution so letters stay sharp. Tablets held upright get a tall tube.
const tall = matchMedia('(max-aspect-ratio: 4/5)');
const [W, H] = tall.matches ? [360, 580] : [640, 480];
tall.addEventListener('change', () => location.reload());

const picture = document.createElement('canvas');
picture.width = W * 2; picture.height = H * 2;
const c = picture.getContext('2d')!;
c.scale(2, 2);
const ui = new UI(c, W, H);
const tube = Tube.create(glass, picture);

// ---- settings --------------------------------------------------------------
const knobs = { bright: 0.6, glow: 0.55, grain: 0.45, lines: 0.6 };
const on: Record<string, boolean> = { scan: true, mask: true, glow: true, trail: true, grain: true, fringe: true, curve: true };
const TINTS: [string, TubeSettings['tint']][] = [
  ['COLOR', [1, 1, 1, 0]], ['GREEN', [0.3, 1, 0.42, 1]], ['AMBER', [1, 0.66, 0.16, 1]], ['WHITE', [0.93, 0.98, 1, 1]],
];
let tint = 0, powered = true, power = still ? 1 : 0, snow = 0, degauss = 0;

const effect = (key: string, name: string, about: string) =>
  ({ key, name, about, get on() { return on[key]; }, flip: () => { on[key] = !on[key]; } });
const effects = [
  effect('scan', 'SCANLINES', 'A CRT draws the picture one row at a time. We darken the gap between rows, and less so where the picture is bright.'),
  effect('mask', 'PHOSPHOR STRIPES', 'The screen is coated in thin red, green and blue stripes. We tint each pixel column by the stripe it lands on.'),
  effect('glow', 'GLOW', 'We blur a small copy of the picture and add it back on top, so bright text spills light around it.'),
  effect('trail', 'AFTERGLOW', 'Phosphor keeps shining for a moment. We keep a fading copy of the last frames. Move the mouse to see it.'),
  effect('grain', 'GRAIN', 'Weak signals are noisy. We add a new random speck to every dot, 24 times a second.'),
  effect('fringe', 'COLOR FRINGE', 'Three beams never line up perfectly. We shift red and blue slightly apart, more so near the edges.'),
  effect('curve', 'CURVED PICTURE', 'Tube glass bulges. We stretch the picture more the closer it gets to a corner.'),
];

// ---- pictures and videos ---------------------------------------------------
const store = new Map<string, Media>();
function load(url: string, key: string): Media {
  const had = store.get(key);
  if (had) return had;
  const m: Media = { el: null, w: 1, h: 1 };
  store.set(key, m);
  fetch(url).then((r) => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.blob(); }).then(async (blob) => {
    const local = URL.createObjectURL(blob);
    if (/\.mp4/.test(url)) {
      const v = document.createElement('video');
      v.muted = v.loop = v.playsInline = true; v.src = local;
      v.addEventListener('loadeddata', () => { m.w = v.videoWidth; m.h = v.videoHeight; m.el = v; }, { once: true });
      if (still) v.load(); else await v.play().catch(() => {});
    } else {
      const img = new Image(); img.src = local; await img.decode();
      m.w = img.naturalWidth; m.h = img.naturalHeight; m.el = img;
    }
  }).catch((e) => { console.error(e); store.delete(key); });
  return m;
}

// ---- channels --------------------------------------------------------------
let screen: Name = 'home', opened = performance.now(), osd = '', osdUntil = 0;
const app: App = {
  now: 0, since: 0, pick: 0, full: false, still, touch: matchMedia('(pointer: coarse)').matches, mouse: { x: W / 2, y: H / 2, on: false, down: false, tap: false },
  go(n, pick) { show(n, pick); try { history.pushState(null, '', `#${name()}`); } catch { /* some embeds block this */ } },
  toggleFull() { app.full = !app.full; focusFirst = true; },
  media: (id) => (CLIPS[id] ? load(CLIPS[id].video ?? CLIPS[id].image, id) : { el: null, w: 1, h: 1 }),
  portrait: () => load(PORTRAIT, 'portrait'),
  effects,
};
const inProject = () => ['project', 'app', 'ripple'].includes(screen);
const name = () => (inProject() ? slug(items[app.pick].id) + (screen !== 'project' ? '-live' : '') : screen);
const message = (s: string) => { osd = s; osdUntil = performance.now() + 1800; };

let focusFirst = false;
function show(n: Name, pick = app.pick) {
  if (!powered) setPower(true);
  screen = n; app.pick = pick; app.full = false; opened = performance.now(); hot = '';
  focusFirst = layer.contains(document.activeElement);
  if (!still) snow = 1;
  const ch = CHANNELS.indexOf(inProject() ? 'projects' : n) + 1;
  message(`CH ${String(ch).padStart(2, '0')}`);
  for (const v of store.values()) if (v.el instanceof HTMLVideoElement) v.el.pause();
  if (n === 'project' && !still) {
    const m = app.media(items[pick].id);
    if (m.el instanceof HTMLVideoElement) { m.el.currentTime = 0; m.el.play().catch(() => {}); }
  }
}
function fromHash() {
  const h = location.hash.slice(1), i = items.findIndex((p) => slug(p.id) === h.replace(/-live$/, ''));
  if (i >= 0) show((h.endsWith('-live') && liveScreen(items[i])) || 'project', i); else show(CHANNELS.includes(h as Name) ? (h as Name) : 'home');
}
addEventListener('popstate', fromHash);

function step(by: number) {
  const i = CHANNELS.indexOf(inProject() ? 'projects' : screen);
  app.go(CHANNELS[(i + by + CHANNELS.length) % CHANNELS.length]);
}
function setPower(v: boolean) {
  powered = v; tv.classList.toggle('off', !v);
  $('power').setAttribute('aria-pressed', String(v));
  if (still) power = v ? 1 : 0;
}

// ---- real links and buttons over the picture -------------------------------
let hot = '', built = '';
let size = { w: 1, h: 1, edge: [0, 0] as [number, number] };
const curve = () => (on.curve ? 1 : 0);

function place(el: HTMLElement, s: Spot) {
  // find where the 4 corners of the spot end up on the bent glass
  const pts = [[s.x, s.y], [s.x + s.w, s.y], [s.x, s.y + s.h], [s.x + s.w, s.y + s.h]]
    .map(([x, y]) => unwarp(x / W * 2 - 1, 1 - y / H * 2, curve()));
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const l = Math.min(...xs), r = Math.max(...xs), b = Math.min(...ys), t = Math.max(...ys);
  const at = { left: (l + 1) * 50, top: (1 - t) * 50, width: (r - l) * 50, height: (t - b) * 50 };
  for (const [k, v] of Object.entries(at)) el.style.setProperty(k, `${v}%`);
}

const siteBox = $('site'), site = createFrame(siteBox);
function syncSite() {
  const p = items[app.pick], live = powered && screen === 'app' ? p.links.embed ?? '' : '';
  // wait for the channel-change static to clear before covering the picture
  if (live && app.since < 350) return;
  site.show(live, p.title);
  if (!live) return;
  place(siteBox, { id: '', label: '', ...appBox(W, H) });
  site.look({
    scan: on.scan ? knobs.lines * 1.5 : 0, mask: on.mask ? 0.62 : 0, grain: on.grain ? knobs.grain * 1.6 : 0,
    bright: 0.45 + knobs.bright, tint: TINTS[tint][1],
  }, layer.clientHeight / (H / 2));
}

function syncLayer() {
  const key = `${name()}|${app.full}|${curve()}|${ui.spots.map((s) => s.id + s.label).join()}`;
  if (key === built) return;
  const sameScreen = built.split('|')[0] === name();
  built = key;
  const focused = (document.activeElement as HTMLElement | null)?.dataset?.id;
  const old = new Map([...layer.children].map((e) => [(e as HTMLElement).dataset.id!, e as HTMLElement]));
  const next = ui.spots.map((s) => {
    const kind = s.href ? 'A' : 'BUTTON';
    let el = sameScreen ? old.get(s.id) : undefined;
    if (!el || el.tagName !== kind) {
      el = document.createElement(kind);
      el.dataset.id = s.id;
      el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hot = s.id; });
      el.addEventListener('pointerleave', () => { if (hot === s.id) hot = ''; });
      el.addEventListener('focus', () => { if (el!.matches(':focus-visible')) hot = s.id; });
      el.addEventListener('blur', () => { if (hot === s.id) hot = ''; });
      el.addEventListener('click', (e) => {
        // the water reacts to the press itself, so only keyboard clicks count here
        if (s.id === 'water' && e.detail) return;
        ui.spots.find((x) => x.id === s.id)?.act?.();
      });
    }
    if (s.href) {
      const a = el as HTMLAnchorElement;
      a.href = s.href;
      if (/^https?:/.test(s.href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
    }
    el.setAttribute('aria-label', s.label);
    place(el, s);
    return el;
  });
  if (!sameScreen || next.some((e, i) => layer.children[i] !== e) || next.length !== layer.children.length) layer.replaceChildren(...next);
  if (focusFirst) { next[0]?.focus(); focusFirst = false; }
  else if (focused && sameScreen) next.find((e) => e.dataset.id === focused)?.focus();
}

// ---- mouse and keyboard ----------------------------------------------------
function track(e: PointerEvent) {
  const r = layer.getBoundingClientRect();
  const [x, y] = warp((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2, curve());
  Object.assign(app.mouse, { x: (x + 1) / 2 * W, y: (1 - y) / 2 * H, on: e.pointerType === 'mouse' });
}
layer.addEventListener('pointermove', track);
layer.addEventListener('pointerdown', (e) => {
  track(e);
  const el = e.target as HTMLElement;
  if (el.dataset.id !== 'water' || e.button) return;
  app.mouse.down = app.mouse.tap = true;
  el.setPointerCapture(e.pointerId);
});
for (const end of ['pointerup', 'pointercancel']) addEventListener(end, () => { app.mouse.down = false; });
layer.addEventListener('pointerleave', () => { app.mouse.on = false; });

addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).matches('input') || !powered) return;
  if (e.key === 'Escape' || e.key === 'Backspace') {
    if (app.full) app.toggleFull(); else if (screen === 'app' || screen === 'ripple') app.go('project'); else if (screen === 'project') app.go('projects'); else if (screen !== 'home') app.go('home');
  } else if (/^Arrow/.test(e.key)) {
    const all = [...layer.children] as HTMLElement[], i = all.indexOf(document.activeElement as HTMLElement);
    const by = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
    all[(i < 0 ? (by > 0 ? 0 : all.length - 1) : i + by + all.length) % all.length]?.focus();
  } else return;
  e.preventDefault();
});

$('power').addEventListener('click', () => setPower(!powered));
$('menu').addEventListener('click', () => app.go('home'));
$('chdown').addEventListener('click', () => step(-1));
$('chup').addEventListener('click', () => step(1));
$('degauss').addEventListener('click', () => { if (powered && !still) degauss = 1; message('DEGAUSS'); });
$('color').addEventListener('click', () => { tint = (tint + 1) % TINTS.length; message(TINTS[tint][0]); });
for (const k of Object.keys(knobs) as (keyof typeof knobs)[]) {
  const input = $<HTMLInputElement>(k), knob = input.parentElement!;
  const turn = () => {
    knobs[k] = +input.value / 100; knob.style.setProperty('--turn', `${knobs[k] * 270 - 135}deg`);
  };
  const say = () => message(`${k.toUpperCase()} ${'█'.repeat(Math.round(knobs[k] * 10)).padEnd(10, '·')}`);
  input.addEventListener('input', () => { turn(); say(); });
  // drag up or down, or scroll, like turning the real thing
  let from: { y: number; x: number; v: number } | null = null;
  const set = (v: number) => { input.value = String(Math.max(0, Math.min(100, v))); turn(); say(); };
  knob.addEventListener('pointerdown', (e) => {
    e.preventDefault(); input.focus({ preventScroll: true }); knob.setPointerCapture(e.pointerId);
    from = { x: e.clientX, y: e.clientY, v: +input.value };
  });
  knob.addEventListener('pointermove', (e) => { if (from) set(from.v + (from.y - e.clientY + e.clientX - from.x) * 0.8); });
  for (const end of ['pointerup', 'pointercancel']) knob.addEventListener(end, () => { from = null; });
  knob.addEventListener('wheel', (e) => { e.preventDefault(); set(+input.value - Math.sign(e.deltaY) * 5); }, { passive: false });
  turn();
}
for (const el of document.querySelectorAll<HTMLElement>('[data-tape]')) {
  el.addEventListener('click', () => app.go('project', +el.dataset.tape!));
}

// ---- the loop --------------------------------------------------------------
function measure() {
  const r = glass.getBoundingClientRect(), l = layer.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
  size = { w: r.width, h: r.height, edge: [(l.left - r.left) / r.width, (l.top - r.top) / r.height] };
  glass.width = Math.round(r.width * dpr); glass.height = Math.round(r.height * dpr);
}
new ResizeObserver(measure).observe(glass);

function pointer() {
  const { x, y, on: seen } = app.mouse;
  if (!seen) return;
  c.beginPath();
  [[0, 0], [0, 20], [5, 15], [9, 24], [13, 22], [9, 14], [16, 14]].forEach(([a, b]) => c.lineTo(x + a, y + b));
  c.closePath(); c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = '#000'; c.stroke(); c.fillStyle = '#fff'; c.fill();
}

let last = performance.now(), told = '';
function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.min(now - last, 100); last = now;
  app.now = now; app.since = now - opened;
  if (!still) power = Math.max(0, Math.min(1, power + (powered ? dt / 700 : -dt / 380)));
  snow = Math.max(0, snow - dt / 230); degauss = Math.max(0, degauss - dt / 1100);

  ui.begin(hot);
  screens[screen](ui, app);
  const said = ui.said.join(' ');
  if (now < osdUntil) {
    c.font = '32px VT323'; const w = c.measureText(osd).width, x = (W - w) / 2, y = H - (W > H ? 70 : 42);
    ui.rect(x - 8, y, w + 16, 36, '#000'); ui.text(osd, x, y + 2, 32, '#4dff6a');
  }
  pointer();
  if (powered) { layer.hidden = false; syncLayer(); } else { layer.hidden = true; built = ''; }
  syncSite();
  // tell screen readers about a new page once its text has settled
  if (told !== name() && app.since > 300) { told = name(); speak.textContent = said; }

  if (tube) {
    tube.render({
      curve: curve(), scan: on.scan ? knobs.lines * 1.5 : 0, mask: on.mask ? 0.62 : 0,
      glow: on.glow ? knobs.glow * 1.5 : 0, grain: on.grain ? knobs.grain * 1.6 : 0,
      fringe: on.fringe ? 1 : 0, trail: on.trail ? 1 : 0, bright: 0.45 + knobs.bright,
      tint: TINTS[tint][1], power, static: snow, degauss,
    }, still ? 0 : now, dt, size.edge, Math.min(devicePixelRatio || 1, 2));
  } else plain(now);
}

// No WebGL2: show the flat picture, still clickable, without the tube effects.
const flat = tube ? null : glass.getContext('2d');
function plain(_: number) {
  if (!flat) return;
  const [ex, ey] = size.edge, { width: w, height: h } = glass;
  flat.fillStyle = '#111'; flat.fillRect(0, 0, w, h);
  if (powered) flat.drawImage(picture, w * ex, h * ey, w * (1 - 2 * ex), h * (1 - 2 * ey));
}
if (!tube) on.curve = false;

document.fonts.load('32px VT323').catch(() => {}).then(() => {
  fromHash(); measure(); last = performance.now(); requestAnimationFrame(frame);
});
