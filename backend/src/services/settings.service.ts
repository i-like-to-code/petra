import { Setting } from '../models/setting.model';

export type CommissionType = 'percent' | 'per_bag';

export interface CommissionSettings {
  type: CommissionType; // 'percent' of order value, or a fixed amount per bag
  value: number;
}

const COMMISSION_KEY = 'commission';
const DEFAULT_COMMISSION: CommissionSettings = { type: 'percent', value: 2 };

// Checkout settings shown in the mobile app (customer checkout + agent booking)
export interface PaymentSettings {
  gstRate: number; // percent, added on top of product prices at checkout
  upiId: string; // business UPI ID customers pay to, e.g. petracements@okhdfcbank (empty = UPI pay link off)
  upiName: string; // payee name shown in the customer's UPI app
  bankDetails: BankTransferDetails; // account customers transfer to (empty accountNumber = bank transfer off)
}

export interface BankTransferDetails {
  accountName: string;
  accountNumber: string;
  bankName: string;
  branchName: string;
  ifscCode: string;
}

const EMPTY_BANK_DETAILS: BankTransferDetails = {
  accountName: '',
  accountNumber: '',
  bankName: '',
  branchName: '',
  ifscCode: '',
};

const PAYMENT_KEY = 'payment';
const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  gstRate: 18,
  upiId: '',
  upiName: 'Petra Cements',
  bankDetails: { ...EMPTY_BANK_DETAILS },
};
const UPI_ID_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9]{1,63}$/;

// Promotional banner on the mobile app's Home screen
export interface HomeBanner {
  badge: string; // small label, e.g. "BULK OFFER"
  title: string; // heading, e.g. "Save more on 100+ bags"
  buttonText: string;
}

const HOME_BANNER_KEY = 'homeBanner';
const DEFAULT_HOME_BANNER: HomeBanner = { badge: 'BULK OFFER', title: 'Save more on 100+ bags', buttonText: 'Order Now' };
// Kept short so the banner layout never breaks on small phones
export const HOME_BANNER_LIMITS: Record<keyof HomeBanner, number> = { badge: 20, title: 50, buttonText: 16 };
const HOME_BANNER_LABELS: Record<keyof HomeBanner, string> = { badge: 'badge', title: 'heading', buttonText: 'button text' };

// Customer Support / Helpline settings shown in the mobile app's floating Help & Support popup and Profile page
export interface SupportContactSettings {
  title: string;
  phoneNumber: string;
  phoneNumbers: string[];
  email: string;
  emails: string[];
}

const CONTACT_KEY = 'contact';
const DEFAULT_CONTACT_SETTINGS: SupportContactSettings = {
  title: 'Help & Support',
  phoneNumber: '+91 98765 43210',
  phoneNumbers: ['+91 98765 43210'],
  email: 'support@petracement.com',
  emails: ['support@petracement.com'],
};
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseDistinctStrings(values: unknown[], separatorRegex: RegExp): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  const pushVal = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(clean);
  };

  values.forEach((entry) => {
    if (Array.isArray(entry)) {
      entry.forEach((item) => {
        if (typeof item === 'string' || typeof item === 'number') {
          String(item).split(separatorRegex).forEach(pushVal);
        }
      });
    } else if (typeof entry === 'string' || typeof entry === 'number') {
      String(entry).split(separatorRegex).forEach(pushVal);
    }
  });

  return result;
}

function createHttpError(statusCode: number, message: string): Error & { statusCode: number } {
  return Object.assign(new Error(message), { statusCode });
}

export class SettingsService {
  async getCommissionSettings(): Promise<CommissionSettings> {
    const doc = await Setting.findOne({ key: COMMISSION_KEY });
    const v = doc?.value;
    if (v && (v.type === 'percent' || v.type === 'per_bag') && typeof v.value === 'number') {
      return { type: v.type, value: v.value };
    }
    return DEFAULT_COMMISSION;
  }

  async updateCommissionSettings(input: { type?: string; value?: any }): Promise<CommissionSettings> {
    if (input.type !== 'percent' && input.type !== 'per_bag') {
      throw createHttpError(400, "Commission type must be 'percent' or 'per_bag'.");
    }
    const value = Number(input.value);
    if (!Number.isFinite(value) || value < 0) {
      throw createHttpError(400, 'Commission value must be a number of 0 or more.');
    }
    if (input.type === 'percent' && value > 100) {
      throw createHttpError(400, 'Commission percentage cannot exceed 100.');
    }
    const settings: CommissionSettings = { type: input.type, value };
    await Setting.findOneAndUpdate({ key: COMMISSION_KEY }, { value: settings }, { upsert: true });
    return settings;
  }

  async getPaymentSettings(): Promise<PaymentSettings> {
    const doc = await Setting.findOne({ key: PAYMENT_KEY });
    const v = doc?.value || {};
    return {
      gstRate:
        typeof v.gstRate === 'number' && Number.isFinite(v.gstRate) && v.gstRate >= 0 && v.gstRate <= 100
          ? v.gstRate
          : DEFAULT_PAYMENT_SETTINGS.gstRate,
      upiId: typeof v.upiId === 'string' ? v.upiId : DEFAULT_PAYMENT_SETTINGS.upiId,
      upiName: typeof v.upiName === 'string' && v.upiName.trim() ? v.upiName : DEFAULT_PAYMENT_SETTINGS.upiName,
      bankDetails: { ...EMPTY_BANK_DETAILS, ...(v.bankDetails && typeof v.bankDetails === 'object' ? v.bankDetails : {}) },
    };
  }

  async updatePaymentSettings(input: { gstRate?: any; upiId?: any; upiName?: any; bankDetails?: any }): Promise<PaymentSettings> {
    const current = await this.getPaymentSettings();
    let gstRate = current.gstRate;
    if (input.gstRate !== undefined) {
      gstRate = Number(input.gstRate);
      if (!Number.isFinite(gstRate) || gstRate < 0 || gstRate > 100) {
        throw createHttpError(400, 'GST rate must be a number between 0 and 100.');
      }
      gstRate = Math.round(gstRate * 100) / 100;
    }
    let upiId = current.upiId;
    if (input.upiId !== undefined) {
      upiId = String(input.upiId || '').trim();
      if (upiId && !UPI_ID_REGEX.test(upiId)) {
        throw createHttpError(400, 'Enter a valid UPI ID, e.g. yourbusiness@okhdfcbank.');
      }
    }
    let upiName = current.upiName;
    if (input.upiName !== undefined) {
      upiName = String(input.upiName || '').trim().slice(0, 60) || DEFAULT_PAYMENT_SETTINGS.upiName;
    }
    let bankDetails = current.bankDetails;
    if (input.bankDetails !== undefined) {
      const b = input.bankDetails || {};
      const clean = {
        accountName: String(b.accountName || '').trim().slice(0, 80),
        accountNumber: String(b.accountNumber || '').replace(/\s+/g, ''),
        bankName: String(b.bankName || '').trim().slice(0, 80),
        branchName: String(b.branchName || '').trim().slice(0, 80),
        ifscCode: String(b.ifscCode || '').trim().toUpperCase(),
      };
      const anyFilled = Object.values(clean).some(Boolean);
      if (anyFilled) {
        if (!clean.accountName || !clean.accountNumber || !clean.bankName || !clean.ifscCode) {
          throw createHttpError(400, 'Account holder name, account number, bank name and IFSC code are required.');
        }
        if (!/^\d{6,20}$/.test(clean.accountNumber)) {
          throw createHttpError(400, 'Account number must be 6 to 20 digits.');
        }
        if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(clean.ifscCode)) {
          throw createHttpError(400, 'Enter a valid IFSC code, e.g. HDFC0001234.');
        }
      }
      bankDetails = clean;
    }
    const settings: PaymentSettings = { gstRate, upiId, upiName, bankDetails };
    await Setting.findOneAndUpdate({ key: PAYMENT_KEY }, { value: settings }, { upsert: true });
    return settings;
  }

  async getHomeBanner(): Promise<HomeBanner> {
    const doc = await Setting.findOne({ key: HOME_BANNER_KEY });
    return { ...DEFAULT_HOME_BANNER, ...(doc?.value || {}) };
  }

  async updateHomeBanner(input: Partial<Record<keyof HomeBanner, any>>): Promise<HomeBanner> {
    const banner: HomeBanner = {
      badge: String(input.badge ?? '').trim(),
      title: String(input.title ?? '').trim(),
      buttonText: String(input.buttonText ?? '').trim(),
    };
    for (const [field, max] of Object.entries(HOME_BANNER_LIMITS) as [keyof HomeBanner, number][]) {
      if (!banner[field]) throw createHttpError(400, `Banner ${HOME_BANNER_LABELS[field]} is required.`);
      if (banner[field].length > max) {
        throw createHttpError(400, `Banner ${HOME_BANNER_LABELS[field]} must be ${max} characters or fewer.`);
      }
    }
    await Setting.findOneAndUpdate({ key: HOME_BANNER_KEY }, { value: banner }, { upsert: true });
    return banner;
  }

  async getContactSettings(): Promise<SupportContactSettings> {
    const doc = await Setting.findOne({ key: CONTACT_KEY });
    const src = doc?.value || {};
    const parsedPhones = parseDistinctStrings(
      [src.phoneNumbers, src.phoneNumber, src.supportPhones, src.supportPhone, src.phones, src.phone],
      /[,;|/\n]+/
    );
    const parsedEmails = parseDistinctStrings(
      [src.emails, src.email, src.supportEmails, src.supportEmail, src.mails, src.mail],
      /[,;|\s\n]+/
    )
      .map((e) => e.toLowerCase())
      .filter((e) => EMAIL_REGEX.test(e));

    const phoneNumbers = parsedPhones.length > 0 ? parsedPhones : [...DEFAULT_CONTACT_SETTINGS.phoneNumbers];
    const emails = parsedEmails.length > 0 ? parsedEmails : [...DEFAULT_CONTACT_SETTINGS.emails];
    const title =
      typeof src.title === 'string' && src.title.trim() ? src.title.trim() : DEFAULT_CONTACT_SETTINGS.title;

    return {
      title,
      phoneNumber: phoneNumbers[0],
      phoneNumbers,
      email: emails[0],
      emails,
    };
  }

  async updateContactSettings(input: Record<string, any>): Promise<SupportContactSettings> {
    const current = await this.getContactSettings();

    const phoneKeysProvided = [
      input.phoneNumbers,
      input.supportPhones,
      input.phones,
      input.phoneNumber,
      input.supportPhone,
      input.phone,
    ].some((v) => v !== undefined);

    let phoneNumbers = current.phoneNumbers;
    if (phoneKeysProvided) {
      const candidatePhones = parseDistinctStrings(
        [input.phoneNumbers, input.supportPhones, input.phones, input.phoneNumber, input.supportPhone, input.phone],
        /[,;|/\n]+/
      );
      if (candidatePhones.length === 0) {
        throw createHttpError(400, 'Please enter at least one support phone number.');
      }
      const invalidPhone = candidatePhones.find((p) => p.replace(/\D/g, '').length < 6);
      if (invalidPhone) {
        throw createHttpError(400, `Support phone number "${invalidPhone}" appears invalid (minimum 6 digits required).`);
      }
      phoneNumbers = candidatePhones;
    }

    const emailKeysProvided = [
      input.emails,
      input.supportEmails,
      input.mails,
      input.email,
      input.supportEmail,
      input.mail,
    ].some((v) => v !== undefined);

    let emails = current.emails;
    if (emailKeysProvided) {
      const candidateEmails = parseDistinctStrings(
        [input.emails, input.supportEmails, input.mails, input.email, input.supportEmail, input.mail],
        /[,;|\s\n]+/
      ).map((e) => e.toLowerCase());
      if (candidateEmails.length === 0) {
        throw createHttpError(400, 'Please enter at least one support email address.');
      }
      const invalidEmail = candidateEmails.find((e) => !EMAIL_REGEX.test(e));
      if (invalidEmail) {
        throw createHttpError(400, `Support email "${invalidEmail}" is not a valid email address.`);
      }
      emails = candidateEmails;
    }

    const rawTitle = input.title !== undefined ? input.title : input.supportTitle;
    let title = current.title;
    if (rawTitle !== undefined) {
      const cleanTitle = String(rawTitle || '').trim();
      if (!cleanTitle) {
        throw createHttpError(400, 'Support heading title cannot be empty.');
      }
      if (cleanTitle.length > 50) {
        throw createHttpError(400, 'Support heading title must be 50 characters or fewer.');
      }
      title = cleanTitle;
    }

    const next: SupportContactSettings = {
      title,
      phoneNumber: phoneNumbers[0],
      phoneNumbers,
      email: emails[0],
      emails,
    };

    await Setting.findOneAndUpdate({ key: CONTACT_KEY }, { value: next }, { upsert: true, new: true });
    return next;
  }

  /**
   * Commission earned for an order under the given settings
   */
  calculateCommission(settings: CommissionSettings, orderAmount: number, totalBags: number): number {
    const raw = settings.type === 'percent' ? (orderAmount * settings.value) / 100 : totalBags * settings.value;
    return Math.round(raw * 100) / 100;
  }
}

export const settingsService = new SettingsService();
