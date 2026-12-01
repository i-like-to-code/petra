export interface ShopAddressData {
  shopName: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  pincode: string;
}

export interface GstDetailsData {
  gstNumber: string;
  legalName: string;
}

export interface BankDetailsData {
  accountNumber: string;
  companyName: string;
  bankName: string;
  branchName: string;
  ifscCode: string;
}

export interface BusinessProfilePayload {
  shopAddress?: Partial<ShopAddressData> | null;
  gstDetails?: Partial<GstDetailsData> | null;
  gstNumber?: string | null;
  panNumber?: string | null;
  panCardNo?: string | null;
  bankDetails?: Partial<BankDetailsData> | null;
}

export interface SerializedBusinessProfile {
  shopAddress: ShopAddressData | null;
  gstDetails: GstDetailsData | null;
  panNumber: string;
  bankDetails: BankDetailsData | null;
}

export const GST_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
export const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const PINCODE_REGEX = /^\d{6}$/;
export const ACCOUNT_REGEX = /^\d{9,18}$/;

type NormalizedField<T> = { provided: false } | { provided: true; value: T };

function createHttpError(statusCode: number, message: string): Error & { statusCode: number } {
  return Object.assign(new Error(message), { statusCode });
}

function cleanText(val: unknown): string {
  return typeof val === 'string' ? val.trim() : val === null || val === undefined ? '' : String(val).trim();
}

function cleanUpper(val: unknown): string {
  return cleanText(val).replace(/\s+/g, '').toUpperCase();
}

export function normalizeShopAddress(raw: unknown): NormalizedField<ShopAddressData | null> {
  if (raw === undefined) return { provided: false };
  if (raw === null) return { provided: true, value: null };
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw createHttpError(400, 'Invalid shop address format.');
  }

  const obj = raw as Record<string, unknown>;
  const shopName = cleanText(obj.shopName);
  const addressLine1 = cleanText(obj.addressLine1);
  const addressLine2 = cleanText(obj.addressLine2);
  const city = cleanText(obj.city);
  const pincode = cleanText(obj.pincode).replace(/\s+/g, '');

  if (!shopName && !addressLine1 && !addressLine2 && !city && !pincode) {
    return { provided: true, value: null };
  }

  if (addressLine1.length < 5) {
    throw createHttpError(400, 'Enter your shop building, street or area address (at least 5 characters).');
  }
  if (!city) {
    throw createHttpError(400, 'Enter or select your shop city.');
  }
  if (!PINCODE_REGEX.test(pincode)) {
    throw createHttpError(400, 'Enter a valid 6-digit pincode.');
  }

  return {
    provided: true,
    value: {
      shopName,
      addressLine1,
      addressLine2,
      city,
      pincode,
    },
  };
}

export function normalizeGstDetails(
  rawDetails: unknown,
  rawGstNumber?: unknown,
  existingLegalName?: string
): NormalizedField<GstDetailsData | null> {
  if (rawDetails === undefined && rawGstNumber === undefined) {
    return { provided: false };
  }

  if (rawDetails !== undefined) {
    if (rawDetails === null) {
      const fallbackGst = cleanUpper(rawGstNumber);
      if (!fallbackGst) {
        return { provided: true, value: null };
      }
      if (!GST_REGEX.test(fallbackGst)) {
        throw createHttpError(400, 'Enter a valid 15-character GSTIN (e.g. 33ABCDE1234F1Z5).');
      }
      return {
        provided: true,
        value: {
          gstNumber: fallbackGst,
          legalName: cleanText(existingLegalName),
        },
      };
    }

    if (typeof rawDetails !== 'object' || Array.isArray(rawDetails)) {
      throw createHttpError(400, 'Invalid GST details format.');
    }

    const obj = rawDetails as Record<string, unknown>;
    const gstNumber = cleanUpper(obj.gstNumber !== undefined ? obj.gstNumber : rawGstNumber);
    const legalName = cleanText(obj.legalName);

    if (!gstNumber && !legalName) {
      return { provided: true, value: null };
    }
    if (!GST_REGEX.test(gstNumber)) {
      throw createHttpError(400, 'Enter a valid 15-character GSTIN (e.g. 33ABCDE1234F1Z5).');
    }

    return {
      provided: true,
      value: {
        gstNumber,
        legalName,
      },
    };
  }

  const gstNumber = cleanUpper(rawGstNumber);
  if (!gstNumber) {
    return { provided: true, value: null };
  }
  if (!GST_REGEX.test(gstNumber)) {
    throw createHttpError(400, 'Enter a valid 15-character GSTIN (e.g. 33ABCDE1234F1Z5).');
  }

  return {
    provided: true,
    value: {
      gstNumber,
      legalName: cleanText(existingLegalName),
    },
  };
}

export function normalizePanNumber(rawPan: unknown, rawPanCardNo?: unknown): NormalizedField<string> {
  if (rawPan === undefined && rawPanCardNo === undefined) {
    return { provided: false };
  }

  const pan = rawPan !== undefined ? cleanUpper(rawPan) || cleanUpper(rawPanCardNo) : cleanUpper(rawPanCardNo);
  if (!pan) {
    return { provided: true, value: '' };
  }
  if (!PAN_REGEX.test(pan)) {
    throw createHttpError(400, 'Enter a valid 10-character PAN number (e.g. ABCDE1234F).');
  }

  return { provided: true, value: pan };
}

export function normalizeBankDetails(raw: unknown): NormalizedField<BankDetailsData | null> {
  if (raw === undefined) return { provided: false };
  if (raw === null) return { provided: true, value: null };
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw createHttpError(400, 'Invalid bank details format.');
  }

  const obj = raw as Record<string, unknown>;
  const accountNumber = cleanText(obj.accountNumber).replace(/\s+/g, '');
  const companyName = cleanText(obj.companyName);
  const bankName = cleanText(obj.bankName);
  const branchName = cleanText(obj.branchName);
  const ifscCode = cleanUpper(obj.ifscCode);

  if (!accountNumber && !companyName && !bankName && !branchName && !ifscCode) {
    return { provided: true, value: null };
  }

  if (!ACCOUNT_REGEX.test(accountNumber)) {
    throw createHttpError(400, 'Enter a valid bank account number (9 to 18 digits).');
  }
  if (companyName.length < 2) {
    throw createHttpError(400, 'Enter the company or account holder name.');
  }
  if (bankName.length < 2) {
    throw createHttpError(400, 'Enter the bank name.');
  }
  if (branchName.length < 2) {
    throw createHttpError(400, 'Enter the branch name.');
  }
  if (!IFSC_REGEX.test(ifscCode)) {
    throw createHttpError(400, 'Enter a valid 11-character IFSC code (e.g. SBIN0001234).');
  }

  return {
    provided: true,
    value: {
      accountNumber,
      companyName,
      bankName,
      branchName,
      ifscCode,
    },
  };
}

export function applyBusinessProfileUpdates(
  target: {
    shopAddress?: any;
    gstDetails?: any;
    panNumber?: string;
    bankDetails?: any;
  },
  input: BusinessProfilePayload
): void {
  const shop = normalizeShopAddress(input.shopAddress);
  const gst = normalizeGstDetails(input.gstDetails, input.gstNumber, target.gstDetails?.legalName);
  const pan = normalizePanNumber(input.panNumber, input.panCardNo);
  const bank = normalizeBankDetails(input.bankDetails);

  if (shop.provided) target.shopAddress = shop.value;
  if (gst.provided) target.gstDetails = gst.value;
  if (pan.provided) target.panNumber = pan.value;
  if (bank.provided) target.bankDetails = bank.value;
}

export function serializeBusinessProfile(source: any): SerializedBusinessProfile {
  const rawShop = source?.shopAddress;
  const shopAddress: ShopAddressData | null =
    rawShop && typeof rawShop === 'object' && cleanText(rawShop.addressLine1)
      ? {
          shopName: cleanText(rawShop.shopName),
          addressLine1: cleanText(rawShop.addressLine1),
          addressLine2: cleanText(rawShop.addressLine2),
          city: cleanText(rawShop.city),
          pincode: cleanText(rawShop.pincode),
        }
      : null;

  const rawGst = source?.gstDetails;
  const gstNumberFromDetails = rawGst && typeof rawGst === 'object' ? cleanUpper(rawGst.gstNumber) : '';
  const gstDetails: GstDetailsData | null = gstNumberFromDetails
    ? {
        gstNumber: gstNumberFromDetails,
        legalName: cleanText(rawGst.legalName),
      }
    : null;

  const panNumber = cleanUpper(source?.panNumber);

  const rawBank = source?.bankDetails;
  const bankDetails: BankDetailsData | null =
    rawBank && typeof rawBank === 'object' && cleanText(rawBank.accountNumber)
      ? {
          accountNumber: cleanText(rawBank.accountNumber),
          companyName: cleanText(rawBank.companyName),
          bankName: cleanText(rawBank.bankName),
          branchName: cleanText(rawBank.branchName),
          ifscCode: cleanUpper(rawBank.ifscCode),
        }
      : null;

  return {
    shopAddress,
    gstDetails,
    panNumber,
    bankDetails,
  };
}
