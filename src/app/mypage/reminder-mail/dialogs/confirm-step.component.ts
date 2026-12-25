import {
  AfterViewInit,
  Component,
  ElementRef,
  inject,
  input,
  model,
  viewChild
} from '@angular/core';
import { ReminderMailStore } from '../reminder-mail.store';

/** Last step of a dialog: what will happen, and a check box that unlocks the final button. */
@Component({
  selector: 'app-confirm-step',
  templateUrl: './confirm-step.component.html',
  standalone: false
})
export class ConfirmStepComponent implements AfterViewInit {
  readonly lines = input.required<string[]>();
  /** Red: reaches customers or their licenses at once. */
  readonly serious = input(false);
  readonly disabled = input(false);
  readonly checked = model(false);
  readonly t = inject(ReminderMailStore).t;
  private readonly warning = viewChild.required<ElementRef<HTMLElement>>('warning');

  ngAfterViewInit() {
    // The button that opened this step is gone; the warning is what to read next.
    this.warning().nativeElement.focus();
  }
}
