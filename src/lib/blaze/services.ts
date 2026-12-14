export const blazeServices = [
  { id: 'checkout-api', baseline: 84 },
  { id: 'search', baseline: 61 },
  { id: 'payments', baseline: 97 },
  { id: 'auth', baseline: 42 },
  { id: 'listings', baseline: 73 },
] as const;

export const blazeLines = {
  ready: '“Racks are burning. Grab the hose.”',
  armed: '“Tap a burning rack — I’ll hit it.”',
  armedMouse: '“Aim with the mouse and hold to spray — or click a rack.”',
  mid: '“Good pressure. Sweep the racks.”',
  last: '“One more. Hold it.”',
  win: '“Eight quiet seconds. I’ll take it.”',
  demo: '“No time to wait — I’ve got this one.”',
} as const;
