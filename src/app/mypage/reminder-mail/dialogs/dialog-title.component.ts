import { Component, inject } from '@angular/core';
import { ReminderMailStore } from '../reminder-mail.store';

@Component({
  selector: 'app-dialog-title',
  template: `
    <h2 mat-dialog-title><ng-content></ng-content></h2>
    <button
      type="button"
      class="btn ghost icon dialog-close"
      mat-dialog-close
      [attr.aria-label]="t().close"
    >
      <mat-icon>close</mat-icon>
    </button>
  `,
  standalone: false
})
export class DialogTitleComponent {
  readonly t = inject(ReminderMailStore).t;
}
