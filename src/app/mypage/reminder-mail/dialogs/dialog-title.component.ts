import { Component, inject } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { ReminderMailStore } from '../reminder-mail.store';

@Component({
  selector: 'app-dialog-title',
  template: `
    <h2 mat-dialog-title><ng-content></ng-content></h2>
    <button
      type="button"
      class="btn ghost icon dialog-close"
      mat-dialog-close
      [disabled]="dialogRef.disableClose"
      [attr.aria-label]="t().close"
    >
      <mat-icon>close</mat-icon>
    </button>
  `,
  standalone: false
})
export class DialogTitleComponent {
  /** Set while a request runs, so the dialog cannot be opened again and sent twice. */
  readonly dialogRef = inject(MatDialogRef);
  readonly t = inject(ReminderMailStore).t;
}
