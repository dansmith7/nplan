import * as React from "react";
import { ChevronRight, MoonStar, Plus } from "lucide-react";
import type { PlannerSleepEntry } from "@/hooks/use-planner-sleep-entries";
import { dayScore, estimatedSleepMinutes, sleepIndex, sleepIndexWeights } from "./planner-sleep-index";
import { reportMetrics } from "./planner-journal-entries";
import "./planner-sleep-screen.css";
import "./planner-sleep-chart.css";

const todayKey = () => { const now = new Date(); return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10); };
function durationLabel(minutes: number) { return String(Math.floor(minutes / 60)) + " ч " + String(minutes % 60).padStart(2, "0") + " мин"; }
function shortDuration(minutes: number) { return String(Math.floor(minutes / 60)) + "ч " + String(minutes % 60).padStart(2, "0") + "м"; }
function dateFromOffset(offset: number) { const date = new Date(); date.setHours(12, 0, 0, 0); date.setDate(date.getDate() + offset); return date.toISOString().slice(0, 10); }
function weekday(date: string) { return new Intl.DateTimeFormat("ru-RU", { weekday: "short" }).format(new Date(date + "T12:00:00")).slice(0, 2).toUpperCase(); }
export function PlannerSleepHistory({ entries, onEdit }: {
  entries: PlannerSleepEntry[];
  onEdit: (day: string, kind: "sleep" | "report") => void;
}) {
  const sorted = entries;
  const today = entries.find((entry) => entry.date === todayKey());
  const week = React.useMemo(() => Array.from({ length: 7 }, (_, index) => dateFromOffset(index - 6)), []);
  const weeklyEntries = week.map((date) => entries.find((entry) => entry.date === date));
  const weeklyScores = weeklyEntries.map((entry) => entry ? sleepIndex(entry, sorted) : null);
  const recent = sorted.slice(0, 7);
  const average = recent.length ? Math.round(recent.reduce((sum, entry) => sum + estimatedSleepMinutes(entry), 0) / recent.length) : null;
  const current = today ?? sorted[0]; const currentIndex = current ? sleepIndex(current, sorted) : null;
  const latestReported = sorted.find((entry) => entry.dayReport);
  const advice = !current ? "Первая запись займёт меньше минуты — завтра будет с чем сравнить."
    : estimatedSleepMinutes(current) < 420 ? "Сегодня меньше 7 часов. Это мягкий ориентир для взрослых, а не диагноз."
    : (current.awakenings ?? 0) >= 3 ? "Было несколько пробуждений. Просто отметь это и посмотри на картину за неделю."
    : "Ритм выглядит ровным. Смотри на динамику, а не на один идеальный балл.";
  return <section className="sleep-screen">
    <section className="sleep-index-card"><div className="sleep-index-copy"><span>ИНДЕКС СНА</span><strong>{currentIndex ?? "—"}</strong><p>{current ? "за последнюю отмеченную ночь" : "появится после первой записи"}</p></div>
      <div className="sleep-week-chart" aria-label="Индекс сна за неделю">
        <div className="sleep-chart-plot">
          <div className="sleep-chart-grid" aria-hidden="true"><i /><i /><i /></div>
          <svg className="sleep-chart-line" viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true">
            {weeklyScores.slice(1).map((score, index) => {
              const previous = weeklyScores[index] ?? null;
              if (score === null || previous === null) return null;
              return <line key={week[index + 1]} x1={(index / 6) * 600} y1={100 - previous} x2={((index + 1) / 6) * 600} y2={100 - score} />;
            })}
          </svg>
          {weeklyScores.map((score, index) => {
            const isToday = week[index] === todayKey();
            return score === null ? null : <div className={"sleep-chart-point " + (isToday ? "today" : "")} key={week[index]} style={{ left: String((index / 6) * 100) + "%", bottom: String(score) + "%" }}><b>{score}</b><i /></div>;
          })}
        </div>
        <div className="sleep-chart-labels">{week.map((date) => <span key={date}>{weekday(date)}</span>)}</div>
      </div></section>
    <section className="sleep-stat-grid">
      <article><span>ДЛИТЕЛЬНОСТЬ ПО ЗАПИСИ</span><strong>{current ? shortDuration(estimatedSleepMinutes(current)) : "—"}</strong><p>{current ? current.bedtime + " — " + current.wakeTime : "отметь время сна и подъёма"}</p></article>
      <article><span>СРЕДНЕЕ ЗА НЕДЕЛЮ</span><strong>{average ? shortDuration(average) : "—"}</strong><p>{recent.length ? "по " + String(recent.length) + " ночам" : "появится после записей"}</p></article>
      <article><span>ПРОБУЖДЕНИЯ</span><strong>{current?.awakenings ?? "—"}</strong><p>{current?.awakenings != null ? "за последнюю ночь" : "можно пропустить"}</p></article>
      <article className="sleep-mood-card"><span>ИНДЕКС ДНЯ</span><strong>{latestReported?.dayReport ? String(dayScore(latestReported.dayReport)) : "—"}</strong><p>{latestReported?.dayReport ? "за " + new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short" }).format(new Date(latestReported.date + "T12:00:00")) : "появится после оценки дня"}</p></article>
    </section>
    {latestReported?.dayReport ? <section className="sleep-day-scale"><header><div><span>КАК ПРОШЁЛ ДЕНЬ ПОСЛЕ СНА</span><h2>{new Intl.DateTimeFormat("ru-RU", { weekday: "long", day: "numeric", month: "long" }).format(new Date(latestReported.date + "T12:00:00"))}</h2></div><p>Индекс дня <strong>{dayScore(latestReported.dayReport)}/100</strong></p></header><div className="sleep-metric-grid">{reportMetrics.map((metric) => { const value = latestReported.dayReport![metric.key]; return <article key={metric.key}><div><span>{metric.label}</span><strong>{value}</strong></div><div className="sleep-meter"><i style={{ width: String(value * 10) + "%" }} /></div><footer><small>{metric.low}</small><small>{metric.high}</small></footer></article>; })}</div></section> : null}
    <section className="sleep-insight"><MoonStar size={18} /><div><span>НАБЛЮДЕНИЕ</span><p>{advice}</p></div><ChevronRight size={17} aria-hidden="true" /></section>
    <section className="sleep-history"><header><div><span>БАЗА НАБЛЮДЕНИЙ</span><h2>Ночи</h2></div><p>{entries.length ? String(entries.length) + " записей" : "без серий и давления"}</p></header>
      {sorted.length ? <div className="sleep-list">{sorted.map((entry) => <article key={entry.id}><b>{sleepIndex(entry, sorted)}</b><button onClick={() => onEdit(entry.date, "sleep")}><strong>{entry.date === todayKey() ? "Сегодня" : new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" }).format(new Date(entry.date + "T12:00:00"))}</strong><span>{entry.bedtime} — {entry.wakeTime} · {entry.awakenings == null ? "пробуждения не отмечены" : entry.awakenings + " пробужд."}</span></button><div><strong>{durationLabel(estimatedSleepMinutes(entry))}</strong></div><button className="sleep-rate-day" onClick={() => onEdit(entry.date, "report")}>{entry.dayReport ? `День ${dayScore(entry.dayReport)}/100` : "Оценить день"}</button></article>)}</div>
        : <button className="sleep-empty" onClick={() => onEdit(todayKey(), "sleep")}><Plus size={19} /><span><strong>Отметить первую ночь</strong>Достаточно времени отбоя и подъёма.</span></button>}
    </section>
    <p className="sleep-method-note">Индекс сна учитывает длительность ({sleepIndexWeights.duration}%), пробуждения ({sleepIndexWeights.awakenings}%) и регулярность отбоя ({sleepIndexWeights.timing}%). Регулярность сравниваем с предыдущими 14 днями. Серия ночей короче 7 часов снижает балл. Индекс дня считается отдельно.</p>
  </section>;
}
