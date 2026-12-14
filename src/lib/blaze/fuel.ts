/** Fuel-buffer helpers. No three.js here, so the game logic can load without it. */
export const FUEL_W = 96;
export const FUEL_H = 54;

/** Write a soft elliptical blob into the fuel buffer (uv, y up). */
export function addFuelBlob(fuel: Uint8Array, cx: number, cy: number, rx: number, ry: number, amount: number) {
  if (amount <= 0) return;
  const x0 = Math.max(0, Math.floor((cx - rx * 1.6) * FUEL_W));
  const x1 = Math.min(FUEL_W - 1, Math.ceil((cx + rx * 1.6) * FUEL_W));
  const y0 = Math.max(0, Math.floor((cy - ry * 1.6) * FUEL_H));
  const y1 = Math.min(FUEL_H - 1, Math.ceil((cy + ry * 1.6) * FUEL_H));
  for (let y = y0; y <= y1; y++) {
    const dy = ((y + 0.5) / FUEL_H - cy) / ry;
    for (let x = x0; x <= x1; x++) {
      const dx = ((x + 0.5) / FUEL_W - cx) / rx;
      const v = Math.exp(-(dx * dx + dy * dy) * 1.6) * amount;
      const i = y * FUEL_W + x;
      const next = fuel[i] + v * 255;
      fuel[i] = next > 255 ? 255 : next;
    }
  }
}

/** A feathered band of fuel along the bottom edge (no hard cut line). */
export function addFloorFuel(fuel: Uint8Array, amount: number, time: number, height = 0.12) {
  if (amount <= 0) return;
  for (let y = 0; y < FUEL_H; y++) {
    const v = (y + 0.5) / FUEL_H;
    const fall = 1 - Math.min(1, v / height);
    if (fall <= 0) break;
    for (let x = 0; x < FUEL_W; x++) {
      const u = x / FUEL_W;
      const wave = 0.55 + 0.45 * Math.max(Math.sin(u * 23 + time * 0.9), Math.sin(u * 9.7 - time * 0.5 + 1.3));
      const i = y * FUEL_W + x;
      const next = fuel[i] + fall * fall * wave * amount * 255;
      fuel[i] = next > 255 ? 255 : next;
    }
  }
}
