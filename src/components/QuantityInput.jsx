import React, { useEffect, useState } from 'react';

export const MAX_QUANTITY = 9999; // sanity cap only; matches the backend and website_cart_items

const clamp = (n) => Math.min(MAX_QUANTITY, Math.max(1, n));

// - [ number ] + ; the number can be typed. `onChange` gets a whole number in
// 1..MAX_QUANTITY, once typing is finished (blur / Enter) or on each step.
export default function QuantityInput({ value, onChange, disabled = false, size = 'md' }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);

  // Reads the input itself rather than `draft`, which may not have re-rendered yet.
  const commit = (raw) => {
    const n = parseInt(raw, 10);
    if (!Number.isFinite(n)) {
      setDraft(String(value));
      return;
    }
    const next = clamp(n);
    setDraft(String(next));
    if (next !== value) onChange(next);
  };

  const step = (delta) => onChange(clamp(value + delta));

  const button = size === 'sm' ? 'w-8 h-8' : 'w-11 h-12';
  const input = size === 'sm' ? 'w-12 h-8 text-sm' : 'w-16 h-12';

  return (
    <div className="inline-flex items-center bg-white border border-gray-200 rounded-xl">
      <button
        type="button"
        onClick={() => step(-1)}
        disabled={disabled || value <= 1}
        className={`${button} text-xl font-bold text-gray-600 hover:text-black disabled:text-gray-300`}
        aria-label="Decrease quantity"
      >
        -
      </button>
      <input
        type="text"
        inputMode="numeric"
        aria-label="Quantity"
        value={draft}
        disabled={disabled}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
        className={`${input} text-center font-bold bg-transparent outline-none focus:ring-2 focus:ring-orange-500 rounded-md`}
      />
      <button
        type="button"
        onClick={() => step(1)}
        disabled={disabled || value >= MAX_QUANTITY}
        className={`${button} text-xl font-bold text-gray-600 hover:text-black disabled:text-gray-300`}
        aria-label="Increase quantity"
      >
        +
      </button>
    </div>
  );
}
