import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Slider from "@radix-ui/react-slider";
import { Check, Crosshair, Moon, Smile, Trash2, X, Zap } from "lucide-react";
import type { PlannerSleepEntry, SleepReport } from "@/hooks/use-planner-sleep-entries";
import { dayScore, sleepDurationMinutes, sleepIndexBreakdown, sleepIndexWeights } from "./planner-sleep-index";
import { JournalSleepTime } from "./planner-sleep-time";
import "./planner-forms.css";
import "./planner-journal-inputs.css";

export const reportMetrics = [
  { key: "energy", icon: Zap, label: "Энергия", low: "Нет сил", high: "Много сил" },
  { key: "mood", icon: Smile, label: "Настроение", low: "Тяжело", high: "Хорошо" },
  { key: "clarity", icon: Crosshair, label: "Ясность", low: "Туманно", high: "Собранно" },
  { key: "sleepiness", icon: Moon, label: "Сонливость", low: "Бодро", high: "Клонит в сон" },
] as const;

export function journalDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours === 0 ? `${rest} мин` : `${hours} ч${rest ? ` ${rest} мин` : ""}`;
}

export function JournalEntryDialog({
  title, date, isSaving, saved, canSave, error, onClose, children,
}: {
  title: string;
  date: string;
  isSaving: boolean;
  saved: boolean;
  canSave: boolean;
  error: string | null;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(true);
  const [trigger] = React.useState(() => document.activeElement);
  React.useEffect(() => { if (saved) setOpen(false); }, [saved]);
  return (
    <Dialog.Root open={open} onOpenChange={(next) => {
      if (!next && !isSaving) setOpen(false);
    }}>
      <Dialog.Portal>
        <Dialog.Overlay className="journal-dialog-overlay" />
        <Dialog.Content className="journal-dialog"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true });
            if (!open) onClose();
          }}>
          <div className="journal-dialog-heading">
            <div>
              <Dialog.Description>{date}</Dialog.Description>
              <Dialog.Title>{title}</Dialog.Title>
            </div>
            <Dialog.Close asChild>
              <button className="journal-icon" type="button" aria-label="Закрыть" disabled={isSaving}><X size={20} /></button>
            </Dialog.Close>
          </div>
          <fieldset className="journal-form-body" disabled={isSaving} inert={isSaving}>{children}</fieldset>
          {error && <p className="journal-error" role="alert">{error}</p>}
          <div className="journal-dialog-actions">
            <Dialog.Close asChild><button className="journal-secondary" type="button" disabled={isSaving}>Отмена</button></Dialog.Close>
            <button type="submit" form="journal-entry-form" className="journal-primary" disabled={isSaving || !canSave}>
              <Check size={17} /> {isSaving ? "Сохраняем…" : "Сохранить запись"}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function JournalSleepFields({
  day, entry, history, onSave, onDelete,
}: {
  day: string;
  history: PlannerSleepEntry[];
  entry?: PlannerSleepEntry;
  onSave: (entry: PlannerSleepEntry) => void;
  onDelete?: () => void;
}) {
  const [times, setTimes] = React.useState(() => ({
    bedtime: entry?.bedtime ?? "",
    wakeTime: entry?.wakeTime ?? "",
  }));
  const { bedtime, wakeTime } = times;
  const [triedSave, setTriedSave] = React.useState(false);
  const [awakenings, setAwakenings] = React.useState(entry?.awakenings?.toString() ?? "");
  const [awakeInput, setAwakeInput] = React.useState(entry?.awakeMinutes?.toString() ?? "");
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const sameTime = Boolean(bedtime && bedtime === wakeTime);
  const duration = bedtime && wakeTime && !sameTime ? sleepDurationMinutes(bedtime, wakeTime) : null;
  const awakeMinutes = awakeInput === "" ? null : Number(awakeInput);
  const draft = {
    id: entry?.id ?? "", date: day, bedtime, wakeTime,
    awakenings: awakenings === "" ? null : Number(awakenings), awakeMinutes,
  };
  const validAwake = awakeMinutes === null || (duration !== null && Number.isInteger(awakeMinutes) && awakeMinutes >= 0 && awakeMinutes <= duration);
  const preview = duration && validAwake ? sleepIndexBreakdown(draft, history) : null;

  return (
    <form className="journal-entry-form" id="journal-entry-form" onSubmit={(event) => {
      event.preventDefault();
      if (!bedtime || !wakeTime || sameTime || !validAwake) {
        setTriedSave(true);
        return;
      }
      onSave(draft);
    }}>
      <p>Ночь записывается на дату подъёма.</p>
      <JournalSleepTime values={times} onChange={(field, value) => setTimes((current) => ({ ...current, [field]: value }))} />
      {triedSave && (!bedtime || !wakeTime) && <p className="journal-error" role="alert">Укажи время отбоя и подъёма.</p>}
      {sameTime && <p className="journal-error" role="alert">Укажи разное время отбоя и подъёма.</p>}
      <div className="journal-duration" aria-live="polite">
        <span>{awakeMinutes === null ? "Между отбоем и подъёмом" : "Примерно спал"}</span>
        <strong>{preview ? journalDuration(preview.minutes) : "—"}</strong>
      </div>
      <details className="journal-extra" open={entry?.awakenings != null || entry?.awakeMinutes != null || undefined}>
        <summary>Пробуждения и бодрствование</summary>
        <div className="journal-night-details">
          <label>Сколько раз просыпался?
            <input type="number" min="0" max="20" inputMode="numeric" value={awakenings} onChange={(event) => setAwakenings(event.target.value)} />
          </label>
          <label>Засыпание и бодрствование, мин
            <input type="number" min="0" max={duration ?? undefined} step="1" inputMode="numeric"
              value={awakeInput} onChange={(event) => setAwakeInput(event.target.value)} />
          </label>
        </div>
      </details>
      {!validAwake && duration !== null && <p className="journal-error" role="alert">Проверь минуты бодрствования. Они не могут превышать время между отбоем и подъёмом.</p>}
      {preview && (
        <details className="journal-extra">
          <summary>Индекс сна · {preview.total}/100</summary>
          <p>Длительность {Math.round(preview.duration)}/{sleepIndexWeights.duration} · Пробуждения {preview.awakenings ?? "—"}/{sleepIndexWeights.awakenings} · Регулярность {preview.timing == null ? "—" : Math.round(preview.timing)}/{sleepIndexWeights.timing}</p>
          <p>{preview.deviation === null ? "Для регулярности нужны пять записей за предыдущие 14 дней." :
            Math.round(preview.deviation) === 0 ? "Отбой совпадает с обычным временем." :
              `Отбой на ${journalDuration(Math.round(Math.abs(preview.deviation)))} ${preview.deviation > 0 ? "позже" : "раньше"} обычного.`}</p>
          {preview.available < 100 && <p>Базовый индекс приведён к 100 по доступным показателям.</p>}
          {preview.shortNights.penalty > 0 && <p>−{preview.shortNights.penalty.toFixed(1)} за серию коротких ночей.</p>}
        </details>
      )}
      {onDelete && (
        <div className="journal-remove">
          {confirmDelete ? (
            <><span>Удалить эту ночь? Оценка дня останется в этом браузере.</span>
              <button type="button" onClick={onDelete}>Удалить</button>
              <button type="button" onClick={() => setConfirmDelete(false)}>Оставить</button></>
          ) : <button type="button" onClick={() => setConfirmDelete(true)}><Trash2 size={15} />Удалить запись о сне</button>}
        </div>
      )}
    </form>
  );
}

function JournalMetricSlider({
  metric, score, onChange,
}: {
  metric: (typeof reportMetrics)[number];
  score: number | undefined;
  onChange: (value: number) => void;
}) {
  const labelId = React.useId();
  const Icon = metric.icon;
  const tone = score === undefined ? "empty" : score >= 8 ? "bright" : score >= 5 ? "soft" : score >= 3 ? "gray" : "faint";
  const drag = React.useRef<{ id: number; left: number; width: number } | null>(null);

  // Radix owns the integer score. Only the visual position follows fractional movement.
  const finishDrag = (event: React.PointerEvent<HTMLSpanElement>) => {
    if (event.pointerId !== drag.current?.id) return;
    drag.current = null;
    event.currentTarget.style.removeProperty("--drag-position");
    delete event.currentTarget.dataset.dragging;
  };

  return (
    <div className="journal-metric" data-metric={metric.key} data-tone={tone} data-set={score !== undefined}>
      <div className="journal-metric-heading">
        <span id={labelId}><Icon size={17} strokeWidth={1.8} aria-hidden="true" />{metric.label}</span>
        <span className="journal-metric-number" aria-hidden="true">{score ?? "—"}<small>/10</small></span>
      </div>
      <Slider.Root min={0} max={10} step={1} value={[score ?? 5]} className="journal-metric-slider"
        onValueChange={([value]) => { if (value !== undefined) onChange(value); }}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) {
            event.preventDefault();
            return;
          }
          const { left, width } = event.currentTarget.getBoundingClientRect();
          drag.current = { id: event.pointerId, left, width };
          if (score === undefined) onChange(5);
        }}
        onPointerMove={(event) => {
          if (event.pointerId !== drag.current?.id) return;
          const { left, width } = drag.current;
          const fraction = Math.min(1, Math.max(0, (event.clientX - left) / width));
          event.currentTarget.dataset.dragging = "true";
          event.currentTarget.style.setProperty("--drag-position", `${fraction * 100}%`);
        }}
        onPointerUp={finishDrag} onPointerCancel={finishDrag} onLostPointerCapture={finishDrag}>
        <Slider.Track className="journal-metric-track">
          <Slider.Range className="journal-metric-range" />
        </Slider.Track>
        <Slider.Thumb className="journal-metric-thumb" aria-labelledby={labelId}
          aria-valuetext={score === undefined ? "Не отмечено" : `${score} из 10`}
          onKeyDown={(event) => {
            if (event.key === " " || event.key === "Enter") {
              event.preventDefault();
              if (score === undefined) onChange(5);
            }
          }} />
      </Slider.Root>
      <div className="journal-metric-endpoints" aria-hidden="true"><span>{metric.low}</span><span>{metric.high}</span></div>
    </div>
  );
}

export function JournalReportFields({
  initial, localOnly, onSave,
}: {
  initial?: SleepReport;
  localOnly: boolean;
  onSave: (report: SleepReport) => void;
}) {
  const [draft, setDraft] = React.useState<Partial<SleepReport>>(() => initial ?? {});
  const [triedSave, setTriedSave] = React.useState(false);
  const { energy, mood, clarity, sleepiness } = draft;
  const report = energy !== undefined && mood !== undefined && clarity !== undefined && sleepiness !== undefined
    ? { energy, mood, clarity, sleepiness }
    : null;

  return (
    <form className="journal-entry-form" id="journal-entry-form" onSubmit={(event) => {
      event.preventDefault();
      if (report) {
        onSave(report);
      } else {
        setTriedSave(true);
        event.currentTarget.querySelector<HTMLElement>('[data-set="false"] [role="slider"]')?.focus();
      }
    }}>
      {localOnly && <p>Оценка сохранится в этом браузере. Добавь сон за этот день для синхронизации.</p>}
      <div className="journal-report-grid">
        {reportMetrics.map((metric) => (
          <JournalMetricSlider key={metric.key} metric={metric} score={draft[metric.key]}
            onChange={(value) => setDraft((current) => ({ ...current, [metric.key]: value }))} />
        ))}
      </div>
      {triedSave && !report && <p className="journal-error" role="alert">Отметь все четыре показателя.</p>}
      {report && <div className="journal-duration"><span>Индекс дня</span><strong>{dayScore(report)} / 100</strong></div>}
    </form>
  );
}
