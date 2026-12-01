import React from 'react';
import { Pencil, Save, X, RefreshCw } from 'lucide-react';

const base = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '8px 16px',
  borderRadius: '10px',
  fontWeight: 700,
  fontSize: '0.85rem',
  border: '1px solid transparent',
};

/**
 * Edit / Save / Cancel buttons for a settings card. Fields stay read-only until Edit is clicked.
 * Save is light red while nothing has changed (or the form is invalid) and solid red once it can be saved.
 */
export default function EditControls({ editing, onEdit, onCancel, canSave, isSaving, onSave, disabled = false }) {
  if (!editing) {
    return (
      <button
        type="button"
        onClick={onEdit}
        disabled={disabled}
        style={{
          ...base,
          background: '#ffffff',
          color: '#dc2626',
          borderColor: '#dc2626',
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.6 : 1,
        }}
      >
        <Pencil size={14} />
        <span>Edit</span>
      </button>
    );
  }

  return (
    <div style={{ display: 'inline-flex', gap: '8px', flexWrap: 'wrap' }}>
      <button
        type={onSave ? 'button' : 'submit'}
        onClick={onSave}
        disabled={!canSave}
        style={{
          ...base,
          background: canSave ? '#dc2626' : '#fca5a5',
          color: '#ffffff',
          cursor: canSave ? 'pointer' : 'not-allowed',
          boxShadow: canSave ? '0 4px 10px rgba(220,38,38,0.28)' : 'none',
        }}
      >
        {isSaving ? <RefreshCw size={14} className="spin-anim" /> : <Save size={14} />}
        <span>{isSaving ? 'Saving...' : 'Save'}</span>
      </button>
      <button
        type="button"
        onClick={onCancel}
        disabled={isSaving}
        style={{ ...base, background: '#f1f5f9', color: '#475569', borderColor: '#e2e8f0', cursor: 'pointer' }}
      >
        <X size={14} />
        <span>Cancel</span>
      </button>
    </div>
  );
}

// Wrap a card's inputs: they are disabled (read-only) unless the card is being edited
export function ReadOnlyFieldset({ editing, children }) {
  return (
    <fieldset
      disabled={!editing}
      className={editing ? 'settings-fieldset editing' : 'settings-fieldset'}
      style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}
    >
      {children}
    </fieldset>
  );
}
