'use client';
import { useEffect, useRef, useState } from 'react';
import { Bell, Eye } from 'lucide-react';
import { toast } from 'sonner';
import { DiscountReview, getDiscountRequests, pendingDiscounts, type DiscountRequest } from '../tuition/discount-requests';
import { money } from '../tuition/installment';

export function DiscountBell({ academyId, openFees }: { academyId: string; openFees: () => void }) {
  const [items, setItems] = useState<DiscountRequest[]>([]);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<DiscountRequest>();
  const [failed, setFailed] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const seen = useRef<Set<string> | null>(null);
  const key = 'discount-notices-seen:' + academyId;
  useEffect(() => {
    try { seen.current = new Set(JSON.parse(sessionStorage.getItem(key) ?? '[]') as string[]); }
    catch { seen.current = new Set(); }
    let active = true;
    async function load() {
      if (document.hidden) return;
      try {
        const rows = pendingDiscounts(await getDiscountRequests());
        if (!active) return;
        setItems(rows);
        setFailed(false);
        const fresh = rows.find(row => !seen.current?.has(row.id));
        if (fresh) {
          for (const row of rows) seen.current?.add(row.id);
          try { sessionStorage.setItem(key, JSON.stringify([...seen.current!].slice(-100))); } catch { /* Bell still works without storage. */ }
          setSelected(current => current ?? fresh);
          toast.info('New discount approval request', { description: `${fresh.requestedBy} requested ${money(fresh.discountPaise)}.` });
        }
      } catch { if (active) setFailed(true); }
    }
    void load();
    const timer = window.setInterval(load, 15000);
    document.addEventListener('visibilitychange', load);
    window.addEventListener('discount-requests-changed', load);
    return () => { active = false; window.clearInterval(timer); document.removeEventListener('visibilitychange', load); window.removeEventListener('discount-requests-changed', load); };
  }, [key]);
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) { if (!root.current?.contains(event.target as Node)) setOpen(false); }
    function escape(event: KeyboardEvent) { if (event.key === 'Escape') setOpen(false); }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [open]);
  return <div className="relative shrink-0" ref={root}>
    <button type="button" aria-label={`Discount requests, ${items.length} pending`} aria-expanded={open} onClick={() => setOpen(value => !value)} className="relative grid size-10 place-items-center rounded-xl text-slate-700 hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-[var(--brand)]">
      <Bell size={19} />{items.length > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-[var(--brand)] px-1 text-[10px] font-bold leading-5 text-[var(--ink)] ring-2 ring-white">{items.length > 99 ? '99+' : items.length}</span>}
    </button>
    {open && <section aria-label="Discount notifications" className="fixed inset-x-3 top-20 z-50 max-h-[65dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[360px]">
      <div className="flex items-center justify-between border-b p-4"><h2 className="font-semibold">Discount requests</h2><span className="text-xs text-slate-600">{items.length} pending</span></div>
      {failed && <p role="alert" className="p-4 text-sm text-rose-700">Unable to refresh requests.</p>}
      {!items.length && !failed && <p className="p-4 text-sm text-slate-600">No approval requests right now.</p>}
      <div className="divide-y">{items.map(row => <button key={row.id} type="button" onClick={() => { setOpen(false); setSelected(row); }} className="flex w-full items-start gap-3 p-4 text-left text-sm hover:bg-slate-50"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[color-mix(in_srgb,var(--brand)_10%,white)] text-[var(--brand)]"><Eye size={16} /></span><span className="min-w-0"><strong className="block">{money(row.discountPaise)} discount requested</strong><span className="block break-words text-slate-600">{row.requestedBy} · {row.reason}</span></span></button>)}</div>
      <button type="button" onClick={() => { setOpen(false); openFees(); }} className="w-full border-t p-3 text-center text-sm font-semibold text-[var(--brand)] hover:bg-slate-50">View fee register</button>
    </section>}
    {selected && <DiscountReview request={selected} batch={selected.batchName} close={() => setSelected(undefined)} decided={() => { setSelected(undefined); setItems(old => old.filter(row => row.id !== selected.id)); }} />}
  </div>;
}
