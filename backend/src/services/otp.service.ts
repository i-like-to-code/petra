import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { Otp, OtpPurpose } from '../models/otp.model';
import { sendOtpEmail } from './mail.service';

const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_ATTEMPTS = 5;

function httpError(statusCode: number, message: string): Error {
  const error: any = new Error(message);
  error.statusCode = statusCode;
  return error;
}

const LABELS: Record<OtpPurpose, string> = {
  'password-reset': 'password reset',
  'phone-change': 'mobile number change',
};

export class OtpService {
  /** Create a fresh OTP (replacing any older one) and email it to the account's email. */
  async sendOtp(userId: mongoose.Types.ObjectId, email: string, purpose: OtpPurpose, target = ''): Promise<void> {
    const existing = await Otp.findOne({ user: userId, purpose });
    if (existing && Date.now() - (existing as any).createdAt.getTime() < RESEND_COOLDOWN_MS) {
      throw httpError(429, 'Please wait a few seconds before requesting another OTP.');
    }

    const code = crypto.randomInt(100000, 1000000).toString();
    await Otp.deleteMany({ user: userId, purpose });
    await Otp.create({
      user: userId,
      purpose,
      codeHash: await bcrypt.hash(code, 8),
      target,
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    });

    try {
      await sendOtpEmail(email, code, LABELS[purpose]);
    } catch (err) {
      await Otp.deleteMany({ user: userId, purpose });
      console.error('[OTP] Failed to send email:', (err as Error).message);
      throw httpError(502, 'Could not send the OTP email. Please try again later.');
    }
  }

  /** Verify and consume an OTP. Throws if invalid/expired. */
  async verifyOtp(userId: mongoose.Types.ObjectId, purpose: OtpPurpose, code: string, target = ''): Promise<void> {
    const record = await Otp.findOne({ user: userId, purpose });
    if (!record || record.expiresAt.getTime() < Date.now()) {
      throw httpError(400, 'OTP expired or not requested. Please request a new OTP.');
    }
    if (record.attempts >= MAX_ATTEMPTS) {
      await record.deleteOne();
      throw httpError(400, 'Too many incorrect attempts. Please request a new OTP.');
    }
    if (purpose === 'phone-change' && record.target !== target) {
      throw httpError(400, 'This OTP was issued for a different number. Request a new OTP.');
    }

    const ok = await bcrypt.compare(String(code || '').trim(), record.codeHash);
    if (!ok) {
      record.attempts += 1;
      await record.save();
      throw httpError(400, 'Incorrect OTP.');
    }
    await record.deleteOne();
  }
}

export const otpService = new OtpService();
