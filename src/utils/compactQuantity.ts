/** Display only: full quantities remain intact in storage and accessible labels. */
export const compactQuantity = (value: number): string => {
  const magnitude = Math.abs(value);
  const divisor = magnitude >= 1_000_000 ? 1_000_000 : magnitude >= 1_000 ? 1_000 : 1;
  const suffix = divisor === 1_000_000 ? 'M' : divisor === 1_000 ? 'k' : '';
  return `${Number((value / divisor).toFixed(1))}${suffix}`;
};