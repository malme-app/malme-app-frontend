import { Component, computed, inject, input, model } from '@angular/core';
import { DateRange } from 'src/app/service/reminder-mail.service';
import { ReminderMailStore } from '../reminder-mail.store';
import { FilterField, FilterValues, NO_RANGE } from '../reminder-mail.util';

/** Filter card shared by the three lists. An empty value means "no filter". */
@Component({
  selector: 'app-filter-bar',
  templateUrl: './filter-bar.component.html',
  standalone: false
})
export class FilterBarComponent {
  readonly dateLabel = input.required<string>();
  /** The month calendar chooses its own dates, so it hides the date field. */
  readonly showRange = input(true);
  readonly marks = input<Set<string>>(new Set());
  readonly fields = input.required<FilterField[]>();
  readonly count = input.required<number>();
  readonly range = model.required<DateRange>();
  readonly values = model.required<FilterValues>();

  readonly t = inject(ReminderMailStore).t;
  readonly chips = computed(() => {
    const chips = this.fields().flatMap((field) => {
      const value = this.values()[field.key]?.trim();
      if (!value) return [];
      const text = field.options?.find((option) => option.value === value)?.label ?? value;
      return [{ key: field.key, text: `${field.label}: ${text}` }];
    });
    const { from, to } = this.range();
    if (this.showRange() && from) {
      chips.unshift({ key: '', text: `${this.dateLabel()}: ${from} – ${to}` });
    }
    return chips;
  });

  setValue(key: string, value: string) {
    this.values.update((values) => ({ ...values, [key]: value }));
  }

  remove(key: string) {
    if (key) this.setValue(key, '');
    else this.range.set(NO_RANGE);
  }

  clear() {
    this.values.set({});
    this.range.set(NO_RANGE);
  }
}
