import { Component, computed, inject, model } from '@angular/core';
import { ReminderMailStore } from '../reminder-mail.store';
import { isSlackUrl } from '../reminder-mail.util';

/** Optional memo and Slack link kept with a registration. */
@Component({
  selector: 'app-registration-note',
  template: `
    <label>
      <span class="label">{{ t().registration.memoOptional }}</span>
      <textarea class="input" rows="2" maxlength="1000" [(ngModel)]="memo"></textarea>
    </label>
    <label>
      <span class="label">{{ t().slackLink }}</span>
      <input
        type="url"
        class="input"
        maxlength="500"
        placeholder="https://malme.slack.com/archives/…"
        [(ngModel)]="slackUrl"
      />
    </label>
    @if (!isSlackValid()) {
    <p class="danger">{{ t().slackInvalid }}</p>
    }
  `,
  standalone: false
})
export class RegistrationNoteComponent {
  readonly memo = model.required<string>();
  readonly slackUrl = model.required<string>();
  readonly t = inject(ReminderMailStore).t;
  readonly isSlackValid = computed(
    () => !this.slackUrl().trim() || isSlackUrl(this.slackUrl().trim())
  );
}
