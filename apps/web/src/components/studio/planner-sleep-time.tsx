import * as React from "react";
import { Clock3, Keyboard, MoonStar, Sunrise } from "lucide-react";

const sleepTimes = [
  { id: "bedtime", label: "Отбой", icon: MoonStar },
  { id: "wakeTime", label: "Подъём", icon: Sunrise },
] as const;
type TimeField = (typeof sleepTimes)[number]["id"];
type ClockPart = "hour" | "minute";

const hourPositions = Array.from({ length: 12 }, (_, slot) => slot);
const hourLabels = [
  ...hourPositions.map((slot) => ({ slot, value: slot || 12, radius: 40 })),
  ...hourPositions.map((slot) => ({ slot, value: slot ? slot + 12 : 0, radius: 26 })),
];
const minuteLabels = hourPositions.map((slot) => ({ slot, value: slot * 5, radius: 40 }));
const minuteTicks = Array.from({ length: 60 }, (_, minute) => minute).filter((minute) => minute % 5 !== 0);
const pad = (value: number) => String(value).padStart(2, "0");

function pointOnClock(turns: number, radius: number) {
  const angle = turns * Math.PI * 2;
  return { left: `${50 + Math.sin(angle) * radius}%`, top: `${50 - Math.cos(angle) * radius}%` };
}

// Keep angles continuous across 12 o'clock, including after several full turns.
function rotateHand(hand: HTMLElement, turns: number) {
  const previous = parseFloat(hand.style.rotate) || 0;
  hand.style.rotate = `${turns + Math.round(previous - turns)}turn`;
}

function ClockDial({
  part, value, onChange, onFinish,
}: {
  part: ClockPart;
  value: number | null;
  onChange: (value: number) => void;
  onFinish: () => void;
}) {
  const hand = React.useRef<HTMLElement>(null);
  const drag = React.useRef<{ pointerId: number; last: number } | null>(null);
  const isHour = part === "hour";
  const maximum = isHour ? 23 : 59;
  const labels = isHour ? hourLabels : minuteLabels;
  const turns = value === null ? 0 : isHour ? (value % 12) / 12 : value / 60;
  const radius = isHour && value !== null && (value === 0 || value > 12) ? 26 : 40;

  React.useLayoutEffect(() => {
    if (hand.current && (!drag.current || !hand.current.style.rotate)) rotateHand(hand.current, turns);
  }, [turns, part]);

  const finishDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    delete event.currentTarget.dataset.dragging;
    if (hand.current) rotateHand(hand.current, turns);
  };

  const readPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left - rect.width / 2;
    const y = event.clientY - rect.top - rect.height / 2;
    const distance = Math.hypot(x, y);
    if (distance < rect.width * 0.08) return null;
    const revolutions = (Math.atan2(x, -y) / (Math.PI * 2) + 1) % 1;
    if (!isHour) return { turns: revolutions, value: Math.round(revolutions * 60) % 60 };
    const slot = Math.round(revolutions * 12) % 12;
    // A small dead band prevents jitter between the two hour rings.
    const last = drag.current?.last;
    const margin = last === undefined ? 0 : last === 0 || last > 12 ? 3 : -3;
    const inner = distance < rect.width * 0.33 + margin;
    return { turns: revolutions, value: inner ? (slot ? slot + 12 : 0) : (slot || 12) };
  };

  return (
    <div className="journal-clock-dial" role="slider" tabIndex={0}
      aria-label={isHour ? "Часы на циферблате" : "Минуты на циферблате"}
      aria-valuemin={0} aria-valuemax={maximum} aria-valuenow={value ?? 0}
      aria-valuetext={value === null ? "Не выбрано" : `${pad(value)} ${isHour ? "ч" : "мин"}`}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        event.currentTarget.focus({ preventScroll: true });
        const next = readPointer(event);
        if (next === null) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { pointerId: event.pointerId, last: next.value };
        if (hand.current) rotateHand(hand.current, next.turns);
        onChange(next.value);
      }}
      onPointerMove={(event) => {
        if (drag.current?.pointerId !== event.pointerId) return;
        const next = readPointer(event);
        if (next === null) return;
        event.currentTarget.dataset.dragging = "true";
        if (hand.current) rotateHand(hand.current, next.turns);
        if (next.value === drag.current.last) return;
        drag.current.last = next.value;
        onChange(next.value);
      }}
      onPointerUp={(event) => {
        if (drag.current?.pointerId !== event.pointerId) return;
        const next = readPointer(event)?.value ?? drag.current.last;
        finishDrag(event);
        onChange(next);
        if (isHour) onFinish();
      }}
      onPointerCancel={finishDrag}
      onLostPointerCapture={finishDrag}
      onKeyDown={(event) => {
        const current = value ?? 0;
        const offsets: Record<string, number> = {
          ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5,
        };
        let next: number;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          if (value === null) onChange(0);
          if (isHour) onFinish();
          return;
        }
        if (event.key === "Home") next = 0;
        else if (event.key === "End") next = maximum;
        else if (offsets[event.key] !== undefined) next = Math.max(0, Math.min(maximum, current + offsets[event.key]!));
        else return;
        event.preventDefault();
        onChange(next);
      }}>
      <div className="journal-clock-rim" aria-hidden="true" />
      {isHour && <div className="journal-clock-inner" aria-hidden="true" />}
      {value !== null && (
        <i ref={hand} data-outer={isHour && radius === 40} className="journal-clock-hand" style={{ height: `${radius}%` }} aria-hidden="true">
          <i className="journal-clock-cap" />
        </i>
      )}
      <i className="journal-clock-hub" aria-hidden="true" />
      {!isHour && minuteTicks.map((minute) => (
        <i className="journal-clock-tick" key={minute} style={pointOnClock(minute / 60, 44)} aria-hidden="true" />
      ))}
      <div className="journal-clock-labels" key={part} aria-hidden="true">
        {labels.map(({ slot, value: label, radius: labelRadius }) => (
          <span className="journal-clock-number" key={label} data-clock-value={label}
            data-inner={labelRadius === 26} style={pointOnClock(slot / 12, labelRadius)}>
            {isHour && label !== 0 ? label : pad(label)}
          </span>
        ))}
      </div>
    </div>
  );
}

export function JournalSleepTime({
  values, onChange,
}: {
  values: Record<TimeField, string>;
  onChange: (field: TimeField, value: string) => void;
}) {
  const [field, setField] = React.useState<TimeField>("bedtime");
  const [part, setPart] = React.useState<ClockPart>("hour");
  const [manual, setManual] = React.useState(false);
  const time = values[field];
  const [hour = 0, minute = 0] = time ? time.split(":").map(Number) : [];
  const isHour = part === "hour";

  return (
    <div className="journal-sleep-time" data-time={field}>
      <div className="journal-time-fields">
        {sleepTimes.map(({ id, label, icon: Icon }) => manual ? (
          <label key={id}>{label}
            <input type="time" required value={values[id]} onChange={(event) => onChange(id, event.target.value)} />
          </label>
        ) : (
          <button type="button" className="journal-time-field" data-time={id} key={id}
            aria-label={`${label}: ${values[id] || "время не выбрано"}`} aria-pressed={field === id}
            onClick={() => { setField(id); setPart("hour"); }}>
            <Icon size={18} aria-hidden="true" />
            <span>{label}</span>
            <strong>{values[id] || "– – : – –"}</strong>
          </button>
        ))}
      </div>
      {!manual && (
        <div className="journal-clock-panel">
          <div className="journal-clock-parts" role="group" aria-label="Что выбрать на циферблате">
            <button type="button" aria-pressed={isHour} onClick={() => setPart("hour")}>Часы</button>
            <button type="button" aria-pressed={!isHour} disabled={!time} onClick={() => setPart("minute")}>Минуты</button>
          </div>
          <ClockDial part={part} value={time ? (isHour ? hour : minute) : null}
            onChange={(value) => onChange(field, isHour ? `${pad(value)}:${pad(minute)}` : `${pad(hour)}:${pad(value)}`)}
            onFinish={() => setPart("minute")} />
        </div>
      )}
      <button className="journal-clock-mode" type="button" onClick={() => setManual((current) => !current)}>
        {manual ? <Clock3 size={15} aria-hidden="true" /> : <Keyboard size={16} aria-hidden="true" />}
        {manual ? "Открыть циферблат" : "Ввести время вручную"}
      </button>
    </div>
  );
}
