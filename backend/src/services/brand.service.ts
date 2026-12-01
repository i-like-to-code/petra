import fs from 'fs';
import path from 'path';
import { Brand, IBrand } from '../models/brand.model';
import { Product } from '../models/product.model';

export const INITIAL_BRANDS_SEED = [
  {
    id: 'ultratech',
    name: 'UltraTech Cement',
    company: 'UltraTech Cement Ltd',
    tagline: "The Engineer's Choice",
    brandColor: '#ca8a04',
    bgLightColor: '#fefce8',
    image: '/cements/ultratech-super-ppc.png',
    active: true,
    productCount: 4,
  },
  {
    id: 'ramco',
    name: 'Ramco Cement',
    company: 'The Ramco Cements Ltd',
    tagline: 'As strong as family bonds',
    brandColor: '#d97706',
    bgLightColor: '#fffbeb',
    image: '/cements/ramco-supergrade.png',
    active: true,
    productCount: 4,
  },
  {
    id: 'dalmia',
    name: 'Dalmia Cement',
    company: 'Dalmia Bharat Limited',
    tagline: 'Future-ready green cement',
    brandColor: '#2563eb',
    bgLightColor: '#eff6ff',
    image: '/cements/dalmia-dsp.png',
    active: true,
    productCount: 3,
  },
  {
    id: 'jsw',
    name: 'JSW Cement',
    company: 'JSW Group',
    tagline: 'Building a Stronger India',
    brandColor: '#1d4ed8',
    bgLightColor: '#f0f9ff',
    image: '/cements/jsw-concreel-hd.png',
    active: true,
    productCount: 3,
  },
  {
    id: 'zuari',
    name: 'Zuari Cement',
    company: 'Italcementi Group',
    tagline: 'European cement quality',
    brandColor: '#0f172a',
    bgLightColor: '#f8fafc',
    image: '/cements/zuari-ppc.png',
    active: true,
    productCount: 2,
  },
  {
    id: 'maha',
    name: 'Maha Cement',
    company: 'My Home Industries Pvt Ltd',
    tagline: 'Build It Strong',
    brandColor: '#dc2626',
    bgLightColor: '#fef2f2',
    image: '/cements/maha-bag.png',
    active: true,
    productCount: 2,
  },
];

export function getPublicCementsDir(): string {
  const candidates = [
    path.resolve(__dirname, '../../../public/cements'),
    path.resolve(__dirname, '../../public/cements'),
    path.resolve(process.cwd(), 'public/cements'),
    path.resolve(process.cwd(), '../public/cements'),
    path.resolve(__dirname, '../public/cements'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) {
      return c;
    }
  }
  const fallback = candidates[0];
  if (!fs.existsSync(fallback)) {
    try {
      fs.mkdirSync(fallback, { recursive: true });
    } catch {}
  }
  return fallback;
}

export function ensureStaticBrandImage(imageStr?: string, brandId?: string): string {
  if (!imageStr || imageStr.trim() === '' || imageStr === '/petra_cement_bag.jpg' || imageStr === 'petra_cement_bag.jpg') {
    return '/cements/petra_cement_bag.jpg';
  }

  // Already static URL or full http link
  if (imageStr.startsWith('/cements/') || imageStr.startsWith('http://') || imageStr.startsWith('https://')) {
    return imageStr;
  }

  if (imageStr.startsWith('/public/cements/')) {
    return imageStr.replace('/public', '');
  }

  if (imageStr.startsWith('/public/')) {
    return imageStr.replace('/public', '');
  }

  if (imageStr.startsWith('cements/')) {
    return '/' + imageStr;
  }

  // If base64 Data URL, decode and write physical file into public/cements/
  if (imageStr.startsWith('data:image/')) {
    try {
      const matches = imageStr.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
      if (matches && matches.length === 3) {
        const extRaw = matches[1].toLowerCase();
        const ext = extRaw === 'jpeg' ? 'jpg' : (extRaw === 'svg+xml' ? 'svg' : extRaw);
        const buffer = Buffer.from(matches[2], 'base64');
        const cleanId = (brandId || 'brand').toLowerCase().replace(/[^a-z0-9]/g, '');
        const fileName = `brand-${cleanId}-${Date.now()}.${ext}`;
        const dir = getPublicCementsDir();
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const filePath = path.join(dir, fileName);
        fs.writeFileSync(filePath, buffer);
        console.log(`[BrandService] Saved base64 brand image to static file: ${filePath}`);
        return `/cements/${fileName}`;
      }
    } catch (err) {
      console.error('[BrandService] Failed to save base64 image to disk:', err);
    }
  }

  // Fallback: If it's a simple filename without leading slash (e.g. chettinad.png)
  if (!imageStr.startsWith('/') && !imageStr.startsWith('http')) {
    return `/cements/${imageStr}`;
  }

  return imageStr;
}

export class BrandService {
  async seedBrandsIfNeeded(): Promise<void> {
    const count = await Brand.countDocuments();
    if (count === 0) {
      console.log('[BrandService] Seeding 6 primary cement brands into MongoDB...');
      await Brand.insertMany(INITIAL_BRANDS_SEED);
      console.log('[BrandService] Brands seeded successfully.');
    }
  }

  async getAllBrands(includeInactive: boolean = false): Promise<any[]> {
    const filter = includeInactive ? {} : { active: true };
    const brands = await Brand.find(filter).lean();
    
    // Dynamically calculate product count for each brand
    const counts = await Product.aggregate([
      { $match: { status: 'active' } },
      { $group: { _id: '$brandId', count: { $sum: 1 } } }
    ]);
    const countMap: Record<string, number> = {};
    counts.forEach((c) => {
      if (c._id) countMap[c._id.toLowerCase()] = c.count;
    });

    return brands.map((b: any) => {
      let brandImg = b.image;
      if (!brandImg || brandImg === '/petra_cement_bag.jpg' || brandImg.startsWith('data:image/') || !brandImg.startsWith('/cements/')) {
        brandImg = ensureStaticBrandImage(brandImg, b.id || b.name);
        const query: any = b.id ? { $or: [{ id: b.id }, { _id: b._id }] } : { _id: b._id };
        Brand.updateOne(query, { $set: { image: brandImg } }).exec().catch(() => {});
      }
      return {
        id: b.id,
        name: b.name,
        company: b.company,
        tagline: b.tagline,
        brandColor: b.brandColor,
        bgLightColor: b.bgLightColor,
        image: brandImg,
        active: b.active,
        productCount: countMap[(b.id || '').toLowerCase()] || b.productCount || 0,
      };
    });
  }

  async getBrandById(id: string): Promise<IBrand | null> {
    const brand = await Brand.findOne({
      $or: [
        { id },
        { id: id.toLowerCase() },
        { name: new RegExp(`^${id}$`, 'i') }
      ]
    }).exec();
    if (brand) {
      brand.image = ensureStaticBrandImage(brand.image, brand.id);
    }
    return brand;
  }

  async toggleBrandVisibility(id: string, active?: boolean): Promise<IBrand | null> {
    const brand = await Brand.findOne({
      $or: [
        { id },
        { id: id.toLowerCase() },
        { name: new RegExp(`^${id}$`, 'i') }
      ]
    }).exec();
    if (!brand) return null;

    brand.active = typeof active === 'boolean' ? active : !brand.active;
    await brand.save();

    console.log(`[BrandService] Brand "${brand.name}" (${brand.id}) set active: ${brand.active}`);
    return brand;
  }

  async updateBrand(id: string, updates: Partial<IBrand>): Promise<IBrand | null> {
    if (updates.image) {
      updates.image = ensureStaticBrandImage(updates.image, id);
    }
    const orConditions: any[] = [
      { id },
      { id: id.toLowerCase() },
      { name: new RegExp(`^${id}$`, 'i') }
    ];
    if (id && id.length === 24 && /^[0-9a-fA-F]{24}$/.test(id)) {
      orConditions.push({ _id: id });
    }
    const brand = await Brand.findOneAndUpdate({ $or: orConditions }, { $set: updates }, { new: true }).exec();
    return brand;
  }

  async createBrand(brandData: Partial<IBrand>): Promise<IBrand> {
    const id = brandData.id || brandData.name?.toLowerCase().replace(/[^a-z0-9]/g, '') || String(Date.now());
    if (brandData.image) {
      brandData.image = ensureStaticBrandImage(brandData.image, id);
    } else {
      brandData.image = '/cements/petra_cement_bag.jpg';
    }
    const query: any = {
      $or: [
        { id },
        { id: id.toLowerCase() },
        { name: brandData.name }
      ]
    };
    const brand = await Brand.findOneAndUpdate(
      query,
      { $set: { ...brandData, id } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).exec();
    return brand as IBrand;
  }

  async deleteBrand(id: string): Promise<boolean> {
    const orConditions: any[] = [
      { id },
      { id: id.toLowerCase() },
      { name: new RegExp(`^${id}$`, 'i') }
    ];
    if (id && id.length === 24 && /^[0-9a-fA-F]{24}$/.test(id)) {
      orConditions.push({ _id: id });
    }
    const res = await Brand.deleteMany({ $or: orConditions }).exec();
    return (res.deletedCount || 0) > 0;
  }
}

export const brandService = new BrandService();
