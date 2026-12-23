'use client';
import { useState } from 'react';
import { Camera, ImagePlus } from 'lucide-react';
import { Notice } from '../shared/feedback';

export function Portrait({ initial, onValueChange }: { initial?: string | null; onValueChange?: () => void }) {
  const [value, setValue] = useState<string | null | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const preview = value === undefined ? initial : value;
  async function choose(file: File) {
    setError('');
    setBusy(true);
    try {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5242880)
        throw Error();
      const bitmap = await createImageBitmap(file);
      try {
        const c = document.createElement('canvas');
        c.width = 360;
        c.height = 450;
        const ctx = c.getContext('2d')!,
          scale = Math.max(c.width / bitmap.width, c.height / bitmap.height);
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(
          bitmap,
          (c.width - bitmap.width * scale) / 2,
          (c.height - bitmap.height * scale) / 2,
          bitmap.width * scale,
          bitmap.height * scale,
        );
        for (const q of [0.91, 0.82, 0.7, 0.55, 0.4]) {
          const url = c.toDataURL('image/jpeg', q);
          if (url.length <= 85000) {
            setValue(url);
            onValueChange?.();
            return;
          }
        }
        throw Error();
      } finally {
        bitmap.close();
      }
    } catch {
      setError('Choose a valid JPG, PNG or WebP photo up to 5 MB.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid gap-2">
      <div className="flex items-center gap-4 rounded-2xl border bg-slate-50 p-3">
        {preview ? (
          <img
            className="h-24 w-[76px] shrink-0 rounded-xl object-cover"
            src={preview}
            alt="Student portrait preview"
          />
        ) : (
          <span className="grid h-24 w-[76px] shrink-0 place-items-center rounded-xl bg-slate-200 text-slate-500">
            <Camera />
          </span>
        )}
        <div className="min-w-0 text-sm">
          <b>Student photo</b>
          <p className="my-1 text-xs text-slate-600">Centered portrait · JPG, PNG or WebP · 5 MB max</p>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border bg-white px-2 py-1.5 text-xs font-semibold focus-within:ring-2 focus-within:ring-[var(--brand)]">
              <ImagePlus size={15} />
              {busy ? 'Preparing…' : preview ? 'Change photo' : 'Upload photo'}
              <input
                className="sr-only"
                type="file"
                aria-label="Student photo"
                disabled={busy}
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void choose(file);
                }}
              />
            </label>
            {preview && (
              <button
                className="text-xs font-medium text-rose-700"
                type="button"
                disabled={busy}
                onClick={() => {
                  setValue(initial ? null : undefined);
                  onValueChange?.();
                  setError('');
                }}
              >
                Remove
              </button>
            )}
          </div>
        </div>
      </div>
      {busy && <input type="hidden" data-photo-busy="true" />}
      {(value !== undefined || initial) && <input type="hidden" name="photo" value={preview ?? ''} />}
      {error && <Notice>{error}</Notice>}
    </div>
  );
}
