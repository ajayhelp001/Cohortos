import { useEffect, useState, type ReactNode } from 'react';
import { ArrowUpRight, ClipboardCheck, FileText, Search } from 'lucide-react';
import { Panel } from '../shared/panel';
import { Notice } from '../shared/feedback';
import { SelectField } from '../shared/select-field';
import { control } from '../shared/field';
import type { Batch } from '../shared/types';
import { api } from '../shared/request';
import { subtle } from '../students/admission-fields';
import type { Paper } from './exams';
import { ListPages, when } from './paper-catalog';
import { PaperDetails } from './paper-details';
import { SubmissionReview, type Submission } from './submission-review';
import { toast } from 'sonner';

export function AssessmentResults({
  role,
  batches,
  target,
  imports,
  openSeries,
}: {
  role: string;
  batches: Batch[];
  target?: string;
  imports?: ReactNode;
  openSeries: () => void;
}) {
  const staff = role === 'ADMIN' || role === 'FACULTY';
  const initialPaper = target?.startsWith('paper-') ? target.slice(6).split('@')[0] : undefined;
  const [type, setType] = useState<'Test' | 'Exam'>('Test');
  const [papers, setPapers] = useState<Paper[]>();
  const [selected, setSelected] = useState(initialPaper);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('');
  const [index, setIndex] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState<Submission>();
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const result = await api<{ papers: Paper[] }>('papers/results');
        if (active) {
          setPapers(result.papers);
          setError('');
        }
      } catch (error) {
        if (active) setError((error as Error).message);
      }
    }
    void load();
    const timer = setInterval(load, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [retry]);
  const activePaper = papers?.find((paper) => paper.id === selected);
  const batchName = (id: string) => batches.find((batch) => batch.id === id)?.name;
  const matches = (papers ?? []).filter(
    (paper) =>
      Boolean(paper.series) === (type === 'Exam') &&
      (!group || paper.batchId === group) &&
      [
        paper.title,
        paper.series,
        batchName(paper.batchId) ?? '',
        ...(!staff ? paper.seats.map((seat) => seat.name) : []),
      ].some((text) => text.toLowerCase().includes(query.trim().toLowerCase())),
  );
  const size = 10;
  const page = Math.min(index, Math.max(0, Math.ceil(matches.length / size) - 1));
  const groups = batches.filter((batch) => papers?.some((paper) => paper.batchId === batch.id));
  const back = () => {
    setSelected(undefined);
    window.scrollTo(0, 0);
  };

  if (review && activePaper)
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
  if (activePaper)
    return (
      <PaperDetails
        key={activePaper.id}
        paper={activePaper}
        role={role}
        now={Date.now()}
        group={batchName(activePaper.batchId)}
        busy={busy}
        back={back}
        backLabel="All results"
        start={() => {}}
        edit={() => {}}
        refresh={() => setRetry((value) => value + 1)}
        review={async (id) => {
          setBusy(true);
          try {
            const submission = await api<Submission>(
              'papers/' + encodeURIComponent(activePaper.id) + '/submissions/' + encodeURIComponent(id),
            );
            setReview(submission);
            window.scrollTo(0, 0);
          } catch (error) {
            toast.error((error as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      />
    );

  return (
    <>
      <div
        aria-label="Result categories"
        className="mb-4 flex w-fit gap-1 rounded-xl border bg-slate-100 p-1"
      >
        {(['Test', 'Exam'] as const).map((value) => (
          <button
            type="button"
            key={value}
            aria-pressed={type === value}
            onClick={() => {
              setType(value);
              setIndex(0);
              setSelected(undefined);
            }}
            className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 aria-pressed:bg-white aria-pressed:text-slate-950 aria-pressed:shadow-sm"
          >
            {value === 'Test' ? <ClipboardCheck size={16} /> : <FileText size={16} />} {value}
          </button>
        ))}
      </div>
      <Panel
        title={type + ' results'}
        subtitle={
          staff
            ? 'Review submitted and absent students for closed papers.'
            : 'Tests appear after closing. Exams appear after the series is released.'
        }
        action={
          type === 'Exam' && (
            <button type="button" className={subtle} onClick={openSeries}>
              Exam series & marksheets <ArrowUpRight size={15} className="ml-1 inline" />
            </button>
          )
        }
      >
        <div className="mb-4 grid items-end gap-3 rounded-xl border bg-slate-50 p-3 sm:grid-cols-2">
          <label className="grid min-w-0 gap-1.5 text-sm font-medium">
            Search papers
            <span className="relative">
              <Search size={16} className="pointer-events-none absolute left-3 top-3.5 text-slate-500" />
              <input
                type="search"
                className={control + ' pl-9'}
                placeholder="Paper or series name"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setIndex(0);
                }}
              />
            </span>
          </label>
          {staff && (
            <SelectField
              name="results-group"
              label="Batch / class"
              defaultValue={group}
              options={[
                { value: '', label: 'All groups' },
                ...groups.map((batch) => ({
                  value: batch.id,
                  label: batch.name + ' · ' + batch.program,
                })),
              ]}
              onValueChange={(value) => {
                setGroup(value);
                setIndex(0);
              }}
            />
          )}
        </div>
        {error ? (
          <div>
            <Notice>{error}</Notice>
            <button type="button" className={subtle} onClick={() => setRetry((value) => value + 1)}>
              Retry
            </button>
          </div>
        ) : !papers ? (
          <p role="status" className="text-sm text-slate-600">
            Loading results…
          </p>
        ) : matches.length === 0 ? (
          <p className="rounded-xl border border-dashed p-5 text-sm text-slate-600">
            No {type.toLowerCase()} results match this view.
          </p>
        ) : (
          <ul className="grid gap-2">
            {matches.slice(page * size, (page + 1) * size).map((paper) => {
              const submitted = paper.seats.filter((seat) => seat.submitted).length;
              const absent = paper.seats.filter((seat) => !seat.submitted && !seat.deadline).length;
              return (
                <li
                  key={paper.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3"
                >
                  <div className="min-w-0">
                    <h3 className="break-words font-semibold">{paper.title}</h3>
                    <p className="mt-1 text-xs text-slate-600">
                      {[paper.series, batchName(paper.batchId), when(paper.ends) + ' IST']
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {staff ? (
                      <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
                        <span className="rounded-full bg-emerald-50 px-2 py-1 text-emerald-800">
                          {submitted} submitted
                        </span>
                        <span className="rounded-full bg-rose-50 px-2 py-1 text-rose-800">
                          {absent} absent
                        </span>
                        {paper.seats.length > submitted + absent && (
                          <span className="rounded-full bg-amber-50 px-2 py-1 text-amber-800">
                            {paper.seats.length - submitted - absent} finalizing
                          </span>
                        )}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs font-medium text-slate-700">
                        {paper.seats
                          .map(
                            (seat) =>
                              seat.name +
                              ' · ' +
                              (seat.score !== null
                                ? seat.score + '/' + paper.maximum
                                : seat.deadline
                                  ? 'Finalizing'
                                  : 'Absent'),
                          )
                          .join(' · ')}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    className={subtle}
                    onClick={() => {
                      setSelected(paper.id);
                      window.scrollTo(0, 0);
                    }}
                  >
                    View result
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <ListPages page={page} count={matches.length} size={size} change={setIndex} />
      </Panel>
      {type === 'Exam' && imports}
    </>
  );
}
