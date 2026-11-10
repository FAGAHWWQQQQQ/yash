// Shared motion for the Films / Food / Interiors pages.
// Lenis smooth scroll + GSAP section reveals + the physics playground above the footer. Extend per studio as you design them.
import 'lenis/dist/lenis.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { reduce, mountMotionToggle, mountAnnouncement, config as C } from './motion.js';
import { initPlayground } from './playground.js';

gsap.registerPlugin(ScrollTrigger);

mountAnnouncement();
mountMotionToggle();
const pg = document.getElementById('playground');
if (C.footerGame !== false) initPlayground(pg, { reduce });
else if (pg) pg.style.display = 'none';

if (!reduce) {
  const lenis = new Lenis(C.smoothScroll === false ? { anchors: true, lerp: 1, smoothWheel: false } : { anchors: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);

  gsap.from('header, #top > *', { y: 40, autoAlpha: 0, duration: 1, ease: 'power3.out', stagger: 0.1 });

  if (C.scrollReveals !== false) gsap.utils.toArray('section:not(#top)').forEach((sec) => {
    gsap.from(sec.querySelectorAll(':scope > div > *, :scope > *:not(div)'), {
      y: 60, autoAlpha: 0, duration: 1, ease: 'power3.out', stagger: 0.08,
      scrollTrigger: { trigger: sec, start: 'top 80%' },
    });
  });
}
