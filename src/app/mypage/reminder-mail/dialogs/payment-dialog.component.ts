import { Component, computed, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Contract, LicenseEffect } from 'src/app/service/reminder-mail.service';
import { jstDate, lastValidDay } from '../reminder-mail.util';
import { FormDialog } from './form-dialog';

export interface PaymentDialogData {
  companyId: number;
  contract: Contract;
}

/** Sets or corrects the payment date of one contract. */
@Component({
  selector: 'app-payment-dialog',
  templateUrl: './payment-dialog.component.html',
  standalone: false
})
export class PaymentDialogComponent extends FormDialog {
  readonly data = inject<PaymentDialogData>(MAT_DIALOG_DATA);
  readonly companyName = this.store.companyName(this.data.companyId);
  readonly contract = signal(this.data.contract);
  readonly paymentDate = signal('');
  readonly memo = signal('');
  readonly jstDate = jstDate;
  readonly lastValidDay = lastValidDay;

  /** A provisional date is not a payment date the staff has to know. */
  readonly currentDate = computed(() => {
    const { payAt, paymentUnconfirmed } = this.contract();
    return payAt && !paymentUnconfirmed ? jstDate(payAt) : '';
  });
  readonly currentText = computed(() => {
    const { registration } = this.t();
    if (this.contract().paymentUnconfirmed) return registration.paymentUnconfirmed;
    return this.currentDate() || registration.waiting;
  });
  readonly isFuture = computed(() => this.paymentDate() > this.store.today());
  readonly isSame = computed(
    () => !!this.paymentDate() && this.paymentDate() === this.currentDate()
  );
  /** Same rule as the backend, whose answer decides after the save. */
  readonly effect = computed<LicenseEffect>(() => {
    const { payAt, start, end } = this.contract();
    const now = Date.now();
    if (payAt) return 'unchanged';
    if (end && Date.parse(end) <= now) return 'already_ended';
    return start && Date.parse(start) > now ? 'starts_automatically' : 'needs_resync';
  });

  protected isDirty(): boolean {
    return !!this.paymentDate() || !!this.memo().trim();
  }

  protected override onConflict() {
    const [firstSale] = this.contract().saleIds;
    this.load(this.service.getCompany(this.data.companyId), (detail) => {
      const contract = detail.contracts.find((item) => item.saleIds.includes(firstSale));
      if (contract) this.contract.set(contract);
    });
  }

  submit() {
    const { companyId } = this.data;
    const { saleIds, payAt } = this.contract();
    const payment = {
      saleIds,
      paymentDate: this.paymentDate(),
      previousPayAt: payAt,
      memo: this.memo().trim()
    };
    this.save(this.service.setPaymentDate(companyId, payment), ({ licenseEffect }) => {
      this.resyncIfNeeded(companyId, licenseEffect);
      return this.t().registration.paymentSaved;
    });
  }
}
