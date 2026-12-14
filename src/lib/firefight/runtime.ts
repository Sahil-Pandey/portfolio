import type { FireField, Spray } from './field';

export type IncidentState = 'idle' | 'active' | 'resolved' | 'cleared';

export interface FirefightFrame {
  board: HTMLElement;
  field: FireField;
  state: IncidentState;
  spray: Spray | null;
  aim: Spray;
  progress: number;
  attempt: number;
  resolvedAt: number;
}

export const firefights = new WeakMap<HTMLElement, FirefightFrame>();
