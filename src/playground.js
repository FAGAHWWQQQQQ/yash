// Footer physics playground built on Matter.js (https://github.com/liabru/matter-js)
// Bauhaus shapes fall, collide, stack, and can be dragged and thrown.
import Matter from 'matter-js';

const { Engine, Render, Runner, Bodies, Body, Composite, Mouse, MouseConstraint, Events } = Matter;

const COLORS = {
  orange: '#FC7726',
  red: '#A10000',
  grey: '#737373',
  paper: '#F4F1EC',
};
const MAX_BODIES = 70;

export function initPlayground(el, { reduce = false } = {}) {
  if (!el) return null;
  const canvas = el.querySelector('canvas');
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

  // ---- walls (invisible floor + sides) ----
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
    const base = { restitution: 0.42, friction: 0.25, frictionAir: 0.012, density: 0.002 };
    let b;
    if (kind === 0) b = Bodies.circle(x, y, s, { ...base, render: { fillStyle: COLORS.orange } });
    else if (kind === 1) b = Bodies.rectangle(x, y, s * 1.8, s * 1.8, { ...base, render: { fillStyle: COLORS.red } });
    else if (kind === 2) b = Bodies.polygon(x, y, 3, s * 1.3, { ...base, render: { fillStyle: COLORS.grey } });
    else if (kind === 3) b = halfCircle(x, y, s * 1.2, { ...base, render: { fillStyle: COLORS.paper } });
    else b = Bodies.rectangle(x, y, s * 3.2, s * 0.5, { ...base, render: { fillStyle: COLORS.orange } });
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
      if (reduce) {
        add(makeShape(x, H - 60 - Math.random() * 80));
      } else {
        setTimeout(() => add(makeShape(x, -60 - Math.random() * 120)), i * 90);
      }
    }
  }
  function clear() {
    shapes.splice(0).forEach((b) => Composite.remove(engine.world, b));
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
  Events.on(mc, 'startdrag', () => { dragged = true; });
  Events.on(mc, 'mouseup', (e) => {
    if (!dragged) add(makeShape(e.mouse.position.x, Math.min(e.mouse.position.y, H - 40)));
    dragged = false;
  });

  el.querySelector('[data-drop]')?.addEventListener('click', () => drop(10));
  el.querySelector('[data-clear]')?.addEventListener('click', clear);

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
