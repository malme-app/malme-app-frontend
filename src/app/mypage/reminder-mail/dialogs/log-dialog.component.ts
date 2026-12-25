import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MailHistory } from 'src/app/service/reminder-mail.service';
import { parseSourceLog } from '../reminder-mail.log';
import { ReminderMailStore } from '../reminder-mail.store';
import { isSlackUrl, jstDateTime } from '../reminder-mail.util';

/** The server log lines an imported history row was taken from. */
@Component({
  selector: 'app-log-dialog',
  templateUrl: './log-dialog.component.html',
  standalone: false
})
export class LogDialogComponent {
  readonly store = inject(ReminderMailStore);
  readonly t = this.store.t;
  readonly mail = inject<MailHistory>(MAT_DIALOG_DATA);
  readonly log = parseSourceLog(this.mail.sourceLog ?? '');
  readonly jstDateTime = jstDateTime;
  readonly isSlackUrl = isSlackUrl;
}
