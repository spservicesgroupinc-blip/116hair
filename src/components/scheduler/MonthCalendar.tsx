// Custom month calendar for the booking scheduler — no <input type="date">.
// Days are real buttons in a labelled grid with roving tabindex, so the whole
// month is keyboard-operable: arrows move ±1 day / ±7 days, Home/End jump to
// the week edges, PageUp/PageDown change month, Enter/Space selects.

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  addDays,
  compareMonthCursors,
  daysInMonth,
  firstWeekdayOfMonth,
  getDayOfWeek,
  isoFromParts,
  MONTH_LONG,
  monthOf,
  shiftMonth,
  type MonthCursor,
} from './dateUtils';

interface MonthCalendarProps {
  todayISO: string;
  maxDateISO: string;
  selectedDateISO: string | null;
  month: MonthCursor;
  onMonthChange: (month: MonthCursor) => void;
  onSelectDate: (dateISO: string) => void;
  isDateSelectable: (dateISO: string) => boolean;
  describeDate: (dateISO: string) => string;
}

const WEEKDAY_HEADINGS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

function formatAriaDate(dateISO: string): string {
  const parts = dateISO.split('-').map(Number);
  return `${WEEKDAY_NAMES[getDayOfWeek(dateISO)]}, ${MONTH_LONG[parts[1] - 1]} ${parts[2]}, ${parts[0]}`;
}

function monthHasSelectableDay(
  month: MonthCursor,
  isDateSelectable: (dateISO: string) => boolean
): boolean {
  const total = daysInMonth(month);
  for (let day = 1; day <= total; day += 1) {
    if (isDateSelectable(isoFromParts(month, day))) return true;
  }
  return false;
}

function firstSelectableDayOfMonth(
  month: MonthCursor,
  isDateSelectable: (dateISO: string) => boolean
): string | null {
  const total = daysInMonth(month);
  for (let day = 1; day <= total; day += 1) {
    if (isDateSelectable(isoFromParts(month, day))) return isoFromParts(month, day);
  }
  return null;
}

function isInMonth(dateISO: string, month: MonthCursor): boolean {
  return compareMonthCursors(monthOf(dateISO), month) === 0;
}

export function MonthCalendar({
  todayISO,
  maxDateISO,
  selectedDateISO,
  month,
  onMonthChange,
  onSelectDate,
  isDateSelectable,
  describeDate,
}: MonthCalendarProps) {
  // Roving tabindex: exactly one day button in the grid is tabbable at a time.
  const [focusedDateISO, setFocusedDateISO] = useState(todayISO);
  const buttonRefs = useRef(new Map<string, HTMLButtonElement>());
  const shouldMoveFocusRef = useRef(false);

  const weeks = useMemo(() => {
    const leading = firstWeekdayOfMonth(month);
    const total = daysInMonth(month);
    const cells: Array<string | null> = [];
    for (let blank = 0; blank < leading; blank += 1) cells.push(null);
    for (let day = 1; day <= total; day += 1) cells.push(isoFromParts(month, day));
    while (cells.length % 7 !== 0) cells.push(null);
    const rows: Array<Array<string | null>> = [];
    for (let index = 0; index < cells.length; index += 7) {
      rows.push(cells.slice(index, index + 7));
    }
    return rows;
  }, [month]);

  // The single tabbable day: the keyboard-focused day when it is on screen,
  // otherwise the first selectable day of the visible month.
  const tabbableDate = useMemo(() => {
    if (isInMonth(focusedDateISO, month) && isDateSelectable(focusedDateISO)) {
      return focusedDateISO;
    }
    return firstSelectableDayOfMonth(month, isDateSelectable);
  }, [focusedDateISO, month, isDateSelectable]);

  // Keyboard navigation moves DOM focus after the render that (possibly)
  // swaps months — never on mount, so focus is never stolen from the heading.
  useEffect(() => {
    if (!shouldMoveFocusRef.current) return;
    shouldMoveFocusRef.current = false;
    const node = tabbableDate ? buttonRefs.current.get(tabbableDate) : undefined;
    node?.focus();
  }, [tabbableDate]);

  const moveFocus = (targetISO: string) => {
    shouldMoveFocusRef.current = true;
    setFocusedDateISO(targetISO);
    if (!isInMonth(targetISO, month)) {
      onMonthChange(monthOf(targetISO));
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, dateISO: string) => {
    switch (event.key) {
      case 'ArrowLeft':
        event.preventDefault();
        moveFocus(addDays(dateISO, -1));
        break;
      case 'ArrowRight':
        event.preventDefault();
        moveFocus(addDays(dateISO, 1));
        break;
      case 'ArrowUp':
        event.preventDefault();
        moveFocus(addDays(dateISO, -7));
        break;
      case 'ArrowDown':
        event.preventDefault();
        moveFocus(addDays(dateISO, 7));
        break;
      case 'Home':
        event.preventDefault();
        moveFocus(addDays(dateISO, -getDayOfWeek(dateISO)));
        break;
      case 'End':
        event.preventDefault();
        moveFocus(addDays(dateISO, 6 - getDayOfWeek(dateISO)));
        break;
      case 'PageUp':
        event.preventDefault();
        moveFocus(firstSelectableOrSame(shiftMonth(month, -1), dateISO));
        break;
      case 'PageDown':
        event.preventDefault();
        moveFocus(firstSelectableOrSame(shiftMonth(month, 1), dateISO));
        break;
      default:
        break;
    }
  };

  const previousMonth = shiftMonth(month, -1);
  const nextMonth = shiftMonth(month, 1);
  const canGoBack = monthHasSelectableDay(previousMonth, isDateSelectable);
  const canGoForward = monthHasSelectableDay(nextMonth, isDateSelectable);

  const monthTitle = `${MONTH_LONG[month.month - 1]} ${month.year}`;

  return (
    <div>
      <div className="flex items-center justify-between gap-2 pb-3">
        <h4 aria-hidden="true" className="font-serif text-[20px] leading-none text-stone-900">
          {monthTitle}
        </h4>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onMonthChange(previousMonth)}
            disabled={!canGoBack}
            aria-label="Previous month"
            className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-stone-200 text-stone-700 transition-colors hover:border-stone-900 hover:text-stone-900 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-stone-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-700"
          >
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-4 w-4">
              <path
                d="M12.5 4.5 7 10l5.5 5.5"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => onMonthChange(nextMonth)}
            disabled={!canGoForward}
            aria-label="Next month"
            className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-stone-200 text-stone-700 transition-colors hover:border-stone-900 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-700"
          >
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="h-4 w-4">
              <path
                d="m7.5 4.5 5.5 5.5-5.5 5.5"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>

      <div role="grid" aria-label={monthTitle}>
        <div role="row" className="grid grid-cols-7 gap-1 pb-1">
          {WEEKDAY_HEADINGS.map((heading) => (
            <span
              key={heading}
              role="columnheader"
              aria-hidden="true"
              className="pb-1 text-center text-[12px] font-medium text-stone-500"
            >
              {heading}
            </span>
          ))}
        </div>
        {weeks.map((week, weekIndex) => (
          <div role="row" key={weekIndex} className="grid grid-cols-7 gap-1">
            {week.map((dateISO, dayIndex) => {
              if (!dateISO) {
                return (
                  <span
                    role="gridcell"
                    key={`blank-${weekIndex}-${dayIndex}`}
                    aria-hidden="true"
                  />
                );
              }
              const selectable = isDateSelectable(dateISO);
              const isSelected = selectedDateISO === dateISO;
              const isToday = dateISO === todayISO;
              const dayNumber = Number(dateISO.slice(8, 10));
              return (
                <span role="gridcell" key={dateISO}>
                  <button
                    ref={(node) => {
                      if (node) buttonRefs.current.set(dateISO, node);
                      else buttonRefs.current.delete(dateISO);
                    }}
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={`${formatAriaDate(dateISO)}${selectable ? '' : `, ${describeDate(dateISO)}`}`}
                    disabled={!selectable}
                    aria-disabled={!selectable}
                    tabIndex={tabbableDate === dateISO ? 0 : -1}
                    onKeyDown={(event) => handleKeyDown(event, dateISO)}
                    onClick={() => {
                      setFocusedDateISO(dateISO);
                      onSelectDate(dateISO);
                    }}
                    className={[
                      'flex h-11 w-full min-w-0 items-center justify-center rounded-[8px] text-[14px] tabular-nums transition-colors',
                      isSelected
                        ? 'bg-stone-900 font-semibold text-white'
                        : selectable
                          ? 'text-stone-800 hover:bg-stone-100'
                          : 'cursor-not-allowed text-stone-400',
                      isToday && !isSelected ? 'ring-1 ring-inset ring-stone-400' : '',
                      'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-stone-700',
                    ].join(' ')}
                  >
                    {dayNumber}
                  </button>
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function firstSelectableOrSame(month: MonthCursor, fallbackISO: string): string {
  return firstSelectableDayOfMonth(month, () => true) ?? fallbackISO;
}
