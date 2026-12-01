import mongoose, { Schema, Document } from 'mongoose';

export type OtpPurpose = 'password-reset' | 'phone-change';

export interface IOtp extends Document {
  user: mongoose.Types.ObjectId;
  purpose: OtpPurpose;
  codeHash: string;
  // For phone-change: the new number the OTP was issued for
  target?: string;
  attempts: number;
  expiresAt: Date;
}

const otpSchema = new Schema<IOtp>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    purpose: { type: String, enum: ['password-reset', 'phone-change'], required: true },
    codeHash: { type: String, required: true },
    target: { type: String, default: '' },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

// Mongo removes expired OTPs automatically
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Otp = mongoose.model<IOtp>('Otp', otpSchema);
