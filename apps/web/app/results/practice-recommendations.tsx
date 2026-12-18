import { ArrowLeft, BookOpenCheck, Lightbulb, RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../shared/request';
import { Notice } from '../shared/feedback';
import { Panel } from '../shared/panel';
import { subtle } from '../students/admission-fields';
import type { Paper } from './exams';
import { when } from './paper-catalog';
import type { Submission } from './submission-review';

const PAPER_LIMIT = 5;
const QUESTION_LIMIT = 8;
type PracticeItem = {
  id: string;
  title: string;
  number: number;
  submitted: string;
  question: Submission['questions'][number];
  occurrences: number;
  marksMissed: number;
};

function rankQuestions(rows: { id: string; result: Submission }[]) {
  const byQuestion = new Map<string, PracticeItem>();
  for (const { id, result } of rows) {
    result.questions.forEach((question, index) => {
      if (question.status === 'Correct') return;
      const prompt = question.prompt.trim().replace(/\s+/g, ' ').toLowerCase();
      const identity = JSON.stringify([
        prompt,
        question.type,
        question.subject?.toLowerCase(),
        question.topic?.toLowerCase(),
        [...question.options].sort(),
        [...(question.key ?? [])].sort(),
      ]);
      const marksMissed = question.marks - question.points;
      const existing = byQuestion.get(identity);
      if (existing) {
        existing.occurrences++;
        existing.marksMissed += marksMissed;
      } else {
        byQuestion.set(identity, {
          id: id + '/' + index,
          title: result.title,
          number: index + 1,
          submitted: result.submitted,
          question,
          occurrences: 1,
          marksMissed,
        });
      }
    });
  }
  return [...byQuestion.values()]
    .sort(
      (a, b) =>
        b.occurrences - a.occurrences ||
        b.marksMissed - a.marksMissed ||
        Date.parse(b.submitted) - Date.parse(a.submitted) ||
        a.number - b.number,
    )
    .slice(0, QUESTION_LIMIT);
}

export function PracticeRecommendations({ papers, close }: { papers: Paper[]; close: () => void }) {
  const snapshot = JSON.stringify(
    papers
      .map((paper) => ({
        id: paper.id,
        revision: paper.keyRevision,
        student: paper.seats[0]?.studentId,
        submitted: paper.seats[0]?.submitted,
      }))
      .filter((item) => item.student && item.submitted)
      .sort((a, b) => Date.parse(b.submitted!) - Date.parse(a.submitted!) || a.id.localeCompare(b.id))
      .slice(0, PAPER_LIMIT),
  );
  const recent = useMemo(() => JSON.parse(snapshot) as { id: string; student: string }[], [snapshot]);
  const [result, setResult] = useState<{ snapshot: string; items: PracticeItem[]; failed: number }>();
  const [attempt, setAttempt] = useState(0);
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (!recent.length) return;
    let active = true;
    Promise.allSettled(
      recent.map(async (paper) => ({
        id: paper.id,
        result: await api<Submission>(
          'papers/' + encodeURIComponent(paper.id) + '/submissions/' + encodeURIComponent(paper.student),
        ),
      })),
    ).then((responses) => {
      if (!active) return;
      const rows = responses.flatMap((response) =>
        response.status === 'fulfilled' ? [response.value] : [],
      );
      setResult({ snapshot, items: rankQuestions(rows), failed: responses.length - rows.length });
      setRevealed(new Set());
    });
    return () => {
      active = false;
    };
  }, [recent, snapshot, attempt]);

  const current = result?.snapshot === snapshot ? result : undefined;
  return (
    <div className="space-y-4">
      <button type="button" className={subtle} onClick={close}>
        <ArrowLeft size={16} className="mr-2 inline" />
        Mistake review
      </button>
      <Panel
        title="Practice recommendations"
        subtitle="Recent mistakes to try again, ordered by repeated mistakes and marks missed."
      >
        {recent.length === 0 ? (
          <p className="rounded-xl border border-dashed p-5 text-sm text-slate-600">
            Recommendations appear after a submitted Test closes or an Exam result is released.
          </p>
        ) : !current ? (
          <p role="status" className="p-3 text-sm text-slate-600">
            Checking your recent papers…
          </p>
        ) : (
          <>
            <p className="mb-3 flex items-center gap-2 text-sm text-slate-700">
              <Lightbulb size={17} className="shrink-0" />
              {current.failed
                ? 'Reviewed ' +
                  (recent.length - current.failed) +
                  ' of ' +
                  recent.length +
                  ' recent papers.'
                : 'Based on your latest ' +
                  recent.length +
                  (recent.length === 1 ? ' available paper.' : ' available papers.')}
            </p>
            {current.failed > 0 && (
              <>
                <Notice warning>
                  Some papers could not be loaded. Recommendations may be incomplete.
                </Notice>
                <button
                  type="button"
                  className={subtle + ' mb-3'}
                  onClick={() => {
                    setResult(undefined);
                    setAttempt((value) => value + 1);
                  }}
                >
                  <RefreshCw size={15} className="mr-2 inline" />
                  Retry
                </button>
              </>
            )}
            {!current.items.length && !current.failed && (
              <p className="flex items-center gap-2 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">
                <BookOpenCheck size={18} />
                No incorrect or unanswered questions in these papers.
              </p>
            )}
            <ol className="grid min-w-0 items-start gap-3 lg:grid-cols-2">
              {current.items.map((item) => (
                <li key={item.id} className="min-w-0 space-y-3 rounded-xl border bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <p className="break-words font-semibold text-slate-700">
                      {item.title} · Question {item.number}
                    </p>
                    <span
                      className={
                        'rounded-full px-2 py-1 font-semibold ' +
                        (item.question.status === 'Incorrect'
                          ? 'bg-rose-50 text-rose-800'
                          : 'bg-amber-50 text-amber-900')
                      }
                    >
                      {item.question.status}
                    </span>
                  </div>
                  {(item.question.subject || item.question.topic) && (
                    <p className="w-fit break-words rounded-md bg-[color-mix(in_srgb,var(--brand2)_10%,white)] px-2 py-1 text-xs font-medium text-slate-700">
                      {[item.question.subject, item.question.topic].filter(Boolean).join(' / ')}
                    </p>
                  )}
                  <p className="whitespace-pre-wrap break-words text-sm font-medium">
                    {item.question.prompt}
                  </p>
                  {item.question.options.length > 0 && (
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {item.question.options.map((option, index) => (
                        <li
                          key={index}
                          className="min-w-0 break-words rounded-lg border bg-white p-2 text-sm"
                        >
                          {option}
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="text-xs text-slate-600">
                    {item.occurrences > 1 ? 'Missed ' + item.occurrences + ' times · ' : ''}
                    {item.marksMissed} marks missed
                    {item.occurrences > 1 ? ' across recent attempts' : ''} · {when(item.submitted)} IST
                  </p>
                  {revealed.has(item.id) ? (
                    <dl className="grid gap-2 sm:grid-cols-2">
                      <div className="min-w-0 break-words rounded-lg bg-white p-3 text-sm">
                        <dt className="font-semibold">Your previous answer</dt>
                        <dd>{item.question.response.join(' / ') || 'No answer'}</dd>
                      </div>
                      <div className="min-w-0 break-words rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
                        <dt className="font-semibold">Correct answer</dt>
                        <dd>{item.question.key?.join(' / ')}</dd>
                      </div>
                    </dl>
                  ) : (
                    <button
                      type="button"
                      className={subtle}
                      onClick={() => setRevealed((previous) => new Set(previous).add(item.id))}
                    >
                      Check answer
                    </button>
                  )}
                </li>
              ))}
            </ol>
          </>
        )}
      </Panel>
    </div>
  );
}
