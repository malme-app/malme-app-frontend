import { APP_INITIALIZER, NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { TopComponent } from './top/top.component';
import { DashboardComponent } from './mypage/dashboard/dashboard.component';
import { ProfileComponent } from './mypage/profile/profile.component';
import { InvoiceComponent } from './mypage/invoice/invoice.component';
import { InviteComponent } from './mypage/invite/invite.component';
import { PlanComponent } from './mypage/plan/plan.component';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatCardModule } from '@angular/material/card';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatTableModule } from '@angular/material/table';
import { MatDialogModule } from '@angular/material/dialog';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatSnackBarModule } from '@angular/material/snack-bar';

import { initializeApp, provideFirebaseApp } from '@angular/fire/app';
import { getFirestore, provideFirestore } from '@angular/fire/firestore';
import { environment } from 'src/environments/environment';
import { HTTP_INTERCEPTORS, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { InvitationComponent } from './invitation/invitation.component';
import { Dxlogin2023Component } from './dxlogin2023/dxlogin2023.component';
import { HeaderComponent } from './header/header.component';
import { FooterComponent } from './footer/footer.component';
import { LocationStrategy, PathLocationStrategy } from '@angular/common';
import { MsalInterceptorConfiguration, MsalGuardConfiguration, MsalModule, MSAL_GUARD_CONFIG, MSAL_INSTANCE, MSAL_INTERCEPTOR_CONFIG, MsalBroadcastService, MsalGuard, MsalInterceptor, MsalService, MsalRedirectComponent } from '@azure/msal-angular';
import { IPublicClientApplication, PublicClientApplication, BrowserCacheLocation, InteractionType } from '@azure/msal-browser';
import { LogLevel as LogLevelMasl } from "@azure/msal-browser";
import { httpInterceptorProviders } from './interceptors/auth.interceptor';
import { ConfirmDialogComponent } from './confirm-dialog/confirm-dialog.component';
import { UserComponent } from './mypage/user/user.component';
import { ReminderMailComponent } from './mypage/reminder-mail/reminder-mail.component';
import { AttentionTabComponent } from './mypage/reminder-mail/tabs/attention-tab.component';
import { CompaniesTabComponent } from './mypage/reminder-mail/tabs/companies-tab.component';
import { HistoryTabComponent } from './mypage/reminder-mail/tabs/history-tab.component';
import { LicenseTabComponent } from './mypage/reminder-mail/tabs/license-tab.component';
import { CompanyDetailComponent } from './mypage/reminder-mail/company-detail.component';
import { DateRangePickerComponent } from './mypage/reminder-mail/parts/date-range-picker.component';
import { FilterBarComponent } from './mypage/reminder-mail/parts/filter-bar.component';
import { MonthCalendarComponent } from './mypage/reminder-mail/parts/month-calendar.component';
import { ViewSwitchComponent } from './mypage/reminder-mail/parts/view-switch.component';
import { ConfirmStepComponent } from './mypage/reminder-mail/dialogs/confirm-step.component';
import { DialogTitleComponent } from './mypage/reminder-mail/dialogs/dialog-title.component';
import { NoteDialogComponent } from './mypage/reminder-mail/dialogs/note-dialog.component';
import { ResendDialogComponent } from './mypage/reminder-mail/dialogs/resend-dialog.component';
import { ResyncDialogComponent } from './mypage/reminder-mail/dialogs/resync-dialog.component';
import { SummaryDialogComponent } from './mypage/reminder-mail/dialogs/summary-dialog.component';
import { LogDialogComponent } from './mypage/reminder-mail/dialogs/log-dialog.component';
import { MailSourceComponent } from './mypage/reminder-mail/parts/mail-source.component';
import { ToggleDialogComponent } from './mypage/reminder-mail/dialogs/toggle-dialog.component';
import { FormActionsComponent } from './mypage/reminder-mail/dialogs/form-actions.component';
import { ContractFormComponent } from './mypage/reminder-mail/dialogs/contract-form.component';
import { ContractFactsComponent } from './mypage/reminder-mail/dialogs/contract-facts.component';
import { RegistrationNoteComponent } from './mypage/reminder-mail/dialogs/registration-note.component';
import { RenewalDialogComponent } from './mypage/reminder-mail/dialogs/renewal-dialog.component';
import { PaymentDialogComponent } from './mypage/reminder-mail/dialogs/payment-dialog.component';
import { UserDialogComponent } from './mypage/reminder-mail/dialogs/user-dialog.component';
import { CompanyDialogComponent } from './mypage/reminder-mail/dialogs/company-dialog.component';
import { SortHeaderComponent, TablePagerComponent } from './mypage/reminder-mail/parts/table-parts.component';

export function loggerCallback(logLevel: LogLevelMasl, message: string) {
  // console.log(message);
}

export function MSALInstanceFactory(): IPublicClientApplication {
  return new PublicClientApplication({
    auth: {
      clientId: environment.msalConfig.auth.clientId,
      authority: environment.b2cPolicies.authorities.signUpSignIn.authority,
      redirectUri: environment.msalConfig.auth.redirectUri,
      postLogoutRedirectUri: environment.msalConfig.auth.postLogoutRedirectUri,
      knownAuthorities: [environment.b2cPolicies.authorityDomain]
    },
    cache: {
      cacheLocation: BrowserCacheLocation.LocalStorage
    },
    system: {
      allowNativeBroker: false, // Disables WAM Broker
      loggerOptions: {
        loggerCallback,
        logLevel: LogLevelMasl.Verbose,
        piiLoggingEnabled: false
      }
    }
  });
}

export function MSALInterceptorConfigFactory(): MsalInterceptorConfiguration {
  const protectedResourceMap = new Map<string, Array<string>>();
  protectedResourceMap.set(environment.apiConfig.uri, environment.apiConfig.scopes);

  return {
    interactionType: InteractionType.Redirect,
    protectedResourceMap
  };
}

export function MSALGuardConfigFactory(): MsalGuardConfiguration {
  return {
    interactionType: InteractionType.Redirect,
    authRequest: {
      scopes: [...environment.apiConfig.scopes],
    },
    loginFailedRoute: "/login-failed",
  };
}

export function initializeMsal(msalService: MsalService): () => Promise<void> {
  return async () => {
    await msalService.instance.initialize();
  };
}

@NgModule({
  declarations: [
    AppComponent,
    TopComponent,
    DashboardComponent,
    ProfileComponent,
    InvoiceComponent,
    InviteComponent,
    PlanComponent,
    InvitationComponent,
    Dxlogin2023Component,
    HeaderComponent,
    FooterComponent,
    ConfirmDialogComponent,
    UserComponent,
    ReminderMailComponent,
    AttentionTabComponent,
    CompaniesTabComponent,
    HistoryTabComponent,
    LicenseTabComponent,
    CompanyDetailComponent,
    DateRangePickerComponent,
    FilterBarComponent,
    MonthCalendarComponent,
    ViewSwitchComponent,
    ConfirmStepComponent,
    DialogTitleComponent,
    NoteDialogComponent,
    ResendDialogComponent,
    ResyncDialogComponent,
    SummaryDialogComponent,
    LogDialogComponent,
    MailSourceComponent,
    ToggleDialogComponent,
    FormActionsComponent,
    ContractFormComponent,
    ContractFactsComponent,
    RegistrationNoteComponent,
    RenewalDialogComponent,
    PaymentDialogComponent,
    UserDialogComponent,
    CompanyDialogComponent,
    SortHeaderComponent,
    TablePagerComponent
  ],
  imports: [
    BrowserModule,
    AppRoutingModule,
    BrowserAnimationsModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatCardModule,
    MatTableModule,
    MatProgressSpinnerModule,
    MatDialogModule,
    MatPaginatorModule,
    MsalModule,
    FormsModule,
    MatSnackBarModule
  ],
  providers: [
    provideFirebaseApp(() => initializeApp(environment.firebase)),
    provideFirestore(() => getFirestore()),
    {
      provide: APP_INITIALIZER,
      useFactory: initializeMsal,
      deps: [MsalService],
      multi: true,
    },
    {
      provide: HTTP_INTERCEPTORS,
      useClass: MsalInterceptor,
      multi: true,
    },
    {
      provide: MSAL_INSTANCE,
      useFactory: MSALInstanceFactory,
    },
    {
      provide: MSAL_GUARD_CONFIG,
      useFactory: MSALGuardConfigFactory,
    },
    {
      provide: MSAL_INTERCEPTOR_CONFIG,
      useFactory: MSALInterceptorConfigFactory,
    },
    MsalService,
    MsalGuard,
    MsalBroadcastService,
    { provide: LocationStrategy, useClass: PathLocationStrategy },
    httpInterceptorProviders,
    provideHttpClient(withInterceptorsFromDi())
  ],
  bootstrap: [AppComponent, MsalRedirectComponent]
})
export class AppModule { }
