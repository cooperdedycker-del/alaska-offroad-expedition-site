import React from "react";
import DatePicker from "react-datepicker";

// Standalone package calendar: year dropdown first, month dropdown second.
// The checkout price and season rules remain in BookPackage.jsx.
function addMonthsClamped(value, months) {
  const date = new Date(value);
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + months);
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(day, last));
  return date;
}

export default function YearFirstPackageDatePicker(props) {
  const minDate = props.minDate || new Date();
  const maxDate = addMonthsClamped(new Date(), 24);
  const minYear = minDate.getFullYear();
  const maxYear = maxDate.getFullYear();
  const months = Array.from({ length: 12 }, (_, i) =>
    new Date(2024, i, 1).toLocaleDateString("en-US", { month: "long" })
  );
  return (
    <DatePicker
      {...props}
      minDate={minDate}
      maxDate={maxDate}
      renderCustomHeader={({ date, changeYear, changeMonth, decreaseMonth, increaseMonth, prevMonthButtonDisabled, nextMonthButtonDisabled }) => (
        <div className="px-2 py-2">
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs font-semibold text-neutral-700">
              1. Year
              <select aria-label="Select booking year" value={date.getFullYear()}
                onChange={event => changeYear(Number(event.target.value))}
                className="mt-1 w-full rounded border border-neutral-300 bg-white px-2 py-2 text-sm text-neutral-900">
                {Array.from({ length: maxYear - minYear + 1 }, (_, i) => minYear + i)
                  .map(year => <option key={year} value={year}>{year}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold text-neutral-700">
              2. Month
              <select aria-label="Select booking month" value={date.getMonth()}
                onChange={event => changeMonth(Number(event.target.value))}
                className="mt-1 w-full rounded border border-neutral-300 bg-white px-2 py-2 text-sm text-neutral-900">
                {months.map((name, i) => <option key={name} value={i} disabled={(date.getFullYear() === minYear && i < minDate.getMonth()) || (date.getFullYear() === maxYear && i > maxDate.getMonth())}>{name}</option>)}
              </select>
            </label>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <button type="button" disabled={prevMonthButtonDisabled} onClick={decreaseMonth} className="rounded border border-neutral-300 px-3 py-1 text-neutral-800 disabled:opacity-30">‹</button>
            <span className="text-xs font-bold text-neutral-800">{months[date.getMonth()]} {date.getFullYear()}</span>
            <button type="button" disabled={nextMonthButtonDisabled} onClick={increaseMonth} className="rounded border border-neutral-300 px-3 py-1 text-neutral-800 disabled:opacity-30">›</button>
          </div>
        </div>
      )}
    />
  );
}
