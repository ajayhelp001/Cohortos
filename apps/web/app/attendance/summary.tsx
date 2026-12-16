import { labels, totals, type Slot, type Status } from './model';
export function Summary({ values }: { values: Status[] }) {
  const t = totals(values);
  return (
    <div className="my-4 rounded-xl bg-slate-50 p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>{t.percent === null ? 'No marks yet' : t.percent + '% present'}</strong>
        <span className="text-xs text-slate-600">
          {t.present} present · {t.absent} absent · {t.pending} pending
        </span>
      </div>
      <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-slate-200">
        {[t.present, t.absent].map((n, i) => (
          <div
            key={i}
            className={i ? 'bg-rose-400' : 'bg-[var(--brand)]'}
            style={{ width: (100 * n) / (values.length || 1) + '%' }}
          />
        ))}
      </div>
    </div>
  );
}
export function FamilyDay({ classes }: { classes: Slot[] }) {
  const students = new Map(classes.flatMap((c) => c.rows.map((r) => [r.id, r] as const)));
  return (
    <>
      {Array.from(students.values()).map((child) => {
        const sessions = classes.flatMap((c) =>
          c.rows.filter((r) => r.id === child.id).map((r) => ({ ...c, status: r.status })),
        );
        return (
          <section key={child.id} className="mt-5 break-words border-t pt-4">
            <h3 className="font-semibold">
              {child.name} · {child.code}
            </h3>
            <Summary values={sessions.map((c) => c.status)} />
            {sessions.map((c) => (
              <div key={c.id} className="flex flex-wrap justify-between gap-2 border-b py-3 text-sm">
                <div className="min-w-0">
                  <b>{c.subject}</b>
                  <p className="text-xs text-slate-500">
                    {c.start} – {c.end} · {c.batch}
                  </p>
                </div>
                <span
                  className={
                    c.status === 'ABSENT'
                      ? 'text-rose-700'
                      : c.status === 'PRESENT'
                        ? 'text-emerald-700'
                        : 'text-slate-500'
                  }
                >
                  {labels[c.status]}
                </span>
              </div>
            ))}
          </section>
        );
      })}
    </>
  );
}
