import { Directive, inject, signal } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { Observable } from 'rxjs';
import { ReminderMailService } from 'src/app/service/reminder-mail.service';
import { ReminderMailStore } from '../reminder-mail.store';

/** Sends the change itself, so a failed request keeps the dialog and its input open. */
@Directive()
export abstract class BaseDialog {
  readonly store = inject(ReminderMailStore);
  readonly t = this.store.t;
  readonly isBusy = signal(false);
  readonly error = signal('');
  /** Every change is confirmed on a second step, after its consequences are shown. */
  readonly isConfirming = signal(false);
  readonly isChecked = signal(false);
  protected readonly service = inject(ReminderMailService);
  protected readonly dialogRef = inject(MatDialogRef);

  /** After a 409 the shown data is out of date: dialogs that confirm data load it again. */
  protected onConflict() {}

  review() {
    this.error.set('');
    this.isChecked.set(false);
    this.isConfirming.set(true);
  }

  back() {
    this.error.set('');
    this.isConfirming.set(false);
  }

  /** Loads what the dialog shows. */
  protected load<T>(request: Observable<T>, done: (result: T) => void) {
    request.subscribe({
      next: done,
      error: (error) => this.error.set(this.store.errorText(error, this.t().loadError))
    });
  }

  /** Saves, then closes with the message returned by `done`. */
  protected save<T>(request: Observable<T>, done: (result: T) => string) {
    if (this.isBusy()) return;
    this.isBusy.set(true);
    this.error.set('');
    this.dialogRef.disableClose = true;
    request.subscribe({
      next: (result) => {
        this.dialogRef.close();
        this.store.notify(done(result));
        this.store.refresh();
      },
      error: (error) => {
        this.isBusy.set(false);
        this.dialogRef.disableClose = false;
        this.error.set(this.store.errorText(error, this.t().saveError));
        if (error.status === 409) {
          this.isConfirming.set(false);
          this.onConflict();
        }
        this.store.refresh();
      }
    });
  }
}
