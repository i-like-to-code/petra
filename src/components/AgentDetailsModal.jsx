import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Pencil,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Save,
  Eye,
  EyeOff,
  Building2,
  Landmark,
  FileText,
  CreditCard,
  Copy,
  Check,
} from 'lucide-react';
import adminApi from '../services/api';

const STATUSES = ['Active On Site', 'In Transit', 'Client Meeting', 'Offline'];
const GST_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const PINCODE_REGEX = /^\d{6}$/;
const ACCOUNT_REGEX = /^\d{9,18}$/;

const formatINR = (n) => '₹' + (Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const formatDate = (iso) => {
  const d = iso ? new Date(iso) : null;
  return d && !isNaN(d.getTime()) ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
};

const toFormState = (data) => ({
  fullName: data.fullName || '',
  email: data.email || '',
  phone: data.phone || '',
  city: data.city || '',
  status: data.status || 'Active On Site',
  password: '',
  shopAddress: {
    shopName: data.shopAddress?.shopName || '',
    addressLine1: data.shopAddress?.addressLine1 || '',
    addressLine2: data.shopAddress?.addressLine2 || '',
    city: data.shopAddress?.city || '',
    pincode: data.shopAddress?.pincode || '',
  },
  gstDetails: {
    gstNumber: data.gstDetails?.gstNumber || '',
    legalName: data.gstDetails?.legalName || '',
  },
  panNumber: data.panNumber || '',
  bankDetails: {
    accountNumber: data.bankDetails?.accountNumber || '',
    companyName: data.bankDetails?.companyName || '',
    bankName: data.bankDetails?.bankName || '',
    branchName: data.bankDetails?.branchName || '',
    ifscCode: data.bankDetails?.ifscCode || '',
  },
});

const inputStyle = {
  width: '100%',
  padding: '12px 14px',
  borderRadius: '8px',
  background: '#ffffff',
  border: '1px solid #cbd5e1',
  color: '#0f172a',
  fontSize: '0.92rem',
  boxSizing: 'border-box',
};
const labelStyle = { display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '8px' };

export default function AgentDetailsModal({ agentId, initialMode = 'view', cityOptions = [], cityHolder = {}, onClose, onSaved }) {
  const [mode, setMode] = useState(initialMode);
  const [agent, setAgent] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');

  useEffect(() => {
    adminApi.getAgentDetails(agentId).then((res) => {
      if (res?.success && res.data) {
        setAgent(res.data);
        setForm(toFormState(res.data));
      } else {
        setError(res?.message || 'Could not load this agent.');
      }
    });
  }, [agentId]);

  const handleCopy = (key, text) => {
    if (!text || !navigator?.clipboard?.writeText) return;
    navigator.clipboard.writeText(String(text)).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? '' : prev)), 1800);
    }).catch(() => {});
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');

    const shopName = form.shopAddress.shopName.trim();
    const addressLine1 = form.shopAddress.addressLine1.trim();
    const addressLine2 = form.shopAddress.addressLine2.trim();
    const shopCity = form.shopAddress.city.trim();
    const pincode = form.shopAddress.pincode.replace(/\s+/g, '').trim();
    const hasAnyShop = Boolean(shopName || addressLine1 || addressLine2 || shopCity || pincode);

    if (hasAnyShop) {
      if (addressLine1.length < 5) {
        setError('Shop address line 1 must be at least 5 characters.');
        return;
      }
      if (!shopCity) {
        setError('Please enter the shop city.');
        return;
      }
      if (!PINCODE_REGEX.test(pincode)) {
        setError('Please enter a valid 6-digit shop pincode.');
        return;
      }
    }

    const gstNumber = form.gstDetails.gstNumber.replace(/\s+/g, '').toUpperCase().trim();
    const legalName = form.gstDetails.legalName.trim();
    const hasAnyGst = Boolean(gstNumber || legalName);
    if (hasAnyGst && !GST_REGEX.test(gstNumber)) {
      setError('Enter a valid 15-character GSTIN (e.g. 33ABCDE1234F1Z5).');
      return;
    }

    const panNumber = form.panNumber.replace(/\s+/g, '').toUpperCase().trim();
    if (panNumber && !PAN_REGEX.test(panNumber)) {
      setError('Enter a valid 10-character PAN number (e.g. ABCDE1234F).');
      return;
    }

    const accountNumber = form.bankDetails.accountNumber.replace(/\s+/g, '').trim();
    const companyName = form.bankDetails.companyName.trim();
    const bankName = form.bankDetails.bankName.trim();
    const branchName = form.bankDetails.branchName.trim();
    const ifscCode = form.bankDetails.ifscCode.replace(/\s+/g, '').toUpperCase().trim();
    const hasAnyBank = Boolean(accountNumber || companyName || bankName || branchName || ifscCode);

    if (hasAnyBank) {
      if (!ACCOUNT_REGEX.test(accountNumber)) {
        setError('Bank account number must be 9 to 18 digits.');
        return;
      }
      if (companyName.length < 2) {
        setError('Enter the company or account holder name.');
        return;
      }
      if (bankName.length < 2) {
        setError('Enter the bank name.');
        return;
      }
      if (branchName.length < 2) {
        setError('Enter the branch name.');
        return;
      }
      if (!IFSC_REGEX.test(ifscCode)) {
        setError('Enter a valid 11-character IFSC code (e.g. SBIN0001234).');
        return;
      }
    }

    const payload = {
      fullName: form.fullName,
      email: form.email,
      phone: form.phone,
      city: form.city,
      status: form.status,
      ...(form.password.trim() ? { password: form.password.trim() } : {}),
      shopAddress: hasAnyShop
        ? { shopName, addressLine1, addressLine2, city: shopCity, pincode }
        : null,
      gstDetails: hasAnyGst ? { gstNumber, legalName } : null,
      gstNumber: hasAnyGst ? gstNumber : '',
      panNumber,
      bankDetails: hasAnyBank
        ? { accountNumber, companyName, bankName, branchName, ifscCode }
        : null,
    };

    setIsSaving(true);
    const res = await adminApi.updateAgent(agentId, payload);
    setIsSaving(false);
    if (!res?.success) {
      setError(res?.message || 'Could not save changes.');
      return;
    }
    onSaved?.();
    const fresh = await adminApi.getAgentDetails(agentId);
    if (fresh?.success && fresh.data) {
      setAgent(fresh.data);
      setForm(toFormState(fresh.data));
    } else {
      setForm((f) => ({ ...f, password: '' }));
    }
    setMode('view');
  };

  const stats = agent?.stats;

  return (
    <div className="fullpage-panel">
      {/* Top Navigation Bar */}
      <div className="fullpage-topbar">
        <button type="button" onClick={onClose} className="fullpage-back-btn">
          <ArrowLeft size={18} />
          <span>Back to Field Agents Roster</span>
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {mode === 'view' && agent && (
            <button
              type="button"
              onClick={() => setMode('edit')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '9px 18px',
                borderRadius: '8px',
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                color: '#0f172a',
                fontWeight: 700,
                fontSize: '0.88rem',
                cursor: 'pointer',
                boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
              }}
            >
              <Pencil size={15} />
              <span>Edit Agent Details</span>
            </button>
          )}
          {mode === 'edit' && (
            <button
              type="button"
              onClick={() => {
                if (agent) setForm(toFormState(agent));
                setError('');
                setMode('view');
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '9px 18px',
                borderRadius: '8px',
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                color: '#475569',
                fontWeight: 700,
                fontSize: '0.88rem',
                cursor: 'pointer'
              }}
            >
              <span>Cancel Editing</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', padding: '14px 18px', borderRadius: '10px', fontSize: '0.9rem', fontWeight: 600, marginBottom: '20px' }}>
          {error}
        </div>
      )}

      {!agent || !form ? (
        !error && (
          <div className="fullpage-card" style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>
            Loading field agent profile...
          </div>
        )
      ) : (
        <>
          {/* Agent Profile Summary Header */}
          <div className="fullpage-card" style={{ marginBottom: '24px' }}>
            <div className="fullpage-card-body" style={{ padding: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '18px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <div style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '16px',
                    background: 'linear-gradient(135deg, #dc2626 0%, #ea580c 100%)',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1.4rem',
                    fontWeight: 800,
                    boxShadow: '0 4px 12px rgba(220, 38, 38, 0.25)'
                  }}>
                    {(agent.fullName || '?').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#0f172a' }}>
                        {agent.fullName}
                      </h2>
                      <span style={{
                        padding: '3px 10px',
                        borderRadius: '20px',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        background: agent.status === 'Active On Site' ? '#dcfce7' : '#fef3c7',
                        color: agent.status === 'Active On Site' ? '#166534' : '#b45309'
                      }}>
                        {agent.status}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.88rem', color: '#64748b', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                      <span>{agent.agentRole || 'Field Sales Agent'}</span>
                      <span>•</span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <MapPin size={14} color="#ea580c" />
                        <strong>{agent.city || 'Unassigned Territory'}</strong>
                      </span>
                      <span>•</span>
                      <span>ID: {agent.id || agent._id || 'AGT'}</span>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 16px', textAlign: 'center' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>TOTAL ORDERS</div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a' }}>{stats?.orders || 0}</div>
                  </div>
                  <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '10px', padding: '10px 16px', textAlign: 'center' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#166534' }}>COMMISSION PAID</div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#166534' }}>{formatINR(stats?.paid || 0)}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {mode === 'view' ? (
            <>
              {/* Grid 1: Details & Stats */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px', marginBottom: '24px' }}>
                {/* Contact & Territory Info */}
                <div className="fullpage-card">
                  <div className="fullpage-card-header">
                    <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: '#0f172a' }}>
                      Contact & Assigned Territory
                    </h3>
                  </div>
                  <div className="fullpage-card-body" style={{ padding: '20px', display: 'grid', gap: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563eb' }}>
                        <Mail size={16} />
                      </div>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700 }}>LOGIN EMAIL</div>
                        <a href={`mailto:${agent.email}`} style={{ fontSize: '0.92rem', color: '#0f172a', fontWeight: 700, textDecoration: 'none' }}>
                          {agent.email}
                        </a>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#16a34a' }}>
                        <Phone size={16} />
                      </div>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700 }}>PHONE NUMBER</div>
                        <a href={`tel:${agent.phone}`} style={{ fontSize: '0.92rem', color: '#0f172a', fontWeight: 700, textDecoration: 'none' }}>
                          {agent.phone}
                        </a>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#fff7ed', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ea580c' }}>
                        <MapPin size={16} />
                      </div>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700 }}>ASSIGNED CITY / HUB</div>
                        <div style={{ fontSize: '0.92rem', color: '#0f172a', fontWeight: 700 }}>
                          {agent.city || 'Unassigned (No active city)'}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#f5f3ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7c3aed' }}>
                        <Calendar size={16} />
                      </div>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700 }}>ENROLLMENT DATE</div>
                        <div style={{ fontSize: '0.92rem', color: '#0f172a', fontWeight: 700 }}>
                          {formatDate(agent.createdAt)}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Lifetime Commission Metrics */}
                <div className="fullpage-card">
                  <div className="fullpage-card-header">
                    <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: '#0f172a' }}>
                      Field Commission & Volume Summary
                    </h3>
                  </div>
                  <div className="fullpage-card-body" style={{ padding: '20px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '14px' }}>
                      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px' }}>
                        <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700 }}>TOTAL COMMISSION</div>
                        <div style={{ fontSize: '1.25rem', color: '#0f172a', fontWeight: 800, marginTop: '4px' }}>
                          {formatINR(stats?.totalEarned)}
                        </div>
                      </div>

                      <div style={{ background: '#fef3c7', border: '1px solid #fde68a', borderRadius: '10px', padding: '14px' }}>
                        <div style={{ fontSize: '0.75rem', color: '#b45309', fontWeight: 700 }}>PENDING PAYOUT</div>
                        <div style={{ fontSize: '1.25rem', color: '#92400e', fontWeight: 800, marginTop: '4px' }}>
                          {formatINR(stats?.pending)}
                        </div>
                      </div>

                      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px' }}>
                        <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700 }}>BAGS DELIVERED</div>
                        <div style={{ fontSize: '1.25rem', color: '#0f172a', fontWeight: 800, marginTop: '4px' }}>
                          {(stats?.bags || 0).toLocaleString('en-IN')} Bags
                        </div>
                      </div>

                      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px' }}>
                        <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700 }}>TOTAL SALES VALUE</div>
                        <div style={{ fontSize: '1.25rem', color: '#0f172a', fontWeight: 800, marginTop: '4px' }}>
                          {formatINR(stats?.orderValue)}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Grid 2: Business Address, Tax (GST/PAN) & Bank Payout Details */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px', marginBottom: '24px' }}>
                {/* Shop Address & Tax Details */}
                <div className="fullpage-card">
                  <div className="fullpage-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Building2 size={16} color="#ea580c" />
                      <span>Shop Address &amp; Tax Registration (KYC)</span>
                    </h3>
                    <span style={{
                      padding: '3px 10px',
                      borderRadius: '999px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      background: (agent.shopAddress || agent.gstDetails || agent.panNumber) ? '#dcfce7' : '#f1f5f9',
                      color: (agent.shopAddress || agent.gstDetails || agent.panNumber) ? '#166534' : '#64748b',
                    }}>
                      {(agent.shopAddress || agent.gstDetails || agent.panNumber) ? 'Submitted' : 'Pending'}
                    </span>
                  </div>
                  <div className="fullpage-card-body" style={{ padding: '20px', display: 'grid', gap: '16px' }}>
                    {/* Shop Address */}
                    <div>
                      <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 800, textTransform: 'uppercase', marginBottom: '6px' }}>
                        Shop / Office Address
                      </div>
                      {agent.shopAddress ? (
                        <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px 14px', lineHeight: 1.5 }}>
                          {agent.shopAddress.shopName && (
                            <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.92rem' }}>{agent.shopAddress.shopName}</div>
                          )}
                          <div style={{ fontSize: '0.88rem', color: '#334155', fontWeight: 600 }}>{agent.shopAddress.addressLine1}</div>
                          {agent.shopAddress.addressLine2 && (
                            <div style={{ fontSize: '0.84rem', color: '#475569' }}>{agent.shopAddress.addressLine2}</div>
                          )}
                          <div style={{ fontSize: '0.84rem', color: '#0f172a', fontWeight: 700, marginTop: '2px' }}>
                            {[agent.shopAddress.city, agent.shopAddress.pincode].filter(Boolean).join(' - ')}
                          </div>
                        </div>
                      ) : (
                        <div style={{ fontSize: '0.86rem', color: '#94a3b8', fontStyle: 'italic' }}>
                          No shop address added yet.
                        </div>
                      )}
                    </div>

                    {/* GST & PAN Grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px 14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                          <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <FileText size={13} color="#2563eb" /> GST DETAILS
                          </span>
                          {agent.gstDetails?.gstNumber && (
                            <button
                              type="button"
                              onClick={() => handleCopy('gst', agent.gstDetails.gstNumber)}
                              title="Copy GSTIN"
                              style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: 0, display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '0.72rem', fontWeight: 700 }}
                            >
                              {copiedKey === 'gst' ? <Check size={12} color="#16a34a" /> : <Copy size={12} />}
                              <span>{copiedKey === 'gst' ? 'Copied' : 'Copy'}</span>
                            </button>
                          )}
                        </div>
                        {agent.gstDetails?.gstNumber ? (
                          <>
                            <div style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: '0.92rem', color: '#0f172a', letterSpacing: '0.4px' }}>
                              {agent.gstDetails.gstNumber}
                            </div>
                            {agent.gstDetails.legalName && (
                              <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '3px', fontWeight: 600 }}>
                                {agent.gstDetails.legalName}
                              </div>
                            )}
                          </>
                        ) : (
                          <div style={{ fontSize: '0.84rem', color: '#94a3b8', fontStyle: 'italic' }}>Not provided</div>
                        )}
                      </div>

                      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px 14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                          <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <CreditCard size={13} color="#7c3aed" /> PAN CARD NO
                          </span>
                          {agent.panNumber && (
                            <button
                              type="button"
                              onClick={() => handleCopy('pan', agent.panNumber)}
                              title="Copy PAN"
                              style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: 0, display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '0.72rem', fontWeight: 700 }}
                            >
                              {copiedKey === 'pan' ? <Check size={12} color="#16a34a" /> : <Copy size={12} />}
                              <span>{copiedKey === 'pan' ? 'Copied' : 'Copy'}</span>
                            </button>
                          )}
                        </div>
                        {agent.panNumber ? (
                          <div style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: '0.92rem', color: '#0f172a', letterSpacing: '0.5px' }}>
                            {agent.panNumber}
                          </div>
                        ) : (
                          <div style={{ fontSize: '0.84rem', color: '#94a3b8', fontStyle: 'italic' }}>Not provided</div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bank Payout Details */}
                <div className="fullpage-card">
                  <div className="fullpage-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Landmark size={16} color="#16a34a" />
                      <span>Bank Payout Account Details</span>
                    </h3>
                    <span style={{
                      padding: '3px 10px',
                      borderRadius: '999px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      background: agent.bankDetails ? '#dcfce7' : '#fef3c7',
                      color: agent.bankDetails ? '#166534' : '#b45309',
                    }}>
                      {agent.bankDetails ? 'Ready for Payout' : 'Bank Not Added'}
                    </span>
                  </div>
                  <div className="fullpage-card-body" style={{ padding: '20px' }}>
                    {agent.bankDetails ? (
                      <div style={{ display: 'grid', gap: '12px' }}>
                        <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '10px', padding: '12px 14px' }}>
                          <div style={{ fontSize: '0.72rem', color: '#166534', fontWeight: 800 }}>COMPANY / ACCOUNT HOLDER NAME</div>
                          <div style={{ fontSize: '0.95rem', color: '#0f172a', fontWeight: 800, marginTop: '2px' }}>
                            {agent.bankDetails.companyName}
                          </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
                          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 12px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 800 }}>A/C NUMBER</span>
                              <button
                                type="button"
                                onClick={() => handleCopy('ac', agent.bankDetails.accountNumber)}
                                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: 0, display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '0.7rem', fontWeight: 700 }}
                              >
                                {copiedKey === 'ac' ? <Check size={12} color="#16a34a" /> : <Copy size={12} />}
                                <span>{copiedKey === 'ac' ? 'Copied' : 'Copy'}</span>
                              </button>
                            </div>
                            <div style={{ fontFamily: 'monospace', fontSize: '0.92rem', color: '#0f172a', fontWeight: 800, marginTop: '3px', wordBreak: 'break-all' }}>
                              {agent.bankDetails.accountNumber}
                            </div>
                          </div>

                          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 12px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 800 }}>IFSC CODE</span>
                              <button
                                type="button"
                                onClick={() => handleCopy('ifsc', agent.bankDetails.ifscCode)}
                                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: 0, display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '0.7rem', fontWeight: 700 }}
                              >
                                {copiedKey === 'ifsc' ? <Check size={12} color="#16a34a" /> : <Copy size={12} />}
                                <span>{copiedKey === 'ifsc' ? 'Copied' : 'Copy'}</span>
                              </button>
                            </div>
                            <div style={{ fontFamily: 'monospace', fontSize: '0.92rem', color: '#0f172a', fontWeight: 800, marginTop: '3px' }}>
                              {agent.bankDetails.ifscCode}
                            </div>
                          </div>

                          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 12px' }}>
                            <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 800 }}>BANK NAME</div>
                            <div style={{ fontSize: '0.88rem', color: '#0f172a', fontWeight: 700, marginTop: '3px' }}>
                              {agent.bankDetails.bankName}
                            </div>
                          </div>

                          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 12px' }}>
                            <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 800 }}>BRANCH NAME</div>
                            <div style={{ fontSize: '0.88rem', color: '#0f172a', fontWeight: 700, marginTop: '3px' }}>
                              {agent.bankDetails.branchName}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div style={{ padding: '18px 14px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '10px', color: '#92400e', fontSize: '0.86rem', lineHeight: 1.5 }}>
                        No bank account details added yet. The agent can add their bank account from the mobile app Profile tab, or you can update it via <strong>Edit Agent Details</strong>.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Commission Ledger Card */}
              <div className="fullpage-card">
                <div className="fullpage-card-header">
                  <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: '#0f172a' }}>
                    Recent Commissions & Order Payouts
                  </h3>
                </div>
                <div className="fullpage-card-body" style={{ padding: '0' }}>
                  {(!agent.recentCommissions || agent.recentCommissions.length === 0) ? (
                    <div style={{ padding: '32px', textAlign: 'center', color: '#64748b', fontSize: '0.9rem' }}>
                      No commissions recorded yet for this agent.
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table className="web-table">
                        <thead>
                          <tr>
                            <th>Order ID</th>
                            <th>Customer Name</th>
                            <th>Consignment Value</th>
                            <th>Commission Earned</th>
                            <th>Payout Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {agent.recentCommissions.map((c) => (
                            <tr key={c.id || c._id}>
                              <td style={{ fontWeight: 800, color: 'var(--petra-red, #dc2626)' }}>{c.orderId || '—'}</td>
                              <td style={{ fontWeight: 700 }}>{c.customerName || 'Direct Client'}</td>
                              <td style={{ fontWeight: 700 }}>{formatINR(c.orderAmount)}</td>
                              <td style={{ fontWeight: 800, color: '#047857' }}>{formatINR(c.commissionEarned)}</td>
                              <td>
                                <span style={{
                                  padding: '4px 10px',
                                  borderRadius: '20px',
                                  fontSize: '0.75rem',
                                  fontWeight: 800,
                                  background: c.status === 'Paid' ? '#dcfce7' : '#fef3c7',
                                  color: c.status === 'Paid' ? '#166534' : '#b45309'
                                }}>
                                  {c.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : (
            /* Mode === 'edit' Full-Page Form */
            <form onSubmit={handleSave}>
              <div className="fullpage-card" style={{ marginBottom: '24px' }}>
                <div className="fullpage-card-header">
                  <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: '#0f172a' }}>
                    Edit Field Agent Profile & Credentials
                  </h3>
                </div>
                <div className="fullpage-card-body" style={{ padding: '24px', display: 'grid', gap: '20px' }}>
                  <div>
                    <label style={labelStyle} htmlFor="agent-edit-name">Full Agent Name *</label>
                    <input
                      id="agent-edit-name"
                      required
                      style={inputStyle}
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      placeholder="e.g. Ramesh Kumar"
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '18px' }}>
                    <div>
                      <label style={labelStyle} htmlFor="agent-edit-email">Email Address (Login ID) *</label>
                      <input
                        id="agent-edit-email"
                        type="email"
                        required
                        style={inputStyle}
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        placeholder="agent@petracement.com"
                      />
                    </div>
                    <div>
                      <label style={labelStyle} htmlFor="agent-edit-phone">Contact Phone Number *</label>
                      <input
                        id="agent-edit-phone"
                        required
                        style={inputStyle}
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        placeholder="+91 98765 43210"
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '18px' }}>
                    <div>
                      <label style={labelStyle} htmlFor="agent-edit-city">Assigned City / Territory *</label>
                      <select
                        id="agent-edit-city"
                        style={inputStyle}
                        value={form.city}
                        onChange={(e) => setForm({ ...form, city: e.target.value })}
                      >
                        <option value="">Unassigned Territory</option>
                        {cityOptions.map((c) => {
                          const holder = cityHolder[c.toLowerCase()];
                          const takenByOther = holder && String(holder.id) !== String(agentId);
                          return (
                            <option key={c} value={c} disabled={takenByOther}>
                              {takenByOther ? `${c} (assigned to ${holder.fullName})` : c}
                            </option>
                          );
                        })}
                      </select>
                      <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block', marginTop: '4px' }}>
                        Each city is assigned to only one agent. Manage cities in Cities & Commission.
                      </span>
                    </div>

                    <div>
                      <label style={labelStyle} htmlFor="agent-edit-status">Field Operations Status *</label>
                      <select
                        id="agent-edit-status"
                        style={inputStyle}
                        value={form.status}
                        onChange={(e) => setForm({ ...form, status: e.target.value })}
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label style={labelStyle} htmlFor="agent-edit-password">Change Password (Optional)</label>
                    <div style={{ position: 'relative' }}>
                      <input
                        id="agent-edit-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="Leave blank to keep existing password"
                        style={{ ...inputStyle, paddingRight: '45px' }}
                        value={form.password}
                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        style={{
                          position: 'absolute',
                          right: '12px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          color: '#64748b',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '4px'
                        }}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block', marginTop: '4px' }}>
                      At least 6 characters. Make sure to communicate the updated credentials to the agent.
                    </span>
                  </div>
                </div>
              </div>

              {/* Card 2: Shop Address & Tax Registration (Optional) */}
              <div className="fullpage-card" style={{ marginBottom: '24px' }}>
                <div className="fullpage-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: '#0f172a' }}>
                    Shop Address, GST &amp; PAN Details (Optional)
                  </h3>
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({
                      ...f,
                      shopAddress: { shopName: '', addressLine1: '', addressLine2: '', city: '', pincode: '' },
                      gstDetails: { gstNumber: '', legalName: '' },
                      panNumber: '',
                    }))}
                    style={{ background: 'none', border: 'none', color: '#dc2626', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Clear Shop &amp; KYC
                  </button>
                </div>
                <div className="fullpage-card-body" style={{ padding: '24px', display: 'grid', gap: '18px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '18px' }}>
                    <div>
                      <label style={labelStyle} htmlFor="agent-edit-shop-name">Shop / Firm Name (Optional)</label>
                      <input
                        id="agent-edit-shop-name"
                        style={inputStyle}
                        value={form.shopAddress.shopName}
                        onChange={(e) => setForm({ ...form, shopAddress: { ...form.shopAddress, shopName: e.target.value } })}
                        placeholder="e.g. Sri Murugan Traders"
                      />
                    </div>
                    <div>
                      <label style={labelStyle} htmlFor="agent-edit-shop-line1">Building / Street / Area Address</label>
                      <input
                        id="agent-edit-shop-line1"
                        style={inputStyle}
                        value={form.shopAddress.addressLine1}
                        onChange={(e) => setForm({ ...form, shopAddress: { ...form.shopAddress, addressLine1: e.target.value } })}
                        placeholder="e.g. 42 Anna Salai, Main Road"
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '18px' }}>
                    <div>
                      <label style={labelStyle} htmlFor="agent-edit-shop-line2">Landmark / Locality (Optional)</label>
                      <input
                        id="agent-edit-shop-line2"
                        style={inputStyle}
                        value={form.shopAddress.addressLine2}
                        onChange={(e) => setForm({ ...form, shopAddress: { ...form.shopAddress, addressLine2: e.target.value } })}
                        placeholder="Near Bus Stand"
                      />
                    </div>
                    <div>
                      <label style={labelStyle} htmlFor="agent-edit-shop-city">Shop City</label>
                      <input
                        id="agent-edit-shop-city"
                        style={inputStyle}
                        value={form.shopAddress.city}
                        onChange={(e) => setForm({ ...form, shopAddress: { ...form.shopAddress, city: e.target.value } })}
                        placeholder="e.g. Chennai"
                      />
                    </div>
                    <div>
                      <label style={labelStyle} htmlFor="agent-edit-shop-pincode">Pincode (6 digits)</label>
                      <input
                        id="agent-edit-shop-pincode"
                        maxLength={6}
                        style={inputStyle}
                        value={form.shopAddress.pincode}
                        onChange={(e) => setForm({ ...form, shopAddress: { ...form.shopAddress, pincode: e.target.value.replace(/[^0-9]/g, '') } })}
                        placeholder="e.g. 600001"
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '18px', paddingTop: '8px', borderTop: '1px solid #f1f5f9' }}>
                    <div>
                      <label style={labelStyle} htmlFor="agent-edit-gst">GST Number (15-char GSTIN)</label>
                      <input
                        id="agent-edit-gst"
                        maxLength={15}
                        style={{ ...inputStyle, textTransform: 'uppercase', fontFamily: 'monospace' }}
                        value={form.gstDetails.gstNumber}
                        onChange={(e) => setForm({
                          ...form,
                          gstDetails: { ...form.gstDetails, gstNumber: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') },
                        })}
                        placeholder="e.g. 33ABCDE1234F1Z5"
                      />
                    </div>
                    <div>
                      <label style={labelStyle} htmlFor="agent-edit-gst-legal">GST Registered Business Name</label>
                      <input
                        id="agent-edit-gst-legal"
                        style={inputStyle}
                        value={form.gstDetails.legalName}
                        onChange={(e) => setForm({ ...form, gstDetails: { ...form.gstDetails, legalName: e.target.value } })}
                        placeholder="Legal firm name (optional)"
                      />
                    </div>
                    <div>
                      <label style={labelStyle} htmlFor="agent-edit-pan">PAN Card No (10-char)</label>
                      <input
                        id="agent-edit-pan"
                        maxLength={10}
                        style={{ ...inputStyle, textTransform: 'uppercase', fontFamily: 'monospace' }}
                        value={form.panNumber}
                        onChange={(e) => setForm({ ...form, panNumber: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })}
                        placeholder="e.g. ABCDE1234F"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 3: Bank Payout Details (Optional) */}
              <div className="fullpage-card" style={{ marginBottom: '24px' }}>
                <div className="fullpage-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: '#0f172a' }}>
                    Bank Payout Details (Optional)
                  </h3>
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({
                      ...f,
                      bankDetails: { accountNumber: '', companyName: '', bankName: '', branchName: '', ifscCode: '' },
                    }))}
                    style={{ background: 'none', border: 'none', color: '#dc2626', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Clear Bank Details
                  </button>
                </div>
                <div className="fullpage-card-body" style={{ padding: '24px', display: 'grid', gap: '18px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '18px' }}>
                    <div>
                      <label style={labelStyle} htmlFor="agent-edit-ac-no">Bank Account Number (A/c No)</label>
                      <input
                        id="agent-edit-ac-no"
                        maxLength={18}
                        style={{ ...inputStyle, fontFamily: 'monospace' }}
                        value={form.bankDetails.accountNumber}
                        onChange={(e) => setForm({
                          ...form,
                          bankDetails: { ...form.bankDetails, accountNumber: e.target.value.replace(/[^0-9]/g, '') },
                        })}
                        placeholder="9 to 18 digits"
                      />
                    </div>
                    <div>
                      <label style={labelStyle} htmlFor="agent-edit-company">Company / Account Holder Name</label>
                      <input
                        id="agent-edit-company"
                        style={inputStyle}
                        value={form.bankDetails.companyName}
                        onChange={(e) => setForm({ ...form, bankDetails: { ...form.bankDetails, companyName: e.target.value } })}
                        placeholder="Name as per bank record"
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '18px' }}>
                    <div>
                      <label style={labelStyle} htmlFor="agent-edit-bank-name">Bank Name</label>
                      <input
                        id="agent-edit-bank-name"
                        style={inputStyle}
                        value={form.bankDetails.bankName}
                        onChange={(e) => setForm({ ...form, bankDetails: { ...form.bankDetails, bankName: e.target.value } })}
                        placeholder="e.g. State Bank of India"
                      />
                    </div>
                    <div>
                      <label style={labelStyle} htmlFor="agent-edit-branch-name">Branch Name</label>
                      <input
                        id="agent-edit-branch-name"
                        style={inputStyle}
                        value={form.bankDetails.branchName}
                        onChange={(e) => setForm({ ...form, bankDetails: { ...form.bankDetails, branchName: e.target.value } })}
                        placeholder="e.g. Anna Nagar East"
                      />
                    </div>
                    <div>
                      <label style={labelStyle} htmlFor="agent-edit-ifsc">IFSC Code (11-char)</label>
                      <input
                        id="agent-edit-ifsc"
                        maxLength={11}
                        style={{ ...inputStyle, textTransform: 'uppercase', fontFamily: 'monospace' }}
                        value={form.bankDetails.ifscCode}
                        onChange={(e) => setForm({
                          ...form,
                          bankDetails: { ...form.bankDetails, ifscCode: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') },
                        })}
                        placeholder="e.g. SBIN0001234"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginBottom: '32px' }}>
                <button
                  type="button"
                  onClick={() => setMode('view')}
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
                  disabled={isSaving}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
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
                  <Save size={16} />
                  <span>{isSaving ? 'Saving Changes...' : 'Save Agent Details'}</span>
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
}
