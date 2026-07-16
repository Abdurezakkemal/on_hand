import { useState } from 'react';
import { useRouter } from 'next/router';
import { saveAuth } from '../lib/useAuth';

export default function Login() {
  const router = useRouter();
  const [email, setEmail]         = useState('');
  const [password, setPassword]   = useState('');
  const [error, setError]         = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res  = await fetch('/api/auth/login', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Login failed'); return; }
      saveAuth(data.token, data.user);
      router.push(data.user.role === 'provider' ? '/profile' : '/');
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
        <h1>Welcome back</h1>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>
          {error && <p className="error-text">⚠ {error}</p>}
          <button className="btn" type="submit" disabled={submitting} style={{ width: '100%', marginTop: 4 }}>
            {submitting ? 'Logging in…' : 'Log In'}
          </button>
        </form>
        <p className="muted" style={{ marginTop: 'var(--space-4)', textAlign: 'center' }}>
          Don&apos;t have an account?{' '}
          <a href="/register" style={{ color: 'var(--color-accent)' }}>Sign up</a>
        </p>
      </div>
    </div>
  );
}
