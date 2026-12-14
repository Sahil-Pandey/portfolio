import { track } from './track';
export function connectFigures(root, store) {
  const experience = root.querySelector('.experience');
  const stages = [...root.querySelectorAll('[data-figure]')];
  const ids = stages.map(stage => stage.dataset.figure);
  const session = new AbortController();
  const { signal } = session;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width: 767px)');
  const mode = root.querySelector('[data-recruiter]');
  const sound = root.querySelector('[data-sound]');
  const toast = root.querySelector('[data-figure-toast]');
  const tycoon = stages.find(stage => stage.dataset.figure === 'tycoon');
  const firefighter = stages.find(stage => stage.dataset.figure === 'firefighter');
  const crossover = tycoon.querySelector('[data-crossover]');
  const visible = new Set();
  const initialized = new Map();
  let soundEngine;
  let toastTimer;
  let tycoonBurning = false;
  let effects;

  const isRecruiter = () => store.getState().recruiter;
  const animate = () => !reduced.matches && !compact.matches && !isRecruiter();
  const effectsModule = () => effects ??= import('./figure-effects.mjs');

  function renderCollection() {
    const { unlocked } = store.getState();
    const count = unlocked.length;
    for (const pack of root.querySelectorAll('[data-pack]')) {
      const owned = unlocked.includes(pack.dataset.pack);
      pack.toggleAttribute('data-owned', owned);
      pack.querySelector('[data-pack-status]').textContent = owned ? 'Unlocked ↗' : 'Locked ↗';
    }
    const total = root.querySelectorAll('[data-pack]').length;
    root.querySelector('[data-collection-count]').textContent = count + '/' + total;
    root.querySelector('[data-collection-jump]').setAttribute('aria-label', 'Collection, ' + count + ' of ' + total + ' figures');
    root.querySelector('[data-shelf-count]').textContent = count + ' / ' + total + ' unlocked';
    root.querySelector('[data-team]').hidden = count !== total;
    crossover.hidden = !tycoonBurning || !unlocked.includes('firefighter');
  }

  function announce(figure) {
    clearTimeout(toastTimer);
    if (!figure) {
      toast.classList.remove('is-visible');
      toast.textContent = '';
      return;
    }

    const name = root.querySelector('[data-pack="' + figure + '"] strong').textContent;
    track('level_complete', { level: { firefighter: 'ebay', tycoon: 'cme', architect: 'intel', player: 'vit' }[figure] ?? figure, figure: name });
    toast.textContent = 'Figure unlocked: ' + name;
    toast.classList.add('is-visible');
    toastTimer = setTimeout(() => store.getState().dismissAnnouncement(), 3300);
    play('unlock');
  }

  function play(cue) {
    if (store.getState().sound && !isRecruiter()) soundEngine?.play(cue);
  }

  function setState(stage, state, detail) {
    stage.dataset.state = state;
    stage.querySelector('[data-figure-state]').textContent = state.replaceAll('_', ' ').toUpperCase();
    if (detail) stage.querySelector('[data-dialogue]').textContent = detail;
  }

  function activate(stage) {
    if (!animate() || !visible.has(stage) || initialized.has(stage)) return;
    const pending = effectsModule().then(({ mountFigure }) => {
      if (signal.aborted || !animate() || !visible.has(stage) || initialized.get(stage) !== pending) return;
      return mountFigure(stage, play);
    }).catch(() => undefined);
    initialized.set(stage, pending);
    pending.then(effect => {
      if (!effect && initialized.get(stage) === pending) initialized.delete(stage);
    });
  }

  function stop(stage) {
    const pending = initialized.get(stage);
    initialized.delete(stage);
    pending?.then(effect => effect?.dispose());
  }

  function trigger(stage, action, payload) {
    activate(stage);
    initialized.get(stage)?.then(effect => effect?.trigger(action, payload));
  }

  function applyMode() {
    const { recruiter } = store.getState();
    experience.toggleAttribute('data-recruiter-mode', recruiter);
    mode.setAttribute('aria-pressed', String(recruiter));
    sound.disabled = recruiter;
    if (recruiter) soundEngine?.stop();
    for (const stage of stages) {
      if (animate()) activate(stage);
      else stop(stage);
    }
    experience.dispatchEvent(new CustomEvent('presentationchange', { bubbles: true, detail: recruiter }));
  }

  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) {
        visible.add(target);
        if (target.dataset.state === 'locked') setState(target, 'idle');
        activate(target);
      } else {
        visible.delete(target);
        stop(target);
      }
    }
    if (tycoonBurning && visible.has(tycoon) && visible.has(firefighter)) runCrossover();
  }, { threshold: .18 });
  stages.forEach(stage => observer.observe(stage));

  for (const stage of stages) {
    if (stage === firefighter) {
      stage.addEventListener('firefightcue', ({ detail }) => {
        const { name, message } = detail;
        setState(stage, name === 'salute' ? 'celebrate' : name === 'stand-down' ? 'idle' : 'action', message);
        if (name === 'spray') play('firefighter');
      }, { signal });
      continue;
    }
    if (stage !== tycoon) {
      stage.addEventListener('siliconcue', ({ detail }) => {
        const states = {
          idle: ['idle', '“Let’s see what this thing can do.”'],
          boost: ['overclock', '“Three seconds above spec. Watch the traces.”'],
          throttle: ['throttle', '“Thermal cutout. Give the die a moment.”'],
          stable: ['celebrate', '“Back within tolerance. All lanes stable.”'],
        };
        if (states[detail]) setState(stage, ...states[detail]);
        if (detail === 'boost') trigger(stage, 'overclock');
      }, { signal });
      continue;
    }
    stage.addEventListener('marketcue', ({ detail }) => {
      if (detail === 'burn') {
        tycoonBurning = true;
        setState(stage, 'action', '“That was supposed to be a hedge.”');
        trigger(stage, 'bills');
        renderCollection();
        if (visible.has(firefighter)) runCrossover();
      } else {
        setState(stage, detail === 'rally' ? 'celebrate' : 'idle',
          detail === 'rally' ? '“Heads. That went our way.”' : '“Still on the clock.”');
      }
      play('tycoon');
    }, { signal });
    const instrument = stage.closest('.chapter').querySelector('[data-instrument]');
    instrument.addEventListener('pointerover', event => {
      const metric = event.target.closest('button[data-metric],strong[data-metric]');
      if (!metric || metric.contains(event.relatedTarget) || isRecruiter()) return;
      trigger(stage, 'note');
      play('note');
    }, { signal });
  }

  function runCrossover() {
    if (!tycoonBurning || isRecruiter()) return;
    tycoonBurning = false;
    setState(tycoon, 'crossover', '“I said liquid assets. Not water.”');
    trigger(tycoon, 'crossover');
    play('firefighter');
    renderCollection();
  }
  crossover.addEventListener('click', runCrossover, { signal });

  function renderSound(enabled) {
    sound.setAttribute('aria-pressed', String(enabled));
    sound.textContent = enabled ? 'Sound on' : 'Sound off';
    if (!enabled) soundEngine?.stop();
  }

  const unsubscribe = store.subscribe((state, previous) => {
    if (state.unlocked !== previous.unlocked) renderCollection();
    if (state.announcement !== previous.announcement) announce(state.announcement);
    if (state.recruiter !== previous.recruiter) applyMode();
    if (state.sound !== previous.sound) renderSound(state.sound);
  });

  let engineLoading;
  function ensureEngine() {
    if (soundEngine || engineLoading || !store.getState().sound || isRecruiter()) return engineLoading ?? Promise.resolve();
    engineLoading = effectsModule()
      .then(({ createSounds }) => createSounds())
      .then(engine => {
        if (signal.aborted) { engine.dispose(); return; }
        soundEngine = engine;
      })
      .catch(() => undefined)
      .finally(() => { engineLoading = undefined; });
    return engineLoading;
  }
  // Sound is on by default: load the effect cues on the first interaction (browsers need a gesture).
  const firstGesture = () => { if (store.getState().sound) ensureEngine(); };
  for (const name of ['pointerdown', 'keydown']) window.addEventListener(name, firstGesture, { signal, once: true, capture: true });

  mode.addEventListener('click', () => {
    store.getState().setRecruiter(!isRecruiter());
    track('recruiter_mode', { on: isRecruiter() });
  }, { signal });
  sound.addEventListener('click', async () => {
    const state = store.getState();
    // Sound is on but the browser hasn't let it start yet: this click starts it (see soundtrack.mjs).
    if (state.sound && document.documentElement.dataset.audio === 'locked') { ensureEngine(); return; }
    state.setSound(!state.sound);
    if (state.sound) return;
    await ensureEngine();
    if (!signal.aborted && store.getState().sound) play('unlock');
  }, { signal });
  reduced.addEventListener('change', applyMode, { signal });
  compact.addEventListener('change', applyMode, { signal });
  renderCollection();
  renderSound(store.getState().sound);
  applyMode();
  return () => {
    session.abort();
    unsubscribe();
    observer.disconnect();
    stages.forEach(stop);
    soundEngine?.dispose();
    clearTimeout(toastTimer);
  };
}
