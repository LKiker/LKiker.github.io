// frame.ts
// Shows a real, working website on the TV screen.
//
// Browsers never let a page read the pixels of another website, so a live site
// can't go through the shaders in tube.ts and can't be bent by the glass.
// Instead it sits flat on the screen in an <iframe>, and we lay see-through
// scanlines, color stripes and grain over it. Clicks pass straight through.
//
// The other site has to allow this. It must not send "X-Frame-Options", and if
// it sends "Content-Security-Policy: frame-ancestors", this site must be listed.

export interface FrameLook {
  scan: number; mask: number; grain: number; bright: number;
  tint: [number, number, number, number];
}

export function createFrame(box: HTMLElement) {
  const noise = document.createElement('canvas');
  noise.width = noise.height = 160;
  const n = noise.getContext('2d')!, d = n.createImageData(160, 160);
  for (let i = 0; i < d.data.length; i += 4) {
    d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() * 255; d.data[i + 3] = 255;
  }
  n.putImageData(d, 0, 0);
  box.style.setProperty('--noise', `url(${noise.toDataURL()})`);
  const over = '<i class="tint"></i><i class="grain"></i><i class="stripes"></i><i class="lines"></i><i class="glass"></i>';
  let url = '';

  return {
    /** Show this address, or pass '' to remove the site completely. */
    show(next: string, title: string) {
      if (next === url) return;
      url = next;
      box.hidden = !next;
      box.innerHTML = next ? over : '';
      if (!next) return;
      const f = document.createElement('iframe');
      f.title = title;
      f.allow = 'fullscreen; clipboard-write';
      f.addEventListener('load', () => f.classList.add('ready'));
      f.src = next;
      box.prepend(f);
    },
    /** Match the knobs, the Color button and the Picture Setup switches. */
    look(l: FrameLook, linePx: number) {
      const [r, g, b, one] = l.tint, s = box.style;
      const set = (k: string, v: string) => { if (s.getPropertyValue(k) !== v) s.setProperty(k, v); };
      set('--line', `${Math.max(2, linePx).toFixed(2)}px`);
      set('--scan', String(Math.min(0.5, l.scan * 0.36)));
      set('--mask', String(l.mask * 0.3));
      set('--grain', String(l.grain * 0.08));
      set('--look', `brightness(${l.bright.toFixed(2)})${one ? ' grayscale(1)' : ''}`);
      set('--tint', one ? `rgb(${r * 255} ${g * 255} ${b * 255})` : 'transparent');
    },
  };
}
