export const blazeServices = [
  { id: 'checkout-api', baseline: 84 },
  { id: 'search', baseline: 61 },
  { id: 'payments', baseline: 97 },
  { id: 'auth', baseline: 42 },
  { id: 'listings', baseline: 73 },
] as const;

export const blazeLines = {
  ready: '“Water’s ready. Aim at the hot racks.”',
  mid: '“Good pressure. Sweep the racks.”',
  last: '“One more. Hold it.”',
  win: '“Eight quiet seconds. I’ll take it.”',
  demo: '“Watch the racks. I’ve got this one.”',
} as const;
