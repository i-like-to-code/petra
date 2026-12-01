import React, { useEffect, useState } from 'react';
import { Headphones, Mail, Phone, Plus, RefreshCw, Save, Smartphone, Trash2 } from 'lucide-react';
import EditControls, { ReadOnlyFieldset } from './EditControls';
import adminApi from '../services/api';

const DEFAULT_CONTACT = {
  title: 'Help & Support',
  phoneNumbers: ['+91 98765 43210'],
  emails: ['support@petracement.com'],
};

const TITLE_MAX = 50;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeFromApi(data) {
  const src = data?.contact || data || {};
  const rawPhones = Array.isArray(src.phoneNumbers) && src.phoneNumbers.length > 0
    ? src.phoneNumbers
    : src.phoneNumber
      ? [src.phoneNumber]
      : DEFAULT_CONTACT.phoneNumbers;

  const rawEmails = Array.isArray(src.emails) && src.emails.length > 0
    ? src.emails
    : src.email
      ? [src.email]
      : DEFAULT_CONTACT.emails;

  return {
    title: typeof src.title === 'string' && src.title.trim() ? src.title.trim() : DEFAULT_CONTACT.title,
    phoneNumbers: rawPhones.map((p) => String(p || '').trim()).filter(Boolean),
    emails: rawEmails.map((e) => String(e || '').trim()).filter(Boolean),
  };
}

/**
 * Admin editor for the Help & Support contact popup shown in the mobile app
 * (floating helpline widget on Home + Support dialog on Profile).
 */
export default function SupportContactEditor({ compact = false, onSaved }) {
  const [title, setTitle] = useState(DEFAULT_CONTACT.title);
  const [phoneNumbers, setPhoneNumbers] = useState(DEFAULT_CONTACT.phoneNumbers);
  const [emails, setEmails] = useState(DEFAULT_CONTACT.emails);
  const [savedSnapshot, setSavedSnapshot] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState(null);
  // The full page card is read-only until Edit is clicked; the compact header popup is always editable
  const [editMode, setEditMode] = useState(false);
  const editing = compact || editMode;
  const [savedForm, setSavedForm] = useState(null);

  useEffect(() => {
    let mounted = true;
    adminApi.getContactSettings().then((res) => {
      if (!mounted) return;
      if (res?.success && res.data) {
        const normalized = normalizeFromApi(res.data);
        setTitle(normalized.title);
        setPhoneNumbers(normalized.phoneNumbers.length > 0 ? normalized.phoneNumbers : ['']);
        setEmails(normalized.emails.length > 0 ? normalized.emails : ['']);
        setSavedSnapshot(JSON.stringify(normalized));
        setSavedForm(normalized);
      }
      setIsLoading(false);
    }).catch(() => {
      if (mounted) setIsLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const cleanedPhones = phoneNumbers.map((p) => p.trim()).filter(Boolean);
  const cleanedEmails = emails.map((e) => e.trim().toLowerCase()).filter(Boolean);
  const cleanTitle = title.trim();

  const titleTooLong = title.length > TITLE_MAX;
  const hasValidTitle = cleanTitle.length > 0 && cleanTitle.length <= TITLE_MAX;
  const hasValidPhones =
    cleanedPhones.length > 0 && cleanedPhones.every((p) => p.replace(/\D/g, '').length >= 6);
  const hasValidEmails =
    cleanedEmails.length > 0 && cleanedEmails.every((e) => EMAIL_REGEX.test(e));

  const currentNormalized = {
    title: cleanTitle,
    phoneNumbers: cleanedPhones,
    emails: cleanedEmails,
  };
  const isDirty = !savedSnapshot || JSON.stringify(currentNormalized) !== savedSnapshot;
  const canSave = !isLoading && !isSaving && hasValidTitle && hasValidPhones && hasValidEmails && isDirty;

  const updatePhoneRow = (idx, value) => {
    setPhoneNumbers((prev) => prev.map((item, i) => (i === idx ? value : item)));
  };

  const addPhoneRow = () => {
    setPhoneNumbers((prev) => [...prev, '']);
  };

  const removePhoneRow = (idx) => {
    if (phoneNumbers.length <= 1) return;
    setPhoneNumbers((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateEmailRow = (idx, value) => {
    setEmails((prev) => prev.map((item, i) => (i === idx ? value : item)));
  };

  const addEmailRow = () => {
    setEmails((prev) => [...prev, '']);
  };

  const removeEmailRow = (idx) => {
    if (emails.length <= 1) return;
    setEmails((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCancelEdit = () => {
    if (savedForm) {
      setTitle(savedForm.title);
      setPhoneNumbers(savedForm.phoneNumbers.length > 0 ? savedForm.phoneNumbers : ['']);
      setEmails(savedForm.emails.length > 0 ? savedForm.emails : ['']);
    }
    setEditMode(false);
  };

  const handleSave = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (!hasValidTitle) {
      setMessage({ type: 'error', text: `Support heading must be 1 to ${TITLE_MAX} characters.` });
      return;
    }
    if (!hasValidPhones) {
      setMessage({ type: 'error', text: 'Enter at least one valid phone number (min 6 digits).' });
      return;
    }
    if (!hasValidEmails) {
      setMessage({ type: 'error', text: 'Enter at least one valid support email address.' });
      return;
    }

    setIsSaving(true);
    setMessage(null);
    const payload = {
      title: cleanTitle,
      phoneNumber: cleanedPhones[0],
      phoneNumbers: cleanedPhones,
      email: cleanedEmails[0],
      emails: cleanedEmails,
    };

    try {
      const res = await adminApi.updateContactSettings(payload);
      if (res?.success && res.data) {
        const normalized = normalizeFromApi(res.data);
        setTitle(normalized.title);
        setPhoneNumbers(normalized.phoneNumbers);
        setEmails(normalized.emails);
        setSavedSnapshot(JSON.stringify(normalized));
        setSavedForm(normalized);
        setEditMode(false);
        setMessage({
          type: 'success',
          text: 'Support contacts saved! Mobile app helpline & emails updated live.',
        });
        if (onSaved) onSaved(normalized);
      } else {
        setMessage({ type: 'error', text: res?.message || 'Could not update support contacts.' });
      }
    } catch (err) {
      setMessage({ type: 'error', text: err?.message || 'Server error saving support contacts.' });
    } finally {
      setIsSaving(false);
      setTimeout(() => setMessage(null), 4500);
    }
  };

  const content = (
    <form onSubmit={handleSave}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: compact ? '1fr' : 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '22px',
          alignItems: 'start',
        }}
      >
        <div>
          <ReadOnlyFieldset editing={editing}>
          {/* Heading Title */}
          <div className="web-form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <label className="web-form-label" htmlFor="support-contact-title">
                POPUP HEADING TITLE
              </label>
              <span
                style={{
                  fontSize: '0.72rem',
                  color: titleTooLong ? '#dc2626' : '#94a3b8',
                  fontWeight: 600,
                }}
              >
                {title.length}/{TITLE_MAX}
              </span>
            </div>
            <input
              id="support-contact-title"
              type="text"
              className="web-form-input"
              value={title}
              maxLength={TITLE_MAX + 10}
              placeholder="e.g. Help & Support"
              onChange={(e) => setTitle(e.target.value)}
              style={titleTooLong ? { borderColor: '#dc2626' } : undefined}
            />
          </div>

          {/* Helpline Phone Numbers */}
          <div className="web-form-group">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '4px',
              }}
            >
              <label className="web-form-label" style={{ margin: 0 }}>
                SUPPORT PHONE NUMBERS *
              </label>
              <button
                type="button"
                onClick={addPhoneRow}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  color: '#dc2626',
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  borderRadius: '6px',
                  padding: '3px 9px',
                  cursor: 'pointer',
                }}
              >
                <Plus size={12} />
                <span>Add Phone</span>
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {phoneNumbers.map((phoneVal, idx) => (
                <div key={`phone-${idx}`} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{ position: 'relative', flex: 1 }}>
                    <Phone
                      size={15}
                      style={{
                        position: 'absolute',
                        left: '13px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: '#94a3b8',
                      }}
                    />
                    <input
                      type="text"
                      className="web-form-input"
                      style={{ width: '100%', paddingLeft: '38px' }}
                      placeholder="+91 98765 43210"
                      value={phoneVal}
                      onChange={(e) => updatePhoneRow(idx, e.target.value)}
                    />
                  </div>
                  {phoneNumbers.length > 1 && (
                    <button
                      type="button"
                      className="btn-action-delete"
                      title="Remove phone number"
                      onClick={() => removePhoneRow(idx)}
                      style={{ width: '36px', height: '36px', flexShrink: 0 }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Support Emails */}
          <div className="web-form-group">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '4px',
              }}
            >
              <label className="web-form-label" style={{ margin: 0 }}>
                SUPPORT EMAIL ADDRESSES *
              </label>
              <button
                type="button"
                onClick={addEmailRow}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  color: '#2563eb',
                  background: '#eff6ff',
                  border: '1px solid #bfdbfe',
                  borderRadius: '6px',
                  padding: '3px 9px',
                  cursor: 'pointer',
                }}
              >
                <Plus size={12} />
                <span>Add Email</span>
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {emails.map((emailVal, idx) => (
                <div key={`email-${idx}`} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{ position: 'relative', flex: 1 }}>
                    <Mail
                      size={15}
                      style={{
                        position: 'absolute',
                        left: '13px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: '#94a3b8',
                      }}
                    />
                    <input
                      type="email"
                      className="web-form-input"
                      style={{ width: '100%', paddingLeft: '38px' }}
                      placeholder="support@petracement.com"
                      value={emailVal}
                      onChange={(e) => updateEmailRow(idx, e.target.value)}
                    />
                  </div>
                  {emails.length > 1 && (
                    <button
                      type="button"
                      className="btn-action-delete"
                      title="Remove email address"
                      onClick={() => removeEmailRow(idx)}
                      style={{ width: '36px', height: '36px', flexShrink: 0 }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          </ReadOnlyFieldset>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginTop: '6px' }}>
            {compact && (
            <button
              type="submit"
              className="btn-quick-action"
              disabled={!canSave}
              style={{ opacity: canSave ? 1 : 0.6 }}
            >
              {isSaving ? (
                <>
                  <RefreshCw size={15} className="spin-anim" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save size={15} />
                  <span>Save Support Contacts</span>
                </>
              )}
            </button>
            )}

            {message && (
              <span
                style={{
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  color: message.type === 'success' ? '#166534' : '#b91c1c',
                }}
              >
                {message.text}
              </span>
            )}
          </div>
        </div>

        {/* Live Mobile Popup Preview */}
        <div>
          <div
            className="web-form-label"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}
          >
            <Smartphone size={14} /> Mobile App Support Card Preview
          </div>
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '18px',
              padding: '16px',
              maxWidth: '380px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  background: '#2563eb',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Headphones size={18} />
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.98rem', color: '#0f172a' }}>
                  {cleanTitle || 'Help & Support'}
                </div>
                <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                  Tap a phone number to call or email to message
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {(cleanedPhones.length > 0 ? cleanedPhones : ['+91 98765 43210']).map((p, i) => (
                <div
                  key={`preview-p-${i}`}
                  style={{
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    padding: '9px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '0.84rem',
                    fontWeight: 700,
                    color: '#0f172a',
                  }}
                >
                  <Phone size={14} color="#dc2626" />
                  <span>{p}</span>
                </div>
              ))}

              {(cleanedEmails.length > 0 ? cleanedEmails : ['support@petracement.com']).map((em, i) => (
                <div
                  key={`preview-e-${i}`}
                  style={{
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    padding: '9px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    color: '#2563eb',
                  }}
                >
                  <Mail size={14} color="#2563eb" />
                  <span>{em}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </form>
  );

  if (compact) {
    return content;
  }

  return (
    <div className="web-card" style={{ marginTop: '24px' }}>
      <div
        style={{
          paddingBottom: '18px',
          marginBottom: '20px',
          borderBottom: '1px solid #f1f5f9',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
        }}
      >
        <div
          style={{
            width: '38px',
            height: '38px',
            borderRadius: '10px',
            background: '#eff6ff',
            color: '#2563eb',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Headphones size={19} />
        </div>
        <div style={{ flex: 1 }}>
          <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
            Customer App Help &amp; Support Contacts
          </h3>
          <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
            Manage helpline numbers and support emails shown in the mobile app popup &amp; Profile screen
          </span>
        </div>
        <EditControls
          editing={editMode}
          disabled={isLoading}
          onEdit={() => setEditMode(true)}
          onCancel={handleCancelEdit}
          onSave={handleSave}
          canSave={canSave}
          isSaving={isSaving}
        />
      </div>
      {content}
    </div>
  );
}

