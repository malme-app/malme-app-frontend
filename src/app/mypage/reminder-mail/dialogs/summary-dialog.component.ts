import { Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { CompanyDetail, ReminderCompany } from 'src/app/service/reminder-mail.service';
import { LABELS, Language } from '../reminder-mail.i18n';
import { ReminderMailStore } from '../reminder-mail.store';
import { jstDate } from '../reminder-mail.util';

export interface SummaryDialogData {
  company: ReminderCompany;
  detail: CompanyDetail;
}

/** Short text about one company, in the language of the person who will read it. */
@Component({
  selector: 'app-summary-dialog',
  templateUrl: './summary-dialog.component.html',
  standalone: false
})
export class SummaryDialogComponent {
  readonly store = inject(ReminderMailStore);
  readonly t = this.store.t;
  readonly language = signal<Language>(this.store.language());
  readonly text = computed(() => this.buildText(this.language()));
  private readonly data = inject<SummaryDialogData>(MAT_DIALOG_DATA);

  private buildText(language: Language): string {
    const t = LABELS[language];
    const { company, detail } = this.data;
    const slackUrl = [...detail.notes, ...detail.changes]
      .filter((item) => item.slackUrl)
      .sort((a, b) => b.createAt.localeCompare(a.createAt))[0]?.slackUrl;
    const lines: [string, string | null | undefined][] = [
      [t.company, this.store.companyLabel(company)],
      [t.plan, company.planName ?? t.noContract],
      [t.licenseCount, String(company.licenseCount)],
      [t.period, `${company.startDate ?? '—'} – ${company.expirationDate ?? '—'}`],
      [t.remainingDays, company.daysLeft === null ? null : t.daysLeft(company.daysLeft)],
      [
        t.autoMail,
        `${t.on} ${this.store.enabledCount(company)} / ${company.recipients.length}` +
          (company.nextReminderDate ? ` (${t.nextSend}: ${company.nextReminderDate})` : '')
      ],
      [t.lastSent, company.lastSentAt ? jstDate(company.lastSentAt) : t.neverSent],
      [t.contact, t.contacts[company.contactStatus]],
      [t.memo, company.lastNote?.note],
      [t.latestSlack, slackUrl]
    ];
    return lines
      .filter(([, value]) => value)
      .map(([label, value]) => `${label}: ${value}`)
      .join('\n');
  }
}
