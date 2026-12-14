import type { GameStore } from '../game-store';
import { markets, type MarketFrame, type MarketTrend } from './runtime';

interface Flight {
  x: number;
  y: number;
  dx: number;
  dy: number;
  elapsed: number;
  previous: number;
}

interface Drag {
  id: number;
  x: number;
  y: number;
}

const clamp = (value: number, lower: number, upper: number) => Math.min(upper, Math.max(lower, value));

export function connectMarket(root: HTMLElement, store: GameStore) {
  const element = root.querySelector<HTMLElement>('[data-market]');
  if (!element) return () => {};
  const market = element;
  const arena = market.querySelector<HTMLElement>('[data-market-arena]')!;
  const bill = market.querySelector<HTMLButtonElement>('[data-market-bill]')!;
  const target = market.querySelector<HTMLElement>('[data-market-screen]')!;
  const flightNode = market.querySelector<HTMLElement>('[data-market-flight]')!;
  const coin = market.querySelector<HTMLButtonElement>('[data-market-coin]')!;
  const coinNode = market.querySelector<HTMLElement>('[data-market-coin-flight]')!;
  const short = market.querySelector<HTMLButtonElement>('[data-market-short]')!;
  const status = market.querySelector<HTMLElement>('[data-market-status]')!;
  const indicator = market.querySelector<HTMLElement>('[data-market-tick]')!;
  const spike = market.querySelector<HTMLElement>('[data-market-spike]')!;
  const instrument = market.querySelector<HTMLElement>('[data-instrument]')!;
  const experience = market.closest<HTMLElement>('.experience')!;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const abort = new AbortController();
  const events = {signal: abort.signal};
  const frame: MarketFrame = {active:false, gate:0, trend:'steady', shorted:false, drop:0, burnAt:-Infinity};
  markets.set(experience, frame);

  let visible = false;
  let shiftHeld = false;
  let shortPressed = false;
  let drag: Drag | null = null;
  let flight: Flight | null = null;
  let frameRequest = 0;
  let coinTimer = 0;
  let coinAnimation: Animation | undefined;
  let spikeTimer = 0;
  let shortTimer = 0;
  let blockClick = false;
  let scrollRequest = 0;
  let previousBand = -1;
  let lastScroll = window.scrollY;
  let audio: AudioContext | undefined;
  let hum: OscillatorNode | undefined;
  let volume: GainNode | undefined;

  const allowed = () => !store.getState().recruiter;
  const say = (message: string) => { status.textContent = message; };

  function renderTrend() {
    const trend = frame.shorted ? 'selloff' : frame.trend;
    market.dataset.marketTrend = trend;
    indicator.textContent = frame.shorted ? 'Shorted' : trend === 'rally' ? 'Rally' : trend === 'selloff' ? 'Sell-off' : 'Steady';
    short.setAttribute('aria-pressed', String(frame.shorted));
  }

  function updateHum() {
    const enabled = allowed() && visible && !document.hidden && store.getState().sound && !motion.matches;
    if (enabled && !audio && navigator.userActivation?.hasBeenActive && typeof AudioContext !== 'undefined') {
      try {
        audio = new AudioContext();
        volume = audio.createGain();
        volume.gain.value = 0;
        hum = audio.createOscillator();
        hum.type = 'triangle';
        hum.frequency.value = 62;
        hum.connect(volume).connect(audio.destination);
        hum.start();
      } catch {
        return;
      }
    }
    if (!audio || !hum || !volume) return;
    if (enabled && audio.state === 'suspended') void audio.resume().catch(() => {});
    const now = audio.currentTime;
    hum.frequency.setTargetAtTime(frame.shorted ? 41 : 62, now, .075);
    volume.gain.setTargetAtTime(enabled ? .025 : 0, now, .07);
  }

  function syncShort(announce = true) {
    const next = allowed() && visible && (shiftHeld || shortPressed);
    if (next === frame.shorted) return;
    frame.shorted = next;
    renderTrend();
    updateHum();
    if (announce) say(next ? 'Short position open · chart inverted.' : 'Short position closed.');
  }

  function setTrend(trend: MarketTrend) {
    frame.trend = trend;
    renderTrend();
  }

  function screenBounds() {
    const area = arena.getBoundingClientRect();
    const screen = target.getBoundingClientRect();
    return {
      left: (screen.left - area.left) / area.width,
      right: (screen.right - area.left) / area.width,
      top: (screen.top - area.top) / area.height,
      bottom: (screen.bottom - area.top) / area.height,
    };
  }

  function endFlight(hit: boolean) {
    flight = null;
    flightNode.hidden = true;
    if (hit) {
      setTrend('rally');
      spike.hidden = false;
      say('Screen hit · +40% ingestion speed, the résumé outcome.');
      clearTimeout(spikeTimer);
      spikeTimer = window.setTimeout(() => { spike.hidden = true; }, 2600);
    } else {
      say('Missed the screen. Drag toward the display to try again.');
    }
  }

  function tick(now: number) {
    frameRequest = 0;
    if (!flight || !visible || document.hidden) return;
    const dt = flight.previous ? Math.min(.05, (now - flight.previous) / 1000) : .016;
    flight.previous = now;
    flight.elapsed += dt;
    flight.x += flight.dx * dt;
    flight.y += flight.dy * dt;
    flight.dy += 1.35 * dt;
    const screen = screenBounds();
    if (flight.x >= screen.left && flight.x <= screen.right && flight.y >= screen.top && flight.y <= screen.bottom) {
      endFlight(true);
      return;
    }
    if (flight.y > 1.09 || flight.x > 1.12 || flight.x < -.12 || flight.elapsed > 1.7) {
      endFlight(false);
      return;
    }
    flightNode.style.left = flight.x * 100 + '%';
    flightNode.style.top = flight.y * 100 + '%';
    flightNode.style.setProperty('--market-spin', flight.elapsed * 730 + 'deg');
    frameRequest = requestAnimationFrame(tick);
  }

  function kindle() {
    frame.burnAt = performance.now();
    arena.dispatchEvent(new CustomEvent('marketcue', { bubbles:true, detail:'burn' }));
  }

  function throwBill(vector?: {x: number; y: number}) {
    if (!allowed() || !visible) return;
    kindle();
    cancelAnimationFrame(frameRequest);
    const area = arena.getBoundingClientRect();
    const start = bill.querySelector('.market-banknote')!.getBoundingClientRect();
    const x = (start.left + start.width / 2 - area.left) / area.width;
    const y = (start.top + start.height / 2 - area.top) / area.height;
    const screen = screenBounds();
    const dx = vector ? clamp(vector.x / area.width * 3.9, -2.4, 2.4) : ((screen.left + screen.right) / 2 - x) / .43;
    const dy = vector ? clamp(vector.y / area.height * 3.4, -2.8, 2.1) : ((screen.top + screen.bottom) / 2 - y) / .43 - .28;

    flight = { x, y, dx, dy, elapsed:0, previous:0 };
    if (motion.matches) {
      for (let t = 0; t <= 1.6; t += .025) {
        const bx = x + dx * t;
        const by = y + dy * t + .675 * t * t;
        if (bx >= screen.left && bx <= screen.right && by >= screen.top && by <= screen.bottom) {
          endFlight(true);
          return;
        }
      }
      endFlight(false);
      return;
    }
    flightNode.hidden = false;
    flightNode.style.left = x * 100 + '%';
    flightNode.style.top = y * 100 + '%';
    say('Bill in flight.');
    frameRequest = requestAnimationFrame(tick);
  }

  function flip() {
    if (!allowed() || !visible || coinTimer) return;
    const heads = (crypto.getRandomValues(new Uint8Array(1))[0] & 1) === 0;
    const finish = () => {
      coinTimer = 0;
      coinNode.hidden = true;
      coinAnimation?.cancel();
      coinAnimation = undefined;
      coin.disabled = false;
      setTrend(heads ? 'rally' : 'selloff');
      say(heads ? 'Heads · the simulated chart rallied.' : 'Tails · the simulated chart sold off.');
      arena.dispatchEvent(new CustomEvent('marketcue', { bubbles:true, detail:heads ? 'rally' : 'selloff' }));
      if (!heads && !motion.matches) arena.animate(
        [{ transform:'translateX(0)' }, { transform:'translateX(-4px)' }, { transform:'translateX(3px)' }, { transform:'translateX(0)' }],
        { duration:260, easing:'ease-out' },
      );
    };
    if (motion.matches) { finish(); return; }
    coinNode.hidden = false;
    coin.disabled = true;
    say('Coin in flight.');
    const gravity = 1080;
    const velocity = 288;
    const impact = 2 * velocity / gravity;
    const restitution = .24;
    const duration = impact * (1 + restitution);
    const turn = heads ? 900 : 1080;
    const keyframes = Array.from({ length: 23 }, (_, index) => {
      const fraction = index / 22;
      const seconds = fraction * duration;
      const bounce = Math.max(0, seconds - impact);
      const height = seconds <= impact
        ? velocity * seconds - gravity * seconds * seconds / 2
        : velocity * restitution * bounce - gravity * bounce * bounce / 2;
      return { transform: 'translateY(' + -height + 'px) rotateY(' + turn * (1 - (1 - fraction) ** 1.5) + 'deg)' };
    });
    coinAnimation = coinNode.animate(keyframes, { duration: duration * 1000, fill: 'forwards' });
    coinTimer = window.setTimeout(finish, duration * 1000);
  }

  function updateScroll() {
    scrollRequest = 0;
    const y = window.scrollY;
    if (!visible || !allowed() || Math.abs(y - lastScroll) < 7) return;
    lastScroll = y;
    const bounds = market.getBoundingClientRect();
    const progress = (innerHeight * .77 - bounds.top) / (bounds.height * .74 + innerHeight * .35);
    if (bounds.bottom < innerHeight * .10) return;
    const band = clamp(Math.floor(progress * 4), 0, 3);
    if (band === previousBand) return;
    previousBand = band;
    instrument.dispatchEvent(new CustomEvent('instrumentstep', { detail:band }));
  }

  instrument.addEventListener('instrumentchange', () => {
    frame.gate = Number(instrument.dataset.step);
    market.dataset.marketGate = String(frame.gate);
    if (frame.gate === 3) store.getState().visit('tycoon');
  }, events);
  window.addEventListener('scroll', () => { if (!scrollRequest) scrollRequest = requestAnimationFrame(updateScroll); }, { ...events, passive:true });

  bill.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !allowed()) return;
    drag = { id:event.pointerId, x:event.clientX, y:event.clientY };
    bill.setPointerCapture(event.pointerId);
  }, events);
  bill.addEventListener('pointerup', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const vector = { x:event.clientX - drag.x, y:event.clientY - drag.y };
    drag = null;
    if (Math.hypot(vector.x, vector.y) < 12) return;
    blockClick = true;
    setTimeout(() => { blockClick = false; }, 0);
    throwBill(vector);
  }, events);
  bill.addEventListener('pointercancel', () => { drag = null; }, events);
  bill.addEventListener('pointerenter', event => { if (allowed() && event.pointerType === 'mouse') frame.burnAt = performance.now(); }, events);
  bill.addEventListener('click', () => { if (!blockClick) throwBill(); }, events);
  coin.addEventListener('click', flip, events);
  market.querySelector('[data-market-tycoon]')?.addEventListener('click', flip, events);
  short.addEventListener('click', event => {
    shortPressed = !shortPressed;
    clearTimeout(shortTimer);
    syncShort();
    if (shortPressed && event.detail > 0) shortTimer = window.setTimeout(() => { shortPressed = false; syncShort(); }, 4500);
  }, events);
  window.addEventListener('keydown', event => {
    if (event.key !== 'Shift' || event.altKey || event.metaKey || event.ctrlKey || store.getState().activeLevel !== 'cme') return;
    shiftHeld = true;
    syncShort();
  }, events);
  window.addEventListener('keyup', event => {
    if (event.key === 'Shift') { shiftHeld = false; syncShort(); }
  }, events);
  window.addEventListener('blur', () => { shiftHeld = false; syncShort(false); }, events);

  function updateMode() {
    frame.active = visible && allowed();
    market.toggleAttribute('data-market-active', frame.active);
    if (!frame.active) {
      shiftHeld = false;
      shortPressed = false;
      if (flight) { flight = null; flightNode.hidden = true; cancelAnimationFrame(frameRequest); }
      window.clearTimeout(coinTimer);
      coinAnimation?.cancel();
      coinAnimation = undefined;
      coinTimer = 0;
      coin.disabled = false;
      coinNode.hidden = true;
      spike.hidden = true;
    }
    syncShort(false);
    updateHum();
  }

  const observer = new IntersectionObserver(([entry]) => {
    const previous = visible;
    visible = entry.isIntersecting;
    if (visible && !previous && allowed()) frame.drop++;
    if (previous !== visible) {
      previousBand = -1;
      lastScroll = scrollY;
      updateMode();
    }
  }, {threshold:.08});
  observer.observe(market);
  motion.addEventListener('change', updateHum, events);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { shiftHeld = false; syncShort(false); }
    else if (flight && visible && !frameRequest) { flight.previous = 0; frameRequest = requestAnimationFrame(tick); }
    updateHum();
  }, events);
  const unsub = store.subscribe((state, last) => {
    if (state.sound !== last.sound || state.recruiter !== last.recruiter) updateMode();
  });

  return () => {
    abort.abort();
    cancelAnimationFrame(frameRequest);
    cancelAnimationFrame(scrollRequest);
    clearTimeout(coinTimer);
    coinAnimation?.cancel();
    clearTimeout(spikeTimer);
    clearTimeout(shortTimer);
    observer.disconnect();
    unsub();
    if (audio) void audio.close().catch(() => {});
    markets.delete(experience);
  };
}
