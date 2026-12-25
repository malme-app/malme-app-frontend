import { Component, computed, inject, input } from '@angular/core';
import { ReminderMailStore } from '../reminder-mail.store';
import { pageNumbers, TableView } from '../reminder-mail.util';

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
      <span>{{ range() }}</span>
      @if (view().pageCount() > 1) {
      <nav [attr.aria-label]="t().pagination">
        <button
          type="button"
          class="btn ghost icon"
          [disabled]="view().page() === 1"
          [attr.aria-label]="t().previousPage"
          [title]="t().previousPage"
          (click)="view().move(-1)"
        >
          <mat-icon aria-hidden="true">chevron_left</mat-icon>
        </button>
        @for (page of pages(); track $index) { @if (page) {
        <button
          type="button"
          class="btn ghost icon"
          [class.current]="page === view().page()"
          [attr.aria-current]="page === view().page() ? 'page' : null"
          (click)="view().move(page - view().page())"
        >
          {{ page }}
        </button>
        } @else {
        <span class="gap" aria-hidden="true">…</span>
        } }
        <button
          type="button"
          class="btn ghost icon"
          [disabled]="view().page() === view().pageCount()"
          [attr.aria-label]="t().nextPage"
          [title]="t().nextPage"
          (click)="view().move(1)"
        >
          <mat-icon aria-hidden="true">chevron_right</mat-icon>
        </button>
      </nav>
      }
    </div>
  `,
  standalone: false
})
export class TablePagerComponent<T> {
  readonly view = input.required<TableView<T>>();
  readonly t = inject(ReminderMailStore).t;
  readonly pages = computed(() => pageNumbers(this.view().page(), this.view().pageCount()));
  /** For example "21–40 / 45 件". */
  readonly range = computed(() => {
    const view = this.view();
    const total = this.t().items(view.sorted().length);
    if (!view.rows().length) return total;
    const start = (view.page() - 1) * view.pageSize + 1;
    return `${start}–${start + view.rows().length - 1} / ${total}`;
  });
}
