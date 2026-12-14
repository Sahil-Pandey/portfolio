function firefighter(pool, cue, time) {
  if (cue === 'spray' && time < 1150) {
    pool.burst('water', 4, .68, .37);
    if (time > 290) pool.burst('steam', 2, .76, .68);
  } else if (!cue) pool.burst('ember', 1, .54 + Math.random() * .42, .83);
}

function tycoon(pool, cue, time) {
  if (cue === 'crossover' && time < 1000) {
    pool.burst('water', 5, .19, .56);
    pool.burst('steam', 3, .68, .68);
  } else if (cue === 'bills' && time < 520) {
    pool.burst('bill', 3, .60, .56);
    pool.burst('ember', 2, .66, .54);
  } else if (cue === 'note' && time < 110) pool.burst('bill', 1, .61, .53);
}

function architect(pool, cue, time) {
  if (cue === 'overclock' && time < 3000) {
    pool.burst('sparks', 2, .44 + Math.random() * .38, .56 + Math.random() * .32);
  } else if (!cue) pool.burst('sparks', 1, .38 + Math.random() * .50, .68);
}


const PAL = {
  ember: '#ff964f', sparks: '#74fef7', bill: '#dfde75', ash: '#76d096', water: '#83d5ff', steam: '#e1efff'
};

function makePool(canvas) {
  const ctx = canvas.getContext('2d');
  const buffer = Array.from({ length: 96 }, () => ({ life: 0 }));
  let index = 0;
  let width = 0;
  let height = 0;
  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(1.6, devicePixelRatio);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function burst(type, count, x, y) {
    for (let n = 0; n < count; n++) {
      const p = buffer[index++ % buffer.length];
      const direction = Math.random() * Math.PI * 2;
      const magnitude = .6 + Math.random() * 4;
      p.x = width * x;
      p.y = height * y;
      p.vx = type === 'water' ? width * (.009 + Math.random() * .019) : Math.cos(direction) * magnitude;
      p.vy = type === 'water' ? -1.8 + Math.random() * 4 : Math.sin(direction) * magnitude - 1;
      p.size = .7 + Math.random() * 3.5;
      p.type = type;
      p.life = 1;
      p.decay = type === 'bill' ? .015 : .012 + Math.random() * .029;
    }
  }
  function tick(step) {
    ctx.clearRect(0, 0, width, height);
    for (const p of buffer) {
      if (p.life <= 0) continue;
      p.life -= p.decay * step;
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.vy += (p.type === 'steam' || p.type === 'ember' ? -.035 : .075) * step;
      const bill = p.type === 'bill' && p.life > .39;
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.3));
      ctx.fillStyle = p.type === 'bill' && !bill ? PAL.ash : PAL[p.type];
      if (bill) {
        const w = p.size * 7, h = Math.sin(p.life * 14) * p.size * 2;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.life * 5 + p.vx);
        ctx.fillRect(-w / 2, -h / 2, w, h || 1);
        ctx.fillStyle = '#513322';
        ctx.fillRect(-2, -1.3, 4, 2.6);
        ctx.restore();
      } else if (p.type === 'water') {
        ctx.fillRect(p.x - p.vx, p.y, p.vx + 3, p.size * .75);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.type === 'steam' ? p.size * (3 - p.life) : p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  resize();
  return { burst, tick, resize, clear: () => ctx.clearRect(0, 0, width, height) };
}




const emissions = { firefighter, tycoon, architect };
const duration = { spray: 1420, bills: 1450, note: 460, crossover: 1650, overclock: 3000 };
const idleLines = {
  firefighter: '“Eight quiet seconds. I’ll take it.”',
  tycoon: '“Still on the clock.”',
  architect: '“Is there anybody on the other side of this glass?”'
};

async function startRive(stage, host) {
  if (!stage.dataset.riveEnabled) return;
  const api = await import('@rive-app/canvas');
  return new Promise(resolve => {
    try {
      const rig = new api.Rive({
        src: stage.dataset.rive,
        canvas: host,
        stateMachines: 'Figure',
        autoplay: true,
        onLoad: () => {
          host.hidden = false;
          rig.resizeDrawingSurfaceToCanvas();
          const inputs = rig.stateMachineInputs('Figure');
          const input = name => inputs?.find(item => item.name === name);
          resolve({
            cue: name => input(name)?.fire?.(),
            hover: active => { const control = input('hover'); if (control) control.value = active; },
            dispose: () => { host.hidden = true; rig.cleanup(); }
          });
          input('enter')?.fire?.();
        },
        onLoadError: () => { rig.cleanup(); resolve(); }
      });
    } catch { resolve(); }
  });
}

export function mountFigure(stage, play) {
  const id = stage.dataset.figure;
  const canvas = stage.querySelector('.figure-particles');
  const pool = makePool(canvas);
  const puppet = stage.querySelector('[data-puppet]');
  const abort = new AbortController();
  const { signal } = abort;
  const resize = new ResizeObserver(pool.resize);
  const console = stage.closest('.chapter').querySelector('[data-instrument]');
  let frame = 0, now = 0, last = 0, born = 0, emitted = 0;
  let touched = performance.now();
  let rested = false;
  let cue = '';
  let rive;

  stage.toggleAttribute('data-live', true);
  stage.animate([{ transform: 'translateY(12px)' }, { transform: 'translateY(0)' }], { duration: 400 });
  puppet.animate([
    { transform: id === 'tycoon' ? 'perspective(600px) rotateY(165deg) translateY(25%) scale(.83)' : 'translateY(-52%) scale(.78,1.18)', opacity: 0 },
    { transform: 'translateY(4%) scale(1.10,.88)', opacity: 1, offset: .74 },
    { transform: 'translateY(0) scale(1)' }
  ], { duration: 870, easing: 'cubic-bezier(.21,.82,.27,1)' });
  if (id === 'firefighter') play('ember');
  resize.observe(stage);
  startRive(stage, stage.querySelector('.rive-surface')).then(ready => {
    if (signal.aborted) ready?.dispose();
    else if (ready) { rive = ready; stage.toggleAttribute('data-has-rive', true); }
  }).catch(() => { /* Optional rigs never replace the bundled sprite on failure. */ });

  function resetIdle() {
    touched = performance.now();
    if (rested) {
      rested = false;
      stage.removeAttribute('data-fidget');
      if (stage.dataset.state === 'idle_fidget') {
        stage.dataset.state = 'idle';
        stage.querySelector('[data-figure-state]').textContent = 'IDLE';
      }
    }
  }

  function draw(timestamp) {
    frame = 0;
    if (document.hidden || signal.aborted) return;
    now = timestamp;
    const step = last ? Math.min(2, (now - last) / 16.67) : 1;
    last = now;
    const elapsed = now - born;
    const interval = cue ? 21 : 110;
    if (now - emitted > interval) {
      emitted = now;
      emissions[id](pool, cue, elapsed);
    }
    if (cue && elapsed >= duration[cue]) {
      stage.removeAttribute('data-cue');
      cue = '';
    }
    if (!rested && !cue && now - touched >= 8000) {
      rested = true;
      stage.dataset.fidget = 'true';
      stage.dataset.state = 'idle_fidget';
      stage.querySelector('[data-figure-state]').textContent = 'IDLE FIDGET';
      stage.querySelector('[data-dialogue]').textContent = idleLines[id];
      rive?.cue('idle_fidget');
    }
    pool.tick(step);
    wake();
  }
  function wake() {
    if (!frame && !signal.aborted && !document.hidden) frame = requestAnimationFrame(draw);
  }
  stage.addEventListener('pointerenter', () => rive?.hover(true), { signal });
  stage.addEventListener('pointermove', event => {
    resetIdle();
    if (event.pointerType === 'touch') return;
    const area = stage.getBoundingClientRect();
    const x = (event.clientX - area.left) / area.width - .5;
    const y = (event.clientY - area.top) / area.height - .5;
    stage.style.setProperty('--look-x', x * 15 + 'px');
    stage.style.setProperty('--look-y', y * 10 + 'px');
    stage.style.setProperty('--look-tilt', x * 9 + 'deg');
    if (id === 'architect') pool.burst('sparks', 3, x + .5, y + .5);
  }, { signal, passive: true });
  stage.addEventListener('pointerleave', () => {
    for (const prop of ['--look-x', '--look-y', '--look-tilt']) stage.style.removeProperty(prop);
    rive?.hover(false);
  }, { signal });
  stage.addEventListener('keydown', resetIdle, { signal });
  document.addEventListener('visibilitychange', wake, { signal });
  wake();

  return {
    trigger(action) {
      cue = action;
      born = performance.now();
      resetIdle();
      stage.dataset.cue = cue;
      rive?.cue('click');
      if (cue === 'spray') {
        console.animate([
          { transform: 'translateX(4px)', boxShadow: '0 0 38px #ff713370' },
          { transform: 'translateX(-3px)' },
          { transform: 'none', boxShadow: '0 0 22px #68bfff66' }
        ], { duration: 720 });
      }
      if (cue === 'note') {
        const metric = console.querySelector('strong[data-metric]');
        metric.animate([{ color: '#ff884a', textShadow: '0 0 19px #fd642b' }, { color: '#93ecaa', textShadow: 'none' }], { duration: 650 });
      }
      if (cue === 'overclock') console.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.48)' }, { filter: 'brightness(1)' }], { duration: 3000 });
    },
    dispose() {
      abort.abort();
      cancelAnimationFrame(frame);
      resize.disconnect();
      pool.clear();
      rive?.dispose();
      for (const item of [stage, puppet, console, console.querySelector('strong[data-metric]')]) item.getAnimations().forEach(animation => animation.cancel());
      for (const key of ['data-live', 'data-cue', 'data-fidget', 'data-has-rive']) stage.removeAttribute(key);
      for (const prop of ['--look-x', '--look-y', '--look-tilt']) stage.style.removeProperty(prop);
    }
  };
}

function soundClip({ seconds, start, end, noise }) {
  const rate = 16000;
  const size = Math.floor(rate * seconds);
  const buffer = new ArrayBuffer(44 + size * 2);
  const out = new DataView(buffer);
  const put = (offset, word) => [...word].forEach((letter, index) => out.setUint8(offset + index, letter.charCodeAt(0)));
  put(0, 'RIFF'); out.setUint32(4, 36 + size * 2, true); put(8, 'WAVE');
  put(12, 'fmt '); out.setUint32(16, 16, true);
  out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true);
  out.setUint16(32, 2, true); out.setUint16(34, 16, true);
  put(36, 'data'); out.setUint32(40, size * 2, true);
  let phase = 0, hiss = 0;
  for (let index = 0; index < size; index++) {
    const p = index / size;
    phase += 2 * Math.PI * (start + (end - start) * p) / rate;
    hiss = hiss * .63 + (Math.random() * 2 - 1) * .37;
    const envelope = Math.min(1, p * 24) * (1 - p) ** 2;
    const wave = Math.sin(phase) * (1 - noise) + hiss * noise;
    out.setInt16(44 + index * 2, Math.round(wave * envelope * 15000), true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 4096) binary += String.fromCharCode(...bytes.subarray(i, i + 4096));
  return 'data:audio/wav;base64,' + btoa(binary);
}

export async function createSounds() {
  const howler = await import('howler');
  const Howl = howler.Howl ?? howler.default.Howl;
  const cues = {
    unlock: [.23, 420, 870, .07], ember: [.27, 93, 44, .7],
    firefighter: [.72, 110, 54, .91], tycoon: [.44, 670, 160, .35],
    architect: [.61, 110, 780, .22], note: [.13, 900, 630, .18]
  };
  const sounds = Object.fromEntries(Object.entries(cues).map(([name, [seconds, start, end, noise]]) =>
    [name, new Howl({ src: [soundClip({ seconds, start, end, noise })], format: ['wav'], volume: .32 })]));
  return {
    play(name) { const clip = sounds[name]; if (clip) { clip.stop(); clip.play(); } },
    stop() { Object.values(sounds).forEach(clip => clip.stop()); },
    dispose() { Object.values(sounds).forEach(clip => clip.unload()); }
  };
}
