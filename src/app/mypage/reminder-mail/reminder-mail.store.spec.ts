import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { NotificationService } from 'src/app/service/notification.service';
import { ReminderMailService } from 'src/app/service/reminder-mail.service';
import { ReminderMailStore } from './reminder-mail.store';

describe('ReminderMailStore', () => {
  function stateAfter(status: number) {
    TestBed.configureTestingModule({
      providers: [
        ReminderMailStore,
        {
          provide: ReminderMailService,
          useValue: { getCompanies: () => throwError(() => new HttpErrorResponse({ status })) }
        },
        { provide: NotificationService, useValue: { showNotification: () => undefined } },
        { provide: MatDialog, useValue: {} },
        { provide: Router, useValue: {} },
        { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap({})) } }
      ]
    });
    return TestBed.inject(ReminderMailStore).state();
  }

  it('tells a missing permission apart from a failed load', () => {
    expect(stateAfter(403)).toBe('forbidden');
  });

  it('keeps the retry state for other errors', () => {
    expect(stateAfter(500)).toBe('failed');
  });
});
