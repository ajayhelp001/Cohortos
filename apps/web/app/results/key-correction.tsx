import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Modal } from '../students/modal';
import { Notice } from '../shared/feedback';
import { api } from '../shared/request';
import { control } from '../shared/field';
import { when } from './paper-catalog';
import type { Question } from './paper-builder';

type Correction = {
  revision: number;
  questionIndex: number;
  previousKey: string[];
  newKey: string[];
  reason: string;
  actorName: string;
  changedCount: number;
  createdAt: string;
};

export function KeyCorrection({
  paperId,
  index,
  revision,
  question,
  close,
  saved,
}: {
  paperId: string;
  index: number;
  revision: number;
  question: Question;
  close: () => void;
  saved: () => void;
}) {
  const [history, setHistory] = useState<Correction[]>();
  const [historyError, setHistoryError] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const choice = question.type === 'Single' || question.type === 'Multiple';
  useEffect(() => {
    let active = true;
    api<Correction[]>('papers/' + encodeURIComponent(paperId) + '/key-corrections')
      .then((rows) => {
        if (active) setHistory(rows);
      })
      .catch((error) => {
        if (active) setHistoryError((error as Error).message);
      });
    return () => {
      active = false;
    };
  }, [paperId]);

  return (
    <Modal
      title={'Correct answer key · Question ' + (index + 1)}
      button="Save and regrade"
      close={close}
      busy={busy}
      submit={async (event) => {
        event.preventDefault();
        if (busy) return;
        const form = new FormData(event.currentTarget);
        const key = choice
          ? form.getAll('correctedOption').map(String)
          : String(form.get('correctedText') ?? '')
              .split(/\r?\n/)
              .map((value) => value.trim())
              .filter(Boolean);
        const reason = String(form.get('correctionReason') ?? '').trim();
        if (
          !key.length ||
          key.length > 8 ||
          key.some((value) => value.length > 250) ||
          reason.length < 5
        ) {
          setError('Select or enter a valid answer key and give a reason of at least 5 characters.');
          return;
        }
        setBusy(true);
        setError('');
        try {
          const result = await api<{ changedCount: number }>(
            'papers/' + encodeURIComponent(paperId) + '/key-corrections',
            'POST',
            { revision, questionIndex: index, key, reason },
          );
          toast.success('Answer key updated', {
            description: result.changedCount + ' submitted scores changed.',
          });
          saved();
          close();
        } catch (error) {
          setError((error as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="min-w-0 rounded-xl bg-slate-50 p-3 text-sm">
        <p className="whitespace-pre-wrap break-words font-semibold">{question.prompt}</p>
        <p className="mt-2 break-words text-slate-600">Current key · {question.key?.join(' / ')}</p>
      </div>
      <fieldset disabled={busy} className="grid min-w-0 gap-3">
        {choice ? (
          <fieldset className="grid min-w-0 gap-2">
            <legend className="mb-2 text-sm font-semibold">
              {question.type === 'Single' ? 'Choose the correct answer' : 'Choose every correct answer'}
            </legend>
            {question.options.map((option) => (
              <label
                key={option}
                className="flex cursor-pointer items-start gap-2 rounded-xl border p-3 text-sm has-[:checked]:border-[var(--brand)]"
              >
                <input
                  type={question.type === 'Single' ? 'radio' : 'checkbox'}
                  className="mt-0.5 size-4 shrink-0 accent-[var(--brand)]"
                  name="correctedOption"
                  value={option}
                  defaultChecked={question.key?.includes(option)}
                />
                <span className="min-w-0 break-words">{option}</span>
              </label>
            ))}
          </fieldset>
        ) : (
          <label className="grid min-w-0 gap-2 text-sm font-medium">
            Accepted answers, one per line
            <textarea
              className={control + ' !h-auto py-2'}
              rows={3}
              name="correctedText"
              defaultValue={question.key?.join('\n')}
              maxLength={2007}
            />
          </label>
        )}
        <label className="grid min-w-0 gap-2 text-sm font-medium">
          Reason for correction
          <textarea
            className={control + ' !h-auto py-2'}
            rows={2}
            name="correctionReason"
            maxLength={500}
            placeholder="Explain why the answer key needs to change"
          />
        </label>
      </fieldset>
      <p className="text-sm text-slate-600">
        Saving recalculates submitted scores and updates published results. Exam credits stay the same.
      </p>
      {error && <Notice>{error}</Notice>}
      <details className="rounded-xl border p-3 text-sm">
        <summary className="cursor-pointer font-semibold">Recent correction history</summary>
        {historyError ? (
          <Notice>{historyError}</Notice>
        ) : !history ? (
          <p role="status" className="mt-2">
            Loading history…
          </p>
        ) : !history.length ? (
          <p className="mt-2 text-slate-600">No corrections yet.</p>
        ) : (
          <ul className="mt-2 max-h-56 space-y-2 overflow-y-auto">
            {history.map((row) => (
              <li key={row.revision} className="break-words rounded-lg bg-slate-50 p-3">
                <p className="font-semibold">
                  Question {row.questionIndex + 1} · {row.changedCount} scores changed
                </p>
                <p className="mt-1">Previous key · {row.previousKey.join(' / ')}</p>
                <p>New key · {row.newKey.join(' / ')}</p>
                <p className="mt-1">{row.reason}</p>
                <p className="mt-1 text-xs text-slate-600">
                  {row.actorName} · {when(row.createdAt)} IST
                </p>
              </li>
            ))}
          </ul>
        )}
      </details>
    </Modal>
  );
}
