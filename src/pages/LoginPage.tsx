import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Lock, Mail, ShieldCheck } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { MeetcomLogo } from '../components/MeetcomLogo.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { api, extractErrorMessage } from '../services/api.ts';

export function LoginPage() {
  const { user, loading, loginWithCredentials, loginWithGoogle, sessionExpiredMessage } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Password reset state
  const [showReset, setShowReset] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [resetSubmitting, setResetSubmitting] = useState(false);

  if (!loading && user) {
    return <Navigate to={user.role === 'ADMINISTRATOR' ? '/admin' : user.role === 'LEADER' ? '/management' : '/dashboard'} replace />;
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await loginWithCredentials(identifier, password);
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Invalid username/email or password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleSubmitting(true);
    try {
      await loginWithGoogle();
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Google sign-in failed.');
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetMessage(null);
    setResetSubmitting(true);
    try {
      const { data } = await api.post('/auth/password-reset-request', { email: resetEmail });
      setResetMessage(data.message);
    } catch (err) {
      setResetMessage(extractErrorMessage(err, 'Unable to process reset request.'));
    } finally {
      setResetSubmitting(false);
    }
  };

  const fillCredential = (email: string, pass: string) => {
    setIdentifier(email);
    setPassword(pass);
    setError(null);
  };

  return (
    <div className="auth-page">
      <section className="auth-hero">
        <div>
          <MeetcomLogo variant="light" showTagline />
        </div>

        <div style={{ maxWidth: '480px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <h1 style={{ fontSize: '36px', lineHeight: 1.18, color: '#FFFFFF', fontWeight: 700 }}>
            Enterprise meeting room scheduling with zero booking conflicts.
          </h1>
          <p style={{ fontSize: '15.5px', lineHeight: 1.65, color: 'rgba(255,255,255,0.78)' }}>
            Reserve conference rooms, inspect real-time room occupancy across floors, and coordinate company schedules in Africa/Kigali time.
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '16px',
              paddingTop: '16px',
              borderTop: '1px solid rgba(255,255,255,0.14)',
            }}
          >
            <div>
              <div style={{ fontSize: '13.5px', fontWeight: 600, color: '#FFFFFF' }}>
                Double-Layer Conflict Lock
              </div>
              <div style={{ fontSize: '12.5px', color: 'rgba(255,255,255,0.68)', marginTop: '3px' }}>
                Transactional API checks backed by PostgreSQL range exclusion constraints.
              </div>
            </div>
            <div>
              <div style={{ fontSize: '13.5px', fontWeight: 600, color: '#FFFFFF' }}>
                Role-Scoped Governance
              </div>
              <div style={{ fontSize: '12.5px', color: 'rgba(255,255,255,0.68)', marginTop: '3px' }}>
                Dedicated workflows for Receptionists, Leaders, and Administrators.
              </div>
            </div>
          </div>
        </div>

        <div style={{ fontSize: '12.5px', color: 'rgba(255,255,255,0.58)' }}>
          MEETCOM Workplace Platform · Timezone: Africa/Kigali (CAT)
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <div>
            <MeetcomLogo variant="dark" showTagline />
            <h2 style={{ fontSize: '21px', fontWeight: 700, marginTop: '20px', color: 'var(--color-navy)' }}>
              {showReset ? 'Reset Account Password' : 'Sign in to your workspace'}
            </h2>
            <p style={{ fontSize: '13.5px', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
              {showReset
                ? 'Submit a password reset request to your workplace administrator.'
                : 'Use your corporate username, email, or Google Workspace account.'}
            </p>
          </div>

          {sessionExpiredMessage && (
            <div className="alert alert-warning" role="alert">
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>{sessionExpiredMessage}</span>
            </div>
          )}

          {error && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          {!showReset ? (
            <>
              <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div className="form-field">
                  <label className="form-label" htmlFor="login-identifier">
                    Email or Username
                  </label>
                  <div style={{ position: 'relative' }}>
                    <Mail
                      size={16}
                      style={{
                        position: 'absolute',
                        left: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: 'var(--color-text-secondary)',
                      }}
                    />
                    <input
                      id="login-identifier"
                      type="text"
                      className="form-input"
                      style={{ paddingLeft: '36px' }}
                      placeholder="name@meetcom.rw or username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="form-field">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label className="form-label" htmlFor="login-password">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setShowReset(true);
                        setResetMessage(null);
                      }}
                      style={{
                        border: 'none',
                        background: 'none',
                        padding: 0,
                        fontSize: '12.5px',
                        fontWeight: 600,
                        color: 'var(--color-blue)',
                        cursor: 'pointer',
                      }}
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div style={{ position: 'relative' }}>
                    <Lock
                      size={16}
                      style={{
                        position: 'absolute',
                        left: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: 'var(--color-text-secondary)',
                      }}
                    />
                    <input
                      id="login-password"
                      type="password"
                      className="form-input"
                      style={{ paddingLeft: '36px' }}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <button type="submit" className="btn btn-navy" style={{ width: '100%' }} disabled={submitting}>
                  {submitting ? 'Signing in...' : 'Sign In'}
                </button>
              </form>

              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: 'var(--color-text-secondary)', fontSize: '12px' }}>
                <span style={{ flex: 1, height: '1px', backgroundColor: 'var(--color-border)' }} />
                <span>or</span>
                <span style={{ flex: 1, height: '1px', backgroundColor: 'var(--color-border)' }} />
              </div>

              <button
                type="button"
                className="btn btn-secondary"
                style={{ width: '100%' }}
                onClick={handleGoogleSignIn}
                disabled={googleSubmitting}
              >
                <ShieldCheck size={17} color="var(--color-blue)" />
                <span>{googleSubmitting ? 'Connecting to Google...' : 'Continue with Google'}</span>
              </button>

              <div
                style={{
                  borderTop: '1px solid var(--color-border)',
                  paddingTop: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text-secondary)' }}>
                  Seeded Role Accounts (Click to populate)
                </span>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => fillCredential('grace.uwase@meetcom.rw', 'Employee@2026!')}
                  >
                    Receptionist
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => fillCredential('management@meetcom.rw', 'Manager@2026!')}
                  >
                    Leader
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => fillCredential('admin@meetcom.rw', 'Admin@2026!')}
                  >
                    Administrator
                  </button>
                </div>
              </div>
            </>
          ) : (
            <form onSubmit={handlePasswordReset} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {resetMessage && (
                <div className="alert alert-info">
                  <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
                  <span>{resetMessage}</span>
                </div>
              )}

              <div className="form-field">
                <label className="form-label" htmlFor="reset-email">Corporate Email</label>
                <input
                  id="reset-email"
                  type="email"
                  className="form-input"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="name@meetcom.rw"
                  required
                />
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ flex: 1 }}
                  onClick={() => setShowReset(false)}
                >
                  Back to Sign In
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  disabled={resetSubmitting}
                >
                  {resetSubmitting ? 'Submitting...' : 'Request Reset'}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
