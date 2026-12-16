export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededRand(seed: number, salt: number): () => number {
  return mulberry32((seed ^ (salt * 2654435761)) >>> 0);
}

export function formatCurrency(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = abs.toLocaleString('en-US');
  return amount < 0 ? `-$${formatted}` : `$${formatted}`;
}

export function formatBalance(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  const trimUnit = (val: number, unit: string) =>
    `${sign}$${Number(val.toFixed(2))} ${unit}`;

  if (abs >= 1_000_000_000_000) return trimUnit(abs / 1_000_000_000_000, 'T');
  if (abs >= 1_000_000_000) return trimUnit(abs / 1_000_000_000, 'B');
  if (abs >= 1_000_000) return trimUnit(abs / 1_000_000, 'M');
  return formatCurrency(amount);
}

export function formatCompactCurrency(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  if (abs >= 1_000_000_000_000)
    return `${sign}$${Number((abs / 1_000_000_000_000).toFixed(2))} T`;
  if (abs >= 1_000_000_000)
    return `${sign}$${Number((abs / 1_000_000_000).toFixed(2))} B`;
  if (abs >= 1_000_000)
    return `${sign}$${Number((abs / 1_000_000).toFixed(2))} M`;
  if (abs >= 10_000) return `${sign}$${(abs / 1_000).toFixed(1)} K`;
  return `${sign}$${Math.round(abs).toLocaleString('en-US')}`;
}

export function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
