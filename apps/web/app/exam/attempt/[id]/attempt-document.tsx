'use client';

import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, LoaderCircle } from 'lucide-react';
import { AttemptPage, type Attempt } from '../../../results/attempt-page';
import type { Paper } from '../../../results/exams';
import { Notice } from '../../../shared/feedback';
import { api } from '../../../shared/request';
import { base, brandTheme } from '../../../shared/theme';
import type { Session } from '../../../shared/types';
import { Brand } from '../../../workspace/brand';
import { subtle } from '../../../students/admission-fields';

export function ExamAttemptDocument({ paperId }: { paperId: string }) {
  const [session, setSession] = useState<Session>();
  const [attempt, setAttempt] = useState<Attempt>();
  const [error, setError] = useState('');
  const close = useCallback(() => window.location.replace('/?view=exams'), []);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const current = await api<Session>('session');
        if (!active) return;
        if (current.user.role !== 'STUDENT') throw Error('Only a student can open a paper attempt.');
        setSession(current);
        const { papers } = await api<{ papers: Paper[] }>('papers');
        if (!active) return;
        const paper = papers.find((item) => item.id === paperId);
        const seat = paper?.seats[0];
        if (!paper || !seat?.deadline || seat.submitted) {
          throw Error('This attempt is unavailable. Open the paper from Exams.');
        }
        // Resume the existing server-side attempt. Its original deadline and saved answers remain authoritative.
        const data = await api<Attempt & { done?: boolean }>('papers/attempt', 'POST', { id: paperId, action: 'start' });
        if (!active) return;
        if (data.done) close();
        else setAttempt({ ...data, id: paper.id, title: paper.title, studentId: seat.studentId });
      } catch (reason) {
        if (active) setError((reason as Error).message);
      }
    }
    void load();
    return () => { active = false; };
  }, [paperId, close]);

  const brand = session?.branding || base;
  return (
    <main className="min-h-svh bg-[#ecebe8] p-3 text-[#121214] sm:p-6" style={brandTheme(brand)}>
      <header className="mx-auto mb-5 flex max-w-5xl flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-4">
        <Brand brand={brand} />
        {session && <span className="text-sm text-slate-600">{session.user.name}</span>}
      </header>
      {attempt ? <AttemptPage attempt={attempt} close={close} /> : (
        <section className="mx-auto max-w-5xl rounded-2xl border bg-white p-5">
          {error ? <>
            <Notice>{error}</Notice>
            <button type="button" className={subtle} onClick={close}><ArrowLeft size={16} className="mr-2 inline" /> Back to exams</button>
          </> : <p role="status" className="flex items-center gap-2"><LoaderCircle className="motion-safe:animate-spin" size={18} /> Loading paper…</p>}
        </section>
      )}
    </main>
  );
}
