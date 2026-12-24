import { QuestionBank } from './question-bank';
import { QuestionEditor, readQuestion } from './question-editor';
import { useEffect, useState, useRef } from 'react';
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
  subject?: string;
  topic?: string;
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
  instituteType: 'JEE' | 'NEET' | 'JEE_NEET' | null;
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
          const instituteType = String(form.get('instituteType'));
          if (instituteType && instituteType !== org.instituteType) {
            await api('academies/' + org.id + '/institute-type', 'PATCH', { instituteType });
          }
          await api('papers/settings', 'POST', {
            id: org.id,
            school: org.school,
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
      <SelectField name="instituteType" label="Institute type" placeholder="Select institute type" defaultValue={org.instituteType ?? ''}
        options={[{value:'JEE',label:'JEE'},{value:'NEET',label:'NEET'},{value:'JEE_NEET',label:'JEE + NEET'}]} />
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

type EditablePaper = {
  id: string;
  batchId: string;
  title: string;
  series: string;
  starts: string;
  ends: string;
  minutes: number;
  questions?: Question[];
};
type PaperTemplate = { id: string; name: string; subject: string; marks: number; penalty: number };
type TemplateResponse = { instituteType: 'JEE' | 'NEET' | 'JEE_NEET' | null; templates: PaperTemplate[] };
const ist = (iso: string) => new Date(Date.parse(iso) + 330 * 60000).toISOString();

export function PaperBuilder({
  editing,
  batches,
  school,
  kinds,
  close,
  refresh,
}: Actions & { batches: Batch[]; kinds: string[]; school: boolean; editing?: EditablePaper }) {
  const [kind, setKind] = useState(editing ? (editing.series ? 'Exam' : 'Test') : kinds[0]);
  const [ids, setIds] = useState<{ id: number; initial?: Question }[]>(
    () => editing?.questions?.map((initial, id) => ({ id, initial })) ?? [{ id: 0 }],
  );
  const nextId = useRef(ids.length);
  const [error, setError] = useState('');
  const [templates, setTemplates] = useState<PaperTemplate[]>([]);
  const [instituteType, setInstituteType] = useState<TemplateResponse['instituteType']>();
  const [templateError, setTemplateError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    api<TemplateResponse>('papers/defaults').then(result => { if (live) { setTemplates(result.templates); setInstituteType(result.instituteType); } })
      .catch(cause => { if (live) setTemplateError((cause as Error).message); });
    return () => { live = false; };
  }, []);
  return (
    <ValidatedForm
      onSubmit={async (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        if (busy) return;
        const value = (name: string) => String(form.get(name) ?? '').trim();
        const time = (name: string) =>
          new Date(
            (name === 'end' ? value('endDay') || value('day') : value('day')) +
              'T' +
              value(name) +
              ':00+05:30',
          ).toISOString();
        setBusy(true);
        setError('');
        try {
          const questions = ids.map(({ id }) => readQuestion(form, id));
          const result = await api<{ count: number }>(
            editing ? 'papers/' + editing.id : 'papers/schedule',
            editing ? 'PATCH' : 'POST',
            {
              title: value('title'),
              series: editing ? editing.series : kind === 'Exam' ? value('series') : '',
              batchId: editing?.batchId ?? value('batch'),
              starts: time('start'),
              ends: time('end'),
              minutes: Number(value('minutes')),
              questions,
            },
          );
          toast.success(editing ? 'Paper updated' : 'Scheduled for ' + result.count + ' students');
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
            {editing ? (
              <div className="col-span-full rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                {kind}
                {editing.series && ' / ' + editing.series} ?{' '}
                {batches.find((batch) => batch.id === editing.batchId)?.name ?? 'Assigned group'}
                <p className="mt-1">Paper type, series and group are fixed after scheduling.</p>
              </div>
            ) : (
              <>
                <SelectField
                  label="Paper type"
                  name="kind"
                  options={choices(kinds)}
                  onValueChange={setKind}
                />
                {kind === 'Exam' && (
                  <Field
                    name="series"
                    label="Exam series"
                    placeholder="Use the same name across subjects"
                  />
                )}
                <SelectField
                  required
                  label={school ? 'Class / section' : 'Batch'}
                  name="batch"
                  placeholder="Choose group"
                  options={batches.map((b) => ({ value: b.id, label: b.name + ' · ' + b.program }))}
                />
              </>
            )}
            <Field name="title" label="Paper title" defaultValue={editing?.title} />
            <Field
              name="day"
              type="date"
              label="Opening date (IST)"
              defaultValue={editing && ist(editing.starts).slice(0, 10)}
            />
            <div className="grid grid-cols-2 gap-2">
              <Field
                name="start"
                type="time"
                label="Opens"
                defaultValue={editing && ist(editing.starts).slice(11, 16)}
              />
              <Field
                name="end"
                type="time"
                label="Closes"
                defaultValue={editing && ist(editing.ends).slice(11, 16)}
              />
            </div>
            <Field
              name="endDay"
              type="date"
              label="Closing date (optional, IST)"
              required={false}
              defaultValue={editing && ist(editing.ends).slice(0, 10)}
            />
            <Field
              name="minutes"
              type="number"
              label="Duration in minutes"
              defaultValue={String(editing?.minutes ?? 60)}
            />
          </div>
        </Panel>
        <Panel
          title={'Questions (' + ids.length + ')'}
          subtitle="Include the correct answer and marking rules for each question."
        >
          <div className="grid gap-4">
            {(templates.length > 0 || instituteType === null) && <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
              <h3 className="text-sm font-semibold">Start with your institute's test template</h3>
              {instituteType === null ? <p className="mt-1 text-sm text-amber-800">Institute type is not configured yet. Ask the Company Admin to choose JEE, NEET or JEE + NEET; subject templates will appear here after that.</p> : <><p className="mt-1 text-xs text-slate-600">Adds a blank question with the subject and marking filled in. You can edit both marks and deduction.</p>
              <div className="mt-3 flex flex-wrap gap-2">{templates.map(template => <button key={template.id} type="button"
                className={subtle} disabled={ids.length >= 150}
                onClick={() => { setIds(current => current.length >= 150 ? current : [...current, { id: nextId.current++, initial: {
                  prompt: '', subject: template.subject, type: 'Single', options: [], key: [], marks: template.marks ?? 4,
                  penalty: template.penalty ?? 1,
                } }]); }}>
                <Plus size={15} /> {template.subject} <span className="text-xs opacity-70">+{template.marks} / -{template.penalty}</span>
              </button>)}</div></>}
            </div>}
            {templateError && <Notice warning>Test templates could not load: {templateError}. You can still create questions manually.</Notice>}
            <QuestionBank
              add={(initial) => {
                const id = nextId.current++;
                setIds((current) => (current.length >= 150 ? current : [...current, { id, initial }]));
              }}
              full={ids.length >= 150}
            />
            {ids.map(({ id, initial }, i) => (
              <QuestionEditor
                key={id}
                id={id}
                initial={initial}
                position={i + 1}
                remove={() => {
                  setIds(ids.filter((item) => item.id !== id));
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
                onClick={() => setIds([...ids, { id: nextId.current++ }])}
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
          {busy ? 'Saving...' : editing ? 'Save changes' : 'Schedule paper'}
        </button>
      </div>
    </ValidatedForm>
  );
}
