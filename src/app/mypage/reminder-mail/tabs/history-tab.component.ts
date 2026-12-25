import { Component, computed, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { concatMap, map, range as numbers, Subscription, takeWhile, toArray } from 'rxjs';
import { MailHistory, ReminderMailService } from 'src/app/service/reminder-mail.service';
import { ViewMode } from '../parts/view-switch.component';
import { ReminderMailStore } from '../reminder-mail.store';
import {
  addDays,
  CalendarEvent,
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

const REQUEST_SIZE = 100;
const MAX_REQUESTS = 10;

@Component({
  selector: 'app-history-tab',
  templateUrl: './history-tab.component.html',
  standalone: false
})
export class HistoryTabComponent {
  readonly store = inject(ReminderMailStore);
  readonly t = this.store.t;
  readonly jstDateTime = jstDateTime;
  readonly mode = signal<ViewMode>('list');
  readonly range = signal(NO_RANGE);
  readonly values = signal<FilterValues>({});
  readonly month = signal(this.store.today().slice(0, 7));
  readonly mails = signal<MailHistory[]>([]);
  readonly total = signal(0);
  /** Once there is more than one load can hold, the chosen dates are sent to the server. */
  readonly isCapped = computed(() => this.total() > this.mails().length);

  readonly fields = computed<FilterField[]>(() => {
    const t = this.t();
    return [
      { key: 'company', label: t.company },
      { key: 'email', label: t.email },
      {
        key: 'result',
        label: t.result,
        options: [
          { value: 'sent', label: t.mailStatuses.sent },
          { value: 'failed', label: t.mailStatuses.failed },
          { value: 'partial', label: t.partial },
          { value: 'no_recipient', label: t.mailStatuses.no_recipient },
          { value: 'skipped', label: t.mailStatuses.skipped }
        ]
      },
      {
        key: 'trigger',
        label: t.method,
        options: [
          { value: 'auto', label: t.methodAuto },
          { value: 'manual', label: t.methodManual }
        ]
      },
      {
        key: 'source',
        label: t.source,
        options: [
          { value: 'system', label: t.sources.system },
          { value: 'log_slack', label: t.sources.log_slack },
          { value: 'slack', label: t.sources.slack }
        ]
      }
    ];
  });

  /** Every filter except the date and the result, so the totals can count each result. */
  private readonly matching = computed(() => {
    const values = this.values();
    return this.mails().filter(
      (mail) =>
        matches(values['company'], mail.companyName) &&
        matches(values['email'], ...mail.recipients) &&
        (!values['trigger'] || mail.trigger === values['trigger']) &&
        (!values['source'] || mail.source === values['source'])
    );
  });
  private readonly inPeriod = computed(() => {
    const range = this.mode() === 'list' ? this.range() : monthRange(this.month());
    return this.matching().filter((mail) => inRange(jstDate(mail.createAt), range));
  });
  readonly rows = computed(() => this.inPeriod().filter((mail) => this.matchesResult(mail)));
  readonly events = computed<CalendarEvent[]>(() =>
    this.matching()
      .filter((mail) => this.matchesResult(mail))
      .map((mail) => {
        const [date, time] = jstDateTime(mail.createAt).split(' ');
        const badge = this.store.mailBadge(mail);
        return {
          date,
          time,
          tone: badge.tone,
          label: badge.label,
          companyId: mail.companyId,
          companyName: mail.companyName,
          detail: mail.recipients.join(', ')
        };
      })
  );
  readonly marks = computed(() => new Set(this.mails().map((mail) => jstDate(mail.createAt))));
  readonly legend = computed(() => [
    { tone: 'green' as const, label: this.t().mailStatuses.sent },
    { tone: 'red' as const, label: this.t().mailStatuses.failed },
    { tone: 'yellow' as const, label: this.t().partial }
  ]);
  readonly totals = computed(() => {
    const mails = this.inPeriod();
    const count = (status: string) => mails.filter((mail) => this.resultOf(mail) === status).length;
    const t = this.t();
    return [
      { value: '', tone: '', label: t.total, count: mails.length },
      { value: 'sent', tone: 'green', label: t.mailStatuses.sent, count: count('sent') },
      { value: 'failed', tone: 'red', label: t.mailStatuses.failed, count: count('failed') }
    ];
  });
  readonly view = new TableView<MailHistory>(
    this.rows,
    {
      time: (mail) => mail.createAt,
      company: (mail) => mail.companyName,
      email: (mail) => mail.recipients.join(', '),
      method: (mail) => mail.sentByEmail ?? '',
      result: (mail) => this.resultOf(mail),
      source: (mail) => mail.source
    },
    'time',
    true
  );

  private readonly service = inject(ReminderMailService);
  private readonly destroyRef = inject(DestroyRef);
  private request?: Subscription;
  private readonly wasCapped = signal(false);
  /** Changes when the first load turns out to be capped, so dates chosen before that still apply. */
  private readonly requestPeriod = computed(() => {
    if (!this.wasCapped()) return NO_RANGE;
    return this.mode() === 'list' ? this.range() : this.calendarPeriod(this.month());
  });

  constructor() {
    effect(() => {
      this.store.version();
      const period = this.requestPeriod();
      untracked(() => this.load(period));
    });
  }

  setResult(value: string) {
    this.values.update((values) => ({ ...values, result: value }));
  }

  private calendarPeriod(month: string) {
    const { from, to } = monthRange(month);
    return { from: addDays(from, -7), to: addDays(to, 7) };
  }

  private resultOf(mail: MailHistory): string {
    return mail.status === 'sent' && mail.rejectedRecipients.length ? 'partial' : mail.status;
  }

  private matchesResult(mail: MailHistory): boolean {
    const result = this.values()['result'];
    return !result || this.resultOf(mail) === result;
  }

  private load(period: { from: string; to: string }) {
    // Cancel the previous request so a slow answer cannot replace a newer one.
    this.request?.unsubscribe();
    let loaded = 0;
    this.request = numbers(1, MAX_REQUESTS)
      .pipe(
        concatMap((page) => this.service.getHistory(period, page, REQUEST_SIZE)),
        map((page) => ({ ...page, hasMore: (loaded += page.data.length) < page.total })),
        takeWhile((page) => page.hasMore, true),
        toArray(),
        this.store.track(),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (pages) => {
          this.mails.set(pages.flatMap((page) => page.data));
          this.total.set(pages[0].total);
          if (this.isCapped()) this.wasCapped.set(true);
        },
        error: (error) => this.store.showError(error)
      });
  }
}
