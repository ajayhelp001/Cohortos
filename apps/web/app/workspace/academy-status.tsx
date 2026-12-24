import { ConfirmAction } from '../shared/confirm-action';
import { Power } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import type { Academy } from '../shared/types';
import { subtle } from '../students/admission-fields';
import { SelectField } from '../shared/select-field';
import { useState } from 'react';

export function AcademyStatus({ academy, refresh }: { academy: Academy; refresh: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const action = academy.active ? 'Deactivate' : 'Activate';
  async function change() {
    await api('academies/status', 'POST', { id: academy.id, active: !academy.active });
    toast.success(academy.name + (academy.active ? ' deactivated' : ' activated'));

    await refresh().catch(() => toast.error('Saved. Refresh to see the latest status.'));
  }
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
    <div className="min-w-[200px] max-w-40 whitespace-normal space-y-2">
      <SelectField name={'instituteType-' + academy.id} label="Institute type" defaultValue={academy.instituteType ?? ''}
        placeholder="Choose type" onValueChange={value => void setType(value)}
        options={[{value:'JEE',label:'JEE'},{value:'NEET',label:'NEET'},{value:'JEE_NEET',label:'JEE + NEET'}]} />
      <div className="flex items-center gap-3">
        <span className={academy.active ? 'text-emerald-700' : 'text-rose-700'}>
          {academy.active ? 'Active' : 'Inactive'}
        </span>
        <ConfirmAction
          key={action}
          label={action}
          danger={academy.active}
          icon={<Power size={15} />}
          title={action + ' ' + academy.name + '?'}
          run={change}
          className={
            academy.active ? undefined : subtle + ' inline-flex items-center gap-2 text-emerald-700'
          }
        >
          {academy.active
            ? 'Everyone in this academy will be signed out. Records and credits will be preserved.'
            : 'Members of this academy will be able to sign in again.'}
        </ConfirmAction>
      </div>
    </div>
  );
}
