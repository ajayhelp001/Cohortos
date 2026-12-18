import { useEffect, useRef, useState } from 'react';
import { useAttemptAutosave } from './use-attempt-autosave';
import { LiveCamera } from './live-camera';
import { Notice } from '../shared/feedback';
import { ArrowLeft, Clock3, RefreshCw, Send } from 'lucide-react';
import { ConfirmAction } from '../shared/confirm-action';
import { subtle, primary } from '../students/admission-fields';
import { toast } from 'sonner';
import { control } from '../shared/field';
import { Question } from './paper-builder';

export type Attempt = {
  id: string;
  studentId: string;
  title: string;
  deadline: string;
  questions: Question[];
  answers: string[][];
};

export function AttemptPage({ attempt, close }: { attempt: Attempt; close: () => void }) {
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const ending = useRef(false);
  const save = useAttemptAutosave(
    attempt.id,
    attempt.deadline,
    attempt.questions.map((_, i) => attempt.answers[i] ?? []),
    close,
  );
  const { values, status, error, change } = save;
  const seconds = Math.max(0, Math.ceil((Date.parse(attempt.deadline) - now) / 1000));
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (seconds === 0 && !ending.current) {
      ending.current = true;
      toast.info('Time is up. The server submits your saved answers.');
      close();
    }
  }, [seconds, close]);
  const answered = values.filter((v) => v.some((answer) => answer.trim())).length;
  async function submit() {
    if (ending.current) return;
    ending.current = true;
    setBusy(true);
    try {
      await save.submit();
      toast.success('Paper submitted');
      close();
    } catch (error) {
      ending.current = false;
      setBusy(false);
      throw error;
    }
  }
  return (
    <section className="mx-auto grid max-w-5xl gap-5 pb-6">
      <header className="rounded-2xl border bg-white p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Paper in progress</p>
        <h2 className="mt-2 break-words text-2xl font-semibold">{attempt.title}</h2>
        <p className="mt-2 text-sm text-slate-600">
          Answers save as you work. The timer keeps running if you leave.
        </p>
      </header>
      <div className="sticky top-24 z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-white p-3 text-sm font-semibold shadow-sm max-md:static">
        <span
          className={seconds <= 60 ? 'flex items-center gap-2 text-rose-700' : 'flex items-center gap-2'}
        >
          <Clock3 size={17} /> {Math.floor(seconds / 60)}m {seconds % 60}s left
        </span>
        <span aria-live="polite">
          {answered}/{values.length} answered ? {status}
        </span>
      </div>
      <nav aria-label="Jump to question" className="flex flex-wrap gap-2 rounded-xl border bg-white p-3">
        {values.map((answer, index) => (
          <a
            key={index}
            href={'#attempt-question-' + index}
            aria-label={
              'Question ' + (index + 1) + (answer.some((v) => v.trim()) ? ', answered' : ', unanswered')
            }
            className={
              'grid size-10 place-items-center rounded-lg border text-sm ' +
              (answer.some((v) => v.trim())
                ? 'bg-emerald-50 text-emerald-800'
                : 'bg-white text-slate-700')
            }
          >
            {index + 1}
          </a>
        ))}
      </nav>
      <LiveCamera paperId={attempt.id} studentId={attempt.studentId} deadline={attempt.deadline} />
      {error && (
        <div>
          <Notice warning>{error}</Notice>
          <button
            type="button"
            className={subtle}
            disabled={busy || !seconds}
            onClick={() => void save.flush()}
          >
            <RefreshCw size={15} className="mr-2 inline" />
            Retry save
          </button>
        </div>
      )}
      {attempt.questions.map((q, i) => (
        <fieldset
          id={'attempt-question-' + i}
          key={i}
          disabled={busy || !seconds}
          className="grid min-w-0 scroll-mt-48 gap-3 rounded-2xl border bg-white p-4 sm:p-6"
        >
          <legend className="sr-only">
            {i + 1}. {q.prompt}
          </legend>
          <p className="whitespace-pre-wrap break-words font-semibold">
            {i + 1}. {q.prompt}
          </p>
          <span className="text-xs text-slate-500">
            +{q.marks} / −{q.penalty}
          </span>
          {q.type === 'Single' || q.type === 'Multiple' ? (
            q.options.map((option) => (
              <label
                key={option}
                className="flex cursor-pointer items-center gap-3 rounded-xl border p-3 has-[:checked]:border-[var(--brand)] has-[:checked]:bg-[color-mix(in_srgb,var(--brand)_6%,white)]"
              >
                <input
                  className="size-5 shrink-0 accent-[var(--brand)]"
                  type={q.type === 'Multiple' ? 'checkbox' : 'radio'}
                  name={'choice' + i}
                  checked={values[i].includes(option)}
                  onChange={(e) =>
                    change(
                      i,
                      q.type === 'Single'
                        ? [option]
                        : e.target.checked
                          ? [...values[i], option]
                          : values[i].filter((v) => v !== option),
                    )
                  }
                />
                <span className="min-w-0 break-words">{option}</span>
              </label>
            ))
          ) : (
            <input
              aria-label={'Answer ' + (i + 1)}
              className={control}
              maxLength={250}
              value={values[i][0] ?? ''}
              onChange={(e) => change(i, [e.target.value])}
            />
          )}
          <button
            type="button"
            className="justify-self-start text-sm underline"
            onClick={() => change(i, [])}
          >
            Clear answer
          </button>
        </fieldset>
      ))}
      <footer className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-white p-4">
        <button
          type="button"
          disabled={busy}
          className={subtle}
          onClick={async () => {
            setBusy(true);
            try {
              if (await save.saveBeforeLeaving()) close();
              else toast.warning('There are unsaved answers. Reconnect to save before leaving.');
            } finally {
              setBusy(false);
            }
          }}
        >
          <ArrowLeft size={16} className="mr-2 inline" />
          Back to exams
        </button>
        <ConfirmAction
          label="Submit answers"
          title="Submit this paper?"
          className={primary}
          icon={<Send size={16} />}
          danger={false}
          disabled={busy || !seconds}
          run={submit}
        >
          {answered} of {values.length} questions answered. You cannot change your answers after
          submission.
        </ConfirmAction>
      </footer>
    </section>
  );
}
