export const candleHeights = [
  12, 15, 13, 19, 22, 18, 25, 29, 27, 21, 24, 30,
  38, 34, 39, 44, 48, 43, 53, 59, 54, 56, 67, 73,
] as const;

export const isUpCandle = (index: number) => index === 0 || candleHeights[index] >= candleHeights[index - 1];
