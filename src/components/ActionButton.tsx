'use client';

import { useRef, useState } from 'react';

type ActionButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  loadingText?: string;
};

/** Button that ignores repeat clicks while an async handler is running. */
export default function ActionButton({
  onClick,
  disabled,
  loading: loadingProp,
  loadingText,
  children,
  type = 'button',
  ...props
}: ActionButtonProps) {
  const lockRef = useRef(false);
  const [internalLoading, setInternalLoading] = useState(false);
  const loading = loadingProp ?? internalLoading;

  const handleClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled || loading || lockRef.current) return;
    if (!onClick) return;

    const result = onClick(e) as unknown;
    if (result && typeof (result as Promise<unknown>).then === 'function') {
      lockRef.current = true;
      setInternalLoading(true);
      try {
        await result;
      } finally {
        lockRef.current = false;
        setInternalLoading(false);
      }
    }
  };

  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      onClick={handleClick}
    >
      {loading && loadingText ? loadingText : children}
    </button>
  );
}
