// Every card on a page is one lens, and all of them are drawn together on the graphics chip.
// The canvas scrolls with the page, so a card and its glass can never drift apart.

const VERT = `#version 300 es
in vec2 c; uniform vec4 box; uniform vec2 area; out vec2 p;
void main() { p = c * (box.zw * .5 + 1.); gl_Position = vec4(((box.xy + box.zw * .5 + p) / area * 2. - 1.) * vec2(1, -1), 0, 1); }`;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D photo;
uniform vec4 box, cover, tint; uniform vec2 offset, light; uniform float r, rim, depth, dpr, dark, soft;
in vec2 p; out vec4 o;
const vec3 W = vec3(.3, .59, .11);
vec2 uv(vec2 at) { return (at - cover.xy) / cover.zw; }
float edge(vec2 p) { vec2 q = abs(p) - box.zw * .5 + r; return min(max(q.x, q.y), 0.) + length(max(q, 0.)) - r; }
void main() {
  float d = -edge(p), a = clamp(d * dpr + .5, 0., 1.);
  if (a <= 0.) discard;
  vec2 e = vec2(.5, 0), at = p + box.xy + box.zw * .5 + offset;
  vec2 n = normalize(vec2(edge(p + e.xy) - edge(p - e.xy), edge(p + e.yx) - edge(p - e.yx)) + 1e-5);
  // The rim curves like a drop. Snell's law says how far each ray is bent on its way through.
  float u = 1. - clamp(d / rim, 0., 1.), k = 1. - u * u * u * u;
  float into = atan(.6 * u * u * u / max(.03, pow(k, .75)));
  float bend = tan(into - asin(sin(into) / 1.5)) * (pow(k, .25) * rim * .4 + depth);
  // Blue bends more than red, which leaves the faint coloured fringe.
  vec3 c = vec3(texture(photo, uv(at - n * bend * .88)).r, texture(photo, uv(at - n * bend * .94)).g, texture(photo, uv(at - n * bend)).b);
  // The middle takes the colour of the glass, and only as much light or shade as the text on it needs.
  vec3 body = mix(c, tint.rgb, tint.a);
  float l = dot(mix(textureLod(photo, uv(at), soft).rgb, tint.rgb, tint.a), W);
  body = dark > .5 ? body * min(1., .34 / max(l, .01)) : mix(body, vec3(1), clamp((.8 - l) / (1.001 - l), 0., 1.));
  c = mix(c, body, .4 + .6 * smoothstep(1., .35, u));
  // It also mirrors what is just outside it, most where the surface turns away.
  float f = dot(n, vec2(-.51, -.86)), line = smoothstep(2.4, .5, d);
  c += texture(photo, uv(at + n * rim * 1.5)).rgb * pow(u, 7.) * .3;
  c *= 1. - .14 * u * u * (.5 - .5 * f);
  c += line * (pow(max(f, 0.), 1.4) * .7 + pow(max(-f, 0.), 2.) * .42 + .06) + pow(u, 2.5) * (max(f, 0.) * .15 + max(-f, 0.) * .09);
  vec2 g = at - light;
  c += exp(-dot(g, g) / 26000.) * (line * .7 + u * u * .14 + .03);
  o = vec4(min(c, 1.) * a, a);
}`;

const WHICH = '.page .panel, .page .lens, .page > header .btn:not(.main)';
/** Whether the page's own layer draws this one. Sheets and floating bars sit above it and bend what is behind them themselves. */
export const isPane = (el: Element) => el.closest('dialog, [popover], main')?.tagName === 'MAIN';

let photo: HTMLCanvasElement | undefined, fresh = () => {};
/** The scenery, painted, is what the glass looks through. */
export function lookAt(scene: HTMLCanvasElement) { photo = scene; fresh(); }

let dot: CanvasRenderingContext2D | undefined;
const seen = new Map<string, number[]>();
/** Any colour CSS can write, as red, green, blue and strength from 0 to 1. */
function rgba(colour: string) {
  if (!seen.has(colour)) {
    if (!dot) { dot = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!; dot.canvas.width = dot.canvas.height = 1; }
    dot.clearRect(0, 0, 1, 1);
    dot.fillStyle = colour;
    dot.fillRect(0, 0, 1, 1);
    seen.set(colour, [...dot.getImageData(0, 0, 1, 1).data].map((n) => n / 255));
  }
  return seen.get(colour)!;
}

type Look = { phone: boolean; clear: boolean };
type Pane = { x: number; y: number; w: number; h: number; r: number; tint: number[]; dark: boolean };

/** Starts drawing into `canvas`, or gives back null where the graphics chip cannot be used and app.css shows plain glass. */
export function startPanes(canvas: HTMLCanvasElement, look: () => Look) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, powerPreference: 'low-power' });
  const main = canvas.closest('main')!, root = document.documentElement;
  if (!gl || matchMedia('(prefers-reduced-transparency: reduce)').matches) { delete root.dataset.gl; return null; }
  let at: Record<string, WebGLUniformLocation | null> = {}, all: Pane[] = [], light = [-999, -999];
  let top = 0, tall = 0, wide = 0, view = 0, dpr = 1, frame = 0, until = 0, stale = true, ready = false;

  function build() {
    const program = gl!.createProgram()!;
    for (const [type, code] of [[gl!.VERTEX_SHADER, VERT], [gl!.FRAGMENT_SHADER, FRAG]] as const) {
      const s = gl!.createShader(type)!;
      gl!.shaderSource(s, code);
      gl!.compileShader(s);
      gl!.attachShader(program, s);
    }
    gl!.bindAttribLocation(program, 0, 'c');
    gl!.linkProgram(program);
    if (!gl!.getProgramParameter(program, gl!.LINK_STATUS)) return false;
    gl!.useProgram(program);
    at = Object.fromEntries(['box', 'area', 'cover', 'tint', 'offset', 'light', 'r', 'rim', 'depth', 'dpr', 'dark', 'soft'].map((n) => [n, gl!.getUniformLocation(program, n)]));
    gl!.bindBuffer(gl!.ARRAY_BUFFER, gl!.createBuffer());
    gl!.bufferData(gl!.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl!.STATIC_DRAW);
    gl!.enableVertexAttribArray(0);
    gl!.vertexAttribPointer(0, 2, gl!.FLOAT, false, 0, 0);
    gl!.bindTexture(gl!.TEXTURE_2D, gl!.createTexture());
    for (const wrap of [gl!.TEXTURE_WRAP_S, gl!.TEXTURE_WRAP_T]) gl!.texParameteri(gl!.TEXTURE_2D, wrap, gl!.MIRRORED_REPEAT);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR);
    gl!.enable(gl!.BLEND);
    gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA);
    stale = true;
    return true;
  }

  /** The photo as the glass sees it: softened once here, so drawing a card costs next to nothing. */
  function soften() {
    const { clear } = look(), w = clear ? 960 : 400, k = w / photo!.width, c = document.createElement('canvas'), g = c.getContext('2d')!;
    const blur = ((clear ? 1.5 : 9) * w) / Math.max(innerWidth, (innerHeight * photo!.width) / photo!.height), over = blur * 2;
    [c.width, c.height] = [w, Math.round(photo!.height * k)];
    g.fillStyle = getComputedStyle(root).backgroundColor;
    g.fillRect(0, 0, c.width, c.height);
    g.filter = `blur(${blur}px) saturate(${clear ? 1.15 : 1.4})`;
    g.drawImage(photo!, -over, -over, c.width + over * 2, c.height + over * 2);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, c);
    gl!.generateMipmap(gl!.TEXTURE_2D);
    stale = false;
  }

  function measure() {
    const from = main.getBoundingClientRect();
    all = [...main.querySelectorAll<HTMLElement>(WHICH)].filter(isPane).map((el) => {
      const b = el.getBoundingClientRect(), s = getComputedStyle(el);
      return { x: b.x - from.x, y: b.y - from.y, w: b.width, h: b.height, r: Math.min(parseFloat(s.borderTopLeftRadius) || 0, b.width / 2, b.height / 2), tint: rgba(s.getPropertyValue('--glass')), dark: rgba(s.color)[1] > 0.5 }; // light text needs dark glass, whatever the theme
    }).filter((b) => b.w > 0 && b.h > 0);
  }

  function draw() {
    if (!photo || !ready) return;
    const { phone, clear } = look();
    if (wide !== root.clientWidth || view !== innerHeight) {
      [wide, view, dpr] = [root.clientWidth, innerHeight, Math.min(2, devicePixelRatio)];
      tall = Math.round(view * 1.8);
      [canvas.width, canvas.height] = [Math.round(wide * dpr), Math.round(tall * dpr)];
      canvas.style.cssText = `width:${wide}px;height:${tall}px`;
      gl!.viewport(0, 0, canvas.width, canvas.height);
      top = -1e9;
      stale = true;
    }
    if (stale) soften();
    if (Math.abs(scrollY - (top + (tall - view) / 2)) > view * 0.25) { top = Math.max(0, Math.round(scrollY - (tall - view) / 2)); canvas.style.transform = `translateY(${top}px)`; }
    const z = Math.max(wide / photo.width, view / photo.height), [w, h] = [photo.width * z, photo.height * z];
    const rim = clear ? 34 : 26;
    gl!.clear(gl!.COLOR_BUFFER_BIT);
    gl!.uniform2f(at.area, wide, tall);
    gl!.uniform4f(at.cover, (wide - w) / 2, (view - h) / 2, w, h);
    gl!.uniform2f(at.offset, 0, top - (follows(phone, clear) ? scrollY : 0));
    gl!.uniform2f(at.light, light[0], light[1]);
    gl!.uniform1f(at.dpr, dpr);
    gl!.uniform1f(at.soft, clear ? 5 : 3);
    for (const b of all) {
      if (b.y > top + tall || b.y + b.h < top) continue;
      const bevel = Math.min(rim, b.h / 2, b.w / 2);
      gl!.uniform4f(at.box, b.x, b.y - top, b.w, b.h);
      gl!.uniform4f(at.tint, b.tint[0], b.tint[1], b.tint[2], b.tint[3]);
      gl!.uniform1f(at.dark, +b.dark);
      gl!.uniform1f(at.r, b.r);
      gl!.uniform1f(at.rim, bevel);
      gl!.uniform1f(at.depth, (clear ? 104 : 50) * (bevel / rim));
      gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
    }
  }
  /** Frosted glass on a phone keeps its picture while you scroll, so scrolling costs nothing. Clear glass has to look through to the right place. */
  const follows = (phone: boolean, clear: boolean) => !phone || clear;

  const again = () => { measure(); draw(); };
  const soon = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => { again(); if (performance.now() < until) soon(); }); };
  const sizes = new ResizeObserver(again); // runs before the screen is painted, so a card never outgrows its glass
  const watch = () => { sizes.disconnect(); sizes.observe(main); for (const el of main.querySelectorAll(WHICH)) sizes.observe(el); };
  const changes = new MutationObserver((list) => { if (list.some((m) => [...m.addedNodes, ...m.removedNodes].some((n) => n instanceof Element && (n.matches(WHICH) || n.querySelector(WHICH))))) watch(); else soon(); });
  const scrolled = () => { const l = look(); if (follows(l.phone, l.clear) || Math.abs(scrollY - (top + (tall - view) / 2)) > view * 0.25) draw(); };
  let pointed = 0;
  const point = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; light = [e.clientX, e.clientY]; cancelAnimationFrame(pointed); pointed = requestAnimationFrame(draw); };
  /** A pressed button shrinks a little, and its glass goes with it. */
  const pressed = (e: PointerEvent) => { if ((e.target as Element).closest?.('.page .lens, .page > header .btn')) { until = performance.now() + 700; soon(); } };
  // Android takes the graphics memory back from an app that has been away.
  const lost = (e: Event) => { e.preventDefault(); ready = false; delete root.dataset.gl; };
  const back = () => { if ((ready = build())) { root.dataset.gl = ''; again(); } };

  ready = build();
  if (!ready) { delete root.dataset.gl; return null; }
  fresh = () => { stale = true; soon(); };
  addEventListener('scroll', scrolled, { passive: true });
  addEventListener('resize', soon);
  addEventListener('pointermove', point, { passive: true });
  addEventListener('pointerdown', pressed, { passive: true });
  addEventListener('pointerup', pressed, { passive: true });
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', back);
  changes.observe(main, { childList: true, subtree: true });
  watch();
  return {
    /** The theme changed: read the colours again, and soften the photo for it. */
    repaint: () => fresh(),
    stop() {
      sizes.disconnect(); changes.disconnect(); cancelAnimationFrame(frame); cancelAnimationFrame(pointed);
      removeEventListener('scroll', scrolled); removeEventListener('resize', soon); removeEventListener('pointermove', point);
      removeEventListener('pointerdown', pressed); removeEventListener('pointerup', pressed);
      canvas.removeEventListener('webglcontextlost', lost);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      fresh = () => {};
      delete root.dataset.gl;
    },
  };
}
