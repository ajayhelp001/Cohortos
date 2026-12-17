import { useEffect, useState } from 'react';
import { Coins, Gift, CalendarClock, ChevronRight } from 'lucide-react';
import { api } from '../shared/request';

type CreditInfo = { available: number; balance: number; gift: number | null; enabled: boolean };
const number = (n: number) => n.toLocaleString('en-IN');

export function CreditLink({ open }: { open: () => void }) {
  const [info, setInfo] = useState<CreditInfo>();
  useEffect(() => {
    let current = 0;
    async function update() {
      const id = ++current;
      try {
        const next = await api<CreditInfo>('papers/credits');
        if (id === current) setInfo(next);
      } catch {
        if (id === current) setInfo(undefined);
      }
    }
    update();
    const timer = setInterval(() => {
      if (!document.hidden) update();
    }, 30000);
    window.addEventListener('credits-changed', update);
    window.addEventListener('focus', update);
    return () => {
      current++;
      clearInterval(timer);
      window.removeEventListener('focus', update);
      window.removeEventListener('credits-changed', update);
    };
  }, []);
  if (!info || (!info.enabled && !info.balance && !info.gift)) return null;
  return (
    <button
      type="button"
      onClick={open}
      title="View exam credits"
      className="flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[color-mix(in_srgb,var(--brand)_7%,white)] px-3 py-2 text-xs font-semibold text-zinc-900 transition hover:brightness-95 max-md:order-last max-md:w-full"
    >
      <Coins size={16} />
      <span>{number(info.available)} credits</span>
      {!!info.gift && (
        <span className="flex items-center gap-1 border-l border-black/15 pl-2 text-emerald-800 md:hidden xl:flex">
          <Gift size={14} />
          Gift {number(info.gift)}
        </span>
      )}
      <ChevronRight size={14} />
    </button>
  );
}

export function CreditSummary({ available, balance, gift }: Omit<CreditInfo, 'enabled'>) {
  return (
    <section
      aria-label="Exam credits"
      className="mb-4 grid overflow-hidden rounded-[20px] border border-black/5 bg-white shadow-sm sm:grid-cols-3"
    >
      <div className="bg-[var(--brand)] p-5 text-[var(--ink)]">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Coins size={18} />
          Available credits
        </div>
        <strong className="mt-2 block text-3xl tabular-nums">{number(available)}</strong>
        <p className="mt-1 text-xs">
          {available ? 'Student attempts you can schedule' : 'No seats available for new papers'}
        </p>
      </div>
      <div className="border-b p-5 sm:border-b-0 sm:border-r">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Gift size={18} className="text-emerald-700" />
          Welcome gift
        </div>
        <strong className="mt-2 block text-2xl text-emerald-800">
          {gift ? '+' + number(gift) : 'No gift'}
        </strong>
        <p className="mt-1 text-xs text-slate-600">
          {gift ? 'Free credits already added to your account' : 'No welcome credits issued'}
        </p>
      </div>
      <div className="p-5">
        <div className="flex items-center gap-2 text-sm font-medium">
          <CalendarClock size={18} />
          Reserved for papers
        </div>
        <strong className="mt-2 block text-2xl">{number(balance - available)}</strong>
        <p className="mt-1 text-xs text-slate-600">1 credit per submission, including auto-submit</p>
      </div>
    </section>
  );
}
