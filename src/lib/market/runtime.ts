export type MarketTrend = 'steady' | 'rally' | 'selloff';

export interface MarketFrame {
  active: boolean;
  gate: number;
  trend: MarketTrend;
  shorted: boolean;
  drop: number;
  burnAt: number;
}

export const markets = new WeakMap<HTMLElement, MarketFrame>();
