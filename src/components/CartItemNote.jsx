import React, { useEffect, useState } from 'react';

const MAX_NOTE = 300; // matches website_cart_items_note_chk

// "Add a note" on one cart line. Collapsed until used; saves when the box
// loses focus, and says whether it saved.
export default function CartItemNote({ item, onSave, disabled = false }) {
  const [open, setOpen] = useState(Boolean(item.note));
  const [draft, setDraft] = useState(item.note);
  const [state, setState] = useState('idle'); // idle | saving | saved | error

  useEffect(() => {
    if (state !== 'saving') setDraft(item.note);
    // Only resync when the stored note changes, not on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.note]);

  const save = async () => {
    const note = draft.trim();
    if (note === item.note) {
      if (!note) setOpen(false);
      return;
    }
    setState('saving');
    try {
      await onSave(note);
      setState('saved');
      if (!note) setOpen(false);
    } catch {
      setState('error');
    }
  };

  const id = `note-${item.id}`;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={disabled}
        className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-orange-600 disabled:opacity-50"
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536M9 13l6.232-6.232a2.5 2.5 0 113.536 3.536L12.536 16.536 8 18l1-4.536z" /></svg>
        Add a note for this item
      </button>
    );
  }

  return (
    <div className="mt-3">
      <label htmlFor={id} className="sr-only">Note for {item.name}</label>
      <textarea
        id={id}
        rows="2"
        value={draft}
        disabled={disabled}
        autoFocus={!item.note}
        onChange={(e) => { setDraft(e.target.value.slice(0, MAX_NOTE)); setState('idle'); }}
        onBlur={save}
        placeholder="Note for this item, e.g. colour, size or fitting"
        className="w-full text-sm p-2.5 bg-amber-50/60 border border-amber-200 rounded-xl outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white resize-none"
      />
      <div className="flex justify-between text-[11px] mt-0.5" aria-live="polite">
        <span className={state === 'error' ? 'text-red-600' : 'text-gray-400'}>
          {state === 'saving' ? 'Saving...' : state === 'saved' ? 'Note saved' : state === 'error' ? "Couldn't save the note - try again" : 'Saved when you click away'}
        </span>
        <span className="text-gray-400">{draft.length}/{MAX_NOTE}</span>
      </div>
    </div>
  );
}
