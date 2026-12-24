import { Component, OnInit } from '@angular/core';
import { UserInfoService } from 'src/app/providers/user-info.service';
import { environment } from 'src/environments/environment';
import { HttpClient } from '@angular/common/http';
import { MALME_COMPANY_ID } from 'src/app/service/reminder-mail.service';
@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss'],
  standalone: false
})
export class DashboardComponent implements OnInit {
  currentPlanNameList = [];
  isLoading = true;
  public isAdmin : boolean = false;
  public isMalmeStaff = false;
  constructor(public userInfo: UserInfoService, private http: HttpClient) { }

  ngOnInit() {
    this.userInfo.loadingSubject.subscribe((res) => (this.isLoading = res));
    this.http.get(`${environment.apiBaseUrl}/sale/active`).subscribe({
      next: (data: any) => {
        this.currentPlanNameList = data.map((item: any) => item.planname);
      },
      error: (_error) => {
        console.log('error = ', _error);
      }
    });

    this.userInfo.userInfo$.subscribe(() => {
      this.isAdmin = this.userInfo.checkAdminRole();
      const profile = this.userInfo.systemProfile;
      this.isMalmeStaff =
        profile?.group?.id === MALME_COMPANY_ID && !!profile.roles?.includes('Admin');
    })
  }

  goTutorial() {
    window.open(
      'https://fresh-tachometer-148.notion.site/Malme-app-Hub-81aaa47e70af4d41ad5c68e011fad92b'
    );
  }
}
