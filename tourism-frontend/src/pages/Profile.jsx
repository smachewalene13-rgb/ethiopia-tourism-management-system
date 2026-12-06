import { useEffect, useState } from 'react';
import { authApi } from '../api/authApi';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import Loader from '../components/Loader';

export default function Profile() {
  const { user, updateUser } = useAuth();
  const { t, tStatus } = useLanguage();

  const [profileForm, setProfileForm] = useState({
    full_name: '',
    phone: '',
    bio: '',
    languages: '',
  });
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileNotice, setProfileNotice] = useState('');
  const [profileError, setProfileError] = useState('');

  const [pwForm, setPwForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwNotice, setPwNotice] = useState('');
  const [pwError, setPwError] = useState('');

  useEffect(() => {
    setProfileLoading(true);
    authApi
      .me()
      .then((res) => {
        const u = res.user;
        updateUser(u);
        setProfileForm({
          full_name: u.full_name || '',
          phone: u.phone || '',
          bio: u.guide_bio || '',
          languages: u.guide_languages || '',
        });
      })
      .catch((err) => {
        setProfileError(err.response?.data?.message || 'Failed to load profile');
      })
      .finally(() => setProfileLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileError('');
    setProfileNotice('');
    setProfileSaving(true);
    try {
      const payload = {
        full_name: profileForm.full_name,
        phone: profileForm.phone,
        ...(user?.role === 'guide'
          ? { bio: profileForm.bio, languages: profileForm.languages }
          : {}),
      };
      const res = await authApi.updateProfile(payload);
      updateUser(res.user);
      setProfileNotice('Profile details updated successfully.');
    } catch (err) {
      setProfileError(
        err.response?.data?.errors?.[0]?.msg ||
          err.response?.data?.message ||
          'Failed to update profile'
      );
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwError('');
    setPwNotice('');

    if (pwForm.new_password.length < 8) {
      setPwError('New password must be at least 8 characters long.');
      return;
    }

    if (pwForm.new_password !== pwForm.confirm_password) {
      setPwError('New password and confirmation do not match.');
      return;
    }

    setPwSaving(true);
    try {
      const res = await authApi.changePassword({
        current_password: pwForm.current_password,
        new_password: pwForm.new_password,
      });
      setPwNotice(res.message || 'Password updated successfully.');
      setPwForm({ current_password: '', new_password: '', confirm_password: '' });
    } catch (err) {
      setPwError(
        err.response?.data?.errors?.[0]?.msg ||
          err.response?.data?.message ||
          'Failed to change password'
      );
    } finally {
      setPwSaving(false);
    }
  };

  if (profileLoading) return <Loader text={t('profile.loading')} />;

  return (
    <div className="container page">
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ margin: '0 0 6px', color: 'var(--navy)' }}>{t('profile.title')}</h1>
        <p style={{ margin: 0, color: 'var(--muted)' }}>{t('profile.subtitle')}</p>
      </div>

      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <section className="card">
          <div className="card-body">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 14,
              }}
            >
              <h3 style={{ margin: 0, color: 'var(--navy)' }}>{t('profile.profileInfo')}</h3>
              <span className="badge badge-teal">{tStatus(user?.role)}</span>
            </div>

            {profileNotice && <div className="alert alert-success">{profileNotice}</div>}
            {profileError && <div className="alert alert-error">{profileError}</div>}

            <form onSubmit={handleProfileSave}>
              <div className="form-group">
                <label className="form-label" htmlFor="prof-email">
                  {t('profile.emailAddress')}
                </label>
                <input
                  id="prof-email"
                  className="form-control"
                  value={user?.email || ''}
                  disabled
                  style={{ background: '#f8fafc', color: 'var(--muted)' }}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="prof-name">
                  {t('auth.fullName')}
                </label>
                <input
                  id="prof-name"
                  className="form-control"
                  value={profileForm.full_name}
                  onChange={(e) => setProfileForm((p) => ({ ...p, full_name: e.target.value }))}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="prof-phone">
                  {t('profile.phoneNumber')}
                </label>
                <input
                  id="prof-phone"
                  className="form-control"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="+251-911-000000"
                />
              </div>

              {user?.role === 'guide' && (
                <>
                  <div className="form-group">
                    <label className="form-label" htmlFor="prof-langs">
                      {t('profile.spokenLanguages')}
                    </label>
                    <input
                      id="prof-langs"
                      className="form-control"
                      value={profileForm.languages}
                      onChange={(e) =>
                        setProfileForm((p) => ({ ...p, languages: e.target.value }))
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="prof-bio">
                      {t('profile.guideBio')}
                    </label>
                    <textarea
                      id="prof-bio"
                      rows={3}
                      className="form-control"
                      value={profileForm.bio}
                      onChange={(e) => setProfileForm((p) => ({ ...p, bio: e.target.value }))}
                    />
                  </div>
                </>
              )}

              <button type="submit" className="btn btn-primary" disabled={profileSaving}>
                {profileSaving ? t('profile.saving') : t('profile.saveProfile')}
              </button>
            </form>
          </div>
        </section>

        <section className="card">
          <div className="card-body">
            <h3 style={{ marginTop: 0, color: 'var(--navy)' }}>{t('profile.changePassword')}</h3>
            <p style={{ marginTop: 0, color: 'var(--muted)', fontSize: '0.9rem' }}>
              {t('profile.pwHint')}
            </p>

            {pwNotice && <div className="alert alert-success">{pwNotice}</div>}
            {pwError && <div className="alert alert-error">{pwError}</div>}

            <form onSubmit={handlePasswordChange}>
              <div className="form-group">
                <label className="form-label" htmlFor="pw-current">
                  {t('profile.currentPassword')}
                </label>
                <input
                  id="pw-current"
                  type="password"
                  className="form-control"
                  value={pwForm.current_password}
                  onChange={(e) => setPwForm((p) => ({ ...p, current_password: e.target.value }))}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="pw-new">
                  {t('auth.newPassword')}
                </label>
                <input
                  id="pw-new"
                  type="password"
                  minLength={8}
                  className="form-control"
                  value={pwForm.new_password}
                  onChange={(e) => setPwForm((p) => ({ ...p, new_password: e.target.value }))}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="pw-confirm">
                  {t('auth.confirmPassword')}
                </label>
                <input
                  id="pw-confirm"
                  type="password"
                  minLength={8}
                  className="form-control"
                  value={pwForm.confirm_password}
                  onChange={(e) => setPwForm((p) => ({ ...p, confirm_password: e.target.value }))}
                  required
                />
              </div>

              <button type="submit" className="btn btn-navy" disabled={pwSaving}>
                {pwSaving ? t('profile.updating') : t('profile.updatePassword')}
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
