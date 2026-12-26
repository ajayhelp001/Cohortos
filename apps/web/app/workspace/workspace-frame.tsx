'use client';
import { toast } from 'sonner';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, PanelLeft, LogOut, Menu, X, Building2, Plus, RefreshCw, UserRound } from 'lucide-react';
import { type Branding, type Session } from '../shared/types';
import { CreditLink } from '../results/credits';
import { ExamBell } from './exam-bell';
import { DiscountBell } from './discount-bell';
import { roles, icons, type Tab, menus } from './navigation';
import { brandTheme } from '../shared/theme';
export function WorkspaceFrame({
  session,
  brand,
  tab,
  locked = false,
  activeSection,
  navigate,
  create,
  search,
  refresh,
  logout,
  children,
}: {
  session: Session;
  brand: Branding;
  tab: Tab;
  locked?: boolean;
  activeSection: string;
  navigate: (t: Tab, section?: string) => void;
  create: (kind: 'student' | 'batch') => void;
  search: ReactNode;
  refresh: () => Promise<void>;
  logout: () => void;
  children: ReactNode;
}) {
  const [compact, setCompact] = useState(false);
  const [scheduleUnread, setScheduleUnread] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [groups, setGroups] = useState<Record<string, boolean>>({
    Students: true,
    Settings: true,
    Batches: true,
    Exams: true,
    Staff: true,
  });
  const [loading, setLoading] = useState(false);
  const { role, name, publicId } = session.user;
  const admin = role === 'ADMIN';
  const [profileMenu, setProfileMenu] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const profileTriggerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!profileMenu) return;
    const outside = (event: PointerEvent) => {
      if (!profileMenuRef.current?.contains(event.target as Node)) setProfileMenu(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setProfileMenu(false); profileTriggerRef.current?.focus(); }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [profileMenu]);
  const links = role === 'STAFF'
    ? ([...(session.user.canEnquire ? ['Enquiries'] : []), ...(session.user.canAdmit ? ['Students'] : []), ...(session.user.canViewFees ? ['Fees'] : [])] as Tab[])
    : menus[role];
  const sidebar = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!mobile) return;
    const wide = matchMedia('(min-width:1024px)');
    const close = () => setMobile(false);
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') close();
    }
    sidebar.current?.querySelector('button')?.focus();
    wide.addEventListener('change', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('keydown', escape);
      wide.removeEventListener('change', close);
      trigger.current?.focus({ preventScroll: true });
    };
  }, [mobile]);
  const small = compact && !mobile;
  function go(t: Tab, section?: string) {
    setMobile(false);
    navigate(t, section);
  }
  function item(t: Tab) {
    const Icon = icons[t];
    const active = t === tab;
    const nested =
      (admin && (t === 'Students' || t === 'Settings' || t === 'Batches' || t === 'Staff')) ||
      (role === 'FACULTY' && t === 'Exams');
    const title =
      t === 'Students' && role === 'STUDENT'
        ? 'My profile'
        : t === 'Students' && role === 'PARENT'
          ? 'My children'
          : t === 'Overview'
            ? 'Dashboard'
            : t;
    return (
      <div key={t} className="mb-1">
        <div
          className={
            'flex items-center overflow-hidden rounded-[13px] motion-safe:transition-colors ' +
            (active
              ? 'bg-[var(--brand)] text-[var(--ink)] shadow-[0_5px_14px_#0002]'
              : 'text-zinc-700 hover:bg-stone-100')
          }
        >
          <button
            aria-label={title + (t === 'Exams' && scheduleUnread ? ', new schedule' : '')}
            aria-current={active ? 'page' : undefined}
            title={title}
            onClick={() => go(t)}
            className={
              'flex min-h-11 flex-1 items-center gap-3 px-3 text-[14px] font-medium ' +
              (small ? 'justify-center' : '')
            }
          >
            <span className="relative shrink-0">
              <Icon size={18} strokeWidth={1.7} />
              {t === 'Exams' && scheduleUnread && small && (
                <span
                  aria-hidden="true"
                  className="absolute -right-1 -top-1 size-2 rounded-full bg-amber-500 ring-2 ring-white"
                />
              )}
            </span>
            {!small && title}
            {t === 'Exams' && scheduleUnread && !small && (
              <span
                aria-hidden="true"
                className="ml-auto size-2.5 shrink-0 rounded-full bg-amber-500 ring-2 ring-amber-100"
              />
            )}
            {active && !small && !nested && !(t === 'Exams' && scheduleUnread) && (
              <i className="ml-auto size-1.5 rounded-full bg-[var(--brand2)] ring-1 ring-current" />
            )}
          </button>
          {nested && !small && (
            <button
              className="p-3"
              aria-label={'Toggle ' + title}
              aria-expanded={groups[t]}
              onClick={() => setGroups({ ...groups, [t]: !groups[t] })}
            >
              <ChevronDown
                size={16}
                className={'transition-transform ' + (groups[t] ? 'rotate-180' : '')}
              />
            </button>
          )}
        </div>
        {nested && !small && (
          <div
            inert={!groups[t]}
            className={
              'grid motion-safe:transition-[grid-template-rows,opacity] motion-safe:duration-200 ' +
              (groups[t] ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0')
            }
          >
            <div className="overflow-hidden">
              <div className="my-1 ml-5 grid border-l border-stone-200 pl-3 text-[13px] text-zinc-600 [&_button]:rounded-lg [&_button]:px-3 [&_button]:py-2 [&_button]:text-left [&_button]:transition-colors [&_button:hover]:bg-[color-mix(in_srgb,var(--brand2)_12%,white)] [&_button[aria-current]]:!bg-[var(--brand2)] [&_button[aria-current]]:text-[var(--ink2)] [&_button[aria-current]]:font-semibold">
                {t === 'Staff' ? (
                  <><button aria-current={active && activeSection !== 'New staff' ? 'page' : undefined} onClick={() => go('Staff')}>All staff</button>
                    <button aria-current={active && activeSection === 'New staff' ? 'page' : undefined} onClick={() => go('Staff', 'New staff')}><Plus size={14} className="mr-1 inline" /> Register staff</button></>
                ) : t === 'Batches' ? (
                  <>
                    <button
                      aria-current={active && activeSection !== 'New batch' ? 'page' : undefined}
                      onClick={() => go('Batches', 'All batches')}
                    >
                      All batches
                    </button>
                    <button
                      aria-current={active && activeSection === 'New batch' ? 'page' : undefined}
                      onClick={() => go('Batches', 'New batch')}
                    >
                      <Plus size={14} className="mr-1 inline" />
                      New batch
                    </button>
                  </>
                ) : t === 'Exams' ? (
                  <>
                    <button
                      aria-current={active && activeSection !== 'Create paper' ? 'page' : undefined}
                      onClick={() => go('Exams')}
                    >
                      All papers
                    </button>
                    <button
                      aria-current={active && activeSection === 'Create paper' ? 'page' : undefined}
                      onClick={() => go('Exams', 'Create paper')}
                    >
                      <Plus size={14} className="mr-1 inline" />
                      Create paper
                    </button>
                  </>
                ) : t === 'Students' ? (
                  <>
                    <button
                      aria-current={active && activeSection !== 'student' ? 'page' : undefined}
                      onClick={() => go('Students')}
                    >
                      All students
                    </button>
                    <button
                      aria-current={active && activeSection === 'student' ? 'page' : undefined}
                      onClick={() => {
                        setMobile(false);
                        create('student');
                      }}
                    >
                      Register student
                    </button>
                  </>
                ) : (
                  ['Branding', 'Integrations'].map((section) => (
                    <button
                      aria-current={active && section === activeSection ? 'page' : undefined}
                      key={section}
                      onClick={() => go('Settings', section)}
                    >
                      {section}
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
  const label = 'mb-2 mt-5 px-3 text-[10px] font-bold uppercase tracking-[.1em] text-zinc-500';
  return (
    <div className="min-h-svh bg-[#ecebe8] p-2 text-[#121214] sm:p-3" style={brandTheme(brand)}>
      {mobile && (
        <button
          className="fixed inset-0 z-30 bg-black/30 backdrop-blur-sm lg:hidden motion-safe:animate-fade"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        />
      )}
      <aside
        inert={locked}
        ref={sidebar}
        aria-label="Workspace"
        className={
          'fixed inset-y-3 left-3 z-40 flex max-w-[88vw] flex-col overflow-hidden rounded-[25px] border border-black/[.07] bg-white shadow-sm motion-safe:transition-[transform,width,visibility] motion-safe:duration-200 ' +
          (small ? 'w-20 ' : 'w-[246px] ') +
          (mobile ? '' : 'max-lg:invisible max-lg:-translate-x-[110%]')
        }
      >
        <div className="flex h-[64px] shrink-0 items-center gap-2.5 border-b border-stone-100 px-5">
          <div className="relative grid size-9 shrink-0 place-items-center rounded-[11px] bg-[var(--brand)] font-display text-2xl font-extrabold text-[var(--ink)]">
            C<i className="absolute right-1 top-1 size-1.5 rounded-full bg-[var(--brand2)]" />
          </div>
          {!small && (
            <div>
              <b className="font-display text-lg font-extrabold leading-none tracking-tight">CohortOS</b>
              <span className="block text-[10px] font-semibold tracking-[.16em] text-zinc-500">
                ACADEMY OS
              </span>
            </div>
          )}
          <button className="ml-auto lg:hidden" aria-label="Close menu" onClick={() => setMobile(false)}>
            <X size={20} />
          </button>
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
          {role !== 'STAFF' && (
            <>
              {!small ? <p className={label}>Overview</p> : <div className="h-4" />}
              {item('Overview')}
            </>
          )}
          {!small && (
            <p className={label}>
              {role === 'PLATFORM' ? 'Management' : role === 'STAFF' ? 'Admissions' : 'Academics'}
            </p>
          )}
          {links
            .filter((t) => t !== 'Overview' && t !== 'Settings' && t !== 'Staff' && t !== 'Fees')
            .map(item)}
          {(admin || role === 'PLATFORM') && (
            <>
              {!small && <p className={label}>Management</p>}
              {admin && item('Fees')}
              {admin && item('Staff')}
              {item('Settings')}
            </>
          )}
        </nav>
        <div className="hidden shrink-0 items-center border-t p-3 text-sm text-zinc-600 lg:flex">
          <button
            className="flex items-center gap-3 rounded-xl p-3 hover:bg-stone-100 max-lg:hidden"
            aria-label={small ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setCompact(!compact)}
          >
            <PanelLeft size={17} />
            {!small && 'Collapse'}
          </button>
        </div>
      </aside>
      <main
        inert={mobile}
        className={
          'min-w-0 lg:motion-safe:transition-[margin-left] lg:motion-safe:duration-200 ' +
          (small ? 'lg:ml-[92px]' : 'lg:ml-[258px]')
        }
      >
        <header
          inert={locked}
          className="sticky top-2 z-20 flex min-h-[58px] max-md:flex-wrap items-center gap-2 rounded-[20px] border border-black/[.075] bg-white px-2 py-2 shadow-sm lg:top-3 sm:gap-3"
        >
          <button
            ref={trigger}
            className="p-2 lg:hidden"
            onClick={() => setMobile(true)}
            aria-label="Menu"
          >
            <Menu size={20} />
          </button>
          {search}
          {(admin || role === 'FACULTY') && (
            <CreditLink key={brand.id + role} open={() => go('Exams')} />
          )}
          <div className="ml-auto hidden max-w-[16vw] items-center gap-2 rounded-xl bg-[#f7f7f5] px-3 py-2.5 text-xs font-medium xl:flex">
            {brand.logoUrl ? (
              <img
                src={brand.logoUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="size-5 object-contain"
              />
            ) : (
              <Building2 size={15} className="shrink-0" />
            )}
            <span className="truncate">{brand.displayName}</span>
          </div>
          {session.user.canAdmit && (
            <button
              aria-label="Register student"
              onClick={() => create('student')}
              className="flex shrink-0 items-center gap-2 rounded-[13px] bg-[var(--brand)] px-3 py-3 text-xs font-semibold text-[var(--ink)] shadow-sm transition hover:brightness-95 sm:px-4 sm:text-[13px]"
            >
              <Plus size={16} />
              <span className="max-[400px]:hidden">Register student</span>
              <span className="min-[401px]:hidden">Student</span>
            </button>
          )}
          {(role === 'STUDENT' || role === 'PARENT') && (
            <ExamBell
              key={role + brand.id + publicId}
              scheduleSeen={tab === 'Exams'}
              onScheduleUnread={setScheduleUnread}
              openTimetable={(date, child) => navigate('Timetable', `notice:${date}:${child ?? ''}:${Date.now()}`)}
              go={(target, testResult) =>
                navigate(testResult ? 'Results' : 'Exams', target + '@' + Date.now())
              }
            />
          )}
          {admin && <DiscountBell academyId={brand.id} openFees={() => navigate('Fees')} />}
          <button
            aria-label="Refresh"
            title="Refresh"
            disabled={loading}
            className="rounded-xl p-2 text-zinc-600 hover:bg-stone-100"
            onClick={async () => {
              setLoading(true);
              try {
                await refresh();
                window.dispatchEvent(new Event('credits-changed'));
              } catch {
                toast.error('Unable to refresh workspace');
              } finally {
                setLoading(false);
              }
            }}
          >
            <RefreshCw size={17} className={loading ? 'motion-safe:animate-spin' : ''} />
          </button>
          <div ref={profileMenuRef} className="relative min-w-0 border-l pl-2">
          <button
            ref={profileTriggerRef}
            aria-label={`${name}, account menu`}
            aria-expanded={profileMenu}
            aria-controls="account-menu"
            onClick={() => setProfileMenu(open => !open)}
            className="flex min-h-10 min-w-0 items-center gap-2 rounded-xl px-1 text-left hover:bg-stone-100 sm:pr-2"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--brand2)] text-xs font-bold text-[var(--ink2)]">
              {name
                .split(' ')
                .slice(0, 2)
                .map((n) => n[0])
                .join('')
                .toUpperCase()}
            </span>
            <div className="hidden max-w-40 text-xs lg:block">
              <b className="block truncate">{name}</b>
              <span className="text-[11px] text-zinc-500" title={publicId ?? ''}>
                {admin ? 'Super Admin' : roles[role]}
              </span>
            </div>
            <ChevronDown size={15} className={'shrink-0 text-slate-500 transition-transform ' + (profileMenu ? 'rotate-180' : '')} />
          </button>
          {profileMenu && <div id="account-menu" role="group" aria-label="Account actions" className="absolute right-0 top-[calc(100%+8px)] z-50 w-56 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/10">
            <div className="border-b border-slate-100 px-3 py-2 lg:hidden"><b className="block truncate text-sm">{name}</b><span className="text-xs text-slate-500">{admin ? 'Super Admin' : roles[role]}</span></div>
            <button type="button" onClick={() => { setProfileMenu(false); navigate('Profile'); }} className="flex min-h-10 w-full items-center gap-2 rounded-xl px-3 text-left text-sm font-medium hover:bg-slate-50 focus-visible:bg-slate-50"><UserRound size={17} />My profile</button>
            <div className="my-1 border-t border-slate-100" />
            <button type="button" onClick={() => { setProfileMenu(false); logout(); }} className="flex min-h-10 w-full items-center gap-2 rounded-xl px-3 text-left text-sm font-medium text-rose-700 hover:bg-rose-50 focus-visible:bg-rose-50"><LogOut size={17} />Sign out</button>
          </div>}
          </div>
        </header>
        <div className="px-1 pt-2 lg:px-4 xl:pt-8">
          <div className="mb-3 mt-2 flex items-center justify-between gap-2 text-xs text-zinc-600 xl:hidden">
            <span className="truncate">{brand.displayName}</span>
            <span className="shrink-0">{publicId}</span>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
