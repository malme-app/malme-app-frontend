import { Component, computed, inject, input, model, signal } from '@angular/core';
import { ReminderMailStore } from '../reminder-mail.store';
import { addMonths, CalendarEvent, monthGrid, Tone } from '../reminder-mail.util';

const EVENTS_PER_CELL = 3;

/** Month view of a list; a click on a day opens its items in a side panel. */
@Component({
  selector: 'app-month-calendar',
  templateUrl: './month-calendar.component.html',
  host: { '(document:keydown.escape)': 'selectedDay.set(null)' },
  standalone: false
})
export class MonthCalendarComponent {
  readonly month = model.required<string>();
  readonly events = input.required<CalendarEvent[]>();
  readonly legend = input.required<{ tone: Tone; label: string }[]>();

  readonly store = inject(ReminderMailStore);
  readonly t = this.store.t;
  readonly selectedDay = signal<string | null>(null);
  readonly days = computed(() => monthGrid(this.month()));
  readonly eventsByDay = computed(() => {
    const byDay = new Map<string, CalendarEvent[]>();
    for (const event of this.events()) {
      byDay.set(event.date, [...(byDay.get(event.date) ?? []), event]);
    }
    return byDay;
  });
  /** Phones show a list of the days that have items. */
  readonly busyDays = computed(() =>
    [...this.eventsByDay().keys()].filter((day) => day.startsWith(this.month())).sort()
  );
  readonly selectedEvents = computed(() => this.eventsOn(this.selectedDay() ?? ''));

  eventsOn(day: string): CalendarEvent[] {
    return this.eventsByDay().get(day) ?? [];
  }

  visibleEvents(day: string): CalendarEvent[] {
    return this.eventsOn(day).slice(0, EVENTS_PER_CELL);
  }

  hiddenCount(day: string): number {
    return Math.max(0, this.eventsOn(day).length - EVENTS_PER_CELL);
  }

  move(step: number) {
    this.month.update((month) => addMonths(month, step));
  }

  goToday() {
    this.month.set(this.store.today().slice(0, 7));
  }
}
