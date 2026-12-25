import { ConfirmAction } from '../shared/confirm-action';
import { toast } from 'sonner';
import { api } from '../shared/request';
import type { Academy } from '../shared/types';
import { SelectField } from '../shared/select-field';
import { useState } from 'react';
import { Power } from 'lucide-react';

type Props = { academy: Academy; refresh: () => Promise<void> };

export function AcademyType({ academy, refresh }: Props) {
  const [busy, setBusy] = useState(false);
  async function setType(value: string) {
    if (!value || value === academy.instituteType || busy) return;
    setBusy(true);
    try {
      await api('academies/' + academy.id + '/institute-type', 'PATCH', { instituteType: value });
      toast.success(academy.name + ' institute type updated');
      await refresh();
    } catch (error) { toast.error((error as Error).message); }
    finally { setBusy(false); }
  }
  return (
    <div className="w-[180px] whitespace-normal">
      <SelectField name={'instituteType-' + academy.id} label={'Institute type for ' + academy.name} hideLabel defaultValue={academy.instituteType ?? ''}
        placeholder="Choose type" onValueChange={value => void setType(value)}
        options={[{value:'JEE',label:'JEE'},{value:'NEET',label:'NEET'},{value:'JEE_NEET',label:'JEE + NEET'}]} />
    </div>
  );
}

export function AcademyAccess({ academy, refresh }: Props) {
  const action = academy.active ? 'Deactivate' : 'Activate';
  async function change() {
    await api('academies/status', 'POST', { id: academy.id, active: !academy.active });
    toast.success(academy.name + (academy.active ? ' deactivated' : ' activated'));
    await refresh().catch(() => toast.error('Saved. Refresh to see the latest status.'));
  }
  return (
    <ConfirmAction
      key={academy.id + '-' + academy.active}
      label={academy.active ? 'Active' : 'Inactive'}
      title={action + ' ' + academy.name + '?'}
      run={change}
      danger={academy.active}
      switchState={academy.active}
      confirmLabel={action}
      confirmIcon={<Power size={15} aria-hidden="true" />}
      icon={<span aria-hidden="true" className={'relative block h-6 w-10 shrink-0 rounded-full transition-colors ' + (academy.active ? 'bg-emerald-600' : 'bg-slate-300')}><span className={'absolute left-0 top-1 size-4 rounded-full bg-white shadow-sm transition-transform ' + (academy.active ? 'translate-x-5' : 'translate-x-1')} /></span>}
      className={'inline-flex min-h-10 min-w-[116px] items-center gap-2.5 rounded-lg px-1 text-sm font-medium transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] ' + (academy.active ? 'text-emerald-700' : 'text-slate-600')}
    >
      {academy.active
        ? 'Everyone in this academy will be signed out. Records and credits will be preserved.'
        : 'Members of this academy will be able to sign in again.'}
    </ConfirmAction>
  );
}
