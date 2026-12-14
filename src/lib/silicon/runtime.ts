export const siliconStops = [
  { name: 'Wafer', readout: '300 mm · Thin-film surface', position: .08 },
  { name: 'Die', readout: 'One die · Lithography grid', position: .34 },
  { name: 'Interconnects', readout: 'Metal layers · Interconnects and vias', position: .61 },
  { name: 'Transistors', readout: 'Device layer · Signal and validation', position: .91 },
] as const;

export type ClockPhase = 'idle' | 'boost' | 'throttle' | 'stable';

export interface SiliconFrame {
  progress: number;
  diving: boolean;
  phase: ClockPhase;
  heat: number;
  clock: number;
  pointer: { x: number; y: number; surface: 'die' | 'lab' } | null;
}

export const siliconFrames = new WeakMap<HTMLElement, SiliconFrame>();

export function siliconScale(progress: number) {
  const level = Math.min(3, Math.floor(progress * 4));
  const within = Math.min(1, Math.max(0, progress * 4 - level));
  return { level, within, magnification: Math.pow(10, within) };
}
