import type { NumericRange, Point2D } from "@zhiqiran/shared-types";

export interface FunctionSampleAnalysis {
  segments: Point2D[][];
  samplePoints: Point2D[];
  invalidRanges: NumericRange[];
  xIntercepts: Point2D[];
  yIntercept: Point2D | null;
  vertex: Point2D | null;
  yBounds: NumericRange | null;
}

export interface LimitEstimate {
  leftPoint: Point2D | null;
  rightPoint: Point2D | null;
  estimatedValue: number | null;
  neighborhood: NumericRange;
}

export interface FunctionFeaturePoint {
  point: Point2D;
  kind: "local_maximum" | "local_minimum" | "inflection";
}

export interface MonotonicInterval {
  range: NumericRange;
  trend: "increasing" | "decreasing" | "flat";
}

export interface ConcavityInterval {
  range: NumericRange;
  concavity: "up" | "down" | "flat";
}

export type RiemannSumMethod = "left" | "right" | "midpoint";

export interface RiemannRectangle {
  xStart: number;
  xEnd: number;
  sampleX: number;
  sampleY: number;
  area: number;
}

export interface RiemannSumResult {
  rectangles: RiemannRectangle[];
  approximateArea: number;
  referenceArea: number;
  step: number;
}

function clampSampleCount(sampleDensity: number): number {
  return Math.min(720, Math.max(120, Math.round(sampleDensity * 48)));
}

function interpolateZero(previous: Point2D, next: Point2D): Point2D {
  if (previous.y === next.y) {
    return previous;
  }

  const ratio = (0 - previous.y) / (next.y - previous.y);
  return {
    x: previous.x + (next.x - previous.x) * ratio,
    y: 0,
  };
}

function findApproxVertex(points: Point2D[]): Point2D | null {
  if (points.length < 3) {
    return null;
  }

  let bestPoint: Point2D | null = null;
  let bestScore = 0;

  for (let index = 1; index < points.length - 1; index += 1) {
    const previous = points[index - 1]!;
    const current = points[index]!;
    const next = points[index + 1]!;
    const leftSlope = current.y - previous.y;
    const rightSlope = next.y - current.y;
    const changedDirection =
      (leftSlope <= 0 && rightSlope >= 0) || (leftSlope >= 0 && rightSlope <= 0);

    if (!changedDirection) {
      continue;
    }

    const score = Math.abs(rightSlope - leftSlope);
    if (score > bestScore) {
      bestScore = score;
      bestPoint = current;
    }
  }

  return bestPoint;
}

function normalizeSign(value: number, epsilon = 1e-4): -1 | 0 | 1 {
  if (value > epsilon) {
    return 1;
  }
  if (value < -epsilon) {
    return -1;
  }
  return 0;
}

function clampSubdivisions(subdivisions: number): number {
  return Math.min(160, Math.max(1, Math.round(subdivisions)));
}

function sampleMidpoint(range: NumericRange): number {
  return (range[0] + range[1]) / 2;
}

export function analyzeFunctionSamples(
  evaluate: (x: number) => number | null,
  xRange: NumericRange,
  sampleDensity: number,
): FunctionSampleAnalysis {
  const [xMin, xMax] = xRange;
  const sampleCount = clampSampleCount(sampleDensity);
  const step = (xMax - xMin) / sampleCount;
  const segments: Point2D[][] = [];
  const samplePoints: Point2D[] = [];
  const invalidRanges: NumericRange[] = [];
  const xIntercepts: Point2D[] = [];
  let currentSegment: Point2D[] = [];
  let previousValid: Point2D | null = null;
  let invalidStart: number | null = null;
  let yMin = Number.POSITIVE_INFINITY;
  let yMax = Number.NEGATIVE_INFINITY;

  for (let index = 0; index <= sampleCount; index += 1) {
    const x = xMin + step * index;
    const y = evaluate(x);

    if (y === null) {
      if (currentSegment.length > 1) {
        segments.push(currentSegment);
      }
      currentSegment = [];
      previousValid = null;
      if (invalidStart === null) {
        invalidStart = x;
      }
      continue;
    }

    if (invalidStart !== null) {
      invalidRanges.push([invalidStart, x]);
      invalidStart = null;
    }

    const point = { x, y };
    currentSegment.push(point);
    samplePoints.push(point);
    yMin = Math.min(yMin, y);
    yMax = Math.max(yMax, y);

    if (previousValid) {
      const touchesZero = previousValid.y === 0 || point.y === 0;
      const crossesZero =
        (previousValid.y < 0 && point.y > 0) || (previousValid.y > 0 && point.y < 0);

      if ((touchesZero || crossesZero) && xIntercepts.length < 8) {
        xIntercepts.push(interpolateZero(previousValid, point));
      }
    }

    previousValid = point;
  }

  if (currentSegment.length > 1) {
    segments.push(currentSegment);
  }

  if (invalidStart !== null) {
    invalidRanges.push([invalidStart, xMax]);
  }

  const yInterceptValue = xMin <= 0 && xMax >= 0 ? evaluate(0) : null;

  return {
    segments,
    samplePoints,
    invalidRanges,
    xIntercepts,
    yIntercept: yInterceptValue === null ? null : { x: 0, y: yInterceptValue },
    vertex: findApproxVertex(samplePoints),
    yBounds:
      samplePoints.length === 0 || !Number.isFinite(yMin) || !Number.isFinite(yMax)
        ? null
        : [yMin, yMax],
  };
}

export function approximateDerivative(
  evaluate: (x: number) => number | null,
  x: number,
  step = 0.02,
): number | null {
  const safeStep = Math.max(Math.abs(step), 1e-4);
  const leftValue = evaluate(x - safeStep);
  const rightValue = evaluate(x + safeStep);

  if (leftValue !== null && rightValue !== null) {
    return (rightValue - leftValue) / (safeStep * 2);
  }

  const centerValue = evaluate(x);
  if (centerValue === null) {
    return null;
  }

  if (rightValue !== null) {
    return (rightValue - centerValue) / safeStep;
  }

  if (leftValue !== null) {
    return (centerValue - leftValue) / safeStep;
  }

  return null;
}

export function approximateSecondDerivative(
  evaluate: (x: number) => number | null,
  x: number,
  step = 0.04,
): number | null {
  const safeStep = Math.max(Math.abs(step), 1e-4);
  const leftValue = evaluate(x - safeStep);
  const centerValue = evaluate(x);
  const rightValue = evaluate(x + safeStep);

  if (leftValue === null || centerValue === null || rightValue === null) {
    return null;
  }

  return (leftValue - 2 * centerValue + rightValue) / (safeStep * safeStep);
}

export function estimateLimitAtPoint(
  evaluate: (x: number) => number | null,
  targetX: number,
  neighborhoodRadius: number,
): LimitEstimate {
  const safeRadius = Math.max(Math.abs(neighborhoodRadius), 1e-4);
  const leftPoint = (() => {
    const y = evaluate(targetX - safeRadius);
    return y === null ? null : { x: targetX - safeRadius, y };
  })();
  const rightPoint = (() => {
    const y = evaluate(targetX + safeRadius);
    return y === null ? null : { x: targetX + safeRadius, y };
  })();
  const estimatedValue =
    leftPoint && rightPoint
      ? (leftPoint.y + rightPoint.y) / 2
      : leftPoint?.y ?? rightPoint?.y ?? null;

  return {
    leftPoint,
    rightPoint,
    estimatedValue,
    neighborhood: [targetX - safeRadius, targetX + safeRadius],
  };
}

export function findCriticalPoints(samplePoints: Point2D[]): FunctionFeaturePoint[] {
  const features: FunctionFeaturePoint[] = [];

  for (let index = 1; index < samplePoints.length - 1; index += 1) {
    const previous = samplePoints[index - 1]!;
    const current = samplePoints[index]!;
    const next = samplePoints[index + 1]!;
    const leftSlope = (current.y - previous.y) / Math.max(current.x - previous.x, 1e-6);
    const rightSlope = (next.y - current.y) / Math.max(next.x - current.x, 1e-6);
    const leftSign = normalizeSign(leftSlope);
    const rightSign = normalizeSign(rightSlope);

    if (leftSign > 0 && rightSign < 0) {
      features.push({ point: current, kind: "local_maximum" });
      continue;
    }

    if (leftSign < 0 && rightSign > 0) {
      features.push({ point: current, kind: "local_minimum" });
    }
  }

  return features;
}

export function findInflectionPoints(samplePoints: Point2D[]): FunctionFeaturePoint[] {
  const features: FunctionFeaturePoint[] = [];

  for (let index = 1; index < samplePoints.length - 1; index += 1) {
    const previous = samplePoints[index - 1]!;
    const current = samplePoints[index]!;
    const next = samplePoints[index + 1]!;
    const leftDx = Math.max(current.x - previous.x, 1e-6);
    const rightDx = Math.max(next.x - current.x, 1e-6);
    const leftSlope = (current.y - previous.y) / leftDx;
    const rightSlope = (next.y - current.y) / rightDx;
    const curvature = normalizeSign((rightSlope - leftSlope) / Math.max((leftDx + rightDx) / 2, 1e-6));
    const prevPrevious = samplePoints[index - 2];

    if (!prevPrevious) {
      continue;
    }

    const prevLeftDx = Math.max(previous.x - prevPrevious.x, 1e-6);
    const prevLeftSlope = (previous.y - prevPrevious.y) / prevLeftDx;
    const prevCurvature = normalizeSign((leftSlope - prevLeftSlope) / Math.max((prevLeftDx + leftDx) / 2, 1e-6));

    if (prevCurvature !== 0 && curvature !== 0 && prevCurvature !== curvature) {
      features.push({ point: current, kind: "inflection" });
    }
  }

  return features;
}

export function buildMonotonicIntervals(
  evaluate: (x: number) => number | null,
  xRange: NumericRange,
  criticalPoints: FunctionFeaturePoint[],
): MonotonicInterval[] {
  const sortedXValues = criticalPoints
    .map((feature) => feature.point.x)
    .filter((value, index, values) => index === 0 || Math.abs(value - values[index - 1]!) > 1e-3)
    .sort((left, right) => left - right);
  const boundaries = [xRange[0], ...sortedXValues, xRange[1]];
  const intervals: MonotonicInterval[] = [];

  for (let index = 0; index < boundaries.length - 1; index += 1) {
    const range: NumericRange = [boundaries[index]!, boundaries[index + 1]!];
    if (range[1] - range[0] <= 1e-3) {
      continue;
    }

    const sampleX = sampleMidpoint(range);
    const slope = approximateDerivative(evaluate, sampleX, (range[1] - range[0]) / 12);
    const sign = slope === null ? 0 : normalizeSign(slope);
    intervals.push({
      range,
      trend: sign > 0 ? "increasing" : sign < 0 ? "decreasing" : "flat",
    });
  }

  return intervals;
}

export function buildConcavityIntervals(
  evaluate: (x: number) => number | null,
  xRange: NumericRange,
  inflectionPoints: FunctionFeaturePoint[],
): ConcavityInterval[] {
  const sortedXValues = inflectionPoints
    .map((feature) => feature.point.x)
    .filter((value, index, values) => index === 0 || Math.abs(value - values[index - 1]!) > 1e-3)
    .sort((left, right) => left - right);
  const boundaries = [xRange[0], ...sortedXValues, xRange[1]];
  const intervals: ConcavityInterval[] = [];

  for (let index = 0; index < boundaries.length - 1; index += 1) {
    const range: NumericRange = [boundaries[index]!, boundaries[index + 1]!];
    if (range[1] - range[0] <= 1e-3) {
      continue;
    }

    const sampleX = sampleMidpoint(range);
    const curvature = approximateSecondDerivative(evaluate, sampleX, (range[1] - range[0]) / 10);
    const sign = curvature === null ? 0 : normalizeSign(curvature);
    intervals.push({
      range,
      concavity: sign > 0 ? "up" : sign < 0 ? "down" : "flat",
    });
  }

  return intervals;
}

export function computeRiemannSum(
  evaluate: (x: number) => number | null,
  interval: NumericRange,
  subdivisions: number,
  method: RiemannSumMethod,
): RiemannSumResult {
  const sortedInterval: NumericRange =
    interval[0] <= interval[1] ? [interval[0], interval[1]] : [interval[1], interval[0]];
  const count = clampSubdivisions(subdivisions);
  const step = (sortedInterval[1] - sortedInterval[0]) / count;
  const rectangles: RiemannRectangle[] = [];
  let approximateArea = 0;

  for (let index = 0; index < count; index += 1) {
    const xStart = sortedInterval[0] + index * step;
    const xEnd = xStart + step;
    const sampleX =
      method === "left" ? xStart : method === "right" ? xEnd : xStart + step / 2;
    const sampleY = evaluate(sampleX) ?? 0;
    const area = sampleY * step;
    rectangles.push({ xStart, xEnd, sampleX, sampleY, area });
    approximateArea += area;
  }

  return {
    rectangles,
    approximateArea,
    referenceArea: estimateIntegralReference(evaluate, sortedInterval),
    step,
  };
}

export function estimateIntegralReference(
  evaluate: (x: number) => number | null,
  interval: NumericRange,
  subdivisions = 720,
): number {
  const count = clampSubdivisions(subdivisions);
  const [start, end] = interval[0] <= interval[1] ? interval : [interval[1], interval[0]];
  const step = (end - start) / count;
  let total = 0;

  for (let index = 0; index < count; index += 1) {
    const midpoint = start + (index + 0.5) * step;
    const value = evaluate(midpoint);
    if (value !== null) {
      total += value * step;
    }
  }

  return total;
}
