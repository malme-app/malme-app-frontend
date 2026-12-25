import { Component, computed, inject, input, model, signal } from '@angular/core';
import { DateRange } from 'src/app/service/reminder-mail.service';
import { ReminderMailStore } from '../reminder-mail.store';
import { addDays, addMonths, monthGrid, monthRange, NO_RANGE } from '../reminder-mail.util';

/** Date filter: a button that opens two small month calendars. */
@Component({
  selector: 'app-date-range-picker',
  templateUrl: './date-range-picker.component.html',
  host: { '(document:keydown.escape)': 'isOpen.set(false)' },
  standalone: false
})
export class DateRangePickerComponent {
  readonly label = input.required<string>();
  /** Days that have data, shown with a dot. */
  readonly marks = input<Set<string>>(new Set());
  readonly range = model.required<DateRange>();

  readonly store = inject(ReminderMailStore);
  readonly t = this.store.t;
  readonly isOpen = signal(false);
  readonly draft = signal<DateRange>(NO_RANGE);
  readonly month = signal('');
  readonly months = computed(() =>
    [this.month(), addMonths(this.month(), 1)].map((id) => ({ id, days: monthGrid(id) }))
  );
  readonly quickRanges = computed(() => {
    const today = this.store.today();
    const month = today.slice(0, 7);
    const t = this.t();
    return [
      ...[0, -1, 1].map((offset, index) => ({
        label: t.quickMonths[index],
        range: monthRange(addMonths(month, offset))
      })),
      { label: t.quickPast(90), range: { from: addDays(today, -90), to: today } },
      ...[30, 60, 90].map((days) => ({
        label: t.quickNext(days),
        range: { from: today, to: addDays(today, days) }
      }))
    ];
  });

  text(range: DateRange): string {
    if (!range.from) return this.t().allPeriod;
    return `${range.from} – ${range.to || '…'}`;
  }

  open() {
    this.draft.set(this.range());
    this.month.set((this.range().from || this.store.today()).slice(0, 7));
    this.isOpen.set(true);
  }

  /** Shows the whole month before or after the current choice. */
  moveMonth(step: number) {
    const from = this.range().from;
    const month = from ? addMonths(from.slice(0, 7), step) : this.store.today().slice(0, 7);
    this.range.set(monthRange(month));
  }

  setThisMonth() {
    this.range.set(monthRange(this.store.today().slice(0, 7)));
  }

  pick(range: DateRange) {
    this.draft.set(range);
    this.month.set(range.from.slice(0, 7));
  }

  pickMonth(month: string) {
    this.draft.set(monthRange(month));
  }

  pickDay(day: string) {
    const { from, to } = this.draft();
    this.draft.set(!from || to || day < from ? { from: day, to: '' } : { from, to: day });
  }

  move(step: number) {
    this.month.update((month) => addMonths(month, step));
  }

  clear() {
    this.draft.set(NO_RANGE);
  }

  apply() {
    const { from, to } = this.draft();
    this.range.set({ from, to: to || from });
    this.isOpen.set(false);
  }

  isSelected(day: string): boolean {
    const { from, to } = this.draft();
    return day === from || day === to;
  }

  isBetween(day: string): boolean {
    const { from, to } = this.draft();
    return !!to && day > from && day < to;
  }
}
