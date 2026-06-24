export function nowIsoString() {
  return new Date().toISOString();
}

export function measureDurationMs(startTime: number) {
  return Number((performance.now() - startTime).toFixed(1));
}
