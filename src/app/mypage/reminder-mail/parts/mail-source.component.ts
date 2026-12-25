import { Component, inject, input } from '@angular/core';
import { MailHistory } from 'src/app/service/reminder-mail.service';
import { LogDialogComponent } from '../dialogs/log-dialog.component';
import { ReminderMailStore } from '../reminder-mail.store';
import { isSlackUrl } from '../reminder-mail.util';

/** Where a history row comes from, with its server log and Slack post when there are any. */
@Component({
  selector: 'app-mail-source',
  templateUrl: './mail-source.component.html',
  standalone: false
})
export class MailSourceComponent {
  readonly mail = input.required<MailHistory>();
  readonly store = inject(ReminderMailStore);
  readonly t = this.store.t;
  readonly isSlackUrl = isSlackUrl;

  openLog() {
    this.store.openDialog(LogDialogComponent, this.mail(), '720px');
  }
}
