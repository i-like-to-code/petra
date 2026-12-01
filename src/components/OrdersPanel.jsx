import React, { useState, useEffect } from 'react';
import { 
  ArrowLeft,
  ShoppingBag, 
  Check, 
  X, 
  Truck, 
  CheckCircle2, 
  Eye, 
  MapPin, 
  Building2, 
  CreditCard, 
  PackageCheck, 
  Printer, 
  Search, 
  Clock,
  Star,
  RefreshCw,
  RotateCcw
} from 'lucide-react';
import ConfirmModal from './ConfirmModal';
import PaymentProofCard from './PaymentProofCard';

const ORDER_STATUSES = ['Pending', 'Dispatched', 'Delivered', 'Cancelled'];
const DEFAULT_MAX_DELIVERY_DAYS = 2;

const startOfLocalDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

const addLocalDays = (d, days) => {
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  next.setDate(next.getDate() + days);
  return next;
};

// 'YYYY-MM-DD' for <input type="date"> from an ISO date or Date (local day)
const toDateInputValue = (iso) => {
  if (!iso) return '';
  const d = iso instanceof Date ? iso : new Date(iso);
  if (isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const formatEta = (iso) => {
  const d = iso ? new Date(iso) : null;
  return d && !isNaN(d.getTime()) ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
};

const formatOrderDate = (iso) => {
  const d = iso ? new Date(iso) : null;
  return d && !isNaN(d.getTime())
    ? d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : 'Verified Order';
};

const formatDateTime = (iso) => {
  const d = iso ? new Date(iso) : null;
  return d && !isNaN(d.getTime())
    ? d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '';
};

const resolveOrderArrivalSummary = (order) => {
  const rawBase = order?.createdAt;
  const parsedBase = rawBase ? new Date(rawBase) : null;
  const hasValidBase = Boolean(parsedBase && !isNaN(parsedBase.getTime()));
  const baseDate = hasValidBase ? parsedBase : new Date();

  const rawDate = order?.estimatedDelivery;
  const parsedDate = rawDate ? new Date(rawDate) : null;
  const explicitDate = parsedDate && !isNaN(parsedDate.getTime()) ? parsedDate : null;

  const rawDays = order?.estimatedDeliveryDays;
  const hasExplicitDays =
    rawDays !== null &&
    rawDays !== undefined &&
    String(rawDays).trim() !== '' &&
    Number.isFinite(Number(rawDays)) &&
    Number(rawDays) >= 0;
  const explicitDays = hasExplicitDays ? Math.round(Number(rawDays)) : null;

  if (explicitDate) {
    const label = formatEta(explicitDate);
    let days = explicitDays;
    if (days === null && hasValidBase) {
      days = Math.max(0, Math.round((startOfLocalDay(explicitDate).getTime() - startOfLocalDay(baseDate).getTime()) / 86400000));
    }
    const suffix = days === null ? '' : days === 0 ? ' (Same day)' : days === 1 ? ' (1 day)' : ` (${days} days)`;
    return {
      isCustom: true,
      dateInput: toDateInputValue(explicitDate),
      daysValue: days,
      text: `${label}${suffix}`,
    };
  }

  if (explicitDays !== null) {
    const target = addLocalDays(baseDate, explicitDays);
    const label = formatEta(target);
    const suffix = explicitDays === 0 ? ' (Same day)' : explicitDays === 1 ? ' (1 day)' : ` (${explicitDays} days)`;
    return {
      isCustom: true,
      dateInput: toDateInputValue(target),
      daysValue: explicitDays,
      text: `${label}${suffix}`,
    };
  }

  const defaultTarget = addLocalDays(baseDate, DEFAULT_MAX_DELIVERY_DAYS);
  return {
    isCustom: false,
    dateInput: '',
    daysValue: null,
    text: `${formatEta(defaultTarget)} (Max ${DEFAULT_MAX_DELIVERY_DAYS} days default)`,
  };
};

const formatPaymentMethodLabel = (method) => {
  switch (String(method || '').toLowerCase()) {
    case 'razorpay':
      return 'Razorpay (UPI / Card / NetBanking)';
    case 'upi':
      return 'UPI & GPay';
    case 'netbanking':
      return 'Net Banking';
    case 'credit_card':
    case 'card':
      return 'Credit Card';
    case 'bank_transfer':
      return 'Bank NEFT / Net Banking';
    case 'cod':
      return 'Cash on Delivery (COD)';
    case 'online':
    default:
      return 'Online (UPI / Card / NetBanking)';
  }
};

const RATING_LABELS = {
  1: 'Poor',
  2: 'Fair',
  3: 'Okay',
  4: 'Good',
  5: 'Excellent',
};

const getOrderReview = (order) => {
  const rev = order?.review;
  if (!rev || typeof rev !== 'object') return null;
  const rating = Number(rev.rating);
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) return null;
  const rounded = Math.round(rating);
  return {
    rating: rounded,
    comment: typeof rev.comment === 'string' ? rev.comment.trim() : '',
    reviewedAt: rev.reviewedAt || null,
  };
};

const formatReviewDate = (iso) => {
  const d = iso ? new Date(iso) : null;
  return d && !isNaN(d.getTime())
    ? d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';
};

const formatCurrency = (val) => '₹' + (Number(val) || 0).toLocaleString('en-IN');

const formatFullAddress = (order) => {
  if (order?.shippingAddress) {
    const { addressLine1, addressLine2, city, state, pincode } = order.shippingAddress;
    const parts = [addressLine1, addressLine2, city, state].filter(Boolean).join(', ');
    if (parts || pincode) {
      return [parts, pincode].filter(Boolean).join(' - ');
    }
  }
  return `Plot ${order?.code?.slice(-4) || '102'}, Construction Site, ${order?.location || 'Chennai'}, Tamil Nadu`;
};

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const buildInvoiceHtml = (order) => {
  const orderNumber = escapeHtml(String(order.code || order.orderNumber || 'ORDER').replace(/^#+/, ''));
  const customer = escapeHtml(order.customer || 'Valued Customer');
  const location = escapeHtml(order.location || 'Tamil Nadu');
  const amount = escapeHtml(order.amount || formatCurrency(order.totalAmount));
  const details = escapeHtml(order.details || 'Cement Consignment');
  // Orders placed after GST was moved on top of prices carry gstAmount; older ones had GST included in the price
  const hasGstSplit = Number(order.gstAmount) > 0;
  const subtotalText = escapeHtml(hasGstSplit ? formatCurrency(order.subtotal) : (order.amount || formatCurrency(order.totalAmount)));
  const gstLabel = hasGstSplit ? `GST (${Number(order.gstRate) || 0}%)` : 'GST (Included)';
  const gstText = hasGstSplit ? escapeHtml(formatCurrency(order.gstAmount)) : 'Included';
  const dateStr = escapeHtml(
    order.createdAt
      ? new Date(order.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
      : new Date().toLocaleDateString('en-IN')
  );
  const paymentMethod = escapeHtml(formatPaymentMethodLabel(order.paymentMethod));
  const fullAddress = escapeHtml(formatFullAddress(order));
  const phoneLine = order.shippingAddress?.phone
    ? `<p style="font-weight: 400; color: #475569;">Contact: ${escapeHtml(order.shippingAddress.phone)}</p>`
    : '';
  const fulfillmentStatus = escapeHtml(order.status || 'Verified');

  const itemRowsHtml = Array.isArray(order.items) && order.items.length > 0
    ? order.items.map((item, idx) => {
        const itemName = escapeHtml(item.name || 'Structural Grade Cement');
        const qty = Number(item.quantity) || 1;
        const unitPrice = Number(item.price) || 0;
        const lineTotal = item.itemSubtotal ?? unitPrice * qty;
        return `
          <tr>
            <td>${idx + 1}</td>
            <td><strong>${itemName}</strong><div style="font-size: 12px; color: #64748b;">IS Certified Structural Grade Cement · Qty: ${qty} bags</div></td>
            <td>50 kg HDPE Bag</td>
            <td>${unitPrice > 0 ? escapeHtml(formatCurrency(unitPrice)) + '/bag' : 'Standard Bulk'}</td>
            <td style="text-align: right; font-weight: 700;">${escapeHtml(formatCurrency(lineTotal))}</td>
          </tr>
        `;
      }).join('')
    : `
          <tr>
            <td>1</td>
            <td><strong>${details}</strong><div style="font-size: 12px; color: #64748b;">IS Certified Structural Grade Cement</div></td>
            <td>50 kg HDPE Bag</td>
            <td>Standard Bulk</td>
            <td style="text-align: right; font-weight: 700;">${amount}</td>
          </tr>
    `;

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Tax Invoice - ${orderNumber}</title>
      <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #1e293b; padding: 40px; margin: 0; }
        .header { display: flex; justify-content: space-between; border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; }
        .logo { font-size: 24px; font-weight: 800; color: #dc2626; }
        .logo span { color: #0f172a; }
        .invoice-tag { text-align: right; }
        .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 30px; margin: 30px 0; }
        .meta-box h4 { margin: 0 0 8px 0; font-size: 12px; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; }
        .meta-box p { margin: 0; font-size: 14px; font-weight: 600; }
        table { width: 100%; border-collapse: collapse; margin: 25px 0; }
        th { background: #f8fafc; border-bottom: 2px solid #cbd5e1; padding: 12px; text-align: left; font-size: 12px; color: #475569; text-transform: uppercase; }
        td { padding: 14px 12px; border-bottom: 1px solid #e2e8f0; font-size: 14px; }
        .total-box { margin-left: auto; width: 300px; padding: 15px; background: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0; }
        .total-row { display: flex; justify-content: space-between; padding: 6px 0; font-size: 14px; }
        .total-row.grand { border-top: 2px solid #cbd5e1; margin-top: 8px; padding-top: 10px; font-size: 18px; font-weight: 800; color: #dc2626; }
        .footer { text-align: center; margin-top: 50px; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 20px; }
        @media print { body { padding: 0; } }
      </style>
    </head>
    <body>
      <div class="header">
        <div>
          <img src="${window.location.origin}/petra-logo.png" alt="Petra Cements" style="height: 48px; max-width: 220px; object-fit: contain; margin-bottom: 8px; display: block;" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='block';" />
          <div class="logo" style="display: none;">PETRA <span>CEMENTS</span></div>
          <div style="font-size: 13px; color: #64748b; margin-top: 4px;">Direct Construction Logistics & Procurement</div>
          <div style="font-size: 12px; color: #94a3b8;">GSTIN: 33AAACP8921K1ZM · Tamil Nadu, India</div>
        </div>
        <div class="invoice-tag">
          <h2 style="margin: 0; color: #0f172a;">TAX INVOICE</h2>
          <div style="font-size: 15px; font-weight: 700; color: #dc2626; margin-top: 4px;">Order ${orderNumber}</div>
          <div style="font-size: 13px; color: #64748b;">Date: ${dateStr}</div>
        </div>
      </div>

      <div class="meta-grid">
        <div class="meta-box">
          <h4>Billed & Shipped To:</h4>
          <p>${customer}</p>
          <p style="font-weight: 400; color: #475569; margin-top: 4px;">${fullAddress}</p>
          ${phoneLine}
        </div>
        <div class="meta-box">
          <h4>Dispatch & Payment Info:</h4>
          <p>Payment Mode: ${paymentMethod}</p>
          <p style="font-weight: 400; color: #475569; margin-top: 4px;">Fulfillment: ${fulfillmentStatus}</p>
          <p style="font-weight: 400; color: #475569;">Regional Hub: ${location} Hub</p>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>S.No</th>
            <th>Consignment Description</th>
            <th>Packaging</th>
            <th>Rate / Unit</th>
            <th style="text-align: right;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${itemRowsHtml}
        </tbody>
      </table>

      <div class="total-box">
        <div class="total-row"><span>Consignment Value:</span><span>${subtotalText}</span></div>
        <div class="total-row"><span>${gstLabel}:</span><span>${gstText}</span></div>
        <div class="total-row"><span>Site Freight / Unloading:</span><span style="color: #16a34a; font-weight: 600;">FREE</span></div>
        <div class="total-row grand"><span>Total Payable:</span><span>${amount}</span></div>
      </div>

      <div class="footer">
        This is an official system-generated tax invoice for Petra Cements construction supplies. Authorized by Super Administrator.
      </div>
    </body>
    </html>
  `;
};

const formatOrderDetails = (details) => {
  const raw = String(details || '').trim();
  if (!raw) return 'Cement Consignment';
  return raw.replace(/\b1\s+bags\b/gi, '1 bag');
};

const formatCancelledTime = (iso) => {
  const d = iso ? new Date(iso) : null;
  return d && !isNaN(d.getTime())
    ? d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) +
      ', ' +
      d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    : '';
};

const paymentStatusLabel = (order) => {
  if (order.paymentStatus === 'refunded') return { text: 'Refunded', shortText: 'Refunded', color: '#047857', bg: '#ecfdf5', border: '#a7f3d0' };
  if (order.paymentStatus === 'refund_pending') return { text: 'Refund pending (within 48 hrs)', shortText: 'Refund Pending (48h)', color: '#b45309', bg: '#fffbeb', border: '#fde68a' };
  if (order.paymentStatus === 'failed') return { text: 'Payment failed', shortText: 'Payment Failed', color: '#dc2626', bg: '#fef2f2', border: '#fecaca' };
  if (order.status === 'Cancelled' || order.orderStatus === 'cancelled') {
    return order.paymentStatus === 'paid' || order.paymentStatus === 'partial'
      ? { text: 'Refund within 48 hrs', shortText: 'Refund Pending (48h)', color: '#b45309', bg: '#fffbeb', border: '#fde68a' }
      : { text: 'Cancelled (Unpaid)', shortText: 'No Refund (Unpaid)', color: '#64748b', bg: '#f8fafc', border: '#e2e8f0' };
  }
  if (order.paymentStatus === 'paid') return { text: 'Paid in full', shortText: 'Paid', color: '#16a34a', bg: '#ecfdf5', border: '#bbf7d0' };
  if (order.paymentStatus === 'partial') return { text: 'Advance paid (20%)', shortText: '20% Paid', color: '#b45309', bg: '#fffbeb', border: '#fde68a' };
  if (order.paymentProof?.status === 'submitted') return { text: 'Payment submitted - waiting for review', shortText: 'Awaiting review', color: '#b45309', bg: '#fffbeb', border: '#fde68a' };
  return { text: order.paymentMethod === 'cod' ? 'Pay on delivery' : 'Not paid yet', shortText: order.paymentMethod === 'cod' ? 'COD' : 'Unpaid', color: '#b45309', bg: '#fffbeb', border: '#fde68a' };
};

const getCancelledByInfo = (order) => {
  const roleRaw = String(order?.cancelledByRole || '').toLowerCase();
  const reason = String(order?.cancelReason || '').toLowerCase();
  const bookedByRole = String(order?.bookedByRole || '').toLowerCase();

  let role = roleRaw;
  if (!role) {
    if (/\badmin\b/.test(reason)) role = 'admin';
    else if (/\bagent\b/.test(reason) || bookedByRole === 'agent') role = 'agent';
    else role = 'customer';
  }

  const rawCancelledName = String(order?.cancelledByName || '').trim();
  const safeBookedName =
    bookedByRole && bookedByRole !== 'admin' ? String(order?.bookedByName || '').trim() : '';
  const fallbackCustomerName = String(
    order?.shippingAddress?.fullName || order?.customer || ''
  ).trim();

  const resolvedRawName =
    role === 'admin'
      ? 'Admin'
      : rawCancelledName && !/^administrator$/i.test(rawCancelledName)
        ? rawCancelledName
        : role === 'agent'
          ? safeBookedName || fallbackCustomerName
          : fallbackCustomerName || safeBookedName;

  const name = resolvedRawName || '';

  if (role === 'agent') {
    return {
      role: 'agent',
      roleLabel: 'Agent',
      shortPill: 'By Agent',
      name,
      pillText: name ? `By Agent · ${name}` : 'By Agent',
      bg: '#fff7ed',
      color: '#c2410c',
      border: '#fed7aa',
    };
  }
  if (role === 'admin') {
    return {
      role: 'admin',
      roleLabel: 'Admin',
      shortPill: 'By Admin',
      name: name || 'Admin',
      pillText: 'By Admin',
      bg: '#f1f5f9',
      color: '#475569',
      border: '#cbd5e1',
    };
  }
  return {
    role: 'customer',
    roleLabel: 'Customer',
    shortPill: 'By Customer',
    name,
    pillText: name ? `By Customer · ${name}` : 'By Customer',
    bg: '#fff1f2',
    color: '#be123c',
    border: '#fecdd3',
  };
};

export default function OrdersPanel({
  orders = [],
  setOrders,
  onUpdateOrderStatus,
  onUpdateOrderEta,
  onUpdateOrderPaymentStatus,
  onRefreshOrders,
  focusedOrderTarget,
  onClearFocusedOrder,
}) {
  const [filterTab, setFilterTab] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [etaDaysEdit, setEtaDaysEdit] = useState({ key: '', value: '' });
  const [isUpdatingPayment, setIsUpdatingPayment] = useState(false);
  const [fallbackTime] = useState(() => Date.now());

  useEffect(() => {
    if (!focusedOrderTarget) return;
    if (focusedOrderTarget.filterTab) {
      setFilterTab(focusedOrderTarget.filterTab);
    }
    const targetId = String(focusedOrderTarget.orderId || '').trim();
    const targetNumber = String(focusedOrderTarget.orderNumber || '').trim().replace(/^#+/, '');
    const match = orders.find((o) => {
      const oid = String(o.id || o._id || '').trim();
      const ocode = String(o.code || o.orderNumber || '').trim().replace(/^#+/, '');
      return (targetId && oid === targetId) || (targetNumber && ocode === targetNumber);
    });
    if (match) {
      setSelectedOrder(match);
      window.scrollTo?.({ top: 0, behavior: 'smooth' });
      onClearFocusedOrder?.();
    } else if (!targetId && !targetNumber) {
      onClearFocusedOrder?.();
    }
  }, [focusedOrderTarget, orders, onClearFocusedOrder]);

  const handleManualRefresh = async () => {
    if (!onRefreshOrders || isRefreshing) return;
    setIsRefreshing(true);
    try {
      await onRefreshOrders();
    } finally {
      setIsRefreshing(false);
    }
  };

  // Keep selected order synced with latest orders state updates
  const activeOrder = selectedOrder
    ? (orders.find(o =>
        (selectedOrder.id && o.id === selectedOrder.id) ||
        (selectedOrder.code && o.code === selectedOrder.code)
      ) || selectedOrder)
    : null;

  const openOrderDetails = (ord) => {
    setSelectedOrder(ord);
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };

  // Status counters
  const reviewedCount = orders.filter(o => Boolean(getOrderReview(o))).length;
  const cancelledOrders = orders.filter(o => o.status === 'Cancelled');
  const cancelledByCustomerCount = cancelledOrders.filter(o => getCancelledByInfo(o).role === 'customer').length;
  const cancelledByAgentCount = cancelledOrders.filter(o => getCancelledByInfo(o).role === 'agent').length;
  const pendingRefundCount = cancelledOrders.filter(
    o =>
      o.paymentStatus === 'refund_pending' ||
      (o.paymentStatus !== 'refunded' && ['paid', 'partial'].includes(o.paymentStatus))
  ).length;
  const counts = {
    All: orders.length,
    Pending: orders.filter(o => o.status === 'Pending').length,
    Dispatched: orders.filter(o => o.status === 'Dispatched').length,
    Delivered: orders.filter(o => o.status === 'Delivered').length,
    Cancelled: cancelledOrders.length,
  };

  const filteredOrders = orders.filter(ord => {
    // Tab filter
    if (filterTab !== 'All' && ord.status !== filterTab) return false;
    
    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const code = (ord.code || ord.orderNumber || '').toLowerCase();
      const customer = (ord.customer || '').toLowerCase();
      const location = (ord.location || '').toLowerCase();
      const details = (ord.details || '').toLowerCase();
      const reviewComment = (getOrderReview(ord)?.comment || '').toLowerCase();
      const cancelReason = (ord.cancelReason || '').toLowerCase();
      const cancelledByName = (ord.cancelledByName || '').toLowerCase();
      return (
        code.includes(q) ||
        customer.includes(q) ||
        location.includes(q) ||
        details.includes(q) ||
        reviewComment.includes(q) ||
        cancelReason.includes(q) ||
        cancelledByName.includes(q)
      );
    }
    return true;
  });

  const handleStatusChange = async (id, newStatus) => {
    if (newStatus === 'Cancelled') {
      const targetOrder = orders.find(o => o.id === id || o.code === id);
      const displayCode = String(targetOrder?.code || targetOrder?.orderNumber || id).replace(/^#+/, '');
      setConfirmDialog({
        title: `Are you sure you want to cancel Order ${displayCode}?`,
        itemName: `Order ${displayCode}`,
        confirmText: 'Yes',
        variant: 'warning',
        showReasonInput: true,
        reasonLabel: 'Cancellation Reason (Optional)',
        reasonPlaceholder: 'Enter reason for cancelling this order...',
        onConfirm: async (enteredReason) => {
          const finalReason =
            typeof enteredReason === 'string' && enteredReason.trim()
              ? enteredReason.trim()
              : 'Cancelled by admin';
          if (onUpdateOrderStatus) {
            const ok = await onUpdateOrderStatus(id, newStatus, { cancelReason: finalReason });
            if (ok === false) return;
          } else if (setOrders) {
            setOrders(orders.map(o => (o.id === id || o.code === id) ? { ...o, status: newStatus, orderStatus: newStatus.toLowerCase(), cancelReason: finalReason } : o));
          }
          if (selectedOrder && (selectedOrder.id === id || selectedOrder.code === id)) {
            setSelectedOrder(prev => ({ ...prev, status: newStatus, orderStatus: newStatus.toLowerCase(), cancelReason: finalReason }));
          }
          setConfirmDialog(null);
        }
      });
      return;
    }
    if (onUpdateOrderStatus) {
      const ok = await onUpdateOrderStatus(id, newStatus);
      if (ok === false) return;
    } else if (setOrders) {
      setOrders(orders.map(o => (o.id === id || o.code === id) ? { ...o, status: newStatus, orderStatus: newStatus.toLowerCase() } : o));
    }
    // If the detail view for this order is open, update selectedOrder state too
    if (selectedOrder && (selectedOrder.id === id || selectedOrder.code === id)) {
      setSelectedOrder(prev => ({ ...prev, status: newStatus, orderStatus: newStatus.toLowerCase() }));
    }
  };

  const handleEtaChange = async (id, dateStr, daysVal) => {
    const iso = dateStr ? new Date(`${dateStr}T12:00:00`).toISOString() : null;
    const normalizedDays = daysVal === '' || daysVal === null || daysVal === undefined ? null : Math.round(Number(daysVal));
    if (onUpdateOrderEta) {
      const ok = await onUpdateOrderEta(id, { date: dateStr || '', days: normalizedDays });
      if (!ok) return;
    } else if (setOrders) {
      setOrders(prev => prev.map(o => (o.id === id || o.code === id)
        ? { ...o, estimatedDelivery: iso, estimatedDeliveryDays: normalizedDays }
        : o));
    }
    if (selectedOrder && (selectedOrder.id === id || selectedOrder.code === id)) {
      setSelectedOrder(prev => ({ ...prev, estimatedDelivery: iso, estimatedDeliveryDays: normalizedDays }));
    }
  };

  const handleMarkRefunded = async (id) => {
    if (isUpdatingPayment) return;
    setIsUpdatingPayment(true);
    try {
      if (onUpdateOrderPaymentStatus) {
        const ok = await onUpdateOrderPaymentStatus(id, 'refunded');
        if (!ok) return;
      } else if (setOrders) {
        setOrders(prev => prev.map(o => (o.id === id || o.code === id)
          ? { ...o, paymentStatus: 'refunded', refundStatus: 'completed' }
          : o));
      }
      if (selectedOrder && (selectedOrder.id === id || selectedOrder.code === id)) {
        setSelectedOrder(prev => ({ ...prev, paymentStatus: 'refunded', refundStatus: 'completed' }));
      }
    } finally {
      setIsUpdatingPayment(false);
    }
  };

  const handlePrintInvoice = (order) => {
    const printWindow = window.open('', '_blank', 'width=800,height=900');
    if (!printWindow) {
      alert('Please allow popups to view and print the tax invoice.');
      return;
    }

    printWindow.document.write(buildInvoiceHtml(order));
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 300);
  };

  return (
    <div>
      {/* Scoped CSS Styles for Order Table & Details View */}
      <style>{`
        .orders-header-card {
          background: #ffffff;
          border-radius: 14px;
          border: 1px solid #e2e8f0;
          padding: 20px 24px;
          margin-bottom: 20px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.04);
        }
        .orders-filter-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
        }
        .orders-search-wrapper {
          display: flex;
          align-items: center;
          background: #f8fafc;
          border: 1px solid #cbd5e1;
          border-radius: 9px;
          padding: 8px 14px;
          width: 320px;
          max-width: 100%;
          transition: all 0.2s ease;
        }
        .orders-search-wrapper:focus-within {
          border-color: #dc2626;
          background: #ffffff;
          box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.1);
        }
        .orders-search-input {
          border: none;
          background: transparent;
          outline: none;
          font-size: 0.85rem;
          color: #0f172a;
          margin-left: 8px;
          width: 100%;
        }

        /* Segmented Filter Tabs */
        .orders-filter-tabs {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 4px;
          background: #f1f5f9;
          border: 1px solid #e2e8f0;
          border-radius: 11px;
          flex-wrap: wrap;
        }
        .orders-filter-tab {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 12px;
          border-radius: 8px;
          border: 1px solid transparent;
          background: transparent;
          color: #475569;
          font-size: 0.81rem;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.15s ease;
          white-space: nowrap;
        }
        .orders-filter-tab:hover {
          color: #0f172a;
          background: rgba(255, 255, 255, 0.65);
        }
        .orders-filter-tab.active {
          background: #ffffff;
          color: #dc2626;
          border-color: #fecaca;
          box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
        }
        .orders-filter-count {
          font-size: 0.71rem;
          font-weight: 800;
          padding: 1px 7px;
          border-radius: 999px;
          background: #e2e8f0;
          color: #475569;
        }
        .orders-filter-tab.active .orders-filter-count {
          background: #dc2626;
          color: #ffffff;
        }

        /* Cancelled Tab Summary Strip */
        .cancelled-summary-strip {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
          margin-top: 14px;
          padding-top: 14px;
          border-top: 1px solid #f1f5f9;
        }
        .cancelled-stat-group {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
        }
        .cancelled-stat-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 5px 11px;
          border-radius: 8px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          font-size: 0.76rem;
          font-weight: 700;
          color: #475569;
        }
        .cancelled-stat-pill strong {
          color: #0f172a;
          font-weight: 800;
        }
        .cancelled-stat-pill.pending-refund {
          background: #fffbeb;
          border-color: #fde68a;
          color: #92400e;
        }
        .cancelled-stat-pill.pending-refund strong {
          color: #b45309;
        }

        /* Table Refinements */
        .orders-table th {
          white-space: nowrap;
        }
        .orders-table td {
          vertical-align: middle;
        }
        .order-sub-date {
          font-size: 0.72rem;
          color: #64748b;
          font-weight: 600;
          margin-top: 4px;
        }
        .order-amount-val {
          font-weight: 800;
          color: #0f172a;
          font-size: 0.96rem;
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }
        .order-amount-method {
          font-size: 0.71rem;
          color: #64748b;
          font-weight: 600;
          margin-top: 2px;
        }

        /* Compact Cancellation Meta inside Table */
        .cancel-meta-stack {
          display: flex;
          flex-direction: column;
          gap: 5px;
          min-width: 195px;
        }
        .cancel-top-badges {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-wrap: wrap;
        }
        .cancel-role-chip {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-size: 0.7rem;
          font-weight: 700;
          padding: 2px 8px;
          border-radius: 999px;
          white-space: nowrap;
        }
        .cancel-actor-name {
          font-size: 0.78rem;
          font-weight: 700;
          color: #0f172a;
        }
        .cancel-reason-note {
          font-size: 0.75rem;
          color: #475569;
          padding-left: 8px;
          border-left: 2px solid #fca5a5;
          line-height: 1.35;
          max-width: 270px;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .cancel-reason-note strong {
          color: #991b1b;
          font-weight: 700;
        }
        .badge-refund-pill {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 4px 10px;
          border-radius: 999px;
          font-size: 0.74rem;
          font-weight: 700;
          white-space: nowrap;
        }
        .btn-action-refund {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 6px 11px;
          font-size: 0.76rem;
          font-weight: 700;
          color: #b45309;
          background: #fffbeb;
          border: 1px solid #fcd34d;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.15s ease;
          white-space: nowrap;
        }
        .btn-action-refund:hover {
          background: #fef3c7;
          border-color: #f59e0b;
          color: #92400e;
        }

        /* Redesigned Action Buttons */
        .order-actions-cell {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: nowrap;
        }

        /* Completed Tag */
        .badge-action-completed {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 5px 12px;
          font-size: 0.76rem;
          font-weight: 700;
          color: #047857;
          background: #ecfdf5;
          border: 1px solid #a7f3d0;
          border-radius: 20px;
          white-space: nowrap;
        }

        /* Table Status Badges */
        .badge-status-pending {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          background: #fef3c7;
          color: #92400e;
          border: 1px solid #fde68a;
          padding: 4px 10px;
          border-radius: 20px;
          font-size: 0.74rem;
          font-weight: 700;
          white-space: nowrap;
        }
        .badge-status-dispatched {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          background: #dbeafe;
          color: #1e40af;
          border: 1px solid #bfdbfe;
          padding: 4px 10px;
          border-radius: 20px;
          font-size: 0.74rem;
          font-weight: 700;
          white-space: nowrap;
        }
        .badge-status-delivered {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          background: #dcfce7;
          color: #166534;
          border: 1px solid #bbf7d0;
          padding: 4px 10px;
          border-radius: 20px;
          font-size: 0.74rem;
          font-weight: 700;
          white-space: nowrap;
        }
        .badge-status-cancelled {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          background: #fef2f2;
          color: #b91c1c;
          border: 1px solid #fecaca;
          padding: 4px 10px;
          border-radius: 20px;
          font-size: 0.74rem;
          font-weight: 700;
          white-space: nowrap;
        }

        /* Order Lifecycle Step Tracker */
        .order-tracker-box {
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          padding: 18px 20px;
          margin-bottom: 22px;
        }
        .order-cancelled-banner {
          display: flex;
          align-items: center;
          gap: 14px;
          background: #fef2f2;
          border: 1px solid #fecaca;
          border-radius: 10px;
          padding: 14px 16px;
          color: #991b1b;
        }
        .order-tracker-steps {
          display: flex;
          align-items: center;
          justify-content: space-between;
          position: relative;
        }
        .tracker-step-item {
          display: flex;
          flex-direction: column;
          align-items: center;
          position: relative;
          z-index: 2;
          width: 120px;
          text-align: center;
        }
        .tracker-icon-circle {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 8px;
          transition: all 0.2s ease;
        }
        .tracker-circle-done {
          background: #16a34a;
          color: #ffffff;
          box-shadow: 0 0 0 4px #dcfce7;
        }
        .tracker-circle-active {
          background: #2563eb;
          color: #ffffff;
          box-shadow: 0 0 0 4px #dbeafe;
        }
        .tracker-circle-pending {
          background: #e2e8f0;
          color: #94a3b8;
        }
        .tracker-step-title {
          font-size: 0.78rem;
          font-weight: 700;
          color: #0f172a;
        }
        .tracker-step-sub {
          font-size: 0.7rem;
          color: #64748b;
          margin-top: 2px;
        }
        .tracker-line-connector {
          position: absolute;
          top: 18px;
          left: 60px;
          right: 60px;
          height: 3px;
          background: #e2e8f0;
          z-index: 1;
        }
        .tracker-line-fill {
          height: 100%;
          background: #16a34a;
          transition: width 0.3s ease;
        }
        @media (max-width: 640px) {
          .tracker-step-item {
            width: 96px;
          }
          .tracker-line-connector {
            left: 48px;
            right: 48px;
          }
        }

        /* 2-Column Info Grid */
        .order-detail-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px;
          margin-bottom: 22px;
        }
        @media (max-width: 640px) {
          .order-detail-grid {
            grid-template-columns: 1fr;
          }
        }
        .order-info-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          padding: 16px 18px;
        }
        .order-info-card-title {
          font-size: 0.75rem;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #64748b;
          font-weight: 700;
          margin: 0 0 12px 0;
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .order-info-row {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          padding: 5px 0;
          font-size: 0.84rem;
        }
        .order-info-label {
          color: #64748b;
        }
        .order-info-val {
          font-weight: 600;
          color: #0f172a;
          text-align: right;
        }

        /* Consignment Bag Table */
        .consignment-box {
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          overflow: hidden;
        }
        .consignment-header {
          background: #f8fafc;
          padding: 12px 18px;
          border-bottom: 1px solid #e2e8f0;
          font-size: 0.78rem;
          font-weight: 700;
          color: #475569;
          text-transform: uppercase;
          display: flex;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
        }
        .consignment-item-row {
          padding: 14px 18px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          border-bottom: 1px solid #f1f5f9;
        }
        .consignment-item-row:last-child {
          border-bottom: none;
        }

        /* Customer Review Styles */
        .badge-review-rated {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          background: #fffbeb;
          color: #b45309;
          border: 1px solid #fde68a;
          padding: 3px 9px;
          border-radius: 20px;
          font-size: 0.74rem;
          font-weight: 800;
          white-space: nowrap;
        }
        .badge-review-awaiting {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          background: #f8fafc;
          color: #64748b;
          border: 1px solid #e2e8f0;
          padding: 3px 9px;
          border-radius: 20px;
          font-size: 0.72rem;
          font-weight: 600;
          white-space: nowrap;
        }
        .review-comment-preview {
          margin-top: 5px;
          font-size: 0.76rem;
          color: #475569;
          max-width: 220px;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
          line-height: 1.35;
        }
        .review-detail-box {
          background: #fffbeb;
          border: 1px solid #fde68a;
          border-radius: 12px;
          padding: 16px 18px;
          margin-bottom: 22px;
        }
        .review-detail-empty {
          background: #f8fafc;
          border: 1px dashed #cbd5e1;
          border-radius: 12px;
          padding: 16px 18px;
          margin-bottom: 22px;
        }
        .review-comment-quote {
          margin-top: 12px;
          background: #ffffff;
          border: 1px solid #fde68a;
          border-radius: 9px;
          padding: 12px 14px;
          font-size: 0.88rem;
          color: #1e293b;
          line-height: 1.5;
          white-space: pre-wrap;
        }
        .btn-action-refresh {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: #ffffff;
          border: 1px solid #cbd5e1;
          color: #334155;
          padding: 7px 12px;
          border-radius: 9px;
          font-size: 0.8rem;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .btn-action-refresh:hover {
          background: #f8fafc;
          border-color: #94a3b8;
        }
        .btn-action-refresh:disabled {
          opacity: 0.65;
          cursor: default;
        }
        @keyframes spinRefresh {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>

      {activeOrder ? (
        (() => {
          const activeOrderId = activeOrder.id || activeOrder.code;
          const activeOrderCode = String(
            activeOrder.code ||
              activeOrder.orderNumber ||
              (activeOrder.id ? String(activeOrder.id).slice(-8).toUpperCase() : 'ORDER')
          ).replace(/^#+/, '');
          const activePaymentStatus = paymentStatusLabel(activeOrder);
          const totalAmountDisplay = activeOrder.amount || formatCurrency(activeOrder.totalAmount);
          const hasLineItems = Array.isArray(activeOrder.items) && activeOrder.items.length > 0;
          const activeReview = getOrderReview(activeOrder);
          const activeArrival = resolveOrderArrivalSummary(activeOrder);
          const etaDaysDraft =
            etaDaysEdit.key === String(activeOrderId || '')
              ? etaDaysEdit.value
              : activeArrival.isCustom && activeArrival.daysValue !== null
                ? String(activeArrival.daysValue)
                : '';
          const setEtaDaysDraft = (nextVal) =>
            setEtaDaysEdit({ key: String(activeOrderId || ''), value: nextVal });
          const baseDateForEta = activeOrder.createdAt && !isNaN(new Date(activeOrder.createdAt).getTime())
            ? new Date(activeOrder.createdAt)
            : new Date(fallbackTime);
          const canEditEta = activeOrder.status !== 'Delivered' && activeOrder.status !== 'Cancelled';
          const canMarkRefunded =
            activeOrder.status === 'Cancelled' &&
            activeOrder.paymentStatus !== 'refunded' &&
            ['paid', 'partial', 'refund_pending'].includes(activeOrder.paymentStatus || 'paid');

          return (
            <div className="fullpage-panel">
              {/* Top Navigation & Primary Actions */}
              <div className="fullpage-topbar" style={{ flexWrap: 'wrap', gap: '12px' }}>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="fullpage-back-btn"
                >
                  <ArrowLeft size={18} />
                  <span>Back to Orders</span>
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-action-detail"
                    onClick={() => handlePrintInvoice(activeOrder)}
                    style={{ padding: '9px 16px', fontSize: '0.84rem' }}
                  >
                    <Printer size={15} color="#475569" />
                    <span>Print Tax Invoice</span>
                  </button>

                  {activeOrder.status === 'Pending' && (
                    <button
                      type="button"
                      className="btn-action-dispatch"
                      style={{ padding: '9px 18px', fontSize: '0.84rem' }}
                      onClick={() => handleStatusChange(activeOrderId, 'Dispatched')}
                    >
                      <Truck size={15} />
                      <span>Dispatch Order Now</span>
                    </button>
                  )}

                  {activeOrder.status === 'Dispatched' && (
                    <button
                      type="button"
                      className="btn-action-deliver"
                      style={{ padding: '9px 18px', fontSize: '0.84rem' }}
                      onClick={() => handleStatusChange(activeOrderId, 'Delivered')}
                    >
                      <CheckCircle2 size={15} />
                      <span>Confirm Delivery to Site</span>
                    </button>
                  )}

                  {activeOrder.status === 'Delivered' && (
                    <span className="badge-action-completed" style={{ padding: '8px 16px', fontSize: '0.82rem' }}>
                      <CheckCircle2 size={16} />
                      <span>Delivery Verified &amp; Complete</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Main Full-Page Order Details Card */}
              <div className="fullpage-card">
                <div className="fullpage-card-header" style={{ flexWrap: 'wrap', gap: '14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <div style={{
                      background: '#dc2626',
                      color: '#ffffff',
                      width: '44px',
                      height: '44px',
                      borderRadius: '11px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      <PackageCheck size={22} />
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>
                          Order {activeOrderCode}
                        </h2>
                        <span className={
                          activeOrder.status === 'Pending' ? 'badge-status-pending' :
                          activeOrder.status === 'Dispatched' ? 'badge-status-dispatched' :
                          activeOrder.status === 'Cancelled' ? 'badge-status-cancelled' : 'badge-status-delivered'
                        }>
                          {activeOrder.status === 'Pending' && <Clock size={11} />}
                          {activeOrder.status === 'Dispatched' && <Truck size={11} />}
                          {activeOrder.status === 'Delivered' && <CheckCircle2 size={11} />}
                          {activeOrder.status === 'Cancelled' && <X size={11} />}
                          <span>{activeOrder.status}</span>
                        </span>
                      </div>
                      <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '4px' }}>
                        Consignment Order Details &amp; Fulfillment Tracking · Placed on {formatOrderDate(activeOrder.createdAt)}
                      </div>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Consignment Total
                    </div>
                    <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#dc2626' }}>
                      {totalAmountDisplay}
                    </div>
                  </div>
                </div>

                <div className="fullpage-card-body">
                  {/* Order Fulfillment Lifecycle Tracker */}
                  <div className="order-tracker-box">
                    {activeOrder.status === 'Cancelled' ? (() => {
                      const cancelledBy = getCancelledByInfo(activeOrder);
                      return (
                        <div className="order-cancelled-banner">
                          <div style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '50%',
                            background: '#fee2e2',
                            color: '#dc2626',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}>
                            <X size={18} />
                          </div>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontWeight: 800, fontSize: '0.92rem', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                              <span>
                                Order Cancelled by {cancelledBy.roleLabel}
                                {cancelledBy.name && cancelledBy.role !== 'admin' ? ` (${cancelledBy.name})` : ''}
                                {activeOrder.cancelledAt ? ` · ${formatDateTime(activeOrder.cancelledAt)}` : ''}
                              </span>
                            </div>
                            <div style={{
                              marginTop: '8px',
                              padding: '8px 12px',
                              borderRadius: '8px',
                              background: '#ffffff',
                              border: '1px solid #fecaca',
                              fontSize: '0.84rem',
                              color: '#0f172a',
                              lineHeight: 1.45,
                            }}>
                              <strong style={{ color: '#b91c1c' }}>Cancellation Reason: </strong>
                              <span>{activeOrder.cancelReason || `Cancelled by ${cancelledBy.roleLabel.toLowerCase()}`}</span>
                            </div>
                            <div style={{ fontSize: '0.8rem', color: '#7f1d1d', marginTop: '6px', lineHeight: 1.45 }}>
                              Stock allocation was released and cancelled orders cannot be reopened.
                              {activeOrder.paymentStatus === 'refunded'
                                ? ' Refund has been marked completed.'
                                : activeOrder.refundDueAt
                                  ? ` Refund due within 48 hours (by ${formatDateTime(activeOrder.refundDueAt)}).`
                                  : activeOrder.paymentStatus === 'refund_pending' || activeOrder.paymentStatus === 'paid'
                                    ? ' Refund due within 48 hours.'
                                    : ''}
                            </div>
                          </div>
                        </div>
                      );
                    })() : (
                      <div className="order-tracker-steps">
                        <div className="tracker-line-connector">
                          <div
                            className="tracker-line-fill"
                            style={{
                              width: activeOrder.status === 'Delivered' ? '100%' : activeOrder.status === 'Dispatched' ? '50%' : '0%'
                            }}
                          />
                        </div>

                        {/* Step 1: Placed */}
                        <div className="tracker-step-item">
                          <div className="tracker-icon-circle tracker-circle-done">
                            <Check size={18} />
                          </div>
                          <div className="tracker-step-title">Order Placed</div>
                          <div className="tracker-step-sub">Verified &amp; Confirmed</div>
                        </div>

                        {/* Step 2: Dispatched */}
                        <div className="tracker-step-item">
                          <div className={`tracker-icon-circle ${
                            activeOrder.status === 'Delivered' ? 'tracker-circle-done' :
                            activeOrder.status === 'Dispatched' ? 'tracker-circle-active' : 'tracker-circle-pending'
                          }`}>
                            <Truck size={18} />
                          </div>
                          <div className="tracker-step-title">Dispatched</div>
                          <div className="tracker-step-sub">
                            {activeOrder.status === 'Pending' ? 'Pending Transit' : 'Out for Site Delivery'}
                          </div>
                        </div>

                        {/* Step 3: Delivered */}
                        <div className="tracker-step-item">
                          <div className={`tracker-icon-circle ${
                            activeOrder.status === 'Delivered' ? 'tracker-circle-done' : 'tracker-circle-pending'
                          }`}>
                            <CheckCircle2 size={18} />
                          </div>
                          <div className="tracker-step-title">Delivered</div>
                          <div className="tracker-step-sub">
                            {activeOrder.status === 'Delivered' ? 'Site Offloaded' : 'Awaiting Delivery'}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Delivery status & estimated arrival (both shown to the customer in the app) */}
                  <div className="order-info-card" style={{ marginBottom: '20px' }}>
                    <h3 className="order-info-card-title">
                      <Clock size={14} color="#dc2626" />
                      <span>Delivery Status &amp; Estimated Arrival</span>
                    </h3>
                    <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <label
                          htmlFor="order-detail-status"
                          style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569' }}
                        >
                          ORDER STATUS
                        </label>
                        <select
                          id="order-detail-status"
                          className="web-form-select"
                          value={activeOrder.status}
                          disabled={activeOrder.status === 'Cancelled'}
                          onChange={(e) => handleStatusChange(activeOrderId, e.target.value)}
                          style={{ minWidth: '180px' }}
                        >
                          {ORDER_STATUSES.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <label
                          htmlFor="order-detail-eta"
                          style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569' }}
                        >
                          ESTIMATED DELIVERY DATE
                        </label>
                        <input
                          id="order-detail-eta"
                          type="date"
                          className="web-form-input"
                          value={activeArrival.isCustom ? activeArrival.dateInput : toDateInputValue(activeOrder.estimatedDelivery)}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (!val) {
                              setEtaDaysDraft('');
                              handleEtaChange(activeOrderId, '', null);
                              return;
                            }
                            const picked = new Date(`${val}T12:00:00`);
                            const computedDays = Math.max(
                              0,
                              Math.round((startOfLocalDay(picked).getTime() - startOfLocalDay(baseDateForEta).getTime()) / 86400000)
                            );
                            setEtaDaysDraft(String(computedDays));
                            handleEtaChange(activeOrderId, val, computedDays);
                          }}
                          disabled={!canEditEta}
                        />
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <label
                          htmlFor="order-detail-eta-days"
                          style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569' }}
                        >
                          DELIVERY DAYS (DEFAULT MAX 2)
                        </label>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <input
                            id="order-detail-eta-days"
                            type="number"
                            min={0}
                            max={365}
                            placeholder="2"
                            className="web-form-input"
                            style={{ width: '100px' }}
                            value={etaDaysDraft}
                            onChange={(e) => setEtaDaysDraft(e.target.value)}
                            disabled={!canEditEta}
                          />
                          <button
                            type="button"
                            className="btn-action-detail"
                            style={{ height: '44px', padding: '0 14px' }}
                            disabled={!canEditEta || etaDaysDraft.trim() === '' || Number(etaDaysDraft) < 0 || !Number.isFinite(Number(etaDaysDraft))}
                            onClick={() => {
                              const parsedDays = Math.min(365, Math.max(0, Math.round(Number(etaDaysDraft))));
                              const targetDate = addLocalDays(baseDateForEta, parsedDays);
                              const dateStr = toDateInputValue(targetDate);
                              setEtaDaysDraft(String(parsedDays));
                              handleEtaChange(activeOrderId, dateStr, parsedDays);
                            }}
                          >
                            Apply Days
                          </button>
                        </div>
                      </div>

                      {(activeOrder.estimatedDelivery || (activeOrder.estimatedDeliveryDays !== null && activeOrder.estimatedDeliveryDays !== undefined)) && canEditEta && (
                        <button
                          type="button"
                          className="btn-action-detail"
                          onClick={() => {
                            setEtaDaysDraft('');
                            handleEtaChange(activeOrderId, '', null);
                          }}
                          style={{ height: '44px' }}
                        >
                          Reset to Max 2 days
                        </button>
                      )}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '10px', lineHeight: 1.45 }}>
                      {activeOrder.status === 'Cancelled' ? (
                        'Cancelled orders are locked and cannot be moved back to active fulfillment.'
                      ) : (
                        <>
                          <strong>Customer &amp; Agent app display:</strong> {activeArrival.text}. Editing the date or days updates both apps immediately; resetting uses the default Max 2 days window.
                        </>
                      )}
                    </div>
                  </div>

                  {/* 2-Column Info Grid */}
                  <div className="order-detail-grid">
                    {/* Column 1: Customer & Site Info */}
                    <div className="order-info-card">
                      <h3 className="order-info-card-title">
                        <Building2 size={14} color="#dc2626" />
                        <span>Customer &amp; Delivery Site</span>
                      </h3>
                      <div className="order-info-row">
                        <span className="order-info-label">Customer / Firm:</span>
                        <span className="order-info-val">
                          {activeOrder.customer || activeOrder.shippingAddress?.fullName || 'Direct Contractor'}
                        </span>
                      </div>
                      <div className="order-info-row">
                        <span className="order-info-label">Phone Contact:</span>
                        <span className="order-info-val">
                          {activeOrder.shippingAddress?.phone || '+91 98765 43210'}
                        </span>
                      </div>
                      <div className="order-info-row">
                        <span className="order-info-label">Regional Hub:</span>
                        <span className="order-info-val">
                          {(activeOrder.assignedCity || activeOrder.location || 'Chennai')} Hub
                        </span>
                      </div>
                      <div className="order-info-row" style={{ alignItems: 'flex-start' }}>
                        <span className="order-info-label">Site Address:</span>
                        <span className="order-info-val" style={{ maxWidth: '62%' }}>
                          {formatFullAddress(activeOrder)}
                        </span>
                      </div>
                      {activeOrder.notes && (
                        <div className="order-info-row" style={{ alignItems: 'flex-start' }}>
                          <span className="order-info-label">Order Notes:</span>
                          <span className="order-info-val" style={{ maxWidth: '62%' }}>
                            {activeOrder.notes}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Column 2: Payment & Financials */}
                    <div className="order-info-card">
                      <h3 className="order-info-card-title">
                        <CreditCard size={14} color="#2563eb" />
                        <span>Payment &amp; Invoicing</span>
                      </h3>
                      <div className="order-info-row">
                        <span className="order-info-label">Payment Method:</span>
                        <span className="order-info-val">
                          {formatPaymentMethodLabel(activeOrder.paymentMethod)}
                        </span>
                      </div>
                      <div className="order-info-row">
                        <span className="order-info-label">Payment Status:</span>
                        <span className="order-info-val" style={{ color: activePaymentStatus.color }}>
                          {activePaymentStatus.text}
                        </span>
                      </div>
                      {activeOrder.status === 'Cancelled' && activeOrder.refundDueAt && activeOrder.paymentStatus !== 'refunded' && (
                        <div className="order-info-row">
                          <span className="order-info-label">Refund Due By:</span>
                          <span className="order-info-val" style={{ color: '#b45309' }}>
                            {formatDateTime(activeOrder.refundDueAt)}
                          </span>
                        </div>
                      )}
                      <div className="order-info-row">
                        <span className="order-info-label">GST Compliance:</span>
                        <span className="order-info-val">
                          {Number(activeOrder.gstAmount) > 0
                            ? `GST ${Number(activeOrder.gstRate) || 0}% (${formatCurrency(activeOrder.gstAmount)}) added to the order`
                            : 'GST included in price'}
                        </span>
                      </div>
                      <div className="order-info-row">
                        <span className="order-info-label">Site Freight:</span>
                        <span className="order-info-val" style={{ color: '#16a34a' }}>
                          {activeOrder.shippingFee > 0 ? formatCurrency(activeOrder.shippingFee) : 'FREE Bulk Logistics'}
                        </span>
                      </div>
                      <div className="order-info-row" style={{ borderTop: '1px solid #e2e8f0', marginTop: '6px', paddingTop: '8px' }}>
                        <span className="order-info-label" style={{ fontWeight: 700, color: '#0f172a' }}>Total Amount:</span>
                        <span className="order-info-val" style={{ color: '#dc2626', fontSize: '1.05rem', fontWeight: 800 }}>
                          {totalAmountDisplay}
                        </span>
                      </div>
                      <PaymentProofCard order={activeOrder} onChanged={onRefreshOrders} />
                      {canMarkRefunded && (
                        <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="btn-action-deliver"
                            disabled={isUpdatingPayment}
                            onClick={() => handleMarkRefunded(activeOrderId)}
                            style={{ padding: '7px 14px', fontSize: '0.8rem', opacity: isUpdatingPayment ? 0.6 : 1 }}
                          >
                            <RotateCcw size={13} />
                            <span>{isUpdatingPayment ? 'Updating...' : 'Mark Refund Completed'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Customer Review & Feedback */}
                  {(activeReview || activeOrder.status === 'Delivered') && (
                    <div className={activeReview ? 'review-detail-box' : 'review-detail-empty'}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                        <h3 className="order-info-card-title" style={{ margin: 0, color: activeReview ? '#92400e' : '#64748b' }}>
                          <Star
                            size={14}
                            color={activeReview ? '#f59e0b' : '#94a3b8'}
                            fill={activeReview ? '#f59e0b' : 'none'}
                          />
                          <span>Customer Review &amp; Rating</span>
                        </h3>
                        {activeReview?.reviewedAt && (
                          <span style={{ fontSize: '0.75rem', color: '#92400e', fontWeight: 600 }}>
                            Reviewed on {formatReviewDate(activeReview.reviewedAt)}
                          </span>
                        )}
                      </div>

                      {activeReview ? (
                        <div style={{ marginTop: '12px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }} aria-label={`Rated ${activeReview.rating} out of 5`}>
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                  key={star}
                                  size={18}
                                  color={star <= activeReview.rating ? '#f59e0b' : '#cbd5e1'}
                                  fill={star <= activeReview.rating ? '#f59e0b' : 'none'}
                                />
                              ))}
                            </div>
                            <span className="badge-review-rated" style={{ fontSize: '0.8rem', padding: '4px 10px' }}>
                              {activeReview.rating} / 5 · {RATING_LABELS[activeReview.rating] || 'Rated'}
                            </span>
                          </div>

                          <div className="review-comment-quote">
                            {activeReview.comment ? (
                              activeReview.comment
                            ) : (
                              <span style={{ color: '#64748b', fontStyle: 'italic' }}>
                                Customer submitted a star rating without a written comment.
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div style={{ marginTop: '8px', fontSize: '0.84rem', color: '#64748b' }}>
                          No customer review submitted yet. Once the customer submits a rating or comment for this delivered order, it will appear here automatically.
                        </div>
                      )}
                    </div>
                  )}

                  {/* Consignment Products Breakdown */}
                  <div className="consignment-box">
                    <div className="consignment-header">
                      <span>Ordered Consignment Items ({hasLineItems ? activeOrder.items.length : 1})</span>
                      <span>Packaging: 50 KG Moisture-Proof HDPE</span>
                    </div>

                    {hasLineItems ? (
                      activeOrder.items.map((item, index) => {
                        const qty = Number(item.quantity) || 1;
                        const unitPrice = Number(item.price) || 0;
                        const lineSubtotal = item.itemSubtotal ?? (unitPrice * qty);
                        return (
                          <div className="consignment-item-row" key={item.id || item.productId || `${item.name}-${index}`}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                              <div style={{
                                width: '44px',
                                height: '44px',
                                borderRadius: '8px',
                                background: '#fff1f2',
                                border: '1px solid #fecdd3',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#dc2626',
                                overflow: 'hidden',
                                flexShrink: 0
                              }}>
                                {item.image ? (
                                  <img
                                    src={item.image}
                                    alt={item.name || 'Cement bag'}
                                    style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#ffffff' }}
                                    onError={(e) => {
                                      if (!e.currentTarget.dataset.fallback) {
                                        e.currentTarget.dataset.fallback = '1';
                                        e.currentTarget.src = '/cements/petra_cement_bag.jpg';
                                      } else {
                                        e.currentTarget.style.display = 'none';
                                      }
                                    }}
                                  />
                                ) : (
                                  <ShoppingBag size={20} />
                                )}
                              </div>
                              <div>
                                <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.92rem' }}>
                                  {item.name || 'Certified Structural Grade Cement'}
                                </div>
                                <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px' }}>
                                  {qty} bags {unitPrice > 0 ? `× ${formatCurrency(unitPrice)}/bag` : ''} · Grade Standard: Certified High Compressive Strength
                                </div>
                              </div>
                            </div>

                            <div style={{ textAlign: 'right', flexShrink: 0 }}>
                              <div style={{ fontWeight: 800, color: '#dc2626', fontSize: '1rem' }}>
                                {formatCurrency(lineSubtotal)}
                              </div>
                              <div style={{ fontSize: '0.75rem', color: '#16a34a', fontWeight: 600 }}>
                                {activeOrder.status === 'Cancelled' ? 'Stock Released' : 'In Stock & Assigned'}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="consignment-item-row">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <div style={{
                            width: '44px',
                            height: '44px',
                            borderRadius: '8px',
                            background: '#fff1f2',
                            border: '1px solid #fecdd3',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#dc2626',
                            flexShrink: 0
                          }}>
                            <ShoppingBag size={20} />
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.92rem' }}>
                              {activeOrder.details || 'Cement Consignment'}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px' }}>
                              Grade Standard: Certified High Compressive Strength
                            </div>
                          </div>
                        </div>

                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <div style={{ fontWeight: 800, color: '#dc2626', fontSize: '1rem' }}>
                            {totalAmountDisplay}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#16a34a', fontWeight: 600 }}>
                            {activeOrder.status === 'Cancelled' ? 'Stock Released' : 'In Stock & Assigned'}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })()
      ) : (
        <>
          {/* Top Filter & Search Bar */}
          <div className="orders-header-card">
            <div className="orders-filter-row">
              <div>
                <h2 className="web-card-title" style={{ fontSize: '1.25rem', margin: 0, fontWeight: 800 }}>
                  Order Management
                </h2>
                <span className="web-card-subtitle" style={{ fontSize: '0.84rem', color: '#64748b', marginTop: '4px', display: 'block' }}>
                  {orders.length} active construction orders tracked live across Tamil Nadu · {reviewedCount} {reviewedCount === 1 ? 'review' : 'reviews'} received
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                {onRefreshOrders && (
                  <button
                    type="button"
                    className="btn-action-refresh"
                    onClick={handleManualRefresh}
                    disabled={isRefreshing}
                    title="Refresh orders and customer reviews"
                  >
                    <RefreshCw
                      size={14}
                      style={isRefreshing ? { animation: 'spinRefresh 0.8s linear infinite' } : undefined}
                    />
                    <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
                  </button>
                )}

                {/* Search Box */}
                <div className="orders-search-wrapper">
                  <Search size={15} color="#94a3b8" />
                  <input
                    type="text"
                    aria-label="Search orders"
                    placeholder="Search order code, customer, product..."
                    className="orders-search-input"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      aria-label="Clear search"
                      style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#94a3b8' }}
                      onClick={() => setSearchQuery('')}
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                {/* Filter Tabs with Live Counters */}
                <div className="orders-filter-tabs" role="tablist" aria-label="Filter orders by status">
                  {[
                    { key: 'All', label: 'All', count: counts.All },
                    { key: 'Pending', label: 'Pending', count: counts.Pending },
                    { key: 'Dispatched', label: 'Dispatched', count: counts.Dispatched },
                    { key: 'Delivered', label: 'Delivered', count: counts.Delivered },
                    { key: 'Cancelled', label: 'Cancelled', count: counts.Cancelled },
                  ].map(tab => (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={filterTab === tab.key}
                      key={tab.key}
                      className={`orders-filter-tab ${filterTab === tab.key ? 'active' : ''}`}
                      onClick={() => setFilterTab(tab.key)}
                    >
                      <span>{tab.label}</span>
                      <span className="orders-filter-count">{tab.count}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filterTab === 'Cancelled' && (
              <div className="cancelled-summary-strip">
                <div className="cancelled-stat-group">
                  <span className="cancelled-stat-pill">
                    Total Cancelled: <strong>{counts.Cancelled}</strong>
                  </span>
                  <span className="cancelled-stat-pill">
                    By Customer: <strong>{cancelledByCustomerCount}</strong>
                  </span>
                  <span className="cancelled-stat-pill">
                    By Agent: <strong>{cancelledByAgentCount}</strong>
                  </span>
                  <span className={`cancelled-stat-pill ${pendingRefundCount > 0 ? 'pending-refund' : ''}`}>
                    Refund Pending: <strong>{pendingRefundCount}</strong>
                  </span>
                </div>
                <span style={{ fontSize: '0.76rem', color: '#64748b', fontWeight: 500 }}>
                  Cancelled consignments automatically release plant stock and track 48-hour refunds.
                </span>
              </div>
            )}
          </div>

          {/* Orders Desktop Table */}
          {(() => {
            const isCancelledView = filterTab === 'Cancelled';
            return (
              <div className="web-card" style={{ padding: '0', overflow: 'hidden' }}>
                <div className="table-responsive">
                  <table className="web-table orders-table">
                    <thead>
                      <tr>
                        <th style={{ width: '145px' }}>Order Code</th>
                        <th>Customer &amp; Location</th>
                        <th>Product &amp; Quantity</th>
                        <th style={{ width: '130px' }}>Amount</th>
                        {isCancelledView ? (
                          <>
                            <th style={{ minWidth: '250px' }}>Cancelled By &amp; Reason</th>
                            <th style={{ width: '185px' }}>Refund Status</th>
                          </>
                        ) : (
                          <>
                            <th style={{ minWidth: '215px' }}>Status</th>
                            <th style={{ width: '185px' }}>Customer Review</th>
                          </>
                        )}
                        <th style={{ width: isCancelledView ? '220px' : '215px' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredOrders.length === 0 ? (
                        <tr>
                          <td colSpan={7} style={{ textAlign: 'center', padding: '48px 20px', color: '#64748b' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                              <ShoppingBag size={38} color="#cbd5e1" />
                              <div style={{ fontWeight: 700, fontSize: '1rem', color: '#334155' }}>No orders found</div>
                              <div style={{ fontSize: '0.82rem' }}>
                                {searchQuery ? 'No orders match your search criteria. Clear search to view all.' : 'No orders in this status category.'}
                              </div>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        filteredOrders.map(ord => {
                          const orderId = ord.id || ord.code;
                          const orderCode = String(
                            ord.code ||
                              ord.orderNumber ||
                              (ord.id ? String(ord.id).slice(-8).toUpperCase() : 'ORDER')
                          ).replace(/^#+/, '');
                          const isPending = ord.status === 'Pending';
                          const isDispatched = ord.status === 'Dispatched';
                          const isDelivered = ord.status === 'Delivered';
                          const isCancelled = ord.status === 'Cancelled';
                          const orderReview = getOrderReview(ord);
                          const rowArrival = resolveOrderArrivalSummary(ord);
                          const rowRefundStatus = isCancelled ? paymentStatusLabel(ord) : null;
                          const rowCancelledBy = isCancelled ? getCancelledByInfo(ord) : null;
                          const cancelledAtText = isCancelled ? formatCancelledTime(ord.cancelledAt) : '';
                          const placedDate = ord.createdAt ? formatOrderDate(ord.createdAt) : '';
                          const formattedDetails = formatOrderDetails(ord.details);
                          const canRowMarkRefunded =
                            isCancelled &&
                            ord.paymentStatus !== 'refunded' &&
                            ['paid', 'partial', 'refund_pending'].includes(ord.paymentStatus || '');

                          return (
                            <tr key={orderId}>
                              <td>
                                <button
                                  type="button"
                                  className="order-code-badge"
                                  style={{ cursor: 'pointer', fontFamily: 'inherit' }}
                                  title="Click to view details"
                                  aria-label={`View details for order ${orderCode}`}
                                  onClick={() => openOrderDetails(ord)}
                                >
                                  {orderCode}
                                </button>
                                {placedDate && placedDate !== 'Verified Order' && (
                                  <div className="order-sub-date">{placedDate}</div>
                                )}
                              </td>
                              <td>
                                <div style={{ fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                  <span>{ord.customer || 'Direct Contractor'}</span>
                                  {ord.bookedByRole === 'agent' && (
                                    <span style={{
                                      fontSize: '0.66rem',
                                      fontWeight: 700,
                                      background: '#eef2ff',
                                      color: '#4338ca',
                                      border: '1px solid #c7d2fe',
                                      padding: '1px 7px',
                                      borderRadius: '999px'
                                    }}>
                                      Agent Booking
                                    </span>
                                  )}
                                </div>
                                <div style={{ fontSize: '0.75rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '3px' }}>
                                  <MapPin size={11} color="#94a3b8" />
                                  <span>{ord.location || 'Chennai'} Hub</span>
                                </div>
                              </td>
                              <td>
                                <div style={{ fontWeight: 600, color: '#1e293b', lineHeight: 1.4 }}>{formattedDetails}</div>
                              </td>
                              <td>
                                <div className="order-amount-val">{ord.amount}</div>
                                <div className="order-amount-method">
                                  {String(ord.paymentMethod || '').toLowerCase() === 'cod'
                                    ? 'COD'
                                    : String(ord.paymentMethod || '').toLowerCase() === 'bank_transfer'
                                      ? 'Bank Transfer'
                                      : String(ord.paymentMethod || '').toLowerCase() === 'razorpay'
                                        ? 'Razorpay'
                                        : 'Online Pay'}
                                </div>
                              </td>

                              {isCancelledView ? (
                                <>
                                  <td>
                                    <div className="cancel-meta-stack">
                                      <div className="cancel-top-badges">
                                        <span className="badge-status-cancelled">
                                          <X size={11} /> Cancelled
                                        </span>
                                        {rowCancelledBy && (
                                          <span
                                            className="cancel-role-chip"
                                            style={{
                                              background: rowCancelledBy.bg,
                                              color: rowCancelledBy.color,
                                              border: `1px solid ${rowCancelledBy.border}`,
                                            }}
                                          >
                                            {rowCancelledBy.shortPill}
                                          </span>
                                        )}
                                        {rowCancelledBy?.name && rowCancelledBy.role !== 'admin' && (
                                          <span className="cancel-actor-name">{rowCancelledBy.name}</span>
                                        )}
                                      </div>

                                      {(ord.cancelReason || cancelledAtText) && (
                                        <div className="cancel-reason-note" title={ord.cancelReason || ''}>
                                          {ord.cancelReason ? (
                                            <>
                                              <strong>Reason:</strong> {ord.cancelReason}
                                            </>
                                          ) : null}
                                          {ord.cancelReason && cancelledAtText ? ' · ' : null}
                                          {cancelledAtText ? (
                                            <span style={{ color: '#64748b', fontSize: '0.7rem' }}>{cancelledAtText}</span>
                                          ) : null}
                                        </div>
                                      )}
                                    </div>
                                  </td>
                                  <td>
                                    {rowRefundStatus && (
                                      <div>
                                        <span
                                          className="badge-refund-pill"
                                          style={{
                                            background: rowRefundStatus.bg,
                                            color: rowRefundStatus.color,
                                            border: `1px solid ${rowRefundStatus.border}`,
                                          }}
                                          title={rowRefundStatus.text}
                                        >
                                          {rowRefundStatus.shortText}
                                        </span>
                                      </div>
                                    )}
                                  </td>
                                </>
                              ) : (
                                <>
                                  <td>
                                    {isPending && (
                                      <span className="badge-status-pending">
                                        <Clock size={11} /> Pending
                                      </span>
                                    )}
                                    {isDispatched && (
                                      <span className="badge-status-dispatched">
                                        <Truck size={11} /> Dispatched
                                      </span>
                                    )}
                                    {isDelivered && (
                                      <span className="badge-status-delivered">
                                        <CheckCircle2 size={11} /> Delivered
                                      </span>
                                    )}
                                    {isCancelled && (
                                      <div className="cancel-meta-stack">
                                        <div className="cancel-top-badges">
                                          <span className="badge-status-cancelled">
                                            <X size={11} /> Cancelled
                                          </span>
                                          {rowCancelledBy && (
                                            <span
                                              className="cancel-role-chip"
                                              style={{
                                                background: rowCancelledBy.bg,
                                                color: rowCancelledBy.color,
                                                border: `1px solid ${rowCancelledBy.border}`,
                                              }}
                                              title={ord.cancelReason || ''}
                                            >
                                              {rowCancelledBy.shortPill}
                                            </span>
                                          )}
                                        </div>
                                        {(rowCancelledBy?.name || ord.cancelReason) && (
                                          <div
                                            className="cancel-reason-note"
                                            title={ord.cancelReason || rowCancelledBy?.name || ''}
                                          >
                                            {rowCancelledBy?.name && rowCancelledBy.role !== 'admin' && (
                                              <span style={{ fontWeight: 700, color: '#0f172a' }}>
                                                {rowCancelledBy.name}
                                              </span>
                                            )}
                                            {rowCancelledBy?.name && rowCancelledBy.role !== 'admin' && ord.cancelReason ? ' · ' : ''}
                                            {ord.cancelReason ? `"${ord.cancelReason}"` : ''}
                                          </div>
                                        )}
                                        {rowRefundStatus && (
                                          <div style={{ fontSize: '0.71rem', color: rowRefundStatus.color, fontWeight: 700 }}>
                                            {rowRefundStatus.shortText}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                    {(isPending || isDispatched) && (
                                      <div style={{ fontSize: '0.72rem', color: rowArrival.isCustom ? '#475569' : '#64748b', marginTop: '4px', fontWeight: 600 }}>
                                        {rowArrival.isCustom ? `ETA ${rowArrival.text}` : rowArrival.text}
                                      </div>
                                    )}
                                  </td>
                                  <td>
                                    {orderReview ? (
                                      <div>
                                        <span className="badge-review-rated">
                                          <Star size={11} fill="#f59e0b" color="#f59e0b" />
                                          <span>{orderReview.rating}/5</span>
                                        </span>
                                        {orderReview.comment ? (
                                          <div className="review-comment-preview" title={orderReview.comment}>
                                            “{orderReview.comment}”
                                          </div>
                                        ) : (
                                          <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '4px' }}>
                                            Star rating only
                                          </div>
                                        )}
                                      </div>
                                    ) : isDelivered ? (
                                      <span className="badge-review-awaiting">Awaiting review</span>
                                    ) : (
                                      <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>—</span>
                                    )}
                                  </td>
                                </>
                              )}

                              <td>
                                <div className="order-actions-cell">
                                  {/* SHOW FULL DETAIL BUTTON */}
                                  <button
                                    type="button"
                                    className="btn-action-detail"
                                    onClick={() => openOrderDetails(ord)}
                                    title="View full order breakdown, customer info & tax invoice"
                                  >
                                    <Eye size={13} color="#2563eb" />
                                    <span>Details</span>
                                  </button>

                                  {/* QUICK MARK REFUNDED FOR CANCELLED ORDERS */}
                                  {canRowMarkRefunded && (
                                    <button
                                      type="button"
                                      className="btn-action-refund"
                                      disabled={isUpdatingPayment}
                                      onClick={() => handleMarkRefunded(orderId)}
                                      title="Mark 48-hour customer refund as completed"
                                    >
                                      <RotateCcw size={12} />
                                      <span>Mark Refunded</span>
                                    </button>
                                  )}

                                  {/* REDESIGNED DISPATCH BUTTON */}
                                  {isPending && (
                                    <button
                                      type="button"
                                      className="btn-action-dispatch"
                                      onClick={() => handleStatusChange(orderId, 'Dispatched')}
                                      title="Dispatch truck consignment from plant hub"
                                    >
                                      <Truck size={13} />
                                      <span>Dispatch</span>
                                    </button>
                                  )}

                                  {/* REDESIGNED MARK DELIVERED BUTTON */}
                                  {isDispatched && (
                                    <button
                                      type="button"
                                      className="btn-action-deliver"
                                      onClick={() => handleStatusChange(orderId, 'Delivered')}
                                      title="Confirm unloading and complete delivery"
                                    >
                                      <CheckCircle2 size={13} />
                                      <span>Mark Delivered</span>
                                    </button>
                                  )}

                                  {/* COMPLETED PILL */}
                                  {isDelivered && (
                                    <span className="badge-action-completed">
                                      <CheckCircle2 size={13} />
                                      <span>Delivered</span>
                                    </span>
                                  )}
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
            );
          })()}
        </>
      )}

      {/* Centered Confirmation Modal */}
      {confirmDialog && (
        <ConfirmModal
          isOpen={!!confirmDialog}
          title={confirmDialog.title}
          itemName={confirmDialog.itemName}
          confirmText={confirmDialog.confirmText}
          variant={confirmDialog.variant || 'danger'}
          showReasonInput={Boolean(confirmDialog.showReasonInput)}
          reasonLabel={confirmDialog.reasonLabel}
          reasonPlaceholder={confirmDialog.reasonPlaceholder}
          onConfirm={confirmDialog.onConfirm}
          onClose={() => setConfirmDialog(null)}
        />
      )}
    </div>
  );
}
