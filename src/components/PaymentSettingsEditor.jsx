import React, { useEffect, useState } from 'react';
import { Percent, CreditCard } from 'lucide-react';
import adminApi from '../services/api';
import EditControls, { ReadOnlyFieldset } from './EditControls';

const DEFAULTS = { gstRate: 18 };

function Message({ message }) {
  if (!message) return null;
  return (
    <div style={{ fontSize: '0.84rem', fontWeight: 600, marginTop: '10px', color: message.type === 'success' ? '#15803d' : '#dc2626' }}>
      {message.text}
    </div>
  );
}

/**
 * Admin editors for payment settings used by the mobile app (customer checkout + agent booking).
 * GST rate shown in price details. Payments themselves are collected through Razorpay
 * (keys are configured on the server in .env), so there is nothing else to set up here.
 */
export default function PaymentSettingsEditor() {
  const [saved, setSaved] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Checkout card
  const [gstRate, setGstRate] = useState(String(DEFAULTS.gstRate));
  const [editGst, setEditGst] = useState(false);
  const [checkoutSaving, setCheckoutSaving] = useState(false);
  const [checkoutMsg, setCheckoutMsg] = useState(null);

  const applyServer = (d) => {
    setGstRate(String(d.gstRate));
    setSaved({ gstRate: d.gstRate });
  };

  useEffect(() => {
    let mounted = true;
    adminApi
      .getPaymentSettings()
      .then((res) => {
        if (!mounted) return;
        if (res?.success && res.data) applyServer(res.data);
        setIsLoading(false);
      })
      .catch(() => mounted && setIsLoading(false));
    return () => {
      mounted = false;
    };
  }, []);

  const rate = Number(gstRate);
  const rateValid = gstRate.trim() !== '' && Number.isFinite(rate) && rate >= 0 && rate <= 100;
  const checkoutDirty = !saved || saved.gstRate !== rate;
  const canSaveCheckout = !isLoading && !checkoutSaving && rateValid && checkoutDirty;

  // Each card sends only its own fields; the backend keeps the rest unchanged. Returns true on success.
  const save = async (fields, setBusy, setMsg, okText) => {
    setBusy(true);
    setMsg(null);
    let ok = false;
    try {
      const res = await adminApi.updatePaymentSettings(fields);
      if (res?.success && res.data) {
        applyServer(res.data);
        setMsg({ type: 'success', text: okText });
        ok = true;
      } else {
        setMsg({ type: 'error', text: res?.message || 'Could not save payment settings.' });
      }
    } catch (err) {
      setMsg({ type: 'error', text: err?.message || 'Server error saving payment settings.' });
    } finally {
      setBusy(false);
      setTimeout(() => setMsg(null), 4500);
    }
    return ok;
  };

  const handleSaveCheckout = async (e) => {
    e?.preventDefault();
    if (!canSaveCheckout) return;
    if (await save({ gstRate: rate }, setCheckoutSaving, setCheckoutMsg, 'Saved! New orders will use this GST rate.')) {
      setEditGst(false);
    }
  };

  // Cancel discards unsaved changes and goes back to read-only
  const cancelGst = () => {
    if (saved) setGstRate(String(saved.gstRate));
    setEditGst(false);
  };

  return (
    <>
      <form className="web-card" onSubmit={handleSaveCheckout} style={{ marginBottom: '20px' }}>
        <div className="web-card-header">
          <div>
            <div className="web-card-title">Checkout settings (GST)</div>
            <div className="web-card-subtitle">Product prices are without GST. This percentage is added on top at checkout, in the total customers and agents pay and on the invoice.</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <EditControls
              editing={editGst}
              disabled={isLoading}
              onEdit={() => setEditGst(true)}
              onCancel={cancelGst}
              canSave={canSaveCheckout}
              isSaving={checkoutSaving}
            />
            <CreditCard size={20} color="#dc2626" />
          </div>
        </div>

        <ReadOnlyFieldset editing={editGst}>
          <div className="web-form-group" style={{ minWidth: '180px', maxWidth: '260px' }}>
            <label className="web-form-label" htmlFor="gst-rate">GST RATE (%)</label>
            <div style={{ position: 'relative' }}>
              <Percent
                size={15}
                style={{ position: 'absolute', left: '13px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
              />
              <input
                id="gst-rate"
                type="number"
                min="0"
                max="100"
                step="0.01"
                className="web-form-input"
                style={{ width: '100%', paddingLeft: '38px', ...(rateValid ? {} : { borderColor: '#dc2626' }) }}
                value={gstRate}
                onChange={(e) => setGstRate(e.target.value)}
              />
            </div>
          </div>
        </ReadOnlyFieldset>
        <Message message={checkoutMsg} />
      </form>

    </>
  );
}
