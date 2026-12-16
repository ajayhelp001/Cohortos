'use client';
import dynamic from 'next/dynamic';
import { toast } from 'sonner';
import { Notice } from './shared/feedback';
import { useEffect, useState } from 'react';
import { Layers } from 'lucide-react';
import { type Lead } from './admissions/intake';
import { api } from './shared/request';
import { type Session, type Data } from './shared/types';
import { type Tab, menus } from './workspace/navigation';
import { base } from './shared/theme';
import { RecordDialog } from './admissions/record-dialog';
import { SettingsPage } from './settings/settings-page';
import { AcademyOverview } from './dashboard/academy-overview';
import { QuickMenu } from './workspace/quick-menu';
import { WorkspaceFrame } from './workspace/workspace-frame';
import { Login } from './auth/login';
import { RecordsPanel } from './workspace/records-panel';
import { RoleOverview } from './dashboard/role-overview';
import { PageHeader } from './workspace/page-header';
const AcademicSetup = dynamic(() => import('./academics/academic-setup'));
const InactiveStudents = dynamic(() => import('./students/inactive-students'));
const Faculty = dynamic(() => import('./faculty/faculty'));
const Attendance = dynamic(() => import('./attendance/attendance'));
const Timetable = dynamic(() => import('./timetable/timetable'));
const Directory = dynamic(() => import('./students/directory'));
const Intake = dynamic(() => import('./admissions/intake'));
const Dashboard = dynamic(() => import('./dashboard/charts'), {
  loading: () => (
    <div role="status" className="mb-4 h-96 rounded-2xl bg-white motion-safe:animate-pulse">
      <span className="sr-only">Loading dashboard</span>
    </div>
  ),
});
export default function Home() {
  const [lead, setLead] = useState<Lead>();
  const [session, setSession] = useState<Session | null>(null);
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('Overview');
  const [query, setQuery] = useState('');
  const [recordForm, setRecordForm] = useState<'academy' | 'student' | 'batch' | null>(null);
  const [section, setSection] = useState('Branding');
  async function load() {
    const s = await api<Session>('session');
    const d = await api<Data>('workspace');
    setSession(s);
    setData(d);
    if (s.user.role === 'STAFF') setTab('Enquiries');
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
  if (loading)
    return (
      <div
        className="flex min-h-screen items-center justify-center gap-3 bg-[#ecebe8] text-zinc-900"
        role="status"
      >
        <Layers className="motion-safe:animate-pulse" size={30} />
        <span>Loading workspace…</span>
      </div>
    );
  if (!session || !data) return <Login onSuccess={load} />;
  const role = session.user.role,
    brand = session.branding || base;
  const admin = role === 'ADMIN';
  const overview = admin && tab === 'Overview';
  const nav = menus[role];
  function navigate(t: Tab, part = 'Branding', filter = '') {
    if (!nav.includes(t)) return;
    setSection(part);
    setTab(t);
    setQuery(filter);
  }
  const title =
    tab === 'Students' && role === 'STUDENT'
      ? 'My profile'
      : tab === 'Students' && role === 'PARENT'
        ? 'My children'
        : tab === 'Overview'
          ? `Good to see you, ${session.user.name.split(' ')[0]}.`
          : tab;
  const renderTab = () => {
    if (tab === 'Timetable')
      return <Timetable role={role} revision={data} faculty={() => navigate('Faculty')} />;
    if (tab === 'Inactive students' && role === 'PLATFORM')
      return <InactiveStudents revision={data} refresh={refresh} />;
    if (tab === 'Faculty' && admin)
      return <Faculty revision={data} openSetup={() => navigate('Academic setup')} />;
    if (tab === 'Academic setup' && admin)
      return <AcademicSetup revision={data} refresh={refresh} newBatch={() => setRecordForm('batch')} />;
    if (tab === 'Students')
      return (
        <Directory
          role={role}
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
          admin={admin}
          refreshKey={data}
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
            newBatch={() => setRecordForm('batch')}
          />
          <AcademyOverview data={data} navigate={navigate} />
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
    const records = <RecordsPanel tab={tab} data={data} query={query} setQuery={setQuery} />;
    return tab === 'Attendance' ? <Attendance>{records}</Attendance> : records;
  };
  return (
    <WorkspaceFrame
      activeSection={section}
      session={session}
      brand={brand}
      tab={tab}
      navigate={navigate}
      create={setRecordForm}
      refresh={refresh}
      search={<QuickMenu navigate={navigate} create={setRecordForm} data={data} role={role} />}
      logout={async () => {
        try {
          await api('logout', 'POST');
          setSession(null);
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
        {!overview && (
          <PageHeader title={title} role={role} admin={admin} tab={tab} setRecordForm={setRecordForm} />
        )}
        {error && <Notice>{error}</Notice>}
        {renderTab()}
        {!admin && (
          <footer>
            Development foundation · Demo seed data is illustrative · Integrations are not connected
          </footer>
        )}
      </div>
      {recordForm && (
        <RecordDialog
          programs={data.programs}
          kind={recordForm}
          batches={data.batches || []}
          onDone={refresh}
          lead={lead}
          onClose={() => {
            setLead(undefined);
            setRecordForm(null);
          }}
        />
      )}
    </WorkspaceFrame>
  );
}
