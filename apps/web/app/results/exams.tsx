import { useEffect, useState } from 'react';
import { FilePlus2, Settings2, Send, Play, ArrowLeft } from 'lucide-react';
import { CreditSummary } from './credits';
import { toast } from 'sonner';
import { LiveCamera } from './live-camera';
import { api } from '../shared/request';
import { Panel } from '../shared/panel';
import { Notice } from '../shared/feedback';
import { Batch } from '../shared/types';
import { primary, subtle } from '../students/admission-fields';
import { AccessDialog, Organization, PaperBuilder, Question } from './paper-builder';
import { Attempt, AttemptDialog } from './attempt-dialog';

type Seat = {
  studentId: string;
  name: string;
  deadline: string | null;
  submitted: string | null;
  score: number | null;
};
type Paper = {
  id: string;
  batchId: string;
  title: string;
  series: string;
  starts: string;
  ends: string;
  minutes: number;
  released: boolean;
  maximum: number;
  seats: Seat[];
  questions?: Question[];
};
type View = {
  enabled: boolean;
  examsEnabled: boolean;
  testsEnabled: boolean;
  school: boolean;
  available?: number;
  gift?: number | null;
  balance?: number;
  papers: Paper[];
};
const when = (value: string) =>
  new Date(value).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  });

export function Exams({
  role,
  batches,
  target,
  open,
}: {
  open: (part: string) => void;
  target?: string;
  role: string;
  batches: Batch[];
}) {
  const owner = role === 'PLATFORM';
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [org, setOrg] = useState<Organization>();
  const [view, setView] = useState<View>();
  const build = role === 'FACULTY' && target === 'Create paper';
  const [attempt, setAttempt] = useState<Attempt>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision((n) => n + 1);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (owner) {
          const data = await api<Organization[]>('papers/settings');
          if (active) setOrgs(data);
        } else {
          const data = await api<View>('papers');
          if (active) setView(data);
        }
        if (active) setError('');
      } catch (e) {
        if (active) setError((e as Error).message);
      }
    }
    load();
    const timer = setInterval(load, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [revision, owner]);
  async function handle(paper: Paper) {
    setBusy(true);
    try {
      if (role === 'ADMIN') {
        await api('papers/release', 'POST', { id: paper.id });
        toast.success('Exam series released');
        refresh();
      } else {
        const data = await api<Attempt & { done?: boolean }>('papers/attempt', 'POST', {
          id: paper.id,
          action: 'start',
        });
        if (data.done) refresh();
        else
          setAttempt({ ...data, id: paper.id, title: paper.title, studentId: paper.seats[0].studentId });
      }
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const ready = Boolean(view);
  useEffect(() => {
    if (!ready || !target?.includes('@')) return;
    const id = target.split('@')[0];
    const node = document.getElementById(id);
    if (node) {
      node.scrollIntoView({ block: 'center' });
      node.focus({ preventScroll: true });
    }
  }, [ready, target]);
  if (owner)
    return (
      <Panel title="Exam access">
        {error && <Notice>{error}</Notice>}
        {orgs.map((o) => (
          <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 border-t py-3">
            <div>
              <b>{o.name}</b>
              <p className="text-sm">
                {o.school ? 'School' : 'Institute'} ·{' '}
                {[o.examsEnabled && 'Exam', o.testsEnabled && 'Test'].filter(Boolean).join(' + ') ||
                  'Disabled'}{' '}
                · {o.examCredits} credits
              </p>
            </div>
            <button className={subtle} onClick={() => setOrg(o)}>
              <Settings2 size={15} className="mr-2 inline" />
              Edit access
            </button>
          </div>
        ))}
        {org && <AccessDialog org={org} close={() => setOrg(undefined)} refresh={refresh} />}
      </Panel>
    );
  if (!view) return error ? <Notice>{error}</Notice> : <p role="status">Loading exams…</p>;
  const kinds = [...(view.testsEnabled ? ['Test'] : []), ...(view.examsEnabled ? ['Exam'] : [])];
  const group = view.school ? 'Class / section' : 'Batch';
  const series = new Map<string, Paper[]>();
  for (const paper of view.papers) {
    if (!paper.series) continue;
    const key = paper.batchId + '/' + paper.series;
    series.set(key, [...(series.get(key) ?? []), paper]);
  }
  const credits = view.available !== undefined && view.balance !== undefined && (
    <CreditSummary available={view.available} balance={view.balance} gift={view.gift ?? null} />
  );
  if (build)
    return (
      <>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold">Create paper</h1>
          <button className={subtle} onClick={() => open('All papers')}>
            <ArrowLeft size={16} className="mr-2 inline" />
            All papers
          </button>
        </div>
        {credits}
        {error && <Notice>{error}</Notice>}
        {!view.enabled ? (
          <Notice warning>Paper access is disabled. Contact your administrator.</Notice>
        ) : !batches.length ? (
          <Notice warning>No groups assigned. Ask your administrator to assign a group.</Notice>
        ) : (
          <PaperBuilder
            key={kinds.join()}
            kinds={kinds}
            batches={batches}
            school={view.school}
            close={() => open('All papers')}
            refresh={() => window.dispatchEvent(new Event('credits-changed'))}
          />
        )}
      </>
    );
  return (
    <>
      {error && <Notice>{error}</Notice>}
      {credits}
      <Panel
        title={kinds.join(' & ') || 'Papers'}
        subtitle="Schedule in IST"
        action={
          role === 'FACULTY' &&
          view.enabled && (
            <button className={primary} onClick={() => open('Create paper')}>
              <FilePlus2 size={17} />
              Create paper
            </button>
          )
        }
      >
        {!view.enabled && (
          <Notice warning>Exam and Test access is disabled. Contact your administrator.</Notice>
        )}
        {!view.papers.length && <p className="text-sm text-slate-500">No papers scheduled yet.</p>}
        {view.papers.map((p) => {
          const seat = p.seats[0],
            now = Date.now(),
            ended = now >= Date.parse(p.ends),
            started = now >= Date.parse(p.starts);
          return (
            <article
              id={'paper-' + p.id}
              tabIndex={-1}
              key={p.id}
              className="grid min-w-0 gap-3 border-t py-4 text-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 break-words">
                  <p className="text-xs font-semibold text-slate-500">
                    {p.series ? 'Exam · ' + p.series : 'Test'} ·{' '}
                    {ended ? 'Closed' : started ? 'Open' : 'Upcoming'}
                  </p>
                  <h3 className="text-base font-semibold">{p.title}</h3>
                  <p>
                    {when(p.starts)} – {when(p.ends)} · {p.minutes} min · {p.maximum} marks
                  </p>
                  {p.questions && (
                    <p>
                      {group} · {batches.find((b) => b.id === p.batchId)?.name} ·{' '}
                      {p.seats.filter((s) => s.submitted).length}/{p.seats.length} submitted
                    </p>
                  )}
                </div>
                {role === 'STUDENT' &&
                  seat &&
                  !seat.submitted &&
                  started &&
                  !ended &&
                  (view.enabled || seat.deadline) && (
                    <button disabled={busy} className={primary} onClick={() => handle(p)}>
                      <Play size={16} />
                      {seat.deadline ? 'Resume' : 'Start'} paper
                    </button>
                  )}
              </div>
              {p.questions && (
                <details>
                  <summary className="cursor-pointer">Paper and answer key</summary>
                  {p.questions.map((q, i) => (
                    <p key={i} className="break-words py-2">
                      {i + 1}. {q.prompt} · {q.options.join(' / ')} · Answer {q.key?.join(', ')}
                    </p>
                  ))}
                </details>
              )}
              <details open={!p.questions}>
                <summary className="cursor-pointer">Performance</summary>
                {p.seats.map((s) => (
                  <div key={s.studentId} className="flex flex-wrap justify-between gap-2 border-b py-2">
                    <div>
                      <span>{s.name}</span>
                      {role === 'FACULTY' &&
                        s.deadline &&
                        !s.submitted &&
                        Date.parse(s.deadline) > now && (
                          <LiveCamera
                            viewer
                            paperId={p.id}
                            studentId={s.studentId}
                            deadline={s.deadline}
                          />
                        )}
                    </div>
                    <strong>
                      {s.score !== null
                        ? s.score +
                          '/' +
                          p.maximum +
                          ' · ' +
                          ((100 * s.score) / p.maximum).toFixed(1) +
                          '%'
                        : s.submitted
                          ? 'Submitted · awaiting release'
                          : s.deadline
                            ? 'In progress'
                            : ended
                              ? 'Absent'
                              : 'Scheduled'}
                    </strong>
                  </div>
                ))}
              </details>
            </article>
          );
        })}
      </Panel>
      {[...series].map(([key, items]) => {
        const first = [...items].sort(
          (a, b) => Date.parse(b.ends) - Date.parse(a.ends) || a.id.localeCompare(b.id),
        )[0];
        if (!first.released && role !== 'ADMIN') return null;
        const students = new Map(
          items.flatMap((p) => p.seats.map((s) => [s.studentId, s.name] as const)),
        );
        return (
          <div key={key} tabIndex={-1} id={'series-' + first.id}>
            <Panel
              title={first.series + ' · ' + items.length + ' papers'}
              subtitle={batches.find((b) => b.id === first.batchId)?.name}
              action={
                !first.released && (
                  <button disabled={busy} className={primary} onClick={() => handle(first)}>
                    <Send size={16} />
                    Release all papers
                  </button>
                )
              }
            >
              {[...students].map(([id, name]) => {
                const marks = items.filter((p) => p.seats.some((s) => s.studentId === id));
                let total = 0,
                  maximum = 0;
                const lines = marks.map((p) => {
                  const score = p.seats.find((s) => s.studentId === id)?.score;
                  total += score ?? 0;
                  maximum += p.maximum;
                  return (
                    <p key={p.id}>
                      {p.title} · {score ?? '—'} / {p.maximum}
                    </p>
                  );
                });
                return (
                  <div key={id} className="break-words border-t py-3 text-sm">
                    <b>{name}</b>
                    {lines}
                    <strong>
                      Total {total}/{maximum} · {((100 * total) / maximum).toFixed(2)}%
                    </strong>
                  </div>
                );
              })}
            </Panel>
          </div>
        );
      })}
      {attempt && (
        <AttemptDialog
          attempt={attempt}
          close={() => {
            setAttempt(undefined);
            refresh();
          }}
        />
      )}
    </>
  );
}
