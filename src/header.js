// Header physics.
// - Colour stripe: three springs that jump with scroll speed.
// - Logo shapes: masses with gravity; they flinch away from the pointer,
//   hop when you scroll fast, and jump + bounce when you click the logo.
// - Glass bar: a liquid body. It squashes with scroll speed, tilts toward the pointer,
//   slides away when you scroll down and drops back with an overshoot when you scroll up.
// - Menu links: jelly squash on hover, then lean toward the pointer (magnetic).
// - Extra motion (initHeaderExtras): physics drop-in entrance, liquid pill that
//   stretches between links and tracks the section you're reading, letter roll on
//   hover, wave through the wordmark, scroll-progress line, live ping on Contact,
//   and an idle hop of the logo shapes.

const EXTRA_CSS = `
header .x-glass > div{position:relative}
header .x-pill{position:absolute;left:0;top:50%;height:34px;margin-top:-17px;width:10px;border-radius:999px;z-index:0;pointer-events:none;opacity:0;
  background:rgba(252,119,38,.14);box-shadow:inset 0 0 0 1px rgba(252,119,38,.35),0 6px 16px rgba(161,0,0,.10)}
header .x-glass > div > a{position:relative;z-index:1}
header .x-ch{display:inline-block;overflow:hidden;vertical-align:top;line-height:1.3;height:1.3em}
header .x-ci{display:inline-block;text-shadow:0 1.3em 0 currentColor;will-change:transform}
header .x-word-ch{display:inline-block;will-change:transform}
header .x-progress{position:absolute;left:26px;right:26px;bottom:3px;height:2px;border-radius:2px;pointer-events:none;transform:scaleX(0);transform-origin:0 50%;
  background:linear-gradient(90deg,#FC7726,#A10000 70%,#111)}
header .x-ping{position:relative}
header .x-ping::after{content:"";position:absolute;inset:0;border-radius:50%;background:inherit;animation:x-ping 2.2s cubic-bezier(0,0,.2,1) infinite}
@keyframes x-ping{0%{transform:scale(1);opacity:.7}80%,100%{transform:scale(3.2);opacity:0}}
@media (max-width:640px){header .x-pill{display:none}}
`;

function splitChars(el, cls, inner) {
  const label = el.textContent.trim();
  [...el.childNodes].forEach((n) => {
    if (n.nodeType !== 3 || !n.textContent.trim()) return;
    const frag = document.createDocumentFragment();
    [...n.textContent].forEach((c) => {
      const o = document.createElement('span');
      o.className = cls;
      o.setAttribute('aria-hidden', 'true');
      if (inner) {
        const i = document.createElement('span');
        i.className = inner;
        i.textContent = c === ' ' ? ' ' : c;
        o.appendChild(i);
      } else o.textContent = c === ' ' ? ' ' : c;
      frag.appendChild(o);
    });
    n.replaceWith(frag);
  });
  if (el.tagName === 'A') el.setAttribute('aria-label', label);
  return [...el.querySelectorAll(inner ? '.' + inner : '.' + cls)];
}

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

  // ---------- extra motion ----------
  const style = document.createElement('style');
  style.textContent = EXTRA_CSS;
  document.head.appendChild(style);
  const navLinks = links.filter((a) => a !== logo);
  const menu = navLinks[0]?.parentElement;
  const word = logo?.querySelector('span:not([aria-hidden])');
  if (word) word.style.whiteSpace = 'nowrap';
  const wordChars = word ? splitChars(word, 'x-word-ch') : [];

  // entrance: the bar drops from above and lands with a squash; shapes rain in and bounce
  B.y = -120; B.sx = 0.55; B.vsy = 0.25;
  S.forEach((p, i) => { p.y = -70 - i * 38; p.vy = 0; p.r = (i - 1) * 90; p.airborne = true; });
  if (segs.length) gsap.from(segs, { clipPath: 'inset(0 100% 0 0)', duration: 1.1, ease: 'expo.inOut', stagger: 0.12 });
  if (wordChars.length) gsap.from(wordChars, { yPercent: 120, rotate: 12, autoAlpha: 0, duration: 0.9, ease: 'back.out(2.2)', stagger: 0.06, delay: 0.45 });
  if (navLinks.length) gsap.from(navLinks, { autoAlpha: 0, y: -18, duration: 0.8, ease: 'back.out(2)', stagger: 0.07, delay: 0.6, clearProps: 'opacity,visibility' });

  // wave through the wordmark when you hover the logo
  logo?.addEventListener('pointerenter', () => {
    gsap.timeline()
      .to(wordChars, { y: -7, rotate: -8, duration: 0.18, ease: 'power2.out', stagger: 0.04 })
      .to(wordChars, { y: 0, rotate: 0, duration: 0.7, ease: 'elastic.out(1.2, 0.3)', stagger: 0.04 }, 0.18);
  });

  // letter roll on menu hover
  navLinks.forEach((el) => {
    el.style.whiteSpace = 'nowrap';
    const rollers = splitChars(el, 'x-ch', 'x-ci');
    el.addEventListener('pointerenter', () => {
      gsap.fromTo(rollers, { yPercent: 0 }, { yPercent: -100, duration: 0.45, ease: 'power3.inOut', stagger: 0.025, overwrite: true,
        onComplete: () => gsap.set(rollers, { yPercent: 0 }) });
    });
  });

  // contact dot pings like a live indicator
  header.querySelector('a[href="#contact"] > span[aria-hidden]')?.classList.add('x-ping');

  // liquid pill: leading edge moves fast, trailing edge lags, so it stretches between links
  let pill, active = null;
  if (menu) {
    pill = document.createElement('span');
    pill.className = 'x-pill';
    pill.setAttribute('aria-hidden', 'true');
    menu.prepend(pill);
    const P = { l: 0, r: 0 };
    let shown = false;
    const render = () => { pill.style.left = `${(P.l - 14).toFixed(1)}px`; pill.style.width = `${(P.r - P.l + 28).toFixed(1)}px`; };
    const moveTo = (el) => {
      if (!el) { gsap.to(pill, { opacity: 0, scale: 0.8, duration: 0.3 }); shown = false; return; }
      const l = el.offsetLeft, r = l + el.offsetWidth;
      if (!shown) {
        P.l = l; P.r = r; render();
        gsap.fromTo(pill, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'elastic.out(1, 0.5)' });
        shown = true;
        return;
      }
      const right = l > P.l;
      gsap.to(P, { l, duration: right ? 0.65 : 0.35, ease: right ? 'elastic.out(1, 0.6)' : 'power3.out', onUpdate: render, overwrite: false });
      gsap.to(P, { r, duration: right ? 0.35 : 0.65, ease: right ? 'power3.out' : 'elastic.out(1, 0.6)', onUpdate: render, overwrite: false });
    };
    navLinks.forEach((el) => el.addEventListener('pointerenter', () => moveTo(el)));
    menu.addEventListener('pointerleave', () => moveTo(active));
    // follow the section being read
    const byId = new Map(navLinks.map((a) => [a.getAttribute('href').slice(1), a]));
    const visible = new Map();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => visible.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0));
      let best = null, bestR = 0;
      visible.forEach((r, id) => { if (r > bestR) { bestR = r; best = id; } });
      const next = best ? byId.get(best) : null;
      if (next !== active) { active = next; if (!menu.matches(':hover')) moveTo(active); }
    }, { threshold: [0, 0.15, 0.3, 0.5, 0.75], rootMargin: '-30% 0px -40% 0px' });
    byId.forEach((_, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }

  // scroll-progress line along the bottom of the glass bar
  if (bar) {
    const prog = document.createElement('span');
    prog.className = 'x-progress';
    prog.setAttribute('aria-hidden', 'true');
    bar.appendChild(prog);
    const setP = gsap.quickTo(prog, 'scaleX', { duration: 0.4, ease: 'power2.out' });
    lenis?.on('scroll', ({ scroll, limit }) => setP(limit ? scroll / limit : 0));
  }

  // idle: every few seconds the logo shapes do a little wave-hop
  let lastInput = performance.now();
  ['pointermove', 'wheel', 'keydown', 'touchstart'].forEach((t) => window.addEventListener(t, () => { lastInput = performance.now(); }, { passive: true }));
  setInterval(() => {
    if (document.hidden || performance.now() - lastInput < 3500 || hidden) return;
    S.forEach((p, i) => setTimeout(() => { if (!p.airborne) { p.vy = -5.5; p.vr = (i % 2 ? -1 : 1) * 14; p.airborne = true; kick(); } }, i * 120));
  }, 6500);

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
    if (getComputedStyle(el).display === 'inline') el.style.display = 'inline-block';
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
