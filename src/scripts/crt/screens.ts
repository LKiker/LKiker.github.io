// screens.ts
// What is on each channel. Text comes from src/data, so editing projects.ts or
// skills.ts updates the TV as well as the other pages.
import { projects } from '../../data/projects';
import { skillCategories } from '../../data/skills';
import { WaveGrid } from '../ripple/waveGrid.js';
import type { UI, Media } from './ui';
import { CLIPS, slug } from './clips';
import { rippleScreen } from './ripple';

export type Name = 'home' | 'projects' | 'project' | 'skills' | 'contact' | 'setup' | 'app' | 'ripple';
export const CHANNELS: Name[] = ['home', 'projects', 'skills', 'contact', 'setup'];

export interface App {
  now: number;                 // ms clock
  since: number;               // ms since this screen opened
  pick: number;                // which project is open
  full: boolean;               // project picture fills the screen
  touch: boolean;              // finger, not mouse
  still: boolean;              // visitor prefers reduced motion
  mouse: { x: number; y: number; on: boolean; down: boolean; tap: boolean };
  go: (n: Name, pick?: number) => void;
  toggleFull: () => void;
  media: (projectId: string) => Media;
  portrait: () => Media;
  effects: { key: string; name: string; on: boolean; about: string; flip: () => void }[];
}

export const items = [...projects].sort((a, b) => a.order - b.order);

/** Which screen "Try it live" opens on the TV, if it can run there. */
export const liveScreen = (p: (typeof items)[number]): Name | null =>
  p.id === 'ripple-simulation' ? 'ripple' : p.links.embed ? 'app' : null;
const wide = (ui: UI) => ui.W > ui.H;

// ---- Channel 1: blue setup menu -------------------------------------------
function home(ui: UI, app: App) {
  const { W, H, c } = ui, L = wide(ui), m = L ? 46 : 26;
  const g = c.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, W * 0.75);
  g.addColorStop(0, '#0d39d6'); g.addColorStop(1, '#061f96');
  c.fillStyle = g; c.fillRect(0, 0, W, H);

  ui.text('LANDREY KIKER', m, L ? 34 : 34, L ? 48 : 48, '#eafcff');
  let top = 92;
  if (L) { ui.rect(392, 42, W - m - 392, 34, '#15132e'); ui.text('WEB DEVELOPER', (392 + W - m) / 2, 46, 26, '#ffe9a8', 'center'); }
  else { ui.text('WEB DEVELOPER', m, 80, 26, '#ffe9a8'); top = 114; }

  const bottom = H - (L ? 82 : 78), pw = W - m * 2;
  ui.rect(m - 4, top - 4, pw + 4, bottom - top + 4, '#04166e');
  ui.rect(m, top, pw, bottom - top, '#0b86ee');

  const menu: [string, string, { act?: () => void; href?: string }][] = [
    ['projects', 'PROJECTS', { act: () => app.go('projects') }],
    ['skills', 'SKILLS', { act: () => app.go('skills') }],
    ['contact', 'CONTACT', { act: () => app.go('contact') }],
    ['setup', 'PICTURE SETUP', { act: () => app.go('setup') }],
    ['plain', 'PLAIN TEXT PAGE', { href: '/simple/' }],
  ];
  const row = L ? 40 : 44, mw = L ? 290 : pw - 20, my = L ? top + 24 : top + 164;
  const lit = menu.some(([id]) => ui.hot === id) ? ui.hot : 'projects';
  menu.forEach(([id, label, to], i) => {
    const y = my + i * row;
    ui.spot({ id, label, x: m + 10, y, w: mw, h: row, ...to });
    if (id === lit) ui.rect(m + 10, y + 2, mw, row - 4, '#fff6d6');
    ui.text(label, m + 20, y + (row - 32) / 2, 32, id === lit ? '#3b3320' : '#d9fbff');
  });

  const size = L ? 184 : 130, px = L ? W - m - size - 22 : m + 14, py = L ? top + 24 : top + 16;
  ui.rect(px - 5, py - 5, size + 10, size + 10, '#eafcff');
  ui.media(app.portrait(), px, py, size, size, 'cover');
  const line = 'I build for the web, in VR, and the physical world.';
  if (L) ui.para(line, m + 20, bottom - 60, pw - 40, 26, '#ffffff', 26);
  else ui.para(line, px + size + 18, py - 2, W - m - (px + size + 18) - 8, 24, '#ffffff', 24);

  ui.text(app.touch ? 'SELECT:TAP' : 'SELECT:MOUSE', m, bottom + 12, 26, '#c9f6ff');
  if (!app.touch) ui.text('SET:CLICK', W - m, bottom + 12, 26, '#c9f6ff', 'right');
}

// ---- Channel 2: game pause menu over water you can stir -------------------
// The water is the same wave solver as the /ripple/ page, at a tiny size.
const N = 80;
const water = new WaveGrid(N);
const pool = document.createElement('canvas'); pool.width = pool.height = N;
const pc = pool.getContext('2d')!;
const dots = pc.createImageData(N, N);
let lastX = 0, lastY = 0, lastDrop = 0, acc = 0, last = 0;

function drawWater(ui: UI, app: App) {
  const gx = Math.round(app.mouse.x / ui.W * N), gy = Math.round(app.mouse.y / ui.H * N);
  if (app.mouse.on && (gx !== lastX || gy !== lastY)) { water.splash(gx, gy, 2, 0.35); lastX = gx; lastY = gy; }
  if (!app.still && app.now - lastDrop > 1600) {
    lastDrop = app.now; water.splash(5 + Math.random() * 70 | 0, 5 + Math.random() * 70 | 0, 3, 0.8);
  }
  acc = Math.min(acc + app.now - last, 60); last = app.now;
  for (; acc > 16; acc -= 16) water.step(0.22, 0.985);
  const h = water.curr, d = dots.data;
  for (let i = 0; i < h.length; i++) {
    const slope = (h[i] - (h[i - 1] || 0)) * 2 + h[i] * 0.5, v = Math.max(-1, Math.min(1, slope));
    const depth = Math.floor(i / N) / N;
    d[i * 4] = 10 + 60 * Math.max(v, 0); d[i * 4 + 1] = 30 + 18 * depth + 120 * Math.max(v, 0) + 16 * v;
    d[i * 4 + 2] = 74 + 34 * depth + 140 * Math.max(v, 0) + 40 * Math.min(v, 0); d[i * 4 + 3] = 255;
  }
  pc.putImageData(dots, 0, 0);
  ui.c.imageSmoothingEnabled = true;
  ui.c.drawImage(pool, 0, 0, ui.W, ui.H);
}

function projectList(ui: UI, app: App) {
  const { W, H } = ui, L = wide(ui);
  drawWater(ui, app);
  ui.text('PROJECTS', W / 2, L ? 48 : 60, 64, '#f4f7ff', 'center');
  ui.text(`${items.length} TO CHOOSE FROM`, W / 2, L ? 108 : 120, 24, '#a9c4ee', 'center');
  const y0 = L ? 138 : 180;
  // rows shrink to fit as projects are added
  const row = Math.min(44, Math.floor((H - (L ? 74 : 80) - y0) / items.length));
  const lit = items.some((p) => ui.hot === slug(p.id)) ? ui.hot : slug(items[0].id);
  items.forEach((p, i) => {
    const id = slug(p.id), y = y0 + i * row, hot = id === lit;
    ui.spot({ id, label: p.title, x: L ? 90 : 14, y, w: W - (L ? 180 : 28), h: row, act: () => app.go('project', i) });
    ui.text(p.title.toUpperCase(), W / 2, y + (row - (L ? 34 : 28)) / 2, L ? 34 : 28, hot ? '#ffc42e' : '#eef3ff', 'center');
  });
  back(ui, app, L ? 46 : 26, H - (L ? 68 : 74), '#eef3ff', '#10264f');
  if (L) ui.text('STIR THE WATER', W - 46, H - 62, 24, '#7fa8e0', 'right');
}

function back(ui: UI, app: App, x: number, y: number, ink: string, hotInk: string, to: Name = 'home') {
  return ui.button({ id: 'back', label: '◄ BACK', x, y, act: () => app.go(to) }, 24, ink, hotInk);
}

// ---- One project: a tape playing ------------------------------------------
function project(ui: UI, app: App) {
  const { W, H } = ui, L = wide(ui), m = L ? 46 : 24, p = items[app.pick], media = app.media(p.id);
  const secs = Math.floor(app.since / 1000), clock = `0:${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
  const moving = !!CLIPS[p.id]?.video;

  if (app.full) {
    ui.rect(0, 0, W, H, '#05070c');
    ui.media(media, 0, 0, W, H, 'contain');
    ui.spot({ id: 'watch', label: 'Leave full screen', x: 0, y: 0, w: W, h: H, act: app.toggleFull });
    if (moving) ui.text('PLAY ►', m, 34, 32, '#ffffff');
    ui.text('CLICK TO CLOSE', W - m, H - 62, 24, '#ffffff', 'right');
    return;
  }
  ui.rect(0, 0, W, H, '#101426');
  ui.rect(0, 0, W, L ? 86 : 100, '#1b2350');
  ui.text(p.title.toUpperCase(), m, L ? 38 : 46, L ? 40 : 28, '#ffc42e');
  if (L) ui.text(`${app.pick + 1}/${items.length}`, W - m, 44, 32, '#dfe8ff', 'right');

  const vx = m, vy = L ? 104 : 114, vw = L ? 316 : W - m * 2, vh = L ? 170 : 156;
  const over = ui.spot({ id: 'watch', label: `Watch ${p.title} full screen`, x: vx, y: vy, w: vw, h: vh, act: app.toggleFull });
  ui.rect(vx - 3, vy - 3, vw + 6, vh + 6, over ? '#ffc42e' : '#5a6bb0');
  ui.media(media, vx, vy, vw, vh, 'contain');
  const note = over ? 'FULL SCREEN' : moving ? `PLAY ► ${clock}` : '';
  if (note) ui.rect(vx, vy, note.length * 9.6 + 18, 30, '#101426');
  if (note) ui.text(note, vx + 9, vy + 3, 24, '#ffffff');

  let y: number;
  if (L) {
    const tx = vx + vw + 24;
    ui.text('MADE WITH', tx, vy - 4, 24, '#8fa3e8');
    p.tags.forEach((t, i) => ui.text(t, tx, vy + 22 + i * Math.min(28, (vh - 22) / p.tags.length), 28, '#f1f5ff'));
    y = vy + vh + 11;
  } else y = ui.para(p.tags.join(' / '), m, vy + vh + 10, W - m * 2, 20, '#8fa3e8', 20) + 6;
  ui.para(p.description, m, y, W - m * 2, L ? 24 : 21, '#f1f5ff', L ? 22 : 20);

  const by = H - (L ? 62 : 70);
  let x = m;
  x += back(ui, app, x, by, '#f1f5ff', '#101426', 'projects') + 8;
  if (p.links.github) x += ui.button({ id: 'code', label: L ? 'GITHUB' : 'CODE', x, y: by, href: p.links.github }, 24, '#7dffb0', '#101426') + 8;
  if (p.links.live) x += ui.button({ id: 'live', label: L ? 'TRY IT LIVE' : 'LIVE', x, y: by, ...(liveScreen(p) ? { act: () => app.go(liveScreen(p)!) } : { href: p.links.live }) }, 24, '#ffc42e', '#101426') + 8;
  ui.button({ id: 'next', label: 'NEXT ►', x: W - m - (L ? 78 : 78), y: by, act: () => app.go('project', (app.pick + 1) % items.length) }, 24, '#f1f5ff', '#101426');
}

// ---- A live website on the screen (see frame.ts) ---------------------------
/** Where the site goes, in picture coordinates. */
export const appBox = (W: number, H: number) => (W > H ? { x: 20, y: 72, w: W - 40, h: H - 98 } : { x: 14, y: 88, w: W - 28, h: H - 122 });

function liveApp(ui: UI, app: App) {
  const { W, H } = ui, L = wide(ui), m = L ? 46 : 24, p = items[app.pick], by = L ? 28 : 42;
  ui.rect(0, 0, W, H, '#101426');
  const x = m + back(ui, app, m, by, '#f1f5ff', '#101426', 'project') + 16;
  if (L) ui.text(p.title.toUpperCase(), x, by + 1, 32, '#ffc42e');
  const label = 'OPEN IN TAB';
  ui.button({ id: 'tab', label, x: W - m - (label.length * 9.6 + 20), y: by, href: p.links.live }, 24, '#ffc42e', '#101426');
  ui.text(`TUNING IN TO ${p.title.toUpperCase()}...`, W / 2, H / 2 - 20, L ? 32 : 24, '#f1f5ff', 'center');
}

// ---- Channel 3: studio monitor status page --------------------------------
function skills(ui: UI, app: App) {
  const { W, H, c } = ui, L = wide(ui), m = L ? 62 : 34;
  ui.rect(0, 0, W, H, '#4f5f55');
  c.strokeStyle = '#38402f'; c.lineWidth = 3;
  c.strokeRect(L ? 34 : 18, L ? 30 : 26, W - (L ? 68 : 36), H - (L ? 60 : 52));
  c.setLineDash([9, 7]); c.lineWidth = 2; c.beginPath();
  c.moveTo(W / 2, 30); c.lineTo(W / 2, H - 30); c.moveTo(34, H / 2); c.lineTo(W - 34, H / 2); c.stroke(); c.setLineDash([]);

  ui.text('SKILLS', m, L ? 52 : 50, 40, '#f3f8ee');
  let x = m, y = L ? 118 : 108;
  skillCategories.forEach((cat) => {
    ui.para(cat.label.toUpperCase(), x, y, L ? 290 : W - m * 2, 26, '#a9e6cf');
    cat.skills.forEach((s, i) => {
      ui.text(s.toUpperCase(), x + 24, y + 38 + i * 36, 36, '#f3f8ee');
      const t = c; t.fillStyle = '#f3f8ee'; t.beginPath();
      const ty = y + 48 + i * 36; t.moveTo(x + 2, ty); t.lineTo(x + 14, ty + 8); t.lineTo(x + 2, ty + 16); t.fill();
    });
    if (L) x += W / 2 - m + 24; else y += 38 + cat.skills.length * 36 + 18;
  });
  back(ui, app, m, H - (L ? 82 : 78), '#f3f8ee', '#3d4a42');
  ui.button({ id: 'see', label: 'SEE PROJECTS', x: W - m - 136, y: H - (L ? 82 : 78), act: () => app.go('projects') }, 24, '#f3f8ee', '#3d4a42');
}

// ---- Channel 4: text adventure --------------------------------------------
function contact(ui: UI, app: App) {
  const { W, H } = ui, L = wide(ui), m = L ? 46 : 26, ink = '#e9f2ff';
  ui.rect(0, 0, W, H, '#17122b');
  ui.rect(m - 6, 36, W - m * 2 + 12, 28, ink);
  ui.text('The Contact Room', m, 38, 26, '#17122b');
  if (L) ui.text('Moves: 1', W - m, 38, 26, '#17122b', 'right');

  // type the text out one character at a time
  let left = app.still ? 1e9 : app.since / 14;
  const say = (s: string, y: number, col = ink) => {
    const part = s.slice(0, Math.max(0, Math.floor(left))); left -= s.length;
    return part ? ui.para(part, m, y, W - m * 2, 28, col, 28) : y;
  };
  let y = say('>LOOK', 78);
  y = say('You have reached the end of the portfolio. Landrey Kiker is not here, but there are two doors out.', y);
  y += 12;
  const choice = (id: string, cmd: string, note: string, to: { href?: string; act?: () => void }) => {
    if (left <= 0) return;
    const h = note ? 62 : 38, hot = ui.spot({ id, label: note ? `${cmd}: ${note}` : cmd, x: m - 6, y, w: W - m * 2 + 12, h, ...to });
    if (hot) ui.rect(m - 6, y, W - m * 2 + 12, h, ink);
    say(`>${cmd}`, y + 3, hot ? '#17122b' : '#ffe27a');
    if (note) say(` ${note}`, y + 31, hot ? '#17122b' : ink);
    y += h + 8;
  };
  choice('github', 'OPEN GITHUB', 'github.com/LKiker', { href: 'https://www.github.com/LKiker' });
  choice('linkedin', 'OPEN LINKEDIN', 'linkedin.com/in/landreykiker', { href: 'https://linkedin.com/in/landreykiker' });
  choice('back', 'GO BACK', '', { act: () => app.go('home') });
  if (left > 0) { ui.c.font = `28px VT323`; if (app.still || app.now % 1000 < 600) ui.rect(m + 14, y + 6, 13, 24, ink); ui.text('>', m, y + 4, 28, ink); }
}

// ---- Channel 5: turn each effect off to see what it does ------------------
let tip: App['effects'][number] | undefined;
function setup(ui: UI, app: App) {
  const { W, H } = ui, L = wide(ui), m = L ? 46 : 26;
  ui.rect(0, 0, W, H, '#0b0b10');
  ui.rect(0, 0, W, L ? 82 : 88, '#8c1d3f');
  ui.text('PICTURE SETUP', m, L ? 36 : 42, 40, '#fff3df');
  const row = L ? 34 : 40, y0 = L ? 94 : 100;
  tip = app.effects.find((e) => e.key === ui.hot) ?? (app.touch ? tip : undefined);
  const at = tip;
  app.effects.forEach((e, i) => {
    const y = y0 + i * row, hot = e === at;
    ui.spot({ id: e.key, label: `${e.name}: ${e.on ? 'on' : 'off'}`, x: m - 8, y, w: W - m * 2 + 16, h: row, act: () => { e.flip(); tip = e; } });
    if (hot) ui.rect(m - 8, y, W - m * 2 + 16, row, '#fff3df');
    ui.text(e.name, m, y + (row - 30) / 2, 30, hot ? '#0b0b10' : '#fff3df');
    ui.text(e.on ? 'ON' : 'OFF', W - m, y + (row - 30) / 2, 30, hot ? '#0b0b10' : e.on ? '#66f0a0' : '#ff7d7d', 'right');
  });
  const py = y0 + app.effects.length * row + 10;
  ui.para(at ? at.about : app.touch ? 'Tap an effect to switch it on or off and see how it works.' : 'Point at an effect to see how it works. Click to switch it on or off.', m, py, W - m * 2, 22, '#ffd48a', 20);
  back(ui, app, m, H - (L ? 58 : 66), '#fff3df', '#0b0b10');
}

export const screens: Record<Name, (ui: UI, app: App) => void> = { home, projects: projectList, project, skills, contact, setup, app: liveApp, ripple: rippleScreen };
