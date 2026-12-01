/**
 * The cursor, borrowed from design tools: a Figma-style arrow in the site's orange, tip on the exact pointer. Over
 * anything clickable the arrow hides and the system's own pointing hand takes over (html.cursor-over), a small tag
 * follows saying what a click does ("Open ↗", "Book a call"), and on the DOM pages a selection box with corner
 * handles snaps round the element, as if it were picked on a canvas. Every press sends out a ripple. The 3D scene's
 * own targets flag themselves on the root element (html.is-pointer + data-cursor-label, see app.ts / World.hoverCheck).
 * Fine pointers only; touch screens and reduced-motion visitors keep the native cursor.
 */
const INTERACTIVE = 'a[href], button, summary, [role="button"], [role="tab"], [data-book], [data-mode-btn], select';
const TEXT = 'input, textarea, [contenteditable="true"]';

const labelFor = (el: Element) => {
  const custom = (el as HTMLElement).dataset?.cursor;
  if (custom) return custom;
  if (el.matches('[data-book]')) return 'Book a call';
  if (el.matches('[role="tab"], [data-mode-btn]')) return 'Switch';
  if (el instanceof HTMLAnchorElement) {
    if (el.href.startsWith('mailto:')) return 'Email';
    if (el.target === '_blank' || (el.origin && el.origin !== location.origin)) return 'Open ↗';
    return 'Go';
  }
  return 'Click';
};

export function initCursor() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const html = document.documentElement;

  const arrow = document.createElement('div');
  arrow.className = 'fc-arrow';
  arrow.setAttribute('aria-hidden', 'true');
  arrow.innerHTML =
    '<svg class="fc-a" width="22" height="26" viewBox="0 0 22 26"><path d="M2 2v18.2l4.9-4.6 3.1 7.1 3.3-1.4-3.1-7 6.7-.1L2 2Z" fill="#e0814f" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  const tag = document.createElement('div');
  tag.className = 'fc-tag';
  tag.setAttribute('aria-hidden', 'true');
  const box = document.createElement('div');
  box.className = 'fc-box';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = '<i></i><i></i><i></i><i></i>';
  document.body.append(box, arrow, tag);
  html.classList.add('has-cursor');

  let tx = -100, ty = -100, tgx = -100, tgy = -100, shown = false, text = false;
  let target: Element | null = null;
  let label = '';
  // the selection box: current and wanted rect, eased
  const r = { x: 0, y: 0, w: 0, h: 0 };
  const want = { x: 0, y: 0, w: 0, h: 0 };
  let boxShown = false, last = performance.now();

  const onMove = (e: PointerEvent) => {
    tx = e.clientX;
    ty = e.clientY;
    if (!shown) {
      tgx = tx;
      tgy = ty;
      shown = true;
      html.classList.add('cursor-on');
    }
    const t = e.target as Element | null;
    text = !!t?.closest?.(TEXT);
    target = text ? null : t?.closest?.(INTERACTIVE) ?? null;
  };
  addEventListener('pointermove', onMove, { passive: true });
  // a ring that opens out from the pointer on every press
  const ripple = () => {
    if (!shown || text) return;
    const rp = document.createElement('div');
    rp.className = 'fc-ripple';
    rp.style.left = `${tx}px`;
    rp.style.top = `${ty}px`;
    document.body.appendChild(rp);
    rp.addEventListener('animationend', () => rp.remove());
  };
  addEventListener('pointerdown', () => { ripple(); arrow.classList.add('is-down'); tag.classList.add('is-down'); }, { passive: true });
  addEventListener('pointerup', () => { arrow.classList.remove('is-down'); tag.classList.remove('is-down'); }, { passive: true });
  document.addEventListener('pointerleave', () => { shown = false; html.classList.remove('cursor-on'); });

  const tick = (now: number) => {
    requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, 1 / 20);
    last = now;
    if (!shown || document.hidden) return;

    arrow.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
    // the tag trails a little behind the arrow, like a collaborator's name tag
    tgx += (tx - tgx) * Math.min(1, dt * 22);
    tgy += (ty - tgy) * Math.min(1, dt * 22);
    // flip to the other side of the arrow near the screen edges so the tag is never cut off
    const tw = tag.offsetWidth, th = tag.offsetHeight;
    const ox = tgx + 14 + tw > innerWidth - 8 ? -14 - tw : 14;
    const oy = tgy + 20 + th > innerHeight - 8 ? -12 - th : 20;
    tag.style.transform = `translate3d(${tgx + ox}px, ${tgy + oy}px, 0)`;

    // what is under the pointer: a DOM element (re-measured, the page moves under a still pointer) or a canvas target
    let text2 = '';
    let rect: DOMRect | null = null;
    let canvasOver = false;
    if (target && target.isConnected) {
      const b = target.getBoundingClientRect();
      // not a box round the whole page: anything very large is left to the tag
      if (b.width > 8 && b.height > 8 && b.width * b.height < innerWidth * innerHeight * 0.45) rect = b;
      text2 = labelFor(target);
    } else if (html.classList.contains('is-pointer')) {
      text2 = html.dataset.cursorLabel || ''; // a canvas target with no label (a star) gets the hand but no tag
      canvasOver = true;
    }
    if (text2 !== label) {
      label = text2;
      tag.textContent = text2;
    }
    const over = (!!text2 || canvasOver) && !text;
    tag.classList.toggle('is-on', !!text2 && !text);
    arrow.classList.toggle('is-over', over);
    html.classList.toggle('cursor-over', over);

    if (rect) {
      const pad = 5;
      want.x = rect.left - pad;
      want.y = rect.top - pad;
      want.w = rect.width + pad * 2;
      want.h = rect.height + pad * 2;
      if (!boxShown) Object.assign(r, want); // appear in place, then follow
      boxShown = true;
    } else boxShown = false;
    const k = Math.min(1, dt * 18);
    r.x += (want.x - r.x) * k;
    r.y += (want.y - r.y) * k;
    r.w += (want.w - r.w) * k;
    r.h += (want.h - r.h) * k;
    box.style.transform = `translate3d(${r.x}px, ${r.y}px, 0)`;
    box.style.width = `${r.w}px`;
    box.style.height = `${r.h}px`;
    box.classList.toggle('is-on', !!rect && !text);
    arrow.style.opacity = text ? '0' : '1';
  };
  requestAnimationFrame(tick);
}
