import { HttpErrorResponse } from '@angular/common/http';
import { ComponentType } from '@angular/cdk/portal';
import { computed, DestroyRef, inject, Injectable, Injector, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { defer, finalize, MonoTypeOperatorFunction, tap, timer } from 'rxjs';
import { NotificationService } from 'src/app/service/notification.service';
import {
  ContactStatus,
  LicenseName,
  MailHistory,
  ReminderCompany,
  ReminderMailService,
  RunStatus
} from 'src/app/service/reminder-mail.service';
import { LABELS, Language } from './reminder-mail.i18n';
import { Tone, todayJst } from './reminder-mail.util';

/** In the order shown; the first one opens by default. */
export const TABS = ['license', 'companies', 'history', 'attention'] as const;
export type Tab = (typeof TABS)[number];

export interface Badge {
  tone: Tone;
  label: string;
}

/**
 * Japanese is the only language offered on the page. Vietnamese is for support staff, from the console:
 * localStorage.setItem('reminder-mail-language', 'vi'), then reload. Remove the key to go back.
 */
const LANGUAGE_KEY = 'reminder-mail-language';
/** Long enough to see the reload icon turn when the answers come back at once. */
const MIN_RELOAD_MS = 600;
const CONTACT_TONES: Record<ContactStatus, Tone> = {
  renewing: 'green',
  not_renewing: 'grey',
  mail_stop_requested: 'blue',
  unconfirmed: 'yellow'
};
const RUN_TONES: Record<RunStatus, Tone> = {
  success: 'green',
  partial: 'yellow',
  failed: 'red',
  running: 'grey'
};

/** State shared by the tabs, the company screen and the dialogs of this page. */
@Injectable()
export class ReminderMailStore {
  readonly language = signal<Language>(localStorage.getItem(LANGUAGE_KEY) === 'vi' ? 'vi' : 'ja');
  readonly t = computed(() => LABELS[this.language()]);
  readonly today = signal(todayJst());
  readonly companies = signal<ReminderCompany[]>([]);
  readonly state = signal<'loading' | 'ready' | 'failed' | 'forbidden'>('loading');
  /** Goes up after every change, so each screen loads its data again. */
  readonly version = signal(0);
  /** True from a click on the reload button until every request it started has ended. */
  readonly reloading = signal(false);
  // Kept in the address so that reload and the browser's back button work.
  readonly tab = signal<Tab>(TABS[0]);
  readonly companyId = signal<number | null>(null);

  private pendingRequests = 0;
  private reloadFailed = false;
  private readonly service = inject(ReminderMailService);
  private readonly notification = inject(NotificationService);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((query) => {
      this.tab.set(TABS.find((tab) => tab === query.get('tab')) ?? TABS[0]);
      this.companyId.set(Number(query.get('company')) || null);
    });
    this.loadCompanies();
  }

  openTab(tab: Tab) {
    this.router.navigate([], { queryParams: { tab } });
  }

  openCompany(companyId: number) {
    this.router.navigate([], { queryParams: { tab: this.tab(), company: companyId } });
    window.scrollTo(0, 0);
  }

  refresh() {
    this.loadCompanies();
    this.version.update((version) => version + 1);
  }

  /** The reload button: loads everything again and says when it is done. */
  reload() {
    if (this.reloading()) return;
    this.reloading.set(true);
    this.reloadFailed = false;
    timer(MIN_RELOAD_MS).pipe(this.track(), takeUntilDestroyed(this.destroyRef)).subscribe();
    this.refresh();
  }

  /** Counts a request, so that the reload button knows when all of them have ended. */
  track<T>(): MonoTypeOperatorFunction<T> {
    return (source) =>
      defer(() => {
        this.pendingRequests++;
        return source.pipe(
          tap({ error: () => (this.reloadFailed = true) }),
          finalize(() => {
            this.pendingRequests--;
            // Later, because a screen may cancel a request only to send it again.
            queueMicrotask(() => this.finishReload());
          })
        );
      });
  }

  openDialog<T>(component: ComponentType<T>, data: unknown, width = '480px') {
    // The page's injector gives the dialog this same store.
    return this.dialog.open(component, {
      data,
      width,
      maxWidth: '95vw',
      panelClass: 'mm',
      injector: this.injector,
      closePredicate: (_result, _config, dialog) =>
        (dialog as { canClose?: () => boolean } | null)?.canClose?.() ?? true
    });
  }

  notify(message: string) {
    this.notification.showNotification(message);
  }

  async copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      this.notify(this.t().copied);
    } catch {
      this.notify(this.t().copyFailed);
    }
  }

  showError(error: HttpErrorResponse, fallback = this.t().loadError) {
    this.notify(this.errorText(error, fallback));
  }

  errorText(error: HttpErrorResponse, fallback: string): string {
    if (error.status === 403) return this.t().forbidden;
    // These carry a Japanese message written for this screen, unless a field has a wrong format.
    const detail = [400, 404, 409, 502].includes(error.status) ? error.error?.message : null;
    if (typeof detail !== 'string') return fallback;
    return this.language() === 'ja' ? detail : `${fallback} (${detail})`;
  }

  companyLabel(company: {
    companyId: number;
    companyName: string;
    departmentName: string | null;
  }): string {
    const name = [company.companyName, company.departmentName].filter(Boolean).join(' ');
    return name || `ID ${company.companyId}`;
  }

  findCompany(companyId: number): ReminderCompany | undefined {
    return this.companies().find((company) => company.companyId === companyId);
  }

  companyName(companyId: number): string {
    const company = this.findCompany(companyId);
    return company ? this.companyLabel(company) : `ID ${companyId}`;
  }

  enabledCount(company: { recipients: { enabled: number }[] }): number {
    return company.recipients.filter((recipient) => recipient.enabled === 1).length;
  }

  licenseLabel(licenses: LicenseName[]): string {
    return licenses.map((name) => (name === 'Webdan' ? 'WebDan' : name)).join('・');
  }

  contactBadge(status: ContactStatus): Badge {
    return { tone: CONTACT_TONES[status], label: this.t().contacts[status] };
  }

  runBadge(status: RunStatus): Badge {
    return { tone: RUN_TONES[status], label: this.t().runStatuses[status] };
  }

  mailBadge(mail: MailHistory): Badge {
    if (mail.status === 'sent' && mail.rejectedRecipients.length > 0) {
      return { tone: 'yellow', label: this.t().partial };
    }
    const tone = mail.status === 'sent' ? 'green' : mail.status === 'failed' ? 'red' : 'grey';
    return { tone, label: this.t().mailStatuses[mail.status] };
  }

  private finishReload() {
    if (!this.reloading() || this.pendingRequests > 0 || this.destroyRef.destroyed) return;
    this.reloading.set(false);
    // A failed request has already shown its own message.
    if (!this.reloadFailed) this.notify(this.t().reloaded);
  }

  private loadCompanies() {
    this.today.set(todayJst());
    this.service
      .getCompanies()
      .pipe(this.track(), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (companies) => {
          this.companies.set(companies);
          this.state.set('ready');
        },
        error: (error) => {
          if (error.status === 403) {
            this.companies.set([]);
            this.state.set('forbidden');
            return;
          }
          if (this.state() !== 'ready') this.state.set('failed');
          this.showError(error);
        }
      });
  }
}
