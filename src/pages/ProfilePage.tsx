import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { DashboardLayout } from '../layouts/DashboardLayout.tsx';
import { api, extractErrorMessage } from '../services/api.ts';
import { Department } from '../types/meetcom.ts';

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [department, setDepartment] = useState(user?.department || 'General');
  const [position, setPosition] = useState(user?.position || '');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get('/departments')
      .then((res) => setDepartments(res.data.departments || []))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccess(null);
    setError(null);
    try {
      const payload: Record<string, string> = {
        fullName,
        department,
        position,
      };
      if (newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }
      const { data } = await api.put('/auth/profile', payload);
      setSuccess(data.message || 'Profile updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      await refreshUser();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="page-header">
        <div>
          <h1 className="page-heading">My Profile</h1>
          <p className="page-subheading">
            Manage your employee directory details and account security.
          </p>
        </div>
      </div>

      <section className="card" style={{ maxWidth: '720px' }}>
        <div className="card-header">
          <div>
            <h2 className="card-title">{user?.fullName}</h2>
            <p className="card-subtitle">
              {user?.email} · Username: <span className="mono">{user?.username}</span> · Role: {user?.role}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {success && (
              <div className="alert alert-success">
                <CheckCircle2 size={18} />
                <span>{success}</span>
              </div>
            )}
            {error && (
              <div className="alert alert-error">
                <AlertCircle size={18} />
                <span>{error}</span>
              </div>
            )}

            <div className="form-grid">
              <div className="form-field">
                <label className="form-label" htmlFor="prof-name">Full Name</label>
                <input
                  id="prof-name"
                  className="form-input"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="prof-dept">Department</label>
                <select
                  id="prof-dept"
                  className="form-select"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                >
                  {departments.length === 0 && <option value={department}>{department}</option>}
                  {departments.map((d) => (
                    <option key={d.id} value={d.departmentName}>
                      {d.departmentName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field full">
                <label className="form-label" htmlFor="prof-pos">Job Position / Title</label>
                <input
                  id="prof-pos"
                  className="form-input"
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="prof-cur-pw">Current Password</label>
                <input
                  id="prof-cur-pw"
                  type="password"
                  className="form-input"
                  placeholder="Required only if changing password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="prof-new-pw">New Password</label>
                <input
                  id="prof-new-pw"
                  type="password"
                  className="form-input"
                  placeholder="Minimum 8 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Profile Changes'}
              </button>
            </div>
          </div>
        </form>
      </section>
    </DashboardLayout>
  );
}
