import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ReminderMailService } from 'src/app/service/reminder-mail.service';
import { CompanyDetailComponent } from './company-detail.component';
import { LABELS } from './reminder-mail.i18n';
import { ReminderMailStore } from './reminder-mail.store';

describe('CompanyDetailComponent resend button', () => {
  function reason(company: object, enabled: number) {
    TestBed.configureTestingModule({
      declarations: [CompanyDetailComponent],
      providers: [
        {
          provide: ReminderMailStore,
          useValue: {
            t: signal(LABELS.ja),
            version: signal(0),
            companies: signal([{ companyId: 1, ...company }]),
            enabledCount: () => enabled
          }
        },
        { provide: ReminderMailService, useValue: {} }
      ]
    }).overrideComponent(CompanyDetailComponent, { set: { template: '' } });
    const fixture = TestBed.createComponent(CompanyDetailComponent);
    fixture.componentRef.setInput('companyId', 1);
    return fixture.componentInstance.resendBlock();
  }

  it('is blocked when the contract is over', () => {
    expect(reason({ expirationDate: '2026-10-30', expired: true }, 1)).toBe(
      LABELS.ja.resendNoContract
    );
  });

  it('is blocked when every recipient is off', () => {
    expect(reason({ expirationDate: '2027-04-29', expired: false }, 0)).toBe(
      LABELS.ja.resendNoRecipient
    );
  });

  it('is open with a running contract and a recipient', () => {
    expect(reason({ expirationDate: '2027-04-29', expired: false }, 1)).toBe('');
  });
});
