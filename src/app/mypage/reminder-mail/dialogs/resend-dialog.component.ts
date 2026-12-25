import { Component, inject, OnInit, signal } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ReminderPreview } from 'src/app/service/reminder-mail.service';
import { BaseDialog } from './base-dialog';

/** Shows the exact mail and its recipients before it is sent again. */
@Component({
  selector: 'app-resend-dialog',
  templateUrl: './resend-dialog.component.html',
  standalone: false
})
export class ResendDialogComponent extends BaseDialog implements OnInit {
  readonly preview = signal<ReminderPreview | null>(null);
  private readonly companyId = inject<number>(MAT_DIALOG_DATA);

  ngOnInit() {
    this.load(this.service.getPreview(this.companyId), (preview) => this.preview.set(preview));
  }

  protected override onConflict() {
    this.preview.set(null);
    this.ngOnInit();
  }

  submit(preview: ReminderPreview) {
    this.save(this.service.resend(this.companyId, preview), (result) => {
      if (result.status !== 'sent') return this.t().resendFailed;
      return result.rejectedRecipients.length ? this.t().resentPartly : this.t().resent;
    });
  }
}
