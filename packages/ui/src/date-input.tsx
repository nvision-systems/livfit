'use client';

import * as React from 'react';
import { Calendar } from 'lucide-react';
import { formatDisplayDate } from '@livfit/lib';
import { cn } from '../lib/utils';

export interface DateInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> {
  value: string;
  onChange: (isoDate: string) => void;
  placeholder?: string;
}

/**
 * Zero-dependency date input that displays `dd-MMM-yyyy` (e.g. `26-Dec-2026`)
 * while keeping ISO `YYYY-MM-DD` for state/DB and opening the native calendar picker.
 */
export function DateInput({
  value,
  onChange,
  placeholder = 'dd-MMM-yyyy',
  className,
  disabled,
  id,
  ...props
}: DateInputProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);

  const openPicker = () => {
    if (disabled) return;
    const el = inputRef.current;
    if (!el) return;
    if (typeof el.showPicker === 'function') {
      try {
        el.showPicker();
        return;
      } catch {
        // Fallback to focus for browsers that block programmatic showPicker
      }
    }
    el.focus();
  };

  return (
    <div
      className={cn(
        'relative flex h-10 w-full cursor-pointer items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-within:outline-none focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2',
        disabled && 'cursor-not-allowed opacity-50',
        className
      )}
      onClick={openPicker}
    >
      <span className={cn('truncate tabular-nums', value ? 'text-foreground' : 'text-muted-foreground')}>
        {value ? formatDisplayDate(value) : placeholder}
      </span>
      <Calendar className="ml-2 h-4 w-4 shrink-0 text-muted-foreground" />
      <input
        ref={inputRef}
        id={id}
        type="date"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        {...props}
      />
    </div>
  );
}
