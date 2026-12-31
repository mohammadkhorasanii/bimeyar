import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/format";
import {
  dayOfMonth,
  dayOfWeek,
  formatDay,
  formatMonth,
  monthDays,
  monthStart,
  shiftMonth,
  tehranDay,
} from "@/lib/jalali";

const WEEKDAYS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

/** One Jalali month of days to choose from. */
export function JalaliCalendar({
  month,
  selected,
  isEnabled,
  onSelect,
  onMonthChange,
}: {
  /** First day of the month. */
  month: string;
  selected: string | null;
  isEnabled: (day: string) => boolean;
  onSelect: (day: string) => void;
  onMonthChange: (month: string) => void;
}) {
  return (
    <div className="max-w-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <Button
          variant="outline"
          aria-label="ماه قبل"
          disabled={month <= monthStart(tehranDay())}
          onClick={() => onMonthChange(shiftMonth(month, -1))}
        >
          قبل
        </Button>
        <p role="status" className="font-bold text-navy-950">
          {formatMonth(month)}
        </p>
        <Button
          variant="outline"
          aria-label="ماه بعد"
          onClick={() => onMonthChange(shiftMonth(month, 1))}
        >
          بعد
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((name) => (
          <span key={name} aria-hidden="true" className="text-sm text-muted">
            {name}
          </span>
        ))}
        {monthDays(month).map((day, index) => (
          <button
            key={day}
            type="button"
            disabled={!isEnabled(day)}
            aria-pressed={day === selected}
            aria-label={formatDay(day)}
            onClick={() => onSelect(day)}
            style={
              index === 0 ? { gridColumnStart: dayOfWeek(day) + 1 } : undefined
            }
            className="aspect-square rounded-md border border-navy-200 bg-white font-semibold text-navy-900 hover:bg-navy-100 disabled:border-transparent disabled:bg-transparent disabled:font-normal disabled:text-slate-400 aria-pressed:border-navy-800 aria-pressed:bg-navy-800 aria-pressed:text-white"
          >
            {formatNumber(dayOfMonth(day))}
          </button>
        ))}
      </div>
    </div>
  );
}
