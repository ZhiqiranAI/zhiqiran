export interface PlatformMetricRecord {
  name: string;
  value: number;
  unit?: string;
  tags?: Record<string, string | number | boolean | null | undefined>;
  timestamp: string;
}

const metricBuffer: PlatformMetricRecord[] = [];

export function recordPlatformMetric(input: Omit<PlatformMetricRecord, "timestamp">) {
  metricBuffer.push({
    ...input,
    timestamp: new Date().toISOString(),
  });
}

export function incrementPlatformCounter(
  name: string,
  value = 1,
  tags?: PlatformMetricRecord["tags"],
) {
  recordPlatformMetric({
    name,
    value,
    unit: "count",
    tags,
  });
}

export function recordPlatformDuration(
  name: string,
  value: number,
  tags?: PlatformMetricRecord["tags"],
) {
  recordPlatformMetric({
    name,
    value,
    unit: "ms",
    tags,
  });
}

export function getPlatformMetrics() {
  return [...metricBuffer];
}

export function clearPlatformMetrics() {
  metricBuffer.length = 0;
}
