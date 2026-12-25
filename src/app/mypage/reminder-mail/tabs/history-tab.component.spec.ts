import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { identity, of, Subject } from 'rxjs';
import { ReminderMailService } from 'src/app/service/reminder-mail.service';
import { LABELS } from '../reminder-mail.i18n';
import { ReminderMailStore } from '../reminder-mail.store';
import { NO_RANGE } from '../reminder-mail.util';
import { HistoryTabComponent } from './history-tab.component';

describe('HistoryTabComponent loading', () => {
  const range = { from: '2026-01-01', to: '2026-01-31' };

  function setup() {
    const first = new Subject<{ data: unknown[]; total: number }>();
    const getHistory = jasmine
      .createSpy('getHistory')
      .and.returnValues(first, ...Array(20).fill(of({ data: [], total: 5000 })));
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ReminderMailStore,
          useValue: {
            t: signal(LABELS.ja),
            today: signal('2026-12-24'),
            version: signal(0),
            track: () => identity
          }
        },
        { provide: ReminderMailService, useValue: { getHistory } }
      ]
    });
    const tab = TestBed.runInInjectionContext(() => new HistoryTabComponent());
    TestBed.tick();
    return { tab, first, getHistory };
  }

  it('asks the server for dates chosen before the first load showed it was capped', () => {
    const { tab, first, getHistory } = setup();
    tab.range.set(range);
    TestBed.tick();
    expect(getHistory.calls.allArgs().every(([period]) => period === NO_RANGE)).toBeTrue();

    first.next({ data: [], total: 5000 });
    first.complete();
    TestBed.tick();
    expect(getHistory.calls.mostRecent().args[0]).toEqual(range);
  });

  it('does not load again for a date change when everything is already loaded', () => {
    const { tab, first, getHistory } = setup();
    first.next({ data: [], total: 0 });
    first.complete();
    tab.range.set(range);
    TestBed.tick();
    expect(getHistory).toHaveBeenCalledTimes(1);
  });
});
