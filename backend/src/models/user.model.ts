import mongoose, { Schema, Document } from 'mongoose';

export interface IShopAddress {
  shopName?: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  pincode: string;
}

export interface IGstDetails {
  gstNumber: string;
  legalName?: string;
}

export interface IBankDetails {
  accountNumber: string;
  companyName: string;
  bankName: string;
  branchName: string;
  ifscCode: string;
}

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  fullName: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: 'user' | 'agent' | 'admin';
  city?: string;
  agentRole?: string;
  status?: 'Active On Site' | 'In Transit' | 'Client Meeting' | 'Offline';
  currentSite?: string;
  dailyVisits?: number;
  rating?: number;
  avatar?: string;
  isDeleted?: boolean;
  shopAddress?: IShopAddress | null;
  gstDetails?: IGstDetails | null;
  panNumber?: string;
  bankDetails?: IBankDetails | null;
  createdAt: Date;
  updatedAt: Date;
}

const shopAddressSchema = new Schema<IShopAddress>(
  {
    shopName: { type: String, trim: true, default: '' },
    addressLine1: { type: String, trim: true, default: '' },
    addressLine2: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: '' },
    pincode: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const gstDetailsSchema = new Schema<IGstDetails>(
  {
    gstNumber: { type: String, trim: true, uppercase: true, default: '' },
    legalName: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const bankDetailsSchema = new Schema<IBankDetails>(
  {
    accountNumber: { type: String, trim: true, default: '' },
    companyName: { type: String, trim: true, default: '' },
    bankName: { type: String, trim: true, default: '' },
    branchName: { type: String, trim: true, default: '' },
    ifscCode: { type: String, trim: true, uppercase: true, default: '' },
  },
  { _id: false }
);

const userSchema = new Schema<IUser>(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
    },
    role: {
      type: String,
      enum: ['user', 'agent', 'admin'],
      default: 'user',
      index: true,
    },
    city: {
      type: String,
      trim: true,
      default: 'Chennai',
    },
    agentRole: {
      type: String,
      trim: true,
      default: 'Field Sales Agent',
    },
    status: {
      type: String,
      enum: ['Active On Site', 'In Transit', 'Client Meeting', 'Offline'],
      default: 'Active On Site',
    },
    currentSite: {
      type: String,
      trim: true,
      default: 'Metro Rail Extension Site',
    },
    dailyVisits: {
      type: Number,
      default: 0,
      min: 0,
    },
    rating: {
      type: Number,
      default: 4.8,
      min: 1,
      max: 5,
    },
    avatar: {
      type: String,
      default: '',
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    shopAddress: {
      type: shopAddressSchema,
      default: null,
    },
    gstDetails: {
      type: gstDetailsSchema,
      default: null,
    },
    panNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    bankDetails: {
      type: bankDetailsSchema,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export const User = mongoose.model<IUser>('User', userSchema);
