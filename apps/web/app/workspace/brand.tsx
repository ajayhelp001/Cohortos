'use client';
import { Layers } from 'lucide-react';
import { type Branding } from '../shared/types';
export function Brand({ brand }: { brand: Branding }) {
  return (
    <div className="flex min-w-0 items-center gap-3 [&_strong]:block [&_strong]:break-words [&_strong]:text-base [&_strong]:leading-tight [&_small]:text-xs [&_small]:text-slate-500">
      {brand.logoUrl ? (
        <img
          src={brand.logoUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="size-11 shrink-0 rounded-xl object-contain"
        />
      ) : (
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--brand)] text-[var(--ink)]">
          <Layers size={23} />
        </div>
      )}
      <div>
        <strong>{brand.displayName}</strong>
        <small>Intelligent coaching OS</small>
      </div>
    </div>
  );
}
