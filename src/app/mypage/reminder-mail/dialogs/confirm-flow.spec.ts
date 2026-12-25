import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { ContactNote, ReminderMailService } from 'src/app/service/reminder-mail.service';
import { LABELS } from '../reminder-mail.i18n';
import { ReminderMailStore } from '../reminder-mail.store';
import { ConfirmStepComponent } from './confirm-step.component';
import { DialogTitleComponent } from './dialog-title.component';
import { NoteDialogComponent } from './note-dialog.component';
import { ResendDialogComponent } from './resend-dialog.component';
import { ResyncDialogComponent } from './resync-dialog.component';
import { ToggleDialogComponent } from './toggle-dialog.component';

const t = LABELS.ja;

describe('Confirm step of the dialogs', () => {
  let service: jasmine.SpyObj<ReminderMailService>;
  let lastSentAt: string | null;

  beforeEach(() => {
    lastSentAt = null;
    service = jasmine.createSpyObj('ReminderMailService', [
      'getPreview',
      'resend',
      'getCompanyUsers',
      'resyncLicense',
      'setRecipientEnabled',
      'addNote'
    ]);
    service.getPreview.and.returnValue(
      of({
        saleId: 5,
        companyName: 'Test',
        planName: 'Plan',
        expirationDate: '2027-01-31',
        daysLeft: 30,
        recipients: ['a@example.com', 'b@example.com'],
        subject: 'Subject',
        cc: null,
        attachments: [],
        html: '<p>Body</p>',
        sendEnabled: true,
        redirected: false
      })
    );
    service.getCompanyUsers.and.returnValue(
      of({
        roles: ['FrameWeb'],
        seats: { FrameWeb: 5, Webdan: 0 },
        users: [
          {
            id: 7,
            azureB2CId: 'x',
            status: 1,
            isAdmin: false,
            canResync: true,
            state: 'ok',
            name: 'User',
            email: 'u@example.com',
            licenses: ['FrameWeb', 'Webdan'],
            error: null
          }
        ]
      })
    );
    service.resend.and.returnValue(of({ status: 'sent', rejectedRecipients: [] }));
  });

  function open<T>(component: new () => T, data: unknown): ComponentFixture<T> {
    TestBed.configureTestingModule({
      declarations: [
        ConfirmStepComponent,
        DialogTitleComponent,
        NoteDialogComponent,
        ResendDialogComponent,
        ResyncDialogComponent,
        ToggleDialogComponent
      ],
      imports: [FormsModule, MatDialogModule, MatIconModule, MatProgressSpinnerModule],
      providers: [
        {
          provide: ReminderMailStore,
          useValue: {
            t: signal(t),
            today: signal('2027-01-01'),
            findCompany: () => ({ lastSentAt }),
            companyName: () => 'Test',
            licenseLabel: (names: string[]) => names.join('・'),
            errorText: () => 'failed',
            notify: () => undefined,
            refresh: () => undefined
          }
        },
        { provide: ReminderMailService, useValue: service },
        { provide: MatDialogRef, useValue: { id: 'dialog', close: () => undefined } },
        { provide: MAT_DIALOG_DATA, useValue: data }
      ]
    });
    const fixture = TestBed.createComponent(component);
    fixture.detectChanges();
    return fixture;
  }

  const text = (fixture: ComponentFixture<unknown>): string => fixture.nativeElement.textContent;

  /** The last button of the dialog: next step first, then the change itself. */
  function mainButton(fixture: ComponentFixture<unknown>): HTMLButtonElement {
    const buttons = fixture.nativeElement.querySelectorAll('mat-dialog-actions button');
    return buttons[buttons.length - 1];
  }

  function press(fixture: ComponentFixture<unknown>, element: HTMLElement) {
    element.click();
    fixture.detectChanges();
  }

  const checkBox = (fixture: ComponentFixture<unknown>): HTMLInputElement =>
    fixture.nativeElement.querySelector('.confirm-check input');

  it('sends a mail only after the warning is checked', () => {
    const fixture = open(ResendDialogComponent, 1);
    press(fixture, mainButton(fixture));
    expect(service.resend).not.toHaveBeenCalled();
    expect(text(fixture)).toContain(t.warnSendNow(2));
    expect(text(fixture)).not.toContain(t.warnSentToday);
    expect(mainButton(fixture).disabled).toBeTrue();

    press(fixture, checkBox(fixture));
    press(fixture, mainButton(fixture));
    expect(service.resend).toHaveBeenCalledTimes(1);
  });

  it('warns when a mail already went out today in Japan', () => {
    lastSentAt = '2026-12-31T15:30:00.000Z';
    const fixture = open(ResendDialogComponent, 1);
    press(fixture, mainButton(fixture));
    expect(text(fixture)).toContain(t.warnSentToday);
  });

  it('goes back to the reloaded mail when the data changed meanwhile', () => {
    service.resend.and.returnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
    const fixture = open(ResendDialogComponent, 1);
    press(fixture, mainButton(fixture));
    press(fixture, checkBox(fixture));
    press(fixture, mainButton(fixture));
    expect(service.getPreview).toHaveBeenCalledTimes(2);
    expect(checkBox(fixture)).toBeNull();
    press(fixture, mainButton(fixture));
    expect(mainButton(fixture).disabled).toBeTrue();
  });

  it('names the users who lose a license before a resync', () => {
    const fixture = open(ResyncDialogComponent, 1);
    press(fixture, mainButton(fixture));
    expect(service.resyncLicense).not.toHaveBeenCalled();
    expect(text(fixture)).toContain(t.warnLosing(1));
    expect(text(fixture)).toContain('u@example.com');
    expect(mainButton(fixture).disabled).toBeTrue();
  });

  it('warns before the last recipient is turned off, and keeps the reason on the way back', () => {
    const fixture = open(ToggleDialogComponent, {
      companyId: 1,
      recipient: { id: 3, email: 'a@example.com', enabled: 1 },
      isLastOn: true
    });
    fixture.componentInstance.reason = 'asked by phone';
    fixture.componentInstance.review();
    fixture.detectChanges();
    expect(text(fixture)).toContain(t.lastOneOff);
    expect(mainButton(fixture).disabled).toBeTrue();
    fixture.componentInstance.back();
    fixture.detectChanges();
    expect(fixture.componentInstance.reason).toBe('asked by phone');
    expect(service.setRecipientEnabled).not.toHaveBeenCalled();
  });

  it('confirms a new contact status, but saves a memo alone directly', () => {
    service.addNote.and.returnValue(of({} as ContactNote));
    const fixture = open(NoteDialogComponent, { companyId: 1, status: 'unconfirmed' });
    const dialog = fixture.componentInstance;
    dialog.status = 'not_renewing';
    dialog.next();
    fixture.detectChanges();
    expect(service.addNote).not.toHaveBeenCalled();
    expect(text(fixture)).toContain(t.warnNotRenewing);

    dialog.back();
    dialog.status = 'unconfirmed';
    dialog.note = 'called';
    dialog.next();
    expect(service.addNote).toHaveBeenCalledTimes(1);
  });
});
