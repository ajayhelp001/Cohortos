'use client';
import { Plus } from 'lucide-react';
import { type Role } from '../shared/types';
import { roles, type Tab } from './navigation';
export function PageHeader({
  title,
  role,
  admin,
  tab,
  setRecordForm,
}: {
  title: string;
  role: Role;
  admin: boolean;
  tab: Tab;
  setRecordForm: (kind: 'academy' | 'batch' | 'student') => void;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-2 [&>div]:mr-auto max-md:[&>div]:w-full [&_h1]:text-2xl sm:[&_h1]:text-3xl [&_h1]:font-semibold [&_h1]:tracking-tight [&_p]:mt-2 [&_p]:text-sm [&_p]:text-slate-500 max-md:[&_button]:flex-1 max-md:[&_button]:px-2">
      <div>
        {!admin && (
          <span className="text-xs font-semibold uppercase tracking-widest text-slate-500">
            {roles[role].toUpperCase()}
          </span>
        )}
        <h1 className="font-display">{title}</h1>
        <p>
          {tab === 'Fees'
            ? 'Active students · Installment balances and collections in INR'
            : tab === 'Students' && role === 'STUDENT'
              ? 'Your details, fees and academic records.'
              : tab === 'Students' && role === 'PARENT'
                ? 'Profiles and fee records for your linked children.'
                : tab === 'Timetable'
                  ? 'Weekly classes and institute holidays · All times in IST'
                  : tab === 'Inactive students'
                    ? 'Review deactivated students across institutes and restore access.'
                    : tab === 'Academic setup'
                      ? 'Define academic years, organize programs and assign subjects to batches.'
                      : tab === 'Overview'
                        ? 'Your connected academic workspace, at a glance.'
                        : `Manage and review ${tab.toLowerCase()} in your workspace.`}
        </p>
      </div>
      {((role === 'ADMIN' && tab === 'Batches') ||
        (role === 'PLATFORM' && ['Overview', 'Academies'].includes(tab))) && (
        <button
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--ink)] shadow-sm transition hover:brightness-95 disabled:opacity-60"
          onClick={() =>
            setRecordForm(role === 'PLATFORM' ? 'academy' : tab === 'Batches' ? 'batch' : 'student')
          }
        >
          <Plus size={18} />
          {role === 'PLATFORM' ? 'New academy' : tab === 'Batches' ? 'New batch' : 'Register student'}
        </button>
      )}
    </div>
  );
}
