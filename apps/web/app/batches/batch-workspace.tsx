import { useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, Check, Pencil, Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import { Panel, Table } from '../shared/panel';
import { Field, control } from '../shared/field';
import { Notice, ValidatedForm } from '../shared/feedback';
import { SelectField } from '../shared/select-field';
import { ConfirmAction } from '../shared/confirm-action';
import type { Batch } from '../shared/types';
import { primary, subtle } from '../students/admission-fields';
import { ListPages } from '../results/paper-catalog';

type BatchRow = Batch & { students: number; linked: boolean };

function BatchForm({
  batch,
  programs,
  back,
  saved,
}: {
  batch?: Batch;
  programs: string[];
  back: () => void;
  saved: (createdId?: string) => Promise<void>;
}) {
  const [custom, setCustom] = useState(!programs.length);
  const [name, setName] = useState(batch?.name ?? '');
  const [templates, setTemplates] = useState<string[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (batch) return;
    let active = true;
    api<string[]>('academics/batch-templates')
      .then(rows => { if (active) setTemplates(rows); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [batch]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Panel
      title={batch ? 'Edit batch' : 'New batch'}
      subtitle={
        batch
          ? 'Change the name or program. Linked records keep the same batch ID.'
          : 'Enter the batch name and choose its program.'
      }
    >
      <ValidatedForm
        onSubmit={async (event) => {
          if (busy) return;
          const form = new FormData(event.currentTarget);
          const name = String(form.get('name') ?? '').trim();
          const program = String(form.get('program') ?? '').trim();
          setBusy(true);
          setError('');
          try {
            if (batch)
              await api('batches/' + encodeURIComponent(batch.id), 'PATCH', {
                name,
                program,
                previous: { name: batch.name, program: batch.program },
              });
            const created = !batch ? await api<{ id: string }>('batches', 'POST', { name, program }) : undefined;
            toast.success(batch ? 'Batch updated' : 'Batch created');
            await saved(created?.id);
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {error && <Notice>{error}</Notice>}
        <fieldset disabled={busy} className="grid min-w-0 items-start gap-4 sm:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <Field name="name" label="Batch name" value={name} onChange={e => setName(e.target.value)} />
            {!batch && (failed ? (
              <p role="status" className="text-xs text-slate-600">Templates unavailable. Enter a batch name above.</p>
            ) : !templates ? (
              <div className="h-9 w-40 rounded-lg bg-slate-100 motion-safe:animate-pulse" />
            ) : templates.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-600">Batch templates</span>
                {templates.map(item => (
                  <button key={item} type="button" aria-pressed={name === item}
                    className={subtle + ' focus-visible:ring-2 focus-visible:ring-[var(--brand)] aria-pressed:border-[var(--brand)]'}
                    onClick={() => {
                      setName(item);
                      document.getElementById('name')?.focus();
                    }}>{item}</button>
                ))}
              </div>
            ))}
          </div>
          <div className="min-w-0 space-y-2">
            {custom ? (
              <Field name="program" label="Program name" defaultValue={batch?.program} />
            ) : (
              <SelectField
                name="program"
                label="Program"
                placeholder="Choose a program"
                required
                defaultValue={batch?.program}
                options={programs.map((value) => ({ value, label: value }))}
              />
            )}
            {programs.length > 0 && (
              <button
                type="button"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-1 text-xs font-semibold text-slate-700 underline decoration-[var(--brand2)] underline-offset-4 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
                onClick={() => setCustom((value) => !value)}
              >
                {custom ? <ArrowLeft size={14} /> : <Plus size={14} />}
                {custom ? 'Choose an existing program' : 'Enter a new program'}
              </button>
            )}
          </div>
        </fieldset>
        <div className="mt-6 flex flex-wrap justify-between gap-2 border-t pt-4">
          <button type="button" className={subtle} onClick={back} disabled={busy}>
            <ArrowLeft size={16} className="mr-2 inline" />
            All batches
          </button>
          <button type="submit" className={primary} disabled={busy}>
            <Check size={16} />
            {busy ? 'Saving…' : batch ? 'Save changes' : 'Create batch'}
          </button>
        </div>
      </ValidatedForm>
    </Panel>
  );
}

export function BatchWorkspace({
  section,
  initialQuery,
  programs,
  open,
  refresh,
  configure,
}: {
  section: string;
  initialQuery: string;
  programs: { name: string }[];
  open: (section: string) => void;
  refresh: () => Promise<void>;
  configure?: (batchId: string) => void;
}) {
  const [rows, setRows] = useState<BatchRow[]>();
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState(initialQuery);
  const [program, setProgram] = useState('');
  const [usage, setUsage] = useState('');
  const [index, setIndex] = useState(0);
  useEffect(() => {
    let active = true;
    setError('');
    api<BatchRow[]>('batches/manage')
      .then((data) => {
        if (active) setRows(data);
      })
      .catch((err) => {
        if (active) setError((err as Error).message);
      });
    return () => {
      active = false;
    };
  }, [revision]);
  useEffect(() => {
    setQuery(initialQuery);
    setIndex(0);
  }, [initialQuery]);

  const editId = section.startsWith('edit-batch:') ? section.slice(11) : undefined;
  const edit = rows?.find((batch) => batch.id === editId);
  const create = section === 'New batch';
  const back = () => open('All batches');
  async function changed() {
    setRevision((value) => value + 1);
    await refresh().catch(() =>
      toast.error('Changes saved. Refresh the workspace for the latest batch list.'),
    );
  }
  const names = [
    ...new Set([...programs.map((item) => item.name), ...(rows ?? []).map((row) => row.program)]),
  ].sort();
  if ((create || editId) && (create || edit))
    return (
      <BatchForm
        key={edit?.id ?? 'new'}
        batch={edit}
        programs={names}
        back={back}
        saved={async (createdId) => {
          await changed();
          if (createdId && configure) configure(createdId);
          else back();
        }}
      />
    );
  if (editId)
    return (
      <Panel title="Edit batch">
        {error ? (
          <Notice>{error}</Notice>
        ) : !rows ? (
          <p role="status">Loading batch…</p>
        ) : (
          <Notice warning>This batch is no longer available.</Notice>
        )}
        <button type="button" className={subtle} onClick={back}>
          <ArrowLeft size={16} className="mr-2 inline" />
          All batches
        </button>
      </Panel>
    );

  const visible = (rows ?? []).filter(
    (row) =>
      (!program || row.program === program) &&
      (!usage || row.linked === (usage === 'linked')) &&
      (row.name + ' ' + row.program).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const size = 15,
    page = Math.min(index, Math.max(0, Math.ceil(visible.length / size) - 1));
  return (
    <Panel
      title="Batch directory"
      subtitle="Manage batches in this institute. Batches with linked records keep their history."
    >
      <div className="mb-4 grid items-end gap-3 rounded-xl border bg-slate-50 p-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="grid gap-1.5 text-sm font-medium">
          Search batches
          <span className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-3.5 text-slate-500" />
            <input
              type="search"
              className={control + ' pl-9'}
              value={query}
              placeholder="Batch or program name"
              onChange={(e) => {
                setQuery(e.target.value);
                setIndex(0);
              }}
            />
          </span>
        </label>
        <SelectField
          name="batch-filter-program"
          label="Program"
          options={[
            { value: '', label: 'All programs' },
            ...names.map((value) => ({ value, label: value })),
          ]}
          defaultValue={program}
          onValueChange={(value) => {
            setProgram(value);
            setIndex(0);
          }}
        />
        <SelectField
          name="batch-filter-usage"
          label="Linked records"
          options={[
            { value: '', label: 'All batches' },
            { value: 'linked', label: 'Has linked records' },
            { value: 'empty', label: 'No linked records' },
          ]}
          defaultValue={usage}
          onValueChange={(value) => {
            setUsage(value);
            setIndex(0);
          }}
        />
      </div>
      {error ? (
        <div>
          <Notice>{error}</Notice>
          <button type="button" className={subtle} onClick={() => setRevision((value) => value + 1)}>
            Retry
          </button>
        </div>
      ) : !rows ? (
        <p role="status">Loading batches…</p>
      ) : visible.length === 0 ? (
        <p className="rounded-xl border border-dashed p-5 text-sm text-slate-600">
          {rows.length ? 'No batches match these filters.' : 'No batches created yet.'}
        </p>
      ) : (
        <Table
          headers={['Batch', 'Program', 'Students', 'Records', 'Actions']}
          rows={visible.slice(page * size, (page + 1) * size).map((batch) => [
            <strong key="name">{batch.name}</strong>,
            batch.program,
            batch.students,
            <span key="linked" className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-700">
              {batch.linked ? 'Linked' : 'Empty'}
            </span>,
            <div key="actions" className="flex flex-wrap gap-2">
              {configure && <button type="button" className={subtle} onClick={() => configure(batch.id)}><BookOpen size={15} className="mr-1 inline" /> Teaching plan</button>}
              <button type="button" className={subtle} onClick={() => open('edit-batch:' + batch.id)}>
                <Pencil size={15} className="mr-1 inline" />
                Edit
              </button>
              <ConfirmAction
                label="Delete"
                title={'Delete ' + batch.name + '?'}
                run={async () => {
                  await api('batches/' + encodeURIComponent(batch.id), 'DELETE');
                  setRows((current) => current?.filter((row) => row.id !== batch.id));
                  toast.success('Batch deleted');
                  await changed();
                }}
              >
                {batch.linked
                  ? 'This batch has linked records or history, so it cannot be deleted while those records exist.'
                  : 'This empty batch will be removed permanently.'}
              </ConfirmAction>
            </div>,
          ])}
        />
      )}
      <ListPages page={page} count={visible.length} size={size} change={setIndex} />
    </Panel>
  );
}
