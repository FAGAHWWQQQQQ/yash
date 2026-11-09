// Footer game: "Shape Stack" — a falling-block puzzle built from Bauhaus shapes.
// Every block is drawn as a circle, square, triangle or half-circle in the page palette.
//
// Auto: when nobody is playing, a built-in bot plays a demo game.
// Play: press Play (or click the board) — ← → move, ↑ / X rotate, ↓ soft drop,
//       Space hard drop, P pause. Touch: on-screen pad + swipe / tap.
// Cleared rows burst into falling shapes. Best score is remembered per browser.
//
// Theme a page with data-colors="#hex,…" on the .playground element and the
// --pg-* custom properties (see playground.css).
import './playground.css';

const DEFAULT_COLORS = ['#FC7726', '#A10000', '#737373', '#F4F1EC', '#FC7726'];
const PIECES = [
  [[1, 1, 1, 1]],
  [[1, 0, 0], [1, 1, 1]],
  [[0, 0, 1], [1, 1, 1]],
  [[1, 1], [1, 1]],
  [[0, 1, 1], [1, 1, 0]],
  [[0, 1, 0], [1, 1, 1]],
  [[1, 1, 0], [0, 1, 1]],
];
const BEST_KEY = 'xalor-shape-stack-best';

const rotate = (m) => m[0].map((_, c) => m.map((row) => row[c]).reverse());

export function initPlayground(el, { reduce = false } = {}) {
  if (!el) return null;
  const canvas = el.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const css = getComputedStyle(el);
  const colors = el.dataset.colors ? el.dataset.colors.split(',').map((c) => c.trim()) : DEFAULT_COLORS;
  const fg = css.getPropertyValue('--pg-chip-fg').trim() || '#F4F1EC';
  const line = css.getPropertyValue('--pg-border').trim() || '#3a3a3a';
  const accent = css.getPropertyValue('--pg-focus').trim() || '#FC7726';
  const font = getComputedStyle(el).fontFamily || 'system-ui, sans-serif';

  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Shape Stack: a falling-block game. Press Play, then use arrow keys to move, up to rotate, space to drop.');
  canvas.removeAttribute('role');

  // ---------- UI (built here so every page gets the same controls) ----------
  const ui = el.querySelector('.playground__ui');
  const glass = !!ui?.querySelector('.x-glass');
  const chip = (tag, cls, text, attrs = {}) => {
    const n = document.createElement(tag);
    n.className = cls + (glass ? ' x-glass' : '');
    if (glass) n.innerHTML = '<span aria-hidden="true" class="x-sheen"></span>';
    n.append(text);
    Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
    return n;
  };
  if (ui) {
    ui.innerHTML = '';
    var hint = chip('span', 'playground__hint', 'Shape Stack · drag & drop · ← → ↑ space');
    var playBtn = chip('button', 'playground__btn', 'Play', { type: 'button' });
    var pauseBtn = chip('button', 'playground__btn', 'Pause', { type: 'button' });
    var autoBtn = chip('button', 'playground__btn', 'Auto: on', { type: 'button', 'aria-pressed': 'true' });
    ui.append(hint, playBtn, pauseBtn, autoBtn);
  }
  const pad = document.createElement('div');
  pad.className = 'playground__pad';
  pad.innerHTML = [
    ['left', '◀', 'Move left'], ['rot', '⟳', 'Rotate'], ['right', '▶', 'Move right'],
    ['down', '▼', 'Soft drop'], ['drop', '⤓', 'Hard drop'],
  ].map(([a, t, l]) => `<button type="button" data-a="${a}" aria-label="${l}">${t}</button>`).join('');
  el.appendChild(pad);
  const live = document.createElement('p');
  live.className = 'playground__live';
  live.setAttribute('aria-live', 'polite');
  el.appendChild(live);

  // ---------- state ----------
  let W = 0, H = 0, dpr = 1, cell = 30, bx = 0, by = 0, compact = false, cols = 30, rows = 10;
  let board, piece, next, score, lines, level, over, paused;
  let mode = 'demo'; // 'demo' | 'player'
  let autoOn = !reduce;
  let best = 0;
  try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch {}
  const parts = [];
  let flash = []; // rows flashing before clear
  let dropAcc = 0;
  let botPlan = null;
  let botAcc = 0;
  let overAt = 0;
  let running = false;
  let raf = 0;
  let last = 0;
  let bag = [];

  const nextKind = () => {
    if (!bag.length) bag = [0, 1, 2, 3, 4, 5, 6].sort(() => Math.random() - 0.5);
    return bag.pop();
  };
  const makePiece = (k) => ({ k, m: PIECES[k].map((r) => r.slice()), x: 0, y: 0 });

  function reset(newMode) {
    mode = newMode;
    board = Array.from({ length: rows }, () => Array(cols).fill(null));
    score = 0; lines = 0; level = 1; over = false; paused = false;
    bag = [];
    next = makePiece(nextKind());
    spawn();
    botPlan = null;
    syncUi();
  }
  function spawn() {
    piece = next;
    piece.x = Math.floor((cols - piece.m[0].length) / 2);
    piece.y = -1;
    next = makePiece(nextKind());
    botPlan = null;
    if (collides(piece.m, piece.x, piece.y + 1) && collides(piece.m, piece.x, piece.y)) gameOver();
  }
  function collides(m, x, y, b = board) {
    for (let r = 0; r < m.length; r++) {
      for (let c = 0; c < m[r].length; c++) {
        if (!m[r][c]) continue;
        const X = x + c, Y = y + r;
        if (X < 0 || X >= cols || Y >= rows) return true;
        if (Y >= 0 && b[Y][X]) return true;
      }
    }
    return false;
  }
  function move(dx) {
    if (!collides(piece.m, piece.x + dx, piece.y)) { piece.x += dx; return true; }
    return false;
  }
  function turn() {
    const m = rotate(piece.m);
    for (const k of [0, -1, 1, -2, 2]) {
      if (!collides(m, piece.x + k, piece.y)) { piece.m = m; piece.x += k; return true; }
    }
    return false;
  }
  function softDrop() {
    if (!collides(piece.m, piece.x, piece.y + 1)) { piece.y++; if (mode === 'player') score += 1; return true; }
    lock();
    return false;
  }
  function hardDrop() {
    let d = 0;
    while (!collides(piece.m, piece.x, piece.y + 1)) { piece.y++; d++; }
    if (mode === 'player') score += d * 2;
    lock();
  }
  function lock() {
    let top = false;
    piece.m.forEach((row, r) => row.forEach((v, c) => {
      if (!v) return;
      const Y = piece.y + r;
      if (Y < 0) { top = true; return; }
      board[Y][piece.x + c] = { k: piece.k, g: (piece.k + r + c) % 4 };
    }));
    if (top) { gameOver(); return; }
    const full = [];
    board.forEach((row, r) => { if (row.every(Boolean)) full.push(r); });
    if (full.length) {
      flash = full.map((r) => ({ r, t: 0 }));
      full.forEach((r) => board[r].forEach((b, c) => burst(c, r, b)));
      const pts = [0, 100, 300, 500, 800][full.length] * level;
      if (mode === 'player') score += pts;
      lines += full.length;
      level = 1 + Math.floor(lines / 10);
      full.forEach((r) => { board.splice(r, 1); board.unshift(Array(cols).fill(null)); });
      if (mode === 'player' && full.length >= 2) say(`${full.length} rows cleared`);
    }
    spawn();
    syncUi();
  }
  function gameOver() {
    over = true;
    overAt = performance.now();
    if (mode === 'player') {
      if (score > best) { best = score; try { localStorage.setItem(BEST_KEY, String(best)); } catch {} }
      say(`Game over. Score ${score}.`);
    }
    syncUi();
  }
  function say(t) { live.textContent = t; }

  // ---------- bot (demo player) ----------
  function evaluate(b) {
    const heights = Array(cols).fill(0);
    let holes = 0;
    for (let c = 0; c < cols; c++) {
      let seen = false;
      for (let r = 0; r < rows; r++) {
        if (b[r][c]) { if (!seen) heights[c] = rows - r; seen = true; }
        else if (seen) holes++;
      }
    }
    let bump = 0;
    for (let c = 0; c < cols - 1; c++) bump += Math.abs(heights[c] - heights[c + 1]);
    const agg = heights.reduce((a, h) => a + h, 0);
    return { agg, holes, bump };
  }
  function plan() {
    let bestPlan = null;
    let m = piece.m;
    for (let rot = 0; rot < 4; rot++) {
      for (let x = -2; x < cols; x++) {
        if (collides(m, x, 0) && collides(m, x, -1)) continue;
        let y = -1;
        if (collides(m, x, y)) continue;
        while (!collides(m, x, y + 1)) y++;
        const b = board.map((row) => row.slice());
        let ok = true;
        m.forEach((row, r) => row.forEach((v, c) => { if (v) { if (y + r < 0) ok = false; else b[y + r][x + c] = 1; } }));
        if (!ok) continue;
        let cleared = 0;
        for (let r = rows - 1; r >= 0; r--) if (b[r].every(Boolean)) { b.splice(r, 1); b.unshift(Array(cols).fill(null)); cleared++; r++; }
        const e = evaluate(b);
        const s = -0.51 * e.agg + 0.76 * cleared - 0.36 * e.holes - 0.18 * e.bump + Math.random() * 0.6;
        if (!bestPlan || s > bestPlan.s) bestPlan = { s, rot, x };
      }
      m = rotate(m);
    }
    return bestPlan || { rot: 0, x: piece.x };
  }
  function botStep() {
    if (!botPlan) botPlan = { ...plan(), turns: 0 };
    if (botPlan.turns < botPlan.rot) { turn(); botPlan.turns++; return; }
    if (piece.x < botPlan.x) { if (!move(1)) botPlan.x = piece.x; return; }
    if (piece.x > botPlan.x) { if (!move(-1)) botPlan.x = piece.x; return; }
    hardDrop();
  }

  // ---------- particles ----------
  function burst(c, r, b) {
    const x = bx + (c + 0.5) * cell, y = by + (r + 0.5) * cell;
    for (let i = 0; i < 2; i++) {
      parts.push({ x, y, vx: (Math.random() - 0.5) * 7, vy: -Math.random() * 7 - 2, r: 0, vr: (Math.random() - 0.5) * 0.4, k: b.k, g: (b.g + i) % 4, s: cell * (0.5 + Math.random() * 0.3), life: 1 });
    }
  }

  // ---------- drawing ----------
  function glyph(x, y, s, g, color, rot = 0) {
    ctx.save();
    ctx.translate(x + s / 2, y + s / 2);
    ctx.rotate(rot);
    ctx.fillStyle = color;
    const h = s / 2 - 1;
    ctx.beginPath();
    if (g === 0) ctx.arc(0, 0, h, 0, Math.PI * 2);
    else if (g === 1) ctx.rect(-h, -h, h * 2, h * 2);
    else if (g === 2) { ctx.moveTo(-h, h); ctx.lineTo(h, h); ctx.lineTo(0, -h); ctx.closePath(); }
    else { ctx.arc(0, h * 0.35, h, Math.PI, 0); ctx.closePath(); }
    ctx.fill();
    ctx.restore();
  }
  const colorOf = (k) => colors[k % colors.length];

  function layout() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = el.clientWidth; H = el.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    compact = W < 700;
    cell = compact ? 26 : 34;
    const c = Math.max(8, Math.floor(W / cell));
    const r = Math.max(6, Math.floor((H - 6) / cell));
    bx = Math.round((W - c * cell) / 2);
    by = H - 2 - r * cell;
    if (c !== cols || r !== rows) { cols = c; rows = r; if (board) reset(mode === 'player' && !over ? 'player' : 'demo'); }
  }

  function text(t, x, y, size, color = fg, align = 'left', weight = 500) {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.textAlign = align;
    ctx.fillText(t, x, y);
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const bw = cols * cell, bh = rows * cell;
    void bh;
    // floor line (same as the old footer edge)
    ctx.strokeStyle = line;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, H - 1); ctx.lineTo(W, H - 1); ctx.stroke();

    // settled blocks
    board.forEach((row, r) => row.forEach((b, c) => { if (b) glyph(bx + c * cell, by + r * cell, cell, b.g, colorOf(b.k)); }));
    // ghost + piece
    if (!over) {
      let gy = piece.y;
      while (!collides(piece.m, piece.x, gy + 1)) gy++;
      ctx.globalAlpha = 0.22;
      piece.m.forEach((row, r) => row.forEach((v, c) => { if (v && gy + r >= 0) glyph(bx + (piece.x + c) * cell, by + (gy + r) * cell, cell, (piece.k + r + c) % 4, colorOf(piece.k)); }));
      ctx.globalAlpha = 1;
      piece.m.forEach((row, r) => row.forEach((v, c) => { if (v && piece.y + r >= 0) glyph(bx + (piece.x + c) * cell, by + (piece.y + r) * cell, cell, (piece.k + r + c) % 4, colorOf(piece.k)); }));
    }
    // row flash
    flash.forEach((f) => { ctx.globalAlpha = Math.max(0, 0.6 - f.t * 2); ctx.fillStyle = accent; ctx.fillRect(bx, by + f.r * cell, bw, cell); });
    ctx.globalAlpha = 1;
    // particles
    parts.forEach((p) => { ctx.globalAlpha = Math.max(0, p.life); glyph(p.x - p.s / 2, p.y - p.s / 2, p.s, p.g, colorOf(p.k), p.r); });
    ctx.globalAlpha = 1;

    // small stats, top-left (buttons sit top-right as before)
    const stats = [['Score', score], ['Lines', lines], ['Best', Math.max(best, mode === 'player' ? score : 0)]];
    stats.forEach(([l, v], i) => {
      const x = 24 + i * (compact ? 70 : 92);
      text(l.toUpperCase(), x, 30, 10, fg, 'left', 400);
      text(String(v), x, 54, compact ? 18 : 22);
    });
    if (!compact && mode === 'player' && !over) {
      const nx = 24 + 3 * 92;
      text('NEXT', nx, 30, 10, fg, 'left', 400);
      const s2 = 14;
      next.m.forEach((row, r) => row.forEach((v, c) => { if (v) glyph(nx + c * s2, 38 + r * s2, s2, (next.k + r + c) % 4, colorOf(next.k)); }));
    }

    if (mode === 'demo' && !over) {
      ctx.globalAlpha = 0.55 + Math.sin(performance.now() / 500) * 0.2;
      text('▶  CLICK TO PLAY · DRAG & DROP THE SHAPES', W / 2, compact ? 92 : 104, compact ? 12 : 14, accent, 'center', 500);
      ctx.globalAlpha = 1;
    }
    // overlays
    if (over || paused) {
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.fillRect(0, 0, W, H);
      if (over) {
        text('GAME OVER', bx + bw / 2, by + bh / 2 - 10, Math.max(16, cell * 0.9), '#fff', 'center');
        if (mode === 'player') text(`Score ${score} · press Play`, bx + bw / 2, by + bh / 2 + 20, 13, '#fff', 'center', 400);
      } else text('PAUSED', bx + bw / 2, by + bh / 2, Math.max(16, cell * 0.9), '#fff', 'center');
    }
  }

  // ---------- loop ----------
  const speed = () => Math.max(70, 700 - (level - 1) * 60);
  function frame(now) {
    const dt = Math.min(64, now - (last || now));
    last = now;
    if (!paused) {
      if (!over) {
        if (mode === 'demo') {
          if (autoOn) {
            botAcc += dt;
            if (botAcc > 90) { botAcc = 0; botStep(); }
          }
        } else {
          dropAcc += dt;
          if (dropAcc > speed()) { dropAcc = 0; softDropTick(); }
        }
      } else if (mode === 'demo' && now - overAt > 1500) reset('demo');
      else if (mode === 'player' && now - overAt > 6000 && autoOn) reset('demo');
    }
    flash.forEach((f) => { f.t += dt / 1000; });
    flash = flash.filter((f) => f.t < 0.3);
    for (const p of parts) { p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life -= 0.012; }
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0 || parts[i].y > H + 40) parts.splice(i, 1);
    draw();
    raf = running ? requestAnimationFrame(frame) : 0;
  }
  function softDropTick() {
    if (!collides(piece.m, piece.x, piece.y + 1)) piece.y++;
    else lock();
  }

  // ---------- input ----------
  const isPlayer = () => mode === 'player' && !over && !paused;
  function act(a) {
    if (mode !== 'player' || over) { if (a === 'drop' || a === 'rot') startGame(); return; }
    if (a === 'pause') { paused = !paused; syncUi(); return; }
    if (paused) return;
    if (a === 'left') move(-1);
    else if (a === 'right') move(1);
    else if (a === 'rot') turn();
    else if (a === 'down') { softDrop(); dropAcc = 0; }
    else if (a === 'drop') hardDrop();
    syncUi();
  }
  function startGame() {
    reset('player');
    canvas.focus({ preventScroll: true });
    say('Game started. Arrow keys to move, up to rotate, space to drop.');
    if (!running) start();
  }
  const KEYS = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'rot', w: 'rot', x: 'rot', ArrowDown: 'down', s: 'down', ' ': 'drop', p: 'pause', Escape: 'pause' };
  canvas.addEventListener('keydown', (e) => {
    const a = KEYS[e.key] || KEYS[e.key.toLowerCase?.()];
    if (!a) return;
    e.preventDefault();
    if (mode !== 'player' && (a === 'drop' || e.key === 'Enter')) { startGame(); return; }
    act(a);
  });
  // drag & drop: grab the falling piece, slide it, let go to drop it; a quick tap rotates
  let drag = null;
  const colAt = (clientX) => {
    const r = canvas.getBoundingClientRect();
    return Math.floor((clientX - r.left - bx) / cell - piece.m[0].length / 2 + 0.5);
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'player' || over) startGame();
    else canvas.focus({ preventScroll: true });
    if (paused) return;
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t: performance.now(), moved: false };
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id || !isPlayer()) return;
    if (Math.abs(e.clientX - drag.x0) > 6 || Math.abs(e.clientY - drag.y0) > 6) drag.moved = true;
    if (!drag.moved) return;
    const target = colAt(e.clientX);
    let guard = cols;
    while (piece.x !== target && guard-- > 0) { if (!move(piece.x < target ? 1 : -1)) break; }
    // pulling down past the piece speeds it up
    const r = canvas.getBoundingClientRect();
    if (e.clientY - r.top > by + (piece.y + piece.m.length) * cell + cell * 1.5) { softDrop(); }
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    canvas.style.cursor = '';
    if (!isPlayer()) return;
    if (d.moved) hardDrop();
    else if (performance.now() - d.t < 300) turn();
    syncUi();
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', (e) => { if (drag && e.pointerId === drag.id) { drag = null; canvas.style.cursor = ''; } });

  pad.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) act(b.dataset.a); });

  playBtn?.addEventListener('click', startGame);
  pauseBtn?.addEventListener('click', () => { if (mode === 'player' && !over) { paused = !paused; syncUi(); } });
  autoBtn?.addEventListener('click', () => { autoOn = !autoOn; if (autoOn && (mode !== 'player' || over)) reset('demo'); syncUi(); });

  function syncUi() {
    const setText = (b, t) => { if (b) b.lastChild.textContent = t; };
    setText(playBtn, mode === 'player' && !over ? 'Restart' : 'Play');
    setText(pauseBtn, paused ? 'Resume' : 'Pause');
    if (pauseBtn) pauseBtn.hidden = !(mode === 'player' && !over);
    setText(autoBtn, autoOn ? 'Auto: on' : 'Auto: off');
    autoBtn?.setAttribute('aria-pressed', String(autoOn));
    el.classList.toggle('is-playing', mode === 'player' && !over);
  }

  // ---------- lifecycle ----------
  function start() { if (running) return; running = true; last = 0; raf = requestAnimationFrame(frame); }
  function stop() {
    if (!running) return;
    running = false;
    cancelAnimationFrame(raf);
    if (mode === 'player' && !over) { paused = true; syncUi(); draw(); }
  }
  layout();
  reset('demo');
  draw();
  new IntersectionObserver((en) => en.forEach((x) => (x.isIntersecting ? start() : stop())), { threshold: 0.15 }).observe(el);
  new ResizeObserver(() => { layout(); draw(); }).observe(el);
  let inView = false;
  new IntersectionObserver((en) => en.forEach((x) => { inView = x.isIntersecting; })).observe(el);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (inView) start(); });

  return { start: startGame };
}
