import React, { useEffect, useMemo, useState } from 'react';
import { MapPin, Percent, IndianRupee, Plus, Search, Trash2, Save, Pencil, X } from 'lucide-react';
import adminApi from '../services/api';
import ConfirmModal from './ConfirmModal';

const EXAMPLE_BAGS = 100;
const EXAMPLE_PRICE = 400;

export default function CitiesPanel() {
  const [cities, setCities] = useState([]);
  const [agents, setAgents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [newCityName, setNewCityName] = useState('');
  const [newCityAliases, setNewCityAliases] = useState('');
  const [message, setMessage] = useState(null); // { type: 'success' | 'error', text }
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [editCity, setEditCity] = useState(null); // { id, name, state, aliases }
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [commissionType, setCommissionType] = useState('percent');
  const [commissionValue, setCommissionValue] = useState('2');
  const [savedCommission, setSavedCommission] = useState(null);
  const [isSavingCommission, setIsSavingCommission] = useState(false);

  const showMessage = (type, text) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  useEffect(() => {
    Promise.all([adminApi.getCities(), adminApi.getCommissionSettings(), adminApi.getAgents()]).then(
      ([cityRes, commRes, agentRes]) => {
        if (cityRes?.success && Array.isArray(cityRes.data)) setCities(cityRes.data);
        if (commRes?.success && commRes.data) {
          setCommissionType(commRes.data.type);
          setCommissionValue(String(commRes.data.value));
          setSavedCommission(commRes.data);
        }
        if (agentRes?.success && Array.isArray(agentRes.data)) setAgents(agentRes.data);
        setIsLoading(false);
      }
    );
  }, []);

  // City -> its agents, earliest-created first (that one receives the city's orders)
  const agentsByCity = useMemo(() => {
    const map = {};
    [...agents]
      .sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0))
      .forEach((a) => {
        const key = (a.city || '').toLowerCase();
        if (!key) return;
        (map[key] = map[key] || []).push(a);
      });
    return map;
  }, [agents]);

  const visibleCities = cities.filter((c) => {
    const q = search.trim().toLowerCase();
    return !q || c.name.toLowerCase().includes(q) || (c.aliases || []).some((a) => a.toLowerCase().includes(q));
  });
  const activeCount = cities.filter((c) => c.active).length;

  // Commission preview for an example order
  const numericValue = Number(commissionValue);
  const exampleTotal = EXAMPLE_BAGS * EXAMPLE_PRICE;
  const exampleCommission = Number.isFinite(numericValue)
    ? commissionType === 'percent'
      ? (exampleTotal * numericValue) / 100
      : EXAMPLE_BAGS * numericValue
    : 0;
  const isCommissionDirty =
    !savedCommission || savedCommission.type !== commissionType || String(savedCommission.value) !== String(commissionValue);

  const handleSaveCommission = async () => {
    if (!Number.isFinite(numericValue) || numericValue < 0) {
      showMessage('error', 'Enter a commission value of 0 or more.');
      return;
    }
    setIsSavingCommission(true);
    const res = await adminApi.updateCommissionSettings({ type: commissionType, value: numericValue });
    setIsSavingCommission(false);
    if (res?.success) {
      setSavedCommission(res.data);
      showMessage('success', 'Commission rule saved. It applies to new orders.');
    } else {
      showMessage('error', res?.message || 'Could not save commission settings.');
    }
  };

  const handleAddCity = async (e) => {
    e.preventDefault();
    if (!newCityName.trim()) return;
    const res = await adminApi.createCity({
      name: newCityName.trim(),
      aliases: newCityAliases.split(',').map((a) => a.trim()).filter(Boolean),
    });
    if (res?.success) {
      setCities((prev) => [...prev, res.data].sort((a, b) => a.name.localeCompare(b.name)));
      setNewCityName('');
      setNewCityAliases('');
      showMessage('success', `${res.data.name} added. Customers can now choose it at checkout.`);
    } else {
      showMessage('error', res?.message || 'Could not add city.');
    }
  };

  const handleToggleCity = async (city) => {
    const res = await adminApi.updateCity(city.id, { active: !city.active });
    if (res?.success) {
      setCities((prev) => prev.map((c) => (c.id === city.id ? res.data : c)));
    } else {
      showMessage('error', res?.message || 'Could not update city.');
    }
  };

  const openEdit = (city) =>
    setEditCity({ id: city.id, name: city.name, state: city.state || 'Tamil Nadu', aliases: (city.aliases || []).join(', ') });

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editCity.name.trim()) return;
    setIsSavingEdit(true);
    try {
      const res = await adminApi.updateCity(editCity.id, {
        name: editCity.name.trim(),
        state: editCity.state.trim(),
        aliases: editCity.aliases.split(',').map((a) => a.trim()).filter(Boolean),
      });
      if (res?.success) {
        setCities((prev) => prev.map((c) => (c.id === editCity.id ? res.data : c)));
        // Agents assigned to a renamed city follow the new name
        adminApi.getAgents().then((r) => r?.success && Array.isArray(r.data) && setAgents(r.data));
        showMessage('success', `${res.data.name} updated.`);
        setEditCity(null);
      } else {
        showMessage('error', res?.message || 'Could not update city.');
      }
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeleteCity = (city) => {
    setConfirmDialog({
      title: `Are you sure you want to delete ${city.name}?`,
      itemName: city.name,
      confirmText: 'Yes',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmDialog(null);
        try {
          const res = await adminApi.deleteCity(city.id);
          if (res?.success) {
            setCities((prev) => prev.filter((c) => c.id !== city.id));
            showMessage('success', `${city.name} deleted.`);
          } else {
            showMessage('error', res?.message || 'Could not delete city.');
          }
        } catch (err) {
          console.error('Delete city error:', err);
        }
      }
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {message && (
        <div
          role="status"
          style={{
            padding: '12px 16px',
            borderRadius: '10px',
            fontSize: '0.88rem',
            fontWeight: 600,
            background: message.type === 'success' ? '#f0fdf4' : '#fef2f2',
            color: message.type === 'success' ? '#166534' : '#991b1b',
            border: `1px solid ${message.type === 'success' ? '#bbf7d0' : '#fecaca'}`,
          }}
        >
          {message.text}
        </div>
      )}

      {/* Commission settings */}
      <div className="web-card">
        <div className="web-card-header">
          <div>
            <div className="web-card-title">Agent Commission</div>
            <div className="web-card-subtitle">
              Earned by the agent assigned to the customer&apos;s delivery city on every new order
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '20px', alignItems: 'start' }}>
          <div>
            <div className="web-form-label" style={{ marginBottom: '8px' }}>Commission type</div>
            <div style={{ display: 'flex', gap: '10px', marginBottom: '16px' }}>
              {[
                { id: 'percent', label: '% of order value', Icon: Percent },
                { id: 'per_bag', label: 'Fixed ₹ per bag', Icon: IndianRupee },
              ].map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCommissionType(id)}
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    height: '44px',
                    borderRadius: '10px',
                    cursor: 'pointer',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    border: commissionType === id ? '1.5px solid #dc2626' : '1px solid #e2e8f0',
                    background: commissionType === id ? '#fef2f2' : '#ffffff',
                    color: commissionType === id ? '#b91c1c' : '#334155',
                  }}
                >
                  <Icon size={16} />
                  {label}
                </button>
              ))}
            </div>

            <div className="web-form-group">
              <label className="web-form-label" htmlFor="commission-value">
                {commissionType === 'percent' ? 'Percentage (%)' : 'Amount per bag (₹)'}
              </label>
              <input
                id="commission-value"
                type="number"
                min="0"
                step={commissionType === 'percent' ? '0.1' : '0.5'}
                className="web-form-input"
                value={commissionValue}
                onChange={(e) => setCommissionValue(e.target.value)}
              />
            </div>

            <button
              type="button"
              className="btn-quick-action"
              onClick={handleSaveCommission}
              disabled={isSavingCommission || !isCommissionDirty}
              style={{ opacity: isSavingCommission || !isCommissionDirty ? 0.6 : 1 }}
            >
              <Save size={16} />
              <span>{isSavingCommission ? 'Saving...' : 'Save Commission Rule'}</span>
            </button>
          </div>

          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px' }}>
            <div className="web-form-label" style={{ marginBottom: '10px' }}>Example</div>
            <div style={{ fontSize: '0.88rem', color: '#475569', lineHeight: 1.7 }}>
              Order of {EXAMPLE_BAGS} bags × ₹{EXAMPLE_PRICE} = <strong>₹{exampleTotal.toLocaleString('en-IN')}</strong>
              <br />
              Agent earns{' '}
              <strong style={{ color: '#047857', fontSize: '1rem' }}>
                ₹{exampleCommission.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </strong>
              {commissionType === 'percent' ? ` (${commissionValue || 0}%)` : ` (₹${commissionValue || 0} × ${EXAMPLE_BAGS} bags)`}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '10px' }}>
              Changes apply to new orders only. Existing commissions keep the rate they were created with.
            </div>
          </div>
        </div>
      </div>

      {/* Cities */}
      <div className="web-card">
        <div className="web-card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <div className="web-card-title">Delivery Cities</div>
            <div className="web-card-subtitle">
              {activeCount} active of {cities.length}. Customers pick one at checkout, and agents are assigned to one.
            </div>
          </div>
          <div style={{ position: 'relative' }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input
              type="text"
              className="web-form-input"
              placeholder="Search cities"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ paddingLeft: '36px', width: '220px' }}
            />
          </div>
        </div>

        <form onSubmit={handleAddCity} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '18px' }}>
          <input
            type="text"
            required
            className="web-form-input"
            placeholder="New city name (e.g. Bengaluru)"
            value={newCityName}
            onChange={(e) => setNewCityName(e.target.value)}
            style={{ flex: '2 1 220px' }}
          />
          <input
            type="text"
            className="web-form-input"
            placeholder="Other spellings, comma separated (optional)"
            value={newCityAliases}
            onChange={(e) => setNewCityAliases(e.target.value)}
            style={{ flex: '3 1 260px' }}
          />
          <button type="submit" className="btn-quick-action" style={{ height: '44px' }}>
            <Plus size={16} />
            <span>Add City</span>
          </button>
        </form>

        <div className="table-responsive">
          <table className="web-table">
            <thead>
              <tr>
                <th>S.No</th>
                <th>Location</th>
                <th>City</th>
                <th>Agent</th>
                <th>Income</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', color: '#64748b' }}>Loading cities...</td></tr>
              ) : visibleCities.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', color: '#64748b' }}>No cities match your search.</td></tr>
              ) : (
                visibleCities.map((city, index) => {
                  const cityAgents = agentsByCity[city.name.toLowerCase()] || [];
                  const income = Math.round(cityAgents.reduce((sum, a) => sum + (Number(a.totalEarned) || 0), 0));
                  return (
                    <tr key={city.id}>
                      <td style={{ color: '#64748b', fontWeight: 700 }}>{index + 1}</td>
                      <td style={{ color: '#475569' }}>{city.state || 'Tamil Nadu'}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}>
                          <MapPin size={15} style={{ color: '#dc2626' }} />
                          {city.name}
                        </div>
                        {(city.aliases || []).length > 0 && (
                          <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '2px', paddingLeft: '23px' }}>
                            Also: {city.aliases.join(', ')}
                          </div>
                        )}
                      </td>
                      <td>
                        {cityAgents.length > 0 ? (
                          <>
                            <span style={{ fontWeight: 700 }}>{cityAgents[0].fullName}</span>
                            {cityAgents.length > 1 && (
                              <div style={{ fontSize: '0.72rem', color: '#b45309', fontWeight: 600, marginTop: '2px' }}>
                                +{cityAgents.length - 1} more assigned. Only one agent per city; move the others in Field Agents.
                              </div>
                            )}
                          </>
                        ) : (
                          <span style={{ color: '#b45309', fontSize: '0.8rem', fontWeight: 600 }}>No agent</span>
                        )}
                      </td>
                      <td style={{ fontWeight: 800, color: income > 0 ? '#dc2626' : '#94a3b8' }}>
                        {'₹' + income.toLocaleString('en-IN')}
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => handleToggleCity(city)}
                          title={city.active ? 'Click to hide from checkout' : 'Click to show at checkout'}
                          style={{
                            padding: '4px 12px',
                            borderRadius: '999px',
                            border: 'none',
                            cursor: 'pointer',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            background: city.active ? '#dcfce7' : '#f1f5f9',
                            color: city.active ? '#166534' : '#64748b',
                          }}
                        >
                          {city.active ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          onClick={() => openEdit(city)}
                          title="Edit city"
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#2563eb', padding: '4px', marginRight: '4px' }}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCity(city)}
                          title="Delete city"
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: '4px' }}
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      {editCity && (
        <div
          onClick={() => setEditCity(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveEdit}
            className="web-card"
            style={{ width: '100%', maxWidth: '440px', padding: '22px' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 className="web-card-title" style={{ margin: 0 }}>Edit City</h3>
              <button type="button" onClick={() => setEditCity(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}>
                <X size={18} />
              </button>
            </div>
            <label className="web-form-label">City name *</label>
            <input
              required
              autoFocus
              className="web-form-input"
              value={editCity.name}
              onChange={(e) => setEditCity({ ...editCity, name: e.target.value })}
              style={{ width: '100%', marginBottom: '12px' }}
            />
            <label className="web-form-label">Location (state)</label>
            <input
              className="web-form-input"
              value={editCity.state}
              onChange={(e) => setEditCity({ ...editCity, state: e.target.value })}
              style={{ width: '100%', marginBottom: '12px' }}
            />
            <label className="web-form-label">Other spellings (comma separated)</label>
            <input
              className="web-form-input"
              value={editCity.aliases}
              onChange={(e) => setEditCity({ ...editCity, aliases: e.target.value })}
              style={{ width: '100%', marginBottom: '18px' }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button type="button" onClick={() => setEditCity(null)} style={{ padding: '9px 16px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', fontWeight: 700 }}>
                Cancel
              </button>
              <button type="submit" className="btn-quick-action" disabled={isSavingEdit}>
                <Save size={15} />
                <span>{isSavingEdit ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Centered Confirmation Modal */}
      {confirmDialog && (
        <ConfirmModal
          isOpen={!!confirmDialog}
          title={confirmDialog.title}
          message={confirmDialog.message}
          itemName={confirmDialog.itemName}
          confirmText={confirmDialog.confirmText}
          variant={confirmDialog.variant || 'danger'}
          onConfirm={confirmDialog.onConfirm}
          onClose={() => setConfirmDialog(null)}
        />
      )}
    </div>
  );
}
