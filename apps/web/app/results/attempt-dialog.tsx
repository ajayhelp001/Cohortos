import { useEffect, useRef, useState } from 'react';
import { LiveCamera } from './live-camera';
import { api } from '../shared/request';
import { Notice } from '../shared/feedback';
import { Modal } from '../students/modal';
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

export function AttemptDialog({ attempt, close }: { attempt: Attempt; close: () => void }) {
  const [values, setValues] = useState(attempt.questions.map((_, i) => attempt.answers[i] ?? []));
  const [status, setStatus] = useState('Ready');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const queue = useRef(Promise.resolve());
  const ending = useRef(false);
  const seconds = Math.max(0, Math.ceil((Date.parse(attempt.deadline) - now) / 1000));
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (seconds === 0 && !ending.current) close();
  }, [seconds, close]);
  function change(index: number, answer: string[]) {
    const answers = values.map((v, i) => (index === i ? answer : v));
    setValues(answers);
    setStatus('Saving…');
    queue.current = queue.current
      .then(async () => {
        await api('papers/attempt', 'POST', { action: 'save', id: attempt.id, answers });
        setError('');
        setStatus('Saved');
      })
      .catch(() => {
        setError('Save failed. Check your connection and edit again to retry.');
        setStatus('Unsaved');
      });
  }
  return (
    <Modal
      title={attempt.title}
      close={close}
      busy={busy}
      button="Submit answers"
      submit={async (event) => {
        event.preventDefault();
        if (ending.current) return;
        ending.current = true;
        setBusy(true);
        try {
          await queue.current;
          await api('papers/attempt', 'POST', { action: 'submit', id: attempt.id, answers: values });
          close();
        } catch (e) {
          setError((e as Error).message);
          ending.current = false;
          setBusy(false);
        }
      }}
    >
      <div className="sticky top-0 z-10 flex flex-wrap justify-between rounded-xl bg-slate-100 p-3 text-sm font-semibold">
        <span>
          {Math.floor(seconds / 60)}m {seconds % 60}s left
        </span>
        <span>
          {values.filter((v) => v.some(Boolean)).length}/{values.length} answered · {status}
        </span>
      </div>
      <LiveCamera paperId={attempt.id} studentId={attempt.studentId} deadline={attempt.deadline} />
      {error && <Notice>{error}</Notice>}
      {attempt.questions.map((q, i) => (
        <fieldset key={i} disabled={busy} className="grid min-w-0 gap-2 border-b pb-4">
          <legend className="whitespace-pre-wrap break-words font-medium">
            {i + 1}. {q.prompt}
          </legend>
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
    </Modal>
  );
}
