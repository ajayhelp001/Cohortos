import { useEffect, useState } from 'react';
import { BookOpen, Plus } from 'lucide-react';
import { api } from '../shared/request';
import { Notice } from '../shared/feedback';
import { ConfirmAction } from '../shared/confirm-action';
import { control } from '../shared/field';
import { subtle } from '../students/admission-fields';
import { toast } from 'sonner';
import type { Question } from './paper-builder';

type Entry = { id: string; question: Question };

export function QuestionBank({ add, full }: { add: (question: Question) => void; full: boolean }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(false);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    let current = true;
    setLoading(true);
    setError('');
    const timer = setTimeout(async () => {
      try {
        const entries = await api<Entry[]>('papers/bank?search=' + encodeURIComponent(search.trim()));
        if (current) setRows(entries);
      } catch (error) {
        if (current) setError((error as Error).message);
      } finally {
        if (current) setLoading(false);
      }
    }, 200);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [open, search, revision]);

  return (
    <section className="grid min-w-0 gap-3 rounded-xl border bg-slate-50 p-3">
      <div className="flex flex-wrap justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <BookOpen size={17} /> My question bank
        </h3>
        <button type="button" aria-expanded={open} className={subtle} onClick={() => setOpen(!open)}>
          {open ? 'Hide bank' : 'Browse saved questions'}
        </button>
      </div>
      {open && (
        <>
          <div className="flex flex-wrap items-end gap-2">
            <label className="grid min-w-0 flex-1 gap-1 text-sm">
              Search question text
              <input
                type="search"
                className={control}
                maxLength={100}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.preventDefault();
                }}
              />
            </label>
            <button type="button" className={subtle} onClick={() => setRevision((n) => n + 1)}>
              Refresh
            </button>
          </div>
          {error ? (
            <Notice>{error}</Notice>
          ) : loading ? (
            <p role="status">Loading questions...</p>
          ) : !rows.length ? (
            <p className="text-sm text-slate-600">
              {search
                ? 'No matching questions.'
                : 'Save a question from the paper editor to add it here.'}
            </p>
          ) : (
            <ul className="grid max-h-96 gap-2 overflow-y-auto">
              {rows.map(({ id, question }) => (
                <li key={id} className="grid min-w-0 gap-2 rounded-xl border bg-white p-3">
                  {(question.subject || question.topic) && (
                    <p className="w-fit break-words rounded-md bg-[color-mix(in_srgb,var(--brand2)_10%,white)] px-2 py-1 text-xs font-medium text-slate-700">
                      {[question.subject, question.topic].filter(Boolean).join(' / ')}
                    </p>
                  )}
                  <p className="whitespace-pre-wrap break-words text-sm">{question.prompt}</p>
                  <p className="text-xs text-slate-600">
                    {question.type} / {question.marks} marks / {question.penalty} deduction
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={subtle}
                      disabled={full}
                      onClick={() => {
                        add(question);
                        toast.success('Question added to paper');
                      }}
                    >
                      <Plus size={15} className="mr-1 inline" /> Add to paper
                    </button>
                    <ConfirmAction
                      label="Delete saved question"
                      title="Delete this saved question?"
                      run={async () => {
                        await api('papers/bank/' + encodeURIComponent(id), 'DELETE');
                        setRows((current) => current.filter((row) => row.id !== id));
                        setRevision((n) => n + 1);
                        toast.success('Saved question deleted');
                      }}
                    >
                      Copies already added to papers will remain.
                    </ConfirmAction>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
