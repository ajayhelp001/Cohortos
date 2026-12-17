import { QuestionEditor, readQuestion } from './question-editor';
import { useState, useRef } from 'react';
import { toast } from 'sonner';
import { Checkbox } from '../shared/checkbox';
import { Field } from '../shared/field';
import { CalendarPlus, Plus, ArrowLeft } from 'lucide-react';
import { Panel } from '../shared/panel';
import { Notice, ValidatedForm } from '../shared/feedback';
import { SelectField } from '../shared/select-field';
import { api } from '../shared/request';
import { Modal } from '../students/modal';
import { primary, subtle } from '../students/admission-fields';
import type { Batch } from '../shared/types';

export type Question = {
  prompt: string;
  type: string;
  options: string[];
  marks: number;
  penalty: number;
  key?: string[];
};
export type Organization = {
  id: string;
  name: string;
  school: boolean;
  examsEnabled: boolean;
  testsEnabled: boolean;
  examGift: number | null;
  examCredits: number;
};
type Actions = { close: () => void; refresh: () => void };
const choices = (items: string[]) => items.map((value) => ({ label: value, value }));

export function AccessDialog({ org, close, refresh }: Actions & { org: Organization }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <Modal
      title={org.name}
      close={close}
      busy={busy}
      button="Save access"
      submit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        setBusy(true);
        try {
          await api('papers/settings', 'POST', {
            id: org.id,
            school: form.get('kind') === 'School',
            examsEnabled: form.has('exam'),
            testsEnabled: form.has('test'),
            ...(form.has('issue') ? { gift: Number(form.get('gift')) } : {}),
          });
          toast.success('Exam settings updated');
          close();
          refresh();
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <SelectField
        name="kind"
        label="Organization"
        options={choices(['Institute', 'School'])}
        defaultValue={org.school ? 'School' : 'Institute'}
      />
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Module access</legend>
        <div className="grid grid-cols-2 gap-3">
          <Checkbox name="exam" label="Exam" defaultChecked={org.examsEnabled} />
          <Checkbox name="test" label="Test" defaultChecked={org.testsEnabled} />
        </div>
      </fieldset>
      {org.examGift === null ? (
        <>
          <Field type="number" name="gift" label="Welcome credits" defaultValue="2000" />
          <Checkbox name="issue" label="Issue this one-time gift now" />
        </>
      ) : (
        <p>Welcome gift issued · {org.examGift}</p>
      )}
      {error && <Notice>{error}</Notice>}
    </Modal>
  );
}

export function PaperBuilder({
  batches,
  school,
  kinds,
  close,
  refresh,
}: Actions & { batches: Batch[]; kinds: string[]; school: boolean }) {
  const [kind, setKind] = useState(kinds[0]);
  const [ids, setIds] = useState([0]);
  const nextId = useRef(1);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <ValidatedForm
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        if (busy) return;
        const value = (name: string) => String(form.get(name) ?? '').trim();
        const time = (name: string) =>
          new Date(value('day') + 'T' + value(name) + ':00+05:30').toISOString();
        setBusy(true);
        setError('');
        try {
          const questions = ids.map((id) => readQuestion(form, id));
          const result = await api<{ count: number }>('papers/schedule', 'POST', {
            title: value('title'),
            series: kind === 'Exam' ? value('series') : '',
            batchId: value('batch'),
            starts: time('start'),
            ends: time('end'),
            minutes: Number(value('minutes')),
            questions,
          });
          toast.success('Scheduled for ' + result.count + ' students');
          close();
          refresh();
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <fieldset disabled={busy} className="min-w-0">
        <Panel title="Paper details" subtitle="Choose your group and set the exam window in IST.">
          <div className="grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-3">
            <SelectField
              label="Paper type"
              name="kind"
              options={choices(kinds)}
              onValueChange={setKind}
            />
            {kind === 'Exam' && (
              <Field name="series" label="Exam series" placeholder="Use the same name across subjects" />
            )}
            <Field name="title" label="Paper title" />
            <SelectField
              required
              label={school ? 'Class / section' : 'Batch'}
              name="batch"
              placeholder="Choose group"
              options={batches.map((b) => ({ value: b.id, label: b.name + ' · ' + b.program }))}
            />
            <Field name="day" type="date" label="Date (IST)" />
            <div className="grid grid-cols-2 gap-2">
              <Field name="start" type="time" label="Opens" />
              <Field name="end" type="time" label="Closes" />
            </div>
            <Field name="minutes" type="number" label="Duration in minutes" defaultValue="60" />
          </div>
        </Panel>
        <Panel
          title={'Questions (' + ids.length + ')'}
          subtitle="Include the correct answer and marking rules for each question."
        >
          <div className="grid gap-4">
            {ids.map((id, i) => (
              <QuestionEditor
                key={id}
                id={id}
                position={i + 1}
                remove={() => {
                  setIds(ids.filter((item) => item !== id));
                  setError('');
                  toast.success('Question deleted');
                }}
              />
            ))}
            {!ids.length && (
              <p className="text-sm text-slate-600">Add at least one question before scheduling.</p>
            )}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={subtle}
                disabled={ids.length >= 150}
                onClick={() => setIds([...ids, nextId.current++])}
              >
                <Plus size={16} className="mr-1 inline" />
                Add question
              </button>
            </div>
            {error && <Notice>{error}</Notice>}
          </div>
        </Panel>
      </fieldset>
      <div className="flex flex-wrap justify-between gap-2 pb-5">
        <button type="button" className={subtle} disabled={busy} onClick={close}>
          <ArrowLeft size={16} className="mr-1 inline" />
          Back
        </button>
        <button className={primary} disabled={busy || !ids.length}>
          <CalendarPlus size={16} />
          {busy ? 'Scheduling...' : 'Schedule paper'}
        </button>
      </div>
    </ValidatedForm>
  );
}
