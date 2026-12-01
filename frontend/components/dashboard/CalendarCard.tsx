"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

const DAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;

function startOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function startOfMonth(date: Date) {
  return startOfDay(new Date(date.getFullYear(), date.getMonth(), 1));
}

function addMonths(date: Date, amount: number) {
  return startOfMonth(new Date(date.getFullYear(), date.getMonth() + amount, 1));
}

function monthTitle(date: Date) {
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function buildMonthGrid(month: Date) {
  const first = startOfMonth(month);
  const startOffset = first.getDay();
  const gridStart = new Date(first);
  gridStart.setDate(first.getDate() - startOffset);

  return Array.from({ length: 42 }, (_, i) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + i);
    return startOfDay(date);
  });
}

export function CalendarCard() {
  const today = useMemo(() => startOfDay(new Date()), []);
  const [viewMonth, setViewMonth] = useState(() => startOfMonth(new Date()));
  const [selected, setSelected] = useState(() => startOfDay(new Date()));

  const days = useMemo(() => buildMonthGrid(viewMonth), [viewMonth]);
  const canGoPrevMonth =
    viewMonth.getFullYear() > today.getFullYear() ||
    (viewMonth.getFullYear() === today.getFullYear() &&
      viewMonth.getMonth() > today.getMonth());

  function selectDay(date: Date) {
    if (date < today) return;
    setSelected(date);
    setViewMonth(startOfMonth(date));
  }

  return (
    <section className="overflow-hidden rounded-[22px] bg-white shadow-[0_10px_28px_rgba(20,20,40,0.06)]">
      <div className="flex items-center justify-between px-2 pt-2 pb-1.5">
        <h2 className="font-sans text-[13px] font-bold text-[#1a1a1f]">
          {monthTitle(viewMonth)}
        </h2>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setViewMonth((m) => addMonths(m, -1))}
            disabled={!canGoPrevMonth}
            className={cn(
              "inline-flex h-7 w-7 items-center justify-center rounded-full",
              canGoPrevMonth
                ? "text-[#6b6680] hover:bg-[#f3f1f8]"
                : "cursor-not-allowed text-[#c5c0d0]",
            )}
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMonth((m) => addMonths(m, 1))}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#6b6680] hover:bg-[#f3f1f8]"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-y-0.5 px-1">
        {DAY_LABELS.map((label) => (
          <div
            key={label}
            className="py-0.5 text-center font-sans text-[10px] font-semibold text-[#9a93a8]"
          >
            {label}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-0.5 px-1 pb-2">
        {days.map((date) => {
          const inMonth = date.getMonth() === viewMonth.getMonth();
          const active = isSameDay(date, selected);
          const isToday = isSameDay(date, today);
          const isPast = date < today;

          return (
            <button
              key={date.toISOString()}
              type="button"
              disabled={isPast}
              onClick={() => selectDay(date)}
              className={cn(
                "mx-auto flex h-8 w-8 items-center justify-center rounded-full font-sans text-[12px] font-semibold transition",
                !inMonth && "opacity-35",
                active
                  ? "bg-gradient-to-br from-[#a78bfa] via-[#8b5cf6] to-[#3b82f6] text-white shadow-[0_6px_14px_rgba(99,102,241,0.28)]"
                  : isPast
                    ? "cursor-not-allowed text-[#c5c0d0]"
                    : isToday
                      ? "bg-[#ede9fe] text-[#5b21b6] hover:bg-[#ddd6fe]"
                      : "text-[#3f3a4d] hover:bg-[#f3f1f8]",
              )}
              aria-current={isToday ? "date" : undefined}
              aria-pressed={active}
            >
              {date.getDate()}
            </button>
          );
        })}
      </div>
    </section>
  );
}
