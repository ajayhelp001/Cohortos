'use client';
import { AcademyAccess, AcademyAuthenticatorReset, AcademyType } from './academy-status';
import { CompanyKyc, CompanyKycQueue } from './academy-kyc';
import { Search } from 'lucide-react';
import { type Data } from '../shared/types';
import { type Tab } from './navigation';
import { date } from '../shared/date';
import { Panel, Table } from '../shared/panel';
export function RecordsPanel({
  data,
  title,
  refresh,
  tab,
  query,
  setQuery,
}: {
  data: Data;
  title?: string;
  refresh: () => Promise<void>;
  tab: Tab;
  query: string;
  setQuery: (value: string) => void;
}) {
  const match = (v: string) => v.toLowerCase().includes(query.toLowerCase());
  const resultRows = (data.results || [])
    .filter((r) => match(r.exam + ' ' + r.student.member.user.name))
    .map((r) => [
      r.exam,
      r.student.member.user.name,
      <b key={r.id}>
        {r.score}/{r.maximum}
      </b>,
      date(r.publishedAt),
    ]);
  const attendanceRows = (data.attendance || [])
    .filter((r) => match(r.student.member.user.name + ' ' + r.direction))
    .map((r) => [
      r.student.member.user.name,
      <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs text-emerald-800" key={r.id}>
        {r.direction === 'IN' ? 'Check-in' : 'Check-out'}
      </span>,
      date(r.occurredAt),
      r.source,
    ]);
  return (
    <Panel
      title={title ?? tab}
      subtitle="Filter the records available to your account."
      action={
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-slate-500 focus-within:ring-2 focus-within:ring-[var(--brand)] [&_input]:w-32 [&_input]:bg-transparent [&_input]:text-sm [&_input]:outline-none">
          <Search size={17} />
          <input
            aria-label="Filter records"
            placeholder="Filter records…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      }
    >
      {tab === 'Results' ? (
        <Table headers={['Examination', 'Student', 'Marks', 'Published']} rows={resultRows} />
      ) : tab === 'Attendance' ? (
        <Table headers={['Student', 'Direction', 'Time (IST)', 'Source']} rows={attendanceRows} />
      ) : tab === 'Batches' ? (
        <Table
          headers={['Batch', 'Program']}
          rows={(data.batches || [])
            .filter((b) => match(b.name + ' ' + b.program))
            .map((b) => [b.name, b.program])}
        />
      ) : tab === 'Learning' ? (
        <Table
          headers={['Resource', 'Subject', 'Batch']}
          rows={(data.resources || [])
            .filter((r) => match(r.title + ' ' + r.subject))
            .map((r) => [r.title, r.subject, r.batch.name])}
        />
      ) : (
        <div className="min-w-0">
          {tab === 'Academies' && <CompanyKycQueue onChanged={refresh} />}
          <div className="[&_table]:min-w-[1080px]">
          <Table
            headers={['Academy', 'Academy code', 'Students', 'Users', 'Welcome gift', 'Institute type', 'KYC', 'Access', 'Security']}
            rows={(data.tenants || [])
              .filter((t) => match(t.name + ' ' + t.slug))
              .map((t) => [
                t.name,
                t.slug,
                t._count.students,
                t._count.memberships,
                t.examGift === null ? 'Not issued' : t.examGift.toLocaleString('en-IN'),
                <AcademyType key={'type-' + t.id} academy={t} refresh={refresh} />,
                <div key={'kyc-'+t.id} className="grid gap-1"><span className="text-xs font-medium">{t.kycStatus?.replaceAll('_',' ')||'ACTIVE'}</span><CompanyKyc tenantId={t.id} onChanged={refresh}/></div>,
                <AcademyAccess key={'access-' + t.id} academy={t} refresh={refresh} />,
                <AcademyAuthenticatorReset key={'reset-' + t.id} academy={t} />,
              ])}
          />
          </div>
        </div>
      )}
    </Panel>
  );
}
