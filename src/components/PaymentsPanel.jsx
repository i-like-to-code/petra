import React, { useState, useMemo } from 'react';
import ConfirmModal from './ConfirmModal';
import adminApi from '../services/api';
import { 
  CreditCard, 
  Download, 
  CheckCircle2, 
  Clock, 
  XCircle, 
  Calendar, 
  Search, 
  FileText, 
  X, 
  Check, 
  RefreshCw,
  RotateCcw
} from 'lucide-react';

const ORDER_PAYMENT_MODE_LABELS = {
  upi: 'UPI & GPay',
  netbanking: 'Net Banking',
  credit_card: 'Credit Card',
  card: 'Credit Card',
  bank_transfer: 'Bank Transfer',
  online: 'UPI / NetBanking',
  cod: 'Cash on Delivery (COD)',
};

function deriveOrderPaymentStatus(ord) {
  if (ord.paymentStatus === 'refunded') return 'Refunded';
  if (ord.paymentStatus === 'refund_pending') return 'Refund Pending';
  if (ord.paymentStatus === 'failed') return 'Failed';
  if (ord.orderStatus === 'cancelled' || ord.status === 'Cancelled') {
    if (ord.paymentStatus === 'paid' || ord.paymentStatus === 'partial') return 'Refund Pending';
    return 'Pending';
  }
  return ord.paymentStatus === 'paid' ? 'Paid' : 'Pending';
}

function escapeReceiptHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default function PaymentsPanel({ 
  payments = [], 
  setPayments, 
  onUpdatePaymentStatus,
  onProofReviewed,
  onCancelOrder,
  onUpdateOrderStatus,
  orders = []
}) {
  const [confirmDialog, setConfirmDialog] = useState(null);

  // UPI payment proof (UTR + screenshot) review
  const [proofModal, setProofModal] = useState(null); // { orderNumber, loading, proof, error, busy }
  const openProofReview = async (orderNumber) => {
    setProofModal({ orderNumber, loading: true, proof: null, error: '', busy: false });
    const res = await adminApi.getPaymentProof(orderNumber);
    if (res?.success && res.data) {
      setProofModal({ orderNumber, loading: false, proof: res.data, error: '', busy: false });
    } else {
      setProofModal({ orderNumber, loading: false, proof: null, error: res?.message || 'Could not load the payment proof.', busy: false });
    }
  };
  const reviewProof = async (action) => {
    let reason = '';
    if (action === 'reject') {
      reason = window.prompt('Reason for rejecting (shown to the customer):', 'Payment not received in the bank account.');
      if (reason === null) return;
    }
    setProofModal((m) => ({ ...m, busy: true }));
    const res = await adminApi.reviewPaymentProof(proofModal.orderNumber, action, reason);
    if (res?.success) {
      setProofModal(null);
      if (onProofReviewed) await onProofReviewed();
    } else {
      setProofModal((m) => ({ ...m, busy: false, error: res?.message || 'Could not update the payment proof.' }));
    }
  };
  const getSubmittedProofOrder = (pay) => {
    if (!pay.orderCode || !Array.isArray(orders)) return null;
    const order = orders.find((o) => o.orderNumber === pay.orderCode || o.code === pay.orderCode);
    return order && order.paymentProof?.status === 'submitted' && order.orderStatus !== 'cancelled' ? order : null;
  };
  // Timeframe Filter: 'week' | 'month' | 'year' | 'all'
  const [timeframe, setTimeframe] = useState('month');
  
  // Status Filter: 'All' | 'Paid' | 'Pending' | 'Refund Pending' | 'Refunded' | 'Failed'
  const [statusFilter, setStatusFilter] = useState('All');
  
  // Search Query
  const [searchQuery, setSearchQuery] = useState('');

  // Stable reference timestamp for pure render/memo date formatting and timeframe math
  const [nowMs] = useState(() => Date.now());
  const currentYear = new Date(nowMs).getFullYear();

  const formatPayDateWithYear = (pay) => {
    if (pay?.createdAt) {
      const d = new Date(pay.createdAt);
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      }
    }
    if (pay?.date) {
      const raw = String(pay.date).trim();
      return /\b20\d{2}\b/.test(raw) ? raw : `${raw} ${currentYear}`;
    }
    return 'Recent';
  };

  // Merge payments with any live user orders to guarantee ALL real user activity appears
  const allMergedPayments = useMemo(() => {
    const orderByCode = new Map();
    if (Array.isArray(orders)) {
      orders.forEach((ord) => {
        const orderNum = String(ord.code || ord.orderNumber || '').replace(/^#+/, '');
        if (orderNum) orderByCode.set(orderNum, ord);
      });
    }

    const list = payments.map((pay) => {
      const cleanCode = String(pay.orderCode || '').replace(/^#+/, '');
      const matchedOrder = cleanCode ? orderByCode.get(cleanCode) : null;
      if (matchedOrder) {
        const derived = deriveOrderPaymentStatus(matchedOrder);
        if (
          ((derived === 'Refund Pending' || derived === 'Refunded') && pay.status !== derived) ||
          (derived === 'Paid' && pay.status === 'Pending')
        ) {
          return { ...pay, status: derived };
        }
      }
      return pay;
    });

    const existingOrderCodes = new Set(
      list.map((p) => String(p.orderCode || '').replace(/^#+/, '')).filter(Boolean)
    );

    // If an order from the user mobile app isn't already in payments list, dynamically append it
    if (Array.isArray(orders)) {
      orders.forEach(ord => {
        const orderNum = String(ord.code || ord.orderNumber || '').replace(/^#+/, '');
        if (orderNum && !existingOrderCodes.has(orderNum)) {
          const custName = ord.customer || (ord.shippingAddress && ord.shippingAddress.fullName) || 'Direct Customer';
          const initials = custName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || 'CU';
          const num = typeof ord.totalAmount === 'number' ? ord.totalAmount : (parseInt(String(ord.amount || ord.totalAmount).replace(/[^0-9]/g, '')) || 0);
          const payMode = ORDER_PAYMENT_MODE_LABELS[String(ord.paymentMethod || '').toLowerCase()] || 'Online Payment';
          const status = deriveOrderPaymentStatus(ord);

          list.push({
            id: ord.id || ord._id || orderNum,
            _id: ord._id || ord.id,
            name: custName,
            initials,
            mode: payMode,
            date: ord.createdAt ? new Date(ord.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : 'Today',
            amount: '₹' + num.toLocaleString('en-IN'),
            numericAmount: num,
            status,
            orderCode: orderNum,
            referenceId: `UPI-${orderNum.replace(/[^0-9]/g, '') || '9820'}`,
            createdAt: ord.createdAt || new Date(nowMs).toISOString(),
          });
          existingOrderCodes.add(orderNum);
        }
      });
    }

    return list;
  }, [payments, orders, nowMs]);

  // Filter payments by selected Timeframe (Week / Month / Year / All)
  const timeframePayments = useMemo(() => {
    const now = new Date(nowMs);

    return allMergedPayments.filter(pay => {
      if (timeframe === 'all') return true;

      let pDate = null;
      if (pay.createdAt) {
        const d = new Date(pay.createdAt);
        if (!isNaN(d.getTime())) pDate = d;
      }
      if (!pDate && pay.date) {
        const raw = String(pay.date).trim();
        const withYear = /\b20\d{2}\b/.test(raw) ? raw : `${raw} ${currentYear}`;
        const d = new Date(withYear);
        if (!isNaN(d.getTime())) pDate = d;
      }
      if (!pDate) pDate = now;
      const diffMs = now.getTime() - pDate.getTime();
      const diffDays = diffMs / (1000 * 60 * 60 * 24);

      if (timeframe === 'week') {
        // Last 7 days or same calendar week
        return diffDays >= -1 && diffDays <= 7;
      }

      if (timeframe === 'month') {
        // Same month & year (or last 30 days)
        return (
          (pDate.getMonth() === now.getMonth() && pDate.getFullYear() === now.getFullYear()) ||
          (diffDays >= -1 && diffDays <= 31)
        );
      }

      if (timeframe === 'year') {
        // Same year
        return pDate.getFullYear() === now.getFullYear() || diffDays <= 365;
      }

      return true;
    });
  }, [allMergedPayments, timeframe, nowMs, currentYear]);

  // KPI Calculations based on the active timeframe
  const totalPaid = useMemo(() => {
    return timeframePayments
      .filter(p => p.status === 'Paid')
      .reduce((sum, p) => sum + (p.numericAmount || parseInt(String(p.amount).replace(/[^0-9]/g, '')) || 0), 0);
  }, [timeframePayments]);

  const totalPending = useMemo(() => {
    return timeframePayments
      .filter(p => p.status === 'Pending')
      .reduce((sum, p) => sum + (p.numericAmount || parseInt(String(p.amount).replace(/[^0-9]/g, '')) || 0), 0);
  }, [timeframePayments]);

  const totalOverall = totalPaid + totalPending;
  const settlementRate = totalOverall > 0 
    ? ((totalPaid / totalOverall) * 100).toFixed(1) + '%' 
    : '100.0%';

  // Payments whose order has been delivered
  const deliveredCodes = useMemo(() => {
    const set = new Set();
    (Array.isArray(orders) ? orders : []).forEach((o) => {
      if (o.orderStatus === 'delivered' || o.status === 'Delivered') {
        if (o.orderNumber) set.add(o.orderNumber);
        if (o.code) set.add(o.code);
      }
    });
    return set;
  }, [orders]);
  const isDelivered = (pay) => Boolean(pay.orderCode) && deliveredCodes.has(pay.orderCode);

  // Status counters for the current timeframe
  const counts = useMemo(() => ({
    All: timeframePayments.length,
    Delivered: timeframePayments.filter(isDelivered).length,
    Paid: timeframePayments.filter(p => p.status === 'Paid' && !isDelivered(p)).length,
    Pending: timeframePayments.filter(p => p.status === 'Pending').length,
    'Refund Pending': timeframePayments.filter(p => p.status === 'Refund Pending').length,
    Refunded: timeframePayments.filter(p => p.status === 'Refunded').length,
    Failed: timeframePayments.filter(p => p.status === 'Failed').length,
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [timeframePayments, deliveredCodes]);

  // Final Filtered list matching Status and Search query
  const displayPayments = useMemo(() => {
    return timeframePayments.filter(pay => {
      // Status filter
      if (statusFilter === 'Delivered') {
        if (!isDelivered(pay)) return false;
      } else if (statusFilter === 'Paid') {
        if (pay.status !== 'Paid' || isDelivered(pay)) return false;
      } else if (statusFilter !== 'All' && pay.status !== statusFilter) return false;

      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const name = (pay.name || '').toLowerCase();
        const mode = (pay.mode || '').toLowerCase();
        const code = (pay.orderCode || '').toLowerCase();
        const ref = (pay.referenceId || '').toLowerCase();
        const amt = (pay.amount || '').toLowerCase();
        return name.includes(q) || mode.includes(q) || code.includes(q) || ref.includes(q) || amt.includes(q);
      }
      return true;
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeframePayments, statusFilter, searchQuery, deliveredCodes]);

  // The live order behind a payment row, if it can still be cancelled
  const findCancellableOrder = (pay) => {
    if (!pay.orderCode || !Array.isArray(orders)) return null;
    const order = orders.find((o) => o.orderNumber === pay.orderCode || o.code === pay.orderCode);
    if (!order || order.status === 'Cancelled' || order.status === 'Delivered' || order.orderStatus === 'cancelled' || order.orderStatus === 'delivered') return null;
    return order;
  };

  // Live, non-cancelled order behind a payment row (its Paid / Delivered state can be switched)
  const findLinkedOrder = (pay) => {
    if (!pay.orderCode || !Array.isArray(orders)) return null;
    const order = orders.find((o) => o.orderNumber === pay.orderCode || o.code === pay.orderCode);
    if (!order || order.status === 'Cancelled' || order.orderStatus === 'cancelled') return null;
    return order;
  };

  // Paid <-> Delivered: Delivered marks the order delivered, Paid puts it back to a placed (pending) order
  const handleSwitchPaidDelivered = async (order, value) => {
    if (!onUpdateOrderStatus) return;
    await onUpdateOrderStatus(order.id || order._id || order.code, value === 'Delivered' ? 'Delivered' : 'Pending');
  };

  const handleCancelOrder = (pay, order) => {
    const code = String(pay.orderCode).replace(/^#+/, '');
    setConfirmDialog({
      title: `Are you sure you want to cancel Order ${code}?`,
      itemName: `Order ${code}`,
      confirmText: 'Yes',
      variant: 'warning',
      showReasonInput: true,
      reasonLabel: 'Cancellation Reason (Optional)',
      reasonPlaceholder: 'Enter reason for cancelling this order...',
      onConfirm: async (enteredReason) => {
        const reason = typeof enteredReason === 'string' && enteredReason.trim() ? enteredReason.trim() : 'Cancelled by admin';
        if (onCancelOrder) {
          const ok = await onCancelOrder(order.id || order._id || order.code, reason);
          if (ok === false) return;
        }
        setConfirmDialog(null);
      }
    });
  };

  const handleStatusChange = (id, newStatus) => {
    if (onUpdatePaymentStatus) {
      onUpdatePaymentStatus(id, newStatus);
    } else if (setPayments) {
      setPayments(payments.map(p => p.id === id ? { ...p, status: newStatus } : p));
    }
  };

  // Export Financial Statement as CSV
  const handleExportStatement = () => {
    const timeframeTitle = timeframe === 'week' ? 'Weekly' : timeframe === 'month' ? 'Monthly' : timeframe === 'year' ? 'Yearly' : 'All_Time';
    const filename = `Petra_Cements_${timeframeTitle}_Statement_${new Date().toISOString().slice(0, 10)}.csv`;

    const headers = ['Transaction Ref', 'Order Code', 'Customer / Firm', 'Payment Mode', 'Date', 'Amount (INR)', 'Status'];
    const rows = displayPayments.map(p => [
      `"${p.referenceId || 'N/A'}"`,
      `"${p.orderCode || 'N/A'}"`,
      `"${(p.name || '').replace(/"/g, '""')}"`,
      `"${p.mode || 'UPI'}"`,
      `"${formatPayDateWithYear(p)}"`,
      p.numericAmount || parseInt(String(p.amount).replace(/[^0-9]/g, '')) || 0,
      `"${p.status || 'Paid'}"`
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrintReceipt = (pay) => {
    const printWindow = window.open('', '_blank', 'width=750,height=800');
    if (!printWindow) {
      alert('Please allow popups to view and print the transaction receipt.');
      return;
    }

    const ref = escapeReceiptHtml(pay.referenceId || `TXN-${nowMs.toString().slice(-6)}`);
    const amt = escapeReceiptHtml(pay.amount || '₹0');
    const dateStr = escapeReceiptHtml(formatPayDateWithYear(pay));
    const customerName = escapeReceiptHtml(pay.name || 'Contractor');
    const modeLabel = escapeReceiptHtml(pay.mode || 'UPI / NetBanking');
    const orderCodeLabel = escapeReceiptHtml(pay.orderCode || 'Direct Dispatch');

    const isRefundedRow = pay.status === 'Refunded';
    const isRefundPendingRow = pay.status === 'Refund Pending';
    const badgeText = isRefundedRow
      ? 'REFUND COMPLETED'
      : isRefundPendingRow
        ? 'REFUND PENDING (48H)'
        : 'RECONCILED PAID';
    const badgeStyle = isRefundPendingRow
      ? 'background: #fef3c7; color: #92400e;'
      : 'background: #dcfce7; color: #166534;';
    const totalLabel = isRefundedRow
      ? 'Gross Refunded Amount:'
      : isRefundPendingRow
        ? 'Refundable Amount:'
        : 'Gross Settled Amount:';

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Payment Receipt - ${ref}</title>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 40px; color: #0f172a; margin: 0; }
          .receipt-box { border: 2px solid #e2e8f0; border-radius: 12px; padding: 30px; max-width: 600px; margin: 0 auto; }
          .header { display: flex; justify-content: space-between; border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; }
          .logo { font-size: 22px; font-weight: 800; color: #dc2626; }
          .logo span { color: #0f172a; }
          .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin: 25px 0; }
          .item-label { font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700; margin-bottom: 4px; }
          .item-value { font-size: 15px; font-weight: 600; color: #0f172a; }
          .total-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-top: 20px; }
          .total-row { display: flex; justify-content: space-between; font-size: 18px; font-weight: 800; color: #dc2626; }
          .badge { display: inline-block; padding: 4px 10px; border-radius: 20px; font-size: 12px; font-weight: 700; ${badgeStyle} }
          .footer { text-align: center; margin-top: 30px; font-size: 12px; color: #94a3b8; }
          @media print { body { padding: 0; } .receipt-box { border: none; } }
        </style>
      </head>
      <body>
        <div class="receipt-box">
          <div class="header">
            <div>
              <img src="${window.location.origin}/petra-logo.png" alt="Petra Cements" style="height: 44px; max-width: 200px; object-fit: contain; margin-bottom: 6px; display: block;" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='block';" />
              <div class="logo" style="display: none;">PETRA <span>CEMENTS</span></div>
              <div style="font-size: 12px; color: #64748b; margin-top: 2px;">Official Payment & Settlement Voucher</div>
            </div>
            <div style="text-align: right;">
              <span class="badge">${badgeText}</span>
              <div style="font-size: 12px; color: #64748b; margin-top: 4px;">Ref: ${ref}</div>
            </div>
          </div>

          <div class="grid">
            <div>
              <div class="item-label">Customer / Contractor</div>
              <div class="item-value">${customerName}</div>
            </div>
            <div>
              <div class="item-label">Payment Mode</div>
              <div class="item-value">${modeLabel}</div>
            </div>
            <div>
              <div class="item-label">Transaction Date</div>
              <div class="item-value">${dateStr}</div>
            </div>
            <div>
              <div class="item-label">Order Code</div>
              <div class="item-value">${orderCodeLabel}</div>
            </div>
          </div>

          <div class="total-card">
            <div class="total-row">
              <span>${totalLabel}</span>
              <span>${amt}</span>
            </div>
          </div>

          <div class="footer">
            Petra Cements Financial Division · Verified Online Settlement Record
          </div>
        </div>
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 250);
  };

  const timeframeLabel = timeframe === 'week' ? 'This Week' : timeframe === 'month' ? 'This Month' : timeframe === 'year' ? 'This Year' : 'All Time';

  return (
    <div>
      {/* Scoped CSS for Modern Timeframe Tabs and Receipt Design */}
      <style>{`
        .timeframe-pill-container {
          display: flex;
          align-items: center;
          gap: 6px;
          background: #f1f5f9;
          padding: 4px;
          border-radius: 10px;
          border: 1px solid #e2e8f0;
        }
        .timeframe-pill-btn {
          border: none;
          background: transparent;
          padding: 6px 14px;
          border-radius: 7px;
          font-size: 0.82rem;
          font-weight: 700;
          color: #64748b;
          cursor: pointer;
          transition: all 0.2s ease;
          display: inline-flex;
          align-items: center;
          gap: 5px;
        }
        .timeframe-pill-btn:hover {
          color: #0f172a;
        }
        .timeframe-pill-btn.active {
          background: #ffffff;
          color: #dc2626;
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }

        .pay-search-input-wrap {
          display: flex;
          align-items: center;
          background: #f8fafc;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          padding: 7px 12px;
          width: 280px;
          max-width: 100%;
          transition: all 0.2s ease;
        }
        .pay-search-input-wrap:focus-within {
          border-color: #dc2626;
          background: #ffffff;
          box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.1);
        }
        .pay-search-input {
          border: none;
          background: transparent;
          outline: none;
          font-size: 0.82rem;
          color: #0f172a;
          margin-left: 6px;
          width: 100%;
        }

        .status-chip-btn {
          border: 1px solid #e2e8f0;
          background: #ffffff;
          padding: 5px 12px;
          border-radius: 20px;
          font-size: 0.78rem;
          font-weight: 600;
          color: #475569;
          cursor: pointer;
          transition: all 0.2s ease;
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }
        .status-chip-btn:hover {
          border-color: #cbd5e1;
          background: #f8fafc;
        }
        .status-chip-btn.active {
          border-color: #dc2626;
          background: #fef2f2;
          color: #dc2626;
        }

        .btn-receipt-action {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 4px 10px;
          font-size: 0.74rem;
          font-weight: 600;
          color: #2563eb;
          background: #eff6ff;
          border: 1px solid #bfdbfe;
          border-radius: 6px;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .btn-receipt-action:hover {
          background: #dbeafe;
          border-color: #93c5fd;
          transform: translateY(-1px);
        }
      `}</style>

      {/* Top Bar: Timeframe Selector & Export Button */}
      <div className="web-card" style={{ marginBottom: '20px', padding: '16px 20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Financial Settlement Period
            </div>
            <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', marginTop: '2px' }}>
              {timeframeLabel} Collections
            </div>
          </div>

          {/* Timeframe Selector Buttons (Week / Month / Year / All) */}
          <div className="timeframe-pill-container">
            {[
              { id: 'week', label: 'This Week' },
              { id: 'month', label: 'This Month' },
              { id: 'year', label: 'This Year' },
              { id: 'all', label: 'All Time' },
            ].map(tf => (
              <button
                key={tf.id}
                type="button"
                className={`timeframe-pill-btn ${timeframe === tf.id ? 'active' : ''}`}
                onClick={() => setTimeframe(tf.id)}
              >
                <Calendar size={13} />
                <span>{tf.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 3 Dynamic KPI Cards (Automatically update based on Week / Month / Year) */}
      <div className="kpi-grid-3" style={{ marginBottom: '24px' }}>
        {/* Card 1: Received Amount */}
        <div className="web-card kpi-card">
          <div className="kpi-info">
            <span className="kpi-label">Received ({timeframeLabel})</span>
            <span className="kpi-value">₹{totalPaid.toLocaleString('en-IN')}</span>
            <span className="kpi-sub" style={{ color: '#166534', fontWeight: 600 }}>
              Verified Gross Collections
            </span>
          </div>
          <div className="kpi-icon-box" style={{ background: '#dcfce7', color: '#15803d', borderColor: '#bbf7d0' }}>
            <CheckCircle2 size={24} />
          </div>
        </div>

        {/* Card 2: Pending Collection */}
        <div className="web-card kpi-card">
          <div className="kpi-info">
            <span className="kpi-label">Pending Collection ({timeframeLabel})</span>
            <span className="kpi-value">₹{totalPending.toLocaleString('en-IN')}</span>
            <span className="kpi-sub" style={{ color: '#92400e', fontWeight: 600 }}>
              {counts['Refund Pending'] > 0
                ? `Awaiting Settlement · ${counts['Refund Pending']} refund${counts['Refund Pending'] > 1 ? 's' : ''} due`
                : 'Awaiting Settlement'}
            </span>
          </div>
          <div className="kpi-icon-box" style={{ background: '#fef3c7', color: '#b45309', borderColor: '#fde68a' }}>
            <Clock size={24} />
          </div>
        </div>

        {/* Card 3: Reconciled Settlement Rate */}
        <div className="web-card kpi-card">
          <div className="kpi-info">
            <span className="kpi-label">Reconciled Settlement</span>
            <span className="kpi-value">{settlementRate}</span>
            <span className="kpi-sub" style={{ color: '#1e40af', fontWeight: 600 }}>
              Settlement Success Rate ({timeframeLabel})
            </span>
          </div>
          <div className="kpi-icon-box" style={{ background: '#dbeafe', color: '#1d4ed8', borderColor: '#bfdbfe' }}>
            <CreditCard size={24} />
          </div>
        </div>
      </div>

      {/* Payments Table Card */}
      <div className="web-card">
        {/* Card Top Header */}
        <div className="web-card-header" style={{ flexWrap: 'wrap', gap: '14px' }}>
          <div>
            <h3 className="web-card-title">Transaction Log ({timeframeLabel})</h3>
            <span className="web-card-subtitle">
              Live user payments &amp; settlements for cement dispatches · {displayPayments.length} transactions
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            {/* Real-time Search Box */}
            <div className="pay-search-input-wrap">
              <Search size={14} color="#94a3b8" />
              <input
                type="text"
                placeholder="Search customer, order, mode..."
                className="pay-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#94a3b8' }}
                  onClick={() => setSearchQuery('')}
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {/* Export Statement Button */}
            <button 
              className="btn-quick-action" 
              onClick={handleExportStatement}
              style={{ padding: '0 16px', height: '36px', fontSize: '0.82rem', gap: '6px' }}
              title="Download official CSV financial statement"
            >
              <Download size={14} /> 
              <span>Export Statement</span>
            </button>
          </div>
        </div>

        {/* Status Filter Chips Row */}
        <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
          {[
            { id: 'All', label: 'All', count: counts.All },
            { id: 'Paid', label: 'Paid', count: counts.Paid },
            { id: 'Delivered', label: 'Delivered', count: counts.Delivered },
            { id: 'Pending', label: 'Pending', count: counts.Pending },
            { id: 'Refund Pending', label: 'Refund Pending', count: counts['Refund Pending'] },
            { id: 'Refunded', label: 'Refunded', count: counts.Refunded },
            { id: 'Failed', label: 'Failed', count: counts.Failed },
          ].map(chip => (
            <button
              key={chip.id}
              type="button"
              className={`status-chip-btn ${statusFilter === chip.id ? 'active' : ''}`}
              onClick={() => setStatusFilter(chip.id)}
            >
              <span>{chip.label}</span>
              <span style={{ 
                background: statusFilter === chip.id ? '#dc2626' : '#f1f5f9',
                color: statusFilter === chip.id ? '#ffffff' : '#64748b',
                padding: '1px 6px',
                borderRadius: '10px',
                fontSize: '0.72rem',
                fontWeight: 700
              }}>
                {chip.count}
              </span>
            </button>
          ))}
        </div>

        {/* Transactions Table */}
        <div className="table-responsive">
          <table className="web-table">
            <thead>
              <tr>
                <th>Customer / Firm</th>
                <th>Payment Mode</th>
                <th>Transaction Date</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {displayPayments.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '40px 20px', color: '#64748b' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                      <CreditCard size={32} color="#cbd5e1" />
                      <div style={{ fontWeight: 700, color: '#334155' }}>No transactions found for {timeframeLabel}</div>
                      <div style={{ fontSize: '0.8rem' }}>
                        {searchQuery ? 'Try adjusting your search keywords.' : `Switch timeframe tabs to view historical payments.`}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                displayPayments.map(pay => {
                  // Delivered orders show "Delivered"; otherwise a paid, placed order shows "Paid"
                  const isDeliveredRow = isDelivered(pay) && !['Refund Pending', 'Refunded', 'Failed'].includes(pay.status);
                  const isSettled = pay.status === 'Paid';
                  const isPaid = isSettled && !isDeliveredRow;
                  const isPending = pay.status === 'Pending';
                  const statusOrder = findLinkedOrder(pay);
                  const isRefundPending = pay.status === 'Refund Pending';
                  const isRefunded = pay.status === 'Refunded';
                  const isFailed = pay.status === 'Failed';
                  const payAmount = pay.numericAmount 
                    ? `₹${pay.numericAmount.toLocaleString('en-IN')}` 
                    : pay.amount;

                  return (
                    <tr key={pay.id || pay._id || pay.referenceId || pay.orderCode}>
                      {/* Customer / Firm */}
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <div 
                            className="user-avatar-badge" 
                            style={{ 
                              background: '#f1f5f9', 
                              color: '#0f172a', 
                              fontWeight: 800,
                              width: '36px',
                              height: '36px',
                              borderRadius: '9px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '0.8rem'
                            }}
                          >
                            {pay.initials || 'CU'}
                          </div>
                          <div>
                            <div style={{ fontWeight: 800, color: '#0f172a' }}>{pay.name}</div>
                            {pay.orderCode && (
                              <span style={{ 
                                fontSize: '0.7rem', 
                                background: '#f8fafc', 
                                color: '#64748b', 
                                padding: '1px 6px', 
                                borderRadius: '4px',
                                border: '1px solid #e2e8f0',
                                fontWeight: 700
                              }}>
                                {String(pay.orderCode).replace(/^#+/, '')}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Payment Mode */}
                      <td style={{ fontWeight: 700, color: '#475569' }}>
                        {pay.mode}
                      </td>

                      {/* Transaction Date */}
                      <td style={{ color: '#64748b', fontSize: '0.84rem' }}>
                        {formatPayDateWithYear(pay)}
                      </td>

                      {/* Amount */}
                      <td style={{ fontWeight: 800, color: '#dc2626', fontSize: '0.98rem' }}>
                        {payAmount}
                      </td>

                      {/* Status Badge */}
                      <td>
                        {(isPaid || isDeliveredRow) && statusOrder && (
                          <select
                            value={isDeliveredRow ? 'Delivered' : 'Paid'}
                            onChange={(e) => handleSwitchPaidDelivered(statusOrder, e.target.value)}
                            title="Change status"
                            style={{
                              appearance: 'none',
                              WebkitAppearance: 'none',
                              cursor: 'pointer',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              padding: '5px 26px 5px 10px',
                              borderRadius: '999px',
                              outline: 'none',
                              background: `${isDeliveredRow ? '#eff6ff' : '#dcfce7'} url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%23475569' stroke-width='1.6' fill='none' stroke-linecap='round'/%3E%3C/svg%3E") no-repeat right 9px center`,
                              color: isDeliveredRow ? '#1d4ed8' : '#166534',
                              border: `1px solid ${isDeliveredRow ? '#bfdbfe' : '#bbf7d0'}`,
                            }}
                          >
                            <option value="Paid">Paid</option>
                            <option value="Delivered">Delivered</option>
                          </select>
                        )}
                        {isPaid && !statusOrder && (
                          <span className="badge-paid" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <CheckCircle2 size={12} /> Paid
                          </span>
                        )}
                        {isDeliveredRow && !statusOrder && (
                          <span style={{
                            background: '#eff6ff',
                            color: '#1d4ed8',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '4px 10px',
                            borderRadius: '6px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            border: '1px solid #bfdbfe'
                          }}>
                            <CheckCircle2 size={12} /> Delivered
                          </span>
                        )}
                        {isPending && !isDeliveredRow && (
                          <span className="badge-pending" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <Clock size={12} /> Pending
                          </span>
                        )}
                        {isRefundPending && (
                          <span style={{
                            background: '#fffbeb',
                            color: '#b45309',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '4px 10px',
                            borderRadius: '999px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            border: '1px solid #fde68a'
                          }}>
                            <Clock size={12} /> Refund Pending (48h)
                          </span>
                        )}
                        {isRefunded && (
                          <span style={{
                            background: '#ecfdf5',
                            color: '#047857',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '4px 10px',
                            borderRadius: '999px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            border: '1px solid #a7f3d0'
                          }}>
                            <RotateCcw size={12} /> Refunded
                          </span>
                        )}
                        {isFailed && (
                          <span style={{ 
                            background: '#fef2f2', 
                            color: '#991b1b', 
                            fontSize: '0.72rem', 
                            fontWeight: 700, 
                            padding: '4px 10px', 
                            borderRadius: '999px', 
                            display: 'inline-flex', 
                            alignItems: 'center', 
                            gap: '4px',
                            border: '1px solid #fecaca'
                          }}>
                            <XCircle size={12} /> Failed
                          </span>
                        )}
                      </td>

                      {/* Action */}
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          {isSettled && (
                            <>
                              <span style={{ fontSize: '0.74rem', color: '#059669', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                <Check size={12} /> Settled
                              </span>
                              <button
                                type="button"
                                className="btn-receipt-action"
                                onClick={() => handlePrintReceipt(pay)}
                                title="Print payment receipt"
                              >
                                <FileText size={11} />
                                <span>Receipt</span>
                              </button>
                            </>
                          )}

                          {isPending && getSubmittedProofOrder(pay) && (
                            <button
                              type="button"
                              className="btn-quick-action"
                              style={{ padding: '4px 10px', fontSize: '0.74rem', background: '#2563eb', borderColor: '#1d4ed8', color: '#fff' }}
                              onClick={() => openProofReview(pay.orderCode)}
                              title="Customer uploaded transaction ID + screenshot - verify in your bank account"
                            >
                              <FileText size={12} style={{ marginRight: '4px' }} /> Review Payment Proof
                            </button>
                          )}

                          {isPending && !getSubmittedProofOrder(pay) && (
                            <button
                              type="button"
                              className="btn-quick-action"
                              style={{ padding: '4px 10px', fontSize: '0.74rem', background: '#10b981', borderColor: '#059669', color: '#fff' }}
                              onClick={() => handleStatusChange(pay.id || pay._id, 'Paid')}
                            >
                              <CheckCircle2 size={12} style={{ marginRight: '4px' }} /> Confirm Paid
                            </button>
                          )}

                          {isRefundPending && (
                            <button
                              type="button"
                              className="btn-quick-action"
                              style={{ padding: '4px 10px', fontSize: '0.74rem', background: '#059669', borderColor: '#047857', color: '#fff' }}
                              onClick={() => handleStatusChange(pay.id || pay._id, 'Refunded')}
                              title="Mark customer 48-hour refund as completed"
                            >
                              <RotateCcw size={12} style={{ marginRight: '4px' }} /> Mark Refunded
                            </button>
                          )}

                          {isRefunded && (
                            <>
                              <span style={{ fontSize: '0.74rem', color: '#047857', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                <Check size={12} /> Refunded
                              </span>
                              <button
                                type="button"
                                className="btn-receipt-action"
                                onClick={() => handlePrintReceipt(pay)}
                                title="Print refund voucher"
                              >
                                <FileText size={11} />
                                <span>Receipt</span>
                              </button>
                            </>
                          )}

                          {isFailed && (
                            <button 
                              type="button"
                              className="btn-quick-action"
                              style={{ padding: '4px 10px', fontSize: '0.74rem', background: '#f1f5f9', borderColor: '#cbd5e1', color: '#0f172a' }}
                              onClick={() => handleStatusChange(pay.id || pay._id, 'Pending')}
                            >
                              <RefreshCw size={11} style={{ marginRight: '4px' }} /> Retry
                            </button>
                          )}

                          {(() => {
                            const cancellable = findCancellableOrder(pay);
                            return cancellable ? (
                              <button
                                type="button"
                                onClick={() => handleCancelOrder(pay, cancellable)}
                                title="Cancel this order"
                                style={{ padding: '4px 10px', fontSize: '0.74rem', fontWeight: 700, borderRadius: '6px', cursor: 'pointer', background: '#fff', color: '#dc2626', border: '1px solid #fecaca', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                              >
                                <XCircle size={12} /> Cancel
                              </button>
                            ) : null;
                          })()}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {proofModal && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.6)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}
          onClick={() => !proofModal.busy && setProofModal(null)}
        >
          <div
            style={{ background: '#fff', borderRadius: '14px', width: '100%', maxWidth: '460px', maxHeight: '90vh', overflowY: 'auto', padding: '22px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>Payment proof - #{proofModal.orderNumber}</h3>
              <button type="button" onClick={() => setProofModal(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={18} /></button>
            </div>
            {proofModal.loading && <p>Loading...</p>}
            {proofModal.error && <p style={{ color: '#dc2626', fontWeight: 600 }}>{proofModal.error}</p>}
            {proofModal.proof && (
              <>
                <div style={{ background: '#f8fafc', borderRadius: '10px', padding: '12px 14px', marginBottom: '12px', fontSize: '0.88rem' }}>
                  <div>Amount to receive: <b>₹{Number(proofModal.proof.totalAmount || 0).toLocaleString('en-IN')}</b></div>
                  <div>UTR / Transaction ID: <b style={{ letterSpacing: '1px' }}>{proofModal.proof.utr}</b></div>
                  <div style={{ color: '#64748b', fontSize: '0.78rem', marginTop: '4px' }}>
                    Check this UTR and amount in your bank account before verifying.
                  </div>
                </div>
                {proofModal.proof.screenshot && (
                  <img
                    src={proofModal.proof.screenshot}
                    alt="Payment screenshot"
                    style={{ width: '100%', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '14px' }}
                  />
                )}
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    type="button"
                    disabled={proofModal.busy}
                    onClick={() => reviewProof('verify')}
                    className="btn-quick-action"
                    style={{ flex: 1, justifyContent: 'center', background: '#10b981', borderColor: '#059669', color: '#fff' }}
                  >
                    <CheckCircle2 size={14} style={{ marginRight: '6px' }} /> Verify &amp; mark Paid
                  </button>
                  <button
                    type="button"
                    disabled={proofModal.busy}
                    onClick={() => reviewProof('reject')}
                    className="btn-quick-action"
                    style={{ flex: 1, justifyContent: 'center', background: '#fff', borderColor: '#dc2626', color: '#dc2626' }}
                  >
                    <XCircle size={14} style={{ marginRight: '6px' }} /> Reject
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {confirmDialog && (
      <ConfirmModal
          isOpen={!!confirmDialog}
          title={confirmDialog.title}
          itemName={confirmDialog.itemName}
          confirmText={confirmDialog.confirmText}
          variant={confirmDialog.variant || 'danger'}
          showReasonInput={confirmDialog.showReasonInput}
          reasonLabel={confirmDialog.reasonLabel}
          reasonPlaceholder={confirmDialog.reasonPlaceholder}
          onConfirm={confirmDialog.onConfirm}
          onClose={() => setConfirmDialog(null)}
        />
      )}
    </div>
  );
}
