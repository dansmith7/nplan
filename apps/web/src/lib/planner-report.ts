const metrics = ["energy", "mood", "clarity", "sleepiness"] as const;
type Metric = (typeof metrics)[number];
export type SleepReport = Record<Metric, number>;

// Existing NPlan clients and the shared JSON constraint expect 1–10.
// Preserve exact zeroes separately until all readers support the new scale.
export function storeReport(report: SleepReport) {
  const zeroMetrics = metrics.filter((key) => report[key] === 0);
  if (!zeroMetrics.length) return report;
  const stored = { ...report, zeroMetrics };
  for (const key of zeroMetrics) stored[key] = 1;
  return stored;
}

export function readDayReport(value: unknown): SleepReport | undefined {
  if (!value || typeof value !== "object") return undefined;
  const source = value as Partial<SleepReport> & { zeroMetrics?: unknown };
  const report = {} as SleepReport;
  for (const key of metrics) {
    const score = source[key];
    if (typeof score !== "number" || !Number.isInteger(score) || score < 0 || score > 10) return undefined;
    const wasZero = score === 1 && Array.isArray(source.zeroMetrics) && source.zeroMetrics.includes(key);
    report[key] = wasZero ? 0 : score;
  }
  return report;
}
