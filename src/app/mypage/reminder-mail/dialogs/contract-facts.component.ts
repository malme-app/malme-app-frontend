import { Component, inject, input } from '@angular/core';
import { ContractPreview } from 'src/app/service/reminder-mail.service';
import { ReminderMailStore } from '../reminder-mail.store';
import { jstDate, lastValidDay } from '../reminder-mail.util';

/** The contract as the server will save it: prices, total, period and payment. */
@Component({
  selector: 'app-contract-facts',
  templateUrl: './contract-facts.component.html',
  standalone: false
})
export class ContractFactsComponent {
  readonly preview = input.required<ContractPreview>();
  readonly t = inject(ReminderMailStore).t;
  readonly jstDate = jstDate;
  readonly lastValidDay = lastValidDay;
}
