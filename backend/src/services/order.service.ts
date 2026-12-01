import mongoose from 'mongoose';
import { Order, IOrder } from '../models/order.model';
import { Cart } from '../models/cart.model';
import { Product } from '../models/product.model';
import { User } from '../models/user.model';
import { Commission } from '../models/commission.model';
import { Payment, PaymentRecordStatus } from '../models/payment.model';
import { cityService } from './city.service';
import { settingsService } from './settings.service';
import { notificationService } from './notification.service';
import { razorpayService } from './razorpay.service';
import { OrderResponse, CreateOrderDto, UpdateOrderStatusDto } from '../types/order.types';

// Error carrying an HTTP status; the order controller returns it to the client as-is
function createHttpError(statusCode: number, message: string): Error & { statusCode: number } {
  return Object.assign(new Error(message), { statusCode });
}

export class OrderService {
  sanitizeOrder(order: any): any {
    const items = (order.items || []).map((item: any) => ({
      id: item._id ? item._id.toString() : '',
      productId: item.product ? (item.product._id ? item.product._id.toString() : item.product.toString()) : '',
      name: item.name,
      image: item.image,
      price: item.price,
      quantity: item.quantity,
      itemSubtotal: item.itemSubtotal,
    }));

    const statusMap: Record<string, string> = {
      pending: 'Pending',
      processing: 'Pending',
      dispatched: 'Dispatched',
      delivered: 'Delivered',
      cancelled: 'Cancelled',
    };

    const detailsStr =
      items
        .map((i: any) => `${i.quantity} ${Number(i.quantity) === 1 ? 'bag' : 'bags'} - ${i.name}`)
        .join(', ') || 'Bulk Cement Consignment';
    const shippingName = order.shippingAddress?.fullName ? String(order.shippingAddress.fullName).trim() : '';
    const populatedUser = order.user && typeof order.user === 'object' ? (order.user as any) : null;
    const rawUserRole = populatedUser?.role ? String(populatedUser.role).toLowerCase() : undefined;
    const rawUserName = populatedUser?.fullName ? String(populatedUser.fullName).trim() : undefined;
    const bookedByRole = rawUserRole && rawUserRole !== 'admin' ? rawUserRole : undefined;
    const bookedByName = rawUserRole && rawUserRole !== 'admin' ? rawUserName : undefined;
    const customerName = shippingName || bookedByName || 'Contractor / Builder';
    const city = (order.shippingAddress && order.shippingAddress.city) || 'Tamil Nadu';
    const rawReason = typeof order.cancelReason === 'string' ? order.cancelReason : '';
    const resolvedCancelledByRole =
      order.cancelledByRole ||
      (order.orderStatus === 'cancelled'
        ? /\badmin\b/i.test(rawReason)
          ? 'admin'
          : /\bagent\b/i.test(rawReason) || bookedByRole === 'agent'
            ? 'agent'
            : 'customer'
        : null);
    const resolvedCancelledByName =
      order.cancelledByName ||
      (order.orderStatus === 'cancelled'
        ? resolvedCancelledByRole === 'admin'
          ? 'Admin'
          : resolvedCancelledByRole === 'agent'
            ? bookedByName || shippingName || customerName
            : shippingName || bookedByName || customerName
        : '');

    return {
      id: order._id.toString(),
      _id: order._id.toString(),
      code: order.orderNumber,
      orderNumber: order.orderNumber,
      customer: customerName,
      location: city,
      details: detailsStr,
      amount: '\u20B9' + (order.totalAmount || 0).toLocaleString('en-IN'),
      status: statusMap[order.orderStatus] || 'Pending',
      userId: order.user ? (order.user._id ? order.user._id.toString() : order.user.toString()) : '',
      bookedByRole,
      bookedByName,
      items,
      shippingAddress: order.shippingAddress,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      orderStatus: order.orderStatus,
      subtotal: order.subtotal,
      shippingFee: order.shippingFee || 0,
      gstRate: order.gstRate || 0,
      gstAmount: order.gstAmount || 0,
      totalAmount: order.totalAmount,
      isDemo: Boolean(order.isDemo),
      notes: order.notes || '',
      cancelReason: rawReason,
      cancelledAt: order.cancelledAt || null,
      cancelledByRole: resolvedCancelledByRole,
      cancelledByName: resolvedCancelledByName,
      cancelledById: order.cancelledById ? order.cancelledById.toString() : null,
      refundStatus:
        order.refundStatus ||
        (order.orderStatus === 'cancelled' && ['paid', 'partial', 'refund_pending'].includes(order.paymentStatus)
          ? 'pending'
          : order.paymentStatus === 'refunded'
            ? 'completed'
            : 'none'),
      refundDueAt: order.refundDueAt || null,
      paymentProof: order.paymentProof
        ? {
            utr: order.paymentProof.utr || '',
            status: order.paymentProof.status,
            submittedAt: order.paymentProof.submittedAt || null,
            reviewedAt: order.paymentProof.reviewedAt || null,
            rejectReason: order.paymentProof.rejectReason || '',
            hasScreenshot: Boolean(order.paymentProof.screenshot),
          }
        : null,
      razorpay: order.razorpay
        ? {
            paymentId: order.razorpay.paymentId || '',
            method: order.razorpay.method || '',
            status: order.razorpay.status || 'created',
            paidAt: order.razorpay.paidAt || null,
          }
        : null,
      assignedCity: order.assignedCity || '',
      estimatedDelivery: order.estimatedDelivery || null,
      estimatedDeliveryDays: typeof order.estimatedDeliveryDays === 'number' ? order.estimatedDeliveryDays : null,
      review:
        order.review && Number.isFinite(Number(order.review.rating)) && Number(order.review.rating) >= 1 && Number(order.review.rating) <= 5
          ? {
              rating: Math.round(Number(order.review.rating)),
              comment: typeof order.review.comment === 'string' ? order.review.comment.trim() : '',
              reviewedAt: order.review.reviewedAt || order.updatedAt || order.createdAt || null,
            }
          : null,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  }

  async seedOrdersIfNeeded(): Promise<void> {
    try {
      const count = await Order.countDocuments();
      if (count === 0) {
        console.log('[OrderService] Seeding initial 5 admin orders...');
        const dummyUser = (await User.findOne({ role: 'customer' })) || (await User.findOne()) || new mongoose.Types.ObjectId();
        const userId = (dummyUser as any)._id || dummyUser;
        const dummyProd = await Product.findOne() || new mongoose.Types.ObjectId();
        const prodId = (dummyProd as any)._id || dummyProd;

        const initialOrders = [
          {
            orderNumber: 'PC-20458',
            isDemo: true,
            user: userId,
            items: [{ product: prodId, name: 'UltraTech OPC 53 Grade', image: '/cements/ultratech-super-ppc.png', price: 425, quantity: 100, itemSubtotal: 42500 }],
            shippingAddress: { fullName: 'Ravi Kumar (RK Infra)', phone: '+91 98401 23456', addressLine1: 'Anna Nagar West', city: 'Chennai', state: 'Tamil Nadu', pincode: '600040' },
            paymentMethod: 'online',
            paymentStatus: 'pending',
            orderStatus: 'pending',
            subtotal: 142500,
            shippingFee: 0,
            totalAmount: 142500,
          },
          {
            orderNumber: 'PC-20457',
            isDemo: true,
            user: userId,
            items: [{ product: prodId, name: 'Ramco Supergrade PPC', image: '/cements/ramco-supergrade.png', price: 390, quantity: 60, itemSubtotal: 23400 }],
            shippingAddress: { fullName: 'Sri Murugan Traders', phone: '+91 94432 34567', addressLine1: 'South Masi St', city: 'Madurai', state: 'Tamil Nadu', pincode: '625001' },
            paymentMethod: 'bank_transfer',
            paymentStatus: 'paid',
            orderStatus: 'dispatched',
            subtotal: 123400,
            shippingFee: 0,
            totalAmount: 123400,
          },
          {
            orderNumber: 'PC-20456',
            isDemo: true,
            user: userId,
            items: [{ product: prodId, name: 'Dalmia DSP Cement', image: '/cements/dalmia-dsp.png', price: 410, quantity: 200, itemSubtotal: 82000 }],
            shippingAddress: { fullName: 'Arun Builders', phone: '+91 98943 45678', addressLine1: 'Avinashi Road', city: 'Coimbatore', state: 'Tamil Nadu', pincode: '641018' },
            paymentMethod: 'online',
            paymentStatus: 'paid',
            orderStatus: 'delivered',
            subtotal: 179000,
            shippingFee: 0,
            totalAmount: 179000,
          },
          {
            orderNumber: 'PC-20455',
            isDemo: true,
            user: userId,
            items: [{ product: prodId, name: 'JSW Concreel HD PPC', image: '/cements/jsw-concreel-hd.png', price: 400, quantity: 80, itemSubtotal: 32000 }],
            shippingAddress: { fullName: 'Vel Hardware & Cements', phone: '+91 97894 56789', addressLine1: 'Thillai Nagar', city: 'Trichy', state: 'Tamil Nadu', pincode: '620018' },
            paymentMethod: 'online',
            paymentStatus: 'paid',
            orderStatus: 'delivered',
            subtotal: 131200,
            shippingFee: 0,
            totalAmount: 131200,
          },
          {
            orderNumber: 'PC-20454',
            isDemo: true,
            user: userId,
            items: [{ product: prodId, name: 'Zuari OPC 53 Grade', image: '/cements/zuari-ppc.png', price: 415, quantity: 150, itemSubtotal: 62250 }],
            shippingAddress: { fullName: 'Kaveri Constructions', phone: '+91 98425 67890', addressLine1: 'Fairlands', city: 'Salem', state: 'Tamil Nadu', pincode: '636016' },
            paymentMethod: 'cod',
            paymentStatus: 'pending',
            orderStatus: 'pending',
            subtotal: 160750,
            shippingFee: 0,
            totalAmount: 160750,
          },
        ];

        await Order.insertMany(initialOrders);
        console.log('[OrderService] Initial 5 admin orders seeded successfully.');
      }
    } catch (err: any) {
      console.error('[OrderService] Seeding error:', err.message);
    }
  }

  async createOrder(userId: string, dto: any): Promise<any> {
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      throw createHttpError(401, 'Please sign in again to place your order.');
    }

    // Razorpay is the only payment method. The order stays unpaid until the server confirms the
    // payment with Razorpay (callback / webhook); it is never trusted from the client.
    const rawPaymentMethod = String(dto.paymentMethod || 'razorpay').toLowerCase();
    if (rawPaymentMethod !== 'razorpay') {
      throw createHttpError(400, 'Please pay online using Razorpay.');
    }
    if (!razorpayService.isConfigured()) {
      throw createHttpError(503, 'Online payment is not available right now. Please try again later.');
    }
    if (dto.paymentStatus === 'partial') {
      throw createHttpError(400, 'Advance payment is not available. Please pay the full amount.');
    }

    // 1) Delivery city must be one we serve; it decides which agent gets the order
    const city = await cityService.findActiveCity(dto.shippingAddress?.city);
    if (!city) {
      throw createHttpError(400, 'Please choose a delivery city from the list.');
    }
    const lat = Number(dto.shippingAddress?.latitude);
    const lon = Number(dto.shippingAddress?.longitude);
    const shippingAddress = {
      fullName: String(dto.shippingAddress.fullName || '').trim(),
      phone: String(dto.shippingAddress.phone || '').trim(),
      addressLine1: String(dto.shippingAddress.addressLine1 || '').trim(),
      addressLine2: dto.shippingAddress.addressLine2 ? String(dto.shippingAddress.addressLine2).trim() : undefined,
      city: city.name,
      state: city.state || 'Tamil Nadu',
      pincode: String(dto.shippingAddress.pincode || '').trim(),
      ...(Number.isFinite(lat) && Number.isFinite(lon) ? { latitude: lat, longitude: lon } : {}),
    };

    // 2) Resolve items: from the request (mobile checkout) or the user's server-side cart
    const requested: { productDoc: any; quantity: number }[] = [];
    let cartToClear: any = null;

    if (Array.isArray(dto.items) && dto.items.length > 0) {
      for (const item of dto.items) {
        const qty = Math.floor(Number(item.quantity));
        if (!Number.isFinite(qty) || qty < 1) {
          throw createHttpError(400, `Invalid quantity for '${item.name || 'an item'}'.`);
        }
        // Resolve the real product (by id, else exact case-insensitive name)
        const rawId = item.productId || item.product;
        let productDoc: any = mongoose.Types.ObjectId.isValid(rawId) ? await Product.findById(rawId) : null;
        if (!productDoc && item.name) {
          const escapedName = String(item.name).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          productDoc = await Product.findOne({ name: new RegExp('^' + escapedName + '$', 'i') });
        }
        if (!productDoc) {
          throw createHttpError(400, `'${item.name || 'This product'}' is no longer available.`);
        }
        requested.push({ productDoc, quantity: qty });
      }
    } else {
      const cart = await Cart.findOne({ user: userId }).populate({ path: 'items.product' });
      for (const item of cart?.items || []) {
        if (item.product) requested.push({ productDoc: item.product, quantity: Number(item.quantity) || 1 });
      }
      cartToClear = cart;
    }
    if (requested.length === 0) {
      throw createHttpError(400, 'Your cart is empty.');
    }

    // 3) Availability check (clear message per product)
    for (const { productDoc, quantity } of requested) {
      const availableStock = Number(productDoc.stock) || 0;
      if (productDoc.status !== 'active' || availableStock <= 0) {
        throw createHttpError(409, `'${productDoc.name}' is out of stock. Please remove it from your cart.`);
      }
      if (quantity > availableStock) {
        throw createHttpError(409, `Only ${availableStock} bags of '${productDoc.name}' are available.`);
      }
    }

    // 4) Reserve stock atomically so two simultaneous orders can't oversell; undo on any failure
    const reserved: { id: any; quantity: number }[] = [];
    const releaseReserved = async () => {
      for (const r of reserved) {
        await Product.updateOne({ _id: r.id }, { $inc: { stock: r.quantity } }).catch(() => undefined);
      }
    };
    for (const { productDoc, quantity } of requested) {
      const result = await Product.updateOne(
        { _id: productDoc._id, status: 'active', stock: { $gte: quantity } },
        { $inc: { stock: -quantity } }
      );
      if (result.modifiedCount !== 1) {
        await releaseReserved();
        throw createHttpError(409, `'${productDoc.name}' just sold out. Please update your cart.`);
      }
      reserved.push({ id: productDoc._id, quantity });
    }

    try {
      // Prices always come from the product record, never from the client
      const orderItems = requested.map(({ productDoc, quantity }) => {
        const price = Number(productDoc.price) || 0;
        return {
          product: productDoc._id,
          name: productDoc.name,
          image: productDoc.image || (productDoc.images && productDoc.images[0]) || '/cements/ultratech-super-ppc.png',
          price,
          quantity,
          itemSubtotal: price * quantity,
        };
      });
      const subtotal = orderItems.reduce((sum, i) => sum + i.itemSubtotal, 0);
      const totalBags = orderItems.reduce((sum, i) => sum + i.quantity, 0);
      const shippingFee = 0;
      // GST is added on top of product prices at the rate the admin set (whole rupees, so the total stays whole)
      const gstRate = (await settingsService.getPaymentSettings()).gstRate;
      const gstAmount = Math.round((subtotal * gstRate) / 100);
      const totalAmount = subtotal + shippingFee + gstAmount;

      const agent = await this.findAgentForCity(city.name, city.aliases);

      const paymentMethod = 'razorpay' as const;
      const paymentStatus = 'pending';

      const orderingUser = await User.findById(userId).select('fullName role').lean();

      const newOrder = await Order.create({
        orderNumber: await this.generateOrderNumber(),
        user: userId,
        items: orderItems,
        shippingAddress,
        paymentMethod,
        paymentStatus,
        orderStatus: 'pending',
        subtotal,
        shippingFee,
        gstRate,
        gstAmount,
        totalAmount,
        notes: dto.notes,
        assignedCity: city.name,
        assignedAgent: agent?._id,
        estimatedDelivery: null,
        estimatedDeliveryDays: null,
        dispatchStatus: agent ? 'assigned_to_agent' : 'pending_dispatch',
      });

      if (cartToClear) {
        cartToClear.items = [] as any;
        await cartToClear.save();
      }

      // 5) Commission for the city's agent, at the admin-configured rate
      if (agent) {
        try {
          const settings = await settingsService.getCommissionSettings();
          const customerName = shippingAddress.fullName || 'Customer';
          await Commission.create({
            agentId: agent._id,
            customerName,
            initials: customerName.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase() || 'CU',
            orderId: newOrder.orderNumber,
            orderAmount: subtotal, // commission is earned on the product value, not on GST
            commissionType: settings.type,
            commissionRate: settings.value,
            totalBags,
            commissionEarned: settingsService.calculateCommission(settings, subtotal, totalBags),
            status: 'Pending',
          });
        } catch (commErr: any) {
          console.error('[OrderService] Commission creation failed for', newOrder.orderNumber, commErr.message);
        }
      }

      await notificationService.createNewOrderNotification(newOrder, {
        role: orderingUser?.role,
        name: orderingUser?.fullName || shippingAddress.fullName,
      });

      return {
        ...(await this.withUpiLink(this.sanitizeOrder(newOrder))),
        bookedByRole: orderingUser?.role,
        bookedByName: orderingUser?.fullName,
        assignedCity: city.name,
        assignedAgentName: agent?.fullName || null,
      };
    } catch (err) {
      await releaseReserved();
      throw err;
    }
  }

  /**
   * The agent covering a city (matched on the city name or its aliases). Each city has one agent;
   * if older data still has several, the earliest-created agent is used so routing stays predictable.
   */
  private async findAgentForCity(cityName: string, aliases: string[] = []): Promise<any | null> {
    const names = [cityName, ...aliases].map((n) => new RegExp('^' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i'));
    return User.findOne({ role: 'agent', city: { $in: names } }).sort({ createdAt: 1 });
  }

  private async generateOrderNumber(): Promise<string> {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).formatToParts(new Date());
    const getPart = (type: string) => parts.find((p) => p.type === type)?.value || '';
    const datePrefix = `${getPart('day')}${getPart('month')}${getPart('year')}`;

    const existingToday = await Order.find(
      { orderNumber: { $regex: new RegExp(`^${datePrefix}\\d+$`) } },
      { orderNumber: 1 }
    ).lean();

    let maxSeq = 0;
    for (const row of existingToday) {
      const seqPart = Number(String(row.orderNumber || '').slice(datePrefix.length));
      if (Number.isFinite(seqPart) && seqPart > maxSeq) {
        maxSeq = seqPart;
      }
    }

    for (let offset = 1; offset <= 50; offset++) {
      const seqStr = String(maxSeq + offset).padStart(2, '0');
      const candidate = `${datePrefix}${seqStr}`;
      if (!(await Order.exists({ orderNumber: candidate }))) return candidate;
    }
    return `${datePrefix}${Date.now().toString().slice(-4)}`;
  }

  private async syncPaymentRecordForOrder(order: any): Promise<void> {
    if (!order?.orderNumber) return;
    let statusVal: PaymentRecordStatus = 'Pending';
    if (order.paymentStatus === 'refunded') {
      statusVal = 'Refunded';
    } else if (order.paymentStatus === 'refund_pending') {
      statusVal = 'Refund Pending';
    } else if (order.paymentStatus === 'failed') {
      statusVal = 'Failed';
    } else if (order.orderStatus === 'cancelled' && (order.paymentStatus === 'paid' || order.paymentStatus === 'partial')) {
      statusVal = 'Refund Pending';
    } else if (order.paymentStatus === 'paid') {
      statusVal = 'Paid';
    }

    await Payment.updateOne({ orderCode: order.orderNumber }, { $set: { status: statusVal } }).catch(() => undefined);
  }

  async getUserOrders(userId: string): Promise<any[]> {
    // Only return real orders placed by users, never demo seeded orders
    const query: any = { isDemo: { $ne: true } };
    if (mongoose.Types.ObjectId.isValid(userId)) {
      query.user = userId;
    }
    const orders = await Order.find(query).sort({ createdAt: -1 });
    return orders.map((o) => this.sanitizeOrder(o));
  }

  async getOrderById(orderId: string, userId?: string, isAdmin: boolean = false): Promise<any | null> {
    const cleanId = String(orderId || '').trim().replace(/^#+/, '');
    const order = mongoose.Types.ObjectId.isValid(cleanId)
      ? await Order.findById(cleanId).populate('user', 'fullName email phone role')
      : await Order.findOne({ orderNumber: cleanId }).populate('user', 'fullName email phone role');

    if (!order) return null;
    return this.withUpiLink(this.sanitizeOrder(order));
  }

  /**
   * While an order waits for payment, attach what the customer needs to pay:
   * UPI orders get a deep link with the payee and amount pre-filled; bank-transfer orders get the
   * account details. Neither confirms payment - the admin verifies the proof.
   */
  async withUpiLink(sanitized: any): Promise<any> {
    const settings = await settingsService.getPaymentSettings();
    const needsPayment = sanitized.paymentStatus === 'pending' && sanitized.orderStatus !== 'cancelled';
    const base = { ...sanitized, upiLink: null, upiId: null, bankDetails: null };
    if (!needsPayment) return base;

    if (sanitized.paymentMethod === 'upi' && settings.upiId) {
      const params = [
        `pa=${encodeURIComponent(settings.upiId)}`,
        `pn=${encodeURIComponent(settings.upiName)}`,
        `am=${Number(sanitized.totalAmount || 0).toFixed(2)}`,
        'cu=INR',
        `tn=${encodeURIComponent('Order ' + sanitized.orderNumber)}`,
      ].join('&');
      return { ...base, upiId: settings.upiId, upiLink: `upi://pay?${params}` };
    }
    if (sanitized.paymentMethod === 'bank_transfer' && settings.bankDetails.accountNumber) {
      return { ...base, bankDetails: settings.bankDetails };
    }
    return base;
  }

  /** Customer uploads the UTR and screenshot after paying in their UPI app. */
  async submitPaymentProof(userId: string, orderId: string, dto: { utr?: string; screenshot?: string }): Promise<any> {
    const cleanId = String(orderId || '').trim().replace(/^#+/, '');
    const order = mongoose.Types.ObjectId.isValid(cleanId)
      ? await Order.findById(cleanId)
      : await Order.findOne({ orderNumber: cleanId });
    if (!order || String(order.user) !== String(userId)) {
      throw createHttpError(404, 'Order not found.');
    }
    if (order.orderStatus === 'cancelled') {
      throw createHttpError(400, 'This order was cancelled.');
    }
    if (order.paymentStatus !== 'pending') {
      throw createHttpError(400, 'Payment for this order is already confirmed.');
    }
    if (order.paymentProof?.status === 'submitted') {
      throw createHttpError(400, 'Your payment proof is already submitted and awaiting verification.');
    }

    const utr = String(dto.utr || '').trim().toUpperCase();
    if (order.paymentMethod === 'bank_transfer') {
      if (!/^[A-Z0-9]{8,22}$/.test(utr)) {
        throw createHttpError(400, 'Enter the transaction ID / UTR number from your bank (8 to 22 letters or digits).');
      }
    } else if (!/^\d{12}$/.test(utr)) {
      throw createHttpError(400, 'Enter the 12-digit UTR / reference number from your UPI app.');
    }
    const screenshot = String(dto.screenshot || '').trim();
    if (!/^data:image\/(png|jpe?g|webp);base64,/i.test(screenshot)) {
      throw createHttpError(400, 'Upload the payment screenshot (PNG or JPG image).');
    }
    if (screenshot.length > 4 * 1024 * 1024) {
      throw createHttpError(400, 'Screenshot is too large. Please upload an image under 3 MB.');
    }

    // A UTR is unique to one bank transaction; it must never prove two orders
    const reused = await Order.exists({ _id: { $ne: order._id }, 'paymentProof.utr': utr });
    if (reused) {
      throw createHttpError(409, 'This UTR was already used for another order.');
    }

    order.paymentProof = { utr, screenshot, status: 'submitted', submittedAt: new Date(), reviewedAt: null, rejectReason: '' };
    await order.save();
    return this.withUpiLink(this.sanitizeOrder(order));
  }

  /** Admin: full proof (with screenshot) for review. */
  async getPaymentProof(orderId: string): Promise<any | null> {
    const cleanId = String(orderId || '').trim().replace(/^#+/, '');
    const order = mongoose.Types.ObjectId.isValid(cleanId)
      ? await Order.findById(cleanId)
      : await Order.findOne({ orderNumber: cleanId });
    if (!order || !order.paymentProof) return null;
    return {
      orderNumber: order.orderNumber,
      totalAmount: order.totalAmount,
      utr: order.paymentProof.utr,
      screenshot: order.paymentProof.screenshot || '',
      status: order.paymentProof.status,
      submittedAt: order.paymentProof.submittedAt,
      rejectReason: order.paymentProof.rejectReason || '',
    };
  }

  /** Admin: after checking the bank statement, verify (order becomes PAID) or reject the proof. */
  async reviewPaymentProof(orderId: string, action: string, reason?: string): Promise<any> {
    const cleanId = String(orderId || '').trim().replace(/^#+/, '');
    const order = mongoose.Types.ObjectId.isValid(cleanId)
      ? await Order.findById(cleanId).populate('user', 'fullName email phone role')
      : await Order.findOne({ orderNumber: cleanId }).populate('user', 'fullName email phone role');
    if (!order) throw createHttpError(404, 'Order not found.');
    if (!order.paymentProof || order.paymentProof.status !== 'submitted') {
      throw createHttpError(400, 'No pending payment proof to review for this order.');
    }

    if (action === 'verify') {
      order.paymentProof.status = 'verified';
      order.paymentProof.reviewedAt = new Date();
      if (order.orderStatus !== 'cancelled') {
        order.paymentStatus = 'paid';
        order.refundStatus = 'none';
        order.refundDueAt = null;
      }
    } else if (action === 'reject') {
      order.paymentProof.status = 'rejected';
      order.paymentProof.reviewedAt = new Date();
      order.paymentProof.rejectReason = String(reason || '').trim() || 'Payment could not be verified in the bank account.';
      // Free the UTR so the customer can resubmit the correct one
      order.paymentProof.utr = `${order.paymentProof.utr}-rejected-${Date.now()}`;
    } else {
      throw createHttpError(400, "Action must be 'verify' or 'reject'.");
    }
    order.markModified('paymentProof');
    await order.save();
    await this.syncPaymentRecordForOrder(order);
    return this.withUpiLink(this.sanitizeOrder(order));
  }

  async cancelOrder(userId: string, orderId: string, reason?: string): Promise<any> {
    const cleanId = String(orderId || '').trim().replace(/^#+/, '');
    const order = mongoose.Types.ObjectId.isValid(cleanId)
      ? await Order.findById(cleanId)
      : cleanId
        ? await Order.findOne({ orderNumber: cleanId })
        : null;

    if (!order || order.user?.toString() !== String(userId)) {
      throw createHttpError(404, 'Order not found.');
    }
    if (order.orderStatus === 'cancelled') {
      throw createHttpError(400, 'This order is already cancelled.');
    }
    if (order.orderStatus === 'delivered' || order.orderStatus === 'dispatched') {
      throw createHttpError(400, 'This order has already been dispatched and can no longer be cancelled.');
    }

    const trimmedReason = typeof reason === 'string' ? reason.trim().slice(0, 300) : '';
    if (trimmedReason.length < 3) {
      throw createHttpError(400, 'Please provide a cancellation reason (at least 3 characters).');
    }

    const actorUser = await User.findById(userId).select('fullName role').lean();
    const actorRole: 'customer' | 'agent' = actorUser?.role === 'agent' ? 'agent' : 'customer';
    const actorName =
      String(actorUser?.fullName || order.shippingAddress?.fullName || (actorRole === 'agent' ? 'Field Agent' : 'Customer')).trim();

    order.orderStatus = 'cancelled';
    order.cancelledAt = new Date();
    order.cancelledByRole = actorRole;
    order.cancelledByName = actorName;
    order.cancelledById = mongoose.Types.ObjectId.isValid(userId) ? new mongoose.Types.ObjectId(userId) : null;
    order.cancelReason = trimmedReason;

    if (order.paymentStatus === 'paid' || order.paymentStatus === 'partial' || order.paymentStatus === 'refund_pending') {
      order.paymentStatus = 'refund_pending';
      order.refundStatus = 'pending';
      order.refundDueAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
    } else if (order.paymentStatus === 'refunded') {
      order.refundStatus = 'completed';
    } else {
      order.refundStatus = 'none';
      order.refundDueAt = null;
    }

    await order.save();
    await this.handleCancellation(order);
    await notificationService.createOrderCancelledNotification(order, {
      role: actorRole,
      name: actorName,
    });

    await order.populate('user', 'fullName email phone role');
    return this.sanitizeOrder(order);
  }

  async submitOrderReview(
    userId: string,
    orderId: string,
    dto: { rating?: unknown; comment?: unknown; orderNumber?: unknown }
  ): Promise<any> {
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      throw createHttpError(401, 'Please sign in again to submit your review.');
    }

    const rawId = String(orderId || '').trim();
    const fallbackOrderNumber = typeof dto?.orderNumber === 'string' ? dto.orderNumber.trim() : '';

    let order = rawId
      ? mongoose.Types.ObjectId.isValid(rawId)
        ? await Order.findById(rawId)
        : await Order.findOne({ orderNumber: rawId })
      : null;

    if (!order && fallbackOrderNumber) {
      order = await Order.findOne({ orderNumber: fallbackOrderNumber });
    }

    if (!order || order.user?.toString() !== String(userId)) {
      throw createHttpError(404, 'Order not found.');
    }

    if (order.orderStatus !== 'delivered') {
      throw createHttpError(400, 'You can only review an order after it has been delivered.');
    }

    const parsedRating = Number(dto?.rating);
    if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
      throw createHttpError(400, 'Please select a valid star rating from 1 to 5.');
    }

    const comment = dto?.comment == null ? '' : String(dto.comment).trim().slice(0, 500);

    order.review = {
      rating: parsedRating,
      comment,
      reviewedAt: new Date(),
    };

    await order.save();
    return this.sanitizeOrder(order);
  }

  /**
   * Side effects of an order becoming cancelled: put the stock back and drop the agent's unpaid commission.
   * Call only when the status changes to cancelled, so stock is restored once.
   */
  private async handleCancellation(order: any): Promise<void> {
    try {
      await Commission.deleteMany({ orderId: order.orderNumber, status: 'Pending' });
    } catch (commErr: any) {
      console.error('[OrderService] Commission removal error:', commErr.message);
    }

    // Restore product stock when order is cancelled
    if (order.items && Array.isArray(order.items)) {
      for (const item of order.items) {
        try {
          let productDoc: any = null;
          if (item.product && mongoose.Types.ObjectId.isValid(item.product)) {
            productDoc = await Product.findById(item.product);
          }
          if (!productDoc && item.name) {
            const rawName = String(item.name).trim();
            productDoc = await Product.findOne({ name: { $regex: new RegExp(rawName.split(' ')[0], 'i') } });
          }
          if (productDoc) {
            const qty = Math.abs(Number(item.quantity) || 1);
            productDoc.stock = (Number(productDoc.stock) || 0) + qty;
            await productDoc.save();
            console.log('[OrderService] Restored stock for cancelled order ' + productDoc.name + ': +' + qty + ' bags');
          }
        } catch (restErr: any) {
          console.error('[OrderService] Stock restoration error:', restErr.message);
        }
      }
    }

    await this.syncPaymentRecordForOrder(order);
  }

  async getAdminOrders(statusFilter?: string): Promise<any[]> {
    const filter: any = {};
    if (statusFilter && statusFilter !== 'All') {
      filter.orderStatus = statusFilter.toLowerCase();
    }

    const orders = await Order.find(filter).populate('user', 'fullName email phone role').sort({ createdAt: -1 });
    return orders.map((o) => this.sanitizeOrder(o));
  }

  async updateOrderStatus(orderId: string, dto: UpdateOrderStatusDto, adminUserId?: string): Promise<any | null> {
    const cleanId = String(orderId || '').trim().replace(/^#+/, '');
    const order = mongoose.Types.ObjectId.isValid(cleanId)
      ? await Order.findById(cleanId)
      : await Order.findOne({ orderNumber: cleanId });

    if (!order) return null;

    const wasCancelled = order.orderStatus === 'cancelled';
    const rawStatus = (dto.status || dto.orderStatus || '').toLowerCase();
    // A cancelled order's stock and commission are already released, so it can't be reopened
    if (wasCancelled && rawStatus && rawStatus !== 'cancelled') {
      throw createHttpError(400, 'Cancelled orders cannot be reopened. Ask the customer to place a new order.');
    }
    if (rawStatus) {
      if (['pending', 'processing', 'dispatched', 'delivered', 'cancelled'].includes(rawStatus)) {
        order.orderStatus = rawStatus as any;
      }
    }

    let adminName = 'Admin';
    if (!wasCancelled && order.orderStatus === 'cancelled') {
      if (adminUserId && mongoose.Types.ObjectId.isValid(adminUserId)) {
        const adminUser = await User.findById(adminUserId).select('fullName').lean();
        if (adminUser?.fullName) adminName = adminUser.fullName;
        order.cancelledById = new mongoose.Types.ObjectId(adminUserId);
      }
      order.cancelledAt = order.cancelledAt || new Date();
      order.cancelledByRole = order.cancelledByRole || 'admin';
      order.cancelledByName = order.cancelledByName || adminName;
      const incomingReason =
        dto.cancelReason !== undefined
          ? dto.cancelReason
          : (dto as any).reason;
      if (incomingReason !== undefined) {
        const cleaned = String(incomingReason || '').trim().slice(0, 300);
        order.cancelReason = cleaned || order.cancelReason || 'Cancelled by admin';
      } else if (!order.cancelReason) {
        order.cancelReason = 'Cancelled by admin';
      }
      if (!dto.paymentStatus && ['paid', 'partial', 'refund_pending'].includes(order.paymentStatus)) {
        order.paymentStatus = 'refund_pending';
        order.refundStatus = 'pending';
        order.refundDueAt = order.refundDueAt || new Date(Date.now() + 48 * 60 * 60 * 1000);
      }
    } else if (dto.cancelReason !== undefined || (dto as any).reason !== undefined) {
      const incomingReason =
        dto.cancelReason !== undefined
          ? dto.cancelReason
          : (dto as any).reason;
      order.cancelReason = String(incomingReason || '').trim().slice(0, 300);
    }

    if (dto.paymentStatus) {
      const nextPaymentStatus = String(dto.paymentStatus).toLowerCase() as any;
      if (!['pending', 'partial', 'paid', 'failed', 'refund_pending', 'refunded'].includes(nextPaymentStatus)) {
        throw createHttpError(400, 'Invalid payment status.');
      }
      order.paymentStatus = nextPaymentStatus;
      if (nextPaymentStatus === 'refunded') {
        order.refundStatus = 'completed';
      } else if (nextPaymentStatus === 'refund_pending') {
        order.refundStatus = 'pending';
        order.refundDueAt = order.refundDueAt || new Date(Date.now() + 48 * 60 * 60 * 1000);
      } else {
        order.refundStatus = 'none';
        order.refundDueAt = null;
      }
    }

    // Estimated delivery date: ISO date string to set, '' or null to clear
    if (dto.estimatedDelivery !== undefined) {
      if (!dto.estimatedDelivery) {
        order.estimatedDelivery = null;
      } else {
        const eta = new Date(dto.estimatedDelivery);
        if (isNaN(eta.getTime())) {
          throw createHttpError(400, 'Estimated delivery must be a valid date.');
        }
        order.estimatedDelivery = eta;
      }
      if (dto.estimatedDeliveryDays === undefined) {
        order.estimatedDeliveryDays = null;
      }
    }

    if (dto.estimatedDeliveryDays !== undefined) {
      if (dto.estimatedDeliveryDays === null || dto.estimatedDeliveryDays === '') {
        order.estimatedDeliveryDays = null;
      } else {
        const parsedDays = Math.round(Number(dto.estimatedDeliveryDays));
        if (!Number.isFinite(parsedDays) || parsedDays < 0 || parsedDays > 365) {
          throw createHttpError(400, 'Estimated delivery days must be a whole number from 0 to 365.');
        }
        order.estimatedDeliveryDays = parsedDays;
      }
      if (dto.estimatedDelivery === undefined && dto.estimatedDeliveryDays !== null && dto.estimatedDeliveryDays !== '') {
        order.estimatedDelivery = null;
      }
    }

    await order.save();
    if (!wasCancelled && order.orderStatus === 'cancelled') {
      await this.handleCancellation(order);
      await notificationService.createOrderCancelledNotification(
        order,
        { role: 'admin', name: adminName },
        { unread: false }
      );
    } else {
      await this.syncPaymentRecordForOrder(order);
    }
    await order.populate('user', 'fullName email phone role');
    return this.sanitizeOrder(order);
  }
}

export const orderService = new OrderService();
