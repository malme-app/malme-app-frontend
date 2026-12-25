import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import {
  Contract,
  ContractInput,
  Plan,
  RenewalPreview
} from 'src/app/service/reminder-mail.service';
import { isSlackUrl } from '../reminder-mail.util';
import { ContractForm, contractWarnings } from './contract-form';
import { FormDialog } from './form-dialog';

export interface RenewalDialogData {
  companyId: number;
  contracts: Contract[];
}

/** Adds the next contract of a company, with one or more plans. */
@Component({
  selector: 'app-renewal-dialog',
  templateUrl: './renewal-dialog.component.html',
  standalone: false
})
export class RenewalDialogComponent extends FormDialog implements OnInit {
  readonly data = inject<RenewalDialogData>(MAT_DIALOG_DATA);
  readonly companyName = this.store.companyName(this.data.companyId);
  readonly plans = signal<Plan[] | null>(null);
  readonly contract = new ContractForm();
  readonly slackUrl = signal('');
  readonly memo = signal('');
  readonly isSlackValid = computed(
    () => !this.slackUrl().trim() || isSlackUrl(this.slackUrl().trim())
  );
  /** Exactly what the confirm step shows, and what is saved. */
  readonly checked = signal<{ input: ContractInput; preview: RenewalPreview } | null>(null);
  readonly warnings = computed(() => {
    const preview = this.checked()?.preview;
    if (!preview) return [];
    const { registration, contacts } = this.t();
    return [
      ...contractWarnings(this.t(), preview),
      ...(preview.newContactStatus
        ? [registration.warnContact(contacts[preview.newContactStatus])]
        : []),
      registration.warnNoDelete
    ];
  });
  private untouched = this.contract.snapshot();

  ngOnInit() {
    this.load(this.service.getPlans(), (plans) => {
      this.contract.continueFrom(
        this.data.contracts,
        plans.map((plan) => plan.id)
      );
      this.untouched = this.contract.snapshot();
      this.plans.set(plans);
    });
  }

  protected isDirty(): boolean {
    return (
      this.contract.snapshot() !== this.untouched ||
      !!this.slackUrl().trim() ||
      !!this.memo().trim()
    );
  }

  next() {
    const input = this.contract.value();
    if (!input) return;
    this.check(this.service.previewRenewal(this.data.companyId, input), (preview) => {
      if (preview.duplicatePlans.length) {
        this.error.set(this.t().registration.duplicatePlans(preview.duplicatePlans.join('、')));
        return;
      }
      this.checked.set({ input, preview });
      this.review();
    });
  }

  submit() {
    const checked = this.checked();
    if (!checked) return;
    const { companyId } = this.data;
    const renewal = {
      ...checked.input,
      expectedTotal: checked.preview.total,
      slackUrl: this.slackUrl().trim(),
      memo: this.memo().trim()
    };
    this.save(this.service.addRenewal(companyId, renewal), ({ licenseEffect }) => {
      this.resyncIfNeeded(companyId, licenseEffect);
      return this.t().registration.renewed;
    });
  }
}
