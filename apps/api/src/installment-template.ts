import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';

const due = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const date = new Date(value);
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
}, 'Choose a valid due date.');
export const installmentTemplateInput = z.strictObject({ rows: z.array(z.strictObject({
  due,
  percent: z.string().regex(/^(?:0|[1-9]\d?)(?:\.\d{1,2})?$|^100(?:\.0{1,2})?$/, 'Use a percentage up to two decimal places.'),
})).max(24) });
export type TemplateRow = { due: string; shareBps: number };
export function parseTemplate(rows: z.infer<typeof installmentTemplateInput>['rows']): TemplateRow[] {
  const parsed = rows.map(row => ({ due: row.due, shareBps: Math.round(Number(row.percent) * 100) }));
  if (parsed.length && (new Set(parsed.map(row => row.due)).size !== parsed.length ||
    parsed.some(row => row.shareBps <= 0) || parsed.reduce((sum, row) => sum + row.shareBps, 0) !== 10000))
    throw new BadRequestException('Use distinct due dates and percentages totaling exactly 100%.');
  return parsed.sort((a, b) => a.due.localeCompare(b.due));
}
export function allocateTemplate(totalPaise: number, rows: TemplateRow[]) {
  if (!Number.isSafeInteger(totalPaise) || totalPaise <= 0 || rows.length < 1 || rows.length > 24 ||
    rows.reduce((sum, row) => sum + row.shareBps, 0) !== 10000)
    throw new BadRequestException('Installment template is unavailable.');
  let allocated = 0;
  return rows.map((row, index) => {
    const paise = index === rows.length - 1 ? totalPaise - allocated : Math.floor(totalPaise * row.shareBps / 10000);
    if (paise <= 0) throw new BadRequestException('Increase the fee or reduce the installment count.');
    allocated += paise;
    return { due: row.due, amount: (paise / 100).toFixed(2) };
  });
}
