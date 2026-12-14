/** Procedural top-metal texture for the die's image-processing block, with seeded defects baked in. */

export const defects = [
  { kind: 'VOID', confidence: 0.97, u: 0.3, v: 0.4 },
  { kind: 'BRIDGE', confidence: 0.91, u: 0.68, v: 0.63 },
  { kind: 'OPEN', confidence: 0.88, u: 0.5, v: 0.82 },
] as const;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function paintCircuit(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = rng(7);
  const S = size;

  ctx.fillStyle = '#0c1413';
  ctx.fillRect(0, 0, S, S);
  // Faint standard-cell rows.
  ctx.fillStyle = '#111d1b';
  for (let y = 0; y < S; y += S / 32) ctx.fillRect(0, y, S, S / 64);

  // Manhattan traces on two metal layers.
  const layer = (color: string, width: number, count: number, horizontalFirst: boolean) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'square';
    for (let i = 0; i < count; i++) {
      let x = Math.round(rand() * 40) / 40 * S;
      let y = Math.round(rand() * 40) / 40 * S;
      ctx.beginPath();
      ctx.moveTo(x, y);
      let horizontal = horizontalFirst;
      const turns = 2 + Math.floor(rand() * 4);
      for (let t = 0; t < turns; t++) {
        const step = (Math.round(rand() * 10) - 5) / 40 * S;
        if (horizontal) x = Math.min(S, Math.max(0, x + step)); else y = Math.min(S, Math.max(0, y + step));
        ctx.lineTo(x, y);
        horizontal = !horizontal;
      }
      ctx.stroke();
      ctx.fillStyle = '#9fd8de';
      ctx.fillRect(x - width, y - width, width * 2, width * 2);
    }
  };
  layer('#3d6d73', S / 170, 90, true);
  layer('#6fa9b1', S / 230, 70, false);

  // Pads around the edge.
  ctx.fillStyle = '#8f7a3e';
  for (let i = 1; i < 16; i++) {
    const p = (i / 16) * S;
    ctx.fillRect(p - 4, 4, 8, 10);
    ctx.fillRect(p - 4, S - 14, 8, 10);
  }

  // Defect sites: draw clean traces first, then the defect.
  const at = (u: number, v: number) => ({ x: u * S, y: v * S });
  ctx.strokeStyle = '#7fbcc4';
  ctx.lineWidth = S / 120;
  // VOID on a horizontal trace.
  let d = at(defects[0].u, defects[0].v);
  ctx.beginPath(); ctx.moveTo(d.x - S * 0.14, d.y); ctx.lineTo(d.x + S * 0.14, d.y); ctx.stroke();
  ctx.fillStyle = '#020403';
  ctx.beginPath(); ctx.arc(d.x, d.y, S * 0.014, 0, Math.PI * 2); ctx.fill();
  // BRIDGE between two vertical traces.
  d = at(defects[1].u, defects[1].v);
  ctx.beginPath(); ctx.moveTo(d.x - S * 0.02, d.y - S * 0.1); ctx.lineTo(d.x - S * 0.02, d.y + S * 0.1); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(d.x + S * 0.02, d.y - S * 0.1); ctx.lineTo(d.x + S * 0.02, d.y + S * 0.1); ctx.stroke();
  ctx.fillStyle = '#d9fbff';
  ctx.fillRect(d.x - S * 0.022, d.y - S * 0.008, S * 0.044, S * 0.016);
  // OPEN: a gap in a horizontal trace.
  d = at(defects[2].u, defects[2].v);
  ctx.beginPath(); ctx.moveTo(d.x - S * 0.18, d.y); ctx.lineTo(d.x + S * 0.18, d.y); ctx.stroke();
  ctx.fillStyle = '#0c1413';
  ctx.fillRect(d.x - S * 0.012, d.y - S * 0.012, S * 0.024, S * 0.024);

  return canvas;
}
