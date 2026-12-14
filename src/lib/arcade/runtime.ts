// Shared DOM↔world state for the project arcade, keyed on the .experience
// element like `markets` and `firefights`. The DOM connect writes it; the 3D
// cabinets and skill constellation read it every frame.

export interface ArcadeFrame {
  /** The arcade section is on screen. */
  active: boolean;
  /** Selected project file, 0–3, mirrors the shelf's aria-pressed buttons. */
  selected: number;
  /** Coins inserted into the slot. */
  coins: number;
  /** performance.now() of the last insert — drives the 3D token burst. */
  coinAt: number;
  /** Skill-cluster id under inspection from the loadout, or null. */
  cluster: string | null;
}

export const arcades = new WeakMap<HTMLElement, ArcadeFrame>();

export function ensureArcadeFrame(experience: HTMLElement): ArcadeFrame {
  let frame = arcades.get(experience);
  if (!frame) {
    frame = { active: false, selected: 0, coins: 0, coinAt: -Infinity, cluster: null };
    arcades.set(experience, frame);
  }
  return frame;
}
