import mongoose, { Schema, Document } from 'mongoose';

export type AdminNotificationType =
  | 'order_cancelled'
  | 'order'
  | 'stock'
  | 'payment'
  | 'customer';

export type CancelledByRole = 'customer' | 'agent' | 'admin';

export interface IAdminNotification extends Document {
  _id: mongoose.Types.ObjectId;
  type: AdminNotificationType;
  title: string;
  code: string;
  desc: string;
  amount: string;
  tab: string;
  orderId?: string;
  orderNumber?: string;
  cancelledByRole?: CancelledByRole | null;
  cancelledByName?: string;
  cancelReason?: string;
  unread: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const adminNotificationSchema = new Schema<IAdminNotification>(
  {
    type: {
      type: String,
      enum: ['order_cancelled', 'order', 'stock', 'payment', 'customer'],
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    code: {
      type: String,
      trim: true,
      default: '',
    },
    desc: {
      type: String,
      required: true,
      trim: true,
    },
    amount: {
      type: String,
      trim: true,
      default: '',
    },
    tab: {
      type: String,
      trim: true,
      default: 'orders',
    },
    orderId: {
      type: String,
      trim: true,
      index: true,
      default: '',
    },
    orderNumber: {
      type: String,
      trim: true,
      index: true,
      default: '',
    },
    cancelledByRole: {
      type: String,
      enum: ['customer', 'agent', 'admin', null],
      default: null,
    },
    cancelledByName: {
      type: String,
      trim: true,
      default: '',
    },
    cancelReason: {
      type: String,
      trim: true,
      default: '',
    },
    unread: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

adminNotificationSchema.index({ createdAt: -1 });

export const AdminNotification = mongoose.model<IAdminNotification>(
  'AdminNotification',
  adminNotificationSchema
);

