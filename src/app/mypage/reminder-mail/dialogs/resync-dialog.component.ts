import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import {
  CompanyUser,
  CompanyUsers,
  LicenseName,
  LicenseRun
} from 'src/app/service/reminder-mail.service';
import { BaseDialog } from './base-dialog';

/** Writes the licenses of the current contract to the users the staff chooses. */
@Component({
  selector: 'app-resync-dialog',
  templateUrl: './resync-dialog.component.html',
  standalone: false
})
export class ResyncDialogComponent extends BaseDialog implements OnInit {
  readonly access = signal<CompanyUsers | null>(null);
  readonly selected = signal<ReadonlySet<number>>(new Set());
  /** Products that would have more users than paid licenses. */
  readonly overSeats = computed(() => {
    const access = this.access();
    if (!access) return [];
    return (Object.keys(access.seats) as LicenseName[])
      .map((name) => ({
        name: this.store.licenseLabel([name]),
        seats: access.seats[name],
        users: access.users.filter((user) => this.licensesAfter(user, access).includes(name)).length
      }))
      .filter((product) => product.seats > 0 && product.users > product.seats);
  });
  private readonly companyId = inject<number>(MAT_DIALOG_DATA);
  readonly selectedUsers = computed(() =>
    (this.access()?.users ?? []).filter((user) => this.selected().has(user.id))
  );

  /** Read each time: a company created just now is not in the list yet. */
  get companyName(): string {
    return this.store.companyName(this.companyId);
  }

  ngOnInit() {
    this.load(this.service.getCompanyUsers(this.companyId), (access) => {
      const changing = access.users.filter(
        (user) => user.canResync && user.state === 'ok' && !this.isSame(user.licenses, access.roles)
      );
      this.selected.set(new Set(changing.map((user) => user.id)));
      this.access.set(access);
    });
  }

  protected override onConflict() {
    this.access.set(null);
    this.ngOnInit();
  }

  licensesAfter(user: CompanyUser, access: CompanyUsers): LicenseName[] {
    return this.selected().has(user.id) ? access.roles : user.licenses;
  }

  toggle(userId: number) {
    this.selected.update((selected) => {
      const next = new Set(selected);
      if (!next.delete(userId)) next.add(userId);
      return next;
    });
  }

  warnings(access: CompanyUsers): string[] {
    const t = this.t();
    const losing = this.selectedUsers().filter((user) =>
      user.licenses.some((license) => !access.roles.includes(license))
    ).length;
    return [
      t.warnResyncNow(this.selected().size),
      ...(losing ? [t.warnLosing(losing)] : []),
      ...(this.selectedUsers().some((user) => user.state !== 'ok') ? [t.warnUnknown] : []),
      ...this.overSeats().map((product) =>
        t.resyncSeats(product.name, product.users, product.seats)
      ),
      t.warnNoUndo
    ];
  }

  submit(access: CompanyUsers) {
    this.save(
      this.service.resyncLicense(this.companyId, [...this.selected()], access.roles),
      (run: LicenseRun) => {
        if (run.status === 'success') return this.t().resyncDone;
        return run.status === 'partial' ? this.t().resyncPartly : this.t().resyncFailed;
      }
    );
  }

  private isSame(left: LicenseName[], right: LicenseName[]): boolean {
    return [...left].sort().join() === [...right].sort().join();
  }
}
