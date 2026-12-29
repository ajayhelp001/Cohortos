'use client';
import { AcademyAccess, AcademyAssessmentAccess, AcademyAuthenticatorReset, AcademyType } from './academy-status';
import { CompanyKyc, CompanyKycQueue } from './academy-kyc';
import { Search, ArrowRight } from 'lucide-react';
import { type Data } from '../shared/types';
import { type Tab } from './navigation';
import { date } from '../shared/date';
import { Panel, Table } from '../shared/panel';
import { useState } from 'react';
type AcademyFilter = 'ALL'|'LOW'|'EMPTY'|'KYC'|'INACTIVE';
export function RecordsPanel({
  data,
  title,
  refresh,
  tab,
  query,
  setQuery,
  openAcademy,
}: {
  data: Data;
  title?: string;
  refresh: () => Promise<void>;
  tab: Tab;
  query: string;
  setQuery: (value: string) => void;
  openAcademy?: (id: string) => void;
}) {
  const [academyFilter,setAcademyFilter]=useState<AcademyFilter>('ALL');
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
          {tab === 'Academies' && <div className="mb-3 flex flex-wrap gap-2" aria-label="Filter academies">
            {([['ALL','All academies'],['LOW','Running low'],['EMPTY','No credits'],['KYC','KYC pending'],['INACTIVE','Inactive']] as const).map(([value,label])=><button key={value} type="button" aria-pressed={academyFilter===value} onClick={()=>setAcademyFilter(value)} className={'min-h-9 rounded-lg border px-3 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] '+(academyFilter===value?'border-[var(--brand)] bg-indigo-50 text-indigo-800':'border-slate-200 bg-white text-slate-600 hover:bg-slate-50')}>{label}</button>)}
          </div>}
          <div className="overflow-x-auto [&_table]:min-w-[1450px]">
          <Table
            headers={['Academy', 'Academy code', 'Students', 'Users', 'Welcome gift', 'Institute type', 'KYC', 'Credits · Test / Exam', 'Access', 'Security']}
            rows={(data.tenants || [])
              .filter((t) => {
                if (!match(t.name + ' ' + t.slug)) return false;
                if (academyFilter==='LOW') return t.examCredits>0 && !!t.examGift && t.examCredits<=Math.ceil(t.examGift*.1);
                if (academyFilter==='EMPTY') return t.examCredits<=0;
                if (academyFilter==='KYC') return !!t.kycStatus && t.kycStatus!=='ACTIVE';
                if (academyFilter==='INACTIVE') return !t.active;
                return true;
              })
              .map((t) => [
                <button key={'academy-' + t.id} type="button" onClick={() => openAcademy?.(t.id)} className="group inline-flex min-h-9 items-center gap-2 font-semibold text-slate-900 hover:text-[var(--brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]">
                  {t.name}<ArrowRight size={15} className="text-slate-400 transition-transform group-hover:translate-x-0.5" />
                </button>,
                t.slug,
                t._count.students,
                t._count.memberships,
                t.examGift === null ? 'Not issued' : t.examGift.toLocaleString('en-IN'),
                <AcademyType key={'type-' + t.id} academy={t} refresh={refresh} />,
                <div key={'kyc-'+t.id} className="grid gap-1"><span className="text-xs font-medium">{t.kycStatus?.replaceAll('_',' ')||'ACTIVE'}</span><CompanyKyc tenantId={t.id} onChanged={refresh}/></div>,
                <AcademyAssessmentAccess key={'assessment-' + t.id} academy={t} refresh={refresh} />,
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
