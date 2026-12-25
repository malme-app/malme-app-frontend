import { computed, Signal, signal } from '@angular/core';
import { DateRange } from 'src/app/service/reminder-mail.service';

export type Tone = 'red' | 'yellow' | 'green' | 'grey' | 'blue';

export interface CalendarEvent {
  /** Japanese calendar day, YYYY-MM-DD. */
  date: string;
  time?: string;
  tone: Tone;
  label: string;
  companyId: number;
  companyName: string;
  detail?: string;
}

export interface FilterField {
  key: string;
  label: string;
  placeholder?: string;
  /** Without options the field is a text search. */
  options?: { value: string; label: string }[];
}

export type FilterValues = Partial<Record<string, string>>;

export const NO_RANGE: DateRange = { from: '', to: '' };

const DAY_MS = 24 * 60 * 60 * 1000;
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

const toDay = (time: number) => new Date(time).toISOString().slice(0, 10);

/** Japanese calendar day and time of an ISO moment, whatever the browser's time zone. */
export function jstDateTime(iso: string): string {
  const text = new Date(Date.parse(iso) + JST_OFFSET_MS).toISOString();
  return `${text.slice(0, 10)} ${text.slice(11, 16)}`;
}

export const jstDate = (iso: string) => jstDateTime(iso).slice(0, 10);

/** Last day a contract can be used: its end is the moment the license stops. */
export const lastValidDay = (iso: string) => toDay(Date.parse(iso) + JST_OFFSET_MS - 1);

export const todayJst = () => toDay(Date.now() + JST_OFFSET_MS);

export const addDays = (day: string, days: number) => toDay(Date.parse(day) + days * DAY_MS);

export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

/** Last day of a contract of one year. */
export function oneYearLater(start: string): string {
  const [year, month, day] = start.split('-').map(Number);
  return toDay(Date.UTC(year + 1, month - 1, day - 1));
}

export const isEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);

/** Moves a month (YYYY-MM) by whole months. */
export function addMonths(month: string, months: number): string {
  const [year, index] = month.split('-').map(Number);
  return toDay(Date.UTC(year, index - 1 + months, 1)).slice(0, 7);
}

export const monthRange = (month: string): DateRange => ({
  from: `${month}-01`,
  to: addDays(`${addMonths(month, 1)}-01`, -1)
});

/** Whole weeks, Monday first, that cover a month. */
export function monthGrid(month: string): string[] {
  const { from, to } = monthRange(month);
  const before = (new Date(from).getUTCDay() + 6) % 7;
  const cells = Math.ceil((before + daysBetween(from, to) + 1) / 7) * 7;
  return Array.from({ length: cells }, (_, index) => addDays(from, index - before));
}

export function inRange(day: string | null, range: DateRange): boolean {
  if (!range.from && !range.to) return true;
  return !!day && (!range.from || day >= range.from) && (!range.to || day <= range.to);
}

export function matches(keyword: string | undefined, ...texts: (string | null)[]): boolean {
  const search = (keyword ?? '').trim().toLowerCase();
  return !search || texts.some((text) => text?.toLowerCase().includes(search));
}

/** Only links to Slack are ever shown, so a stored value cannot point anywhere else. */
export const isSlackUrl = (url: string | null) =>
  !!url && /^https:\/\/[a-z0-9-]+\.slack\.com\/\S*$/i.test(url);

export function downloadCsv(fileName: string, rows: (string | number | null)[][]) {
  const cell = (value: string | number | null) => {
    // A leading quote stops spreadsheet apps from running text as a formula.
    const text = String(value ?? '');
    const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const csv = rows.map((row) => row.map(cell).join(',')).join('\r\n');
  // The byte order mark makes Excel read the file as UTF-8.
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url));
}

type SortValue = string | number | null | undefined;

/** Page buttons to show; null is a gap. Always seven places on long lists, so the buttons do not move. */
export function pageNumbers(page: number, pageCount: number): (number | null)[] {
  const span = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, index) => from + index);
  if (pageCount <= 7) return span(1, pageCount);
  if (page <= 4) return [...span(1, 5), null, pageCount];
  if (page >= pageCount - 3) return [1, null, ...span(pageCount - 4, pageCount)];
  return [1, null, ...span(page - 1, page + 1), null, pageCount];
}

/** Sorting and paging of one table. */
export class TableView<T> {
  readonly pageSize = 20;
  readonly sort: ReturnType<typeof signal<{ key: string; desc: boolean }>>;
  readonly page = computed(() => Math.min(this.wantedPage(), this.pageCount()));
  readonly pageCount = computed(() => Math.max(1, Math.ceil(this.source().length / this.pageSize)));
  readonly rows = computed(() => {
    const start = (this.page() - 1) * this.pageSize;
    return this.sorted().slice(start, start + this.pageSize);
  });
  readonly sorted = computed(() => {
    const { key, desc } = this.sort();
    const value = this.values[key];
    return [...this.source()].sort((a, b) => {
      const left = value(a);
      const right = value(b);
      // Empty cells stay at the bottom in both directions.
      if (left == null || right == null) return Number(left == null) - Number(right == null);
      const order =
        typeof left === 'number' && typeof right === 'number'
          ? left - right
          : String(left).localeCompare(String(right), 'ja');
      return desc ? -order : order;
    });
  });
  private readonly wantedPage = signal(1);

  constructor(
    private readonly source: Signal<T[]>,
    private readonly values: Record<string, (row: T) => SortValue>,
    key: string,
    desc = false
  ) {
    this.sort = signal({ key, desc });
  }

  sortBy(key: string) {
    const current = this.sort();
    this.sort.set({ key, desc: current.key === key && !current.desc });
    this.wantedPage.set(1);
  }

  move(step: number) {
    this.wantedPage.set(this.page() + step);
  }
}
