import type { Prisma } from '@prisma/client';

export const todayIST = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
export const weekday = (date: string) => new Date(date).getUTCDay();
export function shift(date: string, days: number) {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function nearestFreeTimes(
  startTime: string,
  endTime: string,
  bookings: { startTime: string; endTime: string }[],
  after?: string,
) {
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  const clock = (value: number) =>
    String(Math.floor(value / 60)).padStart(2, '0') + ':' + String(value % 60).padStart(2, '0');
  const requested = minutes(startTime);
  const duration = minutes(endTime) - requested;
  const close = 21 * 60;
  let freeFrom = Math.max(7 * 60, after ? minutes(after) + 1 : 0);
  const starts: number[] = [];
  for (const booking of [...bookings, { startTime: '21:00', endTime: '21:00' }].sort((a, b) =>
    a.startTime.localeCompare(b.startTime),
  )) {
    const latest = Math.min(close, minutes(booking.startTime)) - duration;
    if (latest >= freeFrom) starts.push(Math.min(latest, Math.max(freeFrom, requested)));
    freeFrom = Math.max(freeFrom, minutes(booking.endTime));
  }
  return starts
    .sort((a, b) => Math.abs(a - requested) - Math.abs(b - requested) || a - b)
    .slice(0, 3)
    .map((start) => ({ startTime: clock(start), endTime: clock(start + duration) }));
}
// Serialize timetable checks and assignment withdrawal within this academy only.
export async function lockCalendar(tx: Prisma.TransactionClient, tenantId: string) {
  await tx.$queryRaw`SELECT id FROM Tenant WHERE id=${tenantId} FOR UPDATE`;
}
