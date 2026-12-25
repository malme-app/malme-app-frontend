import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { identity, of } from 'rxjs';
import { LicenseRun, ReminderMailService, RunStatus } from 'src/app/service/reminder-mail.service';
import { LABELS } from '../reminder-mail.i18n';
import { ReminderMailStore } from '../reminder-mail.store';
import { LicenseTabComponent } from './license-tab.component';

describe('LicenseTabComponent calendar', () => {
  const run = (id: number, status: RunStatus) =>
    ({
      id,
      status,
      companyId: 1,
      companyName: 'Test Company',
      action: 'resync',
      createAt: '2026-12-10T01:00:00.000Z'
    } as LicenseRun);

  function setup() {
    const event = {
      at: '2026-12-20T01:00:00.000Z',
      action: 'off',
      companyId: 1,
      companyName: 'Test Company',
      planNames: ['FrameWeb']
    };
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ReminderMailStore,
          useValue: {
            t: signal(LABELS.ja),
            today: signal('2026-12-24'),
            version: signal(0),
            track: () => identity,
            runBadge: () => ({ tone: 'green', label: '' })
          }
        },
        {
          provide: ReminderMailService,
          useValue: {
            getLicenseSchedule: () => of([event]),
            getLicenseRuns: () => of([run(1, 'success'), run(2, 'failed'), run(3, 'running')])
          }
        }
      ]
    });
    const tab = TestBed.runInInjectionContext(() => new LicenseTabComponent());
    TestBed.tick();
    return tab;
  }

  const labels = (tab: LicenseTabComponent) => tab.events().map((event) => event.label);

  it('shows planned changes and only the runs that need a check by default', () => {
    expect(labels(setup())).toEqual([LABELS.ja.reasons.license_error, LABELS.ja.turnOff]);
  });

  it('shows the successful runs when that result is selected', () => {
    const tab = setup();
    tab.values.set({ result: 'success' });
    expect(labels(tab)).toEqual([LABELS.ja.runStatuses.success]);
  });

  it('shows only the problems when that result is selected', () => {
    const tab = setup();
    tab.values.set({ result: 'problem' });
    expect(labels(tab)).toEqual([LABELS.ja.reasons.license_error]);
  });
});
