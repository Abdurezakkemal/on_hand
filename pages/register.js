import { useState } from 'react';
import { useRouter } from 'next/router';
import { saveAuth } from '../lib/useAuth';

export default function Register() {
  const router = useRouter();
  const [name, setName]           = useState('');
  const [email, setEmail]         = useState('');
  const [password, setPassword]   = useState('');
  const [role, setRole]           = useState('customer');
  const [phone, setPhone]         = useState('');
  const [error, setError]         = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res  = await fetch('/api/auth/register', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ name, email, password, role, phone: phone.trim() }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Registration failed'); return; }
      saveAuth(data.token, data.user);
      router.push(role === 'provider' ? '/profile' : '/');
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <span style={{ fontWeight: 800, fontSize: 15 }}>Home Service Directory</span>
        </div>
        <h1>Create an account</h1>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="reg-name">Full name</label>
            <input
              id="reg-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jane Smith"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="reg-email">Email</label>
            <input
              id="reg-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="reg-password">Password</label>
            <input
              id="reg-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              minLength={6}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="reg-role">I am a…</label>
            <select id="reg-role" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="customer">Customer (looking for services)</option>
              <option value="provider">Provider (offering services)</option>
            </select>
          </div>
          {/* Fix 8: optional phone — shared with the other party only once a request is accepted */}
          <div className="form-group">
            <label htmlFor="reg-phone">Phone number <span className="muted">(optional)</span></label>
            <input
              id="reg-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. (555) 123-4567"
            />
            <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
              Only shared with the other party once a request is accepted.
            </p>
          </div>
          {error && <p className="error-text">⚠ {error}</p>}
          <button className="btn" type="submit" disabled={submitting} style={{ width: '100%', marginTop: 4 }}>
            {submitting ? 'Creating account…' : 'Sign Up'}
          </button>
        </form>
        <p className="muted" style={{ marginTop: 'var(--space-4)', textAlign: 'center' }}>
          Already have an account?{' '}
          <a href="/login" style={{ color: 'var(--color-accent)' }}>Log in</a>
        </p>
      </div>
    </div>
  );
}
