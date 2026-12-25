import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
  untracked
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import {
  CompanyChange,
  CompanyDetail,
  CompanyUsers,
  Contract,
  EmailRecipient,
  LicenseName,
  MailHistory,
  ReminderMailService
} from 'src/app/service/reminder-mail.service';
import { NoteDialogComponent, NoteDialogData } from './dialogs/note-dialog.component';
import { PaymentDialogComponent, PaymentDialogData } from './dialogs/payment-dialog.component';
import { RenewalDialogComponent, RenewalDialogData } from './dialogs/renewal-dialog.component';
import { ResendDialogComponent } from './dialogs/resend-dialog.component';
import { ResyncDialogComponent } from './dialogs/resync-dialog.component';
import { SummaryDialogComponent, SummaryDialogData } from './dialogs/summary-dialog.component';
import { ToggleDialogComponent, ToggleDialogData } from './dialogs/toggle-dialog.component';
import { UserDialogComponent, UserDialogData } from './dialogs/user-dialog.component';
import { ReminderMailStore } from './reminder-mail.store';
import { isSlackUrl, jstDate, jstDateTime, lastValidDay, Tone } from './reminder-mail.util';

interface TimelineItem {
  createAt: string;
  icon: string;
  title: string;
  tone: Tone;
  badge?: string;
  by: string | null;
  text: string;
  error?: string | null;
  slackUrl: string | null;
  mail?: MailHistory;
}

const TIMELINE_SIZE = 10;
const REGISTRATION_ICONS: Record<CompanyChange['type'], string> = {
  renewal_added: 'autorenew',
  company_created: 'business',
  payment_date_set: 'payments',
  user_added: 'person_add'
};
const AZURE_USER_URL =
  'https://portal.azure.com/#@malmeapp.onmicrosoft.com/view/Microsoft_AAD_UsersAndTenants/UserProfileMenuBlade/~/overview/userId/';

/** Everything about one company: contract, licenses, recipients, users and contact history. */
@Component({
  selector: 'app-company-detail',
  templateUrl: './company-detail.component.html',
  standalone: false
})
export class CompanyDetailComponent {
  readonly companyId = input.required<number>();
  readonly store = inject(ReminderMailStore);
  readonly t = this.store.t;
  readonly jstDate = jstDate;
  readonly jstDateTime = jstDateTime;
  readonly lastValidDay = lastValidDay;
  readonly isSlackUrl = isSlackUrl;

  readonly detail = signal<CompanyDetail | null>(null);
  readonly access = signal<CompanyUsers | null>(null);
  readonly registrations = signal<CompanyChange[]>([]);
  readonly detailFailed = signal(false);
  readonly accessFailed = signal(false);
  readonly showAll = signal(false);

  readonly company = computed(() =>
    this.store.companies().find((company) => company.companyId === this.companyId())
  );
  readonly enabledCount = computed(() =>
    this.store.enabledCount(this.detail() ?? { recipients: [] })
  );
  /** Why the reminder cannot be sent now, or empty when it can. */
  readonly resendBlock = computed(() => {
    const company = this.company();
    if (!company?.expirationDate || company.expired) return this.t().resendNoContract;
    return this.enabledCount() ? '' : this.t().resendNoRecipient;
  });
  readonly lastRun = computed(() => this.detail()?.runs[0]);
  /** The contract card shows the first one, the latest. */
  readonly otherContracts = computed(() => (this.detail()?.contracts ?? []).slice(1));
  readonly emails = computed(() =>
    (this.access()?.users ?? []).flatMap((user) => user.email ?? [])
  );
  readonly timeline = computed<TimelineItem[]>(() => {
    const detail = this.detail();
    if (!detail) return [];
    const t = this.t();
    // A note saved by a renewal is shown as the badge of that renewal.
    const ownNotes = new Set(this.registrations().map((change) => change.contactNoteId));
    return [
      ...this.registrations().map((change): TimelineItem => {
        const note = detail.notes.find((item) => item.id === change.contactNoteId);
        return {
          ...change,
          icon: REGISTRATION_ICONS[change.type],
          title: t.registration.history[change.type],
          tone: note ? this.store.contactBadge(note.status).tone : 'grey',
          badge: note && t.contacts[note.status],
          by: change.staffEmail,
          text: [this.registrationText(change), change.memo].filter(Boolean).join('\n')
        };
      }),
      ...detail.notes
        .filter((note) => !ownNotes.has(note.id))
        .map(
          (note): TimelineItem => ({
            ...note,
            icon: 'chat_bubble_outline',
            title: t.noteTitle,
            tone: this.store.contactBadge(note.status).tone,
            badge: t.contacts[note.status],
            by: note.createdByEmail,
            text: note.note
          })
        ),
      ...detail.changes.map((change): TimelineItem => {
        const enabled = Number(change.enabled) === 1;
        return {
          ...change,
          icon: enabled ? 'notifications_none' : 'notifications_off',
          title: enabled ? t.recipientOn : t.recipientOff,
          tone: 'grey',
          by: change.changedByEmail,
          text: `${change.email}\n${change.reason}`
        };
      }),
      ...detail.mails.map((mail): TimelineItem => {
        const badge = this.store.mailBadge(mail);
        return {
          ...mail,
          icon: 'mail_outline',
          title: mail.trigger === 'auto' ? t.autoSend : t.manualSend,
          tone: badge.tone,
          badge: badge.label,
          by: mail.sentByEmail,
          text: mail.recipients.join(', '),
          error: mail.errorMessage,
          mail
        };
      }),
      ...detail.runs.map((run): TimelineItem => {
        const badge = this.store.runBadge(run.status);
        return {
          ...run,
          icon: 'sync',
          title: t.runActions[run.action],
          tone: badge.tone,
          badge: badge.label,
          by: run.trigger === 'auto' ? t.runAuto : run.runByEmail,
          text: this.store.licenseLabel(run.roles) || t.noLicense,
          error: (run.users ?? [])
            .filter((user) => user.error)
            .map((user) => `${user.email ?? 'ID ' + user.userId}: ${user.error}`)
            .join('\n'),
          slackUrl: null
        };
      })
    ].sort((a, b) => b.createAt.localeCompare(a.createAt));
  });
  readonly visibleTimeline = computed(() =>
    this.showAll() ? this.timeline() : this.timeline().slice(0, TIMELINE_SIZE)
  );

  private readonly service = inject(ReminderMailService);
  private readonly destroyRef = inject(DestroyRef);
  private requests = new Subscription();

  constructor() {
    effect(() => {
      const companyId = this.companyId();
      this.store.version();
      untracked(() => this.load(companyId));
    });
  }

  azureUrl(azureB2CId: string): string {
    return AZURE_USER_URL + encodeURIComponent(azureB2CId);
  }

  addNote() {
    const data: NoteDialogData = {
      companyId: this.companyId(),
      status: this.company()?.contactStatus ?? 'unconfirmed'
    };
    this.store.openDialog(NoteDialogComponent, data);
  }

  toggle(recipient: EmailRecipient) {
    const data: ToggleDialogData = {
      companyId: this.companyId(),
      recipient,
      isLastOn: recipient.enabled === 1 && this.enabledCount() === 1
    };
    this.store.openDialog(ToggleDialogComponent, data);
  }

  resend() {
    this.store.openDialog(ResendDialogComponent, this.companyId(), '560px');
  }

  resync() {
    this.store.openDialog(ResyncDialogComponent, this.companyId(), '560px');
  }

  renew(contracts: Contract[]) {
    const data: RenewalDialogData = { companyId: this.companyId(), contracts };
    this.store.openDialog(RenewalDialogComponent, data, '640px');
  }

  setPayment(contract: Contract) {
    const data: PaymentDialogData = { companyId: this.companyId(), contract };
    this.store.openDialog(PaymentDialogComponent, data);
  }

  paymentLabel(contract: Contract): string {
    const { changePayment, setPayment } = this.t().registration;
    return contract.payAt && !contract.paymentUnconfirmed ? changePayment : setPayment;
  }

  addUser(licenses: LicenseName[]) {
    const data: UserDialogData = { companyId: this.companyId(), licenses };
    this.store.openDialog(UserDialogComponent, data);
  }

  copySummary() {
    const company = this.company();
    const detail = this.detail();
    if (!company || !detail) return;
    const data: SummaryDialogData = { company, detail };
    this.store.openDialog(SummaryDialogComponent, data);
  }

  private registrationText(change: CompanyChange): string {
    const t = this.t();
    const { registration } = t;
    if (change.type === 'user_added') {
      const { name, email, isAdmin } = change.data;
      return `${[name, email].filter(Boolean).join(' · ')}（${isAdmin ? t.admin : t.member}）`;
    }
    if (change.type === 'payment_date_set') {
      const { planName, previousPayAt, wasUnconfirmed, paymentDate } = change.data;
      const before = wasUnconfirmed
        ? registration.paymentUnconfirmed
        : previousPayAt
        ? jstDate(previousPayAt)
        : registration.waiting;
      return `${planName}\n${registration.paymentDate}: ${before} → ${paymentDate}`;
    }
    const { plans, total, startDate, endDate, paymentDate, allowBeforePayment } = change.data;
    const payment = allowBeforePayment
      ? registration.payments.early
      : paymentDate ?? registration.waiting;
    return [
      plans.map((plan) => `${plan.planName} × ${plan.licenses}`).join('、'),
      `${startDate} – ${endDate} · ¥${total.toLocaleString('ja-JP')}`,
      `${registration.paymentDate}: ${payment}`
    ].join('\n');
  }

  private load(companyId: number) {
    // Cancel the previous requests so a slow answer cannot show another company's data.
    this.requests.unsubscribe();
    this.requests = new Subscription();
    if (this.detail()?.companyId !== companyId) {
      this.detail.set(null);
      this.access.set(null);
      this.registrations.set([]);
      this.showAll.set(false);
    }
    this.detailFailed.set(false);
    this.accessFailed.set(false);
    this.requests.add(
      this.service
        .getCompany(companyId)
        .pipe(this.store.track(), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (detail) => this.detail.set(detail),
          error: (error) => {
            this.detailFailed.set(true);
            this.store.showError(error);
          }
        })
    );
    this.requests.add(
      this.service
        .getCompanyChanges(companyId)
        .pipe(this.store.track(), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (changes) => this.registrations.set(changes),
          error: (error) => this.store.showError(error)
        })
    );
    // Azure answers slowly, so the users come in after the rest.
    this.requests.add(
      this.service
        .getCompanyUsers(companyId)
        .pipe(this.store.track(), takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (access) => this.access.set(access),
          error: () => this.accessFailed.set(true)
        })
    );
  }
}
