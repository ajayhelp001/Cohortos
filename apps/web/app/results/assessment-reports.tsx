import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Search,
  Target,
  Trophy,
  UserRound,
} from 'lucide-react';
import { api } from '../shared/request';
import { Notice } from '../shared/feedback';
import { control } from '../shared/field';
import { Panel, Table } from '../shared/panel';
import { SelectField } from '../shared/select-field';
import { subtle } from '../students/admission-fields';
import type { TopicPracticeTarget } from './topic-practice';
import { ProgressTrend } from './progress-trend';
import { ListPages, when } from './paper-catalog';

type TopicResult = {
  subject: string;
  topic: string;
  score: number;
  maximum: number;
  correct: number;
  incorrect: number;
  unanswered: number;
};
type Point = {
  id: string;
  title: string;
  series: string;
  date: string;
  score: number;
  maximum: number;
  topics?: TopicResult[];
};
type Summary = {
  id: string;
  name: string;
  enrollment: string;
  batch: { id: string; name: string; program: string };
  attempted: number;
  score: number;
  maximum: number;
};
type Subject = Point & { absent: boolean };
type ExamSeries = Point & { subjects: Subject[] };
type Progress = Summary & { tests: Point[]; exams: ExamSeries[] };
type Rank = Summary & { rank: number | null };
const percent = (score: number, maximum: number) => (maximum ? (100 * score) / maximum : 0);
const pct = (score: number, maximum: number) =>
  maximum ? percent(score, maximum).toFixed(1) + '%' : '—';

function useReport<T>(name: string, revision?: unknown) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setError('');
    api<T>('papers/' + name)
      .then((rows) => {
        if (active) setData(rows);
      })
      .catch((error) => {
        if (active) setError((error as Error).message);
      });
    return () => {
      active = false;
    };
  }, [name, retry, revision]);
  return { data, error, retry: () => setRetry((value) => value + 1) };
}

function ReportError({ error, retry }: { error: string; retry: () => void }) {
  return (
    <>
      <Notice>{error}</Notice>
      <button type="button" className={subtle} onClick={retry}>
        Retry
      </button>
    </>
  );
}

export function AssessmentProgress({
  revision,
  practice,
}: {
  revision?: unknown;
  practice?: (target: TopicPracticeTarget) => void;
}) {
  const { data, error, retry } = useReport<Progress[]>('progress', revision);
  const [selected, setSelected] = useState('');
  const [selectedPaper, setSelectedPaper] = useState('');
  const [type, setType] = useState<'Test' | 'Exam'>('Test');
  const child = data?.find((row) => row.id === selected) ?? data?.[0];
  const history = type === 'Test' ? (child?.tests ?? []) : (child?.exams ?? []);
  const current = history.find((point) => point.id === selectedPaper) ?? history.at(-1);
  const position = history.findIndex((point) => point.id === current?.id);
  const previous = position > 0 ? history[position - 1] : undefined;
  const delta =
    previous && current
      ? percent(current.score, current.maximum) - percent(previous.score, previous.maximum)
      : undefined;
  const end = Math.min(history.length, Math.max(12, position + 1));
  const points = history.slice(Math.max(0, end - 12), end);
  const subjects =
    type === 'Exam' ? (child?.exams.find((exam) => exam.id === current?.id)?.subjects ?? []) : [];
  const topicRows = new Map<string, TopicResult>();
  const taggedPapers = type === 'Exam' ? subjects : current ? [current] : [];
  for (const paper of taggedPapers) {
    for (const topic of paper.topics ?? []) {
      const key = JSON.stringify([topic.subject.toLowerCase(), topic.topic.toLowerCase()]);
      const existing = topicRows.get(key);
      if (!existing) topicRows.set(key, { ...topic });
      else {
        existing.score += topic.score;
        existing.maximum += topic.maximum;
        existing.correct += topic.correct;
        existing.incorrect += topic.incorrect;
        existing.unanswered += topic.unanswered;
      }
    }
  }
  const topics = [...topicRows.values()].sort(
    (a, b) => percent(a.score, a.maximum) - percent(b.score, b.maximum),
  );
  const revisionSource: Point[] = type === 'Exam' ? subjects : history.slice(-12);
  const priorities = revisionSource
    .filter((point) => point.score < point.maximum)
    .sort((a, b) => percent(a.score, a.maximum) - percent(b.score, b.maximum))
    .slice(0, 3);
  const choices = (data ?? []).map((row) => ({
    value: row.id,
    label: row.name + ' · ' + row.enrollment,
  }));
  return (
    <Panel
      title="Assessment progress"
      subtitle="Closed Tests and released Exam series"
      action={
        choices.length > 1 && choices.length <= 4 ? (
          <div
            aria-label="Choose child"
            className="flex flex-wrap gap-1.5 rounded-xl border bg-slate-50 p-1.5"
          >
            {data?.map((row) => (
              <button
                type="button"
                key={row.id}
                aria-pressed={row.id === child?.id}
                title={row.enrollment}
                onClick={() => {
                  setSelected(row.id);
                  setSelectedPaper('');
                }}
                className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 aria-pressed:bg-[var(--brand)] aria-pressed:text-[var(--ink)]"
              >
                <UserRound size={15} />
                {row.name}
                {data.filter((item) => item.name === row.name).length > 1 ? ' ? ' + row.enrollment : ''}
              </button>
            ))}
          </div>
        ) : (
          choices.length > 4 && (
            <div className="w-full sm:w-64">
              <SelectField
                name="progress-child"
                label="Student"
                defaultValue={child?.id}
                options={choices}
                onValueChange={(id) => {
                  setSelected(id);
                  setSelectedPaper('');
                }}
              />
            </div>
          )
        )
      }
    >
      <div
        aria-label="Assessment category"
        className="mb-4 flex w-fit max-w-full gap-1 rounded-xl border bg-slate-100 p-1"
      >
        {(['Test', 'Exam'] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={type === value}
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 aria-pressed:bg-white aria-pressed:text-slate-950 aria-pressed:shadow-sm"
            onClick={() => {
              setType(value);
              setSelectedPaper('');
            }}
          >
            {value === 'Test' ? <ClipboardCheck size={16} /> : <FileText size={16} />} {value}
          </button>
        ))}
      </div>
      {error ? (
        <ReportError error={error} retry={retry} />
      ) : !data ? (
        <p role="status">Loading progress?</p>
      ) : !current ? (
        <p className="rounded-xl border border-dashed p-4 text-sm text-slate-600">
          {type === 'Test'
            ? 'Closed Tests with submitted results will appear here.'
            : 'Released Exam series will appear here.'}
        </p>
      ) : (
        <>
          <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <section className="min-w-0 space-y-3 rounded-xl border p-3 sm:p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-semibold">
                    <BarChart3 size={17} /> {type === 'Test' ? 'Test score trend' : 'Exam series trend'}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">
                    {points.length === history.length
                      ? 'Showing all ' + history.length
                      : 'Showing ' +
                        (end - points.length + 1) +
                        '?' +
                        end +
                        ' of ' +
                        history.length}{' '}
                    {type === 'Test' ? (history.length === 1 ? 'test' : 'tests') : 'series'}
                  </p>
                </div>
                <span className="rounded-full bg-[color-mix(in_srgb,var(--brand)_9%,white)] px-2.5 py-1 text-xs font-semibold text-slate-800">
                  Score %
                </span>
              </div>
              <ProgressTrend
                points={points}
                previousPoint={history[end - points.length - 1]}
                selectedId={current.id}
                select={setSelectedPaper}
              />
              <div
                aria-live="polite"
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-3 text-sm"
              >
                <div className="min-w-0">
                  <b className="break-words">{current.title}</b>
                  <p className="mt-0.5 text-xs text-slate-600">{when(current.date)} IST</p>
                  {delta !== undefined && (
                    <p className="mt-1 text-xs font-medium text-slate-700">
                      {Math.abs(delta) < 0.05
                        ? 'No change from previous score'
                        : (delta > 0 ? '+' : '') + delta.toFixed(1) + ' percentage points vs previous'}
                    </p>
                  )}
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  <strong className="text-base text-slate-900">
                    {pct(current.score, current.maximum)}
                  </strong>
                  <p className="text-xs text-slate-600">
                    {current.score} / {current.maximum} marks
                  </p>
                </div>
              </div>
            </section>
            <aside className="relative min-w-0">
              <div className="flex max-h-80 min-w-0 flex-col overflow-hidden rounded-xl border bg-white lg:absolute lg:inset-0 lg:max-h-none">
                <header className="flex items-center justify-between gap-3 border-b bg-slate-50/60 px-4 py-3.5">
                  <div className="min-w-0">
                    <h3 className="flex items-center gap-2 text-sm font-semibold">
                      {type === 'Test' ? <ClipboardCheck size={16} /> : <FileText size={16} />} {type}{' '}
                      marks
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">
                      Select a result to view its score on the chart
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[color-mix(in_srgb,var(--brand2)_13%,white)] px-2.5 py-1 text-xs font-semibold tabular-nums text-slate-800">
                    {history.length}
                  </span>
                </header>
                <ul
                  className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto overscroll-contain"
                  aria-label={type + ' marks history'}
                >
                  {[...history].reverse().map((point) => (
                    <li key={point.id}>
                      <button
                        type="button"
                        aria-pressed={point.id === current.id}
                        onClick={() => setSelectedPaper(point.id)}
                        className="group flex w-full items-center gap-2 border-l-[3px] border-transparent px-3 py-3 text-left text-sm transition hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--brand)] aria-pressed:border-[var(--brand)] aria-pressed:bg-[color-mix(in_srgb,var(--brand)_7%,white)] sm:px-4"
                      >
                        <span className="min-w-0 flex-1">
                          <b className="block break-words font-semibold text-slate-900">{point.title}</b>
                          <span className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                            <CalendarDays size={13} className="shrink-0" aria-hidden="true" />
                            {new Date(point.date).toLocaleDateString('en-IN', {
                              dateStyle: 'medium',
                              timeZone: 'Asia/Kolkata',
                            })}
                          </span>
                        </span>
                        <span className="min-w-[4.25rem] shrink-0 border-l border-slate-200 pl-2 text-right tabular-nums sm:pl-3">
                          <b className="block text-slate-900">{pct(point.score, point.maximum)}</b>
                          <span className="mt-0.5 block text-xs text-slate-600">
                            {point.score} / {point.maximum}
                          </span>
                        </span>
                        <ChevronRight
                          size={15}
                          aria-hidden="true"
                          className="hidden shrink-0 text-slate-400 group-aria-pressed:text-[var(--brand)] sm:block"
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </aside>
          </div>
          <div className={'mt-4 grid gap-4 ' + (type === 'Exam' ? 'lg:grid-cols-2' : '')}>
            {type === 'Exam' && (
              <section className="min-w-0 rounded-xl border p-4">
                <h3 className="break-words text-sm font-semibold">{current.title} ? Paper-wise marks</h3>
                <ul className="mt-2 divide-y">
                  {subjects.map((subject) => (
                    <li
                      key={subject.id}
                      className="flex items-center justify-between gap-3 py-2 text-sm"
                    >
                      <span className="min-w-0 break-words">{subject.title}</span>
                      {subject.absent ? (
                        <span className="shrink-0 rounded-full bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-800">
                          Absent ? 0/{subject.maximum}
                        </span>
                      ) : (
                        <b className="shrink-0 tabular-nums">
                          {subject.score}/{subject.maximum} ? {pct(subject.score, subject.maximum)}
                        </b>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section className="min-w-0 rounded-xl border border-slate-200 bg-[color-mix(in_srgb,var(--brand2)_7%,white)] p-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Target size={17} />
                Revision priorities
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                {type === 'Test'
                  ? 'Lower scores from your latest tests.'
                  : 'Lower-scoring papers in this exam series.'}
              </p>
              {!priorities.length ? (
                <p className="mt-3 text-sm text-emerald-800">
                  Full marks in the assessments shown here.
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-200">
                  {priorities.map((point) => (
                    <li key={point.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      {type === 'Test' ? (
                        <button
                          type="button"
                          className="min-w-0 break-words text-left underline decoration-[var(--brand2)] underline-offset-2"
                          onClick={() => setSelectedPaper(point.id)}
                        >
                          {point.title}
                        </button>
                      ) : (
                        <span className="min-w-0 break-words">{point.title}</span>
                      )}
                      <b className="shrink-0 tabular-nums text-slate-900">
                        {pct(point.score, point.maximum)}
                      </b>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
          <section className="mt-4 min-w-0 rounded-xl border bg-white p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Target size={17} />
              Subject and topic breakdown
            </h3>
            <p className="mt-1 break-words text-xs text-slate-600">
              {current.title} ? Tagged questions in submitted papers
            </p>
            {topics.length ? (
              <div className="mt-3 max-h-80 space-y-2 overflow-y-auto overscroll-contain pr-1">
                {topics.map((topic) => (
                  <div
                    key={JSON.stringify([topic.subject, topic.topic])}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-slate-50 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="break-words text-sm font-semibold">
                        {[topic.subject, topic.topic].filter(Boolean).join(' / ')}
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        {topic.correct} correct ? {topic.incorrect} incorrect ? {topic.unanswered}{' '}
                        unanswered
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                      {(topic.incorrect > 0 || topic.unanswered > 0) && (
                        <span className="rounded-full bg-[color-mix(in_srgb,var(--brand2)_13%,white)] px-2 py-1 text-slate-800">
                          Needs revision
                        </span>
                      )}
                      <span className="tabular-nums">
                        {topic.score} / {topic.maximum} ({pct(topic.score, topic.maximum)})
                      </span>
                      {practice && (topic.incorrect > 0 || topic.unanswered > 0) && (
                        <button
                          type="button"
                          className={subtle}
                          onClick={() =>
                            practice({
                              subject: topic.subject,
                              topic: topic.topic,
                              paperIds: taggedPapers.map((paper) => paper.id),
                            })
                          }
                        >
                          Practice topic
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
                Topic insights appear when this result has tagged questions in submitted papers.
              </p>
            )}
          </section>
        </>
      )}
    </Panel>
  );
}

export function AssessmentRankings({ close }: { close: () => void }) {
  const { data, error, retry } = useReport<Rank[]>('rankings');
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('');
  const [index, setIndex] = useState(0);
  const groups = [...new Map((data ?? []).map((row) => [row.batch.id, row.batch])).values()];
  const rows = (data ?? []).filter(
    (row) =>
      (!group || row.batch.id === group) &&
      (row.name + ' ' + row.enrollment).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const size = 15,
    page = Math.min(index, Math.max(0, Math.ceil(rows.length / size) - 1));
  return (
    <div className="space-y-4">
      <button type="button" className={subtle} onClick={close}>
        <ArrowLeft size={16} className="mr-2 inline" />
        All papers
      </button>
      <Panel
        title="Institute rankings"
        subtitle="Overall score across closed Tests and released Exam papers"
        action={<Trophy size={20} className="text-amber-700" />}
      >
        <p className="mb-4 text-sm text-slate-600">
          Rank uses total marks earned divided by total maximum marks for each student’s submitted
          papers. Papers and attempt counts can differ. Equal percentages share a rank. Filtering
          preserves institute rank.
        </p>
        {error ? (
          <ReportError error={error} retry={retry} />
        ) : !data ? (
          <p role="status">Loading rankings…</p>
        ) : (
          <>
            <div className="mb-4 grid gap-3 rounded-xl border bg-slate-50 p-3 sm:grid-cols-2">
              <label className="grid gap-1.5 text-sm font-medium">
                Search student
                <span className="relative">
                  <Search size={16} className="absolute left-3 top-3.5 text-slate-500" />
                  <input
                    type="search"
                    className={control + ' pl-9'}
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setIndex(0);
                    }}
                    placeholder="Name or enrollment"
                  />
                </span>
              </label>
              <SelectField
                name="ranking-group"
                label="Batch / class"
                options={[
                  { value: '', label: 'All groups' },
                  ...groups.map((g) => ({ value: g.id, label: g.name + ' · ' + g.program })),
                ]}
                defaultValue={group}
                onValueChange={(value) => {
                  setGroup(value);
                  setIndex(0);
                }}
              />
            </div>
            <Table
              headers={['Rank', 'Student', 'Batch / class', 'Papers', 'Total marks', 'Overall score']}
              rows={rows.slice(page * size, (page + 1) * size).map((row) => [
                row.rank ? '#' + row.rank : 'Unranked',
                <div key={row.id}>
                  <b>{row.name}</b>
                  <p className="text-xs text-slate-600">{row.enrollment}</p>
                </div>,
                row.batch.name,
                row.attempted,
                row.maximum ? row.score + ' / ' + row.maximum : '—',
                pct(row.score, row.maximum),
              ])}
            />
            <ListPages page={page} count={rows.length} size={size} change={setIndex} />
          </>
        )}
      </Panel>
    </div>
  );
}
