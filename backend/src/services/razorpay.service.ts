import crypto from 'crypto';
import mongoose from 'mongoose';
import { Order } from '../models/order.model';
import { Payment } from '../models/payment.model';
import { User } from '../models/user.model';

const RZP_API = 'https://api.razorpay.com/v1';

function createHttpError(statusCode: number, message: string): Error & { statusCode: number } {
  return Object.assign(new Error(message), { statusCode });
}

function timingSafeEqualHex(a: string, b: string): boolean {
  try {
    const ba = Buffer.from(String(a || ''), 'utf8');
    const bb = Buffer.from(String(b || ''), 'utf8');
    return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

const hmacHex = (secret: string, payload: string | Buffer) => crypto.createHmac('sha256', secret).update(payload).digest('hex');

const METHOD_LABELS: Record<string, string> = {
  upi: 'UPI',
  card: 'Credit / Debit Card',
  netbanking: 'Net Banking',
  wallet: 'Wallet',
  emi: 'EMI',
  paylater: 'Pay Later',
};

export class RazorpayService {
  private get keyId(): string {
    return String(process.env.RAZORPAY_KEY_ID || '').trim();
  }
  private get keySecret(): string {
    return String(process.env.RAZORPAY_KEY_SECRET || '').trim();
  }

  isConfigured(): boolean {
    return Boolean(this.keyId && this.keySecret);
  }

  private assertConfigured(): void {
    if (!this.isConfigured()) {
      throw createHttpError(503, 'Online payment is not available right now. Please try another payment method.');
    }
  }

  private async rzp(method: 'GET' | 'POST', path: string, body?: any): Promise<any> {
    this.assertConfigured();
    const res = await fetch(`${RZP_API}${path}`, {
      method,
      headers: {
        Authorization: 'Basic ' + Buffer.from(`${this.keyId}:${this.keySecret}`).toString('base64'),
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      const desc = data?.error?.description || `Razorpay request failed (${res.status})`;
      console.error('[Razorpay] API error', method, path, res.status, desc);
      throw createHttpError(res.status === 401 ? 502 : 400, res.status === 401 ? 'Payment gateway is misconfigured. Please contact support.' : desc);
    }
    return data;
  }

  // ---------- Native checkout ----------

  private async loadOwnedOrder(userId: string, orderId: string): Promise<any> {
    const cleanId = String(orderId || '').trim().replace(/^#+/, '');
    const order = mongoose.Types.ObjectId.isValid(cleanId)
      ? await Order.findById(cleanId)
      : await Order.findOne({ orderNumber: cleanId });
    if (!order || String(order.user) !== String(userId)) throw createHttpError(404, 'Order not found.');
    return order;
  }

  /**
   * Creates (or reuses) the Razorpay order for an unpaid order and returns what the native checkout SDK needs.
   * The amount always comes from the stored order, never from the client.
   */
  async initNativeCheckout(userId: string, orderId: string): Promise<any> {
    this.assertConfigured();
    const order = await this.loadOwnedOrder(userId, orderId);
    if (order.orderStatus === 'cancelled') throw createHttpError(400, 'This order was cancelled.');
    if (order.paymentStatus === 'paid') throw createHttpError(400, 'This order is already paid.');
    if (order.paymentMethod !== 'razorpay') throw createHttpError(400, 'This order is not set up for online payment.');

    const amountPaise = Math.round(Number(order.totalAmount) * 100);
    if (!Number.isFinite(amountPaise) || amountPaise < 100) throw createHttpError(400, 'Invalid order amount.');

    if (!order.razorpay?.orderId || order.razorpay.amountPaise !== amountPaise) {
      const rzpOrder = await this.rzp('POST', '/orders', {
        amount: amountPaise,
        currency: 'INR',
        receipt: String(order.orderNumber).slice(0, 40),
        notes: { orderNumber: order.orderNumber, orderId: String(order._id) },
      });
      order.razorpay = { orderId: rzpOrder.id, amountPaise, status: 'created', paymentId: undefined, method: undefined, paidAt: null };
      await order.save();
    }

    const owner: any = await User.findById(order.user).select('fullName email phone').lean();
    return {
      keyId: this.keyId,
      razorpayOrderId: order.razorpay.orderId,
      amountPaise,
      currency: 'INR',
      orderNumber: order.orderNumber,
      prefill: {
        name: order.shippingAddress?.fullName || owner?.fullName || '',
        email: owner?.email || '',
        contact: String(order.shippingAddress?.phone || owner?.phone || '').replace(/[^0-9+]/g, ''),
      },
    };
  }

  /**
   * The native SDK hands the app { payment_id, order_id, signature }. The signature is verified here with the
   * secret key, then the payment is fetched from Razorpay and captured before the order is marked paid.
   */
  async verifyNativePayment(userId: string, orderId: string, body: any): Promise<any> {
    const order = await this.loadOwnedOrder(userId, orderId);
    const paymentId = String(body?.razorpay_payment_id || '');
    const rzpOrderId = String(body?.razorpay_order_id || '');
    const signature = String(body?.razorpay_signature || '');
    if (!paymentId || !signature) throw createHttpError(400, 'Missing payment details.');
    if (!order.razorpay?.orderId || rzpOrderId !== order.razorpay.orderId) {
      throw createHttpError(400, 'Payment does not match this order.');
    }
    const expected = hmacHex(this.keySecret, `${rzpOrderId}|${paymentId}`);
    if (!timingSafeEqualHex(expected, signature)) {
      console.warn('[Razorpay] Signature mismatch for order', order.orderNumber);
      throw createHttpError(400, 'Payment verification failed. If money was deducted it will be refunded automatically.');
    }
    await this.confirmPayment(order._id, paymentId);
    return this.reconcile(userId, orderId);
  }

  // ---------- Verification & capture ----------

  /**
   * Fetches the payment from Razorpay (never trusts the client), captures it if it is only authorised,
   * checks order/amount/currency, then marks the order paid exactly once.
   */
  async confirmPayment(orderMongoId: any, paymentId: string): Promise<boolean> {
    const order: any = await Order.findById(orderMongoId);
    if (!order || !order.razorpay?.orderId) return false;
    if (order.paymentStatus === 'paid' && order.razorpay.paymentId === paymentId) return true;

    let payment = await this.rzp('GET', `/payments/${encodeURIComponent(paymentId)}`);
    if (payment.order_id !== order.razorpay.orderId) {
      console.error('[Razorpay] order mismatch', payment.order_id, order.razorpay.orderId);
      return false;
    }
    if (payment.currency !== 'INR' || Number(payment.amount) !== Number(order.razorpay.amountPaise)) {
      console.error('[Razorpay] amount mismatch for', order.orderNumber, payment.amount, order.razorpay.amountPaise);
      return false;
    }
    if (payment.status === 'authorized') {
      try {
        payment = await this.rzp('POST', `/payments/${encodeURIComponent(paymentId)}/capture`, {
          amount: payment.amount,
          currency: 'INR',
        });
      } catch (err: any) {
        // Auto-capture may have captured it between our fetch and capture call
        payment = await this.rzp('GET', `/payments/${encodeURIComponent(paymentId)}`);
        if (payment.status !== 'captured') throw err;
      }
    }
    if (payment.status !== 'captured') return false;

    await this.markPaid(order._id, payment);
    return true;
  }

  /** Idempotent: only the first successful confirmation flips the order to paid. */
  private async markPaid(orderMongoId: any, payment: any): Promise<void> {
    const now = new Date();
    const claimed: any = await Order.findOneAndUpdate(
      { _id: orderMongoId, paymentStatus: { $in: ['pending', 'failed'] }, orderStatus: { $ne: 'cancelled' } },
      {
        $set: {
          paymentStatus: 'paid',
          refundStatus: 'none',
          refundDueAt: null,
          'razorpay.paymentId': payment.id,
          'razorpay.method': payment.method || '',
          'razorpay.status': 'paid',
          'razorpay.paidAt': now,
        },
      },
      { new: true }
    );

    if (!claimed) {
      const cur: any = await Order.findById(orderMongoId);
      if (!cur) return;
      if (cur.paymentStatus === 'paid') return; // already processed (callback + webhook race)
      if (cur.orderStatus === 'cancelled') {
        // Customer paid after the order was cancelled: money was captured, so it must be refunded
        cur.paymentStatus = 'refund_pending';
        cur.refundStatus = 'pending';
        cur.refundDueAt = cur.refundDueAt || new Date(Date.now() + 48 * 60 * 60 * 1000);
        cur.razorpay = { ...(cur.razorpay?.toObject?.() || {}), paymentId: payment.id, method: payment.method || '', status: 'paid', paidAt: now };
        await cur.save();
        await this.upsertPaymentRecord(cur, payment, 'Refund Pending');
        console.warn('[Razorpay] Payment captured for CANCELLED order', cur.orderNumber, '- refund needed for', payment.id);
      }
      return;
    }
    await this.upsertPaymentRecord(claimed, payment, 'Paid');
  }

  private async upsertPaymentRecord(order: any, payment: any, status: 'Paid' | 'Refund Pending'): Promise<void> {
    try {
      const name = order.shippingAddress?.fullName || 'Customer';
      const mode = `Razorpay - ${METHOD_LABELS[payment.method] || payment.method || 'Online'}`;
      const amount = Number(order.totalAmount) || 0;
      await Payment.findOneAndUpdate(
        { orderCode: order.orderNumber },
        {
          $set: { status, referenceId: payment.id, mode },
          $setOnInsert: {
            name,
            initials: name.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase() || 'CU',
            date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
            amount: '\u20B9' + amount.toLocaleString('en-IN'),
            numericAmount: amount,
            orderCode: order.orderNumber,
          },
        },
        { upsert: true }
      );
    } catch (err: any) {
      console.error('[Razorpay] Payment record sync failed:', err.message);
    }
  }

  /**
   * Called by the app after the checkout browser closes. If the callback has not landed yet (or the customer
   * closed the browser right after paying), look the payment up on Razorpay so a paid order is never missed.
   */
  async reconcile(userId: string, orderId: string): Promise<any> {
    const order = await this.loadOwnedOrder(userId, orderId);
    if (order.paymentStatus !== 'paid' && order.razorpay?.orderId && this.isConfigured()) {
      try {
        const list = await this.rzp('GET', `/orders/${encodeURIComponent(order.razorpay.orderId)}/payments`);
        const items: any[] = Array.isArray(list?.items) ? list.items : [];
        const good = items.find((p) => p.status === 'captured') || items.find((p) => p.status === 'authorized');
        if (good) await this.confirmPayment(order._id, good.id);
      } catch (err: any) {
        console.error('[Razorpay] reconcile failed:', err.message);
      }
    }
    const fresh: any = await Order.findById(order._id);
    return {
      paid: fresh?.paymentStatus === 'paid',
      paymentStatus: fresh?.paymentStatus,
      orderStatus: fresh?.orderStatus,
      orderNumber: fresh?.orderNumber,
      paymentId: fresh?.razorpay?.paymentId || '',
    };
  }

  // ---------- Webhook (server-to-server safety net) ----------

  async handleWebhook(rawBody: Buffer | undefined, signature: string): Promise<void> {
    const secret = String(process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
    if (!secret) throw createHttpError(503, 'Webhook secret is not configured.');
    if (!rawBody || !timingSafeEqualHex(hmacHex(secret, rawBody), String(signature || ''))) {
      throw createHttpError(400, 'Invalid webhook signature.');
    }
    const event = JSON.parse(rawBody.toString('utf8'));
    const name: string = event?.event || '';
    const payment = event?.payload?.payment?.entity;
    if (!payment?.order_id) return;

    if (name === 'payment.captured' || name === 'payment.authorized' || name === 'order.paid') {
      const order: any = await Order.findOne({ 'razorpay.orderId': payment.order_id });
      if (order) await this.confirmPayment(order._id, payment.id);
    } else if (name === 'payment.failed') {
      // Do not mark the order failed: the customer can retry within the same Razorpay order
      console.log('[Razorpay] payment.failed for', payment.order_id, payment.error_description || '');
    }
  }
}

export const razorpayService = new RazorpayService();
