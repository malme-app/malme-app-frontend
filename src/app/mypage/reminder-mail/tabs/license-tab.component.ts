import { Component, computed, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, Subscription } from 'rxjs';
import {
  LicenseEvent,
  LicenseRun,
  ReminderMailService
} from 'src/app/service/reminder-mail.service';
import { ResyncDialogComponent } from '../dialogs/resync-dialog.component';
import { ViewMode } from '../parts/view-switch.component';
import { ReminderMailStore } from '../reminder-mail.store';
import {
  addDays,
  CalendarEvent,
  daysBetween,
  FilterField,
  FilterValues,
  inRange,
  jstDate,
  jstDateTime,
  matches,
  monthRange,
  NO_RANGE,
  TableView
} from '../reminder-mail.util';

// Wide enough to look back one year and to see contracts of several years.
const PAST_DAYS = 400;
const FUTURE_DAYS = 1100;

@Component({
  selector: 'app-license-tab',
  templateUrl: './license-tab.component.html',
  standalone: false
})
export class LicenseTabComponent {
  readonly store = inject(ReminderMailStore);
  readonly t = this.store.t;
  readonly jstDateTime = jstDateTime;
  readonly mode = signal<ViewMode>('list');
  readonly range = signal(NO_RANGE);
  readonly values = signal<FilterValues>({});
  readonly month = signal(this.store.today().slice(0, 7));
  readonly schedule = signal<LicenseEvent[]>([]);
  readonly allRuns = signal<LicenseRun[]>([]);
  readonly openRunId = signal<number | null>(null);

  readonly fields = computed<FilterField[]>(() => {
    const t = this.t();
    return [
      { key: 'company', label: t.company },
      {
        key: 'change',
        label: t.change,
        options: [
          { value: 'on', label: t.turnOn },
          { value: 'off', label: t.turnOff },
          { value: 'resync', label: t.runActions.resync }
        ]
      },
      {
        key: 'next',
        label: t.nextContract,
        options: [
          { value: 'yes', label: t.hasNextContract },
          { value: 'no', label: t.noNextContract }
        ]
      },
      {
        key: 'result',
        label: t.runResult,
        options: [
          { value: 'success', label: t.runStatuses.success },
          { value: 'problem', label: t.needsCheck }
        ]
      }
    ];
  });

  private readonly period = computed(() =>
    this.mode() === 'list' ? this.range() : monthRange(this.month())
  );
  /** A result filter leaves out planned changes, because they have not run yet. */
  private readonly matchingEvents = computed(() => {
    const values = this.values();
    return this.schedule().filter(
      (event) =>
        !values['result'] &&
        matches(values['company'], event.companyName) &&
        (!values['change'] || event.action === values['change']) &&
        (!values['next'] ||
          (event.action === 'off' && !!event.nextContract === (values['next'] === 'yes')))
    );
  });
  private readonly matchingRuns = computed(() => {
    const values = this.values();
    return this.allRuns().filter(
      (run) =>
        !values['next'] &&
        matches(values['company'], run.companyName) &&
        (!values['change'] || this.changeOf(run) === values['change']) &&
        (!values['result'] ||
          (values['result'] === 'problem' ? this.hasProblem(run) : run.status === values['result']))
    );
  });
  readonly upcoming = computed(() => {
    const now = new Date().toISOString();
    return this.matchingEvents().filter(
      (event) => event.at >= now && inRange(jstDate(event.at), this.period())
    );
  });
  readonly runs = computed(() =>
    this.matchingRuns().filter((run) => inRange(jstDate(run.createAt), this.period()))
  );
  readonly events = computed<CalendarEvent[]>(() => {
    const t = this.t();
    const planned = this.matchingEvents().map((event): CalendarEvent => {
      const [date, time] = jstDateTime(event.at).split(' ');
      return {
        date,
        time,
        tone: event.action === 'on' ? 'green' : 'red',
        label: event.action === 'on' ? t.turnOn : t.turnOff,
        companyId: event.companyId,
        companyName: event.companyName,
        detail: event.planNames.join(', ')
      };
    });
    // Past runs would crowd the calendar, so only problems show unless a result is picked.
    const pastRuns = this.matchingRuns()
      .filter((run) => !!this.values()['result'] || this.hasProblem(run))
      .map((run): CalendarEvent => {
        const [date, time] = jstDateTime(run.createAt).split(' ');
        return {
          date,
          time,
          tone: this.hasProblem(run) ? 'yellow' : this.store.runBadge(run.status).tone,
          label: this.hasProblem(run) ? t.reasons.license_error : t.runStatuses[run.status],
          companyId: run.companyId,
          companyName: run.companyName,
          detail: t.runActions[run.action]
        };
      });
    return [...pastRuns, ...planned];
  });
  readonly count = computed(() =>
    this.mode() === 'list'
      ? this.upcoming().length + this.runs().length
      : this.events().filter((event) => event.date.startsWith(this.month())).length
  );
  readonly marks = computed(
    () =>
      new Set([
        ...this.schedule().map((event) => jstDate(event.at)),
        ...this.allRuns().map((run) => jstDate(run.createAt))
      ])
  );
  readonly legend = computed(() =>
    this.values()['result'] === 'success'
      ? [{ tone: 'green' as const, label: this.t().runStatuses.success }]
      : [
          { tone: 'green' as const, label: this.t().turnOn },
          { tone: 'red' as const, label: this.t().turnOff },
          { tone: 'yellow' as const, label: this.t().reasons.license_error }
        ]
  );
  readonly totals = computed(() => {
    const t = this.t();
    const count = (action: string) =>
      this.upcoming().filter((event) => event.action === action).length;
    return [
      { key: 'change', value: 'on', tone: 'green', label: t.willTurnOn, count: count('on') },
      { key: 'change', value: 'off', tone: '', label: t.willTurnOff, count: count('off') },
      {
        key: 'result',
        value: 'problem',
        tone: 'yellow',
        label: t.needsCheck,
        count: this.runs().filter((run) => this.hasProblem(run)).length
      }
    ];
  });
  readonly upcomingView = new TableView<LicenseEvent>(
    this.upcoming,
    {
      at: (event) => event.at,
      company: (event) => event.companyName,
      plan: (event) => event.planNames.join(', '),
      change: (event) => event.action,
      users: (event) => event.userCount,
      next: (event) => (event.action === 'off' ? Number(!!event.nextContract) : null)
    },
    'at'
  );
  readonly runView = new TableView<LicenseRun>(
    this.runs,
    {
      at: (run) => run.createAt,
      company: (run) => run.companyName,
      change: (run) => run.action,
      result: (run) => run.status,
      by: (run) => run.runByEmail ?? ''
    },
    'at',
    true
  );

  private readonly service = inject(ReminderMailService);
  private readonly destroyRef = inject(DestroyRef);
  private request?: Subscription;

  constructor() {
    effect(() => {
      this.store.version();
      untracked(() => this.load());
    });
  }

  hasProblem(run: LicenseRun): boolean {
    return run.status === 'failed' || run.status === 'partial';
  }

  daysLeft(event: LicenseEvent): number {
    return daysBetween(this.store.today(), jstDate(event.at));
  }

  isTotalActive(total: { key: string; value: string }): boolean {
    return this.values()[total.key] === total.value;
  }

  toggleTotal(total: { key: string; value: string }) {
    const value = this.isTotalActive(total) ? '' : total.value;
    // The cards replace each other: a planned change never has a result.
    this.values.update((values) => ({ ...values, change: '', result: '', [total.key]: value }));
  }

  toggleRun(run: LicenseRun) {
    this.openRunId.update((id) => (id === run.id ? null : run.id));
  }

  resync(companyId: number) {
    this.store.openDialog(ResyncDialogComponent, companyId, '560px');
  }

  private changeOf(run: LicenseRun): string {
    return { activate: 'on', deactivate: 'off', resync: 'resync' }[run.action];
  }

  private load() {
    const today = this.store.today();
    this.request?.unsubscribe();
    this.request = forkJoin([
      this.service.getLicenseSchedule({
        from: addDays(today, -PAST_DAYS),
        to: addDays(today, FUTURE_DAYS)
      }),
      this.service.getLicenseRuns()
    ])
      .pipe(this.store.track(), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ([schedule, runs]) => {
          this.schedule.set(schedule);
          this.allRuns.set(runs);
        },
        error: (error) => this.store.showError(error)
      });
  }
}
