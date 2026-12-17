import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { money, receiptCode, type Payment } from './installment';

export async function downloadReceipt(payment: Payment, fields: string[][], color: string) {
  const doc = await PDFDocument.create();
  const code = receiptCode(payment);
  doc.setTitle('Payment receipt ' + code);
  const page = doc.addPage([595, 842]);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.07, 0.11, 0.18),
    muted = rgb(0.33, 0.4, 0.49),
    line = rgb(0.89, 0.91, 0.94);
  const hex = /^#[a-f0-9]{6}$/i.test(color) ? color.slice(1) : '635BDF';
  const channel = (n: number) => parseInt(hex.slice(n, n + 2), 16) / 255;
  const brand = rgb(channel(0), channel(2), channel(4));
  // Render names using browser font shaping for Indian scripts.
  async function name(text: string, y: number, size: number, width: number, right = false) {
    const canvas = document.createElement('canvas');
    canvas.width = width * 4;
    canvas.height = size * 7;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(4, 4);
    ctx.font = 'bold ' + size + 'px Arial, sans-serif';
    ctx.fillStyle = '#121c2e';
    ctx.textAlign = right ? 'right' : 'left';
    ctx.fillText(text, right ? width : 0, size * 1.2, width);
    const img = await doc.embedPng(canvas.toDataURL('image/png'));
    page.drawImage(img, { x: right ? 545 - width : 50, y, width, height: size * 1.75 });
  }
  const text = (value: string, y: number, size = 12, strong = false, right = false, tone = ink) => {
    const font = strong ? bold : regular;
    const safe = value.replace('₹', 'INR ').replace(/[\u00a0\u202f]/g, ' ');
    page.drawText(safe, {
      x: right ? 545 - font.widthOfTextAtSize(safe, size) : 50,
      y,
      font,
      size,
      color: tone,
    });
  };
  page.drawRectangle({ x: 50, y: 791, width: 495, height: 6, color: brand });
  await name(payment.issuer, 730, 23, 495);
  text('PAYMENT RECEIPT', 700, 13, true);
  text(code, 700, 13, true, true);
  page.drawRectangle({ x: 50, y: 594, width: 495, height: 82, color: rgb(0.96, 0.97, 0.99) });
  page.drawRectangle({ x: 50, y: 594, width: 5, height: 82, color: brand });
  page.drawText('AMOUNT RECEIVED', { x: 69, y: 642, size: 10, font: bold, color: muted });
  text(money(payment.paise), 623, 23, true, true);
  page.drawText('Payment confirmed', {
    x: 69,
    y: 616,
    size: 12,
    font: bold,
    color: rgb(0.03, 0.45, 0.29),
  });
  for (const [i, [key, value]] of fields.entries()) {
    const y = 548 - i * 48;
    text(key, y, 12, false, false, muted);
    if (i === 0 || /[^\x20-\x7e₹\u00a0\u202f]/.test(value)) await name(value, y - 7, 13, 310, true);
    else text(value, y, 12, true, true);
    page.drawLine({
      start: { x: 50, y: y - 16 },
      end: { x: 545, y: y - 16 },
      color: line,
      thickness: 1,
    });
  }
  text('Payment ID', 146, 10, true, false, muted);
  text(payment.id, 146, 10, false, true, muted);
  text(
    'This receipt records the amount received for the listed installment.',
    80,
    11,
    false,
    false,
    muted,
  );
  const data = await doc.save();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([new Uint8Array(data)], { type: 'application/pdf' }));
  a.download = code + '.pdf';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
