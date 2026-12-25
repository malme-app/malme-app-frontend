import { Component, inject, model } from '@angular/core';
import { ReminderMailStore } from '../reminder-mail.store';

export type ViewMode = 'list' | 'calendar';

/** Switch between the table and the month calendar. */
@Component({
  selector: 'app-view-switch',
  template: `
    <div class="pills" role="group">
      <button
        type="button"
        [class.active]="mode() === 'list'"
        [attr.aria-pressed]="mode() === 'list'"
        (click)="mode.set('list')"
      >
        <mat-icon aria-hidden="true">list</mat-icon>{{ t().list }}
      </button>
      <button
        type="button"
        [class.active]="mode() === 'calendar'"
        [attr.aria-pressed]="mode() === 'calendar'"
        (click)="mode.set('calendar')"
      >
        <mat-icon aria-hidden="true">calendar_today</mat-icon>{{ t().calendar }}
      </button>
    </div>
  `,
  standalone: false
})
export class ViewSwitchComponent {
  readonly mode = model.required<ViewMode>();
  readonly t = inject(ReminderMailStore).t;
}
