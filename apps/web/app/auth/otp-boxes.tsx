'use client';

import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { Hint } from '../shared/feedback';

export function OtpBoxes({ name = 'otp', label = 'Verification code' }: { name?: string; label?: string }) {
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);

  function fill(start: number, value: string) {
    const incoming = value.replace(/\D/g, '').slice(0, 6 - start);
    if (!incoming) return;
    setDigits(current => {
      const next = [...current];
      for (let i = 0; i < incoming.length; i++) next[start + i] = incoming[i];
      return next;
    });
    boxes.current[Math.min(start + incoming.length, 5)]?.focus();
  }

  function keyDown(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key === 'Backspace') {
      event.preventDefault();
      const target = digits[index] ? index : Math.max(0, index - 1);
      setDigits(current => {
        const next = [...current];
        next[target] = '';
        return next;
      });
      boxes.current[target]?.focus();
    } else if (event.key === 'ArrowLeft' && index > 0) boxes.current[index - 1]?.focus();
    else if (event.key === 'ArrowRight' && index < 5) boxes.current[index + 1]?.focus();
  }

  function paste(event: ClipboardEvent<HTMLInputElement>, index: number) {
    event.preventDefault();
    fill(index, event.clipboardData.getData('text'));
  }

  return (
    <fieldset className="min-w-0" data-otp-name={name}>
      <legend className="mb-2 text-sm font-medium text-slate-900">{label}</legend>
      <div className="grid grid-cols-6 gap-1.5 sm:gap-2" aria-label={label}>
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={node => { boxes.current[index] = node; }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]"
            maxLength={index === 0 ? 6 : 1}
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            aria-label={`${label} digit ${index + 1}`}
            value={digit}
            onChange={event => {
              if (event.target.value) fill(index, event.target.value);
              else setDigits(current => current.map((item, i) => i === index ? '' : item));
            }}
            onKeyDown={event => keyDown(event, index)}
            onPaste={event => paste(event, index)}
            required
            className="h-12 w-full min-w-0 rounded-xl border border-slate-300 bg-white text-center text-lg font-semibold text-slate-900 shadow-sm outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)]"
          />
        ))}
      </div>
      <input type="hidden" name={name} value={digits.join('')} />
      <Hint name={name} />
    </fieldset>
  );
}
