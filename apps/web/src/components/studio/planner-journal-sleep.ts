import * as React from "react";
import {
  usePlannerSleepEntries,
  type PlannerSleepEntry as Entry,
} from "@/hooks/use-planner-sleep-entries";

import { readDayReport } from "@/lib/planner-report";

const entriesKey = "nplan-sleep-entries";

function readEntries(): Entry[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(entriesKey) ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is Partial<Entry> => Boolean(item && typeof item === "object"))
      .filter((item) => Boolean(item.id && item.date && item.bedtime && item.wakeTime))
      .map((item) => ({ id: item.id as string, date: item.date as string, bedtime: item.bedtime as string, wakeTime: item.wakeTime as string,
        awakenings: typeof item.awakenings === "number" ? item.awakenings : null,
        awakeMinutes: typeof item.awakeMinutes === "number" ? item.awakeMinutes : null,
        dayReport: readDayReport(item.dayReport) }));
  } catch { return []; }
}

export function useJournalSleep() {
  const store = usePlannerSleepEntries();
  const imported = React.useRef(false);
  React.useEffect(() => {
    if (imported.current || !store.data) return;
    imported.current = true;
    const remoteDays = new Set(store.data.map((entry) => entry.date));
    const missing = readEntries().filter((entry) => !remoteDays.has(entry.date));
    if (missing.length) {
      void Promise.all(missing.map((entry) => store.save.mutateAsync({ entry, report: entry.dayReport })))
        .then(() => localStorage.removeItem(entriesKey))
        .catch(() => { /* Keep the browser records for the next visit. */ });
    }
  }, [store.data, store.save]);
  return store;
}
