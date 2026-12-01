import mongoose from 'mongoose';
import {
  AdminNotification,
  CancelledByRole,
  IAdminNotification,
} from '../models/notification.model';
import { Order } from '../models/order.model';

function formatRelativeTime(dateVal: Date | string | undefined): string {
  if (!dateVal) return 'Just now';
  const dt = new Date(dateVal);
  if (isNaN(dt.getTime())) return 'Just now';
  const diffMs = Math.max(0, Date.now() - dt.getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

function inferCancelledRole(order: any): CancelledByRole {
  if (
    order?.cancelledByRole === 'agent' ||
    order?.cancelledByRole === 'customer' ||
    order?.cancelledByRole === 'admin'
  ) {
    return order.cancelledByRole;
  }
  const reason = String(order?.cancelReason || '').toLowerCase();
  if (reason.includes('admin')) return 'admin';
  if (reason.includes('agent')) return 'agent';
  if (order?.user && typeof order.user === 'object' && order.user.role === 'agent') {
    return 'agent';
  }
  return 'customer';
}

function getRoleLabel(role: CancelledByRole): string {
  if (role === 'agent') return 'Agent';
  if (role === 'admin') return 'Admin';
  return 'Customer';
}

export class NotificationService {
  sanitizeNotification(doc: any) {
    return {
      id: doc._id.toString(),
      type: doc.type,
      title: doc.title,
      code: doc.code || '',
      desc: doc.desc,
      amount: doc.amount || '',
      tab: doc.tab || 'orders',
      orderId: doc.orderId || '',
      orderNumber: doc.orderNumber || doc.code || '',
      cancelledByRole: doc.cancelledByRole || null,
      cancelledByName: doc.cancelledByName || '',
      cancelReason: doc.cancelReason || '',
      unread: Boolean(doc.unread),
      time: formatRelativeTime(doc.createdAt),
      createdAt: doc.createdAt,
    };
  }

  async createOrderCancelledNotification(
    order: any,
    actor: { role: CancelledByRole; name?: string },
    options?: { unread?: boolean; createdAtOverride?: Date }
  ): Promise<any> {
    try {
      const orderId = order?._id ? order._id.toString() : String(order?.id || '');
      const orderNumber = String(order?.orderNumber || order?.code || '').trim();
      if (!orderId && !orderNumber) return null;

      const existing = await AdminNotification.findOne({
        type: 'order_cancelled',
        ...(orderId ? { orderId } : { orderNumber }),
      });
      if (existing) {
        return this.sanitizeNotification(existing);
      }

      const roleLabel = getRoleLabel(actor.role);
      const actorName =
        String(
          actor.name ||
            order?.cancelledByName ||
            order?.shippingAddress?.fullName ||
            roleLabel
        ).trim() || roleLabel;
      const totalBags = Array.isArray(order?.items)
        ? order.items.reduce((sum: number, item: any) => sum + (Number(item?.quantity) || 0), 0)
        : 0;
      const totalAmount = Number(order?.totalAmount) || 0;
      const formattedAmount = `₹${totalAmount.toLocaleString('en-IN')}`;
      const reasonText =
        String(order?.cancelReason || '').trim() || `Cancelled by ${roleLabel.toLowerCase()}`;

      const parts: string[] = [];
      if (totalBags > 0) parts.push(`${totalBags} ${totalBags === 1 ? 'bag' : 'bags'}`);
      if (totalAmount > 0) parts.push(formattedAmount);
      const summary = parts.length > 0 ? ` (${parts.join(' · ')})` : '';

      const created = await AdminNotification.create({
        type: 'order_cancelled',
        title: `Order Cancelled by ${roleLabel}`,
        code: orderNumber,
        desc: `${actorName} (${roleLabel}) cancelled order ${orderNumber}${summary}. Reason: ${reasonText}`,
        amount: formattedAmount,
        tab: 'orders',
        orderId,
        orderNumber,
        cancelledByRole: actor.role,
        cancelledByName: actorName,
        cancelReason: reasonText,
        unread: options?.unread !== undefined ? options.unread : actor.role !== 'admin',
        ...(options?.createdAtOverride
          ? { createdAt: options.createdAtOverride, updatedAt: options.createdAtOverride }
          : {}),
      });

      return this.sanitizeNotification(created);
    } catch (err: any) {
      console.error('[NotificationService] createOrderCancelledNotification error:', err.message);
      return null;
    }
  }

  async createNewOrderNotification(
    order: any,
    actor: { role?: string; name?: string }
  ): Promise<void> {
    try {
      const orderId = order?._id ? order._id.toString() : String(order?.id || '');
      const orderNumber = String(order?.orderNumber || '').trim();
      if (!orderNumber) return;

      const existing = await AdminNotification.findOne({
        type: 'order',
        ...(orderId ? { orderId } : { orderNumber }),
      });
      if (existing) return;

      const isAgent = actor.role === 'agent';
      const actorName =
        String(actor.name || order?.shippingAddress?.fullName || 'Customer').trim() || 'Customer';
      const firstItem = Array.isArray(order?.items) && order.items[0] ? order.items[0].name : 'Cement';
      const totalBags = Array.isArray(order?.items)
        ? order.items.reduce((sum: number, item: any) => sum + (Number(item?.quantity) || 0), 0)
        : 0;
      const totalAmount = Number(order?.totalAmount) || 0;
      const formattedAmount = `₹${totalAmount.toLocaleString('en-IN')}`;
      const city = order?.shippingAddress?.city || order?.assignedCity || '';

      await AdminNotification.create({
        type: 'order',
        title: isAgent ? 'New Agent Booking Received' : 'New Order Received',
        code: orderNumber,
        desc: `${actorName}${isAgent ? ' (Agent)' : ''} placed order for ${totalBags} bags of ${firstItem}${city ? ` · ${city}` : ''}`,
        amount: formattedAmount,
        tab: 'orders',
        orderId,
        orderNumber,
        unread: true,
      });
    } catch (err: any) {
      console.error('[NotificationService] createNewOrderNotification error:', err.message);
    }
  }

  /**
   * Ensure recent cancelled orders already in DB also appear in the Admin notifications feed.
   */
  private async backfillRecentCancelledOrders(): Promise<void> {
    try {
      const recentCancelled = await Order.find({
        orderStatus: 'cancelled',
        isDemo: { $ne: true },
      })
        .populate('user', 'fullName role')
        .sort({ cancelledAt: -1, updatedAt: -1 })
        .limit(20);

      for (const ord of recentCancelled) {
        const orderId = ord._id.toString();
        const exists = await AdminNotification.exists({
          type: 'order_cancelled',
          $or: [{ orderId }, { orderNumber: ord.orderNumber }],
        });
        if (!exists) {
          const role = inferCancelledRole(ord);
          const actorName =
            ord.cancelledByName ||
            (ord.user && (ord.user as any).fullName) ||
            ord.shippingAddress?.fullName ||
            getRoleLabel(role);
          await this.createOrderCancelledNotification(
            ord,
            { role, name: actorName },
            {
              unread: role !== 'admin',
              createdAtOverride: ord.cancelledAt || ord.updatedAt || ord.createdAt,
            }
          );
        }
      }
    } catch (err: any) {
      console.error('[NotificationService] backfill error:', err.message);
    }
  }

  async getAdminNotifications(limit = 50): Promise<{
    notifications: any[];
    unreadCount: number;
  }> {
    await this.backfillRecentCancelledOrders();

    const safeLimit = Math.min(Math.max(1, limit), 100);
    const docs = await AdminNotification.find({})
      .sort({ createdAt: -1 })
      .limit(safeLimit)
      .lean();

    const unreadCount = await AdminNotification.countDocuments({ unread: true });

    return {
      notifications: docs.map((d) => this.sanitizeNotification(d)),
      unreadCount,
    };
  }

  async markAsRead(id: string): Promise<IAdminNotification | null> {
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    return AdminNotification.findByIdAndUpdate(
      id,
      { $set: { unread: false } },
      { new: true }
    );
  }

  async markAllAsRead(): Promise<void> {
    await AdminNotification.updateMany({ unread: true }, { $set: { unread: false } });
  }
}

export const notificationService = new NotificationService();

