import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Plus } from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout.tsx';
import { api, extractErrorMessage } from '../services/api.ts';
import { Department, WorkspaceSettings } from '../types/meetcom.ts';

export function AdminSettingsPage() {
  const [settings, setSettings] = useState<WorkspaceSettings>({
    companyName: 'MEETCOM Enterprise',
    timezone: 'Africa/Kigali',
    workingHoursStart: '07:00',
    workingHoursEnd: '20:00',
    maxBookingDurationMinutes: 480,
    allowBackToBackBookings: true,
    autoConfirmBookings: true,
    emailNotificationsEnabled: false,
  });

  const [departments, setDepartments] = useState<Department[]>([]);
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptDesc, setNewDeptDesc] = useState('');

  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.get('/settings'), api.get('/departments')])
      .then(([sRes, dRes]) => {
        if (sRes.data.settings) setSettings(sRes.data.settings);
        setDepartments(dRes.data.departments || []);
      })
      .catch((err) => setError(extractErrorMessage(err, 'Failed to load settings.')));
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg(null);
    setError(null);
    try {
      const { data } = await api.put('/settings', settings);
      setSettings(data.settings);
      setSuccessMsg(data.message || 'Settings saved.');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save workspace settings.'));
    } finally {
      setSaving(false);
    }
  };

  const handleAddDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeptName.trim()) return;
    setError(null);
    setSuccessMsg(null);
    try {
      const { data } = await api.post('/departments', {
        departmentName: newDeptName.trim(),
        description: newDeptDesc.trim(),
      });
      setDepartments((prev) => [...prev, data.department]);
      setNewDeptName('');
      setNewDeptDesc('');
      setSuccessMsg(`Department "${data.department.departmentName}" added.`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to add department.'));
    }
  };

  return (
    <DashboardLayout>
      <div className="page-header">
        <div>
          <h1 className="page-heading">Workspace Settings</h1>
          <p className="page-subheading">
            Configure scheduling policies, operating hours, and company departments.
          </p>
        </div>
      </div>

      {successMsg && (
        <div className="alert alert-success">
          <CheckCircle2 size={18} />
          <span>{successMsg}</span>
        </div>
      )}
      {error && (
        <div className="alert alert-error">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="split-layout">
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Scheduling Policy & Timezone</h2>
          </div>
          <form onSubmit={handleSaveSettings}>
            <div className="card-body form-grid">
              <div className="form-field full">
                <label className="form-label" htmlFor="set-company">Organization Name</label>
                <input
                  id="set-company"
                  className="form-input"
                  value={settings.companyName}
                  onChange={(e) => setSettings({ ...settings, companyName: e.target.value })}
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="set-tz">Company Timezone</label>
                <input id="set-tz" className="form-input" value={settings.timezone} disabled />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="set-dur">Max Duration (minutes)</label>
                <input
                  id="set-dur"
                  type="number"
                  min={30}
                  max={720}
                  className="form-input"
                  value={settings.maxBookingDurationMinutes}
                  onChange={(e) => setSettings({ ...settings, maxBookingDurationMinutes: Number(e.target.value) })}
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="set-start">Operating Hours Start</label>
                <input
                  id="set-start"
                  type="time"
                  className="form-input"
                  value={settings.workingHoursStart}
                  onChange={(e) => setSettings({ ...settings, workingHoursStart: e.target.value })}
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="set-end">Operating Hours End</label>
                <input
                  id="set-end"
                  type="time"
                  className="form-input"
                  value={settings.workingHoursEnd}
                  onChange={(e) => setSettings({ ...settings, workingHoursEnd: e.target.value })}
                />
              </div>

              <div className="form-field full" style={{ flexDirection: 'row', alignItems: 'center', gap: '10px' }}>
                <input
                  id="set-b2b"
                  type="checkbox"
                  checked={settings.allowBackToBackBookings}
                  onChange={(e) => setSettings({ ...settings, allowBackToBackBookings: e.target.checked })}
                />
                <label htmlFor="set-b2b" className="form-label">Allow back-to-back reservations (e.g., 10:00–11:00 and 11:00–12:00)</label>
              </div>

              <div className="form-field full" style={{ flexDirection: 'row', alignItems: 'center', gap: '10px' }}>
                <input
                  id="set-auto"
                  type="checkbox"
                  checked={settings.autoConfirmBookings}
                  onChange={(e) => setSettings({ ...settings, autoConfirmBookings: e.target.checked })}
                />
                <label htmlFor="set-auto" className="form-label">Automatically confirm valid non-conflicting reservations</label>
              </div>

              <div className="form-field full" style={{ alignItems: 'flex-end' }}>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Configuration'}
                </button>
              </div>
            </div>
          </form>
        </section>

        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Departments</h2>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <form onSubmit={handleAddDepartment} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <input
                className="form-input"
                placeholder="New department name..."
                value={newDeptName}
                onChange={(e) => setNewDeptName(e.target.value)}
                required
              />
              <input
                className="form-input"
                placeholder="Description (optional)"
                value={newDeptDesc}
                onChange={(e) => setNewDeptDesc(e.target.value)}
              />
              <button type="submit" className="btn btn-navy btn-sm" style={{ alignSelf: 'flex-start' }}>
                <Plus size={14} />
                Add Department
              </button>
            </form>

            <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {departments.map((d) => (
                <div key={d.id} style={{ paddingBottom: '8px', borderBottom: '1px solid var(--color-border)' }}>
                  <div style={{ fontWeight: 600, fontSize: '13.5px' }}>{d.departmentName}</div>
                  {d.description && (
                    <div style={{ fontSize: '12.5px', color: 'var(--color-text-secondary)' }}>{d.description}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}
