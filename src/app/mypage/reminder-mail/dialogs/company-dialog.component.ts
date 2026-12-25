import { Component, computed, OnInit, signal } from '@angular/core';
import {
  CompanyPreview,
  ContractInput,
  ContractPreview,
  type NewUser,
  Plan
} from 'src/app/service/reminder-mail.service';
import { isEmail, isSlackUrl } from '../reminder-mail.util';
import { ContractForm, contractWarnings } from './contract-form';
import { FormDialog } from './form-dialog';
import { lookupProblem } from './user-dialog.component';

/** Same limit as the backend, for users and for recipients. */
const MAX_EMAILS = 50;
const [COMPANY, CONTRACT, USERS, RECIPIENTS] = [0, 1, 2, 3];

interface ListedUser extends NewUser {
  name: string | null;
  accountEnabled: boolean;
}

/** Registers a new customer in four steps: company, contract, users, recipients. */
@Component({
  selector: 'app-company-dialog',
  templateUrl: './company-dialog.component.html',
  standalone: false
})
export class CompanyDialogComponent extends FormDialog implements OnInit {
  readonly step = signal(COMPANY);
  readonly companyName = signal('');
  readonly departmentName = signal('');
  readonly similar = signal<string[]>([]);
  readonly plans = signal<Plan[] | null>(null);
  readonly contract = new ContractForm();
  readonly userEmail = signal('');
  readonly isAdmin = signal(false);
  readonly users = signal<ListedUser[]>([]);
  readonly recipientEmail = signal('');
  readonly recipients = signal<string[]>([]);
  readonly slackUrl = signal('');
  readonly memo = signal('');
  readonly checked = signal<{ input: ContractInput; preview: ContractPreview } | null>(null);

  readonly name = computed(() => ({
    companyName: this.companyName().trim(),
    departmentName: this.departmentName().trim()
  }));
  readonly fullName = computed(() =>
    [this.name().companyName, this.name().departmentName].filter(Boolean).join(' ')
  );
  readonly userAddress = computed(() => this.userEmail().trim().toLowerCase());
  readonly recipientAddress = computed(() => this.recipientEmail().trim().toLowerCase());
  readonly isUserValid = computed(() => isEmail(this.userAddress()));
  readonly isRecipientValid = computed(() => isEmail(this.recipientAddress()));
  readonly missingRecipients = computed(() =>
    this.users()
      .map((user) => user.email)
      .filter((email) => !this.recipients().includes(email))
  );
  readonly canContinue = computed(() => {
    switch (this.step()) {
      case COMPANY:
        return !!this.name().companyName;
      case CONTRACT:
        return !!this.contract.value();
      case USERS:
        return !this.userAddress();
      default:
        return (
          !this.recipientAddress() &&
          (!this.slackUrl().trim() || isSlackUrl(this.slackUrl().trim()))
        );
    }
  });
  readonly warnings = computed(() => {
    const preview = this.checked()?.preview;
    if (!preview) return [];
    const { registration } = this.t();
    return [
      ...contractWarnings(this.t(), preview),
      ...(this.similar().length ? [registration.warnSimilar(this.similar().join('、'))] : []),
      ...(this.users().length ? [] : [registration.warnNoUsers]),
      ...(this.recipients().length ? [] : [registration.warnNoRecipients]),
      registration.warnNoDelete
    ];
  });
  private readonly untouched = this.contract.snapshot();
  /** The name whose similar companies were shown to the staff. */
  private acceptedName = '';

  ngOnInit() {
    this.load(this.service.getPlans(), (plans) => this.plans.set(plans));
  }

  protected isDirty(): boolean {
    return (
      !!this.fullName() ||
      this.contract.snapshot() !== this.untouched ||
      this.users().length > 0 ||
      this.recipients().length > 0 ||
      !!(this.userAddress() || this.recipientAddress()) ||
      !!(this.slackUrl().trim() || this.memo().trim())
    );
  }

  previous() {
    this.error.set('');
    this.step.update((step) => step - 1);
  }

  next() {
    if (!this.canContinue() || this.isBusy()) return;
    this.error.set('');
    if (this.step() === COMPANY) this.checkName();
    else if (this.step() === RECIPIENTS) this.checkAll();
    else this.step.update((step) => step + 1);
  }

  /** A new name has to be compared again. */
  resetSimilar() {
    this.similar.set([]);
  }

  addUser() {
    const email = this.userAddress();
    if (
      !this.isUserValid() ||
      !this.canList(
        email,
        this.users().map((user) => user.email)
      )
    )
      return;
    this.check(this.service.lookupUser(email), (account) => {
      const problem = lookupProblem(this.t(), email, account);
      if (problem || !account.found) {
        this.error.set(problem);
        return;
      }
      const { name, accountEnabled } = account;
      this.users.update((users) => [
        ...users,
        { email, name, accountEnabled, isAdmin: this.isAdmin() }
      ]);
      this.userEmail.set('');
      this.isAdmin.set(false);
    });
  }

  removeUser(email: string) {
    this.users.update((users) => users.filter((user) => user.email !== email));
  }

  addRecipient() {
    const email = this.recipientAddress();
    if (!this.isRecipientValid() || !this.canList(email, this.recipients())) return;
    this.error.set('');
    this.recipients.update((recipients) => [...recipients, email]);
    this.recipientEmail.set('');
  }

  addUserEmails() {
    this.recipients.update((recipients) =>
      [...recipients, ...this.missingRecipients()].slice(0, MAX_EMAILS)
    );
  }

  removeRecipient(email: string) {
    this.recipients.update((recipients) => recipients.filter((item) => item !== email));
  }

  submit() {
    const checked = this.checked();
    if (!checked) return;
    const company = {
      ...this.name(),
      contract: { ...checked.input, expectedTotal: checked.preview.total },
      users: this.users().map(({ email, isAdmin }) => ({ email, isAdmin })),
      recipientEmails: this.recipients(),
      slackUrl: this.slackUrl().trim(),
      memo: this.memo().trim()
    };
    this.save(this.service.createCompany(company), ({ companyId, licenseEffect }) => {
      this.store.openCompany(companyId);
      if (company.users.length) this.resyncIfNeeded(companyId, licenseEffect);
      return this.t().registration.companySaved;
    });
  }

  private canList(email: string, listed: string[]): boolean {
    const { registration } = this.t();
    if (listed.includes(email)) this.error.set(registration.alreadyListed);
    else if (listed.length >= MAX_EMAILS) this.error.set(registration.listFull(MAX_EMAILS));
    else return true;
    return false;
  }

  private checkName() {
    const name = this.fullName();
    this.check(this.service.previewCompany(this.name()), (preview) => {
      if (!this.isNewCompany(preview)) return;
      if (this.similar().length && this.acceptedName !== name) {
        // The next press on the button means: this is another company.
        this.acceptedName = name;
        return;
      }
      this.acceptedName = name;
      this.step.set(CONTRACT);
    });
  }

  private checkAll() {
    const input = this.contract.value();
    if (!input) return;
    this.check(this.service.previewCompany({ ...this.name(), contract: input }), (preview) => {
      if (!this.isNewCompany(preview) || !preview.contract) return;
      this.checked.set({ input, preview: preview.contract });
      this.review();
    });
  }

  private isNewCompany({ duplicate, similar }: CompanyPreview): boolean {
    this.similar.set(similar.map((company) => this.store.companyLabel(company)));
    if (!duplicate) return true;
    const name = this.store.companyLabel(duplicate);
    this.error.set(this.t().registration.duplicateCompany(name));
    return false;
  }
}
