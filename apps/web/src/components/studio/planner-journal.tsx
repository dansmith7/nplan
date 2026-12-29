import * as React from "react";
import {
  ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, LayoutGrid,
  ListOrdered, MoonStar, NotebookPen, Plus, Sun,
} from "lucide-react";
import { usePlannerDailyCard, type DailyCardInput } from "@/hooks/use-planner-daily-card";
import { usePlannerDailyCards } from "@/hooks/use-planner-daily-cards";
import { useSupabaseSession } from "@/hooks/use-supabase-session";
import type { PlannerSleepEntry, SleepReport } from "@/hooks/use-planner-sleep-entries";
import { JournalContextFields } from "./planner-day-screen";
import {
  JournalEntryDialog, JournalReportFields, JournalSleepFields, journalDuration, reportMetrics,
} from "./planner-journal-entries";
import { readDayReport } from "@/lib/planner-report";
import { useJournalSleep } from "./planner-journal-sleep";
import { PlannerSleepHistory } from "./planner-sleep-screen";
import { dayScore, sleepIndex, estimatedSleepMinutes } from "./planner-sleep-index";
import "./planner-journal.css";

const dateLabel = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" });
const weekday = new Intl.DateTimeFormat("ru-RU", { weekday: "long" });
const shortWeekday = new Intl.DateTimeFormat("ru-RU", { weekday: "short" });
const fullDay = new Intl.DateTimeFormat("ru-RU", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const toDate = (day: string) => new Date(`${day}T12:00:00`);
const viewKey = "nplan:preview:journal-view";
type View = "overview" | "guided";
const entryKinds = {
  sleep: { title: "Сон", icon: MoonStar, add: "Добавить сон", edit: "Изменить сон" },
  context: { title: "Заметка и активность", icon: NotebookPen, add: "Записать о дне", edit: "Изменить заметку" },
  report: { title: "Самочувствие", icon: Sun, add: "Оценить день", edit: "Изменить оценку дня" },
} as const;
type EntryKind = keyof typeof entryKinds;
const entryOrder = ["sleep", "context", "report"] as const;

function readLocalReport(userId: string | undefined, day: string) {
  if (!userId) return undefined;
  try {
    return readDayReport(JSON.parse(localStorage.getItem(reportKey(userId, day)) ?? "null"));
  } catch {
    return undefined;
  }
}

function reportKey(userId: string, day: string) {
  return `nplan:preview:day-report:${userId}:${day}`;
}

export function JournalHeading<T extends string>({
  active, views, onChange,
}: {
  active: T;
  views: { id: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <header className="journal-preview-heading">
      <div>
        <h1>Журнал</h1>
        <p>Записи по дням, расписание и наблюдения.</p>
      </div>
      <nav className="journal-segment journal-view-select" aria-label="Виды журнала"
        style={{ "--active-index": views.findIndex(({ id }) => id === active) } as React.CSSProperties}>
        {views.map(({ id, label }) => (
          <button type="button" key={id} aria-current={active === id ? "page" : undefined} onClick={() => onChange(id)}>{label}</button>
        ))}
      </nav>
    </header>
  );
}

export function JournalDateStrip({
  day, today, dates, weekLabel, weekly, hasEvents, onDayChange, onWeekChange,
}: {
  day: string;
  today: string;
  dates: string[];
  weekLabel: string;
  weekly: boolean;
  hasEvents: (day: string) => boolean;
  onDayChange: (day: string) => void;
  onWeekChange: (offset: number) => void;
}) {
  return (
    <section className="journal-date-strip" aria-label="Дата журнала">
      <div className="journal-strip-toolbar">
        <div className="journal-strip-period">
          <CalendarDays size={17} aria-hidden="true" />
          <span>{weekLabel}</span>
        </div>
        <div className="journal-strip-controls">
          <button type="button" className="journal-icon" aria-label="Предыдущая неделя" onClick={() => onWeekChange(-1)}><ChevronLeft size={18} /></button>
          <button type="button" className="journal-secondary" onClick={() => onDayChange(today)}>Сегодня</button>
          <button type="button" className="journal-icon" aria-label="Следующая неделя" onClick={() => onWeekChange(1)}><ChevronRight size={18} /></button>
          <input type="date" aria-label="Перейти к дате" title="Перейти к дате" value={day}
            onChange={(event) => {
              if (event.target.value) onDayChange(event.target.value);
            }} />
        </div>
      </div>
      <div className="journal-strip-days" aria-label={weekly ? "Дни расписания" : "Даты записей"}>
        {dates.map((date) => (
          <button type="button" key={date} aria-label={fullDay.format(toDate(date))}
            aria-pressed={date === day} data-today={date === today}
            onClick={() => onDayChange(date)}>
            <span>{shortWeekday.format(toDate(date))}</span>
            <strong>{toDate(date).getDate()}</strong>
            <i data-events={hasEvents(date)} title={hasEvents(date) ? "Есть события" : undefined} />
          </button>
        ))}
      </div>
    </section>
  );
}

function useJournalDayEntries(day: string) {
  const { session } = useSupabaseSession();
  const userId = session?.user.id;
  const sleep = useJournalSleep();
  const daily = usePlannerDailyCard(day);
  const entries = sleep.data ?? [];
  const night = entries.find((entry) => entry.date === day);
  const localReport = readLocalReport(userId, day);
  return { day, userId, sleep, daily, entries, night, localReport, report: night?.dayReport ?? localReport };
}

function JournalEntryEditor({
  kind, data, onClose, onSaved,
}: {
  kind: EntryKind;
  data: ReturnType<typeof useJournalDayEntries>;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const { day, userId, sleep, daily, night, report, localReport } = data;
  const query = kind === "context" ? daily : sleep;
  const canSave = !query.isLoading && !query.isError;
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const writeLocal = (value: SleepReport) => {
    if (!userId) throw new Error("Session required");
    localStorage.setItem(reportKey(userId, day), JSON.stringify(value));
  };
  const clearLocal = () => {
    if (!userId) return;
    try { localStorage.removeItem(reportKey(userId, day)); } catch { /* The synced value takes precedence. */ }
  };
  const submit = async (action: () => Promise<unknown>, message: string) => {
    if (saving || !canSave) return;
    setSaving(true);
    setError(null);
    try {
      await action();
      setSaved(true);
      onSaved(message);
    } catch {
      setError("Не удалось сохранить изменение. Попробуй ещё раз.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <JournalEntryDialog title={entryKinds[kind].title} date={fullDay.format(toDate(day))}
      isSaving={saving} saved={saved} error={error} canSave={canSave} onClose={onClose}>
      {query.isLoading && <p className="journal-entry-message" role="status">Загружаем запись…</p>}
      {query.isError && (
        <div className="journal-entry-message">
          <p>Запись не загрузилась.</p>
          <button type="button" className="journal-secondary" disabled={query.isFetching}
            onClick={() => void query.refetch()}>Повторить</button>
        </div>
      )}
      {canSave && kind === "sleep" && (
        <JournalSleepFields history={data.entries} day={day} entry={night} onSave={(entry: PlannerSleepEntry) => void submit(async () => {
          await sleep.save.mutateAsync({ entry, edit: Boolean(night), report: localReport });
          if (!night && localReport) clearLocal();
        }, "Сон записан.")}
        onDelete={night && (() => void submit(async () => {
          if (report) writeLocal(report);
          await sleep.remove.mutateAsync(night.id);
        }, "Запись о сне удалена."))} />
      )}
      {canSave && kind === "report" && (
        <JournalReportFields initial={report} localOnly={!night} onSave={(value) => void submit(async () => {
          if (night) {
            await sleep.saveDay.mutateAsync({ id: night.id, report: value });
            clearLocal();
          } else {
            writeLocal(value);
          }
        }, "Самочувствие записано.")} />
      )}
      {canSave && kind === "context" && (
        <JournalContextFields day={day} card={daily.data} onSave={(value: DailyCardInput) => void submit(
          () => daily.save.mutateAsync(value), "Заметка о дне записана."
        )} />
      )}
    </JournalEntryDialog>
  );
}

export function PlannerQuickEntries({ today, getToday }: { today: string; getToday: () => string }) {
  const [editing, setEditing] = React.useState<{ kind: EntryKind; day: string }>();
  const [announcement, setAnnouncement] = React.useState("");
  const data = useJournalDayEntries(editing?.day ?? today);
  const recorded = { sleep: Boolean(data.night), context: Boolean(data.daily.data), report: Boolean(data.report) };

  return (
    <section className="planner-quick-entries" aria-label="Быстрые записи за сегодня">
      {entryOrder.map((kind) => {
        const { icon: Icon, add, edit } = entryKinds[kind];
        return (
          <button className="planner-quick-entry" data-kind={kind} key={kind} type="button" aria-haspopup="dialog"
            onClick={() => { setAnnouncement(""); setEditing({ kind, day: getToday() }); }}>
            <span className="planner-quick-icon" aria-hidden="true">
              <Icon size={17} strokeWidth={1.7} />
              {recorded[kind] && <Check className="planner-quick-mark" size={11} strokeWidth={2.2} />}
            </span>
            <span className="planner-quick-label">{recorded[kind] ? edit : add}</span>
          </button>
        );
      })}
      <span className="sr-only" role="status">{announcement}</span>
      {editing && (
        <JournalEntryEditor kind={editing.kind} data={data} onClose={() => setEditing(undefined)} onSaved={setAnnouncement} />
      )}
    </section>
  );
}

export function PlannerJournalDay({
  day, today, agendaSummary, openWeek, onDayChange,
}: {
  day: string;
  today: string;
  onDayChange: (day: string) => void;
  agendaSummary: string;
  openWeek: () => void;
}) {
  const data = useJournalDayEntries(day);
  const { sleep, daily, entries, night, report } = data;
  const [view, setView] = React.useState<View>(() => {
    try {
      return localStorage.getItem(viewKey) === "guided" ? "guided" : "overview";
    } catch { return "overview"; }
  });
  const [step, setStep] = React.useState(0);
  const [editing, setEditing] = React.useState<EntryKind>();
  const [announcement, setAnnouncement] = React.useState("");

  const selectView = (value: View) => {
    setView(value);
    try { localStorage.setItem(viewKey, value); } catch { /* The current view is still usable. */ }
  };

  const cards = [
    {
      id: "sleep", ...entryKinds.sleep, time: "Утро", done: Boolean(night),
      value: night ? journalDuration(estimatedSleepMinutes(night)) : entryKinds.sleep.add,
      detail: night ? `${night.bedtime} — ${night.wakeTime} · индекс сна ${sleepIndex(night, entries)}/100`
        : "Время отбоя и подъёма.",
      pending: sleep.isLoading, error: sleep.isError, retry: sleep.refetch,
    },
    {
      id: "context", ...entryKinds.context, time: "В течение дня", done: Boolean(daily.data),
      value: daily.data ? daily.data.note || daily.data.workout_type || "Есть отметки" : entryKinds.context.add,
      detail: daily.data ? [
        daily.data.note && daily.data.workout_type,
        daily.data.workout_minutes !== null ? `${daily.data.workout_minutes} мин` : null,
        daily.data.weight_kg !== null ? `${daily.data.weight_kg} кг` : null,
      ].filter(Boolean).join(" · ") || "Заметка и отметки сохранены."
        : "Что запомнилось, тренировка, привычки.",
      pending: daily.isLoading, error: daily.isError, retry: daily.refetch,
    },
    {
      id: "report", ...entryKinds.report, time: "Итог дня", done: Boolean(report),
      value: report ? `${dayScore(report)} / 100` : entryKinds.report.add,
      detail: report ? reportMetrics.map(({ key, label }) => `${label} ${report[key]}`).join(" · ")
        : "Энергия, настроение, ясность и сонливость.",
      pending: sleep.isLoading, error: sleep.isError, retry: sleep.refetch,
    },
  ] as const;
  const completed = cards.filter(({ done }) => done).length;
  const isFuture = day > today;
  const visibleCards = view === "guided" ? [cards[step]!] : cards;

  return (
    <div className="journal-day">
      <header className="journal-day-lead">
        <div key={day} className="journal-date-title">
          <span>{day === today ? `Сегодня, ${weekday.format(toDate(day))}` : weekday.format(toDate(day))}</span>
          <h2>{dateLabel.format(toDate(day))}</h2>
        </div>
        {isFuture ? (
          <div className="journal-future">Записи откроются в этот день.</div>
        ) : (
          <div className="journal-progress">
            <div className="journal-progress-copy"><span>Записи дня</span><strong>{completed} из {cards.length}</strong></div>
            <div className="journal-progress-track" aria-hidden="true">
              {cards.map(({ id, done }) => <i key={id} data-done={done} />)}
            </div>
          </div>
        )}
      </header>

      {!isFuture && (
        <>
          <div className="journal-day-toolbar">
            <h3>Записать день</h3>
            <div className="journal-segment journal-format" role="group" aria-label="Подача записи"
              style={{ "--active-index": view === "overview" ? 0 : 1 } as React.CSSProperties}>
              <button type="button" aria-pressed={view === "overview"} onClick={() => selectView("overview")}><LayoutGrid size={15} /> Обзор</button>
              <button type="button" aria-pressed={view === "guided"} onClick={() => selectView("guided")}><ListOrdered size={16} /> По шагам</button>
            </div>
          </div>
          {view === "guided" && (
            <nav className="journal-steps" aria-label="Шаги записи">
              {cards.map(({ id, title, done, icon: Icon }, index) => (
                <button key={id} type="button" aria-current={step === index ? "step" : undefined} onClick={() => setStep(index)}>
                  {done ? <Check size={16} /> : <Icon size={16} />}<span>{title}</span>
                </button>
              ))}
            </nav>
          )}
          <div className="journal-cards" data-view={view} key={`${day}-${view}-${view === "guided" ? step : ""}`}>
            {visibleCards.map(({ id, title, time, icon: Icon, done, value, detail, pending, error: loadError, retry }) => (
              <article className="journal-card" data-kind={id} key={id}>
                <div className="journal-card-top">
                  <div className="journal-symbol"><Icon size={20} strokeWidth={1.7} /></div>
                  <span>{time}</span>
                  {done && <Check size={16} className="journal-card-check" aria-label="Записано" />}
                </div>
                <h4>{title}</h4>
                {pending ? <p className="journal-card-summary">Загружаем запись…</p> : loadError ? (
                  <div className="journal-card-summary">
                    <p>Запись не загрузилась.</p>
                    <button className="journal-secondary" type="button" onClick={() => void retry()}>Повторить</button>
                  </div>
                ) : (
                  <>
                    <div className="journal-card-summary" data-filled={done}>
                      {done && <strong title={value}>{value}</strong>}
                      <p>{detail}</p>
                    </div>
                    <button className="journal-card-action" type="button" aria-label={done ? `Изменить: ${title}` : value}
                      aria-haspopup="dialog" onClick={() => setEditing(id)}>
                      {done ? "Изменить" : value}{done ? <ArrowRight size={15} /> : <Plus size={16} />}
                    </button>
                  </>
                )}
              </article>
            ))}
          </div>
          {view === "guided" && step < cards.length - 1 && (
            <button type="button" className="journal-next journal-secondary" onClick={() => setStep((value) => value + 1)}>
              Следующий шаг <ArrowRight size={16} />
            </button>
          )}
        </>
      )}

      <button type="button" className="journal-agenda-link" onClick={openWeek}>
        <CalendarDays size={19} />
        <span><strong>Расписание</strong><small>{agendaSummary}</small></span>
        <ArrowRight size={18} />
      </button>
      {entries.length > 0 && (
        <details className="journal-extra journal-history">
          <summary>История сна и график за неделю</summary>
          <PlannerSleepHistory entries={entries} onEdit={(date, kind) => {
            onDayChange(date);
            setEditing(kind);
          }} />
        </details>
      )}
      <span className="sr-only" role="status">{announcement}</span>

      {editing && (
        <JournalEntryEditor key={`${day}-${editing}`} kind={editing} data={data}
          onClose={() => setEditing(undefined)} onSaved={setAnnouncement} />
      )}
    </div>
  );
}

export function PlannerJournalWeek({
  dates, selected, onOpenDay,
}: {
  dates: string[];
  selected: string;
  onOpenDay: (day: string) => void;
}) {
  const { session } = useSupabaseSession();
  const sleep = useJournalSleep();
  const daily = usePlannerDailyCards(dates[0]!, dates.at(-1));
  const cardDays = new Set((daily.data ?? []).map(({ day }) => day));
  const nights = new Map((sleep.data ?? []).map((entry) => [entry.date, entry]));
  const rows = dates.map((day) => {
    const night = nights.get(day);
    return { day, night, report: night?.dayReport ?? readLocalReport(session?.user.id, day), card: cardDays.has(day) };
  });
  const minutes = rows.flatMap(({ night }) => night ? [estimatedSleepMinutes(night)] : []);
  const withRecords = rows.filter(({ night, report, card }) => night || report || card).length;

  return (
    <section className="journal-week-summary">
      <header>
        <div><h2>Записи недели</h2><p>{withRecords} из 7 дней с записями</p></div>
        {minutes.length > 0 && <div className="journal-week-mean"><span>Средний период сна</span>
          <strong>{journalDuration(Math.round(minutes.reduce((total, value) => total + value, 0) / minutes.length))}</strong>
        </div>}
      </header>
      {(sleep.isError || daily.isError) && (
        <button type="button" className="journal-secondary" onClick={() => void Promise.all([sleep.refetch(), daily.refetch()])}>
          Повторить загрузку записей
        </button>
      )}
      <div className="journal-week-records">
        {rows.map(({ day, night, report, card }) => (
          <button type="button" key={day} aria-label={`Открыть день: ${fullDay.format(toDate(day))}`}
            data-selected={day === selected} onClick={() => onOpenDay(day)}>
            <span>{shortWeekday.format(toDate(day))} <b>{toDate(day).getDate()}</b></span>
            {sleep.isLoading || daily.isLoading ? <small>Загрузка…</small> : (
              <div>
                {night && <small><MoonStar size={14} />{journalDuration(estimatedSleepMinutes(night))}</small>}
                {card && <small><NotebookPen size={14} />Заметка</small>}
                {report && <small><Sun size={14} />{dayScore(report)} / 100</small>}
                {!night && !card && !report && <small>—</small>}
              </div>
            )}
            <ArrowRight className="journal-week-arrow" size={15} />
          </button>
        ))}
      </div>
    </section>
  );
}
