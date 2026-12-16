'use client';
import { useState, type CSSProperties } from 'react';
import { Search, Clock, ChevronRight } from 'lucide-react';
import { type Student, type Data } from '../shared/types';
import { type Tab } from '../workspace/navigation';
import { date } from '../shared/date';
import { Panel, Table } from '../shared/panel';
export function StudentId({ student }: { student: Student }) {
  const code = student.member.identities?.[0]?.code;
  return (
    <div>
      <code className="text-xs">{code || student.enrollment}</code>
      {code && code !== student.enrollment && (
        <small className="mt-1 block text-slate-500">Enrollment: {student.enrollment}</small>
      )}
    </div>
  );
}

export function AcademyOverview({ data, navigate }: { data: Data; navigate: (t: Tab) => void }) {
  const [filter, setFilter] = useState('');
  const students = (data.students || []).filter((s) =>
    [s.member.user.name, s.enrollment, s.member.identities?.[0]?.code ?? '', s.batch.name].some((v) =>
      v.toLowerCase().includes(filter.trim().toLowerCase()),
    ),
  );
  const view = (tab: Tab) => (
    <button
      className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-medium text-[var(--brand)] hover:underline"
      onClick={() => navigate(tab)}
    >
      View all <ChevronRight size={15} />
    </button>
  );
  return (
    <div className="max-sm:[&_thead]:sr-only max-sm:[&_tr]:grid max-sm:[&_tr]:grid-cols-[minmax(0,1fr)_auto] max-sm:[&_tr]:items-center max-sm:[&_tr]:border-t max-sm:[&_tr]:py-2 max-sm:[&_td]:!border-0 max-sm:[&_td]:!p-1 max-sm:[&_td]:!whitespace-normal max-sm:[&_td]:text-xs max-sm:[&_td:nth-child(even)]:text-right max-sm:[&_td]:break-all [&_code]:rounded [&_code]:bg-slate-100 [&_code]:p-1">
      <Panel
        title="Student directory"
        subtitle="Search up to 200 students by name, ID or batch"
        action={
          <div className="flex flex-wrap items-center justify-between gap-3 max-sm:w-full">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-slate-500 focus-within:ring-2 focus-within:ring-[var(--brand)] [&_input]:w-32 [&_input]:bg-transparent [&_input]:text-sm [&_input]:outline-none">
              <Search size={16} />
              <input
                type="search"
                aria-label="Search students"
                placeholder="Search students"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            </div>
            {view('Students')}
          </div>
        }
      >
        {students.length ? (
          <Table
            headers={['Student', 'User ID', 'Batch', 'Program']}
            rows={students.slice(0, 5).map((s) => [
              <span className="flex items-center gap-2 font-medium" key={s.id}>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-slate-100 font-semibold text-[var(--brand)]">
                  {s.member.user.name.charAt(0)}
                </span>
                {s.member.user.name}
              </span>,
              <StudentId key={s.id} student={s} />,
              s.batch.name,
              s.batch.program,
            ])}
          />
        ) : (
          <div className="flex flex-col items-center gap-2 py-9 text-center text-sm text-slate-500">
            {filter ? 'No matching students.' : 'Register your first student to start the directory.'}
          </div>
        )}
        {students.length > 5 && <small>Showing 5 of {students.length} matches</small>}
      </Panel>
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <Panel title="Latest results" subtitle="Published exam scores" action={view('Results')}>
          {data.results?.length ? (
            data.results.slice(0, 4).map((r) => (
              <div
                className="flex items-center gap-3 border-t border-slate-100 py-3 text-sm [&_small]:block [&_small]:text-slate-500"
                key={r.id}
              >
                <div className="grow">
                  <b>{r.exam}</b>
                  <small>{r.student.member.user.name}</small>
                </div>
                <div className="ml-auto min-w-20 text-right">
                  <b>
                    {r.score}/{r.maximum}
                  </b>
                  {r.maximum > 0 && (
                    <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-100 [&>div]:h-full [&>div]:bg-[var(--brand)]">
                      <div
                        className="w-[var(--score)]"
                        style={
                          {
                            '--score': Math.max(0, Math.min(100, (r.score / r.maximum) * 100)) + '%',
                          } as CSSProperties
                        }
                      />
                    </div>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="flex flex-col items-center gap-2 py-9 text-center text-sm text-slate-500">
              No published results yet.
            </div>
          )}
        </Panel>
        <Panel
          title="Campus activity"
          subtitle="Latest check-ins and check-outs · IST"
          action={view('Attendance')}
        >
          {data.attendance?.length ? (
            data.attendance.slice(0, 4).map((a) => (
              <div
                className="flex items-center gap-3 border-t border-slate-100 py-3 text-sm [&_small]:block [&_small]:text-slate-500"
                key={a.id}
              >
                <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500">
                  <Clock size={18} />
                </div>
                <div className="grow">
                  <b>{a.student.member.user.name}</b>
                  <small>{date(a.occurredAt)}</small>
                </div>
                <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs text-emerald-800">
                  {a.direction === 'IN' ? 'Check-in' : 'Check-out'}
                </span>
              </div>
            ))
          ) : (
            <div className="flex flex-col items-center gap-2 py-9 text-center text-sm text-slate-500">
              No campus activity yet.
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
