import type { GameStore } from '../game-store';
import { drawIncident } from './draw';
import { FireField, RECOVERY, TRIAGE } from './field';
import { firefights, type FirefightFrame, type IncidentState } from './runtime';

function clock(seconds: number) {
  const whole = Math.floor(seconds);
  return [Math.floor(whole / 60), whole % 60].map(value => String(value).padStart(2, '0')).join(':');
}

export function connectFirefight(root: HTMLElement, store: GameStore) {
  const section = root.querySelector<HTMLElement>('[data-firefight]');
  if (!section) return () => {};
  const shell = section;

  const board = shell.querySelector<HTMLElement>('[data-fire-arena]')!;
  const figure = shell.querySelector<HTMLElement>('[data-figure]')!;
  const canvas = board.querySelector<HTMLCanvasElement>('[data-fire-racks]')!;
  const context = canvas.getContext('2d');
  const deploy = shell.querySelector<HTMLButtonElement>('[data-fire-deploy]')!;
  const standDown = shell.querySelector<HTMLButtonElement>('[data-fire-stop]')!;
  const sectors = shell.querySelector<HTMLElement>('[data-fire-sectors]')!;
  const meter = shell.querySelector<HTMLProgressElement>('[data-fire-progress]')!;
  const status = shell.querySelector<HTMLElement>('[data-fire-status]')!;
  const timeLabel = shell.querySelector<HTMLElement>('[data-fire-time]')!;
  const tally = shell.querySelector<HTMLElement>('[data-fire-tally]')!;
  const marker = shell.querySelector<HTMLElement>('[data-fire-nozzle]')!;
  const stamp = shell.querySelector<HTMLElement>('[data-fire-result]')!;
  const experience = board.closest<HTMLElement>('.experience')!;
  const instrument = shell.closest('#ebay')!.querySelector<HTMLElement>('[data-instrument]')!;
  const instrumentSteps = [...instrument.querySelectorAll<HTMLButtonElement>('button')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const scope = new AbortController();
  const events = { signal: scope.signal };
  const frame: FirefightFrame = {
    board, field: new FireField(), state: 'idle', spray: null, aim: { x: .48, y: .69, wide: false },
    attempt: 0, progress: 0, resolvedAt: 0,
  };
  firefights.set(experience, frame);

  let animation = 0;
  let visible = false;
  let seen = false;
  let pointer: number | null = null;
  let keySpray = false;
  let pulseEnd = 0;
  let elapsed = 0;
  let last = 0;
  let painted = 0;
  let stage = -1;

  function cue(name: string, message: string) {
    figure.dispatchEvent(new CustomEvent('firefightcue', { detail: { name, message } }));
  }

  function setStep(index: number) {
    if (stage === index && instrument.dataset.step === String(index)) return;
    stage = index;
    instrument.dispatchEvent(new CustomEvent('instrumentstep', { detail: index }));
  }

  function showProgress() {
    const percent = Math.floor(frame.progress * 100);
    if (meter.value !== percent) {
      meter.value = percent;
      tally.textContent = percent + '%';
    }
    const runningTime = clock(elapsed);
    if (timeLabel.textContent !== runningTime) timeLabel.textContent = runningTime;
  }

  function showAim(x: number, y: number, wide = false) {
    frame.aim = { x: Math.min(.98, Math.max(.02, x)), y: Math.min(.97, Math.max(.06, y)), wide };
    marker.style.left = frame.aim.x * 100 + '%';
    marker.style.top = frame.aim.y * 100 + '%';
    // The art uses a small turn and tilt to read as a hose aim, not a replacement rig.
    figure.style.setProperty('--hose-turn', (frame.aim.x - .5) * 7 + 'deg');
  }

  function clearInput() {
    if (pointer !== null && board.hasPointerCapture(pointer)) board.releasePointerCapture(pointer);
    pointer = null;
    keySpray = false;
    pulseEnd = 0;
    frame.spray = null;
    shell.removeAttribute('data-spraying');
  }

  function paint(time: number) {
    if (context) drawIncident(context, frame, time / 1000, motion.matches);
  }

  function finish(state: IncidentState, message: string) {
    const restoreFocus = document.activeElement === standDown || sectors.contains(document.activeElement);
    clearInput();
    frame.state = state;
    if (state === 'resolved') frame.resolvedAt = performance.now();
    shell.dataset.fireState = state;
    deploy.hidden = false;
    deploy.textContent = state === 'idle' ? 'Deploy hose' : 'Run again';
    standDown.hidden = true;
    sectors.hidden = true;
    instrumentSteps.forEach(button => { button.disabled = false; });
    status.textContent = message;
    stamp.hidden = state !== 'resolved';
    if (state === 'resolved') {
      stamp.textContent = 'Incident resolved · MTTR ' + clock(elapsed);
      cue('salute', '“All lanes green. Nice work.”');
      store.getState().visit('firefighter');
    } else {
      cue('stand-down', '“Hose secured. Back on watch.”');
      setStep(0);
    }
    if (restoreFocus) board.focus({ preventScroll: true });
    paint(performance.now());
    wake();
  }

  function tick(now: number) {
    animation = 0;
    if (frame.state === 'resolved') {
      paint(now);
      wake();
      return;
    }
    if (frame.state !== 'active' || document.hidden) return;
    if (last) elapsed += (now - last) / 1000;
    const dt = last ? Math.min(0.045, (now - last) / 1000) : 0;
    last = now;
    const firing = pointer !== null || keySpray || now < pulseEnd;
    if (firing && !frame.spray) cue('spray', '“Good pressure. Sweep the racks.”');
    frame.spray = firing ? frame.aim : null;
    shell.toggleAttribute('data-spraying', firing);
    frame.progress = frame.field.update(dt, frame.spray);
    showProgress();

    if (frame.progress >= RECOVERY) {
      setStep(2);
      finish('resolved', 'Incident resolved. The Firefighter is in your collection.');
      return;
    }
    if (stage === 0 && frame.progress >= TRIAGE) {
      setStep(1);
      status.textContent = 'Triage · Impact scoped. Keep spraying the remaining hot racks.';
    }
    if (now - painted > (motion.matches ? 120 : 34)) {
      painted = now;
      paint(now);
    }
    wake();
  }

  function wake() {
    const celebrating = frame.state === 'resolved' && !motion.matches && performance.now() - frame.resolvedAt < 850;
    if (!animation && !document.hidden && (frame.state === 'active' || celebrating)) animation = requestAnimationFrame(tick);
  }

  function start() {
    if (store.getState().recruiter || frame.state === 'active') return;
    clearInput();
    frame.attempt++;
    frame.field.reset();
    frame.progress = 0;
    frame.state = 'active';
    shell.dataset.fireState = 'active';
    elapsed = 0;
    last = 0;
    seen = visible;
    setStep(0);
    instrumentSteps.forEach(button => { button.disabled = true; });
    showAim(.48, .69);
    showProgress();
    status.textContent = 'Detect · Latency alert. Cool the hot racks to contain the incident.';
    stamp.hidden = true;
    standDown.hidden = false;
    sectors.hidden = false;
    board.scrollIntoView({ block: 'center', behavior: 'instant' });
    board.focus({ preventScroll: true });
    deploy.hidden = true;
    cue('deploy', '“Water’s ready. Aim at the hot racks.”');
    wake();
  }

  function aimPointer(event: PointerEvent) {
    const bounds = board.getBoundingClientRect();
    showAim((event.clientX - bounds.left) / bounds.width, (event.clientY - bounds.top) / bounds.height);
  }

  board.addEventListener('pointermove', event => {
    if (frame.state === 'active' && (pointer === event.pointerId || event.pointerType === 'mouse')) aimPointer(event);
  }, events);
  board.addEventListener('pointerdown', event => {
    if (frame.state !== 'active' || event.button !== 0 || pointer !== null) return;
    event.preventDefault();
    board.focus({ preventScroll: true });
    aimPointer(event);
    pointer = event.pointerId;
    board.setPointerCapture(pointer);
  }, events);
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    board.addEventListener(name, event => { if (event.pointerId === pointer) pointer = null; }, events);
  }

  board.addEventListener('keydown', event => {
    if (frame.state !== 'active') return;
    const offsets: Record<string, [number, number]> = {
      ArrowLeft: [-.046, 0], ArrowRight: [.046, 0], ArrowUp: [0, -.06], ArrowDown: [0, .06],
    };
    const offset = offsets[event.key];
    if (offset) {
      event.preventDefault();
      showAim(frame.aim.x + offset[0], frame.aim.y + offset[1]);
    } else if (event.code === 'Space') {
      event.preventDefault();
      keySpray = true;
    }
  }, events);
  document.addEventListener('keyup', event => { if (event.code === 'Space') keySpray = false; }, events);
  board.addEventListener('blur', () => { keySpray = false; }, events);
  document.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.closest('input, textarea, select, [contenteditable="true"]'))) return;
    if (event.key.toLowerCase() === 'f' && store.getState().activeLevel === 'ebay' && !store.getState().recruiter) {
      event.preventDefault();
      start();
    } else if (event.key === 'Escape' && frame.state === 'active') {
      finish('cleared', 'Simulation ended. Run it again when you are ready.');
    }
  }, events);
  document.addEventListener('visibilitychange', () => {
    last = 0;
    if (document.hidden) clearInput();
    else {
      if (frame.state === 'resolved') paint(performance.now());
      wake();
    }
  }, events);

  deploy.addEventListener('click', start, events);
  standDown.addEventListener('click', () => finish('cleared', 'Simulation ended. Run it again when you are ready.'), events);
  for (const target of sectors.querySelectorAll<HTMLButtonElement>('button[data-fire-sector]')) {
    target.addEventListener('click', () => {
      if (frame.state !== 'active') return;
      showAim(Number(target.dataset.fireSector), .71, true);
      pulseEnd = performance.now() + 820;
    }, events);
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (frame.state !== 'active') return;
    if (visible) seen = true;
    else if (seen) finish('cleared', 'Simulation cleared when you left the incident room.');
  });
  observer.observe(board);
  const resize = new ResizeObserver(() => {
    canvas.width = Math.max(1, Math.round(board.clientWidth));
    canvas.height = Math.max(1, Math.round(board.clientHeight));
    paint(performance.now());
  });
  resize.observe(board);
  const unsubscribe = store.subscribe((state, previous) => {
    if (state.recruiter && !previous.recruiter && frame.state === 'active') {
      finish('cleared', 'Firefight paused for Recruiter Mode. The incident walkthrough is still available.');
    }
  });

  return () => {
    clearInput();
    scope.abort();
    observer.disconnect();
    resize.disconnect();
    unsubscribe();
    cancelAnimationFrame(animation);
    firefights.delete(experience);
  };
}
