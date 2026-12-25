import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { NotificationService } from 'src/app/service/notification.service';
import { ReminderMailService } from 'src/app/service/reminder-mail.service';
import { ReminderMailStore } from './reminder-mail.store';

describe('ReminderMailStore', () => {
  const languageKey = 'reminder-mail-language';

  beforeEach(() => localStorage.removeItem(languageKey));
  afterEach(() => localStorage.removeItem(languageKey));

  function storeAfter(status: number) {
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
    return TestBed.inject(ReminderMailStore);
  }

  it('tells a missing permission apart from a failed load', () => {
    expect(storeAfter(403).state()).toBe('forbidden');
  });

  it('keeps the retry state for other errors', () => {
    expect(storeAfter(500).state()).toBe('failed');
  });

  it('opens the license schedule first', () => {
    expect(storeAfter(500).tab()).toBe('license');
  });

  it('is Japanese unless the browser storage asks for Vietnamese', () => {
    expect(storeAfter(500).language()).toBe('ja');
  });

  it('is Vietnamese when the browser storage asks for it', () => {
    localStorage.setItem(languageKey, 'vi');
    expect(storeAfter(500).language()).toBe('vi');
  });

  it('ignores any other stored language', () => {
    localStorage.setItem(languageKey, 'en');
    expect(storeAfter(500).language()).toBe('ja');
  });
});
