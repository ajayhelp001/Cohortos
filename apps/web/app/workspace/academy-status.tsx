import { ConfirmAction } from '../shared/confirm-action';
import { Power } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../shared/request';
import type { Academy } from '../shared/types';
import { subtle } from '../students/admission-fields';

export function AcademyStatus({ academy, refresh }: { academy: Academy; refresh: () => Promise<void> }) {
  const action = academy.active ? 'Deactivate' : 'Activate';
  async function change() {
    await api('academies/status', 'POST', { id: academy.id, active: !academy.active });
    toast.success(academy.name + (academy.active ? ' deactivated' : ' activated'));

    await refresh().catch(() => toast.error('Saved. Refresh to see the latest status.'));
  }
  return (
    <div className="max-w-72 whitespace-normal">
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
