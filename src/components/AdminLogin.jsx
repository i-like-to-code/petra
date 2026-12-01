import React, { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, ArrowRight, AlertCircle, KeyRound, CheckCircle2 } from 'lucide-react';
import adminApi, { setAdminSession } from '../services/api';
import PetraLogoMark from './PetraLogoMark';
import './AdminLogin.css';

export default function AdminLogin({ onLoginSuccess }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Forgot password: 'login' -> 'request' (enter email) -> 'reset' (OTP + new password)
  const [mode, setMode] = useState('login');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const switchMode = (next) => {
    setMode(next);
    setErrorMessage('');
    setInfoMessage('');
    setOtp('');
    setNewPassword('');
  };

  const handleSendOtp = async (e) => {
    e?.preventDefault();
    setErrorMessage('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier.trim())) {
      setErrorMessage('Please enter a valid registered email address.');
      return;
    }
    setIsLoading(true);
    const result = await adminApi.forgotPassword(identifier.trim());
    setIsLoading(false);
    if (result.offline) {
      setErrorMessage('Unable to reach the server. Please make sure the backend is running.');
      return;
    }
    if (!result.success) {
      setErrorMessage(result.message || 'Could not send OTP.');
      return;
    }
    setInfoMessage('OTP sent to your registered email. It is valid for 10 minutes.');
    setMode('reset');
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    if (otp.trim().length !== 6) {
      setErrorMessage('Enter the 6-digit OTP from your email.');
      return;
    }
    if (newPassword.length < 6) {
      setErrorMessage('New password must be at least 6 characters.');
      return;
    }
    setIsLoading(true);
    const result = await adminApi.resetPassword(identifier.trim(), otp.trim(), newPassword);
    setIsLoading(false);
    if (result.offline) {
      setErrorMessage('Unable to reach the server. Please make sure the backend is running.');
      return;
    }
    if (!result.success) {
      setErrorMessage(result.message || 'Could not reset password.');
      return;
    }
    setPassword('');
    switchMode('login');
    setInfoMessage('Password reset successfully. Please sign in with your new password.');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!identifier.trim() || !password) {
      setErrorMessage('Please enter your email and password.');
      return;
    }

    setIsLoading(true);
    const result = await adminApi.login(identifier.trim(), password);
    setIsLoading(false);

    if (result.offline) {
      setErrorMessage('Unable to reach the server. Please make sure the backend is running.');
      return;
    }

    if (!result.success || !result.data?.token) {
      setErrorMessage(result.message || 'Invalid credentials.');
      return;
    }

    if (result.data.user?.role !== 'admin') {
      setErrorMessage('This account does not have admin access.');
      return;
    }

    setAdminSession(result.data.token, result.data.user);
    onLoginSuccess(result.data.user);
  };

  return (
    <div className="admin-login-page">
      <form
        className="admin-login-card"
        onSubmit={mode === 'login' ? handleSubmit : mode === 'request' ? handleSendOtp : handleResetPassword}
      >
        <div className="admin-login-brand">
          <div className="admin-login-logo-wrap">
            <PetraLogoMark variant="full" width={200} className="admin-brand-logo-img" />
          </div>
          <h1 className="admin-login-title">Admin Portal</h1>
          <p className="admin-login-subtitle">Sign in to manage Petra Cements</p>
        </div>

        {infoMessage && (
          <div className="admin-login-error" role="status" style={{ background: '#ecfdf5', color: '#047857', borderColor: '#a7f3d0' }}>
            <CheckCircle2 size={16} />
            <span>{infoMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="admin-login-error" role="alert">
            <AlertCircle size={16} />
            <span>{errorMessage}</span>
          </div>
        )}

        {mode === 'login' ? (
          <>
        <label className="admin-login-label" htmlFor="admin-login-identifier">Email or phone</label>
        <div className="admin-login-input-wrap">
          <Mail size={18} className="admin-login-input-icon" />
          <input
            id="admin-login-identifier"
            type="text"
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="admin@petracement.com"
            className="admin-login-input"
          />
        </div>

        <label className="admin-login-label" htmlFor="admin-login-password">Password</label>
        <div className="admin-login-input-wrap">
          <Lock size={18} className="admin-login-input-icon" />
          <input
            id="admin-login-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="admin-login-input"
          />
          <button
            type="button"
            className="admin-login-toggle"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            title={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        <button
          type="button"
          onClick={() => switchMode('request')}
          style={{ background: 'none', border: 'none', color: '#dc2626', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer', padding: '10px 0 0', textAlign: 'right', width: '100%' }}
        >
          Forgot password?
        </button>

        <button type="submit" className="admin-login-submit" disabled={isLoading}>
          {isLoading ? 'Signing in...' : (
            <>
              <span>Sign In</span>
              <ArrowRight size={18} />
            </>
          )}
        </button>
          </>
        ) : (
          <>
        <label className="admin-login-label" htmlFor="admin-login-identifier">Registered email</label>
        <div className="admin-login-input-wrap">
          <Mail size={18} className="admin-login-input-icon" />
          <input
            id="admin-login-identifier"
            type="text"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="admin@petracement.com"
            className="admin-login-input"
            readOnly={mode === 'reset'}
          />
        </div>

        {mode === 'reset' && (
          <>
            <label className="admin-login-label" htmlFor="admin-reset-otp">OTP</label>
            <div className="admin-login-input-wrap">
              <KeyRound size={18} className="admin-login-input-icon" />
              <input
                id="admin-reset-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                autoComplete="one-time-code"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="6-digit OTP"
                className="admin-login-input"
              />
            </div>

            <label className="admin-login-label" htmlFor="admin-reset-password">New password</label>
            <div className="admin-login-input-wrap">
              <Lock size={18} className="admin-login-input-icon" />
              <input
                id="admin-reset-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="admin-login-input"
              />
            </div>
          </>
        )}

        <button type="submit" className="admin-login-submit" disabled={isLoading}>
          {isLoading ? 'Please wait...' : (
            <>
              <span>{mode === 'request' ? 'Send OTP' : 'Reset Password'}</span>
              <ArrowRight size={18} />
            </>
          )}
        </button>
        {mode === 'reset' && (
          <button
            type="button"
            onClick={handleSendOtp}
            disabled={isLoading}
            style={{ background: 'none', border: 'none', color: '#475569', fontSize: '0.85rem', cursor: 'pointer', padding: '10px 0 0', width: '100%' }}
          >
            Resend OTP
          </button>
        )}
        <button
          type="button"
          onClick={() => switchMode('login')}
          style={{ background: 'none', border: 'none', color: '#475569', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer', padding: '8px 0 0', width: '100%' }}
        >
          Back to sign in
        </button>
          </>
        )}
      </form>
    </div>
  );
}
