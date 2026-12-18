import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

type Marksheet = {
  academy: string;
  series: string;
  student: string;
  batch?: string;
  marks: { title: string; score: number | null; maximum: number }[];
  total: number;
  maximum: number;
};

export async function downloadMarksheet(data: Marksheet) {
  const pdf = await PDFDocument.create();
  pdf.setTitle('Consolidated marksheet');
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const pageSize = 16;
  const pageCount = Math.ceil(data.marks.length / pageSize);
  const navy = rgb(0.08, 0.15, 0.27);
  const muted = rgb(0.31, 0.37, 0.47);
  const pale = rgb(0.955, 0.969, 0.985);
  const border = rgb(0.82, 0.86, 0.91);
  const white = rgb(1, 1, 1);
  const percent = (100 * data.total / data.maximum).toFixed(2);
  for (let offset = 0; offset < data.marks.length; offset += pageSize) {
    const page = pdf.addPage([595, 842]);
    const text = (value: string, x: number, y: number, size = 11, strong = false, color = navy) =>
      page.drawText(value, { x, y, size, font: strong ? bold : font, color });
    function centered(value: string, x: number, y: number, size: number, strong = false, color = navy) {
      const face = strong ? bold : font;
      text(value, x - face.widthOfTextAtSize(value, size) / 2, y, size, strong, color);
    }
    async function label(value: string, y: number, size: number, x: number, width: number, align: CanvasTextAlign = 'left', strong = false) {
      const canvas = document.createElement('canvas');
      canvas.width = width * 3;
      canvas.height = (size + 8) * 3;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Unable to draw marksheet text.');
      ctx.scale(3, 3);
      ctx.font = (strong ? 'bold ' : '') + size + 'px Arial, sans-serif';
      ctx.fillStyle = '#142645';
      ctx.textAlign = align;
      ctx.fillText(value, align === 'center' ? width / 2 : 0, size + 1, width);
      const image = await pdf.embedPng(canvas.toDataURL());
      page.drawImage(image, { x, y: y - 7, width, height: size + 8 });
    }
    page.drawRectangle({ x: 30, y: 32, width: 535, height: 778, borderColor: navy, borderWidth: 1.4 });
    page.drawRectangle({ x: 36, y: 38, width: 523, height: 766, borderColor: border, borderWidth: 0.6 });
    await label(data.academy, 762, 24, 54, 487, 'center', true);
    centered('CONSOLIDATED EXAM MARKSHEET', 297.5, 733, 14, true);
    page.drawLine({ start: { x: 52, y: 715 }, end: { x: 543, y: 715 }, color: navy, thickness: 1 });

    page.drawRectangle({ x: 52, y: 626, width: 491, height: 72, color: pale, borderColor: border, borderWidth: 0.7 });
    text('STUDENT NAME', 65, 680, 8, true, muted);
    text('EXAM SERIES', 307, 680, 8, true, muted);
    await label(data.student, 658, 14, 65, 220, 'left', true);
    await label(data.series, 658, 13, 307, 220, 'left', true);
    if (data.batch) {
      text('BATCH / CLASS', 65, 638, 8, true, muted);
      await label(data.batch, 636, 10, 150, 370);
    }

    const tableTop = 602;
    page.drawRectangle({ x: 52, y: tableTop - 30, width: 491, height: 30, color: navy });
    centered('NO.', 74, 583, 8, true, white);
    text('SUBJECT / PAPER', 101, 583, 9, true, white);
    centered('MAXIMUM', 357, 583, 8, true, white);
    centered('OBTAINED', 431, 583, 8, true, white);
    centered('STATUS', 507, 583, 8, true, white);

    const rows = data.marks.slice(offset, offset + pageSize);
    for (const [index, mark] of rows.entries()) {
      const top = tableTop - 30 - index * 25;
      const y = top - 16;
      page.drawRectangle({ x: 52, y: top - 25, width: 491, height: 25, color: index % 2 ? pale : white, borderColor: border, borderWidth: 0.5 });
      centered(String(offset + index + 1), 74, y, 9);
      await label(mark.title, y, 11, 101, 214);
      centered(String(mark.maximum), 357, y, 10);
      centered(mark.score === null ? '-' : String(mark.score), 431, y, 10, true);
      centered(mark.score === null ? 'Absent' : 'Assessed', 507, y, 9);
    }

    if (offset + rows.length === data.marks.length) {
      const top = tableTop - 30 - rows.length * 25 - 20;
      page.drawRectangle({ x: 52, y: top - 50, width: 491, height: 50, color: pale, borderColor: navy, borderWidth: 0.8 });
      for (const [index, item] of [
        ['TOTAL OBTAINED', String(data.total)],
        ['MAXIMUM MARKS', String(data.maximum)],
        ['PERCENTAGE', percent + '%'],
      ].entries()) {
        const x = 52 + (index + 0.5) * (491 / 3);
        centered(item[0], x, top - 16, 8, true, muted);
        centered(item[1], x, top - 37, 16, true);
      }
      text('Absent papers count as zero in the total.', 52, top - 68, 9, false, muted);
    }
    page.drawLine({ start: { x: 52, y: 82 }, end: { x: 543, y: 82 }, color: border, thickness: 0.7 });
    text('SYSTEM-GENERATED ACADEMIC RECORD', 52, 59, 8, true, muted);
    centered('Page ' + (offset / pageSize + 1) + ' of ' + pageCount, 506, 59, 9);
  }
  const blob = new Blob([new Uint8Array(await pdf.save())], { type: 'application/pdf' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = 'consolidated-marksheet.pdf';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
