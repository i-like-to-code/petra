import mongoose, { Schema, Document } from 'mongoose';

export interface IOrderItem {
  product: mongoose.Types.ObjectId | any;
  name: string;
  image: string;
  price: number;
  quantity: number;
  itemSubtotal: number;
}

export interface IShippingAddress {
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  pincode: string;
  latitude?: number;
  longitude?: number;
}

export interface IOrderReview {
  rating: number;
  comment?: string;
  reviewedAt: Date;
}

export interface IPaymentProof {
  utr: string;
  screenshot?: string; // data URL of the payment screenshot
  status: 'submitted' | 'verified' | 'rejected';
  submittedAt: Date;
  reviewedAt?: Date | null;
  rejectReason?: string;
}

export interface IRazorpayInfo {
  orderId?: string; // Razorpay order_xxx created for this order
  paymentId?: string; // pay_xxx of the successful payment
  method?: string; // upi / card / netbanking / wallet ...
  amountPaise?: number;
  status?: 'created' | 'paid';
  paidAt?: Date | null;
}

export interface IOrder extends Document {
  _id: mongoose.Types.ObjectId;
  orderNumber: string;
  user: mongoose.Types.ObjectId;
  items: IOrderItem[];
  shippingAddress: IShippingAddress;
  paymentMethod: 'cod' | 'online' | 'bank_transfer' | 'upi' | 'netbanking' | 'credit_card' | 'razorpay';
  paymentStatus: 'pending' | 'partial' | 'paid' | 'failed' | 'refund_pending' | 'refunded';
  orderStatus: 'pending' | 'processing' | 'dispatched' | 'delivered' | 'cancelled';
  subtotal: number;
  shippingFee: number;
  gstRate?: number; // % applied on top of the product subtotal
  gstAmount?: number; // rupees
  totalAmount: number; // subtotal + shippingFee + gstAmount
  isDemo?: boolean;
  notes?: string;
  cancelReason?: string;
  cancelledAt?: Date | null;
  cancelledByRole?: 'customer' | 'agent' | 'admin' | null;
  cancelledByName?: string;
  cancelledById?: mongoose.Types.ObjectId | null;
  refundStatus?: 'none' | 'pending' | 'completed';
  refundDueAt?: Date | null;
  paymentProof?: IPaymentProof | null;
  razorpay?: IRazorpayInfo | null;
  assignedAgent?: mongoose.Types.ObjectId;
  assignedCity?: string;
  estimatedDelivery?: Date | null; // set by admin; shown to the customer as the estimated arrival
  estimatedDeliveryDays?: number | null; // optional override in days; mobile defaults to Max 2 days when unset
  dispatchStatus?: 'pending_dispatch' | 'assigned_to_agent' | 'accepted_by_agent' | 'out_for_delivery' | 'delivered';
  review?: IOrderReview | null;
  createdAt: Date;
  updatedAt: Date;
}

const orderItemSchema = new Schema<IOrderItem>(
  {
    product: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product reference is required'],
    },
    name: {
      type: String,
      required: [true, 'Product name snapshot is required'],
    },
    image: {
      type: String,
      required: [true, 'Product image snapshot is required'],
    },
    price: {
      type: Number,
      required: [true, 'Product price snapshot is required'],
      min: [0, 'Price cannot be negative'],
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [1, 'Quantity must be at least 1'],
    },
    itemSubtotal: {
      type: Number,
      required: [true, 'Item subtotal is required'],
      min: [0, 'Subtotal cannot be negative'],
    },
  },
  { _id: true }
);

const shippingAddressSchema = new Schema<IShippingAddress>(
  {
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    addressLine1: { type: String, required: true, trim: true },
    addressLine2: { type: String, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    pincode: { type: String, required: true, trim: true },
    // Delivery location picked via OpenStreetMap / GPS, when available
    latitude: { type: Number },
    longitude: { type: Number },
  },
  { _id: false }
);

const orderReviewSchema = new Schema<IOrderReview>(
  {
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, trim: true, maxlength: 500, default: '' },
    reviewedAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false }
);

const orderSchema = new Schema<IOrder>(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      index: true,
    },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: function (val: IOrderItem[]) {
          return Array.isArray(val) && val.length > 0;
        },
        message: 'Order must contain at least one item.',
      },
    },
    shippingAddress: {
      type: shippingAddressSchema,
      required: [true, 'Shipping address is required'],
    },
    paymentMethod: {
      type: String,
      enum: ['cod', 'online', 'bank_transfer', 'upi', 'netbanking', 'credit_card', 'razorpay'],
      default: 'cod',
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'partial', 'paid', 'failed', 'refund_pending', 'refunded'],
      default: 'pending',
    },
    paymentProof: {
      type: new Schema(
        {
          utr: { type: String, trim: true, index: true },
          screenshot: { type: String, default: '' },
          status: { type: String, enum: ['submitted', 'verified', 'rejected'], default: 'submitted' },
          submittedAt: { type: Date, default: Date.now },
          reviewedAt: { type: Date, default: null },
          rejectReason: { type: String, default: '' },
        },
        { _id: false }
      ),
      default: null,
    },
    razorpay: {
      type: new Schema(
        {
          orderId: { type: String, trim: true, index: true },
          paymentId: { type: String, trim: true, index: true },
          method: { type: String, trim: true },
          amountPaise: { type: Number },
          status: { type: String, enum: ['created', 'paid'], default: 'created' },
          paidAt: { type: Date, default: null },
        },
        { _id: false }
      ),
      default: null,
    },
    orderStatus: {
      type: String,
      enum: ['pending', 'processing', 'dispatched', 'delivered', 'cancelled'],
      default: 'pending',
      index: true,
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    shippingFee: {
      type: Number,
      default: 0,
      min: 0,
    },
    gstRate: {
      type: Number,
      default: 0,
      min: 0,
    },
    gstAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    isDemo: {
      type: Boolean,
      default: false,
      index: true,
    },
    notes: {
      type: String,
      trim: true,
    },
    cancelReason: {
      type: String,
      trim: true,
      default: '',
    },
    cancelledAt: {
      type: Date,
      default: null,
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
    cancelledById: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    refundStatus: {
      type: String,
      enum: ['none', 'pending', 'completed'],
      default: 'none',
    },
    refundDueAt: {
      type: Date,
      default: null,
    },
    assignedAgent: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    assignedCity: {
      type: String,
      trim: true,
      index: true,
    },
    estimatedDelivery: {
      type: Date,
      default: null,
    },
    estimatedDeliveryDays: {
      type: Number,
      default: null,
      min: 0,
    },
    dispatchStatus: {
      type: String,
      enum: ['pending_dispatch', 'assigned_to_agent', 'accepted_by_agent', 'out_for_delivery', 'delivered'],
      default: 'pending_dispatch',
      index: true,
    },
    review: {
      type: orderReviewSchema,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export const Order = mongoose.model<IOrder>('Order', orderSchema);
