'use client';
import { useEffect, useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import {
  Palette,
  BadgeCheck,
  CalendarDays,
  Camera,
  ContactRound,
  Download,
  FileDown,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
  UsersRound,
} from 'lucide-react';
import { toast } from 'sonner';
import { lightness } from '../shared/color';
import { api } from '../shared/request';
import { Notice, ValidatedForm } from '../shared/feedback';
import type { CardColors, Profile, Brand } from './directory';
import { primary, subtle } from './admission-fields';

const width = 1284,
  height = 810;
function image(src?: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    const timer = setTimeout(() => resolve(null), 3000);
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}
function paint(
  data: Profile,
  brand: Brand,
  ink: string,
  back: boolean,
  qr: HTMLCanvasElement,
  photo: HTMLImageElement | null,
  logo: HTMLImageElement | null,
) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const p = canvas.getContext('2d')!,
    name = data.member.user.name,
    id = data.member.identities[0]?.code || data.enrollment;
  const navy = '#152238',
    muted = '#52647b';
  function rect(x: number, y: number, w: number, h: number, color: string, r = 0) {
    p.fillStyle = color;
    p.beginPath();
    p.roundRect(x, y, w, h, r);
    p.fill();
  }
  function line(
    value: string,
    x: number,
    y: number,
    size: number,
    max: number,
    color = navy,
    weight = 600,
  ) {
    p.fillStyle = color;
    p.font = weight + ' ' + size + 'px "Inter Variable", sans-serif';
    p.fillText(value, x, y, max);
  }
  function paragraph(value: string, x: number, y: number, max: number, space: number, size: number) {
    let lines: string[] = [];
    for (; size >= 16; size--) {
      p.font = '600 ' + size + 'px "Inter Variable", sans-serif';
      lines = [];
      let buffer = '';
      for (const ch of value.replace(/\s+/g, ' ')) {
        if (p.measureText(buffer + ch).width > max) {
          const split = buffer.lastIndexOf(' ');
          if (split > buffer.length / 2) {
            lines.push(buffer.slice(0, split));
            buffer = buffer.slice(split + 1);
          } else {
            lines.push(buffer);
            buffer = '';
          }
        }
        buffer += ch;
      }
      if (buffer) lines.push(buffer);
      if (lines.length * size * 1.22 <= space) break;
    }
    const step = Math.min(space / lines.length, size * 1.22);
    lines.forEach((v, i) => line(v.trim(), x, y + i * step, Math.min(size, step), max));
  }
  rect(0, 0, width, height, '#fff');
  // Keep the wave pattern behind the photo, text and opaque QR quiet zone.
  p.save();
  p.beginPath();
  p.rect(0, 191, width, 546);
  p.clip();
  const wash = p.createLinearGradient(0, 191, width, 737);
  wash.addColorStop(0, brand.secondary + '13');
  wash.addColorStop(0.47, '#ffffff');
  wash.addColorStop(1, brand.primary + '12');
  p.fillStyle = wash;
  p.fillRect(0, 191, width, 546);
  const wave = p.createLinearGradient(0, 0, width, 0);
  wave.addColorStop(0, brand.secondary + '36');
  wave.addColorStop(0.42, brand.primary + '0c');
  wave.addColorStop(1, brand.secondary + '38');
  p.strokeStyle = wave;
  p.lineWidth = 2.4;
  for (let i = 0; i < 23; i++) {
    p.beginPath();
    p.moveTo(-40, 385 + i * 19);
    p.bezierCurveTo(340, 880 - i * 12, 745, 220 + i * 26, 1340, 780 - i * 13);
    p.stroke();
  }
  p.strokeStyle = brand.primary + '14';
  for (let i = 0; i < 12; i++) {
    p.beginPath();
    p.arc(1270, 96, 210 + i * 17, 0, Math.PI);
    p.stroke();
  }
  p.restore();
  rect(0, 0, width, 181, brand.primary);
  p.save();
  p.beginPath();
  p.rect(0, 0, width, 181);
  p.clip();
  for (let i = 0; i < 15; i++) {
    p.beginPath();
    p.arc(1180, -150, 200 + i * 19, 0, 2 * Math.PI);
    p.strokeStyle = ink + '20';
    p.lineWidth = 2;
    p.stroke();
  }
  p.restore();
  rect(0, 181, width, 10, brand.secondary);
  rect(54, 39, 100, 100, '#fff', 23);
  if (logo) {
    const scale = 84 / Math.max(logo.width, logo.height);
    p.drawImage(
      logo,
      104 - (logo.width * scale) / 2,
      89 - (logo.height * scale) / 2,
      logo.width * scale,
      logo.height * scale,
    );
  } else {
    p.save();
    p.textAlign = 'center';
    line(brand.displayName.charAt(0).toUpperCase(), 104, 113, 65, 80, navy, 800);
    p.restore();
  }
  line(brand.displayName, 184, 91, 51, 1010, ink, 750);
  line(
    back ? 'STUDENT   /   CONTACT INFORMATION' : 'STUDENT   /   IDENTITY CARD',
    186,
    138,
    25,
    990,
    ink,
  );
  if (!back) {
    rect(54, 242, 358, 444, '#e8edf4', 28);
    if (photo) {
      p.save();
      p.beginPath();
      p.roundRect(60, 248, 346, 432, 23);
      p.clip();
      p.drawImage(photo, 60, 248, 346, 432);
      p.restore();
    } else {
      p.save();
      p.textAlign = 'center';
      line(
        name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((n) => n[0])
          .join('')
          .toUpperCase(),
        233,
        490,
        128,
        285,
        muted,
        750,
      );
      line('PHOTO PENDING', 233, 570, 25, 285, muted);
      p.restore();
    }
    paragraph(name, 463, 309, 765, 140, 63);
    line('STUDENT ID', 465, 462, 26, 730, muted);
    line(id, 463, 520, 46, 760, navy, 750);
    rect(464, 550, 760, 2, '#dce3eb');
    line('BATCH', 465, 602, 25, 320, muted);
    line('PROGRAM', 854, 602, 25, 350, muted);
    paragraph(data.batch.name, 464, 652, 352, 88, 38);
    paragraph(data.batch.program, 854, 652, 365, 88, 38);
  } else {
    line('RESIDENTIAL ADDRESS', 56, 256, 26, 802, muted);
    paragraph(data.address || 'Address not provided', 55, 309, 810, 150, 39);
    rect(931, 238, 296, 296, '#eff2f5', 18);
    p.drawImage(qr, 939, 246, 280, 280);
    const qrCenter = 939 + 280 / 2;
    p.save();
    p.textAlign = 'center';
    line('STUDENT ID', qrCenter, 578, 24, 286, muted);
    line(id, qrCenter, 630, 27, 337);
    p.restore();
    const person = data.cardGuardian ?? data.guardians?.[0]?.member.user;
    const number = (v?: string | null) => (v ? v.replace(/^(\d{5})(\d{5})$/, '$1 $2') : 'Not provided');
    rect(55, 464, 807, 2, '#dce3eb');
    line('GUARDIAN', 55, 513, 25, 790, muted);
    paragraph(person?.name || 'Not recorded', 55, 561, 805, 62, 37);
    line('GUARDIAN MOBILE', 55, 638, 25, 390, muted);
    line('STUDENT MOBILE', 485, 638, 25, 375, muted);
    line(number(person?.mobile), 55, 694, 40, 385, navy, 700);
    line(number(data.member.user.mobile), 485, 694, 40, 375, navy, 700);
  }
  rect(0, 737, width, 73, '#f1f4f8');
  rect(0, 737, 15, 73, brand.secondary);
  line(
    back ? 'If found, please return this card to the academy.' : 'Issued by ' + brand.displayName,
    55,
    784,
    28,
    1160,
    muted,
    550,
  );
  return canvas;
}
function save(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
}
const defaults: CardColors = { cardPrimary: null, cardSecondary: null, cardText: null };
export function IdentityCard({
  data,
  brand,
  edit,
  onColors,
}: {
  data: Profile;
  brand: Brand;
  edit?: () => void;
  onColors: (value: CardColors) => void;
}) {
  const [draft, setDraft] = useState<CardColors>();
  const [saving, setSaving] = useState(false),
    [error, setError] = useState('');
  const colors = draft ?? data.cardColors ?? defaults;
  const header = colors.cardPrimary ?? brand.primary,
    accent = colors.cardSecondary ?? brand.secondary;
  const ink =
    colors.cardText ??
    (colors.cardPrimary
      ? lightness(header) > 0.179
        ? '#000000'
        : '#FFFFFF'
      : (brand.primaryText ?? (lightness(header) > 0.25 ? '#111111' : '#FFFFFF')));
  const ratio =
    (Math.max(lightness(header), lightness(ink)) + 0.05) /
    (Math.min(lightness(header), lightness(ink)) + 0.05);
  async function apply() {
    if (!draft || saving || !edit) return;
    setSaving(true);
    setError('');
    try {
      const saved = await api<CardColors>('students/card-colors', 'POST', draft);
      onColors(saved);
      setDraft(undefined);
      toast.success(
        Object.values(saved).some(Boolean)
          ? 'ID card colors saved for this academy'
          : 'ID cards now use academy branding',
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  const qr = useRef<HTMLCanvasElement>(null);
  const [sides, setSides] = useState<string[]>([]),
    [side, setSide] = useState(0),
    [busy, setBusy] = useState(false);
  const id = data.member.identities[0]?.code || data.enrollment;
  useEffect(() => {
    let active = true;
    setSides([]);
    Promise.all([image(data.photo), image(brand.logoUrl), document.fonts.ready])
      .then(([portrait, logo]) => {
        if (active && qr.current)
          setSides(
            [false, true].map((back) =>
              paint(
                data,
                { ...brand, primary: header, secondary: accent },
                ink,
                back,
                qr.current!,
                portrait,
                logo,
              ).toDataURL('image/png'),
            ),
          );
      })
      .catch(() => {
        if (active) toast.error('Card preview could not load');
      });
    return () => {
      active = false;
    };
  }, [data, brand, header, accent, ink]);
  async function pdf() {
    setBusy(true);
    try {
      const { PDFDocument } = await import('pdf-lib');
      const file = await PDFDocument.create();
      for (const src of sides) {
        const w = (85.6 * 72) / 25.4,
          h = (54 * 72) / 25.4;
        const page = file.addPage([w, h]);
        page.drawImage(await file.embedPng(src), { x: 0, y: 0, width: w, height: h });
      }
      save(await file.saveAsBase64({ dataUri: true }), id + '-both-sides.pdf');
    } catch {
      toast.error('Could not download the ID card. Try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="grid min-w-0 grid-cols-1 content-start gap-4 rounded-3xl border bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-display font-bold">
          <ContactRound size={19} />
          Student ID card
        </h3>
        <div className="flex rounded-xl bg-slate-100 p-1">
          {['Front', 'Back'].map((label, i) => (
            <button
              key={label}
              aria-pressed={side === i}
              className="rounded-lg px-3 py-1.5 text-xs font-semibold transition aria-pressed:bg-white aria-pressed:shadow-sm"
              onClick={() => setSide(i)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <QRCodeCanvas ref={qr} className="hidden" size={280} marginSize={4} value={id} />
      <div className="mx-auto aspect-[1284/810] w-full max-w-[540px] overflow-hidden rounded-2xl border bg-slate-50 shadow-md">
        {sides[side] ? (
          <img
            key={sides[side].slice(-90) + side}
            alt={data.member.user.name + ' · ' + id + ' · ' + (side ? 'Back' : 'Front')}
            className="block w-full motion-safe:animate-reveal"
            src={sides[side]}
          />
        ) : (
          <div
            className="h-full bg-slate-100 motion-safe:animate-pulse"
            role="status"
            aria-label="Preparing card"
          />
        )}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-center">
        {['Front', 'Back'].map((label, i) => (
          <button
            className={subtle + ' inline-flex items-center justify-center gap-1.5'}
            key={label}
            disabled={!sides.length}
            onClick={() => save(sides[i], id + '-' + label.toLowerCase() + '.png')}
          >
            <Download size={15} />
            {label} PNG
          </button>
        ))}
        <button className={primary + ' col-span-2'} disabled={busy || !sides.length} onClick={pdf}>
          <FileDown size={16} />
          {busy ? 'Preparing…' : 'Both sides PDF'}
        </button>
      </div>
      {edit && (
        <div className="grid min-w-0 gap-3">
          <button
            aria-expanded={!!draft}
            className={subtle + ' flex items-center justify-center gap-2'}
            disabled={saving}
            onClick={() => {
              setError('');
              setDraft(draft ? undefined : colors);
            }}
          >
            <Palette size={16} />
            ID card colors
            <span className="flex gap-1" aria-hidden>
              {[header, accent].map((c, i) => (
                <i
                  key={i}
                  className="size-4 rounded-full border border-black/10"
                  style={{ backgroundColor: c }}
                />
              ))}
            </span>
          </button>
          {draft && (
            <ValidatedForm
              className="grid min-w-0 gap-3 rounded-2xl border bg-slate-50 p-4 motion-safe:animate-reveal"
              onSubmit={(e) => {
                e.preventDefault();
                void apply();
              }}
            >
              <p className="text-sm text-slate-600">
                Preview both sides above. Saving applies to all student cards in this academy only.
              </p>
              {(
                [
                  ['cardPrimary', 'Header', header],
                  ['cardSecondary', 'Accent & lines', accent],
                  ['cardText', 'Header text', ink],
                ] as const
              ).map(([key, label, value]) => (
                <div key={key} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <label className="flex flex-wrap items-center gap-2 font-medium">
                    <input
                      type="color"
                      className="h-10 w-12 cursor-pointer rounded-lg border bg-white p-1 focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
                      aria-label={label}
                      value={value}
                      disabled={saving}
                      onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                    />
                    <span>
                      {label}
                      <span className="block font-mono text-xs text-slate-500">
                        {value.toUpperCase()}
                      </span>
                    </span>
                  </label>
                  <button
                    type="button"
                    disabled={saving || !draft[key]}
                    aria-label={'Reset ' + label}
                    className="rounded-lg px-2 py-1 text-xs font-medium underline disabled:text-slate-500 disabled:no-underline"
                    onClick={() => setDraft({ ...draft, [key]: null })}
                  >
                    {draft[key] ? 'Reset' : key === 'cardText' && draft.cardPrimary ? 'Auto' : 'Brand'}
                  </button>
                </div>
              ))}
              {ratio < 4.5 && (
                <Notice warning>Low header contrast. Choose a lighter or darker text color.</Notice>
              )}
              {error && <Notice>{error}</Notice>}
              <button
                type="button"
                disabled={saving}
                className={subtle}
                onClick={() => setDraft(defaults)}
              >
                Use academy colors
              </button>
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  disabled={saving}
                  className={subtle}
                  onClick={() => setDraft(undefined)}
                >
                  Cancel
                </button>
                <button disabled={saving} className={primary}>
                  {saving ? 'Saving?' : 'Save colors'}
                </button>
              </div>
            </ValidatedForm>
          )}
        </div>
      )}
      {edit && !draft && (
        <button
          onClick={edit}
          className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2.5 text-sm font-semibold hover:bg-slate-50"
        >
          <Camera size={16} />
          Edit photo & address
        </button>
      )}
    </article>
  );
}
export function StudentDetails({ data }: { data: Profile }) {
  const student = data.member.user;
  const rows = [
    { label: 'Admission completed by', value: data.admittedBy, Icon: GraduationCap },
    { label: 'Email address', value: student.email, Icon: Mail },
    { label: 'Mobile number', value: student.mobile, Icon: Phone },
    { label: 'Date of birth', value: data.birthDate, Icon: CalendarDays },
    { label: 'Current class', value: data.currentClass, Icon: GraduationCap },
    { label: 'School / college', value: data.schoolName, Icon: GraduationCap },
    { label: 'Target exam', value: data.targetExam ? `${data.targetExam}${data.targetYear ? ` · ${data.targetYear}` : ''}` : undefined, Icon: GraduationCap },
    { label: 'Enrollment', value: data.enrollment, Icon: GraduationCap },
    { label: 'Residential address', value: data.address, Icon: MapPin },
  ];
  return (
    <section className="min-w-0 rounded-3xl border bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display font-bold">Student details</h3>
        <span
          className={
            'rounded-full px-3 py-1 text-xs font-medium ' +
            (student.pending ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800')
          }
        >
          {student.pending ? 'Pending activation' : 'Active'}
        </span>
      </div>
      <div className="my-5 flex items-center gap-3">
        {data.photo ? (
          <img src={data.photo} alt="Student portrait" className="h-16 w-14 rounded-xl object-cover" />
        ) : (
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[var(--brand)] text-2xl font-semibold text-[var(--ink)]">
            {student.name[0]}
          </span>
        )}
        <div className="min-w-0 break-words">
          <h2 className="font-display text-xl font-bold">{student.name}</h2>
          <p className="text-sm text-slate-500">
            {data.batch.name} · {data.batch.program}
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-1 gap-x-4 gap-y-5 border-y py-5 sm:grid-cols-2">
        {rows.map(({ label, value, Icon }) => (
          <div key={label} className="min-w-0 last:col-span-full">
            <dt className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <Icon size={15} />
              {label}
            </dt>
            <dd className="mt-1.5 break-words text-sm font-medium">
              {value || <span className="font-normal text-slate-500">Not provided</span>}
            </dd>
          </div>
        ))}
      </dl>
      <h4 className="mt-5 flex items-center gap-2 text-sm font-semibold">
        <UsersRound size={17} />
        Guardians
      </h4>
      {data.guardians?.map(({ member: m }, i) => (
        <div
          key={i}
          className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-50 p-3"
        >
          <div className="min-w-0 break-words">
            <b className="text-sm">{m.user.name}</b>
            <p className="font-mono text-xs text-slate-500">{m.identities[0]?.code}</p>
          </div>
          <span
            className={
              'inline-flex items-center gap-1 text-xs font-medium ' +
              (m.user.verified ? 'text-emerald-800' : 'text-amber-800')
            }
          >
            {m.user.verified && <BadgeCheck size={14} />}
            {m.user.verified ? 'Mobile verified' : 'Mobile unverified'}
          </span>
        </div>
      ))}
    </section>
  );
}
