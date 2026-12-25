import { Component, computed, inject, signal, ViewEncapsulation } from '@angular/core';
import { ReminderMailStore, Tab, TABS } from './reminder-mail.store';
import { matches } from './reminder-mail.util';

const MAX_SUGGESTIONS = 8;

/** Staff page: header, tabs and the company screen. */
@Component({
  selector: 'app-reminder-mail',
  templateUrl: './reminder-mail.component.html',
  // Every rule starts with .mm: the page's parts and its dialogs share these files.
  styleUrls: [
    './styles/base.scss',
    './styles/page.scss',
    './styles/table.scss',
    './styles/picker.scss',
    './styles/calendar.scss',
    './styles/detail.scss',
    './styles/dialog.scss'
  ],
  encapsulation: ViewEncapsulation.None,
  providers: [ReminderMailStore],
  standalone: false
})
export class ReminderMailComponent {
  readonly store = inject(ReminderMailStore);
  readonly t = this.store.t;
  readonly tabs = TABS;
  readonly icons: Record<Tab, string> = {
    attention: 'notifications_none',
    companies: 'business',
    history: 'mail_outline',
    license: 'vpn_key'
  };
  readonly search = signal('');
  readonly suggestions = computed(() => {
    const search = this.search();
    if (!search.trim()) return [];
    return this.store
      .companies()
      .filter((company) =>
        matches(
          search,
          this.store.companyLabel(company),
          ...company.recipients.map((recipient) => recipient.email)
        )
      )
      .slice(0, MAX_SUGGESTIONS);
  });

  open(companyId: number | undefined) {
    if (companyId === undefined) return;
    this.search.set('');
    this.store.openCompany(companyId);
  }
}
