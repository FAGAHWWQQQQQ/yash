// Motion preference shared by every page.
// Default follows the OS "reduce motion" setting; the Motion button overrides it
// and remembers the choice (localStorage). The inline <head> script adds .x-still
// before first paint so CSS animations obey the same choice.
const KEY = 'xalor-motion';

function stored() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

export const reduce = (() => {
  const s = stored();
  if (s) return s === 'off';
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
})();

const CSS = `
.x-motion{position:fixed;left:16px;bottom:16px;z-index:90;display:flex;align-items:center;gap:8px;padding:10px 14px;min-height:40px;border:0;border-radius:999px;
  background:rgba(17,17,17,.82);color:#F4F1EC;font:500 11px system-ui,-apple-system,"Segoe UI",sans-serif;font-size:11px;letter-spacing:.16em;text-transform:uppercase;cursor:pointer;
  -webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);box-shadow:0 6px 18px rgba(0,0,0,.18)}
.x-motion i{width:8px;height:8px;border-radius:50%;background:#737373}
.x-motion[aria-pressed="true"] i{background:#FC7726}
.x-motion:focus-visible{outline:2px solid #FC7726;outline-offset:3px}
`;

export function mountMotionToggle() {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'x-motion';
  btn.setAttribute('aria-pressed', String(!reduce));
  btn.innerHTML = `<i aria-hidden="true"></i>Motion: ${reduce ? 'off' : 'on'}`;
  btn.addEventListener('click', () => {
    try { localStorage.setItem(KEY, reduce ? 'on' : 'off'); } catch {}
    location.reload();
  });
  document.body.appendChild(btn);
}
