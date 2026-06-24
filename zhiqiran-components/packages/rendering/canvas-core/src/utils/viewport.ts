import type { NumericRange, Point2D } from "@zhiqiran/shared-types";

export function clampRange([start, end]: NumericRange): NumericRange {
  if (start === end) {
    return [start - 1, end + 1];
  }

  return start < end ? [start, end] : [end, start];
}

export function formatTickValue(value: number): string {
  if (Number.isInteger(value)) {
    return String(value);
  }

  return value.toFixed(2).replace(/\.00$/, "").replace(/0$/, "");
}

export function createRangeValues([min, max]: NumericRange, step: number): number[] {
  if (step <= 0) {
    return [];
  }

  const first = Math.ceil(min / step) * step;
  const values: number[] = [];
  for (let current = first; current <= max + step / 2; current += step) {
    values.push(Number(current.toFixed(6)));
  }

  return values;
}

export function distance(a: Point2D, b: Point2D): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}
