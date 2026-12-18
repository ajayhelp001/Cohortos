import { ArrowLeft, ClipboardCheck } from 'lucide-react';
import { Panel } from '../shared/panel';
import { subtle } from '../students/admission-fields';
import type { Question } from './paper-builder';

export type Submission = {
  title: string;
  name: string;
  submitted: string;
  score: number;
  questions: (Question & {
    response: string[];
    points: number;
    status: 'Correct' | 'Incorrect' | 'Unanswered';
  })[];
};

export function SubmissionReview({
  result,
  close,
  own = false,
}: {
  result: Submission;
  close: () => void;
  own?: boolean;
}) {
  const maximum = result.questions.reduce((total, question) => total + question.marks, 0);
  const counts = { Correct: 0, Incorrect: 0, Unanswered: 0 };
  for (const question of result.questions) counts[question.status]++;
  return (
    <div className="mx-auto max-w-5xl">
      <Panel title={result.title + (own ? ' / Answer sheet' : ' / Submission review')}>
        <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl bg-slate-50 p-4">
          <div>
            <h3 className="break-words text-lg font-semibold">{result.name}</h3>
            <p className="text-sm text-slate-600">
              Submitted{' '}
              {new Date(result.submitted).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
            </p>
            <p className="mt-2 flex items-center gap-2 font-semibold">
              <ClipboardCheck size={17} /> {result.score} / {maximum} marks
            </p>
          </div>
          <button type="button" className={subtle} onClick={close}>
            <ArrowLeft size={16} className="mr-2 inline" />
            Back to paper
          </button>
        </div>
        <dl className="mt-3 flex flex-wrap gap-2">
          {Object.entries(counts).map(([status, count]) => (
            <div key={status} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
              <dt className="text-slate-600">{status}</dt>
              <dd className="font-semibold tabular-nums">{count}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      {result.questions.map((question, index) => (
        <Panel
          key={index}
          title={'Question ' + (index + 1)}
          action={
            <span
              className={
                'rounded-full px-3 py-1 text-xs font-semibold ' +
                (question.status === 'Correct'
                  ? 'bg-emerald-50 text-emerald-800'
                  : question.status === 'Incorrect'
                    ? 'bg-rose-50 text-rose-800'
                    : 'bg-slate-100 text-slate-700')
              }
            >
              {question.status} · {question.points} / {question.marks}
            </span>
          }
        >
          {(question.subject || question.topic) && (
            <p className="w-fit break-words rounded-md bg-[color-mix(in_srgb,var(--brand2)_10%,white)] px-2 py-1 text-xs font-medium text-slate-700">
              {[question.subject, question.topic].filter(Boolean).join(' / ')}
            </p>
          )}
          <p className="whitespace-pre-wrap break-words font-medium">{question.prompt}</p>
          {question.options.length > 0 && (
            <p className="mt-2 break-words text-sm text-slate-600">
              Choices&nbsp; {question.options.join(' / ')}
            </p>
          )}
          <dl className="mt-4 grid gap-2 sm:grid-cols-2">
            <div className="min-w-0 rounded-xl bg-slate-50 p-3">
              <dt className="text-xs font-semibold text-slate-600">
                {own ? 'Your answer' : 'Student answer'}
              </dt>
              <dd className="mt-1 break-words">{question.response.join(' / ') || 'No answer'}</dd>
            </div>
            <div className="min-w-0 rounded-xl bg-emerald-50 p-3">
              <dt className="text-xs font-semibold text-emerald-800">Correct answer</dt>
              <dd className="mt-1 break-words">{question.key?.join(' / ')}</dd>
            </div>
          </dl>
        </Panel>
      ))}
    </div>
  );
}
