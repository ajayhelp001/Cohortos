export type Status = 'PRESENT' | 'ABSENT' | 'PENDING';
export type Entry = {
  id: string;
  code: string;
  name: string;
  status: Status;
  version: number;
  history: { status: Status; source: string; by: string; reason?: string; at: string }[];
};
export type Slot = {
  id: string;
  start: string;
  end: string;
  batch: string;
  subject: string;
  started: boolean;
  rows: Entry[];
};
export type Day = { date: string; holiday?: string; family: boolean; classes: Slot[] };
export type Changes = Record<string, { status: Status; source: 'MANUAL' | 'FILE' }>;
export const labels = { PRESENT: 'Present', ABSENT: 'Absent', PENDING: 'Pending' };
export function totals(values: Status[]) {
  const present = values.filter((v) => v === 'PRESENT').length;
  const absent = values.filter((v) => v === 'ABSENT').length;
  const marked = present + absent;
  return {
    present,
    absent,
    pending: values.length - marked,
    percent: marked ? Math.round((100 * present) / marked) : null,
  };
}
