export interface AddressResponse {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateAddressDto {
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault?: boolean;
}

import { BusinessProfilePayload } from '../utils/business-profile';

export interface UpdateProfileDto extends BusinessProfilePayload {
  fullName?: string;
  phone?: string;
  email?: string;
  phoneOtp?: string;
}

export interface ChangePasswordDto {
  oldPassword?: string;
  newPassword?: string;
  confirmNewPassword?: string;
}
