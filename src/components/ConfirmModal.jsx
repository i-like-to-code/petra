import { AlertTriangle, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';

export default function ConfirmModal({
  isOpen,
  title = null,
  itemName = null,
  confirmText = 'Yes',
  cancelText = 'Cancel',
  variant = 'danger', // 'danger' | 'warning'
  isLoading = false,
  showReasonInput = false,
  reasonLabel = 'Cancellation Reason (Optional)',
  reasonPlaceholder = 'Enter reason...',
  onConfirm,
  onClose,
}) {
  const [reasonValue, setReasonValue] = useState('');

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setReasonValue('');
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Format question dynamically with the brand / cement name (e.g. ACC, Chettinad Cement, etc.)
  let questionText = title;
  if (!questionText || questionText.includes('Delete Brand Partner') || questionText.includes('Delete Technical Category') || questionText.includes('Delete Cement Formulation') || questionText.includes('Remove Cement Product')) {
    questionText = itemName ? `Are you sure you want to delete ${itemName}?` : 'Are you sure you want to delete?';
  } else if (itemName && !questionText.includes(itemName) && !questionText.toLowerCase().includes('are you sure')) {
    questionText = `Are you sure you want to delete ${itemName}?`;
  }

  const handleCancelClick = (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    setReasonValue('');
    onClose?.();
  };

  const handleConfirmClick = async (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    const cleanedReason = reasonValue.trim();
    try {
      if (onConfirm) {
        await onConfirm(cleanedReason);
      }
    } finally {
      setReasonValue('');
      onClose?.();
    }
  };

  return (
    <div
      className="confirm-modal-overlay"
      onClick={handleCancelClick}
    >
      <div
        className="confirm-modal-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
      >
        {/* Top close button */}
        <button
          type="button"
          onClick={handleCancelClick}
          className="confirm-modal-close"
          aria-label="Close dialog"
        >
          <X size={16} />
        </button>

        {/* Center Icon */}
        <div className={`confirm-icon-bubble ${variant}`}>
          {variant === 'danger' ? <Trash2 size={24} /> : <AlertTriangle size={24} />}
        </div>

        {/* Dynamic Title with Brand / Cement Name */}
        <h3 id="confirm-modal-title" className="confirm-title">
          {questionText}
        </h3>

        {showReasonInput && (
          <div style={{ width: '100%', textAlign: 'left', marginTop: '4px', marginBottom: '16px' }}>
            <label
              htmlFor="confirm-modal-reason"
              style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#475569', marginBottom: '6px' }}
            >
              {reasonLabel}
            </label>
            <textarea
              id="confirm-modal-reason"
              rows={2}
              value={reasonValue}
              onChange={(e) => setReasonValue(e.target.value)}
              placeholder={reasonPlaceholder}
              maxLength={300}
              disabled={isLoading}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                borderRadius: '10px',
                border: '1px solid #cbd5e1',
                padding: '9px 11px',
                fontSize: '0.84rem',
                fontFamily: 'inherit',
                color: '#0f172a',
                resize: 'vertical',
              }}
            />
          </div>
        )}

        {/* Actions (Cancel / Yes only) */}
        <div className="confirm-actions">
          <button
            type="button"
            className="confirm-btn-cancel"
            onClick={handleCancelClick}
            disabled={isLoading}
          >
            {cancelText}
          </button>
          <button
            type="button"
            className={`confirm-btn-action ${variant}`}
            onClick={handleConfirmClick}
            disabled={isLoading}
          >
            <span>{isLoading ? 'Processing...' : confirmText}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
