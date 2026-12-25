import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';

// Display only: the backend checks the same company on every request.
export const MALME_COMPANY_ID = 1;

/** Reasons a company needs attention, most urgent first (same order as the backend). */
export const ATTENTION_REASONS = [
  'license_error',
  'contract_expired',
  'mail_failed',
  'all_recipients_off',
  'license_ending',
  'renewal_unconfirmed'
] as const;
export type AttentionReason = (typeof ATTENTION_REASONS)[number];

export const CONTACT_STATUSES = [
  'renewing',
  'not_renewing',
  'mail_stop_requested',
  'unconfirmed'
] as const;
export type ContactStatus = (typeof CONTACT_STATUSES)[number];

export type MailStatus = 'sending' | 'sent' | 'failed' | 'skipped' | 'no_recipient';
export type RunStatus = 'running' | 'success' | 'partial' | 'failed';
export type LicenseName = 'FrameWeb' | 'Webdan';
export type Trigger = 'auto' | 'manual';
/** "system" is recorded by the page itself; the others were imported from older records. */
export type MailSource = 'system' | 'log_slack' | 'slack';

export interface EmailRecipient {
  id: number;
  email: string;
  enabled: number;
}

export interface RecipientChange {
  recipientId: number;
  email: string;
  enabled: number | boolean;
  reason: string;
  slackUrl: string | null;
  changedByEmail: string;
  createAt: string;
}

export interface ContactNote {
  id: number;
  status: ContactStatus;
  note: string;
  slackUrl: string | null;
  createdByEmail: string;
  createAt: string;
}

export interface ReminderCompany {
  companyId: number;
  companyName: string;
  departmentName: string | null;
  planName: string | null;
  licenseCount: number;
  startDate: string | null;
  expirationDate: string | null;
  daysLeft: number | null;
  expired: boolean;
  price: number | null;
  payAt: string | null;
  licenses: LicenseName[];
  nextReminderDate: string | null;
  recipients: EmailRecipient[];
  lastSentAt: string | null;
  contactStatus: ContactStatus;
  lastNote: ContactNote | null;
  lastRun: { status: RunStatus; createAt: string } | null;
  reasons: AttentionReason[];
}

export interface Contract {
  saleIds: number[];
  planName: string | null;
  isFree: boolean;
  licenseCount: number;
  start: string | null;
  end: string | null;
  totalPrice: number | null;
  payAt: string | null;
  createAt: string;
}

export interface LicenseEvent {
  at: string;
  action: 'on' | 'off';
  companyId: number;
  companyName: string;
  planNames: string[];
  licenseCount: number;
  rolesAfter: LicenseName[];
  nextContract: { planName: string; start: string | null; end: string | null } | null;
  userCount: number;
}

export interface LicenseRunUser {
  userId: number;
  azureB2CId: string;
  email: string | null;
  ok: boolean;
  error: string | null;
}

export interface LicenseRun {
  id: number;
  companyId: number;
  companyName: string;
  action: 'activate' | 'deactivate' | 'resync';
  trigger: Trigger;
  status: RunStatus;
  roles: LicenseName[];
  users: LicenseRunUser[] | null;
  runByEmail: string | null;
  createAt: string;
}

export interface MailHistory {
  id: number;
  companyId: number;
  companyName: string;
  planName: string | null;
  expirationDate: string;
  daysLeft: number;
  trigger: Trigger;
  status: MailStatus;
  recipients: string[];
  rejectedRecipients: string[];
  errorMessage: string | null;
  sentByEmail: string | null;
  slackUrl: string | null;
  source: MailSource;
  sourceLog: string | null;
  createAt: string;
}

export interface MailHistoryPage {
  data: MailHistory[];
  total: number;
}

export interface CompanyDetail {
  companyId: number;
  companyName: string;
  departmentName: string | null;
  contracts: Contract[];
  licenses: LicenseName[];
  nextLicenseEvent: LicenseEvent | null;
  recipients: (EmailRecipient & { lastChange: RecipientChange | null })[];
  changes: RecipientChange[];
  notes: ContactNote[];
  mails: MailHistory[];
  runs: LicenseRun[];
}

export interface CompanyUser {
  id: number;
  azureB2CId: string | null;
  status: number;
  isAdmin: boolean;
  canResync: boolean;
  state: 'ok' | 'no_azure_id' | 'error';
  name: string | null;
  email: string | null;
  licenses: LicenseName[];
  error: string | null;
}

export interface CompanyUsers {
  roles: LicenseName[];
  seats: Record<LicenseName, number>;
  users: CompanyUser[];
}

export interface ReminderPreview {
  saleId: number;
  companyName: string;
  planName: string;
  expirationDate: string;
  daysLeft: number;
  recipients: string[];
  subject: string;
  cc: string | null;
  attachments: string[];
  html: string;
  sendEnabled: boolean;
  redirected: boolean;
}

export interface ResendResult {
  status: MailStatus;
  rejectedRecipients: string[];
  errorMessage?: string;
}

/** Japanese calendar days (YYYY-MM-DD), both included; an empty string means open. */
export interface DateRange {
  from: string;
  to: string;
}

function params(values: Record<string, string | number>): Record<string, string | number> {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== ''));
}

@Injectable({
  providedIn: 'root'
})
export class ReminderMailService {
  private readonly http = inject(HttpClient);
  private readonly mailUrl = `${environment.apiBaseUrl}/reminder-mails`;
  private readonly licenseUrl = `${environment.apiBaseUrl}/license-management`;

  getCompanies(): Observable<ReminderCompany[]> {
    return this.http.get<ReminderCompany[]>(`${this.mailUrl}/companies`);
  }

  getCompany(companyId: number): Observable<CompanyDetail> {
    return this.http.get<CompanyDetail>(`${this.mailUrl}/companies/${companyId}`);
  }

  addNote(
    companyId: number,
    note: { status: ContactStatus; note: string; slackUrl: string }
  ): Observable<ContactNote> {
    return this.http.post<ContactNote>(`${this.mailUrl}/companies/${companyId}/notes`, note);
  }

  setRecipientEnabled(
    recipientId: number,
    change: { enabled: boolean; reason: string; slackUrl: string }
  ): Observable<EmailRecipient> {
    return this.http.patch<EmailRecipient>(`${this.mailUrl}/recipients/${recipientId}`, change);
  }

  getHistory(range: DateRange, page: number, size: number): Observable<MailHistoryPage> {
    return this.http.get<MailHistoryPage>(`${this.mailUrl}/history`, {
      params: params({ ...range, page, size })
    });
  }

  getPreview(companyId: number): Observable<ReminderPreview> {
    return this.http.get<ReminderPreview>(`${this.mailUrl}/companies/${companyId}/preview`);
  }

  resend(companyId: number, preview: ReminderPreview): Observable<ResendResult> {
    return this.http.post<ResendResult>(`${this.mailUrl}/companies/${companyId}/resend`, {
      saleId: preview.saleId,
      recipients: preview.recipients
    });
  }

  getLicenseSchedule(range: DateRange): Observable<LicenseEvent[]> {
    return this.http.get<LicenseEvent[]>(`${this.licenseUrl}/schedule`, {
      params: params({ ...range })
    });
  }

  getLicenseRuns(): Observable<LicenseRun[]> {
    return this.http.get<LicenseRun[]>(`${this.licenseUrl}/runs`);
  }

  getCompanyUsers(companyId: number): Observable<CompanyUsers> {
    return this.http.get<CompanyUsers>(`${this.licenseUrl}/companies/${companyId}/users`);
  }

  resyncLicense(
    companyId: number,
    userIds: number[],
    roles: LicenseName[]
  ): Observable<LicenseRun> {
    return this.http.post<LicenseRun>(`${this.licenseUrl}/companies/${companyId}/resync`, {
      userIds,
      roles
    });
  }
}
