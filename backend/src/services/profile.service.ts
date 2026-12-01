import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from '../models/user.model';
import { Address, IAddress } from '../models/address.model';
import { Order } from '../models/order.model';
import { Cart } from '../models/cart.model';
import { Otp } from '../models/otp.model';
import { authService } from './auth.service';
import { otpService } from './otp.service';
import { UserResponse } from '../types/auth.types';
import {
  AddressResponse,
  CreateAddressDto,
  UpdateProfileDto,
  ChangePasswordDto,
} from '../types/profile.types';
import { applyBusinessProfileUpdates } from '../utils/business-profile';

export class ProfileService {
  /**
   * Helper to resolve a valid MongoDB ObjectId for the user (supporting dev fallback)
   */
  async resolveUserId(userId?: string): Promise<mongoose.Types.ObjectId> {
    if (userId && mongoose.Types.ObjectId.isValid(userId)) {
      return new mongoose.Types.ObjectId(userId);
    }
    const defaultUser = await User.findOne({ role: 'user' });
    if (defaultUser) return defaultUser._id as mongoose.Types.ObjectId;
    const anyUser = await User.findOne();
    if (anyUser) return anyUser._id as mongoose.Types.ObjectId;
    return new mongoose.Types.ObjectId();
  }

  /**
   * Format Address document into clean response object
   */
  sanitizeAddress(address: IAddress): AddressResponse {
    return {
      id: address._id.toString(),
      userId: address.user.toString(),
      fullName: address.fullName,
      phone: address.phone,
      addressLine1: address.addressLine1,
      addressLine2: address.addressLine2 || '',
      city: address.city,
      state: address.state,
      pincode: address.pincode,
      isDefault: address.isDefault,
      createdAt: address.createdAt,
      updatedAt: address.updatedAt,
    };
  }

  /**
   * Get user profile details
   */
  async getProfile(userId: string): Promise<UserResponse | null> {
    const validId = await this.resolveUserId(userId);
    const userDoc = await User.findById(validId);
    return userDoc ? authService.sanitizeUser(userDoc) : null;
  }

  /**
   * Update user profile info (fullName, phone, email, and agent business/bank details)
   */
  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<UserResponse> {
    const validId = await this.resolveUserId(userId);
    const userDoc = await User.findById(validId);
    if (!userDoc) {
      const error: any = new Error('User profile not found.');
      error.statusCode = 404;
      throw error;
    }

    if (dto.fullName && dto.fullName.trim()) {
      userDoc.fullName = dto.fullName.trim();
    }
    if (dto.phone && dto.phone.trim() && dto.phone.trim() !== userDoc.phone) {
      const newPhone = dto.phone.trim();
      if (!dto.phoneOtp) {
        const error: any = new Error('OTP verification is required to change your mobile number.');
        error.statusCode = 400;
        throw error;
      }
      await otpService.verifyOtp(userDoc._id, 'phone-change', String(dto.phoneOtp), newPhone);
      userDoc.phone = newPhone;
    }
    if (dto.email && dto.email.trim()) {
      const cleanEmail = dto.email.trim().toLowerCase();
      // Verify email isn't already used by another account
      const existing = await User.findOne({ email: cleanEmail, _id: { $ne: userDoc._id } });
      if (existing) {
        const error: any = new Error('This email address is already in use by another account.');
        error.statusCode = 400;
        throw error;
      }
      userDoc.email = cleanEmail;
    }

    applyBusinessProfileUpdates(userDoc, dto);

    await userDoc.save();
    return authService.sanitizeUser(userDoc);
  }

  /**
   * Email an OTP to the account email to confirm a mobile number change
   */
  async requestPhoneChangeOtp(userId: string, newPhone: string): Promise<string> {
    const validId = await this.resolveUserId(userId);
    const userDoc = await User.findById(validId);
    if (!userDoc) {
      const error: any = new Error('User profile not found.');
      error.statusCode = 404;
      throw error;
    }
    const phone = (newPhone || '').trim();
    if (phone.replace(/\D/g, '').length < 6) {
      const error: any = new Error('Please enter a valid mobile number.');
      error.statusCode = 400;
      throw error;
    }
    if (phone === userDoc.phone) {
      const error: any = new Error('This is already your current mobile number.');
      error.statusCode = 400;
      throw error;
    }
    await otpService.sendOtp(userDoc._id, userDoc.email, 'phone-change', phone);
    return userDoc.email;
  }

  /**
   * Change user password after verifying current old password
   */
  async changePassword(userId: string, dto: ChangePasswordDto): Promise<boolean> {
    const validId = await this.resolveUserId(userId);
    const { oldPassword, newPassword, confirmNewPassword } = dto;

    if (!oldPassword || !newPassword || !confirmNewPassword) {
      const error: any = new Error('Old password, new password, and confirm new password are required.');
      error.statusCode = 400;
      throw error;
    }

    if (newPassword.length < 6) {
      const error: any = new Error('New password must be at least 6 characters long.');
      error.statusCode = 400;
      throw error;
    }

    if (newPassword !== confirmNewPassword) {
      const error: any = new Error('New password and confirm new password do not match.');
      error.statusCode = 400;
      throw error;
    }

    const userDoc = await User.findById(validId);
    if (!userDoc) {
      const error: any = new Error('User not found.');
      error.statusCode = 404;
      throw error;
    }

    const isOldPasswordCorrect = await bcrypt.compare(oldPassword, userDoc.passwordHash);
    if (!isOldPasswordCorrect) {
      const error: any = new Error('Incorrect current password.');
      error.statusCode = 400;
      throw error;
    }

    userDoc.passwordHash = await bcrypt.hash(newPassword, 10);
    await userDoc.save();
    return true;
  }

  /**
   * Customer deletes their own account. Needs the current password. The login is anonymised
   * (email/phone freed, password unusable) while past orders stay for the business's records.
   */
  async deleteAccount(userId: string, password: string): Promise<void> {
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      const error: any = new Error('Please sign in again.');
      error.statusCode = 401;
      throw error;
    }
    const userDoc = await User.findById(userId);
    if (!userDoc || userDoc.isDeleted) {
      const error: any = new Error('Account not found.');
      error.statusCode = 404;
      throw error;
    }
    if (userDoc.role !== 'user') {
      const error: any = new Error('Only customer accounts can be deleted here. Please contact the admin.');
      error.statusCode = 403;
      throw error;
    }
    if (!password || !(await bcrypt.compare(password, userDoc.passwordHash))) {
      const error: any = new Error('Incorrect password.');
      error.statusCode = 400;
      throw error;
    }
    const activeOrders = await Order.countDocuments({
      user: userDoc._id,
      orderStatus: { $in: ['pending', 'processing', 'dispatched'] },
    });
    if (activeOrders > 0) {
      const error: any = new Error('You have orders in progress. Please wait until they are delivered or cancel them before deleting your account.');
      error.statusCode = 400;
      throw error;
    }

    userDoc.email = `deleted-${userDoc._id.toString()}@deleted.invalid`;
    userDoc.fullName = 'Deleted User';
    userDoc.phone = 'deleted';
    userDoc.avatar = '';
    userDoc.passwordHash = await bcrypt.hash(`${Date.now()}-${Math.random()}-${userDoc._id}`, 10);
    userDoc.isDeleted = true;
    await userDoc.save();

    await Promise.all([
      Address.deleteMany({ user: userDoc._id }),
      Cart.deleteMany({ user: userDoc._id }),
      Otp.deleteMany({ user: userDoc._id }),
    ]);
  }

  /**
   * Get all saved delivery addresses for user
   */
  async getAddresses(userId: string): Promise<AddressResponse[]> {
    const validId = await this.resolveUserId(userId);
    const addresses = await Address.find({ user: validId }).sort({ isDefault: -1, createdAt: -1 });
    return addresses.map((a) => this.sanitizeAddress(a));
  }

  /**
   * Add a new delivery address
   */
  async addAddress(userId: string, dto: CreateAddressDto): Promise<AddressResponse> {
    const validId = await this.resolveUserId(userId);
    // If this address is set to default, unset previous default addresses
    if (dto.isDefault) {
      await Address.updateMany({ user: validId }, { isDefault: false });
    } else {
      // If user has no existing addresses, make this first address default automatically
      const count = await Address.countDocuments({ user: validId });
      if (count === 0) {
        dto.isDefault = true;
      }
    }

    const newAddress = await Address.create({
      user: validId,
      fullName: dto.fullName.trim(),
      phone: dto.phone.trim(),
      addressLine1: dto.addressLine1.trim(),
      addressLine2: dto.addressLine2?.trim() || '',
      city: dto.city.trim(),
      state: dto.state.trim(),
      pincode: dto.pincode.trim(),
      isDefault: !!dto.isDefault,
    });

    return this.sanitizeAddress(newAddress);
  }

  /**
   * Update an existing address
   */
  async updateAddress(userId: string, addressId: string, dto: Partial<CreateAddressDto>): Promise<AddressResponse | null> {
    if (!mongoose.Types.ObjectId.isValid(addressId)) {
      return null;
    }
    const validId = await this.resolveUserId(userId);
    const address = await Address.findOne({ _id: addressId, user: validId });
    if (!address) {
      return null;
    }

    if (dto.isDefault) {
      await Address.updateMany({ user: validId }, { isDefault: false });
      address.isDefault = true;
    }

    if (dto.fullName) address.fullName = dto.fullName.trim();
    if (dto.phone) address.phone = dto.phone.trim();
    if (dto.addressLine1) address.addressLine1 = dto.addressLine1.trim();
    if (dto.addressLine2 !== undefined) address.addressLine2 = dto.addressLine2.trim();
    if (dto.city) address.city = dto.city.trim();
    if (dto.state) address.state = dto.state.trim();
    if (dto.pincode) address.pincode = dto.pincode.trim();

    await address.save();
    return this.sanitizeAddress(address);
  }

  /**
   * Delete a saved address
   */
  async deleteAddress(userId: string, addressId: string): Promise<boolean> {
    if (!mongoose.Types.ObjectId.isValid(addressId)) {
      return false;
    }

    const res = await Address.findOneAndDelete({ _id: addressId, user: userId });
    return !!res;
  }
}

export const profileService = new ProfileService();
