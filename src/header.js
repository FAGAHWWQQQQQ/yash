// Header physics.
// - Colour stripe: three springs that jump with scroll speed.
// - Logo shapes: masses with gravity; they flinch away from the pointer,
//   hop when you scroll fast, and jump + bounce when you click the logo.
// - Glass bar: a liquid body. It squashes with scroll speed, tilts toward the pointer,
//   slides away when you scroll down and drops back with an overshoot when you scroll up.
// - Menu links: jelly squash on hover, then lean toward the pointer (magnetic).

export function initHeader({ gsap, lenis, reduce = false }) {
  const header = document.querySelector('header');
  if (!header) return;
  const bar = header.querySelector('.x-glass');
  const logo = header.querySelector('a[aria-label="Xalor home"]');
  const shapes = logo ? [...logo.querySelectorAll('span[aria-hidden="true"]')] : [];
  const stripe = document.querySelector('[aria-hidden="true"][style*="height: 6px"]');
  const segs = stripe ? [...stripe.children] : [];
  const links = [...header.querySelectorAll('div > a[href^="#"]')];
  if (reduce) return;

  // ---------- state ----------
  const S = shapes.map(() => ({ x: 0, y: 0, vx: 0, vy: 0, r: 0, vr: 0, airborne: false }));
  const seg = segs.map(() => ({ s: 1, v: 0 }));
  const B = { y: 0, vy: 0, ty: 0, sx: 1, vsx: 0, sy: 1, vsy: 0, rx: 0, ry: 0, trx: 0, try_: 0 };
  let pointer = null;
  let velocity = 0;
  let lastScroll = 0;
  let hidden = false;
  let raf = 0;
  const kick = () => { if (!raf) raf = requestAnimationFrame(step); };

  segs.forEach((el) => { el.style.transformOrigin = '50% 0'; el.style.willChange = 'transform'; });
  shapes.forEach((el) => { el.style.willChange = 'transform'; el.style.display = 'block'; });
  if (bar) { bar.style.willChange = 'transform'; bar.style.transformStyle = 'preserve-3d'; }
  header.style.perspective = '900px';

  // ---------- inputs ----------
  window.addEventListener('pointermove', (e) => {
    pointer = [e.clientX, e.clientY];
    if (bar) {
      const r = bar.getBoundingClientRect();
      const over = e.clientY > r.top - 60 && e.clientY < r.bottom + 60 && e.clientX > r.left && e.clientX < r.right;
      B.trx = over ? -((e.clientY - (r.top + r.height / 2)) / r.height) * 6 : 0;
      B.try_ = over ? ((e.clientX - (r.left + r.width / 2)) / r.width) * 4 : 0;
    }
    kick();
  }, { passive: true });

  lenis?.on('scroll', ({ velocity: v, scroll }) => {
    velocity = v;
    const goingDown = scroll > lastScroll;
    lastScroll = scroll;
    // hide when moving down the page, return on any upward scroll
    const shouldHide = goingDown && scroll > 420 && Math.abs(v) > 0.5;
    if (shouldHide !== hidden && (shouldHide || !goingDown)) {
      hidden = shouldHide;
      B.ty = hidden ? -140 : 0;
    }
    if (scroll < 420) { hidden = false; B.ty = 0; }
    // fast scrolling makes the logo shapes hop
    if (Math.abs(v) > 12) S.forEach((p, i) => { if (!p.airborne) { p.vy -= Math.min(Math.abs(v) * 0.25, 7) * (1 + i * 0.15); p.airborne = true; } });
    kick();
  });

  logo?.addEventListener('pointerdown', () => {
    S.forEach((p, i) => {
      p.vy = -(6 + i * 1.4 + Math.random() * 1.2);
      p.vx = (Math.random() - 0.5) * 3;
      p.vr = (Math.random() - 0.5) * 30;
      p.airborne = true;
    });
    kick();
  });

  links.forEach((el) => {
    el.style.display = el.style.display || 'inline-block';
    const xTo = gsap.quickTo(el, 'x', { duration: 0.7, ease: 'elastic.out(1, 0.35)' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.7, ease: 'elastic.out(1, 0.35)' });
    el.addEventListener('pointerenter', () => {
      gsap.fromTo(el, { scaleX: 1.28, scaleY: 0.72 }, { scaleX: 1, scaleY: 1, duration: 1, ease: 'elastic.out(1.1, 0.28)', overwrite: 'auto' });
    });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - (r.left + r.width / 2)) * 0.35);
      yTo((e.clientY - (r.top + r.height / 2)) * 0.5);
    });
    el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  });

  // ---------- simulation ----------
  const G = 0.75;
  function step() {
    let moving = false;
    const vAbs = Math.min(Math.abs(velocity), 60);

    // stripe springs: target height follows scroll speed
    seg.forEach((q, i) => {
      const target = 1 + vAbs * (0.06 + i * 0.025);
      q.v = (q.v + (target - q.s) * 0.12) * 0.78;
      q.s += q.v;
      segs[i].style.transform = `scaleY(${q.s.toFixed(3)})`;
      if (Math.abs(q.v) > 0.002 || Math.abs(target - q.s) > 0.01) moving = true;
    });

    // logo shapes: gravity + floor bounce + pointer repulsion + spring home
    shapes.forEach((el, i) => {
      const p = S[i];
      if (pointer) {
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2 - p.x;
        const cy = r.top + r.height / 2 - p.y;
        const dx = cx + p.x - pointer[0];
        const dy = cy + p.y - pointer[1];
        const d = Math.hypot(dx, dy);
        if (d < 70 && d > 0.1) {
          const f = (1 - d / 70) * 1.6;
          p.vx += (dx / d) * f;
          p.vy += (dy / d) * f * 0.6;
          p.vr += (dx / d) * f * 4;
          if (dy < 0) p.airborne = true;
        }
      }
      if (p.airborne) {
        p.vy += G;
        p.y += p.vy;
        if (p.y >= 0) {
          p.y = 0;
          if (Math.abs(p.vy) < 1.5) { p.vy = 0; p.airborne = false; } else p.vy *= -0.5;
        }
      } else {
        p.vy = (p.vy + -p.y * 0.2) * 0.75;
        p.y += p.vy;
      }
      p.vx = (p.vx + -p.x * 0.12) * 0.82;
      p.x += p.vx;
      p.vr = (p.vr + -p.r * 0.08) * 0.86;
      p.r += p.vr;
      el.style.transform = `translate(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px) rotate(${p.r.toFixed(1)}deg)`;
      if (p.airborne || Math.abs(p.vx) > 0.02 || Math.abs(p.vy) > 0.02 || Math.abs(p.vr) > 0.05 || Math.abs(p.x) > 0.05 || Math.abs(p.r) > 0.1) moving = true;
    });

    // glass bar: slide (hide/show), squash with speed, tilt toward pointer
    if (bar) {
      B.vy = (B.vy + (B.ty - B.y) * 0.1) * 0.8;
      B.y += B.vy;
      const tsx = 1 + Math.min(vAbs * 0.0025, 0.06);
      const tsy = 1 - Math.min(vAbs * 0.006, 0.18);
      B.vsx = (B.vsx + (tsx - B.sx) * 0.15) * 0.72;
      B.sx += B.vsx;
      B.vsy = (B.vsy + (tsy - B.sy) * 0.15) * 0.72;
      B.sy += B.vsy;
      B.rx += (B.trx - B.rx) * 0.12;
      B.ry += (B.try_ - B.ry) * 0.12;
      bar.style.transform = `translateY(${B.y.toFixed(2)}px) rotateX(${B.rx.toFixed(2)}deg) rotateY(${B.ry.toFixed(2)}deg) scale(${B.sx.toFixed(4)}, ${B.sy.toFixed(4)})`;
      if (Math.abs(B.vy) > 0.02 || Math.abs(B.ty - B.y) > 0.1 || Math.abs(B.vsy) > 0.0005 || Math.abs(tsy - B.sy) > 0.001 || Math.abs(B.trx - B.rx) > 0.02 || Math.abs(B.try_ - B.ry) > 0.02) moving = true;
    }

    velocity *= 0.9; // lenis stops reporting when scrolling ends; let it decay
    if (Math.abs(velocity) > 0.05) moving = true;
    raf = moving ? requestAnimationFrame(step) : 0;
  }
  kick();
}
