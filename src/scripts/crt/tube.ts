// tube.ts
// The "picture tube". Everything on the TV is first drawn as a flat, clean
// picture on an ordinary 2D canvas (see screens.ts). This file hands that
// picture to the graphics card, which makes it look like a CRT in 3 steps:
//
//   1. AFTERGLOW  keep a fading copy of earlier frames, so bright things
//                 leave a trail, like phosphor that is still glowing.
//   2. BLOOM      shrink and blur that picture. Adding the blur back on top
//                 later is what makes text look like it gives off light.
//   3. TUBE       for each pixel of the page: bend the glass, work out which
//                 scanline and which red/green/blue stripe it lands on, then
//                 add grain, glass reflections and the plastic surround.

export interface TubeSettings {
  curve: number; scan: number; mask: number; glow: number; grain: number;
  fringe: number; trail: number; bright: number;
  tint: [number, number, number, number]; // rgb + how much to use it (0 = full color)
  power: number; static: number; degauss: number;
}

// How far the glass bulges. warp() exists here and in the shader below: they
// must match, or the mouse pointer would drift away from the picture.
const BULGE = [0.045, 0.06];

/** Page position on the glass (-1..1, y up) -> position in the picture. */
export function warp(x: number, y: number, curve: number): [number, number] {
  return [x * (1 + y * y * BULGE[0] * curve), y * (1 + x * x * BULGE[1] * curve)];
}

/** The reverse of warp(), found by guessing and correcting a few times. */
export function unwarp(x: number, y: number, curve: number): [number, number] {
  let gx = x, gy = y;
  for (let i = 0; i < 6; i++) {
    gx = x / (1 + gy * gy * BULGE[0] * curve);
    gy = y / (1 + gx * gx * BULGE[1] * curve);
  }
  return [gx, gy];
}

const VERT = `#version 300 es
in vec2 p; out vec2 uv;
void main(){ uv = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;

const HEAD = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;`;

const TRAIL = `${HEAD}
uniform sampler2D now, old; uniform vec3 keep;
void main(){
  vec3 a = texture(now,uv).rgb;
  vec3 b = texture(old,uv).rgb*keep - 1.5/255.;   // the small minus stops ghosts sticking
  o = vec4(max(a,b),1.);
}`;

const BLUR = `${HEAD}
uniform sampler2D img; uniform vec2 dir;
void main(){
  vec3 c = texture(img,uv).rgb*.227;
  c += (texture(img,uv+dir*1.385).rgb+texture(img,uv-dir*1.385).rgb)*.316;
  c += (texture(img,uv+dir*3.231).rgb+texture(img,uv-dir*3.231).rgb)*.0703;
  o = vec4(c,1.);
}`;

const TUBE = `${HEAD}
uniform sampler2D pic, glowA, glowB;
uniform vec2 res, edge, bulge;      // canvas pixels, surround width (0..1), glass bulge
uniform float t, lines, stripe, aspect;
uniform float curve, scan, mask, glow, grain, fringe, bright, power, snow, degauss;
uniform vec4 tint;

float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }

vec3 plastic(vec2 b, vec2 g){
  // Dark sloped surround. Top is in shadow, bottom catches room light, and
  // all of it reflects whatever is on the screen.
  vec2 d = (1.-abs(b))/(edge*2.);
  bool side = d.x < d.y;
  float depth = clamp(min(d.x,d.y),0.,1.);          // 0 outer lip, 1 at the glass
  float lit = side ? (b.x<0.?.105:.085) : (b.y>0.?.045:.15);
  vec3 c = vec3(.92,.96,1.)*lit*mix(1.15,.55,depth);
  vec2 m = g - sign(g)*2.*max(abs(g)-1.,0.);        // mirror the picture outward
  vec3 r = texture(glowB, clamp(m*.5+.5,.02,.98)).rgb;
  r = mix(r, tint.rgb*dot(r,vec3(.35,.55,.25)), tint.a);
  c += r*.42*depth*depth*bright*power;
  c += (hash(gl_FragCoord.xy)-.5)*.018;
  c *= smoothstep(1.,.93,depth)*.75+.25;            // black gap around the glass
  return c;
}

void main(){
  vec2 b = uv*2.-1.;
  vec2 g = b/(1.-edge*2.);                          // -1..1 across the glass
  vec2 shape = g*(1.+g.yx*g.yx*bulge);              // outline of the tube
  vec2 q = g*(1.+g.yx*g.yx*bulge*curve);            // bent picture

  // rounded corners
  vec2 a = vec2(aspect,1.); float rad=.09;
  vec2 k = abs(shape)*a-a+rad;
  float sd = length(max(k,0.))+min(max(k.x,k.y),0.)-rad;
  float px = 2./res.y;
  float inside = smoothstep(px,-px,sd);

  // switching on and off: squash to a line, then to a dot
  float ph = smoothstep(.35,1.,power), pw = smoothstep(0.,.4,power);
  q.y /= max(ph,.004); q.x /= max(pw,.004);

  // degauss button: magnets shake the beam
  q += degauss*.05*vec2(sin(q.y*9.+t*38.),cos(q.x*7.+t*31.));

  vec2 s = q*.5+.5;
  float row = s.y*lines;
  s.x += (hash(vec2(floor(row),floor(t*30.)))-.5)*(.0007*grain+.02*snow);

  float on = step(abs(q.x),1.)*step(abs(q.y),1.)*step(.001,power);

  // the 3 beams never line up perfectly, least of all near the edges
  float f = (.0009+.0016*abs(q.x))*fringe;
  vec3 c = vec3(texture(pic,s+vec2(f,0.)).r, texture(pic,s).g, texture(pic,s-vec2(f,0.)).b);
  vec3 near = texture(glowA,s).rgb, wide = texture(glowB,s).rgb;

  c = mix(c, vec3(hash(vec2(floor(s.x*320.),floor(row))+floor(t*30.)*7.)), snow);
  float hue = degauss*(q.x+q.y)*2.;
  c = mix(c, c*vec3(1.+.6*sin(hue*3.+t*9.),1.+.6*sin(hue*3.+2.+t*9.),1.+.6*sin(hue*3.+4.+t*9.)), min(degauss*1.5,1.));

  // grain: noise that lives on the picture, so it moves with the scanlines
  float n = hash(vec2(floor(s.x*lines*aspect*1.6),floor(row*2.))+mod(floor(t*24.),97.)*3.1);
  float lum = dot(c,vec3(.3,.59,.11));
  c += (n-.5)*grain*(.07+.2*lum);

  // one-color phosphor (green, amber, white tubes)
  c = mix(c, tint.rgb*dot(c,vec3(.35,.55,.25))*1.15, tint.a);
  near = mix(near, tint.rgb*dot(near,vec3(.35,.55,.25)), tint.a);
  wide = mix(wide, tint.rgb*dot(wide,vec3(.35,.55,.25)), tint.a);

  // scanlines: bright parts make a fatter beam, so the dark gaps close up.
  // They fade out when a line is too thin to draw, which avoids moire.
  float show = scan*smoothstep(1.4,2.6,res.y*(1.-edge.y*2.)/lines);
  float y = fract(row)-.5;
  float beam = exp(-y*y*mix(13.,4.,clamp(lum,0.,1.)));
  c *= mix(1.,beam*1.32,show);

  // red, green and blue stripes
  float i = mod(floor(gl_FragCoord.x/stripe),3.);
  vec3 rgb = i<1.?vec3(1.,.5,.5):i<2.?vec3(.5,1.,.5):vec3(.5,.5,1.);
  c *= mix(vec3(1.),rgb*1.42,mask*.8);

  // light spilling out of bright areas
  c += (near*near*.5+wide*.3)*glow;

  c *= 1.+.035*sin(q.y*2.2+t*1.3)*grain;            // slow brightness roll
  c *= bright*on;
  c += (1.-power)*on*step(.02,power)*vec3(1.2);     // flash while collapsing

  // the glass itself: never fully black, darker corners, a window reflection
  c += vec3(.02,.024,.028);
  c *= 1.-.32*pow(length(g*vec2(.72,.72)),3.);
  vec2 w = g-vec2(-.62,.66)+vec2(g.y*.12,-g.x*.05);
  float pane = smoothstep(.15,.11,abs(w.x))*smoothstep(.2,.15,abs(w.y))*smoothstep(.004,.012,abs(w.x));
  c += pane*vec3(.05,.047,.04);
  c += vec3(.03,.03,.034)*smoothstep(.1,1.5,g.y-g.x*.5);

  o = vec4(mix(plastic(b,g),c,inside),1.);
}`;

interface Buffer { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number }

export class Tube {
  private gl: WebGL2RenderingContext;
  private progs: Record<string, { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null }>;
  private src: WebGLTexture;
  private trail: Buffer[]; private a: Buffer[]; private b: Buffer[];

  /** Returns null when the browser has no WebGL2, so the page can fall back. */
  static create(canvas: HTMLCanvasElement, picture: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
    if (!gl) return null;
    try { return new Tube(gl, picture); } catch (e) { console.error(e); return null; }
  }

  private constructor(gl: WebGL2RenderingContext, private picture: HTMLCanvasElement) {
    this.gl = gl;
    this.progs = { trail: this.program(TRAIL), blur: this.program(BLUR), tube: this.program(TUBE) };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.src = this.texture();
    const { width: w, height: h } = picture;
    const two = (d: number) => [0, 1].map(() => this.buffer(Math.round(w / d), Math.round(h / d)));
    this.trail = two(1); this.a = two(4); this.b = two(16);
  }

  private program(frag: string) {
    const gl = this.gl, p = gl.createProgram()!;
    for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, code); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'p');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
    const found = new Map<string, WebGLUniformLocation | null>();
    return { p, u: (n: string) => {
      if (!found.has(n)) found.set(n, gl.getUniformLocation(p, n));
      return found.get(n)!;
    } };
  }

  private texture() {
    const gl = this.gl, t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  private buffer(w: number, h: number): Buffer {
    const gl = this.gl, tex = this.texture(), fb = gl.createFramebuffer()!;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w, h };
  }

  private bind(unit: number, tex: WebGLTexture) {
    this.gl.activeTexture(this.gl.TEXTURE0 + unit);
    this.gl.bindTexture(this.gl.TEXTURE_2D, tex);
  }

  private draw(to: Buffer | null) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null);
    gl.viewport(0, 0, to ? to.w : gl.drawingBufferWidth, to ? to.h : gl.drawingBufferHeight);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private blur(from: WebGLTexture, pair: Buffer[]) {
    const gl = this.gl, { p, u } = this.progs.blur;
    gl.useProgram(p); gl.uniform1i(u('img'), 0);
    this.bind(0, from); gl.uniform2f(u('dir'), 1 / pair[0].w, 0); this.draw(pair[1]);
    this.bind(0, pair[1].tex); gl.uniform2f(u('dir'), 0, 1 / pair[0].h); this.draw(pair[0]);
  }

  render(s: TubeSettings, time: number, dt: number, edge: [number, number], dpr: number) {
    const gl = this.gl;
    // upload the flat picture
    this.bind(0, this.src);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.picture);

    // 1. afterglow. Green phosphor fades slowest, so trails turn green.
    let { p, u } = this.progs.trail;
    gl.useProgram(p); gl.uniform1i(u('now'), 0); gl.uniform1i(u('old'), 1);
    const keep = (ms: number) => (s.trail ? Math.exp(-dt / (ms * s.trail)) : 0);
    gl.uniform3f(u('keep'), keep(65), keep(120), keep(95));
    this.bind(1, this.trail[1].tex);
    this.draw(this.trail[0]);
    this.trail.reverse();
    const pic = this.trail[1].tex;

    // 2. bloom, small then wide
    this.blur(pic, this.a);
    this.blur(this.a[0].tex, this.b);
    this.blur(this.b[0].tex, this.b);

    // 3. the tube
    ({ p, u } = this.progs.tube);
    gl.useProgram(p);
    this.bind(0, pic); this.bind(1, this.a[0].tex); this.bind(2, this.b[0].tex);
    gl.uniform1i(u('pic'), 0); gl.uniform1i(u('glowA'), 1); gl.uniform1i(u('glowB'), 2);
    gl.uniform2f(u('res'), gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.uniform2f(u('edge'), edge[0], edge[1]);
    gl.uniform2f(u('bulge'), BULGE[0], BULGE[1]);
    gl.uniform4f(u('tint'), ...s.tint);
    const one: Record<string, number> = {
      t: time / 1000 % 1000, lines: this.picture.height / 4, stripe: Math.max(1, Math.round(dpr)),
      aspect: this.picture.width / this.picture.height,
      curve: s.curve, scan: s.scan, mask: s.mask, glow: s.glow, grain: s.grain, fringe: s.fringe,
      bright: s.bright, power: s.power, snow: s.static, degauss: s.degauss,
    };
    for (const k in one) gl.uniform1f(u(k), one[k]);
    this.draw(null);
  }
}
