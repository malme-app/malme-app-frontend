import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { EmailRecipient } from 'src/app/service/reminder-mail.service';
import { isSlackUrl } from '../reminder-mail.util';
import { BaseDialog } from './base-dialog';

export interface ToggleDialogData {
  recipient: EmailRecipient;
  /** True when nobody else would receive the reminder. */
  isLastOn: boolean;
}

/** Turns one recipient on or off; the reason is kept in the history. */
@Component({
  selector: 'app-toggle-dialog',
  templateUrl: './toggle-dialog.component.html',
  standalone: false
})
export class ToggleDialogComponent extends BaseDialog {
  readonly data = inject<ToggleDialogData>(MAT_DIALOG_DATA);
  readonly enabled = this.data.recipient.enabled !== 1;
  reason = '';
  slackUrl = '';

  get isSlackValid(): boolean {
    return !this.slackUrl.trim() || isSlackUrl(this.slackUrl.trim());
  }

  submit() {
    const { enabled, reason, slackUrl } = this;
    this.save(
      this.service.setRecipientEnabled(this.data.recipient.id, { enabled, reason, slackUrl }),
      () => (enabled ? this.t().recipientEnabled : this.t().recipientDisabled)
    );
  }
}
