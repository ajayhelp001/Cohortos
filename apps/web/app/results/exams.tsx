import { useEffect, useState } from 'react';
import { FilePlus2, Settings2, Send, ArrowLeft, Download, ClipboardList } from 'lucide-react';
import { CreditSummary } from './credits';
import { toast } from 'sonner';
import { emptyFilters, ListPages, PaperCatalog, when } from './paper-catalog';
import { AssessmentRankings } from './assessment-reports';
import { readTopicPractice } from './topic-practice';
import { MistakeReview } from './mistake-review';
import { PaperDetails } from './paper-details';
import { SelectField } from '../shared/select-field';
import { api } from '../shared/request';
import { Panel } from '../shared/panel';
import { Notice } from '../shared/feedback';
import { Batch } from '../shared/types';
import { primary, subtle } from '../students/admission-fields';
import { AccessDialog, Organization, PaperBuilder, Question } from './paper-builder';
import type { Attempt } from './attempt-page';
import { SubmissionReview, type Submission } from './submission-review';

type Seat = {
  studentId: string;
  name: string;
  deadline: string | null;
  submitted: string | null;
  score: number | null;
};
export type Paper = {
  id: string;
  batchId: string;
  title: string;
  series: string;
  starts: string;
  ends: string;
  minutes: number;
  released: boolean;
  editUntil?: string;
  keyRevision: number;
  canCorrectKey?: boolean;
  maximum: number;
  seats: Seat[];
  questions?: Question[];
};
type View = {
  enabled: boolean;
  examsEnabled: boolean;
  testsEnabled: boolean;
  school: boolean;
  batches?: Batch[];
  available?: number;
  onlineTestsAvailable?: boolean;
  gift?: number | null;
  balance?: number;
  papers: Paper[];
};
export function Exams({
  role,
  academy,
  batches,
  target,
  open,
  backToProgress,
}: {
  open: (part: string) => void;
  backToProgress?: () => void;
  target?: string;
  role: string;
  academy: string;
  batches: Batch[];
}) {
  const owner = role === 'PLATFORM';
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [org, setOrg] = useState<Organization>();
  const [view, setView] = useState<View>();
  const build = role === 'FACULTY' && target === 'Create paper';
  const [showMistakes, setShowMistakes] = useState(false);
  const [filters, setFilters] = useState(emptyFilters);
  const [selectedId, setSelectedId] = useState<string>();
  const [seriesKey, setSeriesKey] = useState<string>();
  const [seriesPage, setSeriesPage] = useState(0);
  const [editing, setEditing] = useState<Paper>();
  const [review, setReview] = useState<Submission>();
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
  async function reviewSeat(paperId: string, studentId: string) {
    setBusy(true);
    try {
      const result = await api<Submission>(
        'papers/' + encodeURIComponent(paperId) + '/submissions/' + encodeURIComponent(studentId),
      );
      setReview(result);
      window.scrollTo(0, 0);
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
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
        else {
          // A separate document is necessary because Permissions-Policy cannot
          // grant camera access during client-side changes to the workspace.
          window.location.assign('/exam/attempt/' + encodeURIComponent(paper.id));
        }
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
    if (id.startsWith('paper-')) setSelectedId(id.slice('paper-'.length));
    if (id.startsWith('series-')) {
      const paper = view?.papers.find((item) => item.id === id.slice('series-'.length));
      if (paper?.series) setSeriesKey(paper.batchId + '/' + paper.series);
    }
    window.scrollTo(0, 0);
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
                {(o.instituteType === 'JEE_NEET' ? 'JEE + NEET' : o.instituteType ?? 'Type not set')} ·{' '}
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
  const activeBatches = view.batches ?? batches;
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
  const planAllowsOnlineTests = view.onlineTestsAvailable !== false;
  const canSchedulePaper = planAllowsOnlineTests && view.available !== undefined && view.available > 0;
  if (review)
    return (
      <SubmissionReview
        result={review}
        own={role === 'STUDENT'}
        close={() => {
          setReview(undefined);
          window.scrollTo(0, 0);
        }}
      />
    );
  if (build || editing)
    return (
      <>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold">{editing ? 'Edit paper' : 'Create paper'}</h1>
          <button
            className={subtle}
            onClick={() => (editing ? setEditing(undefined) : open('All papers'))}
          >
            <ArrowLeft size={16} className="mr-2 inline" />
            All papers
          </button>
        </div>
        {editing && (
          <p className="mb-4 rounded-xl border bg-white p-4 text-sm">
            Editing closes 5 minutes before the paper starts. Current cutoff: {when(editing.editUntil!)}{' '}
            IST.
          </p>
        )}
        {credits}
        {error && <Notice>{error}</Notice>}
        {!view.enabled ? (
          <Notice warning>Paper access is disabled. Contact your administrator.</Notice>
        ) : !planAllowsOnlineTests ? (
          <Notice warning>Online tests are not included in the current academy plan. Existing papers and released results remain available. Contact your Academy Admin.</Notice>
        ) : build && !editing && !canSchedulePaper ? (
          <Notice warning>No unreserved Test/Exam credits are available. New paper scheduling is paused; existing papers and results remain available. Scheduling resumes automatically when credits are added.</Notice>
        ) : !activeBatches.length ? (
          <Notice warning>
            No batches are active for you today. Upcoming assignments become available on their academic
            year start date.
          </Notice>
        ) : (
          <PaperBuilder
            key={editing?.id ?? kinds.join()}
            editing={editing}
            kinds={kinds}
            batches={activeBatches}
            school={view.school}
            close={() => {
              if (editing) {
                setEditing(undefined);
                refresh();
              } else open('All papers');
            }}
            refresh={() => window.dispatchEvent(new Event('credits-changed'))}
          />
        )}
      </>
    );
  if (role === 'ADMIN' && target === 'Rankings')
    return <AssessmentRankings close={() => open('All papers')} />;
  const now = Date.now();
  const groupName = (id: string) => activeBatches.find((batch) => batch.id === id)?.name;
  const topicPractice = role === 'STUDENT' ? readTopicPractice(target) : undefined;
  if (role === 'STUDENT' && (showMistakes || topicPractice))
    return (
      <MistakeReview
        topicPractice={topicPractice}
        papers={view.papers.filter(
          (paper) =>
            (!topicPractice || topicPractice.paperIds.includes(paper.id)) &&
            Date.parse(paper.ends) <= now &&
            (!paper.series || paper.released) &&
            paper.seats[0]?.submitted,
        )}
        close={() => {
          if (topicPractice) {
            if (backToProgress) backToProgress();
            else open('All papers');
          } else setShowMistakes(false);
          window.scrollTo(0, 0);
        }}
      />
    );
  const selected = view.papers.find((paper) => paper.id === selectedId);
  const seriesOptions = [...series]
    .filter(([, papers]) => role === 'ADMIN' || papers.every((p) => p.released))
    .map(([value, papers]) => ({
      value,
      label:
        papers[0].series + (groupName(papers[0].batchId) ? ' ? ' + groupName(papers[0].batchId) : ''),
    }));
  function returnToCatalog() {
    setSelectedId(undefined);
    setSeriesKey(undefined);
    if (target === 'Series results') open('All papers');
    window.scrollTo(0, 0);
  }
  if (selected)
    return (
      <>
        {error && <Notice>{error}</Notice>}
        <PaperDetails
          key={selected.id}
          paper={selected}
          role={role}
          now={now}
          group={groupName(selected.batchId)}
          busy={busy}
          back={returnToCatalog}
          start={() => handle(selected)}
          edit={() => {
            setEditing(selected);
            window.scrollTo(0, 0);
          }}
          refresh={refresh}
          review={(studentId) => reviewSeat(selected.id, studentId)}
        />
      </>
    );
  const activeSeriesKey =
    seriesKey ?? (target === 'Series results' ? seriesOptions[0]?.value : undefined);
  if (!activeSeriesKey)
    return (
      <>
        {error && <Notice>{error}</Notice>}
        {selectedId && <Notice warning>This paper is unavailable.</Notice>}
        {credits}
        <Panel
          title="Papers"
          subtitle="Schedule in IST"
          action={
            <div className="flex flex-wrap gap-2">
              {role === 'ADMIN' && (
                <button type="button" className={subtle} onClick={() => open('Rankings')}>
                  <ClipboardList size={16} className="mr-2 inline" />
                  Rankings
                </button>
              )}
              {role === 'STUDENT' && view.enabled && (
                <button
                  type="button"
                  className={subtle}
                  onClick={() => {
                    setShowMistakes(true);
                    window.scrollTo(0, 0);
                  }}
                >
                  <ClipboardList size={16} className="mr-2 inline" />
                  Mistake review
                </button>
              )}
              {seriesOptions.length > 0 && (
                <button
                  type="button"
                  className={subtle}
                  onClick={() => {
                    setSelectedId(undefined);
                    setSeriesKey(seriesOptions[0].value);
                    setSeriesPage(0);
                    window.scrollTo(0, 0);
                  }}
                >
                  <ClipboardList size={16} className="mr-2 inline" />
                  {role === 'ADMIN' ? 'Exam series' : 'Series results'}
                </button>
              )}
              {role === 'FACULTY' && view.enabled && (
                <button type="button" disabled={!canSchedulePaper} title={!canSchedulePaper ? 'Paper scheduling is paused until credits are available.' : undefined} className={primary + (!canSchedulePaper ? ' cursor-not-allowed opacity-50' : '')} onClick={() => canSchedulePaper && open('Create paper')}>
                  <FilePlus2 size={17} />
                  {canSchedulePaper ? 'Create paper' : 'Scheduling paused'}
                </button>
              )}
            </div>
          }
        >
          {!view.enabled && (
            <Notice warning>Exam and Test access is disabled. Contact your administrator.</Notice>
          )}
          {role === 'FACULTY' && (
            <p className="mb-3 text-xs text-slate-600">
              {activeBatches.length} active {activeBatches.length === 1 ? 'batch' : 'batches'}. Future
              assignments appear here when their academic year starts.
            </p>
          )}
          {role === 'FACULTY' && view.enabled && !planAllowsOnlineTests && <Notice warning>Online tests are not included in the current academy plan. Existing papers and released results remain available. Contact your Academy Admin.</Notice>}
          {role === 'FACULTY' && view.enabled && planAllowsOnlineTests && !canSchedulePaper && <Notice warning>No unreserved Test/Exam credits are available. Existing papers and results remain available; new paper scheduling resumes automatically when credits are added.</Notice>}
          <PaperCatalog
            availableGroups={activeBatches}
            papers={view.papers}
            groupName={groupName}
            groupLabel={group}
            role={role}
            now={now}
            busy={busy}
            filters={filters}
            change={setFilters}
            details={(paper) => {
              setSelectedId(paper.id);
              window.scrollTo(0, 0);
            }}
            start={handle}
          />
        </Panel>
      </>
    );
  return (
    <>
      {error && <Notice>{error}</Notice>}
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <button type="button" className={subtle} onClick={returnToCatalog}>
          <ArrowLeft size={16} className="mr-2 inline" />
          All papers
        </button>
        <div className="w-full sm:w-80">
          <SelectField
            key={activeSeriesKey}
            name="exam-series-filter"
            label="Exam series"
            options={seriesOptions}
            defaultValue={activeSeriesKey}
            onValueChange={(key) => {
              setSeriesKey(key);
              setSeriesPage(0);
            }}
          />
        </div>
      </div>
      {!seriesOptions.some((option) => option.value === activeSeriesKey) && (
        <Notice warning>This exam series is unavailable.</Notice>
      )}
      {[...series]
        .filter(([key]) => key === activeSeriesKey)
        .map(([key, items]) => {
          const first = [...items].sort(
            (a, b) => Date.parse(b.ends) - Date.parse(a.ends) || a.id.localeCompare(b.id),
          )[0];
          const released = items.every((p) => p.released);
          if (!released && role !== 'ADMIN') return null;
          const students = new Map(
            items.flatMap((p) => p.seats.map((s) => [s.studentId, s.name] as const)),
          );
          const page = Math.min(seriesPage, Math.max(0, Math.ceil(students.size / 10) - 1));
          return (
            <div key={key} tabIndex={-1} id={'series-' + first.id}>
              <Panel
                title={first.series + ' · ' + items.length + ' papers'}
                subtitle={activeBatches.find((b) => b.id === first.batchId)?.name}
                action={
                  !first.released && (
                    <button disabled={busy} className={primary} onClick={() => handle(first)}>
                      <Send size={16} />
                      Release all papers
                    </button>
                  )
                }
              >
                {[...students].slice(page * 10, (page + 1) * 10).map(([id, name]) => {
                  const marks = items.filter((p) => p.seats.some((s) => s.studentId === id));
                  let total = 0,
                    maximum = 0;
                  const lines = marks.map((p) => {
                    const score = p.seats.find((s) => s.studentId === id)?.score;
                    total += score ?? 0;
                    maximum += p.maximum;
                    return (
                      <p key={p.id}>
                        {p.title} · {score ?? (released ? 'Absent' : 'Pending')} / {p.maximum}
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
                      {released && ['ADMIN', 'STUDENT', 'PARENT'].includes(role) && (
                        <button
                          type="button"
                          className={subtle + ' mt-2 inline-flex items-center gap-2'}
                          onClick={async (event) => {
                            const button = event.currentTarget;
                            button.disabled = true;
                            try {
                              const { downloadMarksheet } = await import('./marksheet');
                              await downloadMarksheet({
                                academy,
                                series: first.series,
                                student: name,
                                batch: activeBatches.find((batch) => batch.id === first.batchId)?.name,
                                marks: marks.map((p) => ({
                                  title: p.title,
                                  maximum: p.maximum,
                                  score: p.seats.find((s) => s.studentId === id)?.score ?? null,
                                })),
                                total,
                                maximum,
                              });
                            } catch {
                              toast.error('Unable to download the marksheet. Try again.');
                            } finally {
                              button.disabled = false;
                            }
                          }}
                        >
                          <Download size={16} /> Download marksheet
                        </button>
                      )}
                    </div>
                  );
                })}
                <ListPages page={page} count={students.size} size={10} change={setSeriesPage} />
              </Panel>
            </div>
          );
        })}
    </>
  );
}
