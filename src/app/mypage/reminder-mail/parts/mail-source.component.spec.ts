import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatIconModule } from '@angular/material/icon';
import { LogDialogComponent } from '../dialogs/log-dialog.component';
import { LABELS } from '../reminder-mail.i18n';
import { ReminderMailStore } from '../reminder-mail.store';
import { MailSourceComponent } from './mail-source.component';

describe('MailSourceComponent', () => {
  const slackUrl = 'https://malme.slack.com/archives/C000/p1';

  function setup(mail: object) {
    const openDialog = jasmine.createSpy('openDialog');
    TestBed.configureTestingModule({
      declarations: [MailSourceComponent],
      imports: [MatIconModule],
      providers: [{ provide: ReminderMailStore, useValue: { t: signal(LABELS.ja), openDialog } }]
    });
    const fixture = TestBed.createComponent(MailSourceComponent);
    fixture.componentRef.setInput('mail', mail);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    return { element, openDialog, button: element.querySelector('button') };
  }

  it('shows only the log and Slack icons of a row imported from both', () => {
    const mail = { source: 'log_slack', sourceLog: 'line', slackUrl };
    const { element, openDialog, button } = setup(mail);
    expect(element.querySelector('.pill')).toBeNull();
    expect(button?.title).toBe(LABELS.ja.viewLog);
    expect(element.querySelector('a')?.href).toBe(slackUrl);
    button?.click();
    expect(openDialog).toHaveBeenCalledOnceWith(LogDialogComponent, mail, '720px');
  });

  it('shows only the Slack link of a row imported from Slack', () => {
    const { element, button } = setup({ source: 'slack', sourceLog: null, slackUrl });
    expect(button).toBeNull();
    expect(element.querySelector('a')?.href).toBe(slackUrl);
  });

  it('labels a row the system recorded and does not link outside Slack', () => {
    const { element } = setup({
      source: 'system',
      sourceLog: null,
      slackUrl: 'https://example.test'
    });
    expect(element.querySelector('.pill')?.textContent).toContain(LABELS.ja.sources.system);
    expect(element.querySelector('a')).toBeNull();
  });
});
