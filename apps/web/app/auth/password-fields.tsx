'use client';

import { useState } from 'react';
import { Copy, Eye, EyeOff, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Input, Hint, useValidation } from '../shared/feedback';

const field =
  'h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base font-normal outline-none transition focus:border-[var(--brand)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)] aria-[invalid=true]:border-rose-500 sm:text-sm';

export function PasswordFields() {
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [visible, setVisible] = useState(false);
  const { clear } = useValidation();
  function generate() {
    const bytes = crypto.getRandomValues(new Uint8Array(15));
    const value = btoa(String.fromCharCode(...bytes))
      .replaceAll('+', '-')
      .replaceAll('/', '_');
    setPassword(value);
    setRepeat(value);
    clear('password');
    clear('repeat');
    toast.success('Password generated. Save it in your password manager.');
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(password);
      toast.success('Password copied');
    } catch {
      toast.error('Clipboard unavailable. Use Show password to copy manually.');
    }
  }
  return (
    <div className="grid min-w-0 grid-cols-1 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <label htmlFor="new-password" className="font-medium">
          New password
        </label>
        <button
          type="button"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg text-sm font-semibold text-[var(--brand)]"
          onClick={generate}
        >
          <RefreshCw size={15} />
          Generate password
        </button>
      </div>
      <div className="relative min-w-0">
        <Input
          id="new-password"
          className={field + ' pr-[5.5rem]'}
          type={visible ? 'text' : 'password'}
          name="password"
          autoComplete="new-password"
          required
          minLength={12}
          maxLength={128}
          value={password}
          placeholder="Create a password with at least 12 characters"
          onChange={(e) => setPassword(e.target.value)}
        />
        <div className="absolute inset-y-0 right-0 flex items-center text-slate-600">
          <button
            type="button"
            aria-label={visible ? 'Hide password' : 'Show password'}
            onClick={() => setVisible(!visible)}
            className="grid size-10 place-items-center rounded-lg"
          >
            {visible ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
          <button
            type="button"
            disabled={!password}
            aria-label="Copy password"
            onClick={copy}
            className="grid size-10 place-items-center rounded-lg"
          >
            <Copy size={16} />
          </button>
        </div>
      </div>
      <Hint name="password" />
      <p className="text-xs text-slate-600">
        Use at least 12 characters. Save your password before continuing.
      </p>
      <label className="grid gap-2 font-medium">
        Confirm password
        <Input
          className={field}
          type={visible ? 'text' : 'password'}
          name="repeat"
          required
          autoComplete="new-password"
          maxLength={128}
          value={repeat}
          placeholder="Re-enter your password"
          onChange={(e) => setRepeat(e.target.value)}
        />
      </label>
      <Hint name="repeat" />
    </div>
  );
}
