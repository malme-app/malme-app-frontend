import { Directive, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { LicenseEffect } from 'src/app/service/reminder-mail.service';
import { BaseDialog } from './base-dialog';
import { ResyncDialogComponent } from './resync-dialog.component';

/** A dialog with a longer form: the server checks the input first, and closing it asks before losing it. */
@Directive()
export abstract class FormDialog extends BaseDialog {
  readonly isLeaving = signal(false);
  private isDiscarded = false;

  protected abstract isDirty(): boolean;
  abstract submit(): void;

  /** Called for every way to close the dialog, including after a save. */
  canClose(): boolean {
    const isSaved = this.isBusy() && this.isConfirming();
    if (isSaved || this.isDiscarded || !this.isDirty()) return true;
    this.isLeaving.set(true);
    return false;
  }

  discard() {
    this.isDiscarded = true;
    this.dialogRef.close();
  }

  /** Asks the server about the input before the confirm step. */
  protected check<T>(request: Observable<T>, done: (result: T) => void) {
    if (this.isBusy()) return;
    this.isBusy.set(true);
    this.error.set('');
    request.subscribe({
      next: (result) => {
        this.isBusy.set(false);
        done(result);
      },
      error: (error) => {
        this.isBusy.set(false);
        this.error.set(this.store.errorText(error, this.t().loadError));
      }
    });
  }

  /** A contract that already runs is not picked up by the hourly job, so the next step opens at once. */
  protected resyncIfNeeded(companyId: number, effect: LicenseEffect) {
    if (effect === 'needs_resync') this.openResync(companyId);
  }

  protected openResync(companyId: number) {
    this.store.openDialog(ResyncDialogComponent, companyId, '560px');
  }
}
