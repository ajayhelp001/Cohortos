import type { Prisma } from '@prisma/client';

export const todayIST = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
export const weekday = (date: string) => new Date(date).getUTCDay();
export function shift(date: string, days: number) {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
// Serialize timetable checks and assignment withdrawal within this academy only.
export async function lockCalendar(tx: Prisma.TransactionClient, tenantId: string) {
  await tx.$queryRaw`SELECT id FROM Tenant WHERE id=${tenantId} FOR UPDATE`;
}
