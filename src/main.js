// Xalor home page motion.
// Libraries: GSAP + ScrollTrigger + SplitText (https://github.com/greensock/GSAP),
// Lenis smooth scroll (https://github.com/darkroomengineering/lenis),
// Matter.js physics (https://github.com/liabru/matter-js).
import 'lenis/dist/lenis.css';
import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { reduce, mountMotionToggle, mountAnnouncement, config as C } from './motion.js';
import { initPlayground } from './playground.js';
import { initGlassSupport, initHero, initMagnetic } from './hero.js';
import { initHeader } from './header.js';
import { initHeroFx, initHeadline } from './fx.js';

gsap.registerPlugin(ScrollTrigger, SplitText);

mountAnnouncement();
mountMotionToggle();
document.documentElement.classList.add('js');

initGlassSupport();
const hero = initHero({ reduce });
const pg = document.getElementById('playground');
if (C.footerGame !== false) initPlayground(pg, { reduce });
else if (pg) pg.style.display = 'none';

if (!reduce) {
  if (C.cursorEffects !== false) {
    initMagnetic(gsap);
    initHeroFx({ gsap, hero, reduce });
  }

  // ---------- Lenis smooth scroll, driven by GSAP's ticker ----------
  const lenis = new Lenis(C.smoothScroll === false ? { anchors: { offset: -96 }, lerp: 1, smoothWheel: false } : { anchors: { offset: -96 }, lerp: 0.1 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);

  // ---------- Header physics (stripe, logo shapes, glass bar, menu links) ----------
  if (C.headerAnimations !== false) initHeader({ gsap, lenis, reduce });

  // ---------- Hero entrance ----------
  const top = document.getElementById('top');
  const h1 = top.querySelector('h1');
  const intro = [...top.querySelectorAll('.x-rise')].filter((el) => el !== h1 && el.id !== 'stage');
  const stageShapes = [...document.querySelectorAll('#stage [data-depth] > :first-child')];
  const construct = document.getElementById('construct');
  const hLine = top.querySelector(':scope > [aria-hidden="true"][style*="top: 50%"]');
  const vLine = top.querySelector(':scope > [aria-hidden="true"][style*="left: 58%"]');
  if (C.heroAnimations !== false) document.fonts.ready.then(() => {
    const split = SplitText.create(h1, { type: 'words,chars', mask: 'words', wordsClass: 'x-word' });
    gsap.timeline({ defaults: { ease: 'power4.out' } })
      .from(split.chars, { yPercent: 120, rotate: 10, duration: 1.1, stagger: 0.03 })
      .from(intro, { y: 30, autoAlpha: 0, duration: 0.9, stagger: 0.08 }, 0.25)
      .from(stageShapes, { scale: 0, transformOrigin: '50% 50%', duration: 1.4, ease: 'elastic.out(1, 0.45)', stagger: 0.12 }, 0.15)
      .from('#lens', { autoAlpha: 0, duration: 0.8 }, 0.9)
      .from(construct, { scale: 0.4, autoAlpha: 0, duration: 1.6, ease: 'expo.out' }, 0)
      .from(hLine, { scaleX: 0, transformOrigin: '0% 50%', duration: 1.4, ease: 'expo.inOut' }, 0.1)
      .from(vLine, { scaleY: 0, transformOrigin: '50% 0%', duration: 1.4, ease: 'expo.inOut' }, 0.25)
      .eventCallback('onComplete', () => initHeadline({ gsap, h1, chars: split.chars }));
  });

  // construction circle turns as you scroll
  gsap.to(['#construct', '#top .x-orbit'], {
    rotation: 120, ease: 'none',
    scrollTrigger: { trigger: '#top', start: 'top top', end: 'bottom top', scrub: 1 },
  });

  // ---------- Section reveals ----------
  if (C.scrollReveals !== false) gsap.utils.toArray('.x-reveal').forEach((el) => {
    gsap.from(el, {
      y: 80, autoAlpha: 0, duration: 1.1, ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 88%' },
    });
  });

  // ---------- Selected work: cards rise, icons spin in, skew with scroll speed ----------
  const cards = gsap.utils.toArray('#work a[href$=".html"]');
  gsap.from(cards, {
    y: 120, rotate: (i) => [-4, 0, 4][i % 3], autoAlpha: 0, duration: 1.2, ease: 'power3.out', stagger: 0.12,
    scrollTrigger: { trigger: '#work', start: 'top 75%' },
  });
  gsap.from('#work a[href$=".html"] svg', {
    rotate: -180, scale: 0, duration: 1.2, ease: 'elastic.out(1, 0.5)', stagger: 0.15,
    scrollTrigger: { trigger: '#work', start: 'top 70%' },
  });
  const frames = cards.map((c) => c.firstElementChild);
  const skewTo = frames.map((f) => gsap.quickTo(f, 'skewY', { duration: 0.6, ease: 'power3.out' }));
  lenis.on('scroll', ({ velocity }) => {
    const sk = gsap.utils.clamp(-6, 6, velocity * 0.25);
    skewTo.forEach((fn) => fn(sk));
  });

  // ---------- Pattern band: shapes turn with scroll, flip on hover ----------
  const tiles = gsap.utils.toArray('.x-tile');
  tiles.forEach((tile, i) => {
    const shape = tile.firstElementChild;
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:absolute;inset:0';
    tile.insertBefore(wrap, shape);
    wrap.appendChild(shape);
    gsap.to(wrap, {
      rotation: i % 2 ? 180 : -180, ease: 'none',
      scrollTrigger: { trigger: tile, start: 'top bottom', end: 'bottom top', scrub: 1.2 },
    });
    tile.addEventListener('pointerenter', () => {
      gsap.to(shape, { rotation: '+=90', duration: 1, ease: 'elastic.out(1, 0.4)', overwrite: 'auto' });
    });
  });
  gsap.from(tiles, {
    scale: 0, duration: 0.9, ease: 'back.out(2)', stagger: { each: 0.06, from: 'center' },
    scrollTrigger: { trigger: tiles[0], start: 'top 90%' },
  });

  // ---------- Track record: decor parallax + count-up ----------
  const track = document.querySelector('[aria-label="Track record"]');
  if (track) {
    const decor = track.querySelectorAll(':scope > [aria-hidden="true"]');
    gsap.to(decor, {
      y: (i) => (i ? -60 : 80), rotation: (i) => (i ? 0 : 45), ease: 'none',
      scrollTrigger: { trigger: track, start: 'top bottom', end: 'bottom top', scrub: true },
    });
    track.querySelectorAll('svg').forEach((svg, i) => {
      gsap.from(svg, { scale: 0, rotate: -90, duration: 1, ease: 'elastic.out(1, 0.5)', delay: i * 0.12, scrollTrigger: { trigger: track, start: 'top 80%' } });
    });
  }
  // Put your real number in data-count (e.g. data-count="12") and it will count up.
  document.querySelectorAll('.count').forEach((el) => {
    const end = Number(el.dataset.count);
    if (!end) return;
    const obj = { v: 0 };
    gsap.to(obj, {
      v: end, duration: 1.8, ease: 'power2.out',
      onUpdate: () => { el.textContent = Math.round(obj.v) + (el.dataset.suffix || ''); },
      scrollTrigger: { trigger: el, start: 'top 85%' },
    });
  });

  // ---------- Words band: circle breathes, triangle slides ----------
  const words = document.getElementById('words');
  if (words) {
    const [circle, tri] = words.querySelectorAll(':scope > [aria-hidden="true"]');
    gsap.fromTo(circle, { scale: 0.7 }, { scale: 1.25, ease: 'none', scrollTrigger: { trigger: words, start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.from(tri, { xPercent: 100, yPercent: -100, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: words, start: 'top 75%' } });
    gsap.from(words.querySelectorAll('figure'), {
      y: 60, autoAlpha: 0, duration: 1, ease: 'power3.out', stagger: 0.15,
      scrollTrigger: { trigger: words, start: 'top 70%' },
    });
  }

  // ---------- Contact: the circle + envelope pair bounce in ----------
  gsap.from('#contact [aria-hidden="true"][style*="140px"] > *', {
    y: -160, duration: 1.4, ease: 'bounce.out', stagger: 0.18,
    scrollTrigger: { trigger: '#contact', start: 'top 75%' },
  });

  // ---------- Footer shape row (logo-style) ----------
  window.addEventListener('load', () => ScrollTrigger.refresh());
}
