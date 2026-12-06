import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import GoogleSignInButton from '../components/GoogleSignInButton';

export default function Register() {
  const { register } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setLoading(true);
    try {
      await register(form);
      navigate('/');
    } catch (err) {
      setError(
        err.response?.data?.errors?.[0]?.msg ||
          err.response?.data?.message ||
          'Registration failed'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <div className="auth-wrap card">
        <div className="card-body">
          <h2 style={{ marginTop: 0, color: 'var(--navy)' }}>{t('auth.createTouristTitle')}</h2>
          <p style={{ color: 'var(--muted)', marginTop: 0 }}>{t('auth.registerSub')}</p>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="reg-name">
                {t('auth.fullName')}
              </label>
              <input
                id="reg-name"
                name="full_name"
                className="form-control"
                value={form.full_name}
                onChange={handleChange}
                placeholder="Sara Ahmed"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-email">
                {t('auth.email')}
              </label>
              <input
                id="reg-email"
                name="email"
                type="email"
                className="form-control"
                value={form.email}
                onChange={handleChange}
                placeholder="sara@example.com"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-phone">
                {t('auth.phoneOptional')}
              </label>
              <input
                id="reg-phone"
                name="phone"
                className="form-control"
                value={form.phone}
                onChange={handleChange}
                placeholder="+251-911-000000"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="reg-password">
                {t('auth.passwordMin8')}
              </label>
              <input
                id="reg-password"
                name="password"
                type="password"
                className="form-control"
                value={form.password}
                onChange={handleChange}
                minLength={8}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
              {loading ? t('auth.creatingAccount') : t('nav.register')}
            </button>
          </form>

          <GoogleSignInButton onError={setError} />

          <p style={{ marginTop: 16, marginBottom: 0, fontSize: '0.9rem', color: 'var(--muted)' }}>
            {t('auth.alreadyAccount')}{' '}
            <Link to="/login" style={{ color: 'var(--teal)', fontWeight: 600 }}>
              {t('auth.logIn')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
