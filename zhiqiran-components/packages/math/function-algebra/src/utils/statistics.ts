import type {
  DataPlotChartType,
  DataPoint,
  DataSeries,
  DistributionComparisonSeries,
  NumericRange,
} from "@zhiqiran/shared-types";

export interface HistogramBin {
  index: number;
  range: NumericRange;
  count: number;
  center: number;
}

export interface DistributionSummary {
  min: number;
  max: number;
  mean: number;
  median: number;
  q1: number;
  q3: number;
  iqr: number;
  outliers: number[];
}

export interface TrendLine {
  slope: number;
  intercept: number;
}

export function calculateMean(values: number[]): number | null {
  if (values.length === 0) {
    return null;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function calculateMedian(values: number[]): number | null {
  if (values.length === 0) {
    return null;
  }
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1]! + sorted[middle]!) / 2
    : sorted[middle]!;
}

function calculateQuantile(values: number[], ratio: number): number | null {
  if (values.length === 0) {
    return null;
  }
  const sorted = [...values].sort((left, right) => left - right);
  const position = (sorted.length - 1) * ratio;
  const baseIndex = Math.floor(position);
  const fraction = position - baseIndex;
  const lower = sorted[baseIndex]!;
  const upper = sorted[Math.min(sorted.length - 1, baseIndex + 1)]!;
  return lower + (upper - lower) * fraction;
}

export function summarizeDistribution(values: number[]): DistributionSummary | null {
  if (values.length === 0) {
    return null;
  }

  const sorted = [...values].sort((left, right) => left - right);
  const mean = calculateMean(sorted)!;
  const median = calculateMedian(sorted)!;
  const q1 = calculateQuantile(sorted, 0.25)!;
  const q3 = calculateQuantile(sorted, 0.75)!;
  const iqr = q3 - q1;
  const lowerFence = q1 - iqr * 1.5;
  const upperFence = q3 + iqr * 1.5;

  return {
    min: sorted[0]!,
    max: sorted[sorted.length - 1]!,
    mean,
    median,
    q1,
    q3,
    iqr,
    outliers: sorted.filter((value) => value < lowerFence || value > upperFence),
  };
}

export function buildHistogram(values: number[], binCount: number): HistogramBin[] {
  if (values.length === 0) {
    return [];
  }

  const safeBinCount = Math.max(1, Math.round(binCount));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(max - min, 1);
  const step = span / safeBinCount;

  return Array.from({ length: safeBinCount }, (_, index) => {
    const start = min + index * step;
    const end = index === safeBinCount - 1 ? max : start + step;
    const count = values.filter((value) =>
      index === safeBinCount - 1 ? value >= start && value <= end : value >= start && value < end,
    ).length;

    return {
      index,
      range: [start, end],
      count,
      center: start + step / 2,
    };
  });
}

export function calculateTrendLine(points: DataPoint[]): TrendLine | null {
  if (points.length < 2) {
    return null;
  }

  const sumX = points.reduce((total, point) => total + point.x, 0);
  const sumY = points.reduce((total, point) => total + point.y, 0);
  const sumXY = points.reduce((total, point) => total + point.x * point.y, 0);
  const sumXX = points.reduce((total, point) => total + point.x * point.x, 0);
  const denominator = points.length * sumXX - sumX * sumX;

  if (Math.abs(denominator) < 1e-6) {
    return null;
  }

  const slope = (points.length * sumXY - sumX * sumY) / denominator;
  const intercept = (sumY - slope * sumX) / points.length;
  return { slope, intercept };
}

export function derivePlotRange(
  series: DataSeries[],
  axis: "x" | "y",
  fallback: NumericRange,
): NumericRange {
  const values = series.flatMap((item) => item.points.map((point) => (axis === "x" ? point.x : point.y)));
  if (values.length === 0) {
    return fallback;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (Math.abs(max - min) < 1e-6) {
    return [min - 1, max + 1];
  }
  const padding = (max - min) * 0.16;
  return [min - padding, max + padding];
}

export function filterSeriesByRange(
  series: DataSeries[],
  filterRange: NumericRange | null,
): DataSeries[] {
  if (!filterRange) {
    return series;
  }

  return series.map((item) => ({
    ...item,
    points: item.points.filter((point) => point.x >= filterRange[0] && point.x <= filterRange[1]),
  }));
}

export function flattenSeriesValues(series: DataSeries[], axis: "x" | "y"): number[] {
  return series.flatMap((item) => item.points.map((point) => (axis === "x" ? point.x : point.y)));
}

export function toHistogramSeries(
  series: DataSeries[],
  binCount: number,
): Array<{ id: string; label: string; color: string; bins: HistogramBin[] }> {
  return series.map((item) => ({
    id: item.id,
    label: item.label,
    color: item.color,
    bins: buildHistogram(item.points.map((point) => point.y), binCount),
  }));
}

export function normalizeDistributionComparisons(
  primaryValues: number[],
  comparisonSeries: DistributionComparisonSeries[],
): DistributionComparisonSeries[] {
  if (comparisonSeries.length > 0) {
    return comparisonSeries;
  }

  return [
    {
      id: "primary",
      label: "样本 A",
      color: "#2563eb",
      values: primaryValues,
    },
  ];
}

export function inferChartBinCount(chartType: DataPlotChartType, preferredBinCount: number): number {
  return chartType === "histogram" ? Math.max(3, preferredBinCount) : preferredBinCount;
}
