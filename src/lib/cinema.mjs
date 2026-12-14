import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { animate, stagger } from 'motion';

gsap.registerPlugin(ScrollTrigger);

function startCinema(root) {
  const settings = gsap.matchMedia();
  settings.add('(prefers-reduced-motion: no-preference)', () => {
    const lenis = new Lenis({ anchors: true });
    window.__otlLenis = lenis; // lets in-page buttons glide-scroll through the same engine
    const updateScroll = () => ScrollTrigger.update();
    const tickScroll = time => lenis.raf(time * 1000);
    lenis.on('scroll', updateScroll);
    gsap.ticker.add(tickScroll);
    
    const opening = root.querySelector('.hero');
    const stage = opening.querySelector('[data-stage]');
    const layers = [...stage.querySelectorAll('.reel-layer')];
    const titles = opening.querySelectorAll('.hero-kicker, h1 > span, .hero-line, .hero-action');
    const effects = new AbortController();
    const { signal } = effects;
    const entrance = animate(titles, { opacity: [0, 1], y: [35, 0] }, {
      duration: 0.85, delay: stagger(0.07), ease: [0.16, 1, 0.3, 1]
    });
    let cut;
    let activeLayer = layers[Number(opening.dataset.shot)];
    let outgoingLayer;
    let shotMotion;
    let titleMotion;

    opening.addEventListener('shotchange', event => {
      cut?.cancel();
      shotMotion?.cancel();
      titleMotion?.cancel();
      const next = layers[event.detail];
      outgoingLayer?.classList.remove('is-outgoing');
      const previous = activeLayer;
      outgoingLayer = previous;
      previous.classList.add('is-outgoing');
      previous.style.zIndex = '0';
      next.style.zIndex = '1';
      cut = animate(next, { clipPath: ['inset(0 100% 0 0)', 'inset(0 0% 0 0)'] }, {
        duration: 0.64, ease: [0.72, 0.05, 0.2, 1],
        onComplete: () => previous.classList.remove('is-outgoing')
      });
      shotMotion = animate(next.querySelector('.reel-plate'), { scale: [1.15, 1.03] }, {
        duration: 1.05, ease: [0.16, 1, 0.3, 1]
      });
      if (event.detail > 0) {
        titleMotion = animate(opening.querySelector('.film-titles'), { opacity: [0, 1], y: [22, 0] }, {
          duration: .56, delay: .23, ease: [0.16, 1, 0.3, 1]
        });
      }
      activeLayer = next;
    }, { signal });

    const target = stage.querySelector('.viewfinder b');
    const moveX = gsap.quickTo(target, 'x', { duration: .8, ease: 'power3.out' });
    const moveY = gsap.quickTo(target, 'y', { duration: .8, ease: 'power3.out' });
    opening.addEventListener('pointermove', event => {
      const bounds = opening.getBoundingClientRect();
      moveX(((event.clientX - bounds.left) / bounds.width - .5) * 100);
      moveY(((event.clientY - bounds.top) / bounds.height - .5) * 75);
    }, { signal, passive: true });

    gsap.to(stage, {
      yPercent: 14, ease: 'none',
      scrollTrigger: { trigger: opening, start: 'top top', end: 'bottom top', scrub: true }
    });

    for (const chapter of root.querySelectorAll('.chapter')) {
      const plate = chapter.querySelector('[data-plate]');
      if (!plate) continue;
      gsap.fromTo(plate, { yPercent: -9, scale: 1.14 }, {
        yPercent: 9, scale: 1.02, ease: 'none',
        scrollTrigger: { trigger: chapter, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    }

    for (const target of root.querySelectorAll('.reveal')) {
      gsap.from(target, {
        y: 53, opacity: 0.25, duration: 0.86, ease: 'power3.out',
        scrollTrigger: { trigger: target, start: 'top 95%', once: true }
      });
    }

    let actionMotion;
    let count;
    let activeMetric;
    let metricValue;
    function respond(target, distance) {
      actionMotion?.cancel();
      actionMotion = animate(target, { opacity: [.52, 1], y: [distance, 0] }, { duration: .36 });
    }
    function restoreMetric() {
      count?.kill();
      if (activeMetric) activeMetric.textContent = metricValue;
      activeMetric = undefined;
    }
    root.addEventListener('instrumentchange', event => {
      restoreMetric();
      const instrument = event.target;
      respond(instrument.querySelector('.instrument-readout'), 5);
      const selected = instrument.querySelector('button[aria-pressed="true"]').dataset.metric;
      const display = instrument.querySelector('strong[data-metric]');
      display.textContent = selected;
      const match = /^([+−])(\d+)%$/.exec(selected);
      if (!match) return;
      activeMetric = display;
      metricValue = selected;
      const tally = { value: 0 };
      count = gsap.to(tally, {
        value: Number(match[2]), duration: .48, ease: 'power2.out',
        onUpdate: () => { if (activeMetric) activeMetric.textContent = match[1] + Math.round(tally.value) + '%'; },
        onComplete: restoreMetric
      });
    }, { signal });
    root.addEventListener('filechange', event => respond(event.target.querySelector('.file-copy'), 9), { signal });

    return () => {
      gsap.ticker.remove(tickScroll);
      if (window.__otlLenis === lenis) window.__otlLenis = undefined;
      lenis.destroy();
      effects.abort();
      entrance.cancel();
      cut?.cancel();
      shotMotion?.cancel();
      titleMotion?.cancel();
      actionMotion?.cancel();
      restoreMetric();
      for (const layer of layers) {
        layer.style.removeProperty('z-index');
        layer.classList.remove('is-outgoing');
      }
    };
  }, root);
  return () => settings.revert();
}

export function connectCinema(root) {
  const experience = root.querySelector('.experience');
  let stop;
  function syncMode() {
    if (experience.hasAttribute('data-recruiter-mode')) {
      stop?.();
      stop = undefined;
    } else if (!stop) {
      stop = startCinema(root);
    }
  }
  syncMode();
  experience.addEventListener('presentationchange', syncMode);
  return () => {
    experience.removeEventListener('presentationchange', syncMode);
    stop?.();
  };
}
