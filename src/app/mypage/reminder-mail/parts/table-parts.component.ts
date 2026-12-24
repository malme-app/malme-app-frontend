import { Component, computed, inject, input } from '@angular/core';
import { ReminderMailStore } from '../reminder-mail.store';
import { TableView } from '../reminder-mail.util';

/** Table header cell that sorts its column. */
@Component({
  // An attribute, because a table row only accepts real header cells.
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'th[appSort]',
  template: `
    <button type="button" class="sort" [class.active]="direction()" (click)="view().sortBy(key())">
      <ng-content></ng-content>
      <mat-icon aria-hidden="true">{{ icon() }}</mat-icon>
    </button>
  `,
  host: { '[attr.aria-sort]': 'direction()' },
  standalone: false
})
export class SortHeaderComponent<T> {
  readonly key = input.required<string>({ alias: 'appSort' });
  readonly view = input.required<TableView<T>>();
  readonly direction = computed(() => {
    const { key, desc } = this.view().sort();
    return key !== this.key() ? null : desc ? 'descending' : 'ascending';
  });
  readonly icon = computed(() => {
    const direction = this.direction();
    if (!direction) return 'unfold_more';
    return direction === 'ascending' ? 'arrow_upward' : 'arrow_downward';
  });
}

@Component({
  selector: 'app-table-pager',
  template: `
    <div class="pager">
      <span>{{ view().page() }} / {{ view().pageCount() }}</span>
      <button
        type="button"
        class="btn outline small"
        [disabled]="view().page() === 1"
        (click)="view().move(-1)"
      >
        {{ t().previousPage }}
      </button>
      <button
        type="button"
        class="btn outline small"
        [disabled]="view().page() === view().pageCount()"
        (click)="view().move(1)"
      >
        {{ t().nextPage }}
      </button>
    </div>
  `,
  standalone: false
})
export class TablePagerComponent<T> {
  readonly view = input.required<TableView<T>>();
  readonly t = inject(ReminderMailStore).t;
}
