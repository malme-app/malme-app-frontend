import { HttpErrorResponse } from '@angular/common/http';
import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { Observable, of, Subject, throwError } from 'rxjs';
import { NotificationService } from 'src/app/service/notification.service';
import { ReminderMailService } from 'src/app/service/reminder-mail.service';
import { ReminderMailStore } from './reminder-mail.store';

describe('ReminderMailStore', () => {
  const languageKey = 'reminder-mail-language';

  beforeEach(() => localStorage.removeItem(languageKey));
  afterEach(() => localStorage.removeItem(languageKey));

  function storeAfter(status: number) {
    return storeWith(() => throwError(() => new HttpErrorResponse({ status })));
  }

  function storeWith(getCompanies: () => Observable<unknown>, showNotification = () => undefined) {
    TestBed.configureTestingModule({
      providers: [
        ReminderMailStore,
        {
          provide: ReminderMailService,
          useValue: { getCompanies }
        },
        { provide: NotificationService, useValue: { showNotification } },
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

  it('says the reload is done only after every request has ended', fakeAsync(() => {
    const getCompanies = jasmine.createSpy().and.returnValue(of([]));
    const notify = jasmine.createSpy();
    const store = storeWith(getCompanies, notify);
    const slow = new Subject<void>();
    store.reload();
    slow.pipe(store.track()).subscribe();
    store.reload();
    tick(1000);
    expect(getCompanies).toHaveBeenCalledTimes(2);
    expect(store.reloading()).toBeTrue();
    expect(notify).not.toHaveBeenCalled();
    slow.complete();
    tick();
    expect(store.reloading()).toBeFalse();
    expect(notify).toHaveBeenCalledOnceWith(store.t().reloaded);
  }));

  it('does not say the reload is done when a request failed', fakeAsync(() => {
    const notify = jasmine.createSpy();
    const store = storeWith(() => throwError(() => new HttpErrorResponse({ status: 500 })), notify);
    notify.calls.reset();
    store.reload();
    tick(1000);
    expect(store.reloading()).toBeFalse();
    expect(notify).toHaveBeenCalledOnceWith(store.t().loadError);
  }));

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
