import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { LABELS } from '../reminder-mail.i18n';
import { ReminderMailStore } from '../reminder-mail.store';
import { DialogTitleComponent } from './dialog-title.component';

describe('DialogTitleComponent', () => {
  for (const disableClose of [true, false]) {
    it(`${disableClose ? 'blocks' : 'allows'} closing when disableClose is ${disableClose}`, () => {
      const close = jasmine.createSpy('close');
      TestBed.configureTestingModule({
        declarations: [DialogTitleComponent],
        imports: [MatDialogModule, MatIconModule],
        providers: [
          { provide: ReminderMailStore, useValue: { t: signal(LABELS.ja) } },
          { provide: MatDialogRef, useValue: { disableClose, close, id: 'dialog' } }
        ]
      });
      const fixture = TestBed.createComponent(DialogTitleComponent);
      fixture.detectChanges();
      const button: HTMLButtonElement = fixture.nativeElement.querySelector('.dialog-close');
      expect(button.disabled).toBe(disableClose);
    });
  }
});
