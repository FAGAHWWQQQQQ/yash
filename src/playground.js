// Footer physics playground built on Matter.js (https://github.com/liabru/matter-js)
// Shapes fall, collide, stack, and can be dragged and thrown.
//
// Auto mode (on by default, paused while you play):
//   - new shapes rain in every couple of seconds
//   - a wave runs left to right and makes the pile hop
//   - a slow breeze drifts the pile from side to side
//   - when the pile is full, the oldest shape gets launched out of the top
// Interactive: drag + throw, click empty space to add, shapes shy away from the pointer,
// "Drop shapes", "Clear", and an "Auto" toggle.
//
// Theme a page by setting data-colors="#hex,#hex,…" on the .playground element
// (fills cycle through circle, square, triangle, half-circle, bar).
import Matter from 'matter-js';
import './playground.css';

const { Engine, Render, Runner, Bodies, Body, Composite, Mouse, MouseConstraint, Events } = Matter;

const DEFAULT_COLORS = ['#FC7726', '#A10000', '#737373', '#F4F1EC', '#FC7726'];
const MAX_BODIES = 70;
const AUTO_CAP = 32;

export function initPlayground(el, { reduce = false, auto = true } = {}) {
  if (!el) return null;
  const canvas = el.querySelector('canvas');
  const colors = el.dataset.colors ? el.dataset.colors.split(',').map((c) => c.trim()) : DEFAULT_COLORS;
  const fill = (k) => colors[k % colors.length];
  const engine = Engine.create();
  engine.gravity.y = 1;

  let W = el.clientWidth;
  let H = el.clientHeight;

  const render = Render.create({
    canvas,
    engine,
    options: {
      width: W,
      height: H,
      wireframes: false,
      background: 'transparent',
      pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
    },
  });

  // ---- walls (invisible floor + sides; the top stays open) ----
  let walls = [];
  const wallOpts = { isStatic: true, render: { visible: false } };
  function buildWalls() {
    Composite.remove(engine.world, walls);
    walls = [
      Bodies.rectangle(W / 2, H + 50, W * 3, 100, wallOpts),
      Bodies.rectangle(-50, H / 2, 100, H * 6, wallOpts),
      Bodies.rectangle(W + 50, H / 2, 100, H * 6, wallOpts),
    ];
    Composite.add(engine.world, walls);
  }
  buildWalls();

  // ---- shape factory: circle, square, triangle, half-circle, bar ----
  const shapes = [];
  const launched = new Set();
  function halfCircle(x, y, r, opts) {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const a = Math.PI + (i / 16) * Math.PI;
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    return Bodies.fromVertices(x, y, [pts], opts);
  }
  function makeShape(x, y, kind = Math.floor(Math.random() * 5)) {
    const s = 22 + Math.random() * 30;
    const base = { restitution: 0.42, friction: 0.25, frictionAir: 0.012, density: 0.002, render: { fillStyle: fill(kind) } };
    let b;
    if (kind === 0) b = Bodies.circle(x, y, s, base);
    else if (kind === 1) b = Bodies.rectangle(x, y, s * 1.8, s * 1.8, base);
    else if (kind === 2) b = Bodies.polygon(x, y, 3, s * 1.3, base);
    else if (kind === 3) b = halfCircle(x, y, s * 1.2, base);
    else b = Bodies.rectangle(x, y, s * 3.2, s * 0.5, base);
    Body.setAngle(b, Math.random() * Math.PI * 2);
    Body.setAngularVelocity(b, (Math.random() - 0.5) * 0.2);
    return b;
  }
  function add(b) {
    shapes.push(b);
    Composite.add(engine.world, b);
    while (shapes.length > MAX_BODIES) Composite.remove(engine.world, shapes.shift());
  }
  function drop(n = 8) {
    for (let i = 0; i < n; i++) {
      const x = 40 + Math.random() * (W - 80);
      if (reduce) add(makeShape(x, H - 60 - Math.random() * 80));
      else setTimeout(() => add(makeShape(x, -60 - Math.random() * 120)), i * 90);
    }
  }
  function clear() {
    shapes.splice(0).forEach((b) => Composite.remove(engine.world, b));
  }
  // fling a shape out of the open top; it's removed once it's gone
  function launch(b) {
    const i = shapes.indexOf(b);
    if (i > -1) shapes.splice(i, 1);
    launched.add(b);
    Body.setVelocity(b, { x: (Math.random() - 0.5) * 6, y: -(22 + Math.random() * 6) });
    Body.setAngularVelocity(b, (Math.random() - 0.5) * 0.6);
  }

  // ---- drag + throw ----
  const mouse = Mouse.create(canvas);
  mouse.pixelRatio = render.options.pixelRatio;
  // let the page keep scrolling with the wheel over the canvas
  canvas.removeEventListener('wheel', mouse.mousewheel);
  canvas.removeEventListener('mousewheel', mouse.mousewheel);
  canvas.removeEventListener('DOMMouseScroll', mouse.mousewheel);
  const mc = MouseConstraint.create(engine, {
    mouse,
    constraint: { stiffness: 0.18, damping: 0.08, render: { visible: false } },
  });
  Composite.add(engine.world, mc);
  render.mouse = mouse;

  // click on empty space adds a shape where you clicked
  let dragged = false;
  let lastPlay = 0;
  const played = () => { lastPlay = performance.now(); };
  Events.on(mc, 'startdrag', () => { dragged = true; played(); });
  Events.on(mc, 'mouseup', (e) => {
    if (!dragged) add(makeShape(e.mouse.position.x, Math.min(e.mouse.position.y, H - 40)));
    dragged = false;
    played();
  });

  // pointer "force field": shapes shy away from the cursor
  let hovering = false;
  canvas.addEventListener('pointerenter', () => { hovering = true; });
  canvas.addEventListener('pointerleave', () => { hovering = false; });
  canvas.addEventListener('pointerdown', played);

  el.querySelector('[data-drop]')?.addEventListener('click', () => { drop(10); played(); });
  el.querySelector('[data-clear]')?.addEventListener('click', () => { clear(); played(); });

  // ---- auto mode ----
  const autoBtn = el.querySelector('[data-auto]');
  let autoOn = auto && !reduce;
  const syncBtn = () => { if (autoBtn) { autoBtn.setAttribute('aria-pressed', String(autoOn)); autoBtn.lastChild.textContent = autoOn ? 'Auto: on' : 'Auto: off'; } };
  if (autoBtn && reduce) autoBtn.hidden = true;
  syncBtn();
  autoBtn?.addEventListener('click', () => { autoOn = !autoOn; syncBtn(); });

  let t0 = performance.now();
  let tick = 0;
  function wave() {
    const fromLeft = Math.random() < 0.5;
    shapes.forEach((b) => {
      const d = (fromLeft ? b.position.x : W - b.position.x) / W;
      setTimeout(() => {
        if (!shapes.includes(b) || b === mc.body) return;
        if (b.position.y > H * 0.45) {
          Body.setVelocity(b, { x: b.velocity.x + (fromLeft ? 1.5 : -1.5), y: -(5 + Math.random() * 4) });
          Body.setAngularVelocity(b, (Math.random() - 0.5) * 0.3);
        }
      }, d * 700);
    });
  }
  function autoStep() {
    if (!autoOn || !running || document.hidden) return;
    if (mc.body || performance.now() - lastPlay < 2500) return; // you're playing: hold still
    tick++;
    if (shapes.length < AUTO_CAP) add(makeShape(40 + Math.random() * (W - 80), -70));
    else launch(shapes[0]);
    if (tick % 4 === 0) wave();
  }
  setInterval(autoStep, 1400);

  Events.on(engine, 'beforeUpdate', () => {
    const now = performance.now();
    // breeze: gravity leans slowly left and right
    engine.gravity.x = autoOn && !reduce ? Math.sin((now - t0) / 3800) * 0.12 : 0;
    // pointer push
    if (hovering && !mc.body) {
      const p = mouse.position;
      for (const b of shapes) {
        const dx = b.position.x - p.x;
        const dy = b.position.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < 110 && d > 1) {
          const f = (1 - d / 110) * 0.0016 * b.mass;
          Body.applyForce(b, b.position, { x: (dx / d) * f, y: (dy / d) * f - 0.0004 * b.mass });
        }
      }
    }
  });
  Events.on(engine, 'afterUpdate', () => {
    launched.forEach((b) => {
      if (b.position.y < -250 || b.position.x < -300 || b.position.x > W + 300) {
        Composite.remove(engine.world, b);
        launched.delete(b);
      }
    });
  });

  // ---- only simulate while visible ----
  const runner = Runner.create();
  let running = false;
  let seeded = false;
  function start() {
    if (running) return;
    running = true;
    Render.run(render);
    Runner.run(runner, engine);
    if (!seeded) { seeded = true; drop(16); }
  }
  function stop() {
    if (!running) return;
    running = false;
    Render.stop(render);
    Runner.stop(runner);
  }
  new IntersectionObserver((entries) => {
    entries.forEach((en) => (en.isIntersecting ? start() : stop()));
  }, { threshold: 0.15 }).observe(el);

  // ---- keep the canvas sized to its box ----
  new ResizeObserver(() => {
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (w === W && h === H) return;
    W = w; H = h;
    Render.setSize(render, W, H);
    buildWalls();
  }).observe(el);

  return { drop, clear, engine };
}
