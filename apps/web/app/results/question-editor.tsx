import { useRef, useState } from 'react';
import { BookmarkPlus, Plus, X } from 'lucide-react';
import { api } from '../shared/request';
import { toast } from 'sonner';
import type { Question } from './paper-builder';
import { ConfirmAction } from '../shared/confirm-action';
import { Field, control } from '../shared/field';
import { Hint, Input, useValidation } from '../shared/feedback';
import { SelectField } from '../shared/select-field';
import { subtle } from '../students/admission-fields';

const formats = [
  { value: 'Single', label: 'Single choice' },
  { value: 'Multiple', label: 'Multiple correct answers' },
  { value: 'Boolean', label: 'True or false' },
  { value: 'Text', label: 'Typed answer' },
  { value: 'Number', label: 'Numerical answer' },
];

export function readQuestion(form: FormData, id: number) {
  const value = (key: string) => String(form.get(key + id) ?? '').trim();
  const type = value('type');
  const options = form.getAll('option' + id).map((v) => String(v).trim());
  const key = options.length
    ? form.getAll('correct' + id).map((index) => options[Number(index)])
    : form.getAll('answer' + id).map((v) => String(v).trim());
  return {
    type: type === 'Boolean' ? 'Single' : type,
    prompt: value('prompt'),
    ...(value('subjectTag') && { subject: value('subjectTag') }),
    ...(value('topicTag') && { topic: value('topicTag') }),
    options,
    key,
    marks: Number(value('marks')),
    penalty: Number(value('penalty')),
  };
}

export function QuestionEditor({
  id,
  position,
  initial,
  remove,
}: {
  id: number;
  position: number;
  initial?: Question;
  remove: () => void;
}) {
  const [type, setType] = useState(initial?.type ?? 'Single');
  const [options, setOptions] = useState(() =>
    Array.from({ length: initial?.options.length || 4 }, (_, index) => index),
  );
  const [answers, setAnswers] = useState(() =>
    Array.from({ length: initial?.key?.length || 1 }, (_, index) => index),
  );
  const next = useRef(8);
  const [saving, setSaving] = useState(false);
  const { errors, clear } = useValidation();
  const choice = ['Single', 'Multiple', 'Boolean'].includes(type);
  const fixed = type === 'Boolean';
  const multiple = type === 'Multiple';
  const rows = fixed ? [0, 1] : choice ? options : answers;
  const field = (choice ? 'option' : 'answer') + id;
  const correct = 'correct' + id;
  const prompt = 'prompt' + id;
  const update = choice ? setOptions : setAnswers;
  return (
    <section className="grid min-w-0 gap-4 rounded-2xl border border-slate-200 p-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Question {position}</h3>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={subtle}
            disabled={saving}
            onClick={async (event) => {
              const form = event.currentTarget.form;
              if (!form) return;
              setSaving(true);
              try {
                await api('papers/bank', 'POST', readQuestion(new FormData(form), id));
                toast.success('Question saved to your bank');
              } catch (error) {
                toast.error((error as Error).message);
              } finally {
                setSaving(false);
              }
            }}
          >
            <BookmarkPlus size={16} className="mr-2 inline" />
            {saving ? 'Saving...' : 'Save to bank'}
          </button>
          <ConfirmAction label="Delete" title={'Delete question ' + position + '?'} run={remove}>
            This will remove the question and its answer key from this paper. Other questions will stay
            unchanged.
          </ConfirmAction>
        </div>
      </div>
      <div className="grid min-w-0 gap-3 sm:grid-cols-[2fr_1fr_1fr]">
        <SelectField
          name={'type' + id}
          label="Answer type"
          options={formats}
          defaultValue={initial?.type}
          onValueChange={(v) => {
            setType(v);
            clear(correct);
            clear(field);
          }}
        />
        <Field
          name={'marks' + id}
          type="number"
          label="Marks"
          defaultValue={String(initial?.marks ?? 4)}
        />
        <Field
          name={'penalty' + id}
          type="number"
          label="Deduct if wrong"
          defaultValue={String(initial?.penalty ?? 1)}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          name={'subjectTag' + id}
          label="Subject (optional)"
          required={false}
          placeholder="e.g. Physics"
          defaultValue={initial?.subject}
        />
        <Field
          name={'topicTag' + id}
          label="Topic (optional)"
          required={false}
          placeholder="e.g. Newton's laws"
          defaultValue={initial?.topic}
        />
      </div>
      <label className="grid min-w-0 gap-2 text-sm font-medium text-slate-700">
        Question
        <textarea
          className={control + ' !h-auto min-h-28 resize-y py-3'}
          name={prompt}
          defaultValue={initial?.prompt}
          required
          rows={3}
          maxLength={1500}
          placeholder="Enter the question, passage or instructions"
          aria-invalid={!!errors[prompt]}
          aria-describedby={prompt + '-issue'}
        />
        <Hint name={prompt} />
      </label>
      <div className="grid min-w-0 gap-2 rounded-xl bg-slate-50 p-3">
        <h4 className="text-sm font-semibold">{choice ? 'Answer choices' : 'Accepted answers'}</h4>
        <p className="text-xs text-slate-600">
          {choice
            ? multiple
              ? 'Check every correct answer.'
              : 'Select one correct answer.'
            : type === 'Text'
              ? 'Accept any listed answer. Matching ignores capitalization.'
              : 'Enter one or more accepted numbers.'}
        </p>
        <div key={fixed ? 'fixed' : choice ? 'choices' : 'typed'} className="grid min-w-0 gap-2">
          {rows.map((row, i) => (
            <div
              key={row}
              className="flex min-w-0 items-center gap-2 rounded-xl border border-transparent p-1 has-[:checked]:border-[var(--brand)] has-[:checked]:bg-[color-mix(in_srgb,var(--brand)_7%,white)]"
            >
              {choice && (
                <label className="flex min-h-10 cursor-pointer items-center gap-2 px-1 text-sm font-semibold">
                  <Input
                    key={type}
                    name={correct}
                    value={i}
                    type={multiple ? 'checkbox' : 'radio'}
                    defaultChecked={
                      type === initial?.type && initial?.key?.includes(initial.options[row])
                    }
                    aria-label={'Mark option ' + (i + 1) + ' correct'}
                    className="size-5 cursor-pointer accent-[var(--brand)] focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
                  />
                  {String.fromCharCode(65 + i)}
                </label>
              )}
              <Input
                className={control + ' flex-1'}
                name={field}
                required
                maxLength={250}
                readOnly={fixed}
                defaultValue={
                  fixed
                    ? ['True', 'False'][i]
                    : type === initial?.type
                      ? choice
                        ? initial.options[row]
                        : initial.key?.[row]
                      : undefined
                }
                aria-label={(choice ? 'Option ' : 'Accepted answer ') + (i + 1)}
                placeholder={(choice ? 'Option ' : 'Answer ') + (i + 1)}
                data-numeric={type === 'Number' ? 'yes' : undefined}
              />
              {!fixed && rows.length > (choice ? 2 : 1) && (
                <button
                  type="button"
                  className="rounded-lg p-2 text-slate-500 hover:bg-rose-100 hover:text-rose-700"
                  aria-label={'Remove entry ' + (i + 1)}
                  onClick={() => {
                    update(rows.filter((v) => v !== row));
                    clear(field);
                  }}
                >
                  <X size={16} />
                </button>
              )}
            </div>
          ))}
        </div>
        <Hint name={field} />
        <Hint name={correct} />
        {!fixed && rows.length < 8 && (
          <button
            type="button"
            className={subtle + ' justify-self-start'}
            onClick={() => update([...rows, next.current++])}
          >
            <Plus size={15} className="mr-1 inline" />
            {choice ? 'Add option' : 'Add accepted answer'}
          </button>
        )}
      </div>
    </section>
  );
}
