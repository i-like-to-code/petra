import { IShippingAddress, IOrderReview } from '../models/order.model';

export interface OrderItemResponse {
  id: string;
  productId: string;
  name: string;
  image: string;
  price: number;
  quantity: number;
  itemSubtotal: number;
}

export interface OrderResponse {
  id: string;
  orderNumber: string;
  userId: string;
  items: OrderItemResponse[];
  shippingAddress: IShippingAddress;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  subtotal: number;
  shippingFee: number;
  gstRate?: number;
  gstAmount?: number;
  totalAmount: number;
  notes?: string;
  cancelReason?: string;
  cancelledAt?: Date | null;
  cancelledByRole?: 'customer' | 'agent' | 'admin' | null;
  cancelledByName?: string;
  cancelledById?: string | null;
  bookedByRole?: string;
  bookedByName?: string;
  refundStatus?: 'none' | 'pending' | 'completed';
  refundDueAt?: Date | null;
  estimatedDelivery?: Date | null;
  estimatedDeliveryDays?: number | null;
  review?: IOrderReview | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateOrderDto {
  shippingAddress: IShippingAddress;
  paymentMethod?: 'cod' | 'online' | 'bank_transfer' | 'upi' | 'netbanking' | 'credit_card' | 'razorpay';
  notes?: string;
}

export interface UpdateOrderStatusDto {
  status?: string;
  orderStatus?: 'pending' | 'processing' | 'dispatched' | 'delivered' | 'cancelled';
  paymentStatus?: 'pending' | 'partial' | 'paid' | 'failed' | 'refund_pending' | 'refunded';
  estimatedDelivery?: string | Date | null;
  estimatedDeliveryDays?: number | string | null;
  cancelReason?: string;
}

export interface OrderReviewDto {
  rating: number;
  comment?: string;
  orderNumber?: string;
}
