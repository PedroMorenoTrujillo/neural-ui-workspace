import type { NeuVirtualListKey, NeuVirtualListRange } from './neu-virtual-list.types';

export interface NeuVirtualWindow {
  readonly itemSize: number;
  readonly visible: NeuVirtualListRange;
  readonly render: NeuVirtualListRange;
  readonly topSpacer: number;
  readonly bottomSpacer: number;
}

export function keyToken(key: NeuVirtualListKey): string {
  if (typeof key === 'string') return `s:${key.length}:${key}`;
  if (Object.is(key, -0)) return 'n:-0';
  return `n:${String(key)}`;
}

export function duplicateVirtualListKeys<T, K extends NeuVirtualListKey>(
  items: readonly T[],
  itemKey: (item: T) => K,
): ReadonlySet<string> {
  const seen = new Set<string>();
  const duplicate = new Set<string>();
  for (const item of items) {
    const token = keyToken(itemKey(item));
    if (seen.has(token)) duplicate.add(token);
    else seen.add(token);
  }
  return duplicate;
}

export function projectVirtualWindow(options: {
  readonly scrollTop: number;
  readonly viewportHeight: number;
  readonly itemSize: number;
  readonly itemCount: number;
  readonly overscan: number;
}): NeuVirtualWindow {
  const finite = (value: number, fallback: number) => Number.isFinite(value) ? value : fallback;
  const count = Math.max(0, Math.floor(finite(options.itemCount, 0)));
  const size = options.itemSize > 0 && Number.isFinite(options.itemSize) ? options.itemSize : 1;
  const height = Math.max(0, finite(options.viewportHeight, 0));
  const top = Math.max(0, Math.min(finite(options.scrollTop, 0), Math.max(0, count * size - height)));
  const overscan = Math.min(
    Math.max(0, Math.floor(finite(options.overscan, 0))),
    Math.max(1, Math.ceil(height / size) * 2),
  );
  const start = Math.min(count, Math.floor(top / size));
  const end = Math.min(count, Math.max(start, Math.ceil((top + height) / size)));
  const renderStart = Math.max(0, start - overscan);
  const renderEnd = Math.min(count, end + overscan);
  return {
    itemSize: size,
    visible: { start, end },
    render: { start: renderStart, end: renderEnd },
    topSpacer: renderStart * size,
    bottomSpacer: (count - renderEnd) * size,
  };
}

export function projectMeasuredVirtualWindow(
  offsets: readonly number[], scrollTop: number, height: number, estimate: number,
): NeuVirtualWindow {
  const count = offsets.length - 1;
  const total = offsets[count];
  const top = Math.max(0, Math.min(scrollTop, total - height));
  // Find the first offset reaching the boundary. The last visible row ends at
  // the bottom boundary, while a row starting exactly there is excluded.
  const lowerBound = (boundary: number, inclusive: boolean) => {
    let low = 0;
    let high = count;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (offsets[mid] < boundary || (inclusive && offsets[mid] === boundary)) low = mid + 1;
      else high = mid;
    }
    return low;
  };
  const start = top >= total ? count : Math.max(0, lowerBound(top, true) - 1);
  const end = Math.max(start, lowerBound(top + Math.max(0, height), false));
  const renderStart = Math.max(0, start - 2);
  const renderEnd = Math.min(count, end + 2);
  return {
    itemSize: estimate,
    visible: { start, end },
    render: { start: renderStart, end: renderEnd },
    topSpacer: offsets[renderStart],
    bottomSpacer: total - offsets[renderEnd],
  };
}
