import { Component, computed, inject, signal } from '@angular/core';
import { CONTACT_STATUSES, ReminderCompany } from 'src/app/service/reminder-mail.service';
import { CompanyDialogComponent } from '../dialogs/company-dialog.component';
import { ViewMode } from '../parts/view-switch.component';
import { ReminderMailStore } from '../reminder-mail.store';
import {
  addDays,
  CalendarEvent,
  downloadCsv,
  FilterField,
  FilterValues,
  inRange,
  jstDate,
  matches,
  NO_RANGE,
  TableView
} from '../reminder-mail.util';

const DUE_SOON_DAYS = 30;

type MailFilter = 'on' | 'off' | 'none' | 'due';

@Component({
  selector: 'app-companies-tab',
  templateUrl: './companies-tab.component.html',
  standalone: false
})
export class CompaniesTabComponent {
  readonly store = inject(ReminderMailStore);
  readonly t = this.store.t;
  readonly jstDate = jstDate;
  readonly mode = signal<ViewMode>('list');
  readonly range = signal(NO_RANGE);
  readonly values = signal<FilterValues>({});
  readonly month = signal(this.store.today().slice(0, 7));

  readonly fields = computed<FilterField[]>(() => {
    const t = this.t();
    const plans = new Set(this.store.companies().flatMap((company) => company.planName ?? []));
    return [
      { key: 'company', label: t.company, placeholder: t.searchCompany },
      {
        key: 'plan',
        label: t.product,
        options: [...plans].sort().map((plan) => ({ value: plan, label: plan }))
      },
      {
        key: 'contact',
        label: t.contact,
        options: CONTACT_STATUSES.map((value) => ({ value, label: t.contacts[value] }))
      },
      {
        key: 'mail',
        label: t.autoMail,
        options: Object.entries(t.mailFilters).map(([value, label]) => ({ value, label }))
      },
      {
        key: 'license',
        label: t.productLicense,
        options: Object.entries(t.licenseFilters).map(([value, label]) => ({ value, label }))
      }
    ];
  });

  /** Every filter except the mail one, which the totals set, and the date. */
  private readonly beforeMail = computed(() => {
    const values = this.values();
    return this.store.companies().filter((company) => {
      const emails = company.recipients.map((recipient) => recipient.email);
      return (
        matches(values['company'], this.store.companyLabel(company), ...emails) &&
        (!values['plan'] || company.planName === values['plan']) &&
        (!values['contact'] || company.contactStatus === values['contact']) &&
        (!values['license'] || this.matchesLicense(company, values['license']))
      );
    });
  });
  /** Every filter except the date, which the calendar replaces by its month. */
  private readonly matching = computed(() => {
    const mail = this.values()['mail'] as MailFilter | undefined;
    return this.beforeMail().filter((company) => !mail || this.matchesMail(company, mail));
  });
  readonly companies = computed(() =>
    this.matching().filter((company) => inRange(company.expirationDate, this.range()))
  );
  readonly events = computed<CalendarEvent[]>(() => {
    const t = this.t();
    return this.matching().flatMap((company) => {
      const base = { companyId: company.companyId, companyName: this.store.companyLabel(company) };
      const events: CalendarEvent[] = [];
      if (company.expirationDate) {
        events.push({
          ...base,
          date: company.expirationDate,
          tone: 'red',
          label: t.endDate,
          detail: company.planName ?? ''
        });
      }
      if (company.nextReminderDate) {
        const willSend = this.store.enabledCount(company) > 0;
        events.push({
          ...base,
          date: company.nextReminderDate,
          time: '09:00',
          tone: willSend ? 'blue' : 'yellow',
          label: willSend ? t.autoMail : t.willNotSend
        });
      }
      return events;
    });
  });
  readonly count = computed(() =>
    this.mode() === 'list'
      ? this.companies().length
      : this.events().filter((event) => event.date.startsWith(this.month())).length
  );
  readonly marks = computed(
    () => new Set(this.store.companies().flatMap((company) => company.expirationDate ?? []))
  );
  readonly legend = computed(() => [
    { tone: 'red' as const, label: this.t().endDate },
    { tone: 'blue' as const, label: this.t().autoMail },
    { tone: 'yellow' as const, label: this.t().willNotSend }
  ]);
  readonly totals = computed(() => {
    const range = this.mode() === 'list' ? this.range() : null;
    const companies = this.beforeMail().filter(
      (company) => !range || inRange(company.expirationDate, range)
    );
    const recipients = companies.flatMap((company) => company.recipients);
    const enabled = recipients.filter((recipient) => recipient.enabled === 1).length;
    const t = this.t();
    return [
      { value: 'on', tone: 'green', label: t.recipientsOn, count: enabled },
      { value: 'off', tone: '', label: t.recipientsOff, count: recipients.length - enabled },
      {
        value: 'none',
        tone: 'yellow',
        label: t.companiesWithoutRecipient,
        count: companies.filter((company) => this.matchesMail(company, 'none')).length
      }
    ];
  });
  readonly view = new TableView<ReminderCompany>(
    this.companies,
    {
      company: (company) => this.store.companyLabel(company),
      plan: (company) => company.planName,
      end: (company) => company.expirationDate,
      contact: (company) => CONTACT_STATUSES.indexOf(company.contactStatus),
      mail: (company) => this.store.enabledCount(company),
      next: (company) => company.nextReminderDate,
      last: (company) => company.lastSentAt
    },
    'end',
    // Latest end date first, so expired companies are not the first thing on the page.
    true
  );

  toggleTotal(value: string) {
    this.values.update((values) => ({ ...values, mail: values['mail'] === value ? '' : value }));
  }

  addCompany() {
    this.store.openDialog(CompanyDialogComponent, null, '640px');
  }

  exportCsv() {
    const t = this.t();
    const header = [
      t.company,
      t.product,
      t.licenseCount,
      t.startDate,
      t.endDate,
      t.price,
      t.payDate,
      t.csv.enabled,
      t.csv.total
    ];
    const rows = this.view
      .sorted()
      .map((company) => [
        this.store.companyLabel(company),
        company.planName,
        company.licenseCount,
        company.startDate,
        company.expirationDate,
        company.price,
        company.paymentUnconfirmed
          ? t.registration.paymentUnconfirmed
          : company.payAt && jstDate(company.payAt),
        this.store.enabledCount(company),
        company.recipients.length
      ]);
    downloadCsv(`${t.csv.file}_${this.store.today()}.csv`, [header, ...rows]);
  }

  private matchesMail(company: ReminderCompany, filter: MailFilter): boolean {
    const enabled = this.store.enabledCount(company);
    switch (filter) {
      case 'on':
        return enabled > 0;
      case 'off':
        return enabled < company.recipients.length;
      case 'none':
        return company.expirationDate !== null && !company.expired && enabled === 0;
      case 'due':
        // Companies with every recipient off are included on purpose: nobody would be told.
        return (
          !!company.nextReminderDate &&
          company.nextReminderDate <= addDays(this.store.today(), DUE_SOON_DAYS)
        );
    }
  }

  private matchesLicense(company: ReminderCompany, filter: string): boolean {
    if (filter === 'error') return company.reasons.includes('license_error');
    return company.licenses.length > 0 === (filter === 'on');
  }
}
