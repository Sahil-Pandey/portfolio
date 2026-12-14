import { FIELD_HEIGHT, FIELD_WIDTH } from './field';
import type { FirefightFrame } from './runtime';

// This small canvas doubles as a deterministic, readable fallback when WebGL is unavailable.
export function drawIncident(context: CanvasRenderingContext2D, frame: FirefightFrame, time: number, reduced: boolean) {
  const { width, height } = context.canvas;
  context.clearRect(0, 0, width, height);
  const active = frame.state === 'active';
  const resolved = frame.state === 'resolved';
  const cleared = reduced ? 1 : (time * 1000 - frame.resolvedAt) / 740;
  const gpu = frame.board.hasAttribute('data-fire-gpu');
  const heat = frame.field.heat;
  const wave = reduced ? 1 : time * 1.3;

  for (let rack = 0; rack < 8; rack++) {
    const z = rack / 7;
    const scale = 0.34 + z * 0.66;
    const rackWidth = width * (0.032 + scale * 0.12);
    for (const side of [-1, 1]) {
      const left = width * (0.5 + side * (0.14 + 0.24 * z)) - rackWidth / 2;
      const top = height * (0.35 - z * 0.26);
      const tall = height * (0.22 + z * 0.66);
      context.fillStyle = 'rgba(10, 13, 15, 0.78)';
      context.fillRect(left, top, rackWidth, tall);
      context.strokeStyle = 'rgba(122, 135, 142, .23)';
      context.strokeRect(left, top, rackWidth, tall);
      for (let shelf = 0; shelf < 16; shelf++) {
        const y = top + (shelf + 1) * tall / 17;
        context.fillStyle = '#56606c38';
        context.fillRect(left + rackWidth * 0.06, y, rackWidth * 0.88, 1);
        for (let light = 0; light < 4; light++) {
          const x = left + (light + 1) * rackWidth / 5;
          const hx = Math.max(0, Math.min(FIELD_WIDTH - 1, Math.floor(x / width * FIELD_WIDTH)));
          const amount = heat[Math.floor((0.63 + shelf / 64) * FIELD_HEIGHT) * FIELD_WIDTH + hx];
          const hot = active && amount > 0.17 && Math.sin(wave - z * 4 - shelf * 0.31) > -0.72;
          const green = resolved && cleared >= (1 - z) * .65 + shelf * .018;
          context.fillStyle = green ? '#a2ef79' : hot || resolved ? '#ff562e' : '#395e50';
          context.globalAlpha = hot || resolved ? 0.92 : 0.7;
          context.fillRect(x, y, Math.max(1, 2.8 * scale), Math.max(0.8, 2.1 * scale));
        }
      }
    }
  }
  context.globalAlpha = 1;

  if (!active || gpu) return;
  const cellWidth = width / FIELD_WIDTH;
  const cellHeight = height / FIELD_HEIGHT;
  for (let y = 0; y < FIELD_HEIGHT; y++) {
    for (let x = 0; x < FIELD_WIDTH; x++) {
      const fuel = heat[y * FIELD_WIDTH + x];
      if (fuel < 0.08) continue;
      const flicker = reduced ? 1 : 0.86 + 0.14 * Math.sin(time * 7 + x * 3 + y);
      const tall = cellHeight * (1.5 + 2.9 * fuel) * flicker;
      const left = x * cellWidth;
      const top = (y + 1) * cellHeight - tall;
      const gradient = context.createLinearGradient(0, top, 0, top + tall);
      gradient.addColorStop(0, '#ff5a1600');
      gradient.addColorStop(0.48, 'rgba(255, 91, 35, ' + (fuel * 0.39) + ')');
      gradient.addColorStop(1, 'rgba(255, 194, 86, ' + (fuel * 0.61) + ')');
      context.fillStyle = gradient;
      context.fillRect(left - cellWidth * .3, top, cellWidth * 1.6, tall);
    }
  }
  if (!frame.spray) return;
  const endX = frame.spray.x * width;
  const endY = frame.spray.y * height;
  context.strokeStyle = '#9cddf9ad';
  context.lineWidth = reduced ? 3 : 2;
  for (let i = 0; i < (reduced ? 1 : 4); i++) {
    context.beginPath();
    context.moveTo(width * 0.72, height * 0.72);
    context.quadraticCurveTo(width * 0.46, endY - height * (0.14 + i * 0.026), endX, endY + i * 4);
    context.stroke();
  }
}
