// Interactive hero effects:
// - a trail of small Bauhaus shapes that follows the pointer and falls with gravity
// - click shockwaves: a ring, a burst of shapes, and a push on the big hero shapes
// - headline letters that jump when touched; the geometric "o"s bounce and spin
// - the eyebrow line scrambles through shapes on hover
// - the "See my work" arrow shoots off and returns; the status dot pings

const PALETTE = ['#FC7726', '#A10000', '#737373', '#111111'];
const KINDS = ['circle', 'square', 'triangle', 'half'];

export function initHeroFx({ gsap, hero, reduce = false }) {
  const top = document.getElementById('top');
  if (!top || reduce) return;

  // ---------- canvas layer behind the text and shapes ----------
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0';
  top.insertBefore(canvas, top.querySelector(':scope > div:not([aria-hidden])'));
  const ctx = canvas.getContext('2d');
  let W = 0;
  let H = 0;
  let dpr = 1;
  const size = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = top.clientWidth; H = top.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  size();
  new ResizeObserver(size).observe(top);

  const parts = [];
  const rings = [];
  let raf = 0;
  const run = () => { if (!raf) raf = requestAnimationFrame(loop); };

  function spawn(x, y, vx, vy, big = false) {
    if (parts.length > 260) parts.shift();
    parts.push({
      x, y,
      vx: vx + (Math.random() - 0.5) * (big ? 14 : 2.5),
      vy: vy + (Math.random() - 0.5) * (big ? 14 : 2.5) - (big ? 4 : 1.2),
      r: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.3,
      s: (big ? 8 : 5) + Math.random() * (big ? 12 : 8),
      life: 1,
      decay: 0.008 + Math.random() * 0.01,
      color: PALETTE[(Math.random() * PALETTE.length) | 0],
      kind: KINDS[(Math.random() * KINDS.length) | 0],
    });
  }

  function drawShape(p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.r);
    const s = p.s * (0.4 + p.life * 0.6);
    ctx.globalAlpha = Math.min(1, p.life * 1.4);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    if (p.kind === 'circle') ctx.arc(0, 0, s / 2, 0, Math.PI * 2);
    else if (p.kind === 'square') ctx.rect(-s / 2, -s / 2, s, s);
    else if (p.kind === 'triangle') { ctx.moveTo(0, -s / 2); ctx.lineTo(s / 2, s / 2); ctx.lineTo(-s / 2, s / 2); ctx.closePath(); }
    else ctx.arc(0, 0, s / 2, Math.PI, 0);
    ctx.fill();
    ctx.restore();
  }

  function loop() {
    ctx.clearRect(0, 0, W, H);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.vy += 0.22;
      p.vx *= 0.985;
      p.x += p.vx; p.y += p.vy; p.r += p.vr;
      if (p.y > H - 4) { p.y = H - 4; p.vy *= -0.45; p.vx *= 0.8; }
      p.life -= p.decay;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      drawShape(p);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const g = rings[i];
      g.r += (g.max - g.r) * 0.09;
      g.a -= 0.025;
      if (g.a <= 0) { rings.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = g.a;
      ctx.strokeStyle = g.color;
      ctx.lineWidth = 2 + g.a * 6;
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    raf = parts.length || rings.length ? requestAnimationFrame(loop) : 0;
  }

  // trail: one shape every ~18px of pointer travel
  let last = null;
  let acc = 0;
  top.addEventListener('pointermove', (e) => {
    const r = top.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    if (last) {
      const dx = x - last.x;
      const dy = y - last.y;
      acc += Math.hypot(dx, dy);
      while (acc > 18) { acc -= 18; spawn(x, y, dx * 0.12, dy * 0.12); }
      run();
    }
    last = { x, y };
  });
  top.addEventListener('pointerleave', () => { last = null; });

  // click: shockwave ring + burst + push the hero shapes
  top.addEventListener('pointerdown', (e) => {
    if (e.target.closest('a, button, input, textarea, select')) return;
    const r = top.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    rings.push({ x, y, r: 4, max: 260, a: 1, color: '#FC7726' });
    rings.push({ x, y, r: 2, max: 160, a: 0.9, color: '#A10000' });
    for (let i = 0; i < 26; i++) spawn(x, y, 0, 0, true);
    hero.impulse(e.clientX, e.clientY, 46);
    run();
  });

  // ---------- eyebrow scramble ----------
  const eyebrow = top.querySelector('p');
  if (eyebrow) {
    const original = eyebrow.textContent;
    eyebrow.setAttribute('aria-label', original);
    const glyphs = '●■▲◆◐';
    let busy = false;
    eyebrow.addEventListener('pointerenter', () => {
      if (busy) return;
      busy = true;
      let frame = 0;
      const total = 22;
      const tick = () => {
        frame++;
        const reveal = (frame / total) * original.length;
        eyebrow.textContent = [...original].map((ch, i) => (ch === ' ' || ch === '·' || i < reveal ? ch : glyphs[(Math.random() * glyphs.length) | 0])).join('');
        if (frame < total) requestAnimationFrame(tick);
        else { eyebrow.textContent = original; busy = false; }
      };
      tick();
    });
  }

  // ---------- "See my work" arrow shoots out and comes back ----------
  const arrow = top.querySelector('a[href="#work"] span[aria-hidden="true"]');
  if (arrow) {
    arrow.parentElement.addEventListener('pointerenter', () => {
      gsap.timeline({ overwrite: 'auto' })
        .to(arrow, { x: 22, autoAlpha: 0, duration: 0.18, ease: 'power2.in' })
        .set(arrow, { x: -14 })
        .to(arrow, { x: 0, autoAlpha: 1, duration: 0.5, ease: 'back.out(3)' });
    });
  }
}

// Called once the headline's letters are split: each letter jumps when touched.
export function initHeadline({ gsap, h1, chars }) {
  h1.querySelectorAll('.x-word-mask').forEach((m) => { m.style.overflow = 'visible'; });
  chars.forEach((ch) => {
    ch.style.display = 'inline-block';
    ch.addEventListener('pointerenter', () => {
      if (gsap.isTweening(ch)) return;
      gsap.timeline()
        .to(ch, { y: -26 - Math.random() * 14, rotation: (Math.random() - 0.5) * 30, scaleY: 1.12, duration: 0.2, ease: 'power2.out' })
        .to(ch, { y: 0, rotation: 0, scaleY: 1, duration: 1, ease: 'elastic.out(1, 0.3)' });
    });
  });
  // the geometric o's: the circle bounces like a ball, the square flips
  const ball = h1.querySelector('span[style*="border-radius: 50%"]');
  const block = h1.querySelector('span[style*="background: #111111"]');
  if (ball) {
    ball.style.cursor = 'pointer';
    ball.addEventListener('pointerdown', () => {
      gsap.timeline()
        .to(ball, { y: -90, scaleX: 0.9, scaleY: 1.1, duration: 0.32, ease: 'power2.out' })
        .to(ball, { y: 0, duration: 0.5, ease: 'bounce.out' })
        .to(ball, { scaleX: 1.25, scaleY: 0.75, duration: 0.08, transformOrigin: '50% 100%' }, '-=0.42')
        .to(ball, { scaleX: 1, scaleY: 1, duration: 0.5, ease: 'elastic.out(1, 0.4)' }, '-=0.3');
    });
  }
  if (block) {
    block.style.cursor = 'pointer';
    block.addEventListener('pointerenter', () => {
      gsap.to(block, { rotation: '+=90', duration: 0.9, ease: 'elastic.out(1, 0.35)', overwrite: 'auto' });
    });
  }
}
