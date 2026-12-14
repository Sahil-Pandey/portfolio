/**
 * One Web Audio context for the whole site (intro sound design + score), so that a single
 * user gesture unlocks everything. Browsers create it "suspended" until the visitor clicks,
 * taps or presses a key; on return visits some browsers allow it to start right away.
 */
let context: AudioContext | null = null;

type AudioContextConstructor = typeof AudioContext;

export function getAudioContext(): AudioContext | null {
  if (context) return context;
  const Ctor = (window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextConstructor }).webkitAudioContext);
  if (!Ctor) return null;
  try {
    context = new Ctor({ latencyHint: 'interactive' });
  } catch {
    context = null;
  }
  return context;
}

/** Call from inside a click/tap/key handler. */
export function unlockAudio() {
  const ctx = getAudioContext();
  if (ctx && ctx.state !== 'running') void ctx.resume().catch(() => undefined);
  return ctx;
}

export function audioRunning() {
  return context?.state === 'running';
}
