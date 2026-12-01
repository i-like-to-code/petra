import React, { useState, useEffect } from 'react';
import { 
  User, 
  Mail, 
  Phone, 
  Lock, 
  KeyRound, 
  ShieldCheck, 
  Eye, 
  EyeOff, 
  CheckCircle2, 
  AlertCircle, 
  Save, 
  RefreshCw,
  Building,
  Check
} from 'lucide-react';
import adminApi, { setAdminSession, getAdminToken } from '../services/api';

export default function ProfilePanel({ adminUser, setAdminUser }) {
  // Profile form state
  const [fullName, setFullName] = useState(adminUser?.fullName || 'Super Administrator');
  const [email, setEmail] = useState(adminUser?.email || 'admin@petracement.com');
  const [phone, setPhone] = useState(adminUser?.phone || '9876543210');
  // Phone number currently saved on the server; changing it requires an emailed OTP
  const [savedPhone, setSavedPhone] = useState(adminUser?.phone || '');
  const [phoneOtp, setPhoneOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const phoneChanged = phone.trim() !== '' && phone.trim() !== savedPhone;

  // Password form state
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showOldPass, setShowOldPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);

  // Status & loading
  const [profileSaving, setProfileSaving] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Sync state if adminUser prop updates
  useEffect(() => {
    if (adminUser) {
      if (adminUser.fullName) setFullName(adminUser.fullName);
      if (adminUser.email) setEmail(adminUser.email);
      if (adminUser.phone) { setPhone(adminUser.phone); setSavedPhone(adminUser.phone); }
    }
  }, [adminUser]);

  // Load fresh profile from backend on mount
  useEffect(() => {
    const fetchFreshProfile = async () => {
      try {
        const res = await adminApi.getProfile();
        if (res && res.success && res.data?.user) {
          const u = res.data.user;
          if (u.fullName) setFullName(u.fullName);
          if (u.email) setEmail(u.email);
          if (u.phone) { setPhone(u.phone); setSavedPhone(u.phone); }
          if (setAdminUser) {
            setAdminUser(prev => ({ ...(prev || {}), ...u }));
          }
        }
      } catch (err) {
        console.warn('Could not fetch remote profile:', err);
      }
    };
    fetchFreshProfile();
  }, [setAdminUser]);

  // Email an OTP to the account email to confirm the new mobile number
  const handleSendPhoneOtp = async () => {
    setOtpSending(true);
    try {
      const res = await adminApi.requestPhoneOtp(phone.trim());
      if (res && res.success) {
        setOtpSent(true);
        showToast(res.message || 'OTP sent to your email', 'success');
      } else {
        showToast(res?.message || 'Could not send OTP', 'error');
      }
    } catch (err) {
      showToast(err.message || 'Could not send OTP', 'error');
    } finally {
      setOtpSending(false);
    }
  };

  // Handle Profile Update
  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    if (!fullName.trim()) {
      showToast('Full name is required', 'error');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      showToast('Please enter a valid email address', 'error');
      return;
    }

    if (phoneChanged && (!otpSent || phoneOtp.trim().length !== 6)) {
      showToast('Send the OTP to your email and enter it to change your mobile number', 'error');
      return;
    }

    setProfileSaving(true);
    try {
      const res = await adminApi.updateProfile({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        ...(phoneChanged ? { phoneOtp: phoneOtp.trim() } : {})
      });

      if (res && res.success) {
        const updatedUser = {
          ...(adminUser || {}),
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim()
        };
        if (setAdminUser) {
          setAdminUser(updatedUser);
        }
        const token = getAdminToken();
        if (token) {
          setAdminSession(token, updatedUser);
        }
        setSavedPhone(phone.trim());
        setPhoneOtp('');
        setOtpSent(false);
        showToast('Admin profile details updated successfully!', 'success');
      } else {
        showToast(res?.message || 'Failed to update profile', 'error');
      }
    } catch (err) {
      showToast(err.message || 'Server error updating profile', 'error');
    } finally {
      setProfileSaving(false);
    }
  };

  // Handle Password Change
  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!oldPassword) {
      showToast('Please enter your current password', 'error');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      showToast('New password must be at least 6 characters long', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('New password and confirmation do not match', 'error');
      return;
    }

    setPasswordSaving(true);
    try {
      const res = await adminApi.changePassword({
        oldPassword,
        newPassword,
        confirmNewPassword: confirmPassword
      });

      if (res && res.success) {
        showToast('Password changed successfully! Keep your new credentials safe.', 'success');
        setOldPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        showToast(res?.message || 'Failed to change password. Check current password.', 'error');
      }
    } catch (err) {
      showToast(err.message || 'Error changing password', 'error');
    } finally {
      setPasswordSaving(false);
    }
  };

  const userInitial = (fullName || 'Admin').charAt(0).toUpperCase();

  return (
    <div style={{ padding: '0 0 40px 0' }}>
      {/* Toast Alert */}
      {toast && (
        <div style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          zIndex: 9999,
          background: toast.type === 'error' ? '#991b1b' : '#065f46',
          color: '#ffffff',
          padding: '14px 22px',
          borderRadius: '12px',
          boxShadow: '0 10px 30px rgba(0,0,0,0.25)',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          fontWeight: 700,
          fontSize: '0.9rem'
        }}>
          {toast.type === 'error' ? <AlertCircle size={20} /> : <CheckCircle2 size={20} />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top Banner Card */}
      <div className="web-card" style={{ marginBottom: '24px' }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '20px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
            <div style={{
              width: '64px',
              height: '64px',
              borderRadius: '16px',
              background: 'linear-gradient(135deg, #dc2626 0%, #ea580c 100%)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.8rem',
              fontWeight: 900,
              boxShadow: '0 8px 20px rgba(220, 38, 38, 0.3)'
            }}>
              {userInitial}
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <h2 style={{ fontSize: '1.4rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>
                  {fullName}
                </h2>
                <span style={{
                  background: '#fef2f2',
                  border: '1px solid #fee2e2',
                  color: '#dc2626',
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  padding: '3px 10px',
                  borderRadius: '20px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px'
                }}>
                  <ShieldCheck size={13} />
                  SUPER ADMINISTRATOR
                </span>
              </div>
              <span style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '4px', display: 'block' }}>
                {email} • Master Administrative Authority & Petra Cements Headquarters
              </span>
            </div>
          </div>

          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            padding: '10px 16px',
            borderRadius: '12px'
          }}>
            <Building size={18} style={{ color: '#059669' }} />
            <div>
              <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 700 }}>PORTAL ACCESS</div>
              <div style={{ fontSize: '0.86rem', fontWeight: 800, color: '#059669' }}>Full Headquarters Control</div>
            </div>
          </div>
        </div>
      </div>

      {/* 2-Column Layout: Profile Info & Change Password */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
        gap: '24px'
      }}>
        {/* Card 1: Edit Profile Details */}
        <div className="web-card">
          <div style={{
            padding: '18px 22px',
            borderBottom: '1px solid #f1f5f9',
            display: 'flex',
            alignItems: 'center',
            gap: '12px'
          }}>
            <div style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              background: '#fee2e2',
              color: '#dc2626',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <User size={19} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
                Administrator Profile Details
              </h3>
              <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                Update your official identity, login email, and phone contact
              </span>
            </div>
          </div>

          <form onSubmit={handleProfileSubmit} style={{ padding: '22px' }}>
            <div style={{ display: 'grid', gap: '18px' }}>
              {/* Full Name */}
              <div className="web-form-group">
                <label className="web-form-label">
                  FULL NAME / ADMIN IDENTITY *
                </label>
                <div style={{ position: 'relative' }}>
                  <User size={16} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                  <input
                    type="text"
                    required
                    placeholder="e.g. Karthik Super Admin"
                    className="web-form-input"
                    style={{ paddingLeft: '40px' }}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
              </div>

              {/* Email Address */}
              <div className="web-form-group">
                <label className="web-form-label">
                  OFFICIAL LOGIN EMAIL ADDRESS *
                </label>
                <div style={{ position: 'relative' }}>
                  <Mail size={16} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                  <input
                    type="email"
                    required
                    placeholder="e.g. admin@petracement.com"
                    className="web-form-input"
                    style={{ paddingLeft: '40px' }}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <span style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '4px', display: 'block' }}>
                  This email is used to log in to the Central Admin Portal and receive security notices.
                </span>
              </div>

              {/* Phone Number */}
              <div className="web-form-group">
                <label className="web-form-label">
                  OFFICIAL PHONE / MOBILE NUMBER
                </label>
                <div style={{ position: 'relative' }}>
                  <Phone size={16} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                  <input
                    type="text"
                    placeholder="e.g. 9876543210"
                    className="web-form-input"
                    style={{ paddingLeft: '40px' }}
                    value={phone}
                    onChange={(e) => { setPhone(e.target.value); setOtpSent(false); setPhoneOtp(''); }}
                  />
                </div>
                {phoneChanged && (
                  <div style={{ marginTop: '10px', display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <button
                      type="button"
                      onClick={handleSendPhoneOtp}
                      disabled={otpSending}
                      style={{ padding: '9px 16px', borderRadius: '8px', border: '1px solid #dc2626', background: '#fff', color: '#dc2626', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
                    >
                      {otpSending ? 'Sending...' : otpSent ? 'Resend OTP' : 'Send OTP to email'}
                    </button>
                    {otpSent && (
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="Enter 6-digit OTP"
                        className="web-form-input"
                        style={{ width: '180px' }}
                        value={phoneOtp}
                        onChange={(e) => setPhoneOtp(e.target.value.replace(/\D/g, ''))}
                      />
                    )}
                    <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                      The number changes only after you enter the OTP sent to your email.
                    </span>
                  </div>
                )}
              </div>

              {/* Role Indicator (Read Only) */}
              <div className="web-form-group">
                <label className="web-form-label">ASSIGNED SECURITY ROLE</label>
                <input
                  type="text"
                  readOnly
                  value="Super Administrator (Headquarters Root Clearance)"
                  className="web-form-input"
                  style={{ background: '#f8fafc', color: '#475569', fontWeight: 700 }}
                />
              </div>

              <div style={{ marginTop: '10px' }}>
                <button
                  type="submit"
                  disabled={profileSaving}
                  style={{
                    padding: '12px 24px',
                    borderRadius: '10px',
                    background: 'var(--petra-gradient, linear-gradient(135deg, #dc2626 0%, #ea580c 100%))',
                    color: '#ffffff',
                    fontWeight: 800,
                    fontSize: '0.9rem',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    boxShadow: '0 2px 8px rgba(220, 38, 38, 0.3)'
                  }}
                >
                  {profileSaving ? (
                    <>
                      <RefreshCw size={16} className="spin-anim" />
                      <span>Saving Profile...</span>
                    </>
                  ) : (
                    <>
                      <Save size={16} />
                      <span>Save Profile Changes</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Card 2: Security & Password Management */}
        <div className="web-card">
          <div style={{
            padding: '18px 22px',
            borderBottom: '1px solid #f1f5f9',
            display: 'flex',
            alignItems: 'center',
            gap: '12px'
          }}>
            <div style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              background: '#fef3c7',
              color: '#d97706',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <KeyRound size={19} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
                Change Master Password
              </h3>
              <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                Protect the control hub by updating your administrative password
              </span>
            </div>
          </div>

          <form onSubmit={handlePasswordSubmit} style={{ padding: '22px' }}>
            <div style={{ display: 'grid', gap: '18px' }}>
              {/* Old Password */}
              <div className="web-form-group">
                <label className="web-form-label">CURRENT / OLD PASSWORD *</label>
                <div style={{ position: 'relative' }}>
                  <Lock size={16} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                  <input
                    type={showOldPass ? 'text' : 'password'}
                    required
                    placeholder="Enter existing password"
                    className="web-form-input"
                    style={{ paddingLeft: '40px', paddingRight: '40px' }}
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowOldPass(!showOldPass)}
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: '#94a3b8',
                      cursor: 'pointer'
                    }}
                  >
                    {showOldPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* New Password */}
              <div className="web-form-group">
                <label className="web-form-label">NEW PASSWORD * (MIN 6 CHARACTERS)</label>
                <div style={{ position: 'relative' }}>
                  <KeyRound size={16} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                  <input
                    type={showNewPass ? 'text' : 'password'}
                    required
                    placeholder="Enter new strong password"
                    className="web-form-input"
                    style={{ paddingLeft: '40px', paddingRight: '40px' }}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPass(!showNewPass)}
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: '#94a3b8',
                      cursor: 'pointer'
                    }}
                  >
                    {showNewPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Confirm Password */}
              <div className="web-form-group">
                <label className="web-form-label">CONFIRM NEW PASSWORD *</label>
                <div style={{ position: 'relative' }}>
                  <Check size={16} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                  <input
                    type={showConfirmPass ? 'text' : 'password'}
                    required
                    placeholder="Re-type new password to verify"
                    className="web-form-input"
                    style={{ paddingLeft: '40px', paddingRight: '40px' }}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPass(!showConfirmPass)}
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: '#94a3b8',
                      cursor: 'pointer'
                    }}
                  >
                    {showConfirmPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {newPassword && confirmPassword && (
                  <span style={{
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    marginTop: '4px',
                    display: 'block',
                    color: newPassword === confirmPassword ? '#059669' : '#dc2626'
                  }}>
                    {newPassword === confirmPassword ? '✓ Passwords match' : '✕ Passwords do not match'}
                  </span>
                )}
              </div>

              <div style={{ marginTop: '10px' }}>
                <button
                  type="submit"
                  disabled={passwordSaving}
                  style={{
                    padding: '12px 24px',
                    borderRadius: '10px',
                    background: '#0f172a',
                    color: '#ffffff',
                    fontWeight: 800,
                    fontSize: '0.9rem',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    boxShadow: '0 2px 8px rgba(15, 23, 42, 0.25)'
                  }}
                >
                  {passwordSaving ? (
                    <>
                      <RefreshCw size={16} className="spin-anim" />
                      <span>Updating Password...</span>
                    </>
                  ) : (
                    <>
                      <Lock size={16} />
                      <span>Update Password</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

    </div>
  );
}

