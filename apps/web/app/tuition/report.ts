import { api } from '../shared/request';
export type Row = {
  id: string | null;
  version: number | null;
  studentId: string;
  name: string;
  code: string;
  batch: string;
  status: string;
  due: string | null;
  scheduled: number;
  paid: number;
  remaining: number;
  receivedAt: string | null;
};
export type Report = {
  today: string;
  count: number;
  rows: Row[];
  totals: { scheduled: number; paid: number; remaining: number; overdue: number; today: number };
};
export const statuses = {
  all: 'All statuses',
  pending: 'Balance due',
  overdue: 'Overdue',
  today: 'Due today',
  upcoming: 'Upcoming',
  partial: 'Part paid',
  paid: 'Fully paid',
  received: 'Payment received',
  missing: 'No schedule',
};
export const defaults = { q: '', batch: '', status: 'all', from: '', to: '' };
export function getReport(
  filters: typeof defaults,
  page: number,
  view: 'dashboard' | 'list' | 'export',
) {
  return api<Report>(
    'tuition/register?' + new URLSearchParams({ ...filters, page: String(page), view }),
  );
}
export const timestamp = (value: string) =>
  new Date(value).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  });
export async function download(filters: typeof defaults) {
  const [data, papa] = await Promise.all([getReport(filters, 1, 'export'), import('papaparse')]);
  if (!data.rows.length) throw Error('No matching installments to export.');
  const csv = papa.default.unparse(
    data.rows.map((r) => ({
      'Student ID': r.code,
      Student: r.name,
      Batch: r.batch,
      'Due date': r.due || '',
      Status: r.status,
      'Scheduled INR': (r.scheduled / 100).toFixed(2),
      'Received INR': (r.paid / 100).toFixed(2),
      'Remaining INR': (r.remaining / 100).toFixed(2),
      'Overdue INR': (r.status === 'Overdue' ? r.remaining / 100 : 0).toFixed(2),
      'Last payment IST': r.receivedAt ? timestamp(r.receivedAt) : '',
    })),
    { escapeFormulae: /^[\s]*[=+@\-\t\r]/ },
  );
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8;' }));
  link.download = 'fees-' + data.today + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
