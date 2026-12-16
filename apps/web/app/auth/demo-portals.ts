export const demoPrefixes = {
  admin: 'AID',
  faculty: 'FID',
  student: 'EID',
  parent: 'PID',
  staff: 'SID',
};
export function portalDefaults(params: URLSearchParams) {
  const academy = params.get('academy')?.toLowerCase() || '';
  if (!/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/.test(academy)) return;
  const portal = params.get('portal') || '';
  let identifier = '';
  if (process.env.NODE_ENV === 'development') {
    if (academy === 'platform' && portal === 'owner') identifier = 'owner@cohortos.test';
    if (
      (academy === 'demo' || academy === 'apex') &&
      Object.hasOwn(demoPrefixes, portal) &&
      !(academy === 'apex' && portal === 'staff')
    ) {
      identifier =
        academy.toUpperCase() + '-' + demoPrefixes[portal as keyof typeof demoPrefixes] + '-0001';
    }
  }
  return { academy, identifier };
}
