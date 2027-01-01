'use client';
import dynamic from 'next/dynamic';
import { toast } from 'sonner';
import { Notice } from './shared/feedback';
import { useEffect, useRef, useState } from 'react';
import { Layers, Upload } from 'lucide-react';
import { type Lead } from './admissions/intake';
import { api } from './shared/request';
import { type Session, type Data } from './shared/types';
import { type Tab, menus } from './workspace/navigation';
import { base } from './shared/theme';
import { BatchWorkspace } from './batches/batch-workspace';
import { RecordForm } from './admissions/record-dialog';
import { SettingsPage } from './settings/settings-page';
import { AcademyOverview } from './dashboard/academy-overview';
import { QuickMenu } from './workspace/quick-menu';
import { WorkspaceFrame } from './workspace/workspace-frame';
import { Login } from './auth/login';
import { AssessmentResults } from './results/assessment-results';
import { Exams } from './results/exams';
import { ResultImport } from './results/result-import';
import { RecordsPanel } from './workspace/records-panel';
import { RoleOverview } from './dashboard/role-overview';
import { PageHeader } from './workspace/page-header';
import { AcademyKyc, CompanyAcademyEditPage } from './workspace/academy-kyc';
const AcademicSetup = dynamic(() => import('./academics/academic-setup'));
const FacultySyllabus = dynamic(() => import('./academics/syllabus').then(module => module.FacultySyllabus));
const InactiveStudents = dynamic(() => import('./students/inactive-students'));
const Faculty = dynamic(() => import('./faculty/faculty'));
const Fees = dynamic(() => import('./tuition/fees'));
const StaffFees = dynamic(() => import('./tuition/staff-fees'));
const Attendance = dynamic(() => import('./attendance/attendance'));
const Timetable = dynamic(() => import('./timetable/timetable'));
const Directory = dynamic(() => import('./students/directory'));
const Intake = dynamic(() => import('./admissions/intake'));
const NewEnquiryPage = dynamic(() => import('./admissions/intake').then(module => module.NewEnquiryPage));
const StaffForm = dynamic(() => import('./admissions/staff-form').then(module => module.StaffForm));
const StaffRoles = dynamic(() => import('./admissions/staff-roles'));
const MailOutboxPage = dynamic(() => import('./workspace/mail-outbox-page'));
const CompanyAuditPage = dynamic(() => import('./workspace/company-audit-page'));
const PartnersPage = dynamic(() => import('./workspace/partners-page'));
const PlansPage = dynamic(() => import('./workspace/plans-page'));
const OffersPage = dynamic(() => import('./workspace/offers-page'));
const LeadsPage = dynamic(() => import('./workspace/leads-page'));
const CompanySettingsPage = dynamic(() => import('./workspace/company-settings-page'));
const ProfilePage = dynamic(() => import('./workspace/profile-page').then(module => module.ProfilePage));
const PendingAdmissions = dynamic(() => import('./admissions/pending-admissions').then(module => module.PendingAdmissions));
const CompletedAdmissions = dynamic(() => import('./admissions/completed-admissions').then(module => module.CompletedAdmissions));
import type { StaffRecord } from './admissions/staff-form';
const Dashboard = dynamic(() => import('./dashboard/charts'), {
  loading: () => (
    <div role="status" className="mb-4 h-96 rounded-2xl bg-white motion-safe:animate-pulse">
      <span className="sr-only">Loading dashboard</span>
    </div>
  ),
});
export default function Home({ portalAcademy }: { portalAcademy: string }) {
  const [lead, setLead] = useState<Lead>();
  const [session, setSession] = useState<Session | null>(null);
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('Overview');
  const [query, setQuery] = useState('');
  const [recordForm, setRecordForm] = useState<'academy' | 'student' | null>(null);
  const saveAdmissionRef = useRef<(() => Promise<void>) | undefined>(undefined);
  const [resumeAdmissionId, setResumeAdmissionId] = useState('');
  const [newStudentProfile, setNewStudentProfile] = useState('');
  const [staffStudentView, setStaffStudentView] = useState<'pending' | 'completed'>('pending');
  const [staffRecord, setStaffRecord] = useState<StaffRecord>();
  const [creatingAcademy, setCreatingAcademy] = useState(false);
  const [section, setSection] = useState('Branding');
  const [profileReturn, setProfileReturn] = useState<Tab>('Overview');
  async function load() {
    const s = await api<Session>('session');
    if (portalAcademy === 'platform'
      ? s.user.role !== 'PLATFORM'
      : s.user.role === 'PLATFORM' || s.branding?.slug !== portalAcademy) {
      setSession(null);
      setData(null);
      return;
    }
    if (s.user.authenticatorResetRequired) {
      setSession(s);
      setData({ counts: {} });
      setTab('Profile');
      return;
    }
    if (s.user.role === 'ADMIN' && s.kyc && s.kyc.status !== 'ACTIVE') {
      setSession(s);
      setData({ counts: {} });
      return;
    }
    const d = await api<Data>('workspace');
    setSession(s);
    setData(d);
    const params = new URLSearchParams(window.location.search);
    const allowed = s.user.role === 'STAFF'
      ? ([...(s.user.canEnquire ? ['Enquiries'] : []), ...(s.user.canAdmit ? ['Students'] : []), ...(s.user.canViewFees ? ['Fees'] : [])] as Tab[])
      : menus[s.user.role];
    const requested = params.get('tab') as Tab | null;
    const legacyView = s.user.role === 'STUDENT' && params.get('view') === 'exams' ? 'Exams' as Tab : null;
    const fallback = s.user.role === 'STAFF' ? allowed[0] : 'Overview';
    const nextTab = requested && (requested === 'Profile' || allowed.includes(requested)) ? requested : legacyView ?? fallback;
    setTab(nextTab);
    setSection(params.get('section') || (legacyView ? 'All papers' : 'Branding'));
    setQuery(params.get('q') || '');
    if (params.get('form') === 'student') {
      setRecordForm('student');
      setResumeAdmissionId(params.get('draft') || '');
    }
    document.title = s.branding?.displayName || 'CohortOS';
  }
  async function refresh() {
    setData(await api<Data>('workspace'));
    setError('');
  }
  useEffect(() => {
    load()
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    function restoreLocation() {
      const params = new URLSearchParams(window.location.search);
      const requested = params.get('tab') as Tab | null;
      if (!requested || !session) return;
      const allowed = session.user.role === 'STAFF'
        ? ([...(session.user.canEnquire ? ['Enquiries'] : []), ...(session.user.canAdmit ? ['Students'] : []), ...(session.user.canViewFees ? ['Fees'] : [])] as Tab[])
        : menus[session.user.role];
      if (requested !== 'Profile' && !allowed.includes(requested)) return;
      setTab(requested);
      setSection(params.get('section') || 'Branding');
      setQuery(params.get('q') || '');
    }
    window.addEventListener('popstate', restoreLocation);
    return () => window.removeEventListener('popstate', restoreLocation);
  }, [session]);
  if (loading)
    return (
      <div
        className="flex min-h-screen items-center justify-center gap-3 bg-[#ecebe8] text-zinc-900"
        role="status"
      >
        <Layers className="motion-safe:animate-pulse" size={30} />
        <span>Loading workspaceâ€¦</span>
      </div>
    );
  if (!session || !data) return <Login onSuccess={load} portalAcademy={portalAcademy} />;
  if (session.user.authenticatorResetRequired) return <main className="mx-auto min-h-screen max-w-5xl bg-[#f8f9fc] p-4 sm:p-8"><ProfilePage session={session} brand={session.branding || base} back={() => window.location.reload()} forcedSetup /></main>;
  if (session.user.role === 'ADMIN' && session.kyc && session.kyc.status !== 'ACTIVE')
    return <div className="min-h-screen bg-[#ecebe8]"><AcademyKyc tenantId={session.kyc.tenantId} onApproved={()=>void load()}
      onSignOut={()=>void api('logout','POST').finally(()=>{setSession(null);setData(null);})} /></div>;
  const role = session.user.role,
    brand = session.branding || base;
  const admin = role === 'ADMIN';
  const overview = admin && tab === 'Overview';
  const nav = role === 'STAFF'
    ? ([...(session.user.canEnquire ? ['Enquiries'] : []), ...(session.user.canAdmit ? ['Students'] : []), ...(session.user.canViewFees ? ['Fees'] : [])] as Tab[])
    : menus[role];
  function navigate(t: Tab, part = 'Branding', filter = '') {
    if (creatingAcademy) {
      toast.warning('Finish academy setup before leaving this page.');
      return;
    }
    if (t !== 'Profile' && !nav.includes(t)) return;
    if (t === 'Profile' && tab !== 'Profile') setProfileReturn(tab);
    if (recordForm === 'student') void saveAdmissionRef.current?.().catch(() => toast.error('Admission draft could not be saved.'));
    setRecordForm(null);
    setStaffRecord(undefined);
    setLead(undefined);
    window.scrollTo(0, 0);
    setSection(part);
    setTab(t);
    setQuery(filter);
    const params = new URLSearchParams();
    params.set('tab', t);
    if (part !== 'Branding') params.set('section', part);
    if (filter) params.set('q', filter);
    window.history.pushState(null, '', window.location.pathname + '?' + params.toString());
  }
  const title =
    tab === 'Profile'
      ? 'My profile'
      : tab === 'Students' && role === 'STUDENT'
      ? 'My profile'
      : tab === 'Students' && role === 'PARENT'
        ? 'My children'
        : tab === 'Overview'
          ? `Good to see you, ${session.user.name.split(' ')[0]}.`
          : tab;
  function createRecord(kind: 'academy' | 'student' | 'batch') {
    if (kind === 'batch') navigate('Batches', 'New batch');
    else {
      setResumeAdmissionId('');
      setRecordForm(kind);
      const params = new URLSearchParams(window.location.search);
      params.set('tab', 'Students');
      params.set('form', 'student');
      params.delete('draft');
      window.history.pushState(null, '', window.location.pathname + '?' + params.toString());
    }
  }
  const batchForm = tab === 'Batches' && (section === 'New batch' || section.startsWith('edit-batch:'));
  const staffForm = tab === 'Staff' && (section === 'New staff' || section === 'Edit staff' || section === 'Roles');
  const enquiryForm = tab === 'Enquiries' && section === 'New enquiry';
  const renderTab = () => {
    if (tab === 'Academies' && role === 'PLATFORM' && section.startsWith('edit-academy:')) {
      const academyId = section.slice('edit-academy:'.length);
      return <CompanyAcademyEditPage tenantId={academyId} onBack={() => navigate('Academies')} onSaved={async () => { await refresh(); navigate('Academies'); }} />;
    }
    if (tab === 'Profile') return <ProfilePage session={session} brand={brand} back={() => navigate(nav.includes(profileReturn) ? profileReturn : nav[0])} />;
    if (tab === 'Staff' && admin && section === 'New staff')
      return <StaffForm back={() => navigate('Staff')} saved={() => { navigate('Staff'); void refresh(); }} />;
    if (tab === 'Staff' && admin && section === 'Edit staff' && staffRecord)
      return <StaffForm record={staffRecord} back={() => navigate('Staff')} saved={() => { navigate('Staff'); void refresh(); }} />;
    if (tab === 'Staff' && admin && section === 'Roles')
      return <StaffRoles back={() => navigate('Staff')} />;
    if (tab === 'Enquiries' && session.user.canManageEnquiries && section === 'New enquiry')
      return <NewEnquiryPage back={() => navigate('Enquiries')} saved={() => { navigate('Enquiries'); void refresh(); }} />;
    if (tab === 'Students' && role === 'STAFF')
      return session.user.canAdmit
        ? <div className="space-y-4"><div role="group" aria-label="Admission views" className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1"><button type="button" onClick={() => setStaffStudentView('pending')} className={'min-h-10 rounded-lg px-4 text-sm font-semibold ' + (staffStudentView === 'pending' ? 'bg-white shadow-sm' : 'text-slate-600')}>Pending admissions</button><button type="button" onClick={() => setStaffStudentView('completed')} className={'min-h-10 rounded-lg px-4 text-sm font-semibold ' + (staffStudentView === 'completed' ? 'bg-white shadow-sm' : 'text-slate-600')}>My admissions</button></div>{staffStudentView === 'pending' ? <PendingAdmissions open={id => { setResumeAdmissionId(id); setRecordForm('student'); }} /> : <CompletedAdmissions />}</div>
        : <div className="rounded-2xl border bg-white p-5 text-sm text-slate-600">No tasks are assigned yet. Ask your academy administrator for access.</div>;
    if (tab === 'Batches' && admin)
      return (
        <BatchWorkspace
          section={section}
          initialQuery={query}
          programs={data.programs ?? []}
          refresh={refresh}
          configure={(id) => navigate('Academic setup', 'batch-plan:' + id)}
          open={(part) => navigate('Batches', part, query)}
        />
      );
    if (tab === 'Exams')
      return (
        <Exams
          academy={brand.displayName}
          open={(part) => navigate('Exams', part)}
          backToProgress={() => navigate('Overview')}
          target={section}
          key={role + section}
          role={role}
          batches={data.batches ?? []}
        />
      );
    if (tab === 'Fees' && admin)
      return (
        <Fees
          key={query}
          initial={query}
          brand={brand}
          batches={data.batches || []}
          refresh={refresh}
          revision={data}
        />
      );
    if (tab === 'Fees' && role === 'STAFF' && session.user.canViewFees)
      return <StaffFees canCollect={!!session.user.canCollectFees} canReport={!!session.user.canReportFees} canEdit={!!session.user.canEditInstallments} canExport={!!session.user.canExportFees} />;
    if (tab === 'Timetable') {
      const [type, date, child] = section.split(':');
      return <Timetable key={section} role={role} revision={data} faculty={() => navigate('Faculty')}
        initialDate={type === 'notice' || type === 'schedule' ? date : undefined} initialChild={type === 'notice' ? child || undefined : undefined} initialAssignment={type === 'schedule' ? child : undefined} backToPlan={type === 'schedule' ? () => navigate('Academic setup') : undefined} />;
    }
    if (tab === 'Inactive students' && role === 'PLATFORM')
      return <InactiveStudents revision={data} refresh={refresh} />;
    if (tab === 'Mail' && role === 'PLATFORM')
      return <MailOutboxPage />;
    if (tab === 'Audit' && role === 'PLATFORM')
      return <CompanyAuditPage />;
    if (tab === 'Partners' && role === 'PLATFORM')
      return <PartnersPage />;
    if (tab === 'Plans' && role === 'PLATFORM')
      return <PlansPage />;
    if (tab === 'Offers' && role === 'PLATFORM') return <OffersPage />;
    if (tab === 'Leads' && role === 'PLATFORM')
      return <LeadsPage />;
    if (tab === 'Settings' && role === 'PLATFORM')
      return <CompanySettingsPage onOpenProfile={() => navigate('Profile')} />;
    if (tab === 'Faculty' && admin)
      return <Faculty revision={data} openSetup={() => navigate('Academic setup')} />;
    if (tab === 'Academic setup' && admin)
      return <AcademicSetup key={section} initialBatch={section.startsWith('batch-plan:') ? section.slice(11) : undefined} revision={data} refresh={refresh} newBatch={() => createRecord('batch')} scheduleClass={(assignment, date) => navigate('Timetable', `schedule:${date}:${assignment}`)} />;
    if (tab === 'Students')
      return (
        <Directory
          openPendingAdmission={id => { setResumeAdmissionId(id); setRecordForm('student'); }}
          role={role}
          openId={newStudentProfile}
          batches={data.batches || []}
          brand={brand}
          refresh={refresh}
          revision={data}
          initial={query}
        />
      );
    if (tab === 'Enquiries' || tab === 'Staff')
      return (
        <Intake
          key={tab}
          staff={tab === 'Staff'}
          admin={!!session.user.canAdmit}
          canManageEnquiries={!!session.user.canManageEnquiries}
          refreshKey={data}
          openStaff={tab === 'Staff' ? () => navigate('Staff', 'New staff') : undefined}
          openEnquiry={tab === 'Enquiries' ? () => navigate('Enquiries', 'New enquiry') : undefined}
          openRoles={tab === 'Staff' ? () => navigate('Staff', 'Roles') : undefined}
          editStaff={tab === 'Staff' ? (record) => { setStaffRecord(record); setSection('Edit staff'); window.scrollTo(0, 0); } : undefined}
          admit={(row) => {
            setLead(row);
            setRecordForm('student');
          }}
        />
      );
    if (overview)
      return (
        <>
          <Dashboard
            name={session.user.name}
            counts={data.counts}
            refreshKey={data}
            navigate={navigate}
            newBatch={() => createRecord('batch')}
          />
          <Fees
            brand={brand}
            batches={data.batches || []}
            refresh={refresh}
            revision={data}
            dashboard={(id) => navigate('Fees', undefined, id)}
          />
          <AcademyOverview data={data} navigate={navigate} />
          <button
            type="button"
            className="mt-4 rounded-xl border bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50"
            onClick={() => navigate('Exams', 'Rankings')}
          >
            View institute rankings
          </button>
        </>
      );
    if (tab === 'Overview')
      return <RoleOverview data={data} role={role} brand={brand} navigate={navigate} query={query} />;
    if (tab === 'Settings' && role === 'ADMIN')
      return (
        <SettingsPage
          key={section}
          initial={section}
          setTab={setSection}
          brand={brand}
          integrations={data.integrations || []}
          onRefresh={refresh}
          onBrand={(b) => {
            setSession({ ...session, branding: b });
            document.title = b.displayName;
          }}
        />
      );
    const records = (
      <RecordsPanel refresh={refresh} tab={tab} data={data} query={query} setQuery={setQuery}
        openAcademy={tab === 'Academies' && role === 'PLATFORM' ? id => { setSection('edit-academy:' + id); window.scrollTo(0, 0); } : undefined} />
    );
    if (tab === 'Batches' && role === 'FACULTY') return <>{records}<FacultySyllabus /></>;
    if (tab === 'Results' && ['ADMIN', 'FACULTY', 'STUDENT', 'PARENT'].includes(role))
      if (admin && section === 'Import results') return <ResultImport refresh={refresh} back={() => setSection('Branding')} />;
    if (tab === 'Results' && ['ADMIN', 'FACULTY', 'STUDENT', 'PARENT'].includes(role))
      return (
        <AssessmentResults
          key={role + section}
          role={role}
          target={section}
          batches={data.batches ?? []}
          openSeries={() => navigate('Exams', 'Series results')}
          imports={
            (admin || !!data.results?.length) && (
              <>
                {admin && (
                  <div className="mb-3 flex justify-end">
                    <button type="button" onClick={() => setSection('Import results')} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium hover:bg-slate-50"><Upload size={16}/>Import results</button>
                  </div>
                )}
                <RecordsPanel
                  title="Imported exam results"
                  refresh={refresh}
                  tab="Results"
                  data={data}
                  query={query}
                  setQuery={setQuery}
                />
              </>
            )
          }
        />
      );
    return tab === 'Attendance' ? <Attendance>{records}</Attendance> : records;
  };
  return (
    <WorkspaceFrame
      locked={creatingAcademy}
      activeSection={recordForm || section}
      session={session}
      brand={brand}
      tab={recordForm === 'student' ? 'Students' : recordForm === 'academy' ? 'Academies' : tab}
      navigate={navigate}
      create={createRecord}
      refresh={refresh}
      search={
        creatingAcademy ? (
          <span className="mr-auto pl-2 text-sm">Academy setup</span>
        ) : (
          <QuickMenu navigate={navigate} create={createRecord} data={data} role={role} allowed={nav} canAdmit={session.user.canAdmit} />
        )
      }
      logout={async () => {
        try {
          if (recordForm === 'student') await saveAdmissionRef.current?.();
          await api('logout', 'POST');
          setSession(null);
          setCreatingAcademy(false);
          setLead(undefined);
          setRecordForm(null);
          setData(null);
          setQuery('');
          setError('');
          setSection('Branding');
          toast.success('Signed out');
          setTab('Overview');
          document.title = 'CohortOS';
        } catch (e) {
          setError((e as Error).message);
        }
      }}
    >
      <div
        key={tab}
        className="motion-safe:animate-reveal mx-auto max-w-[1680px] pb-6 [&>footer]:py-4 [&>footer]:text-xs [&>footer]:text-slate-500"
      >
        {!recordForm && !batchForm && !staffForm && !enquiryForm && !(tab === 'Academies' && section.startsWith('edit-academy:')) && !overview && tab !== 'Profile' && section !== 'Create paper' && (
          <PageHeader title={title} role={role} admin={admin} tab={tab} setRecordForm={createRecord} />
        )}
        {error && <Notice>{error}</Notice>}
        {!recordForm && renderTab()}
        {!admin && !recordForm && (
          <footer>
            Development foundation · Demo seed data is illustrative · Integrations are not connected
          </footer>
        )}
      </div>
      {recordForm && (
        <RecordForm
          key={recordForm}
          onAcademyLock={setCreatingAcademy}
          kind={recordForm}
          resumeAdmissionId={resumeAdmissionId}
          registerDraftSave={save => { saveAdmissionRef.current = save; }}
          onDraftCreated={id => {
            const params = new URLSearchParams(window.location.search);
            params.set('tab', 'Students'); params.set('form', 'student'); params.set('draft', 'work:' + id);
            window.history.replaceState(null, '', window.location.pathname + '?' + params.toString());
          }}
          role={role}
          canDiscount={!!session.user.canDiscount}
          batches={data.batches || []}
          onDone={refresh}
          onViewStudent={admin ? (id) => {
            setRecordForm(null);
            setLead(undefined);
            setNewStudentProfile(id);
            navigate('Students');
          } : undefined}
          lead={lead}
          onClose={() => {
            window.scrollTo(0, 0);
            setLead(undefined);
            setRecordForm(null);
            const params = new URLSearchParams(window.location.search);
            params.delete('form'); params.delete('draft');
            window.history.replaceState(null, '', window.location.pathname + (params.size ? '?' + params.toString() : ''));
          }}
        />
      )}
    </WorkspaceFrame>
  );
}
