// Liquid glass. Light entering a thick pane bends where the edge curves, so what is behind it shifts inward near the rim.
// The shift is worked out with Snell's law and handed to the browser as a displacement map.
// Only Chromium can bend a backdrop, which covers WebView2 and Android. Anything else, a Mac included, keeps the plain blur from app.css.

import { isPane } from './panes';

type Look = { rim: number; depth: number; blur: number; fringe: boolean };
const NAV: Look = { rim: 22, depth: 46, blur: 2.5, fringe: true };
const SHEET: Look = { rim: 26, depth: 40, blur: 20, fringe: false };

/** How far a ray lands from where it was heading, from the rim (0) to the flat middle (1). */
export function bend(steps: number, { rim, depth }: Pick<Look, 'rim' | 'depth'>): number[] {
  const height = (t: number) => (1 - (1 - t) ** 4) ** 0.25;
  return Array.from({ length: steps }, (_, i) => {
    const t = (i + 0.5) / steps, e = 0.002;
    const slope = ((height(Math.min(1, t + e)) - height(Math.max(0, t - e))) / (2 * e)) * 0.6;
    const into = Math.atan(slope), out = Math.asin(Math.sin(into) / 1.5);
    return Math.tan(into - out) * (height(t) * rim * 0.4 + depth);
  });
}

function paint(w: number, h: number, r: number, look: Look) {
  const shift = bend(64, look), most = Math.max(...shift);
  const k = Math.max(1, Math.sqrt((w * h) / 60_000)); // big panes get a coarser map, the browser smooths it
  const c = document.createElement('canvas');
  [c.width, c.height] = [Math.ceil(w / k), Math.ceil(h / k)];
  const g = c.getContext('2d')!, img = g.createImageData(c.width, c.height);
  for (let j = 0, p = 0; j < c.height; j++)
    for (let i = 0; i < c.width; i++, p += 4) {
      const x = (i + 0.5) * k - w / 2, y = (j + 0.5) * k - h / 2;
      const qx = Math.abs(x) - w / 2 + r, qy = Math.abs(y) - h / 2 + r;
      const corner = qx > 0 && qy > 0, len = Math.hypot(qx, qy) || 1;
      const inside = r - (corner ? len : Math.max(qx, qy));
      const m = inside < 0 || inside >= look.rim ? 0 : shift[Math.floor((inside / look.rim) * 64)] / most;
      const nx = corner ? qx / len : +(qx > qy), ny = corner ? qy / len : +(qy >= qx);
      img.data[p] = 128 - Math.sign(x) * nx * m * 127;
      img.data[p + 1] = 128 - Math.sign(y) * ny * m * 127;
      img.data[p + 2] = 128;
      img.data[p + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  return { map: c.toDataURL(), scale: most * 2 };
}

const only = (ch: number) => [0, 1, 2].map((i) => [0, 1, 2, 3, 4].map((j) => +(i === ch && j === ch)).join(' ')).join(' ') + ' 0 0 0 1 0';

function filter(id: string, w: number, h: number, r: number, look: Look) {
  const { map, scale } = paint(w, h, r, look);
  const move = (s: number, out: string) => `<feDisplacementMap in="SourceGraphic" in2="map" scale="${s.toFixed(1)}" xChannelSelector="R" yChannelSelector="G" result="${out}"/>`;
  // Glass bends blue more than red, which leaves the faint coloured fringe along the rim.
  const colours = [0, 1, 2].map((c) => move(scale * (1 - 0.09 * (2 - c)), `m${c}`) + `<feColorMatrix in="m${c}" values="${only(c)}" result="c${c}"/>`).join('');
  return `<filter id="${id}" filterUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}" color-interpolation-filters="sRGB"><feImage href="${map}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>${look.fringe ? `${colours}<feBlend in="c0" in2="c1" mode="screen" result="rg"/><feBlend in="rg" in2="c2" mode="screen"/>` : move(scale, 'out')}</filter>`;
}

/** A tiny blurred copy of the photo, for glass that only has to be painted once. */
export function frost(photo: HTMLImageElement) {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, k = Math.max(60 / photo.naturalWidth, 130 / photo.naturalHeight);
  const [w, h] = [photo.naturalWidth * k, photo.naturalHeight * k];
  [c.width, c.height] = [60, 130];
  g.filter = 'blur(3px) saturate(1.7)';
  g.drawImage(photo, 30 - w / 2 - 6, 65 - h / 2 - 6, w + 12, h + 12); // past the edges, or the blur fades them
  document.documentElement.style.setProperty('--frost', `url(${c.toDataURL()})`);
}

/** Bending glass for what floats: the dock, the assistant and sheets. Cards are drawn by panes.ts. A phone gets the still glass in app.css. */
export function startGlass(phone: boolean) {
  if (phone) { document.documentElement.dataset.phone = ''; return; }
  addEventListener('pointermove', (e) => {
    const el = (e.target as Element).closest?.<HTMLElement>('.lens, .btn');
    if (!el) return;
    const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    el.style.setProperty('--mx', `${x}px`);
    el.style.setProperty('--my', `${y}px`);
    el.style.setProperty('--la', `${Math.atan2(y - r.height / 2, x - r.width / 2) + Math.PI / 2}rad`);
  }, { passive: true });

  // Safari's engine, on a Mac, says yes to url() and then draws nothing.
  if (!('chrome' in window) || !CSS.supports('backdrop-filter', 'url(#a)') || matchMedia('(prefers-reduced-transparency: reduce)').matches) return;
  const defs = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  defs.setAttribute('aria-hidden', 'true');
  defs.style.cssText = 'position:absolute;width:0;height:0';
  document.body.append(defs);
  const known = new Map<Element, string>();
  let n = 0;
  const sizes = new ResizeObserver((all) => {
    for (const { target } of all) {
      const el = target as HTMLElement, [w, h] = [el.offsetWidth, el.offsetHeight];
      if (!w || !h) continue;
      const look = el.matches('dialog, [popover], [role=dialog]') ? SHEET : NAV;
      const r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);
      const id = `glass-${++n}`; // a new name each time, or the browser keeps the old picture
      defs.insertAdjacentHTML('beforeend', filter(id, w, h, r, look));
      el.style.backdropFilter = `url(#${id}) blur(${look.blur}px) saturate(1.7)`;
      defs.querySelector(`#${known.get(el)}`)?.remove();
      known.set(el, id);
    }
  });
  const scan = () => {
    for (const [el, id] of known) if (!el.isConnected) { sizes.unobserve(el); defs.querySelector(`#${id}`)?.remove(); known.delete(el); }
    for (const el of document.querySelectorAll('.lens')) if (!known.has(el) && !isPane(el)) { known.set(el, 'new'); sizes.observe(el); }
  };
  new MutationObserver(scan).observe(document.getElementById('app')!, { childList: true, subtree: true });
  scan();
}
