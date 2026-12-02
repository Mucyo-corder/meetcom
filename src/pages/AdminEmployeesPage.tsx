import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Edit3, Plus, Power, X } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { DashboardLayout } from '../layouts/DashboardLayout.tsx';
import { api, extractErrorMessage } from '../services/api.ts';
import { Department, User, UserRole } from '../types/meetcom.ts';

export function AdminEmployeesPage() {
  const { user: currentUser } = useAuth();
  const [employees, setEmployees] = useState<User[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [department, setDepartment] = useState('Engineering');
  const [position, setPosition] = useState('Team Member');
  const [role, setRole] = useState<UserRole>('RECEPTIONIST');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [uRes, dRes] = await Promise.all([api.get('/users'), api.get('/departments')]);
      setEmployees(uRes.data.users || []);
      setDepartments(dRes.data.departments || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load employees.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setFullName('');
    setUsername('');
    setEmail('');
    setPassword('');
    setDepartment(departments[0]?.departmentName || 'Engineering');
    setPosition('Team Member');
    setRole('RECEPTIONIST');
    setModalOpen(true);
  };

  const openEdit = (emp: User) => {
    setEditing(emp);
    setFullName(emp.fullName);
    setUsername(emp.username);
    setEmail(emp.email);
    setPassword('');
    setDepartment(emp.department);
    setPosition(emp.position);
    setRole(emp.role);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await api.put(`/users/${editing.id}`, {
          fullName,
          department,
          position,
          role,
          newPassword: password || undefined,
        });
        setSuccessMsg(`Updated account for ${fullName}.`);
      } else {
        await api.post('/users', {
          fullName,
          username,
          email,
          password,
          department,
          position,
          role,
        });
        setSuccessMsg(`Created ${role} account for ${fullName}.`);
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to save employee account.'));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (emp: User) => {
    setError(null);
    try {
      await api.put(`/users/${emp.id}`, { isActive: !emp.isActive });
      setSuccessMsg(`${emp.fullName} ${emp.isActive ? 'deactivated' : 'reactivated'}.`);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update account status.'));
    }
  };

  return (
    <DashboardLayout>
      <div className="page-header">
        <div>
          <h1 className="page-heading">Manage Employees</h1>
          <p className="page-subheading">
            Provision employee accounts, assign roles, and manage departmental access.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} />
          Create Employee Account
        </button>
      </div>

      {successMsg && (
        <div className="alert alert-success">
          <CheckCircle2 size={18} />
          <span>{successMsg}</span>
        </div>
      )}
      {error && <div className="alert alert-error">{error}</div>}

      <section className="card">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Username</th>
                <th>Department</th>
                <th>Position</th>
                <th>Role</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ padding: '24px', textAlign: 'center' }}>Loading employee directory...</td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{emp.fullName}</div>
                      <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>{emp.email}</div>
                    </td>
                    <td className="mono">{emp.username}</td>
                    <td>{emp.department}</td>
                    <td>{emp.position}</td>
                    <td style={{ fontWeight: 600 }}>{emp.role}</td>
                    <td><StatusBadge status={emp.isActive ? 'ACTIVE' : 'INACTIVE'} /></td>
                    <td>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEdit(emp)}>
                          <Edit3 size={14} />
                          Edit
                        </button>
                        {emp.id !== currentUser?.id && (
                          <button
                            type="button"
                            className={`btn btn-sm ${emp.isActive ? 'btn-danger' : 'btn-navy'}`}
                            onClick={() => toggleActive(emp)}
                          >
                            <Power size={14} />
                            {emp.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel">
            <div className="modal-header">
              <h2 className="card-title" style={{ fontSize: '18px' }}>
                {editing ? `Edit Account · ${editing.fullName}` : 'Create Employee Account'}
              </h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body form-grid">
                <div className="form-field">
                  <label className="form-label" htmlFor="emp-name">Full Name *</label>
                  <input id="emp-name" className="form-input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="emp-user">Username *</label>
                  <input id="emp-user" className="form-input" value={username} onChange={(e) => setUsername(e.target.value)} disabled={Boolean(editing)} required />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="emp-email">Corporate Email *</label>
                  <input id="emp-email" type="email" className="form-input" value={email} onChange={(e) => setEmail(e.target.value)} disabled={Boolean(editing)} required />
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="emp-role">Role *</label>
                  <select id="emp-role" className="form-select" value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
                    <option value="RECEPTIONIST">RECEPTIONIST</option>
                    <option value="LEADER">LEADER</option>
                    <option value="ADMINISTRATOR">ADMINISTRATOR</option>
                  </select>
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="emp-dept">Department</label>
                  <select id="emp-dept" className="form-select" value={department} onChange={(e) => setDepartment(e.target.value)}>
                    {departments.map((d) => (
                      <option key={d.id} value={d.departmentName}>{d.departmentName}</option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label className="form-label" htmlFor="emp-pos">Position</label>
                  <input id="emp-pos" className="form-input" value={position} onChange={(e) => setPosition(e.target.value)} />
                </div>
                <div className="form-field full">
                  <label className="form-label" htmlFor="emp-pass">
                    {editing ? 'Reset Password (optional, min 8 chars)' : 'Initial Password * (min 8 chars)'}
                  </label>
                  <input
                    id="emp-pass"
                    type="password"
                    className="form-input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required={!editing}
                    minLength={password ? 8 : undefined}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Save Account' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
