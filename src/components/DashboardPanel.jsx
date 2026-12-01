import React from 'react';
import { DollarSign, ShoppingBag, ArrowRight } from 'lucide-react';

export default function DashboardPanel({ 
  setActiveTab, 
  orders = [], 
  products = [], 
  customers = [], 
  payments = [], 
  stats = null 
}) {
  const displayTodaySales = stats?.todaySales || '₹0';
  const displayTodayOrders = stats?.todayOrders ?? 0;

  // Orders placed today (local time), excluding cancelled ones, same rule as the Today's Sales card
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todaysOrders = orders
    .filter((o) => o.createdAt && new Date(o.createdAt) >= startOfToday && o.status !== 'Cancelled')
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 10);

  // Orders only store product ids/names, so resolve the brand from the product catalogue
  const brandOf = (ord) => {
    const names = new Set();
    (ord.items || []).forEach((item) => {
      const prod = products.find((p) => String(p.id || p._id) === String(item.productId))
        || products.find((p) => p.name === item.name);
      if (prod?.brand) names.add(prod.brand);
    });
    return names.size ? [...names].join(', ') : '—';
  };
  const formatDate = (d) =>
    new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

  return (
    <div>
      {/* KPI Cards Grid */}
      <div className="kpi-grid-3" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
        <div className="web-card kpi-card">
          <div className="kpi-info">
            <span className="kpi-label">Today's Sales</span>
            <span className="kpi-value">{displayTodaySales}</span>
            <span className="kpi-sub" style={{ color: '#64748b' }}>Orders placed today</span>
          </div>
          <div className="kpi-icon-box"><DollarSign size={24} /></div>
        </div>

        <div className="web-card kpi-card">
          <div className="kpi-info">
            <span className="kpi-label">Today's Orders</span>
            <span className="kpi-value">{displayTodayOrders}</span>
            <span className="kpi-sub" style={{ color: '#64748b' }}>Orders placed today</span>
          </div>
          <div className="kpi-icon-box"><ShoppingBag size={24} /></div>
        </div>
      </div>

      {/* Main Charts & Recent Orders Grid */}
      <div className="tracking-web-grid" style={{ gridTemplateColumns: '1fr' }}>
        {/* Recent Orders Card */}
        <div className="web-card">
          <div className="web-card-header">
            <div>
              <h3 className="web-card-title">Today's Sales Orders</h3>
              <span className="web-card-subtitle">First 10 orders placed today</span>
            </div>
            <button className="btn-quick-action" style={{ padding: '4px 12px', fontSize: '0.78rem' }} onClick={() => setActiveTab('orders')}>
              See All <ArrowRight size={14} />
            </button>
          </div>

          <div className="table-responsive">
            <table className="web-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Order Code</th>
                  <th>Customer Name</th>
                  <th>Brand</th>
                  <th>Area</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {todaysOrders.map(ord => (
                  <tr key={ord.id || ord.code}>
                    <td style={{ whiteSpace: 'nowrap', color: '#64748b', fontSize: '0.8rem' }}>{formatDate(ord.createdAt)}</td>
                    <td>
                      <span className="order-code-badge">{ord.code || ord.orderNumber}</span>
                    </td>
                    <td style={{ fontWeight: 700 }}>{ord.customer}</td>
                    <td>{brandOf(ord)}</td>
                    <td>{ord.location || '—'}</td>
                    <td style={{ fontWeight: 800, color: '#dc2626' }}>{ord.amount}</td>
                    <td>
                      <span
                        className={
                          ord.status === 'Pending' ? 'badge-pending' :
                          ord.status === 'Dispatched' ? 'badge-dispatched' :
                          ord.status === 'Cancelled' ? 'badge-pending' : 'badge-paid'
                        }
                        style={ord.status === 'Cancelled' ? { background: '#f1f5f9', color: '#64748b' } : undefined}
                      >
                        {ord.status}
                      </span>
                    </td>
                  </tr>
                ))}
                {todaysOrders.length === 0 && (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', color: '#64748b', padding: '24px' }}>
                      No orders placed today yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Weekly Sales Chart Card */}
        <div className="web-card">
          <div className="web-card-header">
            <div>
              <h3 className="web-card-title">Weekly Sales Trend</h3>
              <span className="web-card-subtitle">Revenue overview across Tamil Nadu distribution zones</span>
            </div>
            <button className="btn-quick-action" style={{ padding: '4px 12px', fontSize: '0.78rem' }} onClick={() => setActiveTab('reports')}>
              View Analytics <ArrowRight size={14} />
            </button>
          </div>

          <div className="chart-bar-container" style={{ height: '220px' }}>
            <div className="bar-column"><div className="bar-fill" style={{ height: '50%' }}></div><span className="bar-label">M</span></div>
            <div className="bar-column"><div className="bar-fill" style={{ height: '65%' }}></div><span className="bar-label">T</span></div>
            <div className="bar-column"><div className="bar-fill" style={{ height: '40%' }}></div><span className="bar-label">W</span></div>
            <div className="bar-column"><div className="bar-fill" style={{ height: '80%' }}></div><span className="bar-label">T</span></div>
            <div className="bar-column"><div className="bar-fill" style={{ height: '95%', background: '#dc2626' }}></div><span className="bar-label" style={{ color: '#dc2626', fontWeight: 800 }}>F</span></div>
            <div className="bar-column"><div className="bar-fill" style={{ height: '70%' }}></div><span className="bar-label">S</span></div>
            <div className="bar-column"><div className="bar-fill" style={{ height: '85%' }}></div><span className="bar-label">S</span></div>
          </div>
        </div>
      </div>
    </div>
  );
}
