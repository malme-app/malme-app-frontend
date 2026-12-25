import { Component, inject, input } from '@angular/core';
import { Plan } from 'src/app/service/reminder-mail.service';
import { ReminderMailStore } from '../reminder-mail.store';
import { ContractForm, MAX_LICENSES, MAX_PLANS, PAYMENT_CHOICES } from './contract-form';

/** Plans, period and payment of a contract. */
@Component({
  selector: 'app-contract-form',
  templateUrl: './contract-form.component.html',
  standalone: false
})
export class ContractFormComponent {
  readonly form = input.required<ContractForm>();
  readonly plans = input.required<Plan[]>();
  readonly store = inject(ReminderMailStore);
  readonly t = this.store.t;
  readonly paymentChoices = PAYMENT_CHOICES;
  readonly maxPlans = MAX_PLANS;
  readonly maxLicenses = MAX_LICENSES;
}
