import { useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../api/authApi';
import { useLanguage } from '../context/LanguageContext';

export default function ForgotPassword() {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResult(null);
    setLoading(true);
    try {
      const data = await authApi.forgotPassword(email);
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to process password reset request');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <div className="auth-wrap card">
        <div className="card-body">
          <h2 style={{ marginTop: 0, color: 'var(--navy)' }}>{t('auth.forgotTitle')}</h2>
          <p style={{ color: 'var(--muted)', marginTop: 0 }}>{t('auth.forgotSub')}</p>

          {error && <div className="alert alert-error">{error}</div>}
          {result && (
            <div className="alert alert-success">
              <div>{result.message}</div>
              {result.dev_reset_token && (
                <div style={{ marginTop: 10, fontSize: '0.85rem', wordBreak: 'break-all' }}>
                  <strong>{t('auth.devResetLink')}</strong>{' '}
                  <Link
                    to={`/reset-password?token=${result.dev_reset_token}`}
                    style={{ textDecoration: 'underline', fontWeight: 700 }}
                  >
                    {t('auth.clickToReset')}
                  </Link>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="forgot-email">
                {t('auth.email')}
              </label>
              <input
                id="forgot-email"
                type="email"
                className="form-control"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={loading}
            >
              {loading ? t('auth.sending') : t('auth.requestReset')}
            </button>
          </form>

          <p style={{ marginTop: 16, marginBottom: 0, fontSize: '0.9rem', color: 'var(--muted)' }}>
            <Link to="/login" style={{ color: 'var(--teal)', fontWeight: 600 }}>
              {t('auth.backToSignIn')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
