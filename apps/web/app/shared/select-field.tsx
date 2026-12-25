import { useEffect, useId, useRef, useState } from 'react';
import { Hint, useValidation } from './feedback';
import { Check, ChevronDown } from 'lucide-react';

type Option = { value: string; label: string };

export function SelectField({
  name,
  label,
  options,
  placeholder,
  onValueChange,
  defaultValue,
  required = false,
  hideLabel = false,
}: {
  name: string;
  label: string;
  options: Option[];
  placeholder?: string;
  onValueChange?: (value: string) => void;
  defaultValue?: string;
  required?: boolean;
  hideLabel?: boolean;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const initial = placeholder ? '' : (options[0]?.value ?? '');
  const [value, setValue] = useState(defaultValue ?? initial);
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  function closeMenu() {
    if (open) setClosing(true);
  }
  useEffect(() => {
    if (!closing) return;
    let cancelled = false;
    function finish() {
      if (!cancelled) {
        setOpen(false);
        setClosing(false);
      }
    }
    const exit = list.current
      ?.getAnimations()
      .find((a) => a instanceof CSSAnimation && a.animationName === 'fold');
    if (exit) exit.finished.then(finish, finish);
    else finish();
    return () => {
      cancelled = true;
    };
  }, [closing]);
  const [active, setActive] = useState(0);
  const { errors, clear } = useValidation();
  const invalid = !!errors[name];
  const selected = options.findIndex((o) => o.value === value);

  useEffect(() => {
    const form = trigger.current?.form;
    const reset = () => {
      setValue(initial);
      setOpen(false);
    };
    form?.addEventListener('reset', reset);
    return () => form?.removeEventListener('reset', reset);
  }, [initial]);

  useEffect(() => {
    if (!open) return;
    const menu = list.current!,
      button = trigger.current!;
    function position() {
      const rect = button.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom - 14;
      const above = rect.top - 14;
      const footer = button.closest('dialog')?.querySelector('footer');
      const coversActions = footer && footer.getBoundingClientRect().top - rect.bottom < 64;
      const up =
        above > 64 &&
        (coversActions || (below < Math.min(260, options.length * 46 + 12) && above > below));
      Object.assign(menu.style, {
        transformOrigin: up ? 'bottom' : 'top',
        width: rect.width + 'px',
        left: rect.left + 'px',
        maxHeight: Math.max(48, Math.min(260, up ? above : below)) + 'px',
        top: up ? 'auto' : rect.bottom + 6 + 'px',
        bottom: up ? window.innerHeight - rect.top + 6 + 'px' : 'auto',
      });
    }
    function outside(e: PointerEvent) {
      if (!menu.contains(e.target as Node) && !button.contains(e.target as Node)) closeMenu();
    }
    position();
    menu.showPopover();
    window.addEventListener('resize', position);
    document.addEventListener('scroll', position, true);
    document.addEventListener('pointerdown', outside, true);
    return () => {
      menu.hidePopover();
      window.removeEventListener('resize', position);
      document.removeEventListener('scroll', position, true);
      document.removeEventListener('pointerdown', outside, true);
    };
  }, [open, options.length]);

  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  function choose(index: number) {
    if (!options[index]) return;
    setValue(options[index].value);
    onValueChange?.(options[index].value);
    clear(name);
    closeMenu();
    trigger.current?.focus({ preventScroll: true });
  }
  function toggle() {
    setActive(Math.max(0, selected));
    if (open) closeMenu();
    else setOpen(true);
  }

  return (
    <div className="relative grid min-w-0 gap-1.5 text-sm font-medium text-slate-700">
      <label id={id + '-label'} htmlFor={id} className={hideLabel ? 'sr-only' : undefined}>
        {label}
      </label>
      <input
        name={name}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        autoComplete="off"
        value={value}
        onChange={() => {}}
        required={required}
      />
      <button
        type="button"
        ref={trigger}
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={id + '-list'}
        aria-labelledby={id + '-label'}
        aria-required={required}
        aria-invalid={invalid}
        aria-describedby={invalid ? name + '-issue' : undefined}
        aria-activedescendant={open ? id + '-' + active : undefined}
        className="flex h-11 min-w-0 items-center justify-between gap-3 rounded-xl border border-slate-300 bg-white px-3 text-left text-base font-normal shadow-sm focus-visible:!outline-none transition hover:border-slate-400 focus:border-[var(--brand)] focus:ring-4 focus:ring-[color-mix(in_srgb,var(--brand)_12%,transparent)] aria-[invalid=true]:!border-rose-500 aria-[invalid=true]:!ring-rose-100 sm:text-sm"
        onClick={toggle}
        onBlur={closeMenu}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && open) {
            e.preventDefault();
            e.stopPropagation();
            closeMenu();
            return;
          }
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (open) choose(active);
            else toggle();
            return;
          }
          if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
            e.preventDefault();
            setOpen(true);
            if (e.key === 'Home') setActive(0);
            else if (e.key === 'End') setActive(options.length - 1);
            else if (!open) setActive(Math.max(0, selected));
            else
              setActive((i) =>
                Math.max(0, Math.min(options.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))),
              );
          }
        }}
      >
        <span className={selected < 0 ? 'truncate text-slate-500' : 'truncate text-slate-900'}>
          {options[selected]?.label ?? placeholder}
        </span>
        <ChevronDown
          size={18}
          className={
            'shrink-0 motion-safe:transition-transform ' +
            (open && !closing ? 'rotate-180 text-[var(--brand)]' : 'text-slate-500')
          }
        />
      </button>
      <Hint name={name} />
      <div
        ref={list}
        popover="manual"
        id={id + '-list'}
        role="listbox"
        aria-labelledby={id + '-label'}
        onMouseDown={(e) => e.preventDefault()}
        className={
          'fixed m-0 overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white p-1.5 text-sm text-slate-800 shadow-xl shadow-slate-900/15 ' +
          (closing ? 'pointer-events-none motion-safe:animate-fold' : 'motion-safe:animate-dropdown')
        }
      >
        {options.map((o, i) => (
          <div
            key={o.value}
            role="option"
            id={id + '-' + i}
            aria-selected={i === selected}
            data-active={active === i}
            onPointerMove={() => setActive(i)}
            onClick={() => choose(i)}
            className="motion-safe:transition-colors flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 data-[active=true]:bg-[color-mix(in_srgb,var(--brand)_10%,white)] aria-selected:font-semibold"
          >
            <span className="break-words">{o.label}</span>
            {i === selected && <Check className="shrink-0 text-[var(--brand)]" size={17} />}
          </div>
        ))}
      </div>
    </div>
  );
}
