import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookOpenCheck, CheckCircle2, Lightbulb, Search } from 'lucide-react';
import { Panel } from '../shared/panel';
import { SelectField } from '../shared/select-field';
import { Notice } from '../shared/feedback';
import { control } from '../shared/field';
import { api } from '../shared/request';
import { subtle } from '../students/admission-fields';
import { ListPages, when } from './paper-catalog';
import { PracticeRecommendations } from './practice-recommendations';
import type { TopicPracticeTarget } from './topic-practice';
import type { Paper } from './exams';
import type { Submission } from './submission-review';

const PAGE_SIZE = 8;
const outcomes = [
  { value: 'all', label: 'All mistakes' },
  { value: 'Incorrect', label: 'Incorrect' },
  { value: 'Unanswered', label: 'Unanswered' },
];

export function MistakeReview({
  papers,
  close,
  topicPractice,
}: {
  papers: Paper[];
  close: () => void;
  topicPractice?: TopicPracticeTarget;
}) {
  const [practice, setPractice] = useState(false);
  const [selected, setSelected] = useState(topicPractice && papers.length > 1 ? 'all' : papers[0]?.id);
  const all = selected === 'all';
  const paper = papers.find((item) => item.id === selected) ?? papers[0];
  const snapshot = JSON.stringify(
    (all ? papers : paper ? [paper] : []).map((item) => ({
      id: item.id,
      revision: item.keyRevision,
      studentId: item.seats[0]?.studentId,
    })),
  );
  const selection = useMemo(
    () => JSON.parse(snapshot) as { id: string; studentId?: string }[],
    [snapshot],
  );
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    snapshot: string;
    submissions: { paperId: string; submission: Submission }[];
    failed: number;
  }>();
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [outcome, setOutcome] = useState('all');
  const [index, setIndex] = useState(0);
  const [retry, setRetry] = useState(0);
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (!selection.length || practice) return;
    let active = true;
    setLoading(true);
    setError('');
    async function load() {
      const submissions: { paperId: string; submission: Submission }[] = [];
      let failed = 0;
      for (let offset = 0; offset < selection.length && active; offset += 5) {
        const batch = await Promise.allSettled(
          selection.slice(offset, offset + 5).map(async (item) => ({
            paperId: item.id,
            submission: await api<Submission>(
              'papers/' +
                encodeURIComponent(item.id) +
                '/submissions/' +
                encodeURIComponent(item.studentId ?? ''),
            ),
          })),
        );
        for (const row of batch) {
          if (row.status === 'fulfilled') submissions.push(row.value);
          else failed++;
        }
      }
      if (!active) return;
      if (!submissions.length && failed) setError('Your answer sheets could not be loaded.');
      setResult({ snapshot, submissions, failed });
      setLoading(false);
    }
    void load();
    return () => {
      active = false;
    };
  }, [selection, snapshot, retry, practice]);

  const mistakes =
    result?.snapshot === snapshot
      ? result.submissions.flatMap(({ paperId, submission }) =>
          submission.questions.flatMap((question, index) =>
            question.status === 'Correct' ||
            (topicPractice &&
              ((question.subject ?? '').toLowerCase() !== topicPractice.subject.toLowerCase() ||
                (question.topic ?? '').toLowerCase() !== topicPractice.topic.toLowerCase()))
              ? []
              : [
                  {
                    question,
                    number: index + 1,
                    key: paperId + '/' + index,
                    title: submission.title,
                  },
                ],
          ),
        )
      : [];
  const incorrect = mistakes.filter(({ question }) => question.status === 'Incorrect').length;
  const filtered = mistakes.filter(
    ({ question }) =>
      (outcome === 'all' || outcome === question.status) &&
      [question.prompt, question.subject, question.topic]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const page = Math.min(index, Math.max(0, Math.ceil(filtered.length / PAGE_SIZE) - 1));
  const options = [
    { value: 'all', label: 'All papers' },
    ...papers.map((item) => ({ value: item.id, label: item.title + ' ? ' + when(item.starts) })),
  ];

  if (practice)
    return (
      <PracticeRecommendations
        papers={papers}
        close={() => {
          setPractice(false);
          window.scrollTo(0, 0);
        }}
      />
    );
  return (
    <div className="space-y-4">
      <button type="button" className={subtle} onClick={close}>
        <ArrowLeft size={16} className="mr-2 inline" />
        {topicPractice ? 'Back to progress' : 'All papers'}
      </button>
      <Panel
        title={topicPractice ? 'Topic practice' : 'Mistake review'}
        action={
          !topicPractice && (
            <button
              type="button"
              className={subtle}
              onClick={() => {
                setPractice(true);
                window.scrollTo(0, 0);
              }}
            >
              <Lightbulb size={16} className="mr-2 inline" />
              Practice recommendations
            </button>
          )
        }
        subtitle={
          topicPractice
            ? 'Try each question again and then reveal the correct answer.'
            : 'Revisit incorrect or unanswered questions from your submitted papers.'
        }
      >
        {topicPractice && (
          <p className="mb-3 w-fit break-words rounded-lg bg-[color-mix(in_srgb,var(--brand2)_12%,white)] px-3 py-2 text-sm font-semibold text-slate-800">
            {[topicPractice.subject, topicPractice.topic].filter(Boolean).join(' / ')}
          </p>
        )}
        {!paper ? (
          <div className="grid justify-items-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center text-sm text-slate-600">
            <BookOpenCheck size={24} />
            {topicPractice
              ? 'No eligible submitted papers are available for this topic.'
              : 'Submit a Test and wait for its window to close, or wait for your Exam series results to be released.'}
          </div>
        ) : (
          <div className="grid items-end gap-3 rounded-xl border bg-slate-50 p-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
            <SelectField
              key={all ? 'all' : paper.id}
              name="review-paper"
              label="Paper"
              options={options}
              defaultValue={all ? 'all' : paper.id}
              onValueChange={(id) => {
                if (id === (all ? 'all' : paper.id)) return;
                setSelected(id);
                setIndex(0);
                setRevealed(new Set());
                setError('');
              }}
            />
            <SelectField
              name="review-outcome"
              label="Answer status"
              options={outcomes}
              defaultValue="all"
              onValueChange={(status) => {
                setOutcome(status);
                setIndex(0);
              }}
            />
            <label className="grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
              Search questions
              <span className="relative">
                <Search
                  size={16}
                  className="pointer-events-none absolute left-3 top-3.5 text-slate-500"
                />
                <input
                  type="search"
                  value={query}
                  className={control + ' pl-9'}
                  placeholder="Question text, subject or topic"
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setIndex(0);
                  }}
                />
              </span>
            </label>
          </div>
        )}
      </Panel>
      {paper &&
        (error ? (
          <Panel title="Unable to load your answers">
            <Notice>{error}</Notice>
            <button type="button" className={subtle} onClick={() => setRetry((value) => value + 1)}>
              Retry
            </button>
          </Panel>
        ) : loading || result?.snapshot !== snapshot ? (
          <p role="status" className="px-2 text-sm text-slate-600">
            Loading review…
          </p>
        ) : (
          <Panel
            title={all ? 'All reviewed papers' : paper.title}
            subtitle={incorrect + ' incorrect · ' + (mistakes.length - incorrect) + ' unanswered'}
          >
            {result.failed > 0 && (
              <div>
                <Notice warning>Some answer sheets could not be loaded.</Notice>
                <button type="button" className={subtle} onClick={() => setRetry((n) => n + 1)}>
                  Retry
                </button>
              </div>
            )}
            {mistakes.length === 0 ? (
              <p className="flex items-center gap-2 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">
                <CheckCircle2 size={18} className="shrink-0" />
                {result.failed
                  ? 'No mistakes found in the sheets that loaded.'
                  : topicPractice
                    ? 'No incorrect or unanswered questions remain for this topic in these papers.'
                    : 'All answers were correct.'}
              </p>
            ) : filtered.length === 0 ? (
              <p className="p-4 text-sm text-slate-600">No questions match these filters.</p>
            ) : (
              <ol className="grid min-w-0 items-start gap-3 xl:grid-cols-2">
                {filtered
                  .slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
                  .map(({ question, number, key, title }) => (
                    <li key={key} className="min-w-0 space-y-3 rounded-xl border bg-slate-50 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                        <span>
                          {all && title + ' ? '}Question {number}
                        </span>
                        <span
                          className={
                            'rounded-full px-2 py-1 ' +
                            (question.status === 'Incorrect'
                              ? 'bg-rose-50 text-rose-800'
                              : 'bg-amber-50 text-amber-900')
                          }
                        >
                          {question.status} · {question.points}/{question.marks} marks
                        </span>
                      </div>
                      {(question.subject || question.topic) && (
                        <p className="w-fit break-words rounded-md bg-[color-mix(in_srgb,var(--brand2)_10%,white)] px-2 py-1 text-xs font-medium text-slate-700">
                          {[question.subject, question.topic].filter(Boolean).join(' / ')}
                        </p>
                      )}
                      <p className="whitespace-pre-wrap break-words text-sm font-medium">
                        {question.prompt}
                      </p>
                      {question.options.length > 0 && (
                        <ul className="grid gap-2 sm:grid-cols-2">
                          {question.options.map((option, i) => (
                            <li
                              key={i}
                              className="break-words rounded-lg border bg-white px-3 py-2 text-sm"
                            >
                              {option}
                            </li>
                          ))}
                        </ul>
                      )}
                      {(!topicPractice || revealed.has(key)) && (
                        <div className="break-words rounded-lg bg-white p-3 text-sm">
                          <b className="block text-xs text-slate-600">
                            {topicPractice ? 'Your previous answer' : 'Your answer'}
                          </b>
                          {question.response.join(' / ') || 'No answer'}
                        </div>
                      )}
                      {revealed.has(key) ? (
                        <div className="break-words rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
                          <b className="block text-xs">Correct answer</b>
                          {question.key?.join(' / ')}
                        </div>
                      ) : (
                        <button
                          className={subtle}
                          type="button"
                          onClick={() => setRevealed((current) => new Set(current).add(key))}
                        >
                          Show correct answer
                        </button>
                      )}
                    </li>
                  ))}
              </ol>
            )}
            <ListPages
              page={page}
              count={filtered.length}
              size={PAGE_SIZE}
              change={(value) => {
                setIndex(value);
                window.scrollTo(0, 0);
              }}
            />
          </Panel>
        ))}
    </div>
  );
}
