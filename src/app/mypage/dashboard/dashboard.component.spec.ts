import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DashboardComponent } from './dashboard.component';
import { TEST_IMPORTS, testProviders } from '../../../testing/test-helpers';

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: TEST_IMPORTS,
      declarations: [DashboardComponent],
      providers: testProviders(),
    });
    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  [
    { name: 'a Malme admin', companyId: 1, roles: ['Admin'], shown: true },
    { name: 'a Malme member', companyId: 1, roles: [], shown: false },
    { name: 'an admin of a customer', companyId: 2, roles: ['Admin'], shown: false }
  ].forEach(({ name, companyId, roles, shown }) => {
    it(`${shown ? 'shows' : 'hides'} the customer mail card for ${name}`, () => {
      const profile = { roles, group: { id: companyId } } as unknown as typeof component.userInfo.systemProfile;
      component.userInfo.systemProfile = profile;
      component.userInfo['userInfoSubject'].next(profile);
      expect(component.isMalmeStaff).toBe(shown);
    });
  });
});
