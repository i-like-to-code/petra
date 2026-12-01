import React from 'react';
import { Smartphone } from 'lucide-react';
import PaymentSettingsEditor from './PaymentSettingsEditor';
import SupportContactEditor from './SupportContactEditor';
import HomeBannerEditor from './HomeBannerEditor';

/**
 * One page for everything the admin controls that shows up in the customer mobile app:
 * checkout (GST, UPI ID, card option), home banner, and help & support contacts.
 */
export default function AppSettingsPanel() {
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: '#fef2f2',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Smartphone size={22} color="#dc2626" />
        </div>
        <div>
          <h2 style={{ fontSize: '1.3rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>Mobile App Settings</h2>
          <div style={{ fontSize: '0.84rem', color: '#64748b' }}>
            Changes saved here appear in the customer app (checkout, home banner, help &amp; support).
          </div>
        </div>
      </div>

      {/* Checkout: GST rate, UPI ID, credit card option */}
      <PaymentSettingsEditor />

      {/* Home screen promotional banner */}
      <HomeBannerEditor />

      {/* Help & Support phone numbers and emails */}
      <SupportContactEditor />
    </div>
  );
}
