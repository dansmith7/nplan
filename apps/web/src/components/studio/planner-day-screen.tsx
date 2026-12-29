import * as React from "react";
import type { DailyCardInput, PlannerDailyCard } from "@/hooks/use-planner-daily-card";

const emptyCard = (day: string): DailyCardInput => ({
  day,
  had_workout: null,
  workout_type: null,
  workout_minutes: null,
  activity_note: null,
  had_sex: null,
  alcohol_units: null,
  cigarettes: null,
  ate_junk_food: null,
  weight_kg: null,
  note: null,
});

type NumericField = "workout_minutes" | "alcohol_units" | "cigarettes" | "weight_kg";

export function JournalContextFields({
  day, card, onSave,
}: {
  day: string;
  card: PlannerDailyCard | null | undefined;
  onSave: (draft: DailyCardInput) => void;
}) {
  const [draft, setDraft] = React.useState<DailyCardInput>(() => {
    if (!card) return emptyCard(day);
    const { id: _id, ...fields } = card;
    return fields;
  });
  const set = <K extends keyof DailyCardInput>(key: K, value: DailyCardInput[K]) =>
    setDraft((current) => ({
      ...current,
      [key]: value,
      ...((key === "workout_type" || key === "workout_minutes") && value ? { had_workout: true } : {}),
    }));

  const numeric = (key: NumericField) => ({
    value: draft[key] ?? "",
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      const value = event.target.value;
      set(key, value === "" ? null : Number(value));
    },
  });
  const hasExtras = [
    draft.activity_note, draft.had_sex, draft.ate_junk_food, draft.alcohol_units, draft.cigarettes,
  ].some((value) => value !== null);
  const hasContent = Boolean(card) || Object.entries(draft).some(([field, value]) => field !== "day" && value !== null);

  return (
    <form className="journal-entry-form" id="journal-entry-form" onSubmit={(event) => {
      event.preventDefault();
      if (hasContent) onSave(draft);
    }}>
      <label>Заметка о дне
        <textarea rows={3} value={draft.note ?? ""}
          placeholder="Что хочется запомнить?"
          onChange={(event) => set("note", event.target.value || null)} />
      </label>
      <label>Была тренировка
        <select value={draft.had_workout == null ? (draft.workout_type || draft.workout_minutes ? "true" : "") : String(draft.had_workout)}
          onChange={(event) => {
            const answer = event.target.value;
            setDraft((current) => ({
              ...current, had_workout: answer === "" ? null : answer === "true",
              ...(answer !== "true" ? { workout_type: null, workout_minutes: null } : {}),
            }));
          }}>
          <option value="">Не отмечено</option>
          <option value="true">Да</option>
          <option value="false">Нет</option>
        </select>
      </label>
      {draft.had_workout !== false && <div className="journal-input-pair">
        <label>Тренировка
          <input value={draft.workout_type ?? ""} placeholder="Зал, бег, йога"
            onChange={(event) => set("workout_type", event.target.value || null)} />
        </label>
        <label>Минуты тренировки
          <input type="number" min="1" max="600" inputMode="numeric" {...numeric("workout_minutes")} />
        </label>
      </div>}
      <label>Вес, кг
        <input type="number" min="20" max="400" step="0.1" inputMode="decimal" {...numeric("weight_kg")} />
      </label>
      <details className="journal-extra" open={hasExtras || undefined}>
        <summary>Привычки и активность</summary>
        <label>Другая активность
          <textarea rows={2} value={draft.activity_note ?? ""}
            onChange={(event) => set("activity_note", event.target.value || null)} />
        </label>
        <div className="journal-input-pair">
          {([["Близость", "had_sex"], ["Вредная еда", "ate_junk_food"]] as const).map(([label, key]) => (
            <label key={key}>{label}
              <select value={draft[key] === null ? "" : String(draft[key])}
                onChange={(event) => set(key, event.target.value === "" ? null : event.target.value === "true")}>
                <option value="">Не отмечено</option>
                <option value="true">Да</option>
                <option value="false">Нет</option>
              </select>
            </label>
          ))}
        </div>
        <div className="journal-input-pair">
          <label>Алкоголь, порций<input type="number" min="0" max="30" inputMode="numeric" {...numeric("alcohol_units")} /></label>
          <label>Сигареты, шт.<input type="number" min="0" max="100" inputMode="numeric" {...numeric("cigarettes")} /></label>
        </div>
      </details>
      {!hasContent && <p>Можно заполнить только одно поле.</p>}
    </form>
  );
}
