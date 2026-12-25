import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ReminderMailService } from 'src/app/service/reminder-mail.service';
import { LABELS } from '../reminder-mail.i18n';
import { ReminderMailStore } from '../reminder-mail.store';
import { NoteDialogComponent } from './note-dialog.component';

describe('NoteDialogComponent', () => {
  function setup() {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ReminderMailStore,
          useValue: { t: signal(LABELS.ja), companyName: () => 'Test' }
        },
        { provide: ReminderMailService, useValue: {} },
        { provide: MatDialogRef, useValue: {} },
        { provide: MAT_DIALOG_DATA, useValue: { companyId: 1, status: 'unconfirmed' } }
      ]
    });
    return TestBed.runInInjectionContext(() => new NoteDialogComponent());
  }

  it('counts an unchanged status with blank text as empty', () => {
    const dialog = setup();
    dialog.note = '  ';
    expect(dialog.isEmpty).toBeTrue();
  });

  it('accepts a new status without a memo', () => {
    const dialog = setup();
    dialog.status = 'renewing';
    expect(dialog.isEmpty).toBeFalse();
  });

  it('accepts a memo or a link without a new status', () => {
    const withNote = setup();
    withNote.note = 'called';
    expect(withNote.isEmpty).toBeFalse();
    withNote.note = '';
    withNote.slackUrl = 'https://malme.slack.com/archives/x';
    expect(withNote.isEmpty).toBeFalse();
  });
});
