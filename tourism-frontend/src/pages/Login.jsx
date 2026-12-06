import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import GoogleSignInButton from '../components/GoogleSignInButton';

export default function Login() {
  const { login } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);
      if (user.role === 'admin') navigate('/admin');
      else if (user.role === 'guide') navigate('/guide');
      else navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <div className="auth-wrap card">
        <div className="card-body">
          <h2 style={{ marginTop: 0, color: 'var(--navy)' }}>{t('auth.welcomeBack')}</h2>
          <p style={{ color: 'var(--muted)', marginTop: 0 }}>{t('auth.loginSub')}</p>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="login-email">
                {t('auth.email')}
              </label>
              <input
                id="login-email"
                type="email"
                className="form-control"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>

            <div className="form-group">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 6,
                }}
              >
                <label className="form-label" htmlFor="login-password" style={{ marginBottom: 0 }}>
                  {t('auth.password')}
                </label>
                <Link
                  to="/forgot-password"
                  style={{ fontSize: '0.84rem', color: 'var(--teal)', fontWeight: 600 }}
                >
                  {t('auth.forgotPassword')}
                </Link>
              </div>
              <input
                id="login-password"
                type="password"
                className="form-control"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('auth.password')}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
              {loading ? t('auth.signingIn') : t('auth.logIn')}
            </button>
          </form>

          <GoogleSignInButton onError={setError} />

          <p style={{ marginTop: 16, marginBottom: 0, fontSize: '0.9rem', color: 'var(--muted)' }}>
            {t('auth.newTourist')}{' '}
            <Link to="/register" style={{ color: 'var(--teal)', fontWeight: 600 }}>
              {t('auth.createAccount')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
