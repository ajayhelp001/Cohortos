'use client';
import { type CSSProperties } from 'react';
import {
  ArrowUpRight,
  Layers,
  Users,
  GraduationCap,
  ClipboardList,
  Fingerprint,
  Clock,
  ChevronRight,
} from 'lucide-react';
import { type Branding, type Role, type Data } from '../shared/types';
import { type Tab } from '../workspace/navigation';
import { date } from '../shared/date';
import dynamic from 'next/dynamic';
import { topicPracticeSection } from '../results/topic-practice';
import { AssessmentProgress } from '../results/assessment-reports';
import { Panel, Table } from '../shared/panel';
const Teaching = dynamic(() => import('../faculty/faculty'));
export function RoleOverview({
  data,
  role,
  brand,
  navigate,
  query,
}: {
  data: Data;
  role: Role;
  brand: Branding;
  navigate: (tab: Tab, section?: string) => void;
  query: string;
}) {
  return (
    <>
      <section className="mb-4 flex items-center justify-between rounded-2xl bg-slate-900 p-6 text-white [&_button]:mt-4 [&_button]:flex [&_button]:items-center [&_button]:gap-2 [&_h2]:text-2xl [&_span]:text-white">
        <div>
          <span className="text-xs font-semibold uppercase tracking-widest text-slate-500">
            {brand.displayName.toUpperCase()}
          </span>
          <h2>
            {role === 'PLATFORM'
              ? 'One platform. Many academies.'
              : role === 'FACULTY'
                ? 'Focus on teaching.'
                : role === 'PARENT'
                  ? 'Stay connected to learning.'
                  : role === 'STUDENT'
                    ? 'Make progress every day.'
                    : 'A clearer view of your academy.'}
          </h2>
          <p>{brand.tagline}</p>
          <button onClick={() => navigate(role === 'PLATFORM' ? 'Academies' : 'Results')}>
            Explore workspace <ArrowUpRight size={16} />
          </button>
        </div>
        <div className="hidden sm:block">
          <Layers size={125} strokeWidth={0.65} />
        </div>
      </section>
      {(role === 'STUDENT' || role === 'PARENT') && (
        <AssessmentProgress
          revision={data}
          practice={
            role === 'STUDENT' ? (target) => navigate('Exams', topicPracticeSection(target)) : undefined
          }
        />
      )}
      <div className="mb-4 grid grid-cols-2 gap-4 xl:grid-cols-4">
        {Object.entries(data.counts).map(([k, v], i) => {
          const I = [Users, GraduationCap, ClipboardList, Fingerprint][i % 4];
          return (
            <div
              className="grid gap-2 rounded-xl border bg-white p-4 [&>div]:flex [&>div]:justify-between [&_strong]:text-2xl [&_small]:text-slate-500"
              key={k}
            >
              <div>
                <span>
                  {k === 'attendance'
                    ? 'Attendance events'
                    : k === 'results'
                      ? 'Published results'
                      : k[0].toUpperCase() + k.slice(1)}
                </span>
                <I size={19} />
              </div>
              <strong>{v}</strong>
              <small>Database records</small>
            </div>
          );
        })}
      </div>
      {role === 'FACULTY' && <Teaching revision={data} self openRoster={() => navigate('Students')} />}
      {role === 'PLATFORM' ? (
        <Panel title="Your academies" subtitle="Tenant directory">
          <Table
            headers={['Academy', 'Slug', 'Students', 'Users']}
            rows={(data.tenants || []).map((t) => [
              t.name,
              t.slug,
              t._count.students,
              t._count.memberships,
            ])}
          />
        </Panel>
      ) : (
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <Panel
            title="Recent results"
            subtitle="Published examination records"
            action={
              <button
                className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-medium text-[var(--brand)] hover:underline"
                onClick={() => navigate('Results')}
              >
                View all <ChevronRight size={15} />
              </button>
            }
          >
            {(data.results || []).slice(0, 5).map((r) => (
              <div
                className="flex items-center gap-3 border-t border-slate-100 py-3 text-sm [&_small]:block [&_small]:text-slate-500"
                key={r.id}
              >
                <div>
                  <b>{r.exam}</b>
                  <small>{r.student.member.user.name}</small>
                </div>
                <div className="ml-auto min-w-20 text-right">
                  <b>
                    {r.score}/{r.maximum}
                  </b>
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-100 [&>div]:h-full [&>div]:bg-[var(--brand)]">
                    <div
                      className="w-[var(--score)]"
                      style={
                        {
                          '--score': `${Math.max(0, Math.min(100, (r.score / r.maximum) * 100))}%`,
                        } as CSSProperties
                      }
                    />
                  </div>
                </div>
              </div>
            ))}
            {!data.results?.length && (
              <div className="flex flex-col items-center gap-2 py-9 text-center text-sm text-slate-500">
                No results yet.
              </div>
            )}
          </Panel>
          <Panel
            title="Attendance activity"
            subtitle="Campus records, not class attendance"
            action={
              <button
                className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-medium text-[var(--brand)] hover:underline"
                onClick={() => navigate('Attendance')}
              >
                View all <ChevronRight size={15} />
              </button>
            }
          >
            {(data.attendance || []).slice(0, 5).map((a) => (
              <div
                className="flex items-center gap-3 border-t border-slate-100 py-3 text-sm [&_small]:block [&_small]:text-slate-500"
                key={a.id}
              >
                <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500">
                  <Clock size={18} />
                </div>
                <div className="grow">
                  <b>{a.student.member.user.name}</b>
                  <small>
                    {date(a.occurredAt)} · {a.source}
                  </small>
                </div>
                <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs text-emerald-800">
                  {a.direction === 'IN' ? 'IN' : 'OUT'}
                </span>
              </div>
            ))}
            {!data.attendance?.length && (
              <div className="flex flex-col items-center gap-2 py-9 text-center text-sm text-slate-500">
                No attendance records yet.
              </div>
            )}
          </Panel>
        </div>
      )}
    </>
  );
}
