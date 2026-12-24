import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { CONTACT_STATUSES, ContactStatus } from 'src/app/service/reminder-mail.service';
import { isSlackUrl } from '../reminder-mail.util';
import { BaseDialog } from './base-dialog';

export interface NoteDialogData {
  companyId: number;
  status: ContactStatus;
}

/** Records what a customer answered. */
@Component({
  selector: 'app-note-dialog',
  templateUrl: './note-dialog.component.html',
  standalone: false
})
export class NoteDialogComponent extends BaseDialog {
  readonly statuses = CONTACT_STATUSES;
  readonly data = inject<NoteDialogData>(MAT_DIALOG_DATA);
  status = this.data.status;
  note = '';
  slackUrl = '';

  get isSlackValid(): boolean {
    return !this.slackUrl.trim() || isSlackUrl(this.slackUrl.trim());
  }

  /** A record needs a new status, a memo or a link, so the timeline gets no empty rows. */
  get isEmpty(): boolean {
    return this.status === this.data.status && !this.note.trim() && !this.slackUrl.trim();
  }

  submit() {
    const { status, note, slackUrl } = this;
    this.save(
      this.service.addNote(this.data.companyId, { status, note, slackUrl }),
      () => this.t().noteSaved
    );
  }
}
