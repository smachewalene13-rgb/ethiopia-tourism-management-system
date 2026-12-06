import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authApi } from '../api/authApi';
import { useLanguage } from '../context/LanguageContext';

export default function ResetPassword() {
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await authApi.resetPassword({ token, new_password: newPassword });
      setSuccess(res.message || 'Password reset successfully!');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(
        err.response?.data?.errors?.[0]?.msg ||
          err.response?.data?.message ||
          'Password reset failed'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <div className="auth-wrap card">
        <div className="card-body">
          <h2 style={{ marginTop: 0, color: 'var(--navy)' }}>{t('auth.resetTitle')}</h2>
          <p style={{ color: 'var(--muted)', marginTop: 0 }}>{t('auth.resetSub')}</p>

          {error && <div className="alert alert-error">{error}</div>}
          {success && (
            <div className="alert alert-success">
              {success}{' '}
              <Link to="/login" style={{ textDecoration: 'underline', fontWeight: 700 }}>
                {t('auth.signInNow')}
              </Link>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="reset-token">
                {t('auth.resetToken')}
              </label>
              <input
                id="reset-token"
                className="form-control"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reset-pw">
                {t('auth.newPassword')}
              </label>
              <input
                id="reset-pw"
                type="password"
                minLength={8}
                className="form-control"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reset-confirm">
                {t('auth.confirmPassword')}
              </label>
              <input
                id="reset-confirm"
                type="password"
                minLength={8}
                className="form-control"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={loading}
            >
              {loading ? t('auth.resetting') : t('auth.resetBtn')}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
