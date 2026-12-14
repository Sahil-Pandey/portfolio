export const FIELD_WIDTH = 32;
export const FIELD_HEIGHT = 20;
export const RECOVERY = 0.85;
export const TRIAGE = 0.40;

export interface Spray {
  x: number;
  y: number;
  wide: boolean;
}

export function hoseRadius(wide: boolean) {
  return wide ? [0.23, 0.37] as const : [0.17, 0.25] as const;
}

function fuelAt(x: number, y: number) {
  const line = 0.43 + 0.068 * Math.cos(x * 15) + 0.035 * Math.sin(x * 39);
  const rise = Math.max(0, Math.min(1, (y - line) / 0.16));
  const base = Math.max(0, Math.min(1, (0.985 - y) / 0.12));
  return rise * base * (0.61 + 0.37 * Math.sin(x * 12 + 0.65) ** 2);
}

// One small, deterministic field scores the same game on GPU, touch, and reduced-motion paths.
export class FireField {
  readonly fuel = Float32Array.from({length: FIELD_WIDTH * FIELD_HEIGHT}, (_, index) =>
    fuelAt((index % FIELD_WIDTH + 0.5) / FIELD_WIDTH, (Math.floor(index / FIELD_WIDTH) + 0.5) / FIELD_HEIGHT));
  private readonly totalFuel = this.fuel.reduce((sum, fuel) => sum + fuel, 0);
  private current = this.fuel.slice();
  private next = new Float32Array(this.fuel.length);
  private wet = new Float32Array(this.fuel.length);

  get heat() { return this.current; }

  reset() {
    this.current.set(this.fuel);
    this.wet.fill(0);
  }

  update(dt: number, spray: Spray | null) {
    let remaining = 0;
    const [rx, ry] = hoseRadius(spray?.wide ?? false);
    for (let y = 0; y < FIELD_HEIGHT; y++) {
      for (let x = 0; x < FIELD_WIDTH; x++) {
        const i = y * FIELD_WIDTH + x;
        const heat = this.current[i];
        const neighbours = (
          this.current[i - Number(x > 0)] + this.current[i + Number(x < FIELD_WIDTH - 1)] +
          this.current[i - FIELD_WIDTH * Number(y > 0)] + this.current[i + FIELD_WIDTH * Number(y < FIELD_HEIGHT - 1)]
        ) * 0.25;
        const dx = ((x + 0.5) / FIELD_WIDTH - (spray?.x ?? 0)) / rx;
        const dy = ((y + 0.5) / FIELD_HEIGHT - (spray?.y ?? 0)) / ry;
        const jet = spray ? Math.max(0, Math.min(1, (1 - dx * dx - dy * dy) * 2.7)) : 0;
        const wet = Math.max(0, Math.min(1, this.wet[i] + dt * (jet * 5 - 0.105)));
        this.wet[i] = wet;
        const growth = (this.fuel[i] - heat) * (1 - wet * 0.93) * 0.16;
        const diffusion = (neighbours - heat) * (1 - wet) * 0.18;
        const nextHeat = Math.max(0, Math.min(this.fuel[i], heat + dt * (growth + diffusion - jet * 2.55)));
        this.next[i] = nextHeat;
        remaining += nextHeat;
      }
    }
    const previous = this.current;
    this.current = this.next;
    this.next = previous;
    return Math.max(0, Math.min(1, 1 - remaining / this.totalFuel));
  }
}
