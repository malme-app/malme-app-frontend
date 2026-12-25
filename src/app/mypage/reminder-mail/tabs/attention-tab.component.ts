import { Component, computed, inject, signal } from '@angular/core';
import {
  ATTENTION_REASONS,
  AttentionReason,
  ReminderCompany
} from 'src/app/service/reminder-mail.service';
import { ResendDialogComponent } from '../dialogs/resend-dialog.component';
import { ReminderMailStore } from '../reminder-mail.store';
import { TableView } from '../reminder-mail.util';

/** Companies with an alert. */
@Component({
  selector: 'app-attention-tab',
  templateUrl: './attention-tab.component.html',
  standalone: false
})
export class AttentionTabComponent {
  readonly store = inject(ReminderMailStore);
  readonly t = this.store.t;
  readonly filter = signal<AttentionReason | null>(null);
  readonly counters = computed(() =>
    ATTENTION_REASONS.map((reason, index) => ({
      reason,
      tone: index < 3 ? 'red' : 'yellow',
      icon: [
        'sync_problem',
        'event_busy',
        'error_outline',
        'notifications_off',
        'schedule',
        'help_outline'
      ][index],
      count: this.store.companies().filter((company) => company.reasons.includes(reason)).length
    }))
  );
  readonly companies = computed(() => {
    const filter = this.filter();
    return this.store
      .companies()
      .filter((company) => (filter ? company.reasons.includes(filter) : company.reasons.length));
  });
  readonly view = new TableView<ReminderCompany>(
    this.companies,
    {
      // Reason first, then the days left within the same reason.
      reason: (company) =>
        ATTENTION_REASONS.indexOf(company.reasons[0]) * 100000 + (company.daysLeft ?? 99999),
      company: (company) => this.store.companyLabel(company),
      end: (company) => company.expirationDate
    },
    'end',
    // Latest end date first, the same as the company list.
    true
  );

  tone(reason: AttentionReason): string {
    return ATTENTION_REASONS.indexOf(reason) < 3 ? 'red' : 'yellow';
  }

  toggleFilter(reason: AttentionReason) {
    this.filter.update((current) => (current === reason ? null : reason));
  }

  /** Only the customer's answer is missing, so the next step is another mail. */
  canResend(company: ReminderCompany): boolean {
    return company.reasons.every((reason) => reason === 'renewal_unconfirmed');
  }

  resend(company: ReminderCompany) {
    this.store.openDialog(ResendDialogComponent, company.companyId, '560px');
  }
}
