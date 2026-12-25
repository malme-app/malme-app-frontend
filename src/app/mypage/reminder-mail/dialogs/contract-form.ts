import { computed, signal } from '@angular/core';
import { Contract, ContractInput, ContractPreview } from 'src/app/service/reminder-mail.service';
import type { Labels } from '../reminder-mail.i18n';
import { addDays, lastValidDay, oneYearLater, todayJst } from '../reminder-mail.util';

export const PAYMENT_CHOICES = ['waiting', 'paid', 'early'] as const;
export type PaymentChoice = (typeof PAYMENT_CHOICES)[number];

/** Same limits as the backend. */
export const MAX_PLANS = 10;
export const MAX_LICENSES = 100;

export interface PlanLine {
  planId: number | null;
  licenses: number | null;
}

const isDay = (text: string) => /^20\d{2}-\d{2}-\d{2}$/.test(text);

/** Input of one contract, shared by the renewal and the new company. */
export class ContractForm {
  readonly lines = signal<PlanLine[]>([{ planId: null, licenses: 1 }]);
  readonly startDate = signal(todayJst());
  readonly endDate = signal(oneYearLater(todayJst()));
  readonly orderDate = signal('');
  readonly payment = signal<PaymentChoice>('waiting');
  readonly paymentDate = signal('');

  readonly hasSamePlan = computed(() => {
    const planIds = this.lines().flatMap((line) => line.planId ?? []);
    return new Set(planIds).size < planIds.length;
  });
  readonly hasWrongCount = computed(() =>
    this.lines().some(
      ({ licenses }) =>
        !Number.isInteger(licenses) || Number(licenses) < 1 || Number(licenses) > MAX_LICENSES
    )
  );
  readonly endsBeforeStart = computed(
    () => !!this.startDate() && !!this.endDate() && this.endDate() < this.startDate()
  );
  readonly isPaymentInFuture = computed(
    () => this.payment() === 'paid' && this.paymentDate() > todayJst()
  );

  /** What is sent, or null while something is missing or wrong. */
  readonly value = computed<ContractInput | null>(() => {
    const plans = this.lines().flatMap(({ planId, licenses }) =>
      planId && licenses ? [{ planId, licenses }] : []
    );
    const payment = this.payment();
    const isComplete =
      plans.length === this.lines().length &&
      isDay(this.startDate()) &&
      isDay(this.endDate()) &&
      (!this.orderDate() || isDay(this.orderDate())) &&
      (payment !== 'paid' || isDay(this.paymentDate()));
    const isWrong =
      this.hasSamePlan() ||
      this.hasWrongCount() ||
      this.endsBeforeStart() ||
      this.isPaymentInFuture();
    if (!isComplete || isWrong) return null;
    return {
      plans,
      startDate: this.startDate(),
      endDate: this.endDate(),
      ...(this.orderDate() ? { orderDate: this.orderDate() } : {}),
      ...(payment === 'paid' ? { paymentDate: this.paymentDate() } : {}),
      ...(payment === 'early' ? { allowBeforePayment: true } : {})
    };
  });

  /** Everything typed so far, to notice changes. */
  readonly snapshot = computed(() =>
    JSON.stringify([
      this.lines(),
      this.startDate(),
      this.endDate(),
      this.orderDate(),
      this.payment(),
      this.paymentDate()
    ])
  );

  /** Starts from the latest paid plans of the company, the day after they end. */
  continueFrom(contracts: Contract[], planIds: number[]) {
    const known = contracts.filter(
      (contract) => contract.end && !contract.isFree && planIds.includes(contract.planId ?? 0)
    );
    if (!known.length) return;
    // Contracts come with the latest end first.
    const lastDay = lastValidDay(known[0].end!);
    const counts = new Map<number, number>();
    for (const contract of known) {
      if (lastValidDay(contract.end!) !== lastDay) continue;
      const planId = contract.planId!;
      counts.set(planId, (counts.get(planId) ?? 0) + contract.licenseCount);
    }
    this.lines.set([...counts].map(([planId, licenses]) => ({ planId, licenses })));
    this.setStart(addDays(lastDay, 1));
  }

  /** Keeps the end one year after the start until the staff chooses another end. */
  setStart(day: string) {
    const isDefaultEnd = !this.startDate() || this.endDate() === oneYearLater(this.startDate());
    this.startDate.set(day);
    if (day && isDefaultEnd) this.endDate.set(oneYearLater(day));
  }

  updateLine(index: number, change: Partial<PlanLine>) {
    this.lines.update((lines) =>
      lines.map((line, position) => (position === index ? { ...line, ...change } : line))
    );
  }

  addLine() {
    this.lines.update((lines) => [...lines, { planId: null, licenses: 1 }]);
  }

  removeLine(index: number) {
    this.lines.update((lines) => lines.filter((_, position) => position !== index));
  }
}

/** Consequences of saving a contract, for the confirm step. */
export function contractWarnings(t: Labels, preview: ContractPreview): string[] {
  const { registration } = t;
  return [
    registration.effects[preview.licenseEffect],
    ...(preview.paymentUnconfirmed ? [registration.warnEarly] : []),
    ...preview.warnings.map(({ code, planName, startDate, endDate }) =>
      code === 'overlap'
        ? registration.warnOverlap(planName, startDate ?? '', endDate)
        : registration.warnGap(planName, endDate)
    )
  ];
}
