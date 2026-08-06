'use client';

import { useState } from 'react';
import { formatNumericDisplay, parseNumericInput, stripLeadingZeros } from '@/lib/numberInput';

type NumberInputProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'type' | 'value' | 'onChange' | 'inputMode'
> & {
  value: number;
  onChange: (value: number) => void;
  integer?: boolean;
};

export default function NumberInput({
  value,
  onChange,
  integer = false,
  onBlur,
  onFocus,
  className,
  ...props
}: NumberInputProps) {
  const [text, setText] = useState<string | null>(null);

  const display = text !== null ? text : formatNumericDisplay(value, integer);

  const handleChange = (raw: string) => {
    const pattern = integer ? /^\d*$/ : /^\d*\.?\d*$/;
    if (raw !== '' && !pattern.test(raw)) return;
    const normalized = raw === '' ? '' : stripLeadingZeros(raw);
    setText(normalized);
    onChange(normalized === '' ? 0 : parseNumericInput(normalized, integer));
  };

  return (
    <input
      {...props}
      type="text"
      inputMode={integer ? 'numeric' : 'decimal'}
      className={className}
      value={display}
      onFocus={(e) => {
        setText(formatNumericDisplay(value, integer));
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setText(null);
        onBlur?.(e);
      }}
      onChange={(e) => handleChange(e.target.value)}
    />
  );
}
