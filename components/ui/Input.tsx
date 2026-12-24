'use client';

import React, { useId, useState } from 'react';
import { cn } from '@/lib/utils';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      hint,
      className,
      value,
      defaultValue,
      onFocus,
      onBlur,
      id,
      placeholder,
      ...props
    },
    ref
  ) => {
    // The floating label IS the in-field text, so a passed placeholder must
    // never also render inside the field (it used to overlap the label).
    // Surface it as a hint under the field instead.
    const resolvedHint = hint || (placeholder && placeholder.trim() !== '' ? placeholder : undefined);
    const generatedId = useId();
    const inputId = id || generatedId;
    const [focused, setFocused] = useState(false);

    const hasValue =
      value !== undefined ? String(value).length > 0 : Boolean(defaultValue);
    const isFloating = focused || hasValue;

    return (
      <div className="w-full">
        <div className="relative">
          <input
            ref={ref}
            id={inputId}
            value={value}
            defaultValue={defaultValue}
            placeholder=" "
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            className={cn(
              'peer w-full h-13 pt-5 pb-2 px-4 text-[15px] bg-white text-text-primary rounded-xl border transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-royal_purple/15',
              error
                ? 'border-destructive focus:border-destructive'
                : 'border-border-subtle focus:border-royal_purple',
              className
            )}
            {...props}
          />
          <label
            htmlFor={inputId}
            className={cn(
              'absolute left-4 pointer-events-none transition-all duration-200 origin-left',
              isFloating
                ? 'top-2 text-[11px] uppercase tracking-[0.08em] font-medium text-text-secondary'
                : 'top-1/2 -translate-y-1/2 text-[15px] text-text-secondary',
              'peer-focus:top-2 peer-focus:translate-y-0 peer-focus:text-[11px] peer-focus:uppercase peer-focus:tracking-[0.08em] peer-focus:font-medium',
              error ? 'peer-focus:text-destructive' : 'peer-focus:text-royal_purple'
            )}
          >
            {label}
          </label>
        </div>
        {error ? (
          <p className="mt-1.5 text-[12px] text-destructive font-medium">{error}</p>
        ) : resolvedHint ? (
          <p className="mt-1.5 text-[12px] text-text-secondary">{resolvedHint}</p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';
