import { useRef, useState } from 'react';
import { KeyCorrection } from './key-correction';
import { subtle } from '../students/admission-fields';
import { ChevronDown, Pencil } from 'lucide-react';
import { SelectField } from '../shared/select-field';
import { ListPages } from './paper-catalog';
import type { Question } from './paper-builder';

const PAGE_SIZE = 10;

export function PaperAnswerKey({
  questions,
  paperId,
  revision,
  canCorrect,
  saved,
}: {
  questions: Question[];
  paperId: string;
  revision: number;
  canCorrect: boolean;
  saved: () => void;
}) {
  const [correction, setCorrection] = useState<{
    index: number;
    revision: number;
    question: Question;
  }>();
  const [index, setIndex] = useState(0);
  const heading = useRef<HTMLElement>(null);
  const pageCount = Math.ceil(questions.length / PAGE_SIZE);
  const page = Math.min(index, Math.max(0, pageCount - 1));
  const start = page * PAGE_SIZE;
  const end = Math.min(start + PAGE_SIZE, questions.length);
  const ranges = Array.from({ length: pageCount }, (_, i) => ({
    value: String(i),
    label: i * PAGE_SIZE + 1 + '–' + Math.min((i + 1) * PAGE_SIZE, questions.length),
  }));

  return (
    <details className="group rounded-2xl border bg-white shadow-sm">
      <summary
        ref={heading}
        className="flex scroll-mt-28 cursor-pointer list-none items-center justify-between gap-2 px-4 py-4 font-semibold sm:px-5"
      >
        <span>
          Paper and answer key{' '}
          <span className="ml-1 text-xs font-medium text-slate-500">({questions.length})</span>
        </span>
        <ChevronDown
          size={17}
          className="shrink-0 motion-safe:transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="min-w-0 border-t p-4 sm:p-5">
        {pageCount > 1 && (
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3 rounded-xl border bg-slate-50 p-3">
            <p aria-live="polite" className="text-sm font-medium text-slate-700">
              Questions {start + 1}–{end} of {questions.length}
            </p>
            <div className="w-full sm:w-48">
              <SelectField
                key={page}
                name="answer-key-range"
                label="Jump to questions"
                options={ranges}
                defaultValue={String(page)}
                onValueChange={(value) => setIndex(Number(value))}
              />
            </div>
          </div>
        )}
        <ol start={start + 1} className="grid min-w-0 items-start gap-3 lg:grid-cols-2">
          {questions.slice(start, end).map((q, i) => (
            <li
              key={start + i}
              className="grid min-w-0 gap-3 rounded-xl border bg-slate-50 p-3.5 sm:p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Question {start + i + 1}
                </span>
                <span className="rounded-lg bg-white px-2 py-1 text-xs font-medium text-slate-600">
                  +{q.marks} marks · −{q.penalty} if incorrect
                </span>
              </div>
              {(q.subject || q.topic) && (
                <p className="w-fit break-words rounded-md bg-[color-mix(in_srgb,var(--brand2)_10%,white)] px-2 py-1 text-xs font-medium text-slate-700">
                  {[q.subject, q.topic].filter(Boolean).join(' / ')}
                </p>
              )}
              <p className="whitespace-pre-wrap break-words font-medium">{q.prompt}</p>
              {q.options.length > 0 && (
                <ul className="grid min-w-0 gap-2 sm:grid-cols-2">
                  {q.options.map((option, j) => (
                    <li
                      key={j}
                      className="flex min-w-0 items-start gap-2 rounded-lg border bg-white px-3 py-2 text-sm"
                    >
                      <span className="shrink-0 text-xs font-semibold text-slate-500">
                        {String.fromCharCode(65 + j)}.
                      </span>
                      <span className="min-w-0 break-words">{option}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">Correct answer</span>
                  {canCorrect && (
                    <button
                      type="button"
                      className={subtle}
                      onClick={() => setCorrection({ index: start + i, revision, question: q })}
                    >
                      <Pencil size={14} className="mr-1 inline" />
                      Correct key
                    </button>
                  )}
                </div>
                <p className="mt-1 break-words">{q.key?.join(' / ')}</p>
              </div>
            </li>
          ))}
        </ol>
        <ListPages
          page={page}
          count={questions.length}
          size={PAGE_SIZE}
          change={(next) => {
            setIndex(next);
            heading.current?.focus({ preventScroll: true });
            heading.current?.scrollIntoView({ block: 'start' });
          }}
        />
      </div>
      {correction && (
        <KeyCorrection
          key={correction.index}
          paperId={paperId}
          {...correction}
          close={() => setCorrection(undefined)}
          saved={saved}
        />
      )}
    </details>
  );
}
