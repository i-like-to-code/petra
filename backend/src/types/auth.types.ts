import { Request } from 'express';
import { BankDetailsData, GstDetailsData, ShopAddressData } from '../utils/business-profile';

export interface UserResponse {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: string;
  city?: string;
  agentRole?: string;
  shopAddress?: ShopAddressData | null;
  gstDetails?: GstDetailsData | null;
  panNumber?: string;
  bankDetails?: BankDetailsData | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface JwtPayload {
  id: string;
  email: string;
  role?: string;
}

export interface AuthenticatedRequest extends Request {
  user?: JwtPayload;
}

export interface SignupDto {
  fullName?: string;
  email?: string;
  phone?: string;
  password?: string;
  confirmPassword?: string;
  role?: 'user' | 'agent' | 'admin';
}

export interface LoginDto {
  email?: string;
  password?: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
}
