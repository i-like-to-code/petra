import React, { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, ImageIcon } from 'lucide-react';
import adminApi from '../services/api';

const STATUS_STYLE = {
  submitted: { text: 'Waiting for review', color: '#b45309', bg: '#fffbeb', border: '#fde68a' },
  verified: { text: 'Verified', color: '#15803d', bg: '#ecfdf5', border: '#bbf7d0' },
  rejected: { text: 'Rejected', color: '#dc2626', bg: '#fef2f2', border: '#fecaca' },
};

const formatWhen = (value) => {
  const d = value ? new Date(value) : null;
  return d && !isNaN(d.getTime()) ? d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '';
};

/**
 * Payment proof the customer uploaded for an order (transaction ID + screenshot) with Verify / Reject,
 * shown inside the admin order details.
 */
export default function PaymentProofCard({ order, onChanged }) {
  const orderRef = order?.orderNumber || order?.code || order?.id;
  const summary = order?.paymentProof;
  const [proof, setProof] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Refetch when the order or its proof status changes (the list only carries a summary, not the image)
  const statusKey = summary?.status || '';
  const submittedAt = summary?.submittedAt || '';
  useEffect(() => {
    if (!orderRef || !statusKey) {
      setProof(null);
      return undefined;
    }
    let alive = true;
    setLoading(true);
    setError('');
    adminApi.getPaymentProof(orderRef).then((res) => {
      if (!alive) return;
      if (res?.success && res.data) setProof(res.data);
      else setError(res?.message || 'Could not load the payment proof.');
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [orderRef, statusKey, submittedAt]);

  if (!summary) return null;

  const style = STATUS_STYLE[summary.status] || STATUS_STYLE.submitted;
  const canReview = summary.status === 'submitted' && order.orderStatus !== 'cancelled';

  const review = async (action) => {
    let reason = '';
    if (action === 'reject') {
      reason = window.prompt('Reason for rejecting (shown to the customer):', 'Payment not received in the bank account.');
      if (reason === null) return;
    }
    setBusy(true);
    setError('');
    const res = await adminApi.reviewPaymentProof(orderRef, action, reason);
    setBusy(false);
    if (res?.success) {
      if (onChanged) await onChanged();
    } else {
      setError(res?.message || 'Could not update the payment proof.');
    }
  };

  return (
    <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px dashed #cbd5e1' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '8px' }}>
        <span style={{ fontWeight: 800, fontSize: '0.84rem', color: '#0f172a', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <ImageIcon size={14} color="#2563eb" /> Payment proof from customer
        </span>
        <span
          style={{
            fontSize: '0.72rem',
            fontWeight: 800,
            padding: '3px 10px',
            borderRadius: '999px',
            color: style.color,
            background: style.bg,
            border: `1px solid ${style.border}`,
          }}
        >
          {style.text}
        </span>
      </div>

      {loading && <div style={{ fontSize: '0.8rem', color: '#64748b' }}>Loading proof...</div>}

      {proof && (
        <>
          <div className="order-info-row">
            <span className="order-info-label">Transaction ID / UTR:</span>
            <span className="order-info-val" style={{ letterSpacing: '0.5px', wordBreak: 'break-all' }}>{proof.utr}</span>
          </div>
          {!!formatWhen(proof.submittedAt) && (
            <div className="order-info-row">
              <span className="order-info-label">Submitted:</span>
              <span className="order-info-val">{formatWhen(proof.submittedAt)}</span>
            </div>
          )}
          {summary.status === 'rejected' && !!summary.rejectReason && (
            <div className="order-info-row">
              <span className="order-info-label">Reject reason:</span>
              <span className="order-info-val" style={{ color: '#dc2626' }}>{summary.rejectReason}</span>
            </div>
          )}
          {proof.screenshot && (
            <a href={proof.screenshot} target="_blank" rel="noreferrer" title="Open full size">
              <img
                src={proof.screenshot}
                alt="Payment screenshot"
                style={{ width: '100%', maxHeight: '340px', objectFit: 'contain', marginTop: '8px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#f8fafc' }}
              />
            </a>
          )}
        </>
      )}

      {error && <div style={{ fontSize: '0.8rem', color: '#dc2626', fontWeight: 600, marginTop: '6px' }}>{error}</div>}

      {canReview && (
        <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
          <button
            type="button"
            disabled={busy}
            onClick={() => review('verify')}
            className="btn-quick-action"
            style={{ flex: 1, justifyContent: 'center', background: '#10b981', borderColor: '#059669', color: '#fff' }}
          >
            <CheckCircle2 size={14} style={{ marginRight: '6px' }} /> Verify &amp; mark Paid
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => review('reject')}
            className="btn-quick-action"
            style={{ flex: 1, justifyContent: 'center', background: '#fff', borderColor: '#dc2626', color: '#dc2626' }}
          >
            <XCircle size={14} style={{ marginRight: '6px' }} /> Reject
          </button>
        </div>
      )}
    </div>
  );
}
