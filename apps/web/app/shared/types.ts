export type Branding = {
  id: string;
  slug: string;
  name: string;
  displayName: string;
  tagline: string;
  primary: string;
  secondary: string;
  primaryText?: string | null;
  secondaryText?: string | null;
  logoUrl: string | null;
};
export type Role = 'STAFF' | 'PLATFORM' | 'ADMIN' | 'FACULTY' | 'STUDENT' | 'PARENT';
export type Session = {
  user: { name: string; role: Role; publicId?: string | null; authenticatorResetRequired?: boolean; canAdmit?: boolean; canEnquire?: boolean; canManageEnquiries?: boolean; canViewFees?: boolean; canCollectFees?: boolean; canReportFees?: boolean; canEditInstallments?: boolean; canDiscount?: boolean; canExportFees?: boolean };
  branding: Branding | null;
  kyc?: {tenantId:string;status:'ACTIVE'|'DOCS_PENDING'|'UNDER_REVIEW'|'REJECTED';reason:string|null}|null;
};
export type Student = {
  id: string;
  enrollment: string;
  batch: { name: string; program: string };
  member: { identities?: { code: string }[]; user: { name: string } };
};
export type Result = {
  id: string;
  exam: string;
  score: number;
  maximum: number;
  publishedAt: string;
  student: { member: { user: { name: string } } };
};
export type Punch = {
  id: string;
  direction: string;
  occurredAt: string;
  source: string;
  student: { member: { user: { name: string } } };
};
export type Batch = { id: string; name: string; program: string };
export type Resource = { id: string; title: string; subject: string; batch: { name: string } };
export type Integration = { provider: string; label: string; updatedAt: string };
export type Academy = {
  active:boolean; examGift:number|null; examCredits:number;
  testsEnabled: boolean; examsEnabled: boolean;
  kycStatus?: 'ACTIVE'|'DOCS_PENDING'|'UNDER_REVIEW'|'REJECTED';
  instituteType: 'JEE' | 'NEET' | 'JEE_NEET' | null;
  id: string;
  slug: string;
  name: string;
  displayName: string;
  primary: string;
  _count: { students: number; memberships: number };
};
export type Data = {
  counts: Record<string, number>;
  students?: Student[];
  results?: Result[];
  attendance?: Punch[];
  programs?: {name:string}[];
  batches?: Batch[];
  resources?: Resource[];
  integrations?: Integration[];
  tenants?: Academy[];
};
