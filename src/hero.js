// Hero physics: spring-mounted Bauhaus shapes you can drag and throw, an elastic
// liquid-glass lens, idle drift, shockwave impulses, the glass cursor, and the
// specular light that follows the pointer.
// Glass technique adapted from the ideas in rdev/liquid-glass-react
// (displacement refraction, frost, saturation, chromatic aberration, elasticity).

export function initGlassSupport() {
  // backdrop-filter: url(#filter) refraction only renders in Chromium.
  // Others keep frosted, tinted glass (same limit as liquid-glass-react).
  if (navigator.userAgentData) {
    document.querySelectorAll('.x-glass').forEach((el) => el.classList.add('x-fx'));
  }
}

export function initHero({ reduce = false } = {}) {
  const noop = { impulse() {} };
  const root = document.querySelector('[style*="--lx"]') || document.documentElement;
  const stage = document.getElementById('stage');
  const lensEl = document.getElementById('lens');
  if (!stage) return noop;
  const groups = [...stage.querySelectorAll('[data-depth]')];
  const depth = groups.map((g) => Number(g.dataset.depth));
  const pos = groups.map(() => [0, 0]);
  const vel = groups.map(() => [0, 0]);
  const tgt = groups.map(() => [0, 0]);
  const par = groups.map(() => [0, 0]); // where the pointer parallax wants each group

  let lens = null;
  let lensT = null;
  const lensV = [0, 0];
  function lensHome() {
    const r = stage.getBoundingClientRect();
    return [r.width * 0.56, r.height * 0.5];
  }
  function placeLens() {
    lens = lensHome();
    lensT = lens.slice();
    paintLens([1, 1]);
  }
  function paintLens(s) {
    if (lensEl && lens) {
      lensEl.style.transform = `translate(${lens[0].toFixed(1)}px, ${lens[1].toFixed(1)}px) scale(${s[0].toFixed(3)}, ${s[1].toFixed(3)})`;
    }
  }
  placeLens();
  window.addEventListener('resize', placeLens);
  if (reduce) return noop;

  // shapes are grabbable; the empty parts of each full-size group layer let clicks through
  groups.forEach((g) => {
    g.style.pointerEvents = 'none';
    [...g.children].forEach((c) => { c.style.pointerEvents = 'auto'; c.style.cursor = 'grab'; });
  });
  if (lensEl) lensEl.style.pointerEvents = 'none';
  stage.style.cursor = 'default';
  stage.style.touchAction = 'pan-y';

  // ---- liquid glass cursor (desktop pointers only) ----
  const cursor = document.createElement('div');
  cursor.className = 'x-cursor x-glass' + (navigator.userAgentData ? ' x-fx' : '');
  cursor.setAttribute('aria-hidden', 'true');
  cursor.innerHTML = '<span class="x-sheen"></span>';
  document.body.appendChild(cursor);
  const cur = [innerWidth / 2, innerHeight / 2];
  const curT = cur.slice();
  const curV = [0, 0];
  let curScale = 1;
  let curScaleT = 1;

  let raf = 0;
  let lastInput = performance.now() - 5000; // start in idle drift
  let heroVisible = true;
  let drag = null;
  const kick = () => { if (!raf) raf = requestAnimationFrame(step); };

  new IntersectionObserver((en) => {
    heroVisible = en.some((x) => x.isIntersecting);
    if (heroVisible) kick();
  }).observe(stage);

  window.addEventListener('pointermove', (e) => {
    lastInput = performance.now();
    root.style.setProperty('--lx', ((e.clientX / innerWidth) * 100).toFixed(1) + '%');
    root.style.setProperty('--ly', ((e.clientY / innerHeight) * 100).toFixed(1) + '%');

    const r = stage.getBoundingClientRect();
    const nx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (innerWidth / 2)));
    const ny = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (innerHeight / 2)));
    groups.forEach((_, i) => {
      par[i] = [nx * depth[i], ny * depth[i]];
      if (!drag || drag.i !== i) tgt[i] = par[i];
    });
    if (drag) tgt[drag.i] = [drag.px + e.clientX - drag.sx, drag.py + e.clientY - drag.sy];
    const inside = e.clientX > r.left - 40 && e.clientX < r.right + 40 && e.clientY > r.top - 40 && e.clientY < r.bottom + 40;
    lensT = inside && !drag ? [e.clientX - r.left, e.clientY - r.top] : lensHome();

    if (e.pointerType === 'mouse') {
      curT[0] = e.clientX; curT[1] = e.clientY;
      const overControl = !!e.target.closest('a, button, input, textarea, select, canvas');
      cursor.classList.toggle('is-on', !inside);
      curScaleT = overControl ? 2.1 : 1;
    }
    kick();
  }, { passive: true });
  document.addEventListener('pointerleave', () => cursor.classList.remove('is-on'));

  // ---- drag and throw a shape ----
  stage.addEventListener('pointerdown', (e) => {
    lastInput = performance.now();
    const g = e.target.closest('[data-depth]');
    if (!g || e.pointerType === 'touch') return;
    const i = groups.indexOf(g);
    drag = { i, sx: e.clientX, sy: e.clientY, px: pos[i][0], py: pos[i][1] };
    stage.setPointerCapture(e.pointerId);
    g.style.zIndex = '3';
    [...g.children].forEach((c) => { c.style.cursor = 'grabbing'; });
    e.preventDefault();
    kick();
  });
  const release = () => {
    if (!drag) return;
    const g = groups[drag.i];
    tgt[drag.i] = par[drag.i]; // spring home, keeping the throw velocity
    [...g.children].forEach((c) => { c.style.cursor = 'grab'; });
    setTimeout(() => { g.style.zIndex = ''; }, 900);
    drag = null;
    kick();
  };
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);

  // ---- radial push from a point (used by click shockwaves) ----
  function impulse(x, y, strength = 40) {
    lastInput = performance.now();
    groups.forEach((g, i) => {
      if (drag && drag.i === i) return;
      const r = g.firstElementChild.getBoundingClientRect();
      const dx = r.left + r.width / 2 - x;
      const dy = r.top + r.height / 2 - y;
      const d = Math.max(Math.hypot(dx, dy), 1);
      const f = strength * Math.max(0, 1 - d / 700);
      vel[i][0] += (dx / d) * f;
      vel[i][1] += (dy / d) * f;
    });
    const sr = stage.getBoundingClientRect();
    if (lens) {
      const dx = sr.left + lens[0] - x;
      const dy = sr.top + lens[1] - y;
      const d = Math.max(Math.hypot(dx, dy), 1);
      lensV[0] += (dx / d) * strength * 0.6;
      lensV[1] += (dy / d) * strength * 0.6;
    }
    kick();
  }

  function spring(p, v, t, k, d) {
    let moving = false;
    for (let a = 0; a < 2; a++) {
      v[a] = (v[a] + (t[a] - p[a]) * k) * d;
      p[a] += v[a];
      if (Math.abs(v[a]) > 0.03 || Math.abs(t[a] - p[a]) > 0.08) moving = true;
    }
    return moving;
  }
  function stretch(v, amt) {
    const sx = Math.min(Math.abs(v[0]) * amt, 0.3);
    const sy = Math.min(Math.abs(v[1]) * amt, 0.3);
    return [1 + sx - sy * 0.6, 1 + sy - sx * 0.6];
  }

  function step(now) {
    let moving = false;
    // idle drift: when nobody touches the hero, the composition keeps breathing
    const idle = heroVisible && !drag && performance.now() - lastInput > 2500;
    if (idle) {
      const t = now / 1000;
      groups.forEach((_, i) => {
        tgt[i] = [Math.sin(t * 0.6 + i * 1.7) * depth[i] * 0.55, Math.cos(t * 0.45 + i * 1.3) * depth[i] * 0.45];
      });
      const h = lensHome();
      lensT = [h[0] + Math.sin(t * 0.5) * h[0] * 0.35, h[1] + Math.sin(t * 0.37 + 1) * h[1] * 0.35];
      moving = true;
    }
    groups.forEach((g, i) => {
      const dragging = drag && drag.i === i;
      if (spring(pos[i], vel[i], tgt[i], dragging ? 0.3 : 0.07, dragging ? 0.62 : 0.82)) moving = true;
      g.style.transform = `translate(${pos[i][0].toFixed(2)}px, ${pos[i][1].toFixed(2)}px) rotate(${(pos[i][0] * 0.25 + vel[i][0] * 0.6).toFixed(2)}deg)`;
    });
    if (lens && lensT) {
      if (spring(lens, lensV, lensT, idle ? 0.03 : 0.09, 0.78)) moving = true;
      paintLens(stretch(lensV, 0.014));
    }
    if (spring(cur, curV, curT, 0.2, 0.62)) moving = true;
    curScale += (curScaleT - curScale) * 0.2;
    if (Math.abs(curScaleT - curScale) > 0.01) moving = true;
    const cs = stretch(curV, 0.02);
    const ang = Math.atan2(curV[1], curV[0]) * (180 / Math.PI);
    cursor.style.transform = `translate(${cur[0].toFixed(1)}px, ${cur[1].toFixed(1)}px) rotate(${ang.toFixed(1)}deg) scale(${(curScale * Math.max(cs[0], cs[1])).toFixed(3)}, ${(curScale * Math.min(cs[0], cs[1])).toFixed(3)})`;
    raf = moving ? requestAnimationFrame(step) : 0;
  }
  kick();
  return { impulse };
}

// Buttons that lean toward the pointer and spring back (GSAP quickTo)
export function initMagnetic(gsap) {
  document.querySelectorAll('[data-magnetic]').forEach((el) => {
    const xTo = gsap.quickTo(el, 'x', { duration: 0.8, ease: 'elastic.out(1, 0.35)' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.8, ease: 'elastic.out(1, 0.35)' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - (r.left + r.width / 2)) * 0.3);
      yTo((e.clientY - (r.top + r.height / 2)) * 0.4);
    });
    el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  });
}
