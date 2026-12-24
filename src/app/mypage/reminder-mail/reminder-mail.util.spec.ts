import { signal } from '@angular/core';
import {
  addMonths,
  inRange,
  isSlackUrl,
  jstDateTime,
  lastValidDay,
  matches,
  monthGrid,
  monthRange,
  downloadCsv,
  TableView
} from './reminder-mail.util';

describe('reminder-mail util', () => {
  it('shows moments in Japanese time', () => {
    expect(jstDateTime('2027-01-20T15:30:00.000Z')).toBe('2027-01-21 00:30');
  });

  it('ends a contract the day before when it stops at Japanese midnight', () => {
    expect(lastValidDay('2026-12-24T15:00:00.000Z')).toBe('2026-12-24');
    expect(lastValidDay('2026-12-26T00:00:00.000Z')).toBe('2026-12-26');
  });

  it('moves months across years', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    expect(monthRange('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
  });

  it('lays a month out in whole weeks starting on Monday', () => {
    const grid = monthGrid('2026-12');
    expect(grid[0]).toBe('2026-11-30');
    expect(grid[grid.length - 1]).toBe('2027-01-03');
    expect(grid.length).toBe(35);
  });

  it('includes both ends of a range and hides rows without a date', () => {
    const range = { from: '2026-12-01', to: '2026-12-31' };
    expect(inRange('2026-12-01', range)).toBeTrue();
    expect(inRange('2026-12-31', range)).toBeTrue();
    expect(inRange('2027-01-01', range)).toBeFalse();
    expect(inRange(null, range)).toBeFalse();
    expect(inRange(null, { from: '', to: '' })).toBeTrue();
  });

  it('searches without case and skips empty texts', () => {
    expect(matches(' WEB ', null, 'FrameWeb')).toBeTrue();
    expect(matches('dan', null, 'FrameWeb')).toBeFalse();
    expect(matches(undefined, null)).toBeTrue();
  });

  it('accepts only https links to Slack', () => {
    expect(isSlackUrl('https://example.slack.com/archives/C1/p1')).toBeTrue();
    expect(isSlackUrl('http://example.slack.com/archives/C1')).toBeFalse();
    expect(isSlackUrl('https://example.com/?x=.slack.com/')).toBeFalse();
    expect(isSlackUrl('javascript:alert(1)')).toBeFalse();
    expect(isSlackUrl(null)).toBeFalse();
  });

  it('stops spreadsheet apps from running a cell as a formula', async () => {
    let blob = new Blob();
    spyOn(URL, 'createObjectURL').and.callFake((file) => {
      blob = file as Blob;
      return 'blob:test';
    });
    spyOn(HTMLAnchorElement.prototype, 'click');
    downloadCsv('test.csv', [['=1+1', 'a "b"', -5, null]]);
    expect(await blob.text()).toContain(`"'=1+1","a ""b""","-5",""`);
  });
});

describe('TableView', () => {
  const rows = signal<{ name: string; days: number | null }[]>([]);
  let view: TableView<{ name: string; days: number | null }>;

  beforeEach(() => {
    rows.set([
      { name: 'b', days: 10 },
      { name: 'a', days: null },
      { name: 'c', days: 9 }
    ]);
    view = new TableView(rows, { name: (row) => row.name, days: (row) => row.days }, 'days');
  });

  const names = () => view.rows().map((row) => row.name);

  it('sorts numbers and keeps empty cells last in both directions', () => {
    expect(names()).toEqual(['c', 'b', 'a']);
    view.sortBy('days');
    expect(names()).toEqual(['b', 'c', 'a']);
  });

  it('returns to an existing page when a filter shortens the list', () => {
    rows.set(Array.from({ length: 45 }, (_, days) => ({ name: `${days}`, days })));
    view.move(1);
    view.move(1);
    expect(view.page()).toBe(3);
    expect(view.rows().length).toBe(5);
    rows.set([{ name: 'only', days: 1 }]);
    expect(view.page()).toBe(1);
    expect(names()).toEqual(['only']);
  });
});
