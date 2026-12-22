'use client';
import { useDialogMotion } from '../shared/use-dialog-motion';
import { useEffect, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { type Role, type Data } from '../shared/types';
import { type Tab, menus } from './navigation';
export function QuickMenu({
  navigate,
  create,
  data,
  role,
  allowed,
  canAdmit,
}: {
  data: Data;
  role: Role;
  allowed?: Tab[];
  canAdmit?: boolean;
  navigate: (t: Tab, section?: string, filter?: string) => void;
  create: (kind: 'student' | 'batch') => void;
}) {
  const { dialog, dismiss, motion } = useDialogMotion();
  const [term, setTerm] = useState('');
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'k' &&
        !document.querySelector('dialog[open]')
      ) {
        e.preventDefault();
        dialog.current?.showModal();
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);
  const actions =
    role === 'ADMIN'
      ? [
          { label: 'Register student', run: () => create('student') },
          { label: 'New batch', run: () => create('batch') },
        ]
      : role === 'FACULTY'
        ? [{ label: 'Create paper', run: () => navigate('Exams', 'Create paper') }]
        : role === 'STAFF' && canAdmit
          ? [{ label: 'Register student', run: () => create('student') }]
          : [];
  const visible = allowed ?? menus[role];
  const commands = [
    ...actions,
    ...visible.map((t) => ({ label: t === 'Overview' ? 'Dashboard' : t, run: () => navigate(t) })),
    ...(term.trim()
      ? [
          ...(visible.includes('Students') && role !== 'STAFF' ? (data.students ?? []) : []).map((s) => ({
            label: s.member.user.name + ' · ' + (s.member.identities?.[0]?.code || s.enrollment),
            run: () => navigate('Students', undefined, s.enrollment),
          })),
          ...(visible.includes('Batches') ? (data.batches ?? []) : []).map((b) => ({
            label: b.name + ' · ' + b.program,
            run: () => navigate('Batches', undefined, b.name),
          })),
          ...(data.results ?? []).map((r) => ({
            label: r.exam + ' · ' + r.student.member.user.name,
            run: () => navigate('Results', undefined, r.exam),
          })),
        ]
      : []),
  ].filter((item) => item.label.toLowerCase().includes(term.trim().toLowerCase()));
  return (
    <>
      <button
        className="mr-auto flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-black/[.035] bg-[#f7f7f6] p-2.5 text-[13px] text-zinc-500 hover:bg-stone-100 sm:max-w-[450px] [&_kbd]:ml-auto [&_kbd]:whitespace-nowrap [&_kbd]:rounded [&_kbd]:border [&_kbd]:px-1.5 [&_kbd]:text-[11px] max-md:[&_kbd]:hidden"
        aria-label="Quick actions"
        onClick={() => dialog.current?.showModal()}
      >
        <Search size={16} />
        <span className="truncate max-sm:hidden">
          {role === 'ADMIN' ? 'Search students, batches, results…' : 'Search workspace…'}
        </span>
        <span className="max-[349px]:hidden sm:hidden">Search</span>
        <kbd>Ctrl K</kbd>
      </button>
      <dialog
        ref={dialog}
        className={
          motion +
          'm-auto max-h-[85dvh] w-[min(92vw,460px)] overscroll-contain rounded-2xl p-3 shadow-xl backdrop:bg-slate-950/40 [&>div]:flex [&>div]:items-center [&>div]:gap-3 [&>div]:border-b [&>div]:p-3 [&_input]:min-w-0 [&_input]:flex-1 [&>button]:flex [&>button]:w-full [&>button]:items-center [&>button]:justify-between [&>button]:rounded-lg [&>button]:p-3 [&>button:hover]:bg-slate-100'
        }
        aria-label="Quick actions"
        onCancel={(e) => {
          e.preventDefault();
          dismiss();
        }}
        onClose={() => setTerm('')}
      >
        <div className="mb-2 rounded-xl border border-slate-200 text-slate-500 focus-within:border-[var(--brand)] focus-within:ring-4 focus-within:ring-[color-mix(in_srgb,var(--brand)_10%,transparent)]">
          <Search size={18} />
          <input
            className="w-full bg-white text-base text-slate-900 outline-none placeholder:text-slate-400 sm:text-sm"
            autoFocus
            aria-label="Find action"
            placeholder="Search pages, actions or records"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && commands.length) {
                dismiss(commands[0].run);
              }
            }}
          />
          <button aria-label="Close quick actions" onClick={() => dismiss()}>
            <X size={18} />
          </button>
        </div>
        {commands.slice(0, 20).map((c, i) => (
          <button
            key={i}
            onClick={() => {
              dismiss(c.run);
            }}
          >
            {c.label}
            <ArrowRight size={15} />
          </button>
        ))}
        {!commands.length && (
          <p className="flex flex-col items-center gap-2 py-9 text-center text-sm text-slate-500">
            No matching actions.
          </p>
        )}
      </dialog>
    </>
  );
}
