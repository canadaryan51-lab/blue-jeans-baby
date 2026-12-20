import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Heart,
  Loader2,
  LockKeyhole,
  LogIn,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import type { AdminSession } from '../../shared/types';
import { api } from '../../lib/api';
import { Logo } from '../../components/Logo';

type AdminLoginProps = {
  onSuccess: (session: AdminSession) => void;
  initialNotice?: string;
};

export function AdminLogin({ onSuccess, initialNotice = '' }: AdminLoginProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(initialNotice);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const session = await api.admin.login(username, password);
      onSuccess(session);
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'We could not sign you in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-art">
          <span className="login-art-heart" aria-hidden="true">
            <Heart size={84} />
          </span>
          <span className="login-art-sparkle" aria-hidden="true">
            <Sparkles size={30} />
          </span>
          <div className="login-art-brand">
            <Logo size="lg" />
            <p className="login-art-kicker">Blue Jeans Baby</p>
            <h2>Run your denim rack with love.</h2>
            <p>Everything you need to keep the shop fresh, cute, and up to date.</p>
          </div>
          <ul className="login-art-list">
            <li>
              <Sparkles size={16} aria-hidden="true" />
              Add new arrivals in a minute
            </li>
            <li>
              <ShieldCheck size={16} aria-hidden="true" />
              Approve reservation requests
            </li>
            <li>
              <Heart size={16} aria-hidden="true" />
              Update social links anytime
            </li>
          </ul>
        </div>

        <div className="login-form-wrap">
          <Link to="/" className="back-link">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to the store
          </Link>

          <div className="login-heading">
            <span className="login-lock">
              <LockKeyhole size={22} aria-hidden="true" />
            </span>
            <p className="eyebrow">Shop manager</p>
            <h1>Welcome back, admin.</h1>
            <p>Sign in to add products, check requests, and update your store.</p>
          </div>

          <form className="login-form" onSubmit={handleSubmit}>
            <div className="form-field">
              <label htmlFor="admin-username">Username</label>
              <div className="input-with-icon">
                <User size={17} aria-hidden="true" />
                <input
                  id="admin-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  placeholder="Your admin username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  required
                  autoFocus
                />
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="admin-password">Password</label>
              <div className="input-with-icon">
                <LockKeyhole size={17} aria-hidden="true" />
                <input
                  id="admin-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Your admin password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="form-alert" role="alert">
                <AlertCircle size={16} aria-hidden="true" />
                {error}
              </div>
            )}

            <button type="submit" className="btn btn--primary btn--lg btn--full" disabled={submitting}>
              {submitting ? (
                <Loader2 size={18} className="spin" aria-hidden="true" />
              ) : (
                <LogIn size={18} aria-hidden="true" />
              )}
              {submitting ? 'Signing you in…' : 'Sign in to the shop room'}
            </button>
          </form>

          <p className="login-help">
            Use the admin username and password from your <code>.env</code> file.
          </p>
        </div>
      </div>
    </div>
  );
}
