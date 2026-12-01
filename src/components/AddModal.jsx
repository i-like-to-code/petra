import React, { useState } from 'react';
import { ArrowLeft, Upload, Image as ImageIcon, Plus, Check } from 'lucide-react';

export default function AddModal({ 
  isOpen, 
  onClose, 
  activeTab, 
  brands = [], 
  onAddItem 
}) {
  // Product Fields
  const [name, setName] = useState('');
  const [brandName, setBrandName] = useState('UltraTech Cement');
  const [stock, setStock] = useState('100 bags');
  const [price, setPrice] = useState('₹410/bag');
  const [imagePreview, setImagePreview] = useState('/cements/ultratech-super-ppc.png');
  
  // Cement Specification Fields
  const [packagingSize, setPackagingSize] = useState('50 kg');
  const [cementType, setCementType] = useState('PPC (Pozzolana Portland Cement)');
  const [packagingType, setPackagingType] = useState('HDPE Sack Bag');
  const [usage, setUsage] = useState('Construction & Structural RCC');
  const [color, setColor] = useState('Grey');
  const [features, setFeatures] = useState('Engineered particle distribution, low risk of cracking');
  const [compressiveStrength, setCompressiveStrength] = useState('33+ MPa at 28 days');
  const [standard, setStandard] = useState('IS 1489 (Part 1)');

  // Category / Brand Fields
  const [catName, setCatName] = useState('');
  const [catStandard, setCatStandard] = useState('IS 12269');
  // Customer Fields
  const [custName, setCustName] = useState('');
  const [custLocation, setCustLocation] = useState('Chennai');
  const [phone, setPhone] = useState('+91 98765 43210');

  // Available bag image presets
  const imagePresets = [
    { label: 'UltraTech Super PPC', src: '/cements/ultratech-super-ppc.png', brand: 'UltraTech Cement' },
    { label: 'UltraTech OPC 53', src: '/cements/ultratech-opc.jpg', brand: 'UltraTech Cement' },
    { label: 'UltraTech Weather Plus', src: '/cements/ultratech-weather-plus.jpg', brand: 'UltraTech Cement' },
    { label: 'Birla White Cement', src: '/cements/ultratech-white.png', brand: 'UltraTech Cement' },
    { label: 'Ramco Supergrade PPC', src: '/cements/ramco-supergrade.png', brand: 'Ramco Cement' },
    { label: 'Ramco OPC 53 Grade', src: '/cements/ramco-53-grade.png', brand: 'Ramco Cement' },
    { label: 'Ramco Supercoast PSC', src: '/cements/ramco-super-coast.jpg', brand: 'Ramco Cement' },
    { label: 'Ramco Super Steel', src: '/cements/ramco-super-steel.png', brand: 'Ramco Cement' },
    { label: 'Dalmia DSP Cement', src: '/cements/dalmia-dsp.png', brand: 'Dalmia Cement' },
    { label: 'Dalmia OPC 53 Grade', src: '/cements/dalmia-53-grade.jpg', brand: 'Dalmia Cement' },
    { label: 'Dalmia Infra Pro PSC', src: '/cements/dalmia-infra-pro.png', brand: 'Dalmia Cement' },
    { label: 'JSW Concreel HD PPC', src: '/cements/jsw-concreel-hd.png', brand: 'JSW Cement' },
    { label: 'JSW OPC 53 Grade', src: '/cements/jsw-opc.png', brand: 'JSW Cement' },
    { label: 'JSW Composite Slag', src: '/cements/jsw-compcem.png', brand: 'JSW Cement' },
    { label: 'Zuari Super PPC', src: '/cements/zuari-ppc.png', brand: 'Zuari Cement' },
    { label: 'Zuari OPC 53 Grade', src: '/cements/zuari-opc.jpg', brand: 'Zuari Cement' },
    { label: 'Maha Solid PPC', src: '/cements/maha-bag.png', brand: 'Maha Cement' },
  ];

  // Auto-switch image preset based on selected brand
  const handleBrandChange = (newBrand) => {
    setBrandName(newBrand);
    const matchedPreset = imagePresets.find(p => p.brand.toLowerCase() === newBrand.toLowerCase());
    if (matchedPreset) {
      setImagePreview(matchedPreset.src);
    }
  };

  if (!isOpen) return null;

  // Image Upload File Handler
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (activeTab === 'products') {
      if (!name.trim()) return;

      const matchedBrand = brands.find(b => b.name === brandName);

      onAddItem('products', {
        id: Date.now(),
        brandId: matchedBrand ? matchedBrand.id : 'custom',
        brandName,
        name,
        subtitle: `${brandName} - ${cementType}`,
        stock: stock.includes('bags') ? stock : `${stock} bags`,
        price: price.startsWith('₹') ? price : `₹${price}/bag`,
        numericPrice: parseInt(price.replace(/[^0-9]/g, '')) || 400,
        status: 'In Stock',
        image: imagePreview || '/cements/petra_cement_bag.jpg',
        specs: {
          packagingSize,
          cementType,
          packagingType,
          usage,
          color,
          features,
          compressiveStrength,
          standard
        }
      });

      setName('');
    } else if (activeTab === 'categories') {
      if (!catName.trim()) return;

      onAddItem('categories', {
        id: Date.now(),
        name: catName,
        count: '0 Products',
        standard: catStandard,
        status: 'Active'
      });
      setCatName('');
    } else if (activeTab === 'customers') {
      if (!custName.trim()) return;

      onAddItem('customers', {
        id: Date.now(),
        name: custName,
        location: custLocation,
        phone: phone || '+91 98765 43210',
        ordersCount: 0,
        spent: '₹1.5L',
        status: 'Active'
      });
      setCustName('');
    }

    onClose();
  };

  const tabLabels = {
    products: 'Products Inventory',
    categories: 'Brands & Categories',
    customers: 'Customers Directory'
  };

  return (
    <div className="fullpage-panel">
      {/* Top Bar */}
      <div className="fullpage-topbar">
        <button
          type="button"
          onClick={onClose}
          className="fullpage-back-btn"
        >
          <ArrowLeft size={18} />
          <span>Back to {tabLabels[activeTab] || 'Catalog Management'}</span>
        </button>
      </div>

      <div className="fullpage-card">
        <div className="fullpage-card-header">
          <div>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
              {activeTab === 'products' && 'Add New Cement Product & Specifications'}
              {activeTab === 'categories' && 'Add New Technical Cement Category'}
              {activeTab === 'customers' && 'Register New Customer Firm'}
            </h3>
            <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
              {activeTab === 'products' && 'Publish a cement grade formulation with complete technical attributes to the mobile catalog'}
              {activeTab === 'categories' && 'Register a cement category or BIS specification class'}
              {activeTab === 'customers' && 'Register an authorized contractor firm or distributor account'}
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="fullpage-card-body" style={{ padding: '24px', display: 'grid', gap: '22px' }}>
            {/* Products Form */}
            {activeTab === 'products' && (
              <>
                {/* Brand Selector Dropdown */}
                <div className="web-form-group">
                  <label className="web-form-label">MANUFACTURER BRAND (USER CATALOG) *</label>
                  <select 
                    className="web-form-select"
                    value={brandName}
                    onChange={(e) => handleBrandChange(e.target.value)}
                    style={{ fontWeight: 800 }}
                  >
                    {brands.map(b => (
                      <option key={b.id} value={b.name}>{b.name} ({b.company})</option>
                    ))}
                    <option value="Petra Cement">Petra Cement (In-House)</option>
                  </select>
                  <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block', marginTop: '4px' }}>
                    Select which partner brand catalogue this product appears under in the mobile app.
                  </span>
                </div>

                {/* Image Selection & Preview */}
                <div className="web-form-group">
                  <label className="web-form-label">PRODUCT BAG IMAGE</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '20px', background: '#f8fafc', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                    <div style={{ width: '80px', height: '90px', borderRadius: '10px', overflow: 'hidden', background: '#ffffff', border: '1px solid #cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '4px' }}>
                      {imagePreview ? (
                        <img src={imagePreview} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'contain' }} onError={(e) => { e.target.src = '/cements/petra_cement_bag.jpg'; }} />
                      ) : (
                        <ImageIcon size={32} style={{ color: '#94a3b8' }} />
                      )}
                    </div>
                    <div style={{ flex: 1 }}>
                      <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '6px' }}>
                        Choose bag preset or upload custom image:
                      </label>
                      <select 
                        className="web-form-select"
                        value={imagePreview}
                        onChange={(e) => setImagePreview(e.target.value)}
                        style={{ marginBottom: '10px' }}
                      >
                        {imagePresets.map((bg, idx) => (
                          <option key={idx} value={bg.src}>{bg.brand} - {bg.label}</option>
                        ))}
                      </select>

                      <input 
                        type="file" 
                        accept="image/*" 
                        id="product-img-upload-full" 
                        style={{ display: 'none' }}
                        onChange={handleImageChange}
                      />
                      <label 
                        htmlFor="product-img-upload-full" 
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '6px 14px', borderRadius: '8px', background: 'white', border: '1px solid #cbd5e1', fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer', color: '#0f172a' }}
                      >
                        <Upload size={14} /> Upload Custom Photo
                      </label>
                    </div>
                  </div>
                </div>

                <div className="form-grid-2col">
                  <div className="web-form-group">
                    <label className="web-form-label">PRODUCT TITLE *</label>
                    <input 
                      type="text" 
                      required 
                      className="web-form-input"
                      placeholder="e.g. UltraTech Super PPC / Ramco 53 Grade"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>

                  <div className="web-form-group">
                    <label className="web-form-label">CEMENT GRADE / TYPE *</label>
                    <select 
                      className="web-form-select"
                      value={cementType}
                      onChange={(e) => setCementType(e.target.value)}
                    >
                      <option value="PPC (Pozzolana Portland Cement)">PPC (Pozzolana Portland Cement)</option>
                      <option value="OPC 53 Grade">OPC 53 Grade (Ordinary Portland)</option>
                      <option value="PSC (Portland Slag Cement)">PSC (Portland Slag Cement)</option>
                      <option value="White Portland Cement">White Portland Cement</option>
                      <option value="Premium Structural Cement">Premium Structural Cement</option>
                      <option value="Water Repellent Cement">Water Repellent Cement</option>
                    </select>
                  </div>
                </div>

                <div className="form-grid-2col">
                  <div className="web-form-group">
                    <label className="web-form-label">PRICE PER BAG (₹) *</label>
                    <input 
                      type="text" 
                      className="web-form-input"
                      placeholder="₹410/bag"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                    />
                  </div>

                  <div className="web-form-group">
                    <label className="web-form-label">INITIAL WAREHOUSE STOCK *</label>
                    <input 
                      type="text" 
                      className="web-form-input"
                      placeholder="500 bags"
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                    />
                  </div>
                </div>

                {/* Cement Specification Fields */}
                <div style={{ marginTop: '10px', paddingTop: '16px', borderTop: '1px solid #f1f5f9' }}>
                  <h4 style={{ fontSize: '0.85rem', fontWeight: 800, color: '#dc2626', margin: '0 0 14px 0', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Technical Specifications
                  </h4>

                  <div className="form-grid-2col">
                    <div className="web-form-group">
                      <label className="web-form-label">PACKAGING SIZE</label>
                      <input 
                        type="text" 
                        className="web-form-input"
                        placeholder="50 kg"
                        value={packagingSize}
                        onChange={(e) => setPackagingSize(e.target.value)}
                      />
                    </div>

                    <div className="web-form-group">
                      <label className="web-form-label">PACKAGING TYPE</label>
                      <input 
                        type="text" 
                        className="web-form-input"
                        placeholder="HDPE Sack Bag"
                        value={packagingType}
                        onChange={(e) => setPackagingType(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="form-grid-2col">
                    <div className="web-form-group">
                      <label className="web-form-label">USAGE / APPLICATION</label>
                      <input 
                        type="text" 
                        className="web-form-input"
                        placeholder="Structural RCC, Slabs & Beams"
                        value={usage}
                        onChange={(e) => setUsage(e.target.value)}
                      />
                    </div>

                    <div className="web-form-group">
                      <label className="web-form-label">COLOR</label>
                      <input 
                        type="text" 
                        className="web-form-input"
                        placeholder="Light Grey"
                        value={color}
                        onChange={(e) => setColor(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="form-grid-2col">
                    <div className="web-form-group">
                      <label className="web-form-label">COMPRESSIVE STRENGTH</label>
                      <input 
                        type="text" 
                        className="web-form-input"
                        placeholder="33+ MPa at 28 days"
                        value={compressiveStrength}
                        onChange={(e) => setCompressiveStrength(e.target.value)}
                      />
                    </div>

                    <div className="web-form-group">
                      <label className="web-form-label">BIS STANDARD CODE</label>
                      <input 
                        type="text" 
                        className="web-form-input"
                        placeholder="IS 1489 (Part 1)"
                        value={standard}
                        onChange={(e) => setStandard(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="web-form-group">
                    <label className="web-form-label">KEY FEATURES</label>
                    <input 
                      type="text" 
                      className="web-form-input"
                      placeholder="Engineered particle distribution, low risk of cracking"
                      value={features}
                      onChange={(e) => setFeatures(e.target.value)}
                    />
                  </div>
                </div>
              </>
            )}

            {/* Category Form */}
            {activeTab === 'categories' && (
              <>
                <div className="web-form-group">
                  <label className="web-form-label">CATEGORY NAME *</label>
                  <input 
                    type="text" 
                    required 
                    className="web-form-input"
                    placeholder="e.g. Portland Slag Cement Range"
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                  />
                </div>
                <div className="web-form-group">
                  <label className="web-form-label">BIS STANDARD SPECIFICATION</label>
                  <input 
                    type="text" 
                    className="web-form-input"
                    placeholder="e.g. IS 455:2015"
                    value={catStandard}
                    onChange={(e) => setCatStandard(e.target.value)}
                  />
                </div>
              </>
            )}

            {/* Customer Form */}
            {activeTab === 'customers' && (
              <>
                <div className="web-form-group">
                  <label className="web-form-label">CUSTOMER / FIRM NAME *</label>
                  <input 
                    type="text" 
                    required 
                    className="web-form-input"
                    placeholder="e.g. Apex Builders & Constructions"
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                  />
                </div>
                <div className="web-form-group">
                  <label className="web-form-label">PHONE NUMBER *</label>
                  <input 
                    type="text" 
                    className="web-form-input"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <div className="web-form-group">
                  <label className="web-form-label">LOCATION HUB *</label>
                  <select 
                    className="web-form-select"
                    value={custLocation}
                    onChange={(e) => setCustLocation(e.target.value)}
                  >
                    <option value="Chennai">Chennai</option>
                    <option value="Coimbatore">Coimbatore</option>
                    <option value="Madurai">Madurai</option>
                    <option value="Trichy">Trichy</option>
                    <option value="Salem">Salem</option>
                  </select>
                </div>
              </>
            )}
          </div>

          <div style={{ padding: '18px 24px', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '11px 22px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#475569',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              style={{
                padding: '11px 26px',
                borderRadius: '8px',
                background: 'var(--petra-gradient, linear-gradient(135deg, #dc2626 0%, #ea580c 100%))',
                color: '#ffffff',
                fontWeight: 700,
                border: 'none',
                cursor: 'pointer',
                boxShadow: '0 2px 6px rgba(220, 38, 38, 0.3)'
              }}
            >
              Submit & Save to Catalog
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
