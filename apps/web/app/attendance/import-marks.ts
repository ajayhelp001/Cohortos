import type { Entry, Changes } from './model';

export async function previewFile(file: File, students: Entry[]) {
  if (file.size > 1024 * 1024) throw Error('Choose a file up to 1 MB.');
  let rows: unknown[][];
  if (/\.xlsx$/i.test(file.name)) {
    const read = (await import('read-excel-file')).default;
    rows = await read(file);
  } else if (/\.csv$/i.test(file.name)) {
    const result = (await import('papaparse')).default.parse<string[]>(await file.text(), {
      skipEmptyLines: 'greedy',
      delimiter: ',',
    });
    if (result.errors.length) throw Error('Invalid CSV. Check commas and quotes.');
    rows = result.data;
  } else throw Error('Choose a CSV or XLSX file.');
  const clean = (v: unknown) =>
    String(v ?? '')
      .trim()
      .toUpperCase();
  if (rows.shift()?.map(clean).join(',') !== 'STUDENT ID,STATUS')
    throw Error('Use the columns Student ID and Status in that order.');
  if (!rows.length || rows.length > 500) throw Error('Include 1 to 500 student rows.');
  const roster = new Map(students.map((s) => [clean(s.code), s]));
  const seen = new Set<string>();
  const changes: Changes = {};
  const errors: string[] = [];
  rows.forEach((row, i) => {
    const [code, status] = row.map(clean);
    const person = roster.get(code);
    const error =
      row.length !== 2
        ? 'Expected two columns'
        : !person
          ? 'Student ID is outside this class'
          : seen.has(code)
            ? 'Duplicate Student ID'
            : !['PRESENT', 'ABSENT'].includes(status)
              ? 'Use Present or Absent'
              : '';
    if (error || !person) errors.push('Row ' + (i + 2) + ' · ' + error);
    else if (status !== person.status)
      changes[person.id] = { status: status === 'PRESENT' ? 'PRESENT' : 'ABSENT', source: 'FILE' };
    seen.add(code);
  });
  return { changes, errors };
}
