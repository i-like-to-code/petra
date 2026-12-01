import React, { useState, useRef, useEffect } from 'react';
import {
  Menu,
  X,
  Bell,
  Search,
  ShoppingBag,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Users,
  Check,
  Clock,
  ChevronRight,
  Sparkles,
  Headphones
} from 'lucide-react';
import SupportContactEditor from './SupportContactEditor';

function formatNotifRelativeTime(createdAt, fallbackTime) {
  if (!createdAt) return fallbackTime || 'Just now';
  const dt = new Date(createdAt);
  if (isNaN(dt.getTime())) return fallbackTime || 'Just now';
  const diffMs = Math.max(0, Date.now() - dt.getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export default function Header({
  activeTab = 'dashboard',
  mobileMenuOpen,
  setMobileMenuOpen,
  setActiveTab,
  notifications = [],
  unreadNotificationCount,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onNotificationSelect,
}) {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showSupportModal, setShowSupportModal] = useState(false);

  const dropdownRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
    }
    if (showNotifications) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showNotifications]);

  const unreadCount =
    typeof unreadNotificationCount === 'number'
      ? unreadNotificationCount
      : notifications.filter(n => n.unread).length;

  const handleMarkAllRead = (e) => {
    e.stopPropagation();
    if (onMarkAllNotificationsRead) {
      onMarkAllNotificationsRead();
    }
  };

  const handleNotificationClick = (item) => {
    if (item.unread && onMarkNotificationRead) {
      onMarkNotificationRead(item.id);
    }
    setShowNotifications(false);
    if (onNotificationSelect) {
      onNotificationSelect(item);
      return;
    }
    if (item.tab && setActiveTab) {
      setActiveTab(item.tab);
    }
  };

  const getIconForType = (type) => {
    switch (type) {
      case 'order_cancelled':
        return (
          <div className="notification-icon-wrap" style={{ background: '#fef2f2', color: '#dc2626', borderColor: '#fecaca' }}>
            <XCircle size={17} />
          </div>
        );
      case 'order':
        return (
          <div className="notification-icon-wrap" style={{ background: '#ecfdf5', color: '#059669' }}>
            <ShoppingBag size={17} />
          </div>
        );
      case 'stock':
        return (
          <div className="notification-icon-wrap" style={{ background: '#fffbeb', color: '#d97706' }}>
            <AlertTriangle size={17} />
          </div>
        );
      case 'payment':
        return (
          <div className="notification-icon-wrap" style={{ background: '#eff6ff', color: '#2563eb' }}>
            <CheckCircle2 size={17} />
          </div>
        );
      case 'customer':
      default:
        return (
          <div className="notification-icon-wrap" style={{ background: '#faf5ff', color: '#7e22ce' }}>
            <Users size={17} />
          </div>
        );
    }
  };

  const getRoleBadge = (item) => {
    if (item.type !== 'order_cancelled') return null;
    const role = item.cancelledByRole;
    if (role === 'agent') {
      return (
        <span style={{
          fontSize: '0.68rem',
          fontWeight: 800,
          background: '#fff7ed',
          color: '#c2410c',
          border: '1px solid #fed7aa',
          padding: '1px 6px',
          borderRadius: '999px',
          marginRight: '6px'
        }}>
          By Agent
        </span>
      );
    }
    if (role === 'admin') {
      return (
        <span style={{
          fontSize: '0.68rem',
          fontWeight: 800,
          background: '#f1f5f9',
          color: '#475569',
          border: '1px solid #cbd5e1',
          padding: '1px 6px',
          borderRadius: '999px',
          marginRight: '6px'
        }}>
          By Admin
        </span>
      );
    }
    return (
      <span style={{
        fontSize: '0.68rem',
        fontWeight: 800,
        background: '#fef2f2',
        color: '#b91c1c',
        border: '1px solid #fecaca',
        padding: '1px 6px',
        borderRadius: '999px',
        marginRight: '6px'
      }}>
        By Customer
      </span>
    );
  };

  return (
    <header className="web-header">
      <div className="header-left">
        <button
          className="mobile-toggle-btn"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label={mobileMenuOpen ? 'Close Navigation Menu' : 'Open Navigation Menu'}
        >
          {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        <div className="header-mobile-brand">
          <img src="/petra-logo.png" alt="Petra Cements" className="header-mobile-logo-img" />
        </div>
        <div className="header-title-group">
          <h1 className="page-title">
            {activeTab === 'dashboard' && 'Dashboard Overview'}
            {activeTab === 'products' && 'Product Formulations'}
            {activeTab === 'categories' && 'Categories for User'}
            {activeTab === 'inventory' && 'Warehouse Cement Stock'}
            {activeTab === 'orders' && 'Consignment Orders'}
            {activeTab === 'customers' && 'Contractors & Customers'}
            {activeTab === 'agents' && 'Agency Fields'}
            {activeTab === 'cities' && 'Active Agents & Location'}
            {activeTab === 'payments' && 'Payment Transactions'}
            {activeTab === 'reports' && 'Reports & Insights'}
            {activeTab === 'appsettings' && 'Mobile App Settings'}
            {activeTab === 'profile' && 'Admin Profile & Security'}
          </h1>
          <span className="page-subtitle">Petra Cements Ltd. Official Web Admin Portal</span>
        </div>
      </div>

      <div className="header-right">
        {/* Global Search Bar */}
        <div className="header-search-container">
          <Search size={16} className="header-search-icon" />
          <input
            type="text"
            placeholder="Search products, orders, customers..."
            className="header-search-input"
          />
        </div>

        {/* App Help & Support Contact Editor Modal Trigger */}
        <button
          type="button"
          className="btn-action-detail"
          style={{ height: '38px', padding: '0 12px', gap: '6px', borderRadius: '8px', whiteSpace: 'nowrap' }}
          title="Edit customer app Help & Support phone numbers and emails"
          onClick={() => {
            setShowNotifications(false);
            setShowSupportModal(true);
          }}
        >
          <Headphones size={16} color="#2563eb" />
          <span>App Support</span>
        </button>

        {/* Notifications Bell & Dropdown Popover */}
        <div className="notification-wrapper" ref={dropdownRef}>
          <button
            type="button"
            className={`btn-notification ${showNotifications ? 'active' : ''}`}
            title="Notifications"
            onClick={() => setShowNotifications(prev => !prev)}
            aria-expanded={showNotifications}
            aria-haspopup="true"
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="notification-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
            )}
          </button>

          {/* Interactive Notification Popover Panel */}
          {showNotifications && (
            <div className="notification-dropdown">
              {/* Header */}
              <div className="notification-header">
                <div className="notification-header-title">
                  <Bell size={16} style={{ color: '#dc2626' }} />
                  <span>Notifications</span>
                  {unreadCount > 0 && (
                    <span className="notification-count-badge">
                      {unreadCount} New
                    </span>
                  )}
                </div>

                {unreadCount > 0 && (
                  <button
                    type="button"
                    className="notification-mark-all"
                    onClick={handleMarkAllRead}
                    title="Mark all notifications as read"
                  >
                    <Check size={14} />
                    <span>Mark all read</span>
                  </button>
                )}
              </div>

              {/* Notification List */}
              <div className="notification-list">
                {notifications.length === 0 ? (
                  <div style={{ padding: '32px 20px', textAlign: 'center', color: '#94a3b8' }}>
                    <Sparkles size={28} style={{ color: '#cbd5e1', marginBottom: '8px' }} />
                    <p style={{ margin: 0, fontSize: '0.86rem', fontWeight: 600 }}>All caught up!</p>
                    <span style={{ fontSize: '0.74rem' }}>Order alerts &amp; cancellations will appear here</span>
                  </div>
                ) : (
                  notifications.map((item) => (
                    <div
                      key={item.id}
                      className={`notification-item ${item.unread ? 'unread' : ''}`}
                      onClick={() => handleNotificationClick(item)}
                    >
                      {getIconForType(item.type)}

                      <div className="notification-content">
                        <div className="notification-title">
                          <span>{item.title}</span>
                          {item.code && (
                            <span style={{ fontSize: '0.72rem', color: '#dc2626', fontWeight: 800 }}>
                              {item.code}
                            </span>
                          )}
                        </div>
                        <div className="notification-desc">
                          {getRoleBadge(item)}
                          {item.type === 'order_cancelled' && item.cancelReason
                            ? String(item.desc || '').replace(/\.\s*Reason:\s*.*$/i, '')
                            : item.desc}
                        </div>
                        {item.type === 'order_cancelled' && item.cancelReason && (
                          <div style={{
                            marginTop: '5px',
                            padding: '5px 8px',
                            borderRadius: '7px',
                            background: '#fef2f2',
                            border: '1px solid #fecaca',
                            color: '#991b1b',
                            fontSize: '0.73rem',
                            fontWeight: 700,
                            lineHeight: 1.35,
                          }}>
                            Reason: {item.cancelReason}
                          </div>
                        )}
                        <div className="notification-time">
                          <Clock size={11} />
                          <span>{formatNotifRelativeTime(item.createdAt, item.time)}</span>
                          <span style={{ margin: '0 4px', color: '#cbd5e1' }}>•</span>
                          <span style={{ color: item.unread ? '#dc2626' : '#64748b', fontWeight: item.unread ? 700 : 500 }}>
                            {item.unread ? 'Unread · Click to view' : 'Click to view'}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Footer */}
              <div className="notification-footer">
                <button
                  type="button"
                  className="notification-footer-btn"
                  onClick={() => {
                    setShowNotifications(false);
                    if (setActiveTab) setActiveTab('orders');
                  }}
                >
                  <span>View All Orders Activity</span>
                  <ChevronRight size={14} />
                </button>
                <button
                  type="button"
                  className="notification-footer-btn"
                  style={{ color: '#94a3b8' }}
                  onClick={() => setShowNotifications(false)}
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {showSupportModal && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="header-support-modal-title"
          onClick={() => setShowSupportModal(false)}
        >
          <div
            className="modal-card"
            style={{ maxWidth: '580px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h2 id="header-support-modal-title" className="modal-title" style={{ margin: 0 }}>
                  App Help &amp; Support Contacts
                </h2>
                <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px' }}>
                  Changes sync immediately to the mobile app helpline popup &amp; Profile screen
                </div>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Close modal"
                onClick={() => setShowSupportModal(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <SupportContactEditor compact />
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
