import { Component, effect, ElementRef, inject, input, viewChild } from '@angular/core';
import { ReminderMailStore } from '../reminder-mail.store';
import { FormDialog } from './form-dialog';

/** Buttons of a form dialog. The buttons of the input step are given as content. */
@Component({
  selector: 'app-form-actions',
  templateUrl: './form-actions.component.html',
  standalone: false
})
export class FormActionsComponent {
  readonly dialog = input.required<FormDialog>();
  /** Names the action itself, not just "OK". */
  readonly submitLabel = input.required<string>();
  readonly t = inject(ReminderMailStore).t;
  private readonly keepButton = viewChild<ElementRef<HTMLElement>>('keep');

  constructor() {
    // The safe answer gets the focus.
    effect(() => this.keepButton()?.nativeElement.focus());
  }
}
