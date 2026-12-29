// ui.ts
// A tiny toolkit for drawing the TV picture. Screens are redrawn from scratch
// every frame. While drawing, a screen also registers "spots": areas you can
// click. main.ts lays a real (invisible) link or button over every spot, so
// the mouse, the Tab key and screen readers all work the normal way.

export interface Spot {
  id: string; label: string; x: number; y: number; w: number; h: number;
  href?: string; act?: () => void;
}
export type Media = { el: CanvasImageSource | null; w: number; h: number };

export const FONT = 'VT323, monospace';

export class UI {
  spots: Spot[] = [];
  said: string[] = [];       // all text on screen, for screen readers
  hot = '';                  // id of the spot under the mouse or keyboard focus
  constructor(public c: CanvasRenderingContext2D, public W: number, public H: number) {}

  begin(hot: string) { this.spots = []; this.said = []; this.hot = hot; }

  rect(x: number, y: number, w: number, h: number, fill: string) {
    this.c.fillStyle = fill; this.c.fillRect(x, y, w, h);
  }

  /** One line of text. y is the top of the line. Returns its width. */
  text(s: string, x: number, y: number, size: number, fill: string, align: CanvasTextAlign = 'left') {
    const c = this.c;
    c.font = `${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'top'; c.fillStyle = fill;
    c.fillText(s, x, y);
    this.said.push(s);
    return c.measureText(s).width;
  }

  /** Wrapped text. Returns the y just below the last line. */
  para(s: string, x: number, y: number, w: number, size: number, fill: string, lead = size) {
    this.c.font = `${size}px ${FONT}`;
    let line = '';
    for (const word of s.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (this.c.measureText(next).width > w && line) { this.text(line, x, y, size, fill); y += lead; line = word; }
      else line = next;
    }
    if (line) { this.text(line, x, y, size, fill); y += lead; }
    return y;
  }

  spot(s: Spot) { this.spots.push(s); return this.hot === s.id; }

  /** Framed button. Fills in when pointed at. Returns its width. */
  button(s: Omit<Spot, 'w' | 'h'>, size: number, ink: string, hotInk: string) {
    const c = this.c;
    c.font = `${size}px ${FONT}`;
    const w = Math.ceil(c.measureText(s.label).width) + 20, h = size + 10;
    const hot = this.spot({ ...s, w, h });
    if (hot) this.rect(s.x, s.y, w, h, ink);
    c.strokeStyle = ink; c.lineWidth = 2; c.strokeRect(s.x + 1, s.y + 1, w - 2, h - 2);
    this.text(s.label, s.x + 10, s.y + 5, size, hot ? hotInk : ink);
    return w;
  }

  /** Picture or video, cropped to fill the box or fitted inside it. */
  media(m: Media, x: number, y: number, w: number, h: number, fit: 'cover' | 'contain') {
    if (!m.el) {
      this.rect(x, y, w, h, '#0a0f1c');
      this.c.font = `22px ${FONT}`; this.c.textAlign = 'center'; this.c.fillStyle = '#9fb4d8';
      this.c.fillText('TUNING...', x + w / 2, y + h / 2 - 11);
      return;
    }
    const k = (fit === 'cover' ? Math.max : Math.min)(w / m.w, h / m.h);
    const c = this.c;
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    if (fit === 'contain') this.rect(x, y, w, h, '#05070c');
    c.drawImage(m.el, x + (w - m.w * k) / 2, y + (h - m.h * k) / 2, m.w * k, m.h * k);
    c.restore();
  }
}
