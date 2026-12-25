import { Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { LicenseName, MALME_COMPANY_ID, UserLookup } from 'src/app/service/reminder-mail.service';
import type { Labels } from '../reminder-mail.i18n';
import { isEmail } from '../reminder-mail.util';
import { FormDialog } from './form-dialog';

export interface UserDialogData {
  companyId: number;
  /** Licenses of the contract that runs now. */
  licenses: LicenseName[];
}

export type FoundUser = Extract<UserLookup, { found: true }>;

/** Why an account cannot be added, or empty when it can. */
export function lookupProblem(t: Labels, email: string, account: UserLookup): string {
  const { registration } = t;
  if (!account.found) return registration.notInAzure(email);
  if (account.membership === 'this_company') return registration.alreadyMember(email);
  if (account.membership === 'other_company') {
    return registration.otherCompany(email, account.currentCompanyName ?? '');
  }
  return '';
}

/** Adds somebody who already has an Azure account to a company. */
@Component({
  selector: 'app-user-dialog',
  templateUrl: './user-dialog.component.html',
  standalone: false
})
export class UserDialogComponent extends FormDialog {
  readonly data = inject<UserDialogData>(MAT_DIALOG_DATA);
  readonly companyName = this.store.companyName(this.data.companyId);
  /** The backend refuses new admins of Malme itself. */
  readonly canBeAdmin = this.data.companyId !== MALME_COMPANY_ID;
  readonly email = signal('');
  readonly isAdmin = signal(false);
  readonly account = signal<FoundUser | null>(null);
  readonly address = computed(() => this.email().trim().toLowerCase());
  readonly isEmailValid = computed(() => isEmail(this.address()));
  readonly warnings = computed(() => {
    const { registration } = this.t();
    const { licenses } = this.data;
    return [
      registration.warnUserAdded(this.companyName),
      licenses.length
        ? registration.warnUserLicense(this.store.licenseLabel(licenses))
        : registration.warnUserNoLicense,
      ...(this.account()?.accountEnabled === false ? [registration.accountDisabled] : []),
      registration.warnNoDelete
    ];
  });

  protected isDirty(): boolean {
    return !!this.address();
  }

  next() {
    if (!this.isEmailValid()) return;
    const email = this.address();
    this.check(this.service.lookupUser(email, this.data.companyId), (account) => {
      const problem = lookupProblem(this.t(), email, account);
      if (problem || !account.found) {
        this.error.set(problem);
        return;
      }
      this.account.set(account);
      this.review();
    });
  }

  submit() {
    const account = this.account();
    if (!account) return;
    const { companyId } = this.data;
    const user = { email: account.email, isAdmin: this.isAdmin() };
    this.save(this.service.addUser(companyId, user), ({ needsResync }) => {
      if (needsResync) this.openResync(companyId);
      return this.t().registration.userSaved;
    });
  }
}
