import mongoose from 'mongoose';
import { Payment, PaymentRecordStatus } from '../models/payment.model';
import { Order } from '../models/order.model';

export const INITIAL_PAYMENTS_SEED = [
  { initials: 'RK', name: 'Ravi Kumar', mode: 'UPI / NetBanking', date: '03 Oct', amount: '\u20B9142,500', numericAmount: 142500, status: 'Paid', referenceId: 'UPI-9840-7712' },
  { initials: 'SM', name: 'Sri Murugan Traders', mode: 'Bank NEFT', date: '01 Oct', amount: '\u20B9123,400', numericAmount: 123400, status: 'Pending', referenceId: 'NEFT-AXIS-2045' },
  { initials: 'AB', name: 'Arun Builders', mode: 'Cheque RTGS', date: '28 Sep', amount: '\u20B9179,000', numericAmount: 179000, status: 'Paid', referenceId: 'RTGS-HDFC-9912' },
  { initials: 'VH', name: 'Vel Hardware', mode: 'UPI', date: '28 Sep', amount: '\u20B9118,200', numericAmount: 118200, status: 'Failed', referenceId: 'UPI-FAIL-4402' },
];

const ORDER_PAYMENT_MODE_MAP: Record<string, string> = {
  online: 'UPI / NetBanking',
  upi: 'UPI & GPay',
  netbanking: 'Net Banking',
  credit_card: 'Credit Card',
  bank_transfer: 'Bank Transfer',
  cod: 'Cash on Delivery (COD)',
  card: 'Credit / Debit Card',
  razorpay: 'Razorpay (UPI / Card / NetBanking)',
};

const VALID_PAYMENT_RECORD_STATUSES: PaymentRecordStatus[] = [
  'Paid',
  'Pending',
  'Failed',
  'Refund Pending',
  'Refunded',
];

function derivePaymentRecordStatus(ord: any): PaymentRecordStatus {
  if (ord.paymentStatus === 'refunded') return 'Refunded';
  if (ord.paymentStatus === 'refund_pending') return 'Refund Pending';
  if (ord.paymentStatus === 'failed') return 'Failed';
  if (ord.orderStatus === 'cancelled') {
    if (ord.paymentStatus === 'paid' || ord.paymentStatus === 'partial') return 'Refund Pending';
    return 'Pending';
  }
  return ord.paymentStatus === 'paid' ? 'Paid' : 'Pending';
}

export class PaymentService {
  async seedPaymentsIfNeeded(): Promise<void> {
    try {
      const count = await Payment.countDocuments();
      if (count === 0) {
        console.log('[PaymentService] Seeding initial 4 transaction records...');
        await Payment.insertMany(INITIAL_PAYMENTS_SEED);
        console.log('[PaymentService] Payment transactions seeded successfully.');
      }
    } catch (err: any) {
      console.error('[PaymentService] Seeding error:', err.message);
    }
  }

  async getAllPayments(): Promise<any[]> {
    // Synchronize all orders from users into Payment records
    try {
      const orders = await Order.find().sort({ createdAt: -1 });
      for (const ord of orders) {
        const orderNum = ord.orderNumber || (ord._id ? `PC-${ord._id.toString().slice(-5).toUpperCase()}` : '');
        if (!orderNum) continue;

        const statusVal = derivePaymentRecordStatus(ord);
        const mappedMode = ORDER_PAYMENT_MODE_MAP[ord.paymentMethod] || 'UPI / NetBanking';
        const existing = await Payment.findOne({ orderCode: orderNum });
        if (!existing) {
          const custName = (ord.shippingAddress && ord.shippingAddress.fullName) 
            || (ord.user && (ord.user as any).fullName) 
            || 'Direct Customer';
          const initials = custName.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase() || 'CU';
          const num = ord.totalAmount || 0;
          const orderDate = ord.createdAt ? new Date(ord.createdAt) : new Date();
          const dateStr = orderDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });

          await Payment.create({
            name: custName,
            initials,
            mode: mappedMode,
            date: dateStr,
            amount: '\u20B9' + num.toLocaleString('en-IN'),
            numericAmount: num,
            status: statusVal,
            referenceId: `UPI-${orderNum.replace(/[^0-9]/g, '') || Math.floor(1000 + Math.random() * 9000)}`,
            orderCode: orderNum,
            createdAt: orderDate,
          });
        } else {
          let dirty = false;
          if ((statusVal === 'Refund Pending' || statusVal === 'Refunded') && existing.status !== statusVal) {
            existing.status = statusVal;
            dirty = true;
          } else if (statusVal === 'Paid' && existing.status === 'Pending') {
            existing.status = 'Paid';
            dirty = true;
          }
          if (dirty) {
            await existing.save();
          }
        }
      }
    } catch (err: any) {
      console.warn('[PaymentService] Error syncing user orders to payments:', err.message);
    }

    const payments = await Payment.find().sort({ createdAt: -1 });
    return payments.map(p => ({
      id: p._id.toString(),
      _id: p._id.toString(),
      initials: p.initials,
      name: p.name,
      mode: p.mode,
      date: p.date,
      amount: p.amount,
      numericAmount: p.numericAmount,
      status: p.status,
      referenceId: p.referenceId || '',
      orderCode: p.orderCode || '',
      createdAt: p.createdAt,
    }));
  }

  async createPayment(data: any): Promise<any> {
    const initials = data.initials || data.name.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase() || 'PM';
    const num = typeof data.amount === 'number' ? data.amount : parseInt(String(data.amount).replace(/[^0-9]/g, '')) || 0;
    const formattedAmount = String(data.amount).startsWith('\u20B9') ? data.amount : ('\u20B9' + num.toLocaleString('en-IN'));

    const payment = new Payment({
      name: data.name,
      initials,
      mode: data.mode || 'UPI / NetBanking',
      date: data.date || new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
      amount: formattedAmount,
      numericAmount: num,
      status: data.status || 'Paid',
      referenceId: data.referenceId || `TXN-${Date.now().toString().slice(-6)}`,
      orderCode: data.orderCode || '',
    });
    await payment.save();
    return {
      id: payment._id.toString(),
      _id: payment._id.toString(),
      initials: payment.initials,
      name: payment.name,
      mode: payment.mode,
      date: payment.date,
      amount: payment.amount,
      status: payment.status,
      referenceId: payment.referenceId,
      orderCode: payment.orderCode,
    };
  }

  async updatePaymentStatus(id: string, status: PaymentRecordStatus): Promise<any | null> {
    if (!VALID_PAYMENT_RECORD_STATUSES.includes(status)) {
      const err: any = new Error(`Invalid payment status "${status}".`);
      err.statusCode = 400;
      throw err;
    }

    const cleanId = String(id || '').trim().replace(/^#+/, '');
    let payment = mongoose.Types.ObjectId.isValid(cleanId)
      ? await Payment.findByIdAndUpdate(cleanId, { status }, { new: true })
      : await Payment.findOneAndUpdate({ orderCode: cleanId }, { status }, { new: true });

    let linkedOrder: any = null;
    if (!payment) {
      linkedOrder = mongoose.Types.ObjectId.isValid(cleanId)
        ? await Order.findById(cleanId)
        : cleanId
          ? await Order.findOne({ orderNumber: cleanId })
          : null;

      if (linkedOrder) {
        const orderNum = linkedOrder.orderNumber || `PC-${linkedOrder._id.toString().slice(-5).toUpperCase()}`;
        payment = await Payment.findOneAndUpdate({ orderCode: orderNum }, { status }, { new: true });
        if (!payment) {
          const custName =
            (linkedOrder.shippingAddress && linkedOrder.shippingAddress.fullName) ||
            (linkedOrder.user && (linkedOrder.user as any).fullName) ||
            'Direct Customer';
          const initials =
            custName
              .split(' ')
              .map((n: string) => n[0])
              .join('')
              .substring(0, 2)
              .toUpperCase() || 'CU';
          const num = linkedOrder.totalAmount || 0;
          const orderDate = linkedOrder.createdAt ? new Date(linkedOrder.createdAt) : new Date();
          const dateStr = orderDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
          payment = await Payment.create({
            name: custName,
            initials,
            mode: ORDER_PAYMENT_MODE_MAP[linkedOrder.paymentMethod] || 'UPI / NetBanking',
            date: dateStr,
            amount: '\u20B9' + num.toLocaleString('en-IN'),
            numericAmount: num,
            status,
            referenceId: `UPI-${orderNum.replace(/[^0-9]/g, '') || Math.floor(1000 + Math.random() * 9000)}`,
            orderCode: orderNum,
            createdAt: orderDate,
          });
        }
      }
    }

    if (!payment) return null;

    if (!linkedOrder && payment.orderCode) {
      linkedOrder = await Order.findOne({ orderNumber: payment.orderCode });
    }
    if (linkedOrder) {
      if (status === 'Refunded') {
        linkedOrder.paymentStatus = 'refunded';
        linkedOrder.refundStatus = 'completed';
      } else if (status === 'Refund Pending') {
        linkedOrder.paymentStatus = 'refund_pending';
        linkedOrder.refundStatus = 'pending';
        if (!linkedOrder.refundDueAt) {
          linkedOrder.refundDueAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
        }
      } else if (status === 'Paid' && linkedOrder.orderStatus !== 'cancelled') {
        linkedOrder.paymentStatus = 'paid';
        linkedOrder.refundStatus = 'none';
        linkedOrder.refundDueAt = null;
        if (linkedOrder.paymentProof && linkedOrder.paymentProof.status === 'submitted') {
          linkedOrder.paymentProof.status = 'verified';
          linkedOrder.paymentProof.reviewedAt = new Date();
          linkedOrder.markModified('paymentProof');
        }
      } else if (status === 'Pending' && linkedOrder.orderStatus !== 'cancelled') {
        linkedOrder.paymentStatus = 'pending';
      } else if (status === 'Failed' && linkedOrder.orderStatus !== 'cancelled') {
        linkedOrder.paymentStatus = 'failed';
      }
      await linkedOrder.save().catch(() => undefined);
    }

    return {
      id: payment._id.toString(),
      _id: payment._id.toString(),
      initials: payment.initials,
      name: payment.name,
      mode: payment.mode,
      date: payment.date,
      amount: payment.amount,
      numericAmount: payment.numericAmount,
      status: payment.status,
      referenceId: payment.referenceId || '',
      orderCode: payment.orderCode,
      createdAt: payment.createdAt,
    };
  }
}

export const paymentService = new PaymentService();
